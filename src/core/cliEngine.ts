import {
  formatProxyRoute,
  generateProxyToml,
  mergeIdentities,
  sendMessageToIdentity,
  unlinkChannelFromIdentity,
  validateProxyConfig,
} from './messengerLogic';
import { ALL_PLATFORMS, AppState, PLATFORM_META, Platform, ProxyProtocol } from './types';

export interface CliExecutionResult {
  nextState: AppState;
  output: string;
  kind: 'output' | 'success' | 'error';
  clear?: boolean;
}

/**
 * Splits a CLI command line respecting single and double quotes.
 */
export function tokenizeCli(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function parseFlags(tokens: string[]): { positional: string[]; flags: Record<string, string> } {
  const positional: string[] = [];
  const flags: Record<string, string> = {};

  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.startsWith('--')) {
      const eqIdx = t.indexOf('=');
      if (eqIdx !== -1) {
        const key = t.slice(2, eqIdx);
        const value = t.slice(eqIdx + 1);
        flags[key] = value;
      } else {
        const key = t.slice(2);
        const next = tokens[i + 1];
        if (next && !next.startsWith('--')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = 'true';
        }
      }
    } else {
      positional.push(t);
    }
  }

  return { positional, flags };
}

function isPlatform(val: string): val is Platform {
  return (ALL_PLATFORMS as string[]).includes(val);
}

export const CLI_HELP_TEXT = [
  'allgram-cli v0.1.0 — единый CLI-интерфейс (Telegram, Discord, VK, WhatsApp)',
  '',
  'Команды:',
  '  status                                              Статус адаптеров и прокси',
  '  identities list                                     Список личностей и привязанных каналов',
  '  identities merge "<Имя>" <id1> <id2> [...]          Объединить чаты в одну личность',
  '  identities split <identity_id> <platform>           Отвязать платформу от личности',
  '  chats list [--platform=telegram|discord|vk|whatsapp] Список всех каналов по платформам',
  '  send --platform=<p> --to="<имя>" --text="<текст>"   Отправить сообщение через платформу',
  '  proxy list                                          Показать таблицу прокси по платформам',
  '  proxy set <platform> <socks5|http|mtproto> <h:port> Настроить прокси для платформы',
  '  proxy disable <platform>                            Перевести платформу на прямое соединение',
  '  export config                                       Вывести proxy.toml',
  '  clear                                               Очистить экран терминала',
  '  help                                                Показать эту справку',
].join('\n');

