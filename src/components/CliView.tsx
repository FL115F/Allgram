import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Terminal as TerminalIcon } from 'lucide-react';
import { CliLine } from '../core/types';

interface CliViewProps {
  lines: CliLine[];
  onExecute: (command: string) => void;
}

const QUICK_COMMANDS = [
  { label: 'Статус платформ', cmd: 'status' },
  { label: 'Список личностей', cmd: 'identities list' },
  { label: 'Таблица прокси', cmd: 'proxy list' },
  { label: 'Чаты Discord', cmd: 'chats list --platform=discord' },
  { label: 'Прокси Discord -> 10.0.0.5', cmd: 'proxy set discord socks5 10.0.0.5:1080' },
  {
    label: 'Отправить в VK из CLI',
    cmd: 'send --platform=vk --to="Алексей Волков" --text="Проверка доставки через allgram-cli"',
  },
  {
    label: 'Объединить Дмитрия (VK + WA)',
    cmd: 'identities merge "Дмитрий Орлов" id-dmitry-vk id-dmitry-wa',
  },
  { label: 'Экспорт proxy.toml', cmd: 'export config' },
];

export function CliView({ lines, onExecute }: CliViewProps) {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [lines.length]);

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev.slice(0, 49)]);
    setHistoryIndex(-1);
    onExecute(trimmed);
    setInput('');
    inputRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runCommand(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(historyIndex + 1, history.length - 1);
      setHistoryIndex(nextIdx);
      setInput(history[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setInput(history[nextIdx]);
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 gap-4 bg-slate-50">
      {/* Quick action commands synced with live state */}
      <section aria-label="Быстрые CLI команды" className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Интерактивный терминал allgram-cli
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Все команды выполняются над живым состоянием приложения — отправленные сообщения, прокси и объединённые личности сразу отражаются в GUI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((item) => (
            <button
              key={item.cmd}
              type="button"
              onClick={() => runCommand(item.cmd)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Terminal surface */}
      <section
        aria-label="Вывод терминала allgram-cli"
        className="flex-1 min-h-[340px] flex flex-col bg-slate-900 text-slate-100 border border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2 text-xs text-slate-400 font-mono">
          <span className="inline-flex items-center gap-2">
            <TerminalIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>allgram-cli · локальный IPC-сокет</span>
          </span>
          <span>Введите «help» для справки</span>
        </div>

        <div
          data-testid="cli-output"
          className="flex-1 overflow-y-auto p-4 font-mono text-xs sm:text-[13px] leading-relaxed space-y-2.5"
        >
          {lines.map((line) => {
            if (line.kind === 'command') {
              return (
                <div key={line.id} className="text-slate-100 font-medium">
                  <span className="text-blue-400 select-none mr-2">allgram $</span>
                  <span>{line.text}</span>
                </div>
              );
            }
            if (line.kind === 'error') {
              return (
                <pre
                  key={line.id}
                  className="text-red-300 whitespace-pre-wrap break-words pl-3 border-l border-red-500/50"
                >
                  {line.text}
                </pre>
              );
            }
            if (line.kind === 'success') {
              return (
                <pre
                  key={line.id}
                  className="text-emerald-300 whitespace-pre-wrap break-words pl-3 border-l border-emerald-500/50"
                >
                  {line.text}
                </pre>
              );
            }
            return (
              <pre key={line.id} className="text-slate-300 whitespace-pre-wrap break-words">
                {line.text}
              </pre>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-slate-800 bg-slate-950/80 flex items-center gap-2.5"
        >
          <label htmlFor="cli-command-input" className="text-xs font-mono text-blue-400 shrink-0">
            allgram $
          </label>
          <input
            ref={inputRef}
            id="cli-command-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            spellCheck={false}
            placeholder='Например: send --platform=telegram --to="Алексей Волков" --text="Готово"'
            className="flex-1 bg-transparent text-xs sm:text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>Выполнить</span>
          </button>
        </form>
      </section>
    </div>
  );
}
