import { useMemo, useState } from 'react';
import { BookOpen, ChevronRight, RotateCcw, Search, Terminal } from 'lucide-react';
import {
  formatShortTime,
  getActiveAccount,
  getLastMessageForIdentity,
} from '../core/messengerLogic';
import { NativeRuntimeInfo } from '../core/tauriBridge';
import {
  ALL_PLATFORMS,
  AppState,
  PLATFORM_META,
  Platform,
  WorkspaceSection,
} from '../core/types';
import { ContactAvatar, PlatformMark } from './PlatformMark';

interface ChatSidebarProps {
  state: AppState;
  section: WorkspaceSection;
  activePlatformSettings: Platform;
  nativeInfo: NativeRuntimeInfo | null;
  onSelectIdentity: (id: string) => void;
  onOpenPlatformSettings: (platform: Platform) => void;
  onOpenSection: (section: WorkspaceSection) => void;
  onOpenMergeModal: () => void;
  onResetDemo: () => void;
}

export function ChatSidebar({
  state,
  section,
  activePlatformSettings,
  nativeInfo,
  onSelectIdentity,
  onOpenPlatformSettings,
  onOpenSection,
  onOpenMergeModal,
  onResetDemo,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<Platform | 'all'>('all');

  const filteredIdentities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.identities.filter((id) => {
      const matchesPlatform =
        platformFilter === 'all' || id.channels.some((ch) => ch.platform === platformFilter);
      if (!matchesPlatform) return false;
      if (!q) return true;
      return (
        id.name.toLowerCase().includes(q) ||
        id.roleOrNote.toLowerCase().includes(q) ||
        id.channels.some((ch) => ch.handle.toLowerCase().includes(q))
      );
    });
  }, [state.identities, searchQuery, platformFilter]);

  const unmergedDuplicatesHint =
    state.identities.some((i) => i.id === 'id-dmitry-vk') &&
    state.identities.some((i) => i.id === 'id-dmitry-wa');

  return (
    <aside
      aria-label="Список чатов и настройки платформ"
      className="w-full lg:w-[348px] xl:w-[368px] shrink-0 flex flex-col bg-white border-r border-slate-200 min-h-0 h-full"
    >
      {/* Top brand bar + compact CLI / Docs utility toggles */}
      <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => onOpenSection('inbox')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Allgram
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onOpenSection(section === 'cli' ? 'inbox' : 'cli')}
            aria-current={section === 'cli' ? 'page' : undefined}
            aria-label="Открыть CLI-терминал"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              section === 'cli'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>CLI</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenSection(section === 'docs' ? 'inbox' : 'docs')}
            aria-current={section === 'docs' ? 'page' : undefined}
            aria-label="Открыть Rust и GitHub документацию"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              section === 'docs'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Rust / Docs</span>
          </button>
        </div>
      </div>

      {/* Search & platform filter right inside the main sidebar */}
      <div className="p-3.5 border-b border-slate-200 space-y-2.5 shrink-0">
        <div className="relative">
          <label htmlFor="sidebar-chat-search" className="sr-only">
            Поиск по личностям и чатам
          </label>
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            id="sidebar-chat-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск личности, ника или чата..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div
          role="group"
          aria-label="Фильтр чатов по платформе"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setPlatformFilter('all')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              platformFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Все
          </button>
          {ALL_PLATFORMS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatformFilter(p)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                platformFilter === p
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PLATFORM_META[p].short}
            </button>
          ))}
        </div>
      </div>

      {/* Duplicate identity merge suggestion */}
      {unmergedDuplicatesHint && (
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-800 truncate">
              Дубль: Дмитрий Орлов (VK + WA)
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              Объедините чаты в одну личность
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMergeModal}
            className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-white border border-slate-200 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
          >
            Объединить
          </button>
        </div>
      )}

      {/* Scrollable Identities & Chats list */}
      <div
        role="region"
        aria-label="Список личностей и чатов"
        className="flex-1 overflow-y-auto divide-y divide-slate-100 min-h-0"
      >
        {filteredIdentities.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">Чаты не найдены</p>
            <p className="text-xs text-slate-500">
              Сбросьте фильтр платформы или измените запрос.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPlatformFilter('all');
              }}
              className="mt-1 px-3 py-1.5 text-xs font-medium text-blue-700 hover:underline"
            >
              Сбросить фильтры
            </button>
          </div>
        ) : (
          filteredIdentities.map((identity) => {
            const isSelected = section === 'inbox' && state.selectedIdentityId === identity.id;
            const lastMsg = getLastMessageForIdentity(state, identity.id);

            return (
              <button
                key={identity.id}
                type="button"
                onClick={() => onSelectIdentity(identity.id)}
                aria-current={isSelected ? 'true' : undefined}
                className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                  isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <ContactAvatar
                  name={identity.name}
                  initials={identity.initials}
                  avatarUrl={identity.avatarUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {identity.name}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {lastMsg ? formatShortTime(lastMsg.timestamp) : '—'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 overflow-hidden">
                    {identity.channels.map((ch, idx) => (
                      <span
                        key={ch.id}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <PlatformMark platform={ch.platform} size={12} />
                        <span>{PLATFORM_META[ch.platform].short}</span>
                      </span>
                    ))}
                    {identity.channels.length > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600 font-medium truncate">Личность</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p className="text-xs text-slate-600 truncate">
                      {lastMsg ? lastMsg.text : 'Нет сообщений'}
                    </p>
                    {identity.unreadCount > 0 && (
                      <span
                        aria-label={`Непрочитанных: ${identity.unreadCount}`}
                        className="text-xs font-mono font-semibold tabular-nums text-blue-700 shrink-0"
                      >
                        {identity.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Bottom docked Platform Settings: Auth, Account Switcher, Proxy, Preferences */}
      <section
        aria-label="Настройки платформ"
        className="border-t border-slate-200 bg-slate-50/70 p-3.5 space-y-2 shrink-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">Настройки платформ</span>
          <button
            type="button"
            onClick={onResetDemo}
            aria-label="Сбросить демо-данные"
            title="Сбросить демо-данные"
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <ul className="space-y-1">
          {ALL_PLATFORMS.map((p) => {
            const activeAcc = getActiveAccount(state, p);
            const proxy = state.proxies[p];
            const isSelected = section === 'platform_settings' && activePlatformSettings === p;
            return (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => onOpenPlatformSettings(p)}
                  aria-current={isSelected ? 'page' : undefined}
                  aria-label={`Настроить ${PLATFORM_META[p].label}`}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
                    isSelected
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200/80 text-slate-800 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium">
                      <PlatformMark platform={p} size={14} />
                      <span className="truncate">{PLATFORM_META[p].label}</span>
                      <span
                        aria-hidden="true"
                        className={isSelected ? 'text-slate-500' : 'text-slate-300'}
                      >
                        ·
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {proxy.enabled ? proxy.protocol : 'direct'}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] truncate mt-0.5 ${
                        isSelected
                          ? 'text-slate-300'
                          : activeAcc
                          ? 'text-slate-500'
                          : 'text-amber-700 font-medium'
                      }`}
                    >
                      {activeAcc ? activeAcc.displayName : 'Войти в аккаунт'}
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <p className="text-[11px] text-slate-400 pt-1">
          {nativeInfo
            ? `Нативное окно · ${nativeInfo.os} (${nativeInfo.arch})`
            : 'Rust · Linux · Windows · Android'}
        </p>
      </section>
    </aside>
  );
}
