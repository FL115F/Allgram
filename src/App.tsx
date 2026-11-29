/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  GitMerge,
  MessageSquare,
  RotateCcw,
  Shield,
  Terminal,
  Trash2,
} from 'lucide-react';
import { CliView } from './components/CliView';
import { InboxView } from './components/InboxView';
import { MergeIdentityModal } from './components/MergeIdentityModal';
import { PlatformMark } from './components/PlatformMark';
import { ProxyView } from './components/ProxyView';
import { RustDocsView } from './components/RustDocsView';
import { CLI_HELP_TEXT, executeCliCommand } from './core/cliEngine';
import {
  generateProxyToml,
  mergeIdentities,
  sendMessageToIdentity,
  unlinkChannelFromIdentity,
} from './core/messengerLogic';
import { createInitialState } from './core/seedData';
import {
  ALL_PLATFORMS,
  AppState,
  CliLine,
  Platform,
  PlatformProxyConfig,
  WorkspaceSection,
} from './core/types';
import { REPO_FILES } from './data/repoDocuments';
import {
  fetchNativeRuntimeInfo,
  NativeRuntimeInfo,
  syncProxyToNativeCore,
} from './core/tauriBridge';

const STORAGE_KEY = 'allgram_workspace_state_v1';

function loadInitialState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.identities) || !parsed.proxies) {
      return createInitialState();
    }
    return parsed;
  } catch {
    return createInitialState();
  }
}

const INITIAL_CLI_LINES: CliLine[] = [
  {
    id: 'cli-welcome',
    kind: 'output',
    text: CLI_HELP_TEXT,
    timestamp: new Date().toISOString(),
  },
];

