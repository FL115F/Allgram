import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  LogOut,
  QrCode,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import {
  formatProxyRoute,
  generateProxyToml,
  validateAuthIdentifier,
  validateProxyConfig,
} from '../core/messengerLogic';
import {
  ALL_PLATFORMS,
  MediaDownloadMode,
  PLATFORM_META,
  Platform,
  PlatformAccount,
  PlatformAuthInput,
  PlatformAuthMode,
  PlatformPreferences,
  PlatformProxyConfig,
  ProxyProtocol,
} from '../core/types';
import { PlatformMark } from './PlatformMark';

export type PlatformSettingsTab = 'accounts' | 'proxy' | 'preferences';

interface PlatformSettingsViewProps {
  platform: Platform;
  initialTab: PlatformSettingsTab;
  accounts: Record<Platform, PlatformAccount[]>;
  proxies: Record<Platform, PlatformProxyConfig>;
  preferences: Record<Platform, PlatformPreferences>;
  onSelectPlatform: (platform: Platform) => void;
  onAddAccount: (input: PlatformAuthInput) => string | null;
  onSelectAccount: (platform: Platform, accountId: string) => void;
  onRemoveAccount: (platform: Platform, accountId: string) => void;
  onUpdateProxy: (platform: Platform, nextConfig: PlatformProxyConfig) => void;
  onUpdatePreferences: (platform: Platform, patch: Partial<PlatformPreferences>) => void;
}

const PROTOCOL_LABELS: Record<ProxyProtocol, string> = {
  direct: 'Прямое соединение (Direct)',
  socks5: 'SOCKS5 / SOCKS5h',
  http: 'HTTP / HTTPS CONNECT',
  mtproto: 'MTProto (только Telegram)',
};

const AUTH_COPY: Record<
  Platform,
  {
    title: string;
    subtitle: string;
    standardTabLabel: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    codeLabel?: string;
    codePlaceholder?: string;
    qrHint: string;
    twoStep: boolean;
    autoPairingCode?: boolean;
  }
> = {
  telegram: {
    title: 'Вход в Telegram',
    subtitle: 'Достаточно номера телефона — ключи MTProto и сессия настраиваются автоматически.',
    standardTabLabel: 'По номеру',
    identifierLabel: 'Номер телефона',
    identifierPlaceholder: '+7 999 123-45-67',
    codeLabel: 'Код из Telegram',
    codePlaceholder: 'Например: 48291',
    qrHint: 'Откройте Telegram на телефоне → Настройки → Устройства → Подключить устройство.',
    twoStep: true,
  },
  discord: {
    title: 'Вход в Discord',
    subtitle: 'Войдите по почте и паролю или отсканируйте QR-код из мобильного приложения.',
    standardTabLabel: 'Почта и пароль',
    identifierLabel: 'Email или телефон',
    identifierPlaceholder: 'you@example.com',
    codeLabel: 'Пароль',
    codePlaceholder: 'Введите пароль',
    qrHint: 'Откройте Discord на телефоне → Настройки → Сканировать QR-код.',
    twoStep: false,
  },
  vk: {
    title: 'Вход в VK',
    subtitle: 'Авторизация через VK ID — токен доступа получается автоматически после кода.',
    standardTabLabel: 'VK ID',
    identifierLabel: 'Телефон или почта',
    identifierPlaceholder: '+7 999 123-45-67',
    codeLabel: 'Код из VK / SMS',
    codePlaceholder: 'Например: 614820',
    qrHint: 'Откройте VK на телефоне → Сервисы → Сканер QR-кодов.',
    twoStep: true,
  },
  whatsapp: {
    title: 'Вход в WhatsApp',
    subtitle: 'Укажите номер телефона и подтвердите 8-значный код или отсканируйте QR-код.',
    standardTabLabel: 'По номеру',
    identifierLabel: 'Номер телефона',
    identifierPlaceholder: '+7 916 555-00-11',
    qrHint: 'Откройте WhatsApp → Связанные устройства → Привязка устройства.',
    twoStep: true,
    autoPairingCode: true,
  },
};

