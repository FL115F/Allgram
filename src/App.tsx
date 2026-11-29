/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { ArrowLeft, Download, GitMerge, Trash2 } from 'lucide-react';
import { ChatSidebar } from './components/ChatSidebar';
import { CliView } from './components/CliView';
import { ConversationPane } from './components/ConversationPane';
import { MergeIdentityModal } from './components/MergeIdentityModal';
import {
  PlatformSettingsTab,
  PlatformSettingsView,
} from './components/PlatformSettingsView';
import { RustDocsView } from './components/RustDocsView';
import { CLI_HELP_TEXT, executeCliCommand } from './core/cliEngine';
import {
  addPlatformAccount,
  generateProxyToml,
  mergeIdentities,
  removePlatformAccount,
  selectPlatformAccount,
  sendMessageToIdentity,
  unlinkChannelFromIdentity,
  updatePlatformPreferences,
} from './core/messengerLogic';
import { createInitialState } from './core/seedData';
import {
  fetchNativeRuntimeInfo,
  NativeRuntimeInfo,
  syncAccountToNativeCore,
  syncProxyToNativeCore,
} from './core/tauriBridge';
import {
  AppState,
  CliLine,
  PLATFORM_META,
  Platform,
  PlatformAuthInput,
  PlatformPreferences,
  PlatformProxyConfig,
  WorkspaceSection,
} from './core/types';
import { REPO_FILES } from './data/repoDocuments';

const STORAGE_KEY = 'allgram_workspace_state_v1';

function loadInitialState(): AppState {
  const fallback = createInitialState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.identities) || !parsed.proxies) {
      return fallback;
    }
    return {
      ...fallback,
      ...parsed,
      accounts: {
        ...fallback.accounts,
        ...(parsed.accounts ?? {}),
      },
      preferences: {
        ...fallback.preferences,
        ...(parsed.preferences ?? {}),
      },
    };
  } catch {
    return fallback;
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

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [section, setSection] = useState<WorkspaceSection>('inbox');
  const [settingsPlatform, setSettingsPlatform] = useState<Platform>('telegram');
  const [settingsTab, setSettingsTab] = useState<PlatformSettingsTab>('accounts');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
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

  const handleSelectIdentity = (id: string) => {
    setState((prev) => ({
      ...prev,
      selectedIdentityId: id,
      identities: prev.identities.map((item) =>
        item.id === id ? { ...item, unreadCount: 0 } : item
      ),
    }));
    setSection('inbox');
    setMobileShowDetail(true);
  };

  const handleOpenPlatformSettings = (
    platform: Platform,
    tab: PlatformSettingsTab = 'accounts'
  ) => {
    setSettingsPlatform(platform);
    setSettingsTab(tab);
    setSection('platform_settings');
    setMobileShowDetail(true);
  };

  const handleOpenSection = (nextSection: WorkspaceSection) => {
    setSection(nextSection);
    if (nextSection === 'cli' || nextSection === 'docs' || nextSection === 'platform_settings') {
      setMobileShowDetail(true);
    } else {
      setMobileShowDetail(false);
    }
  };

  const handleSendMessage = (
    identityId: string,
    platform: Platform,
    text: string
  ): string | null => {
    const res = sendMessageToIdentity(state, identityId, platform, text);
    if (res.error) return res.error;
    setState(res.nextState);
    return null;
  };

  const handleMergeIdentities = (
    identityIds: string[],
    name: string,
    note: string
  ): string | null => {
    const res = mergeIdentities(state, identityIds, name, note);
    if (res.error) return res.error;
    setState(res.nextState);
    return null;
  };

  const handleUnlinkChannel = (identityId: string, channelId: string): string | null => {
    const res = unlinkChannelFromIdentity(state, identityId, channelId);
    if (res.error) return res.error;
    setState(res.nextState);
    return null;
  };

  const handleAddAccount = (input: PlatformAuthInput): string | null => {
    const res = addPlatformAccount(state, input);
    if (res.error) return res.error;
    setState(res.nextState);
    const created = res.nextState.accounts[input.platform].find((acc) => acc.isActive);
    if (created) {
      void syncAccountToNativeCore(created);
    }
    return null;
  };

  const handleSelectAccount = (platform: Platform, accountId: string) => {
    const nextState = selectPlatformAccount(state, platform, accountId);
    setState(nextState);
    const selected = nextState.accounts[platform].find((acc) => acc.id === accountId);
    if (selected) {
      void syncAccountToNativeCore(selected);
    }
  };

  const handleRemoveAccount = (platform: Platform, accountId: string) => {
    setState((prev) => removePlatformAccount(prev, platform, accountId));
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

  const handleUpdatePreferences = (
    platform: Platform,
    patch: Partial<PlatformPreferences>
  ) => {
    setState((prev) => updatePlatformPreferences(prev, platform, patch));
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

  const headerTitle =
    section === 'inbox'
      ? 'Чаты и личности'
      : section === 'platform_settings'
      ? `Настройки · ${PLATFORM_META[settingsPlatform].label}`
      : section === 'cli'
      ? 'CLI-терминал'
      : 'Rust и GitHub-документация';

  return (
    <div className="h-screen w-full flex bg-slate-50 text-slate-900 overflow-hidden">
      {/* Left Sidebar: Unified Identities/Chats List + Platform Settings Dock */}
      <div
        className={`${
          mobileShowDetail ? 'hidden lg:flex' : 'flex'
        } w-full lg:w-[348px] xl:w-[368px] shrink-0 h-full min-h-0`}
      >
        <ChatSidebar
          state={state}
          section={section}
          activePlatformSettings={settingsPlatform}
          nativeInfo={nativeInfo}
          onSelectIdentity={handleSelectIdentity}
          onOpenPlatformSettings={(platform) => handleOpenPlatformSettings(platform, 'accounts')}
          onOpenSection={handleOpenSection}
          onOpenMergeModal={() => setMergeModalMode('merge')}
          onResetDemo={handleResetDemo}
        />
      </div>

      {/* Right Main Pane: Active Chat / Platform Settings / CLI / Rust Docs */}
      <div
        className={`${
          mobileShowDetail ? 'flex' : 'hidden lg:flex'
        } flex-1 flex-col min-w-0 min-h-0`}
      >
        <header className="h-12 md:h-14 shrink-0 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              aria-label="Назад к списку чатов и платформ"
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {headerTitle}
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
            {section === 'platform_settings' && (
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

        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {section === 'inbox' && (
            <ConversationPane
              state={state}
              onSendMessage={handleSendMessage}
              onOpenManageIdentity={() => setMergeModalMode('manage')}
              onOpenPlatformSettings={handleOpenPlatformSettings}
            />
          )}

          {section === 'platform_settings' && (
            <PlatformSettingsView
              platform={settingsPlatform}
              initialTab={settingsTab}
              accounts={state.accounts}
              proxies={state.proxies}
              preferences={state.preferences}
              onSelectPlatform={(platform) => setSettingsPlatform(platform)}
              onAddAccount={handleAddAccount}
              onSelectAccount={handleSelectAccount}
              onRemoveAccount={handleRemoveAccount}
              onUpdateProxy={handleUpdateProxy}
              onUpdatePreferences={handleUpdatePreferences}
            />
          )}

          {section === 'cli' && <CliView lines={cliLines} onExecute={handleExecuteCli} />}

          {section === 'docs' && <RustDocsView />}
        </main>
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
