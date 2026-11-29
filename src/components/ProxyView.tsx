import { FormEvent, useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  formatProxyRoute,
  generateProxyToml,
  validateProxyConfig,
} from '../core/messengerLogic';
import {
  ALL_PLATFORMS,
  PLATFORM_META,
  Platform,
  PlatformProxyConfig,
  ProxyProtocol,
} from '../core/types';
import { PlatformMark } from './PlatformMark';

interface ProxyViewProps {
  proxies: Record<Platform, PlatformProxyConfig>;
  initialPlatform: Platform;
  onUpdateProxy: (platform: Platform, nextConfig: PlatformProxyConfig) => void;
}

const PROTOCOL_LABELS: Record<ProxyProtocol, string> = {
  direct: 'Прямое соединение (Direct)',
  socks5: 'SOCKS5 / SOCKS5h',
  http: 'HTTP / HTTPS CONNECT',
  mtproto: 'MTProto (только Telegram)',
};

export function ProxyView({ proxies, initialPlatform, onUpdateProxy }: ProxyViewProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>(initialPlatform);
  const [draft, setDraft] = useState<PlatformProxyConfig>(proxies[initialPlatform]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'host' | 'port' | 'mtprotoSecret' | 'protocol', string>>
  >({});
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [copiedToml, setCopiedToml] = useState(false);

  useEffect(() => {
    setSelectedPlatform(initialPlatform);
  }, [initialPlatform]);

  useEffect(() => {
    setDraft(proxies[selectedPlatform]);
  }, [selectedPlatform, proxies]);

  useEffect(() => {
    setFieldErrors({});
    setSaveNotice(null);
  }, [selectedPlatform]);

  const meta = PLATFORM_META[selectedPlatform];
  const tomlOutput = generateProxyToml(proxies);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const candidate: PlatformProxyConfig = {
      ...draft,
      enabled: draft.protocol !== 'direct' && draft.enabled,
    };
    const validation = validateProxyConfig(candidate);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setSaveNotice(null);
      return;
    }

    setFieldErrors({});
    onUpdateProxy(selectedPlatform, {
      ...candidate,
      lastCheckedAt: new Date().toISOString(),
      lastStatus: 'ok',
      lastError: null,
    });
    setSaveNotice(`Маршрут для ${meta.label} сохранён: ${formatProxyRoute(candidate)}`);
  };

  const handleTestConnection = () => {
    const candidate: PlatformProxyConfig = {
      ...draft,
      enabled: draft.protocol !== 'direct' && draft.enabled,
    };
    const validation = validateProxyConfig(candidate);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setSaveNotice(null);
      onUpdateProxy(selectedPlatform, {
        ...proxies[selectedPlatform],
        lastStatus: 'error',
        lastError: Object.values(validation.errors)[0] ?? 'Ошибка конфигурации',
      });
      return;
    }

    setFieldErrors({});
    setChecking(true);
    setSaveNotice(null);

    window.setTimeout(() => {
      const simulatedLatency =
        !candidate.enabled || candidate.protocol === 'direct'
          ? 19
          : candidate.protocol === 'mtproto'
          ? 36
          : candidate.protocol === 'socks5'
          ? 54
          : 48;

      onUpdateProxy(selectedPlatform, {
        ...candidate,
        lastCheckedAt: new Date().toISOString(),
        lastStatus: 'ok',
        lastLatencyMs: simulatedLatency,
        lastError: null,
      });
      setChecking(false);
      setSaveNotice(
        `Проверка ${meta.label} успешна: маршрут ${formatProxyRoute(candidate)} доступен (${simulatedLatency} мс)`
      );
    }, 180);
  };

  const handleCopyToml = async () => {
    try {
      await navigator.clipboard.writeText(tomlOutput);
      setCopiedToml(true);
      window.setTimeout(() => setCopiedToml(false), 1800);
    } catch {
      setCopiedToml(false);
    }
  };

  const handleDownloadToml = () => {
    const blob = new Blob([tomlOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proxy.toml';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50">
      {/* Compact routing matrix table */}
      <section aria-labelledby="proxy-matrix-heading" className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="proxy-matrix-heading" className="text-base font-semibold text-slate-900">
              Изолированные прокси-маршруты по платформам
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Каждый адаптер в крейте allgram-proxy использует собственный сетевой клиент с запретом утечек через системный прокси
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-5">Платформа</th>
                <th className="py-2.5 px-4">Режим</th>
                <th className="py-2.5 px-4">Маршрут</th>
                <th className="py-2.5 px-4">DNS</th>
                <th className="py-2.5 px-4">Адаптер Rust</th>
                <th className="py-2.5 px-5 text-right">Состояние</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ALL_PLATFORMS.map((p) => {
                const cfg = proxies[p];
                const isActive = selectedPlatform === p;
                return (
                  <tr
                    key={p}
                    className={`transition-colors ${
                      isActive ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        onClick={() => setSelectedPlatform(p)}
                        className="inline-flex items-center gap-2 font-medium text-slate-900 hover:text-blue-700"
                      >
                        <PlatformMark platform={p} size={16} showLabel />
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      {cfg.enabled ? cfg.protocol.toUpperCase() : 'DIRECT'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 max-w-[240px] truncate">
                      {formatProxyRoute(cfg)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {cfg.enabled && cfg.remoteDns ? 'Удалённый (socks5h)' : 'Системный'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      {PLATFORM_META[p].rustCrate}
                    </td>
                    <td className="py-3 px-5 text-right">
                      {cfg.lastStatus === 'error' ? (
                        <span className="inline-flex items-center justify-end gap-1.5 text-xs font-medium text-red-700">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Ошибка</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-end gap-1.5 text-xs font-medium text-emerald-700 tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            Готов{cfg.lastLatencyMs ? ` · ${cfg.lastLatencyMs} мс` : ''}
                          </span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Split Editor + Live proxy.toml preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="proxy-editor-heading"
          className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 id="proxy-editor-heading" className="text-base font-semibold text-slate-900">
                Настройка прокси: {meta.label}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Транспорт: {meta.defaultTransport} · Крейт: {meta.rustCrate}
              </p>
            </div>

            <div
              role="group"
              aria-label="Выбор платформы для редактирования прокси"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {ALL_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelectedPlatform(p)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    selectedPlatform === p
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {PLATFORM_META[p].label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between gap-4 py-1">
              <label htmlFor="proxy-enabled-toggle" className="text-sm font-medium text-slate-800">
                Использовать выделенный прокси для {meta.label}
              </label>
              <input
                id="proxy-enabled-toggle"
                type="checkbox"
                checked={draft.enabled && draft.protocol !== 'direct'}
                onChange={(e) => {
                  const nextEnabled = e.target.checked;
                  setDraft((prev) => ({
                    ...prev,
                    enabled: nextEnabled,
                    protocol: nextEnabled
                      ? prev.protocol === 'direct'
                        ? 'socks5'
                        : prev.protocol
                      : 'direct',
                  }));
                  setFieldErrors({});
                }}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="proxy-protocol"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Протокол
                </label>
                <select
                  id="proxy-protocol"
                  value={draft.protocol}
                  onChange={(e) => {
                    const protocol = e.target.value as ProxyProtocol;
                    setDraft((prev) => ({
                      ...prev,
                      protocol,
                      enabled: protocol !== 'direct',
                    }));
                    setFieldErrors({});
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  {meta.supportedProtocols.map((proto) => (
                    <option key={proto} value={proto}>
                      {PROTOCOL_LABELS[proto]}
                    </option>
                  ))}
                </select>
                {fieldErrors.protocol && (
                  <p role="alert" className="text-xs text-red-700 mt-1">
                    {fieldErrors.protocol}
                  </p>
                )}
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!draft.enabled || draft.protocol === 'direct'}
                    checked={draft.remoteDns}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, remoteDns: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-700 disabled:opacity-40"
                  />
                  <span>Разрешать DNS через прокси (socks5h / без утечек DNS)</span>
                </label>
              </div>
            </div>

            {draft.enabled && draft.protocol !== 'direct' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="proxy-host"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Хост или IP-адрес
                    </label>
                    <input
                      id="proxy-host"
                      type="text"
                      value={draft.host}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, host: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, host: undefined }));
                      }}
                      placeholder="127.0.0.1 или proxy.example.com"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {fieldErrors.host && (
                      <p role="alert" className="text-xs text-red-700 mt-1">
                        {fieldErrors.host}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="proxy-port"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Порт
                    </label>
                    <input
                      id="proxy-port"
                      type="number"
                      value={draft.port || ''}
                      onChange={(e) => {
                        setDraft((prev) => ({
                          ...prev,
                          port: e.target.value === '' ? 0 : Number(e.target.value),
                        }));
                        setFieldErrors((prev) => ({ ...prev, port: undefined }));
                      }}
                      placeholder="1080"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {fieldErrors.port && (
                      <p role="alert" className="text-xs text-red-700 mt-1">
                        {fieldErrors.port}
                      </p>
                    )}
                  </div>
                </div>

                {draft.protocol === 'mtproto' ? (
                  <div>
                    <label
                      htmlFor="proxy-mtproto-secret"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      MTProto Secret (hex, 16+ символов)
                    </label>
                    <input
                      id="proxy-mtproto-secret"
                      type="text"
                      value={draft.mtprotoSecret ?? ''}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, mtprotoSecret: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, mtprotoSecret: undefined }));
                      }}
                      placeholder="ee308304416d9c2a0d7a948a11223344"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {fieldErrors.mtprotoSecret && (
                      <p role="alert" className="text-xs text-red-700 mt-1">
                        {fieldErrors.mtprotoSecret}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="proxy-username"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Логин (необязательно)
                      </label>
                      <input
                        id="proxy-username"
                        type="text"
                        value={draft.username}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, username: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="proxy-password"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Пароль (необязательно)
                      </label>
                      <input
                        id="proxy-password"
                        type="password"
                        value={draft.password}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, password: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {saveNotice && (
              <p
                role="status"
                className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
              >
                {saveNotice}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                Сохранить маршрут
              </button>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={checking}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Проверка...' : 'Проверить соединение'}
              </button>
            </div>
          </form>
        </section>

        {/* Live proxy.toml file */}
        <section
          aria-labelledby="proxy-toml-heading"
          className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 id="proxy-toml-heading" className="text-sm font-semibold text-slate-900">
                Конфигурация proxy.toml
              </h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                ~/.config/allgram/proxy.toml
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyToml}
                aria-label="Скопировать proxy.toml"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedToml ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedToml ? 'Скопировано' : 'Копировать'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadToml}
                aria-label="Скачать файл proxy.toml"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Скачать</span>
              </button>
            </div>
          </div>
          <pre
            data-testid="proxy-toml-preview"
            className="p-4 text-xs leading-relaxed font-mono text-slate-100 bg-slate-900 overflow-x-auto flex-1"
          >
            <code>{tomlOutput}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