export function executeCliCommand(
  state: AppState,
  rawInput: string,
  nowIso: string = new Date().toISOString()
): CliExecutionResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { nextState: state, output: '', kind: 'output' };
  }

  // Strip optional leading `allgram` binary name so users can type either `allgram status` or `status`
  let tokens = tokenizeCli(trimmed);
  if (tokens[0] === 'allgram' || tokens[0] === 'allgram-cli') {
    tokens = tokens.slice(1);
  }
  if (tokens.length === 0) {
    return { nextState: state, output: CLI_HELP_TEXT, kind: 'output' };
  }

  const cmd = tokens[0].toLowerCase();
  const rest = tokens.slice(1);

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    return { nextState: state, output: CLI_HELP_TEXT, kind: 'output' };
  }

  if (cmd === 'clear') {
    return { nextState: state, output: '', kind: 'output', clear: true };
  }

  if (cmd === 'status') {
    const rows = ALL_PLATFORMS.map((p) => {
      const proxy = state.proxies[p];
      const route = formatProxyRoute(proxy);
      const activeAcc = (state.accounts[p] ?? []).find((a) => a.isActive);
      const accLabel = activeAcc ? activeAcc.displayName : 'не авторизован';
      const count = state.identities.reduce(
        (acc, id) => acc + id.channels.filter((c) => c.platform === p).length,
        0
      );
      return `  ${PLATFORM_META[p].label.padEnd(10)} | аккаунт: ${accLabel.padEnd(20)} | каналы: ${String(count).padEnd(2)} | маршрут: ${route}`;
    });
    return {
      nextState: state,
      kind: 'output',
      output: [
        `Allgram Daemon IPC: активен | Личностей: ${state.identities.length} | Сообщений: ${state.messages.length}`,
        '------------------------------------------------------------------------------------------',
        ...rows,
      ].join('\n'),
    };
  }

  if (cmd === 'export' && rest[0] === 'config') {
    return {
      nextState: state,
      kind: 'output',
      output: generateProxyToml(state.proxies).trimEnd(),
    };
  }

  if (cmd === 'proxy') {
    const sub = rest[0]?.toLowerCase();
    if (!sub || sub === 'list') {
      const rows = ALL_PLATFORMS.map((p) => {
        const cfg = state.proxies[p];
        const mode = cfg.enabled ? cfg.protocol.toUpperCase() : 'DIRECT';
        const endpoint = cfg.enabled && cfg.protocol !== 'direct' ? `${cfg.host}:${cfg.port}` : '—';
        const dns = cfg.enabled && cfg.remoteDns ? 'remote-dns' : 'system-dns';
        return `  ${p.padEnd(10)} ${mode.padEnd(9)} ${endpoint.padEnd(28)} ${dns}`;
      });
      return {
        nextState: state,
        kind: 'output',
        output: ['Платформа  Протокол  Адрес                        DNS', ...rows].join('\n'),
      };
    }

    if (sub === 'disable') {
      const platform = rest[1]?.toLowerCase();
      if (!platform || !isPlatform(platform)) {
        return {
          nextState: state,
          kind: 'error',
          output: 'Укажите платформу: telegram, discord, vk или whatsapp',
        };
      }
      const nextProxy = {
        ...state.proxies[platform],
        enabled: false,
        protocol: 'direct' as ProxyProtocol,
        lastCheckedAt: nowIso,
        lastStatus: 'ok' as const,
        lastError: null,
      };
      return {
        nextState: {
          ...state,
          proxies: { ...state.proxies, [platform]: nextProxy },
        },
        kind: 'success',
        output: `Прокси для ${PLATFORM_META[platform].label} отключён. Включён режим прямого соединения (direct).`,
      };
    }

    if (sub === 'set') {
      const platform = rest[1]?.toLowerCase();
      const protocol = rest[2]?.toLowerCase() as ProxyProtocol | undefined;
      const endpoint = rest[3];
      const secret = rest[4];

      if (!platform || !isPlatform(platform)) {
        return {
          nextState: state,
          kind: 'error',
          output: 'Использование: proxy set <telegram|discord|vk|whatsapp> <socks5|http|mtproto> <host:port> [secret]',
        };
      }
      if (!protocol || !['socks5', 'http', 'mtproto', 'direct'].includes(protocol)) {
        return {
          nextState: state,
          kind: 'error',
          output: `Неизвестный протокол «${protocol ?? ''}». Доступны: socks5, http, mtproto, direct.`,
        };
      }
      if (protocol === 'direct') {
        return executeCliCommand(state, `proxy disable ${platform}`, nowIso);
      }
      if (!endpoint || !endpoint.includes(':')) {
        return {
          nextState: state,
          kind: 'error',
          output: 'Укажите адрес в формате host:port (например 127.0.0.1:1080)',
        };
      }

      const lastColon = endpoint.lastIndexOf(':');
      const host = endpoint.slice(0, lastColon);
      const port = Number(endpoint.slice(lastColon + 1));

      const candidate = {
        ...state.proxies[platform],
        enabled: true,
        protocol,
        host,
        port,
        mtprotoSecret:
          protocol === 'mtproto'
            ? secret || state.proxies[platform].mtprotoSecret || 'ee308304416d9c2a0d7a948a11223344'
            : state.proxies[platform].mtprotoSecret,
        remoteDns: true,
        lastCheckedAt: nowIso,
        lastStatus: 'ok' as const,
        lastLatencyMs: 42,
        lastError: null,
      };

      const validation = validateProxyConfig(candidate);
      if (!validation.valid) {
        const firstErr = Object.values(validation.errors)[0] ?? 'Некорректные параметры прокси';
        return { nextState: state, kind: 'error', output: `Ошибка валидации: ${firstErr}` };
      }

      return {
        nextState: {
          ...state,
          proxies: { ...state.proxies, [platform]: candidate },
        },
        kind: 'success',
        output: `Прокси для ${PLATFORM_META[platform].label} обновлён -> ${formatProxyRoute(candidate)}`,
      };
    }

    return {
      nextState: state,
      kind: 'error',
      output: `Неизвестная подкоманда proxy: «${sub}». Используйте list, set или disable.`,
    };
  }

  if (cmd === 'identities') {
    const sub = rest[0]?.toLowerCase();
    if (!sub || sub === 'list') {
      const lines = state.identities.map((id) => {
        const platforms = id.channels.map((c) => `${PLATFORM_META[c.platform].short}:${c.handle}`).join(', ');
        return `  ${id.id.padEnd(16)} | ${id.name.padEnd(26)} | ${platforms}`;
      });
      return {
        nextState: state,
        kind: 'output',
        output: ['ID               | Личность                   | Привязанные каналы', ...lines].join('\n'),
      };
    }

    if (sub === 'merge') {
      const mergedName = rest[1];
      const ids = rest.slice(2);
      if (!mergedName || ids.length < 2) {
        return {
          nextState: state,
          kind: 'error',
          output: 'Использование: identities merge "<Имя>" <id_1> <id_2> [id_3...]',
        };
      }
      const res = mergeIdentities(state, ids, mergedName);
      if (res.error || !res.mergedIdentity) {
        return { nextState: state, kind: 'error', output: res.error ?? 'Ошибка объединения' };
      }
      return {
        nextState: res.nextState,
        kind: 'success',
        output: `Личность «${res.mergedIdentity.name}» (${res.mergedIdentity.id}) создана. Объединено каналов: ${res.mergedIdentity.channels.length}.`,
      };
    }

    if (sub === 'split') {
      const identityId = rest[1];
      const platform = rest[2]?.toLowerCase();
      if (!identityId || !platform || !isPlatform(platform)) {
        return {
          nextState: state,
          kind: 'error',
          output: 'Использование: identities split <identity_id> <telegram|discord|vk|whatsapp>',
        };
      }
      const target = state.identities.find((i) => i.id === identityId);
      const ch = target?.channels.find((c) => c.platform === platform);
      if (!target || !ch) {
        return {
          nextState: state,
          kind: 'error',
          output: `У личности ${identityId} не найден канал платформы ${platform}`,
        };
      }
      const res = unlinkChannelFromIdentity(state, identityId, ch.id);
      if (res.error || !res.detachedIdentity) {
        return { nextState: state, kind: 'error', output: res.error ?? 'Ошибка разделения' };
      }
      return {
        nextState: res.nextState,
        kind: 'success',
        output: `Канал ${PLATFORM_META[platform].label} отвязан в отдельный контакт «${res.detachedIdentity.name}».`,
      };
    }

    return {
      nextState: state,
      kind: 'error',
      output: `Неизвестная подкоманда identities: «${sub}». Используйте list, merge или split.`,
    };
  }

  if (cmd === 'chats') {
    const sub = rest[0]?.toLowerCase();
    const { flags } = parseFlags(rest.slice(sub === 'list' ? 1 : 0));
    const filterPlatform = flags.platform?.toLowerCase();

    if (filterPlatform && !isPlatform(filterPlatform)) {
      return {
        nextState: state,
        kind: 'error',
        output: `Неизвестная платформа «${filterPlatform}». Допустимы: telegram, discord, vk, whatsapp.`,
      };
    }

    const rows: string[] = [];
    for (const id of state.identities) {
      for (const ch of id.channels) {
        if (filterPlatform && ch.platform !== filterPlatform) continue;
        rows.push(
          `  ${PLATFORM_META[ch.platform].label.padEnd(9)} | ${ch.externalChatId.padEnd(28)} | ${id.name} (${ch.handle})`
        );
      }
    }

    if (rows.length === 0) {
      return { nextState: state, kind: 'output', output: 'Подходящие чаты не найдены.' };
    }

    return {
      nextState: state,
      kind: 'output',
      output: ['Платформа | External ID                  | Личность / Контакт', ...rows].join('\n'),
    };
  }

  if (cmd === 'send') {
    const { flags } = parseFlags(rest);
    const platform = flags.platform?.toLowerCase();
    const to = flags.to;
    const text = flags.text;

    if (!platform || !isPlatform(platform) || !to || !text) {
      return {
        nextState: state,
        kind: 'error',
        output: 'Использование: send --platform=<telegram|discord|vk|whatsapp> --to="<Имя или ID>" --text="<Сообщение>"',
      };
    }

    const needle = to.toLowerCase();
    const targetIdentity = state.identities.find(
      (i) =>
        i.id.toLowerCase() === needle ||
        i.name.toLowerCase().includes(needle) ||
        i.channels.some((c) => c.handle.toLowerCase().includes(needle))
    );

    if (!targetIdentity) {
      return {
        nextState: state,
        kind: 'error',
        output: `Контакт или личность «${to}» не найдена. Выполните «identities list».`,
      };
    }

    const res = sendMessageToIdentity(state, targetIdentity.id, platform, text, nowIso);
    if (res.error || !res.message) {
      return { nextState: state, kind: 'error', output: res.error ?? 'Не удалось отправить сообщение' };
    }

    return {
      nextState: res.nextState,
      kind: 'success',
      output: `Отправлено в ${PLATFORM_META[platform].label} -> ${targetIdentity.name} через ${res.message.deliveryRoute}`,
    };
  }

  return {
    nextState: state,
    kind: 'error',
    output: `Команда «${cmd}» не распознана. Введите «help» для просмотра доступных команд.`,
  };
}
