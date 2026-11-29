import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search, Send, Shield, SlidersHorizontal } from 'lucide-react';
import {
  formatProxyRoute,
  formatShortTime,
  getLastMessageForIdentity,
  getMessagesForIdentity,
} from '../core/messengerLogic';
import { ALL_PLATFORMS, AppState, PLATFORM_META, Platform } from '../core/types';
import { ContactAvatar, PlatformMark } from './PlatformMark';

interface InboxViewProps {
  state: AppState;
  onSelectIdentity: (id: string) => void;
  onSendMessage: (identityId: string, platform: Platform, text: string) => string | null;
  onOpenMergeModal: (mode: 'merge' | 'manage') => void;
  onGoToProxies: (platform: Platform) => void;
}

export function InboxView({
  state,
  onSelectIdentity,
  onSendMessage,
  onOpenMergeModal,
  onGoToProxies,
}: InboxViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [listPlatformFilter, setListPlatformFilter] = useState<Platform | 'all'>('all');
  const [feedPlatformFilter, setFeedPlatformFilter] = useState<Platform | 'all'>('all');
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const activeIdentity = useMemo(
    () =>
      state.identities.find((i) => i.id === state.selectedIdentityId) ??
      state.identities[0] ??
      null,
    [state.identities, state.selectedIdentityId]
  );

  const [composePlatform, setComposePlatform] = useState<Platform>(
    activeIdentity?.channels[0]?.platform ?? 'telegram'
  );

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  // Keep composePlatform valid when switching identities or unlinking channels
  useEffect(() => {
    if (!activeIdentity) return;
    const hasPlatform = activeIdentity.channels.some((ch) => ch.platform === composePlatform);
    if (!hasPlatform && activeIdentity.channels[0]) {
      setComposePlatform(activeIdentity.channels[0].platform);
    }
    if (
      feedPlatformFilter !== 'all' &&
      !activeIdentity.channels.some((ch) => ch.platform === feedPlatformFilter)
    ) {
      setFeedPlatformFilter('all');
    }
  }, [activeIdentity, composePlatform, feedPlatformFilter]);

  const filteredIdentities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.identities.filter((id) => {
      const matchesPlatform =
        listPlatformFilter === 'all' ||
        id.channels.some((ch) => ch.platform === listPlatformFilter);
      if (!matchesPlatform) return false;
      if (!q) return true;
      return (
        id.name.toLowerCase().includes(q) ||
        id.roleOrNote.toLowerCase().includes(q) ||
        id.channels.some((ch) => ch.handle.toLowerCase().includes(q))
      );
    });
  }, [state.identities, searchQuery, listPlatformFilter]);

  const activeMessages = useMemo(() => {
    if (!activeIdentity) return [];
    return getMessagesForIdentity(state, activeIdentity.id, feedPlatformFilter);
  }, [state, activeIdentity, feedPlatformFilter]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, activeIdentity?.id]);

  const handleSelectContact = (id: string) => {
    onSelectIdentity(id);
    setFeedPlatformFilter('all');
    setSendError(null);
    setMobileShowChat(true);
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdentity) return;
    const err = onSendMessage(activeIdentity.id, composePlatform, draft);
    if (err) {
      setSendError(err);
      return;
    }
    setDraft('');
    setSendError(null);
  };

  const activeComposeProxy = state.proxies[composePlatform];
  const unmergedDuplicatesHint =
    state.identities.some((i) => i.id === 'id-dmitry-vk') &&
    state.identities.some((i) => i.id === 'id-dmitry-wa');

  return (
    <div className="flex flex-1 min-h-0 bg-white">
      {/* Left pane: Identity & Chat list */}
      <section
        aria-label="Список чатов и личностей"
        className={`${
          mobileShowChat ? 'hidden lg:flex' : 'flex'
        } w-full lg:w-[340px] xl:w-[372px] shrink-0 flex-col border-r border-slate-200 bg-white min-h-0`}
      >
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="relative">
            <label htmlFor="inbox-search" className="sr-only">
              Поиск по личностям и контактам
            </label>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              id="inbox-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск личности, ника или чата..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div
            role="group"
            aria-label="Фильтр по платформе"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setListPlatformFilter('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                listPlatformFilter === 'all'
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
                onClick={() => setListPlatformFilter(p)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  listPlatformFilter === p
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PLATFORM_META[p].short}
              </button>
            ))}
          </div>
        </div>

        {unmergedDuplicatesHint && (
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800">
                Найден дубль: Дмитрий Орлов (VK + WhatsApp)
              </p>
              <p className="text-xs text-slate-500 truncate">
                Можно объединить оба чата в одну личность
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenMergeModal('merge')}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-white border border-slate-200 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
            >
              Объединить
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredIdentities.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">Чаты не найдены</p>
              <p className="text-xs text-slate-500">
                Попробуйте сбросить фильтр платформы или изменить поисковый запрос.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setListPlatformFilter('all');
                }}
                className="mt-2 px-3 py-1.5 text-xs font-medium text-blue-700 hover:underline"
              >
                Сбросить фильтры
              </button>
            </div>
          ) : (
            filteredIdentities.map((identity) => {
              const isSelected = activeIdentity?.id === identity.id;
              const lastMsg = getLastMessageForIdentity(state, identity.id);

              return (
                <button
                  key={identity.id}
                  type="button"
                  onClick={() => handleSelectContact(identity.id)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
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
                      {identity.channels.map((ch, index) => (
                        <span
                          key={ch.id}
                          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          {index > 0 && <span aria-hidden="true">·</span>}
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
                        {lastMsg ? lastMsg.text : 'Нет сообщений в этом диалоге'}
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
      </section>

      {/* Right pane: Active Unified Conversation */}
      <section
        aria-label="Активный диалог"
        className={`${
          mobileShowChat ? 'flex' : 'hidden lg:flex'
        } flex-1 flex-col min-w-0 min-h-0 bg-slate-50/70`}
      >
        {activeIdentity ? (
          <>
            {/* Conversation header */}
            <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Назад к списку чатов"
                  className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <ContactAvatar
                  name={activeIdentity.name}
                  initials={activeIdentity.initials}
                  avatarUrl={activeIdentity.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {activeIdentity.name}
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                    <span className="truncate">{activeIdentity.roleOrNote}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Каналов: {activeIdentity.channels.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenMergeModal('manage')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Каналы личности
                </button>
              </div>
            </div>

            {/* Channel filter strip inside conversation */}
            <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Фильтр каналов внутри ленты"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
              >
                <button
                  type="button"
                  onClick={() => setFeedPlatformFilter('all')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    feedPlatformFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Единая лента ({activeIdentity.channels.length})
                </button>
                {activeIdentity.channels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setFeedPlatformFilter(ch.platform)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      feedPlatformFilter === ch.platform
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <PlatformMark platform={ch.platform} size={13} />
                    <span>{PLATFORM_META[ch.platform].label}</span>
                  </button>
                ))}
              </div>

              <div className="text-xs text-slate-500 flex items-center gap-2 overflow-x-auto">
                {activeIdentity.channels.map((ch, idx) => (
                  <span key={ch.id} className="inline-flex items-center gap-1 whitespace-nowrap">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="font-mono text-[11px] text-slate-600">{ch.handle}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Chronological unified messages list */}
            <div
              data-testid="message-feed"
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4"
            >
              {activeMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <p className="text-sm font-medium text-slate-800">
                    В выбранном канале пока нет сообщений
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    Отправьте первое сообщение ниже или переключите фильтр на «Единая лента».
                  </p>
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isMe = msg.sender === 'me';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-1 px-0.5">
                        <PlatformMark platform={msg.platform} size={13} />
                        <span className="font-medium text-slate-700">
                          {PLATFORM_META[msg.platform].label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{msg.senderLabel}</span>
                        <span aria-hidden="true">·</span>
                        <time className="font-mono tabular-nums">
                          {formatShortTime(msg.timestamp)}
                        </time>
                      </div>

                      <div
                        className={`max-w-[85%] sm:max-w-[70%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                          isMe
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-900 border border-slate-200'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        <div
                          className={`mt-1.5 pt-1.5 border-t text-[11px] font-mono truncate ${
                            isMe
                              ? 'border-slate-700/80 text-slate-300'
                              : 'border-slate-100 text-slate-400'
                          }`}
                        >
                          маршрут: {msg.deliveryRoute}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Unified composer with per-platform routing selector */}
            <form
              onSubmit={handleSend}
              className="px-4 sm:px-6 py-3.5 bg-white border-t border-slate-200 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <label htmlFor="compose-platform-select" className="text-slate-600 font-medium">
                    Отправить через:
                  </label>
                  <select
                    id="compose-platform-select"
                    value={composePlatform}
                    onChange={(e) => {
                      setComposePlatform(e.target.value as Platform);
                      setSendError(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  >
                    {activeIdentity.channels.map((ch) => (
                      <option key={ch.id} value={ch.platform}>
                        {PLATFORM_META[ch.platform].label} ({ch.handle})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => onGoToProxies(composePlatform)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-700 transition-colors font-mono truncate max-w-full"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {PLATFORM_META[composePlatform].short}: {formatProxyRoute(activeComposeProxy)}
                  </span>
                </button>
              </div>

              {sendError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                >
                  {sendError}
                </p>
              )}

              <div className="flex items-center gap-2.5">
                <label htmlFor="message-composer-input" className="sr-only">
                  Текст сообщения
                </label>
                <input
                  id="message-composer-input"
                  type="text"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (sendError) setSendError(null);
                  }}
                  placeholder={`Написать ${activeIdentity.name} через ${PLATFORM_META[composePlatform].label}...`}
                  className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>Отправить</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-sm text-slate-500">
            Выберите личность в списке слева, чтобы открыть объединённую переписку.
          </div>
        )}
      </section>
    </div>
  );
}