const SECTION_META: Record<WorkspaceSection, { title: string; shortLabel: string }> = {
  inbox: { title: 'Чаты и личности', shortLabel: 'Чаты' },
  proxies: { title: 'Прокси по платформам', shortLabel: 'Прокси' },
  cli: { title: 'CLI-терминал', shortLabel: 'CLI' },
  docs: { title: 'Rust и GitHub-документация', shortLabel: 'Rust / Docs' },
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [section, setSection] = useState<WorkspaceSection>('inbox');
  const [proxyPlatform, setProxyPlatform] = useState<Platform>('telegram');
  const [mergeModalMode, setMergeModalMode] = useState<'merge' | 'manage' | null>(null);
  const [cliLines, setCliLines] = useState<CliLine[]>(INITIAL_CLI_LINES);
  const [nativeInfo, setNativeInfo] = useState<NativeRuntimeInfo | null>(null);

  useEffect(() => {
    void fetchNativeRuntimeInfo().then((info) => {
      if (info) setNativeInfo(info);
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted contexts
    }
  }, [state]);

  const activeIdentity =
    state.identities.find((i) => i.id === state.selectedIdentityId) ?? state.identities[0] ?? null;

  const totalUnread = state.identities.reduce((sum, id) => sum + id.unreadCount, 0);

  const handleSelectIdentity = (id: string) => {
    setState((prev) => ({
      ...prev,
      selectedIdentityId: id,
      identities: prev.identities.map((item) =>
        item.id === id ? { ...item, unreadCount: 0 } : item
      ),
    }));
  };

  const handleSendMessage = (
    identityId: string,
    platform: Platform,
    text: string
  ): string | null => {
    let errorMsg: string | null = null;
    setState((prev) => {
      const res = sendMessageToIdentity(prev, identityId, platform, text);
      if (res.error) {
        errorMsg = res.error;
        return prev;
      }
      return res.nextState;
    });
    return errorMsg;
  };

  const handleMergeIdentities = (
    identityIds: string[],
    name: string,
    note: string
  ): string | null => {
    let errorMsg: string | null = null;
    setState((prev) => {
      const res = mergeIdentities(prev, identityIds, name, note);
      if (res.error) {
        errorMsg = res.error;
        return prev;
      }
      return res.nextState;
    });
    return errorMsg;
  };

  const handleUnlinkChannel = (identityId: string, channelId: string): string | null => {
    let errorMsg: string | null = null;
    setState((prev) => {
      const res = unlinkChannelFromIdentity(prev, identityId, channelId);
      if (res.error) {
        errorMsg = res.error;
        return prev;
      }
      return res.nextState;
    });
    return errorMsg;
  };

  const handleUpdateProxy = (platform: Platform, nextConfig: PlatformProxyConfig) => {
    setState((prev) => ({
      ...prev,
      proxies: {
        ...prev.proxies,
        [platform]: nextConfig,
      },
    }));
    void syncProxyToNativeCore(platform, nextConfig);
  };

  const handleExecuteCli = (command: string) => {
    const now = new Date().toISOString();
    const res = executeCliCommand(state, command, now);

    if (res.clear) {
      setCliLines([]);
      return;
    }

    if (res.nextState !== state) {
      setState(res.nextState);
    }

    setCliLines((prev) => [
      ...prev,
      { id: `cmd-${Date.now()}-a`, kind: 'command', text: command, timestamp: now },
      ...(res.output
        ? [{ id: `out-${Date.now()}-b`, kind: res.kind, text: res.output, timestamp: now }]
        : []),
    ]);
  };

  const handleDownloadProxyToml = () => {
    const content = generateProxyToml(state.proxies);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proxy.toml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadReadme = () => {
    const readme = REPO_FILES.find((f) => f.id === 'readme');
    if (!readme) return;
    const blob = new Blob([readme.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = () => {
    const fresh = createInitialState();
    setState(fresh);
    setCliLines(INITIAL_CLI_LINES);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const navItems: {
    id: WorkspaceSection;
    label: string;
    shortLabel: string;
    icon: typeof MessageSquare;
    count?: number;
  }[] = [
    {
      id: 'inbox',
      label: 'Чаты и личности',
      shortLabel: 'Чаты',
      icon: MessageSquare,
      count: totalUnread > 0 ? totalUnread : undefined,
    },
    { id: 'proxies', label: 'Прокси по платформам', shortLabel: 'Прокси', icon: Shield },
    { id: 'cli', label: 'CLI-терминал', shortLabel: 'CLI', icon: Terminal },
    { id: 'docs', label: 'Rust и GitHub', shortLabel: 'Rust / Docs', icon: BookOpen },
  ];

  return (
    <div className="h-screen w-full flex flex-col md:flex-row bg-slate-50 text-slate-900 overflow-hidden">
      {/* Desktop Sidebar Navigation (248px) */}
      <aside
        aria-label="Основная навигация"
        className="hidden md:flex md:w-[248px] shrink-0 flex-col bg-white border-r border-slate-200"
      >
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setSection('inbox')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Allgram
          </button>
        </div>

        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active ? 'text-slate-300' : 'text-blue-700 font-semibold'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet per-platform active route overview */}
        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Маршруты платформ</span>
            <button
              type="button"
              onClick={handleResetDemo}
              aria-label="Сбросить демо-данные"
              title="Сбросить демо-данные"
              className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5">
            {ALL_PLATFORMS.map((p) => {
              const cfg = state.proxies[p];
              return (
                <li key={p}>
                  <button
                    type="button"
                    onClick={() => {
                      setProxyPlatform(p);
                      setSection('proxies');
                    }}
                    className="w-full flex items-center justify-between gap-2 text-xs py-1 text-left hover:text-blue-700 transition-colors"
                  >
                    <PlatformMark platform={p} size={13} showLabel className="text-slate-700" />
                    <span className="font-mono text-[11px] text-slate-500 truncate max-w-[110px]">
                      {cfg.enabled ? cfg.protocol : 'direct'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-100">
            {nativeInfo
              ? `Нативное окно · ${nativeInfo.os} (${nativeInfo.arch})`
              : 'Rust · Linux · Windows · Android'}
          </p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Workspace Header (compact 48px mobile / 56px desktop) */}
        <header className="h-12 md:h-14 shrink-0 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0 text-sm">
            <span
              className="md:hidden font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Allgram
            </span>
            <span className="md:hidden text-slate-300" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {SECTION_META[section].title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {section === 'inbox' && (
              <button
                type="button"
                onClick={() => setMergeModalMode('merge')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>Объединить чаты</span>
              </button>
            )}
            {section === 'proxies' && (
              <button
                type="button"
                onClick={handleDownloadProxyToml}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Скачать proxy.toml</span>
              </button>
            )}
            {section === 'cli' && (
              <button
                type="button"
                onClick={() => setCliLines([])}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Очистить вывод</span>
              </button>
            )}
            {section === 'docs' && (
              <button
                type="button"
                onClick={handleDownloadReadme}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Скачать README.md</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Viewport */}
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {section === 'inbox' && (
            <InboxView
              state={state}
              onSelectIdentity={handleSelectIdentity}
              onSendMessage={handleSendMessage}
              onOpenMergeModal={(mode) => setMergeModalMode(mode)}
              onGoToProxies={(platform) => {
                setProxyPlatform(platform);
                setSection('proxies');
              }}
            />
          )}

          {section === 'proxies' && (
            <ProxyView
              proxies={state.proxies}
              initialPlatform={proxyPlatform}
              onUpdateProxy={handleUpdateProxy}
            />
          )}

          {section === 'cli' && <CliView lines={cliLines} onExecute={handleExecuteCli} />}

          {section === 'docs' && <RustDocsView />}
        </main>

        {/* Mobile Bottom Navigation (56px; header 48px + nav 56px = 104px = 12.3% of 844px) */}
        <nav
          aria-label="Мобильная навигация"
          className="md:hidden h-14 shrink-0 bg-white border-t border-slate-200 grid grid-cols-4"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-blue-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Identity Merge & Manage Modal */}
      {mergeModalMode && (
        <MergeIdentityModal
          mode={mergeModalMode}
          identities={state.identities}
          activeIdentity={activeIdentity}
          onClose={() => setMergeModalMode(null)}
          onMerge={handleMergeIdentities}
          onUnlink={handleUnlinkChannel}
        />
      )}
    </div>
  );
}
