import { FormEvent, useState } from 'react';
import { GitMerge, Unlink, X } from 'lucide-react';
import { Identity, PLATFORM_META } from '../core/types';
import { ContactAvatar, PlatformMark } from './PlatformMark';

interface MergeIdentityModalProps {
  mode: 'merge' | 'manage';
  identities: Identity[];
  activeIdentity: Identity | null;
  onClose: () => void;
  onMerge: (identityIds: string[], name: string, note: string) => string | null;
  onUnlink: (identityId: string, channelId: string) => string | null;
}

export function MergeIdentityModal({
  mode,
  identities,
  activeIdentity,
  onClose,
  onMerge,
  onUnlink,
}: MergeIdentityModalProps) {
  const [tab, setTab] = useState<'merge' | 'manage'>(mode);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    // Pre-check obvious unmerged duplicate pair if present and opened in merge mode
    if (mode === 'merge') {
      const hasDmitryPair =
        identities.some((i) => i.id === 'id-dmitry-vk') &&
        identities.some((i) => i.id === 'id-dmitry-wa');
      if (hasDmitryPair) return ['id-dmitry-vk', 'id-dmitry-wa'];
    }
    return activeIdentity ? [activeIdentity.id] : [];
  });
  const [mergedName, setMergedName] = useState<string>(() => {
    if (
      mode === 'merge' &&
      identities.some((i) => i.id === 'id-dmitry-vk') &&
      identities.some((i) => i.id === 'id-dmitry-wa')
    ) {
      return 'Дмитрий Орлов';
    }
    return activeIdentity?.name.replace(/\s*\((Telegram|Discord|VK|WhatsApp)\)\s*$/i, '') ?? '';
  });
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const toggleSelect = (id: string) => {
    setError(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmitMerge = (e: FormEvent) => {
    e.preventDefault();
    const err = onMerge(selectedIds, mergedName, note);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  const handleUnlink = (channelId: string) => {
    if (!activeIdentity) return;
    const err = onUnlink(activeIdentity.id, channelId);
    if (err) {
      setError(err);
    } else {
      setError(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="identity-modal-title" className="text-base font-semibold text-slate-900">
              Объединение и управление личностями
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Связывайте аккаунты одного человека из разных мессенджеров в единую ленту
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно управления личностями"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('merge');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'merge'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Объединить чаты
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('manage');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'manage'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Каналы текущей личности
            </button>
          </div>
        </div>

        {tab === 'merge' ? (
          <form onSubmit={handleSubmitMerge} className="flex flex-col flex-1 min-h-0">
            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label
                  htmlFor="merged-identity-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Имя объединённой личности
                </label>
                <input
                  id="merged-identity-name"
                  type="text"
                  value={mergedName}
                  onChange={(e) => {
                    setMergedName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Например: Дмитрий Орлов"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="merged-identity-note"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Заметка или роль (необязательно)
                </label>
                <input
                  id="merged-identity-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Например: Бэкенд-разработчик · VK и WhatsApp"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-slate-700 mb-2">
                  Выберите чаты для объединения (выбрано: {selectedIds.length})
                </p>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-56 overflow-y-auto">
                  {identities.map((item) => {
                    const checked = selectedIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-center gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                          checked ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(item.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        />
                        <ContactAvatar
                          name={item.name}
                          initials={item.initials}
                          avatarUrl={item.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                            {item.channels.map((ch, idx) => (
                              <span key={ch.id} className="inline-flex items-center gap-1">
                                {idx > 0 && <span aria-hidden="true">·</span>}
                                <PlatformMark platform={ch.platform} size={13} />
                                <span>{ch.handle}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                <GitMerge className="w-3.5 h-3.5" />
                Объединить в личность
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 space-y-4 overflow-y-auto">
            {activeIdentity ? (
              <>
                <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
                  <ContactAvatar
                    name={activeIdentity.name}
                    initials={activeIdentity.initials}
                    avatarUrl={activeIdentity.avatarUrl}
                    size="md"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{activeIdentity.name}</div>
                    <div className="text-xs text-slate-500">{activeIdentity.roleOrNote}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-700">
                    Привязанные каналы ({activeIdentity.channels.length})
                  </p>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                    {activeIdentity.channels.map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                            <PlatformMark platform={ch.platform} size={15} showLabel />
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-xs text-slate-600 truncate">
                              {ch.handle}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                            {ch.externalChatId}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={activeIdentity.channels.length <= 1}
                          onClick={() => handleUnlink(ch.id)}
                          aria-label={`Отвязать канал ${PLATFORM_META[ch.platform].label}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                          Отвязать
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">Выберите личность в списке чатов.</p>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Готово
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