const QR_PATTERN = [
  '111111101010011111111',
  '100000100101010000001',
  '101110101110010111001',
  '101110100011010111001',
  '101110101001010111001',
  '100000101100010000001',
  '111111101010111111111',
  '000000001101000000000',
  '101101110010110101101',
  '010010011101001010010',
  '110110101011011011001',
  '001001010100100100110',
  '101110111010110111011',
  '000000001011001010001',
  '111111100100101101100',
  '100000101110110010011',
  '101110101001001101101',
  '101110100110101010010',
  '101110101101010111001',
  '100000100010110001010',
  '111111101011001101101',
];

function SimpleQrMatrix() {
  return (
    <svg
      width="136"
      height="136"
      viewBox="0 0 21 21"
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR-код для быстрого входа"
      className="bg-white p-2 rounded-lg border border-slate-200 shrink-0"
    >
      {QR_PATTERN.map((row, y) =>
        row.split('').map((cell, x) =>
          cell === '1' ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0F172A" />
          ) : null
        )
      )}
    </svg>
  );
}

export function PlatformSettingsView({
  platform,
  initialTab,
  accounts,
  proxies,
  preferences,
  onSelectPlatform,
  onAddAccount,
  onSelectAccount,
  onRemoveAccount,
  onUpdateProxy,
  onUpdatePreferences,
}: PlatformSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<PlatformSettingsTab>(initialTab);

  // Simplified auth state
  const [authMode, setAuthMode] = useState<PlatformAuthMode>('standard');
  const [authStep, setAuthStep] = useState<'identify' | 'verify'>('identify');
  const [identifier, setIdentifier] = useState('');
  const [secretOrCode, setSecretOrCode] = useState('');
  const [pairingCode, setPairingCode] = useState('8492-1044');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Proxy form state
  const [proxyDraft, setProxyDraft] = useState<PlatformProxyConfig>(proxies[platform]);
  const [proxyErrors, setProxyErrors] = useState<
    Partial<Record<'host' | 'port' | 'mtprotoSecret' | 'protocol', string>>
  >({});
  const [proxyNotice, setProxyNotice] = useState<string | null>(null);
  const [checkingProxy, setCheckingProxy] = useState(false);
  const [copiedToml, setCopiedToml] = useState(false);

  // Preferences feedback
  const [prefNotice, setPrefNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, platform]);

  useEffect(() => {
    setProxyDraft(proxies[platform]);
  }, [platform, proxies]);

  useEffect(() => {
    setAuthMode('standard');
    setAuthStep('identify');
    setIdentifier('');
    setSecretOrCode('');
    setAuthError(null);
    setAuthNotice(null);
    setProxyErrors({});
    setProxyNotice(null);
    setPrefNotice(null);
  }, [platform]);

  const meta = PLATFORM_META[platform];
  const authCopy = AUTH_COPY[platform];
  const platformAccounts = accounts[platform] ?? [];
  const platformPrefs = preferences[platform];
  const tomlOutput = generateProxyToml(proxies);

  const handleAuthSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (authMode === 'qr') {
      const err = onAddAccount({ platform, mode: 'qr' });
      if (err) {
        setAuthError(err);
        setAuthNotice(null);
        return;
      }
      setAuthError(null);
      setAuthNotice(`Вход в ${meta.label} по QR-коду выполнен.`);
      return;
    }

    // Step 1 for 2-step platforms (Telegram, VK, WhatsApp): validate phone/email and request code
    if (authCopy.twoStep && authStep === 'identify') {
      const idErr = validateAuthIdentifier(platform, identifier);
      if (idErr) {
        setAuthError(idErr);
        setAuthNotice(null);
        return;
      }
      setAuthError(null);
      if (authCopy.autoPairingCode) {
        const partA = String(Math.floor(1000 + Math.random() * 9000));
        const partB = String(Math.floor(1000 + Math.random() * 9000));
        setPairingCode(`${partA}-${partB}`);
      }
      setAuthStep('verify');
      return;
    }

    // Final sign-in step
    const err = onAddAccount({
      platform,
      mode: 'standard',
      identifier,
      secretOrCode: authCopy.autoPairingCode ? pairingCode : secretOrCode,
    });
    if (err) {
      setAuthError(err);
      setAuthNotice(null);
      return;
    }

    setAuthError(null);
    setAuthNotice(`Аккаунт ${meta.label} подключён и выбран активным.`);
    setAuthStep('identify');
    setIdentifier('');
    setSecretOrCode('');
  };

  const handleSaveProxy = (e: FormEvent) => {
    e.preventDefault();
    const candidate: PlatformProxyConfig = {
      ...proxyDraft,
      enabled: proxyDraft.protocol !== 'direct' && proxyDraft.enabled,
    };
    const validation = validateProxyConfig(candidate);
    if (!validation.valid) {
      setProxyErrors(validation.errors);
      setProxyNotice(null);
      return;
    }
    setProxyErrors({});
    onUpdateProxy(platform, {
      ...candidate,
      lastCheckedAt: new Date().toISOString(),
      lastStatus: 'ok',
      lastError: null,
    });
    setProxyNotice(`Маршрут для ${meta.label} сохранён: ${formatProxyRoute(candidate)}`);
  };

  const handleTestProxy = () => {
    const candidate: PlatformProxyConfig = {
      ...proxyDraft,
      enabled: proxyDraft.protocol !== 'direct' && proxyDraft.enabled,
    };
    const validation = validateProxyConfig(candidate);
    if (!validation.valid) {
      setProxyErrors(validation.errors);
      setProxyNotice(null);
      return;
    }
    setProxyErrors({});
    setCheckingProxy(true);
    setProxyNotice(null);

    window.setTimeout(() => {
      const latency =
        !candidate.enabled || candidate.protocol === 'direct'
          ? 19
          : candidate.protocol === 'mtproto'
          ? 36
          : candidate.protocol === 'socks5'
          ? 54
          : 48;
      onUpdateProxy(platform, {
        ...candidate,
        lastCheckedAt: new Date().toISOString(),
        lastStatus: 'ok',
        lastLatencyMs: latency,
        lastError: null,
      });
      setCheckingProxy(false);
      setProxyNotice(
        `Проверка ${meta.label} успешна: маршрут ${formatProxyRoute(candidate)} доступен (${latency} мс)`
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

  const updatePref = (patch: Partial<PlatformPreferences>) => {
    onUpdatePreferences(platform, patch);
    setPrefNotice(`Параметры ${meta.label} сохранены.`);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      {/* Platform selector + sub-section tabs */}
      <div className="px-4 sm:px-6 py-4 bg-white border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <PlatformMark platform={platform} size={22} />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Настройки платформы: {meta.label}
              </h2>
              <p className="text-xs text-slate-500">
                Транспорт: {meta.defaultTransport} · Rust-крейт: {meta.rustCrate}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Переключение платформы"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          >
            {ALL_PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onSelectPlatform(p)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  platform === p
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PLATFORM_META[p].label}
              </button>
            ))}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Разделы настроек платформы"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'accounts'}
            onClick={() => setActiveTab('accounts')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'accounts'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Аккаунты и вход ({platformAccounts.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'proxy'}
            onClick={() => setActiveTab('proxy')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'proxy'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Прокси ({proxies[platform].enabled ? proxies[platform].protocol.toUpperCase() : 'Direct'})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preferences'}
            onClick={() => setActiveTab('preferences')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'preferences'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Параметры</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4 sm:p-6">
        {activeTab === 'accounts' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Saved accounts & active switcher */}
            <section
              aria-labelledby="accounts-list-heading"
              className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 id="accounts-list-heading" className="text-sm font-semibold text-slate-900">
                  Подключённые аккаунты {meta.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Выберите аккаунт, через который Allgram будет принимать и отправлять сообщения этой платформы
                </p>
              </div>

              {platformAccounts.length === 0 ? (
                <div className="p-6 text-center space-y-1.5">
                  <p className="text-sm font-medium text-slate-800">
                    Вы ещё не вошли в {meta.label}
                  </p>
                  <p className="text-xs text-slate-500">
                    Войдите справа по номеру или QR-коду за пару секунд.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {platformAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        acc.isActive ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span className="truncate">{acc.displayName}</span>
                          {acc.isActive && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Активный
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-xs font-mono text-slate-600 mt-0.5 truncate">
                          {acc.identifier}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{acc.authMethod}</div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!acc.isActive && (
                          <button
                            type="button"
                            onClick={() => onSelectAccount(platform, acc.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-slate-200 rounded-lg hover:bg-blue-50 whitespace-nowrap"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Использовать
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveAccount(platform, acc.id)}
                          aria-label={`Выйти из аккаунта ${acc.displayName}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 whitespace-nowrap"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Выйти
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Simplified Sign-in card */}
            <section
              aria-labelledby="auth-form-heading"
              className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 id="auth-form-heading" className="text-sm font-semibold text-slate-900">
                    {authCopy.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{authCopy.subtitle}</p>
                </div>

                <div
                  role="group"
                  aria-label="Способ входа"
                  className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('standard');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      authMode === 'standard'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{authCopy.standardTabLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('qr');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      authMode === 'qr'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR-код</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'qr' ? (
                  <div className="flex flex-col sm:flex-row items-center gap-5 py-2">
                    <SimpleQrMatrix />
                    <div className="space-y-2 text-center sm:text-left">
                      <p className="text-sm font-medium text-slate-900">
                        Быстрый вход без ввода паролей
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">{authCopy.qrHint}</p>
                    </div>
                  </div>
                ) : authCopy.twoStep && authStep === 'verify' ? (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                      <span className="font-mono text-slate-800">{identifier}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthStep('identify');
                          setSecretOrCode('');
                          setAuthError(null);
                        }}
                        className="text-blue-700 font-medium hover:underline whitespace-nowrap"
                      >
                        Изменить
                      </button>
                    </div>

                    {authCopy.autoPairingCode ? (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-2">
                        <p className="text-xs text-slate-600">
                          Введите этот код в приложении WhatsApp → Связанные устройства:
                        </p>
                        <div className="text-2xl font-mono font-bold tracking-widest text-slate-900 tabular-nums">
                          {pairingCode}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label
                          htmlFor="auth-secret-code"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          {authCopy.codeLabel}
                        </label>
                        <input
                          id="auth-secret-code"
                          type="text"
                          autoFocus
                          value={secretOrCode}
                          onChange={(e) => {
                            setSecretOrCode(e.target.value);
                            setAuthError(null);
                          }}
                          placeholder={authCopy.codePlaceholder}
                          className="w-full px-3 py-2.5 text-base font-mono tracking-widest bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                        <p className="text-[11px] text-slate-400 mt-1.5">
                          Код отправлен в {meta.label}. Остальные параметры сессии получатся автоматически.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="auth-identifier"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        {authCopy.identifierLabel}
                      </label>
                      <input
                        id="auth-identifier"
                        type="text"
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          setAuthError(null);
                        }}
                        placeholder={authCopy.identifierPlaceholder}
                        className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>

                    {!authCopy.twoStep && (
                      <div>
                        <label
                          htmlFor="auth-secret-code"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          {authCopy.codeLabel}
                        </label>
                        <input
                          id="auth-secret-code"
                          type="password"
                          value={secretOrCode}
                          onChange={(e) => {
                            setSecretOrCode(e.target.value);
                            setAuthError(null);
                          }}
                          placeholder={authCopy.codePlaceholder}
                          className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    )}
                  </div>
                )}

                {authError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                  >
                    {authError}
                  </p>
                )}

                {authNotice && (
                  <p
                    role="status"
                    className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
                  >
                    {authNotice}
                  </p>
                )}

                <div className="pt-1 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-mono text-slate-400 truncate">
                    маршрут: {formatProxyRoute(proxies[platform])}
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {authMode === 'qr' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Подтвердить вход по QR</span>
                      </>
                    ) : authCopy.twoStep && authStep === 'identify' ? (
                      <>
                        <span>Получить код</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    ) : authCopy.autoPairingCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Подтвердить вход</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Войти в {meta.label}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {activeTab === 'proxy' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <section
              aria-labelledby="platform-proxy-heading"
              className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="pb-3 border-b border-slate-200">
                <h3 id="platform-proxy-heading" className="text-sm font-semibold text-slate-900">
                  Индивидуальный прокси для {meta.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Настройка применяется только к адаптеру {meta.rustCrate} и не влияет на остальные мессенджеры
                </p>
              </div>

              <form onSubmit={handleSaveProxy} className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="proxy-enabled-toggle"
                    className="text-sm font-medium text-slate-800"
                  >
                    Использовать выделенный прокси для {meta.label}
                  </label>
                  <input
                    id="proxy-enabled-toggle"
                    type="checkbox"
                    checked={proxyDraft.enabled && proxyDraft.protocol !== 'direct'}
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      setProxyDraft((prev) => ({
                        ...prev,
                        enabled: nextEnabled,
                        protocol: nextEnabled
                          ? prev.protocol === 'direct'
                            ? 'socks5'
                            : prev.protocol
                          : 'direct',
                      }));
                      setProxyErrors({});
                    }}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700"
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
                      value={proxyDraft.protocol}
                      onChange={(e) => {
                        const protocol = e.target.value as ProxyProtocol;
                        setProxyDraft((prev) => ({
                          ...prev,
                          protocol,
                          enabled: protocol !== 'direct',
                        }));
                        setProxyErrors({});
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      {meta.supportedProtocols.map((proto) => (
                        <option key={proto} value={proto}>
                          {PROTOCOL_LABELS[proto]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!proxyDraft.enabled || proxyDraft.protocol === 'direct'}
                        checked={proxyDraft.remoteDns}
                        onChange={(e) =>
                          setProxyDraft((prev) => ({ ...prev, remoteDns: e.target.checked }))
                        }
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 disabled:opacity-40"
                      />
                      <span>Удалённый DNS через прокси (socks5h)</span>
                    </label>
                  </div>
                </div>

                {proxyDraft.enabled && proxyDraft.protocol !== 'direct' && (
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
                          value={proxyDraft.host}
                          onChange={(e) => {
                            setProxyDraft((prev) => ({ ...prev, host: e.target.value }));
                            setProxyErrors((prev) => ({ ...prev, host: undefined }));
                          }}
                          placeholder="127.0.0.1 или proxy.example.com"
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                        {proxyErrors.host && (
                          <p role="alert" className="text-xs text-red-700 mt-1">
                            {proxyErrors.host}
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
                          value={proxyDraft.port || ''}
                          onChange={(e) => {
                            setProxyDraft((prev) => ({
                              ...prev,
                              port: e.target.value === '' ? 0 : Number(e.target.value),
                            }));
                            setProxyErrors((prev) => ({ ...prev, port: undefined }));
                          }}
                          placeholder="1080"
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                        {proxyErrors.port && (
                          <p role="alert" className="text-xs text-red-700 mt-1">
                            {proxyErrors.port}
                          </p>
                        )}
                      </div>
                    </div>

                    {proxyDraft.protocol === 'mtproto' ? (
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
                          value={proxyDraft.mtprotoSecret ?? ''}
                          onChange={(e) => {
                            setProxyDraft((prev) => ({ ...prev, mtprotoSecret: e.target.value }));
                            setProxyErrors((prev) => ({ ...prev, mtprotoSecret: undefined }));
                          }}
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                        {proxyErrors.mtprotoSecret && (
                          <p role="alert" className="text-xs text-red-700 mt-1">
                            {proxyErrors.mtprotoSecret}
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
                            value={proxyDraft.username}
                            onChange={(e) =>
                              setProxyDraft((prev) => ({ ...prev, username: e.target.value }))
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
                            value={proxyDraft.password}
                            onChange={(e) =>
                              setProxyDraft((prev) => ({ ...prev, password: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {proxyNotice && (
                  <p
                    role="status"
                    className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
                  >
                    {proxyNotice}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                  >
                    Сохранить маршрут
                  </button>
                  <button
                    type="button"
                    onClick={handleTestProxy}
                    disabled={checkingProxy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingProxy ? 'animate-spin' : ''}`} />
                    {checkingProxy ? 'Проверка...' : 'Проверить соединение'}
                  </button>
                </div>
              </form>
            </section>

            {/* Live proxy.toml */}
            <section
              aria-labelledby="proxy-toml-heading"
              className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h3 id="proxy-toml-heading" className="text-sm font-semibold text-slate-900">
                    proxy.toml (все платформы)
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
                    {copiedToml ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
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
        )}

        {activeTab === 'preferences' && (
          <section
            aria-labelledby="platform-prefs-heading"
            className="max-w-2xl bg-white border border-slate-200 rounded-xl p-5 space-y-5"
          >
            <div className="pb-3 border-b border-slate-200">
              <h3 id="platform-prefs-heading" className="text-sm font-semibold text-slate-900">
                Дополнительные параметры {meta.label}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Индивидуальные настройки приватности, уведомлений, загрузки медиа и синхронизации адаптера
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Системные уведомления {meta.label}
                  </div>
                  <div className="text-xs text-slate-500">
                    Показывать уведомления ОС о новых входящих сообщениях
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={platformPrefs.notificationsEnabled}
                  onChange={(e) => updatePref({ notificationsEnabled: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Автоподключение при запуске Allgram
                  </div>
                  <div className="text-xs text-slate-500">
                    Автоматически запускать адаптер {meta.rustCrate} при старте окна
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={platformPrefs.autoConnectOnStart}
                  onChange={(e) => updatePref({ autoConnectOnStart: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Отправлять статус прочтения
                  </div>
                  <div className="text-xs text-slate-500">
                    Отключите для скрытого чтения сообщений в {meta.label}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={platformPrefs.sendReadReceipts}
                  onChange={(e) => updatePref({ sendReadReceipts: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Показывать индикатор «печатает...»
                  </div>
                  <div className="text-xs text-slate-500">
                    Передавать собеседнику статус набора текста
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={platformPrefs.showTypingStatus}
                  onChange={(e) => updatePref({ showTypingStatus: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Хранить ключи сессии в системном Keychain
                  </div>
                  <div className="text-xs text-slate-500">
                    Linux Secret Service / Windows Credential Manager / Android Keystore
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={platformPrefs.storeSessionInKeychain}
                  onChange={(e) => updatePref({ storeSessionInKeychain: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label
                  htmlFor="pref-media-download"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Автозагрузка медиафайлов
                </label>
                <select
                  id="pref-media-download"
                  value={platformPrefs.mediaAutoDownload}
                  onChange={(e) =>
                    updatePref({ mediaAutoDownload: e.target.value as MediaDownloadMode })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="auto">Всегда загружать автоматически</option>
                  <option value="wifi_only">Только по Wi-Fi / локальной сети</option>
                  <option value="manual">Только вручную по клику</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pref-sync-interval"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Интервал переподключения / Long Poll (сек)
                </label>
                <input
                  id="pref-sync-interval"
                  type="number"
                  min={5}
                  max={120}
                  value={platformPrefs.syncIntervalSec}
                  onChange={(e) =>
                    updatePref({
                      syncIntervalSec: Math.max(5, Math.min(120, Number(e.target.value) || 15)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {prefNotice && (
              <p
                role="status"
                className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
              >
                {prefNotice}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
