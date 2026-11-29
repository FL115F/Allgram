import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileText, Monitor, Smartphone, Terminal } from 'lucide-react';
import { REPO_FILES, RepoFileEntry } from '../data/repoDocuments';
import { MarkdownArticle } from './MarkdownArticle';

type DocsTab = 'docs' | 'rust' | 'targets';

const TARGET_MATRIX = [
  {
    os: 'Linux',
    arch: 'x86_64 · aarch64',
    runtime: 'Tauri v2 (WebKitGTK 4.1) · Отдельное окно',
    artifacts: 'allgram-desktop, .AppImage, .deb, allgram',
    ipc: '$XDG_RUNTIME_DIR/allgram.sock (0600)',
    buildCmd: './run-linux.sh   # или: npm run build && cd rust && cargo run --release --bin allgram-desktop',
  },
  {
    os: 'Windows',
    arch: 'x86_64-pc-windows-msvc',
    runtime: 'Tauri v2 (WebView2) · Отдельное окно',
    artifacts: 'allgram-desktop.exe, .msi, allgram.exe',
    ipc: '\\\\.\\pipe\\allgram-ipc (ACL пользователя)',
    buildCmd: 'npm run build; cd rust; cargo run --release --bin allgram-desktop',
  },
  {
    os: 'Android',
    arch: 'aarch64-linux-android · armv7',
    runtime: 'Tauri v2 Mobile + Android NDK (.so)',
    artifacts: 'Allgram-universal.apk, .aab',
    ipc: 'Локальный loopback IPC + Termux CLI',
    buildCmd: 'cd rust/apps/allgram-tauri && cargo tauri android init && cargo tauri android build --apk --aab',
  },
];

export function RustDocsView() {
  const [activeTab, setActiveTab] = useState<DocsTab>('docs');
  const [selectedFileId, setSelectedFileId] = useState<string>('readme');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleFiles = useMemo(
    () =>
      activeTab === 'targets'
        ? []
        : REPO_FILES.filter((f) => f.category === activeTab),
    [activeTab]
  );

  const selectedFile: RepoFileEntry = useMemo(() => {
    const match = visibleFiles.find((f) => f.id === selectedFileId);
    return match ?? visibleFiles[0] ?? REPO_FILES[0];
  }, [visibleFiles, selectedFileId]);

  const handleSwitchTab = (tab: DocsTab) => {
    setActiveTab(tab);
    if (tab === 'docs') setSelectedFileId('readme');
    if (tab === 'rust') setSelectedFileId('rust-workspace');
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDownload = (file: RepoFileEntry) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
      {/* Sub-navigation bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Разделы репозитория и документации"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'docs'}
            onClick={() => handleSwitchTab('docs')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'docs'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Документация GitHub ({REPO_FILES.filter((f) => f.category === 'docs').length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rust'}
            onClick={() => handleSwitchTab('rust')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'rust'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rust Workspace ({REPO_FILES.filter((f) => f.category === 'rust').length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'targets'}
            onClick={() => handleSwitchTab('targets')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'targets'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Сборка: Linux · Windows · Android
          </button>
        </div>

        <p className="text-xs text-slate-500">
          Все файлы ниже реально созданы в репозитории и готовы к публикации на GitHub (MIT)
        </p>
      </div>

      {activeTab === 'targets' ? (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица целевых операционных систем
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Единая кодовая база ядра на Rust (allgram-core, allgram-proxy, allgram-identity, allgram-adapters) без дублирования бизнес-логики
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">ОС</th>
                    <th className="py-2.5 px-4">Архитектура</th>
                    <th className="py-2.5 px-4">Стек интерфейса</th>
                    <th className="py-2.5 px-4">Артефакты релиза</th>
                    <th className="py-2.5 px-5">Локальный IPC для CLI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {TARGET_MATRIX.map((row) => (
                    <tr key={row.os} className="hover:bg-slate-50">
                      <td className="py-3.5 px-5 font-semibold text-slate-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          {row.os === 'Android' ? (
                            <Smartphone className="w-4 h-4 text-slate-500" />
                          ) : row.os === 'Linux' ? (
                            <Terminal className="w-4 h-4 text-slate-500" />
                          ) : (
                            <Monitor className="w-4 h-4 text-slate-500" />
                          )}
                          {row.os}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{row.arch}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">{row.runtime}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                        {row.artifacts}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-500">{row.ipc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {TARGET_MATRIX.map((row) => (
              <div
                key={row.os}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Сборка под {row.os}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopy(`build-${row.os}`, row.buildCmd)}
                      aria-label={`Скопировать команду сборки для ${row.os}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
                    >
                      {copiedId === `build-${row.os}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === `build-${row.os}` ? 'Скопировано' : 'Копировать'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{row.runtime}</p>
                </div>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                  <code>{row.buildCmd}</code>
                </pre>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* File sidebar */}
          <aside
            aria-label="Файлы репозитория"
            className="w-full lg:w-[300px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto"
          >
            <div className="divide-y divide-slate-100">
              {visibleFiles.map((file) => {
                const isSelected = selectedFile.id === file.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedFileId(file.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-medium text-slate-900 truncate">
                      {file.category === 'rust' ? (
                        <FileCode2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                      <span className="truncate">{file.title}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{file.summary}</p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* File viewer */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0 bg-white">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-mono font-semibold text-slate-900 truncate">
                  {selectedFile.path}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{selectedFile.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(selectedFile.id, selectedFile.content)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedId === selectedFile.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === selectedFile.id ? 'Скопировано' : 'Копировать'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(selectedFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Скачать</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5 bg-slate-50">
              {selectedFile.language === 'rust' || selectedFile.language === 'toml' ? (
                <pre className="p-5 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs sm:text-[13px] leading-relaxed overflow-x-auto">
                  <code>{selectedFile.content}</code>
                </pre>
              ) : selectedFile.language === 'markdown' ? (
                <MarkdownArticle content={selectedFile.content} />
              ) : (
                <article className="max-w-3xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-slate-800">
                    {selectedFile.content}
                  </pre>
                </article>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
