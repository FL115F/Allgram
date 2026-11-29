import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Send, Shield, SlidersHorizontal, UserCheck } from 'lucide-react';
import {
  formatProxyRoute,
  formatShortTime,
  getActiveAccount,
  getMessagesForIdentity,
} from '../core/messengerLogic';
import { AppState, PLATFORM_META, Platform } from '../core/types';
import { ContactAvatar, PlatformMark } from './PlatformMark';

interface ConversationPaneProps {
  state: AppState;
  onSendMessage: (identityId: string, platform: Platform, text: string) => string | null;
  onOpenManageIdentity: () => void;
  onOpenPlatformSettings: (platform: Platform, tab?: 'accounts' | 'proxy' | 'preferences') => void;
  onMobileBack?: () => void;
}

export function ConversationPane({
  state,
  onSendMessage,
  onOpenManageIdentity,
  onOpenPlatformSettings,
  onMobileBack,
}: ConversationPaneProps) {
  const [feedPlatformFilter, setFeedPlatformFilter] = useState<Platform | 'all'>('all');
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);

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

  const activeMessages = useMemo(() => {
    if (!activeIdentity) return [];
    return getMessagesForIdentity(state, activeIdentity.id, feedPlatformFilter);
  }, [state, activeIdentity, feedPlatformFilter]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, activeIdentity?.id]);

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

  if (!activeIdentity) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-slate-500 bg-slate-50">
        Выберите личность или чат в боковой панели слева.
      </div>
    );
  }

  const activeComposeProxy = state.proxies[composePlatform];
  const activeSenderAccount = getActiveAccount(state, composePlatform);

  return (
    <section
      aria-label="Активный диалог"
      className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-50/70"
    >
      {/* Conversation header */}
      <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onMobileBack && (
            <button
              type="button"
              onClick={onMobileBack}
              aria-label="Назад к списку чатов"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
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
              <span className="tabular-nums">Каналов: {activeIdentity.channels.length}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenManageIdentity}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Каналы личности
        </button>
      </div>

      {/* Channel filter strip */}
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

      {/* Messages feed */}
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
                  <time className="font-mono tabular-nums">{formatShortTime(msg.timestamp)}</time>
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

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="px-4 sm:px-6 py-3.5 bg-white border-t border-slate-200 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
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
              onClick={() => onOpenPlatformSettings(composePlatform, 'accounts')}
              className={`inline-flex items-center gap-1.5 text-xs transition-colors ${
                activeSenderAccount
                  ? 'text-slate-500 hover:text-blue-700'
                  : 'text-amber-700 font-medium hover:underline'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {activeSenderAccount
                  ? `Аккаунт: ${activeSenderAccount.displayName}`
                  : `Войти в ${PLATFORM_META[composePlatform].label}`}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenPlatformSettings(composePlatform, 'proxy')}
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
    </section>
  );
}
