import {
  ALL_PLATFORMS,
  AppState,
  ChatMessage,
  Identity,
  PLATFORM_META,
  Platform,
  PlatformProxyConfig,
} from './types';

export interface ProxyValidationResult {
  valid: boolean;
  errors: Partial<Record<'host' | 'port' | 'mtprotoSecret' | 'protocol', string>>;
}

export function formatProxyRoute(proxy: PlatformProxyConfig): string {
  if (!proxy.enabled || proxy.protocol === 'direct') {
    return 'direct';
  }
  const auth = proxy.username.trim() ? `${proxy.username.trim()}@` : '';
  return `${proxy.protocol}://${auth}${proxy.host.trim()}:${proxy.port}`;
}

export function validateProxyConfig(config: PlatformProxyConfig): ProxyValidationResult {
  const errors: ProxyValidationResult['errors'] = {};
  const meta = PLATFORM_META[config.platform];

  if (!meta.supportedProtocols.includes(config.protocol)) {
    errors.protocol = `Протокол ${config.protocol} не поддерживается для ${meta.label}`;
  }

  if (config.enabled && config.protocol !== 'direct') {
    const host = config.host.trim();
    if (!host) {
      errors.host = 'Укажите хост или IP-адрес прокси-сервера';
    } else if (/\s/.test(host)) {
      errors.host = 'Хост не должен содержать пробелы';
    }

    if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
      errors.port = 'Порт должен быть целым числом от 1 до 65535';
    }

    if (config.protocol === 'mtproto') {
      const secret = (config.mtprotoSecret ?? '').trim();
      if (secret.length < 16 || !/^[0-9a-fA-F]+$/.test(secret)) {
        errors.mtprotoSecret = 'MTProto secret должен содержать минимум 16 hex-символов';
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function getMessagesForIdentity(
  state: AppState,
  identityId: string,
  platformFilter: Platform | 'all' = 'all'
): ChatMessage[] {
  const identity = state.identities.find((i) => i.id === identityId);
  if (!identity) return [];

  const channelIds = new Set(
    identity.channels
      .filter((ch) => platformFilter === 'all' || ch.platform === platformFilter)
      .map((ch) => ch.id)
  );

  return state.messages
    .filter((m) => channelIds.has(m.channelId))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

export function getLastMessageForIdentity(state: AppState, identityId: string): ChatMessage | null {
  const msgs = getMessagesForIdentity(state, identityId, 'all');
  return msgs.length > 0 ? msgs[msgs.length - 1] : null;
}

export function sendMessageToIdentity(
  state: AppState,
  identityId: string,
  targetPlatform: Platform,
  rawText: string,
  nowIso: string = new Date().toISOString()
): { nextState: AppState; message?: ChatMessage; error?: string } {
  const text = rawText.trim();
  if (!text) {
    return { nextState: state, error: 'Текст сообщения не может быть пустым' };
  }

  const identity = state.identities.find((i) => i.id === identityId);
  if (!identity) {
    return { nextState: state, error: 'Личность не найдена' };
  }

  const channel = identity.channels.find((ch) => ch.platform === targetPlatform);
  if (!channel) {
    return {
      nextState: state,
      error: `У контакта «${identity.name}» не привязан канал ${PLATFORM_META[targetPlatform].label}`,
    };
  }

  const proxy = state.proxies[targetPlatform];
  const validation = validateProxyConfig(proxy);
  if (!validation.valid) {
    return {
      nextState: state,
      error: `Некорректная конфигурация прокси для ${PLATFORM_META[targetPlatform].label}: исправьте настройки в разделе «Прокси»`,
    };
  }

  const message: ChatMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    channelId: channel.id,
    platform: targetPlatform,
    sender: 'me',
    senderLabel: 'Вы',
    text,
    timestamp: nowIso,
    deliveryRoute: formatProxyRoute(proxy),
  };

  return {
    nextState: {
      ...state,
      messages: [...state.messages, message],
    },
    message,
  };
}

export function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function mergeIdentities(
  state: AppState,
  identityIds: string[],
  mergedName: string,
  roleOrNote?: string
): { nextState: AppState; mergedIdentity?: Identity; error?: string } {
  const uniqueIds = Array.from(new Set(identityIds));
  if (uniqueIds.length < 2) {
    return { nextState: state, error: 'Выберите минимум два чата или личности для объединения' };
  }

  const name = mergedName.trim();
  if (!name) {
    return { nextState: state, error: 'Укажите имя объединённой личности' };
  }

  const sources = uniqueIds
    .map((id) => state.identities.find((i) => i.id === id))
    .filter((x): x is Identity => Boolean(x));

  if (sources.length < 2) {
    return { nextState: state, error: 'Не удалось найти выбранные чаты для объединения' };
  }

  const seenChannelIds = new Set<string>();
  const combinedChannels = sources.flatMap((s) => s.channels).filter((ch) => {
    if (seenChannelIds.has(ch.id)) return false;
    seenChannelIds.add(ch.id);
    return true;
  });

  const avatarSource = sources.find((s) => Boolean(s.avatarUrl));
  const totalUnread = sources.reduce((sum, s) => sum + s.unreadCount, 0);
  const pinned = sources.some((s) => Boolean(s.pinned));

  const mergedIdentity: Identity = {
    id: `id-merged-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    roleOrNote:
      roleOrNote?.trim() ||
      `Объединённая личность · ${combinedChannels.map((c) => PLATFORM_META[c.platform].label).join(' + ')}`,
    avatarUrl: avatarSource?.avatarUrl,
    initials: computeInitials(name),
    channels: combinedChannels,
    unreadCount: totalUnread,
    pinned,
  };

  const sourceIdSet = new Set(uniqueIds);
  const firstIndex = state.identities.findIndex((i) => sourceIdSet.has(i.id));
  const remaining = state.identities.filter((i) => !sourceIdSet.has(i.id));
  const insertAt = firstIndex >= 0 ? firstIndex : 0;
  const nextIdentities = [
    ...remaining.slice(0, insertAt),
    mergedIdentity,
    ...remaining.slice(insertAt),
  ];

  return {
    nextState: {
      ...state,
      identities: nextIdentities,
      selectedIdentityId: mergedIdentity.id,
    },
    mergedIdentity,
  };
}

export function unlinkChannelFromIdentity(
  state: AppState,
  identityId: string,
  channelId: string
): { nextState: AppState; detachedIdentity?: Identity; error?: string } {
  const target = state.identities.find((i) => i.id === identityId);
  if (!target) {
    return { nextState: state, error: 'Личность не найдена' };
  }
  if (target.channels.length <= 1) {
    return { nextState: state, error: 'Нельзя отвязать единственный канал у контакта' };
  }

  const channel = target.channels.find((ch) => ch.id === channelId);
  if (!channel) {
    return { nextState: state, error: 'Канал не найден в составе личности' };
  }

  const updatedTarget: Identity = {
    ...target,
    channels: target.channels.filter((ch) => ch.id !== channelId),
  };

  const detachedIdentity: Identity = {
    id: `id-split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${channel.displayNameOnPlatform} (${PLATFORM_META[channel.platform].label})`,
    roleOrNote: `Отдельный чат · ${channel.handle}`,
    avatarUrl: target.avatarUrl,
    initials: computeInitials(channel.displayNameOnPlatform),
    channels: [channel],
    unreadCount: 0,
  };

  const nextIdentities = state.identities.map((i) => (i.id === identityId ? updatedTarget : i));
  nextIdentities.push(detachedIdentity);

  return {
    nextState: {
      ...state,
      identities: nextIdentities,
    },
    detachedIdentity,
  };
}

export function generateProxyToml(proxies: Record<Platform, PlatformProxyConfig>): string {
  const lines: string[] = [
    '# Allgram per-platform proxy configuration (~/.config/allgram/proxy.toml)',
    '# Каждый адаптер использует изолированный HTTP/SOCKS5/MTProto коннектор.',
    '',
  ];

  for (const platform of ALL_PLATFORMS) {
    const p = proxies[platform];
    lines.push(`[proxies.${platform}]`);
    lines.push(`enabled = ${p.enabled}`);
    lines.push(`protocol = "${p.protocol}"`);
    if (p.enabled && p.protocol !== 'direct') {
      lines.push(`host = "${p.host.trim()}"`);
      lines.push(`port = ${p.port}`);
      lines.push(`remote_dns = ${p.remoteDns}`);
      if (p.username.trim()) {
        lines.push(`username = "${p.username.trim()}"`);
      }
      if (p.protocol === 'mtproto' && p.mtprotoSecret?.trim()) {
        lines.push(`mtproto_secret = "${p.mtprotoSecret.trim()}"`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getActiveAccount(
  state: AppState,
  platform: Platform
): import('./types').PlatformAccount | null {
  const list = state.accounts[platform] ?? [];
  return list.find((a) => a.isActive) ?? list[0] ?? null;
}

export function validateAuthIdentifier(platform: Platform, rawIdentifier: string): string | null {
  const value = rawIdentifier.trim();
  const digits = value.replace(/\D/g, '');
  if (platform === 'telegram' || platform === 'whatsapp') {
    if (digits.length < 7) {
      return 'Введите номер телефона (например +7 999 123-45-67)';
    }
    return null;
  }
  if (platform === 'vk') {
    if (value.length < 4) {
      return 'Введите номер телефона или почту VK ID';
    }
    return null;
  }
  if (value.length < 4) {
    return 'Введите email или номер телефона Discord';
  }
  return null;
}

export function addPlatformAccount(
  state: AppState,
  input: import('./types').PlatformAuthInput,
  nowIso: string = new Date().toISOString()
): {
  nextState: AppState;
  account?: import('./types').PlatformAccount;
  error?: string;
} {
  const mode = input.mode ?? 'standard';
  const meta = PLATFORM_META[input.platform];

  let identifier = (input.identifier ?? '').trim();
  const secretOrCode = (input.secretOrCode ?? '').trim();
  let displayName = '';
  let authMethod = '';

  if (mode === 'qr') {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    displayName = `${meta.label} · QR`;
    identifier = `QR-устройство #${suffix}`;
    authMethod = 'Вход по QR-коду (автоматическая сессия)';
  } else {
    const idError = validateAuthIdentifier(input.platform, identifier);
    if (idError) {
      return { nextState: state, error: idError };
    }

    if (input.platform === 'telegram') {
      if (secretOrCode.length < 4) {
        return { nextState: state, error: 'Введите код подтверждения из Telegram' };
      }
      displayName = identifier;
      authMethod = 'По номеру телефона (ключи API встроены)';
    } else if (input.platform === 'whatsapp') {
      displayName = identifier;
      authMethod = 'Привязка по номеру (код сопряжения)';
    } else if (input.platform === 'vk') {
      if (secretOrCode.length < 4) {
        return { nextState: state, error: 'Введите код подтверждения VK ID' };
      }
      displayName = identifier;
      authMethod = 'VK ID (токен получен автоматически)';
    } else {
      if (secretOrCode.length < 6) {
        return { nextState: state, error: 'Введите пароль (минимум 6 символов)' };
      }
      displayName = identifier;
      authMethod = 'Почта и пароль (авто-сессия)';
    }
  }

  const newAccount: import('./types').PlatformAccount = {
    id: `acc-${input.platform}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    platform: input.platform,
    displayName,
    identifier,
    authMethod,
    connectedAt: nowIso,
    isActive: true,
  };

  const existing = (state.accounts[input.platform] ?? []).map((a) => ({
    ...a,
    isActive: false,
  }));

  return {
    nextState: {
      ...state,
      accounts: {
        ...state.accounts,
        [input.platform]: [newAccount, ...existing],
      },
    },
    account: newAccount,
  };
}

export function selectPlatformAccount(
  state: AppState,
  platform: Platform,
  accountId: string
): AppState {
  const list = state.accounts[platform] ?? [];
  if (!list.some((a) => a.id === accountId)) return state;
  return {
    ...state,
    accounts: {
      ...state.accounts,
      [platform]: list.map((a) => ({ ...a, isActive: a.id === accountId })),
    },
  };
}

export function removePlatformAccount(
  state: AppState,
  platform: Platform,
  accountId: string
): AppState {
  const remaining = (state.accounts[platform] ?? []).filter((a) => a.id !== accountId);
  if (remaining.length > 0 && !remaining.some((a) => a.isActive)) {
    remaining[0] = { ...remaining[0], isActive: true };
  }
  return {
    ...state,
    accounts: {
      ...state.accounts,
      [platform]: remaining,
    },
  };
}

export function updatePlatformPreferences(
  state: AppState,
  platform: Platform,
  patch: Partial<import('./types').PlatformPreferences>
): AppState {
  return {
    ...state,
    preferences: {
      ...state.preferences,
      [platform]: {
        ...state.preferences[platform],
        ...patch,
      },
    },
  };
}

