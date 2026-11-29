import readmeRaw from '../../README.md?raw';
import architectureRaw from '../../ARCHITECTURE.md?raw';
import contributingRaw from '../../CONTRIBUTING.md?raw';
import licenseRaw from '../../LICENSE?raw';
import cliDocRaw from '../../docs/CLI.md?raw';
import proxyDocRaw from '../../docs/PROXY.md?raw';
import buildTargetsDocRaw from '../../docs/BUILD_TARGETS.md?raw';
import workspaceTomlRaw from '../../rust/Cargo.toml?raw';
import coreLibRaw from '../../rust/crates/allgram-core/src/lib.rs?raw';
import proxyLibRaw from '../../rust/crates/allgram-proxy/src/lib.rs?raw';
import identityLibRaw from '../../rust/crates/allgram-identity/src/lib.rs?raw';
import adaptersLibRaw from '../../rust/crates/allgram-adapters/src/lib.rs?raw';
import cliMainRaw from '../../rust/crates/allgram-cli/src/main.rs?raw';
import tauriLibRaw from '../../rust/apps/allgram-tauri/src/lib.rs?raw';
import tauriMainRaw from '../../rust/apps/allgram-tauri/src/main.rs?raw';
import tauriConfRaw from '../../rust/apps/allgram-tauri/tauri.conf.json?raw';

export interface RepoFileEntry {
  id: string;
  path: string;
  title: string;
  category: 'docs' | 'rust';
  language: 'markdown' | 'rust' | 'toml' | 'text';
  summary: string;
  content: string;
}

export const REPO_FILES: RepoFileEntry[] = [
  {
    id: 'readme',
    path: 'README.md',
    title: 'README.md',
    category: 'docs',
    language: 'markdown',
    summary: 'Главное описание репозитория для GitHub, быстрый старт и примеры CLI',
    content: readmeRaw,
  },
  {
    id: 'architecture',
    path: 'ARCHITECTURE.md',
    title: 'ARCHITECTURE.md',
    category: 'docs',
    language: 'markdown',
    summary: 'Слои Rust Workspace, изоляция прокси, SQLite-модель личностей и локальный IPC',
    content: architectureRaw,
  },
  {
    id: 'doc-proxy',
    path: 'docs/PROXY.md',
    title: 'docs/PROXY.md',
    category: 'docs',
    language: 'markdown',
    summary: 'Таблица протоколов, proxy.toml и защита от утечек DNS (fail-closed)',
    content: proxyDocRaw,
  },
  {
    id: 'doc-cli',
    path: 'docs/CLI.md',
    title: 'docs/CLI.md',
    category: 'docs',
    language: 'markdown',
    summary: 'Полный справочник команд allgram-cli и автоматизация через --json',
    content: cliDocRaw,
  },
  {
    id: 'doc-targets',
    path: 'docs/BUILD_TARGETS.md',
    title: 'docs/BUILD_TARGETS.md',
    category: 'docs',
    language: 'markdown',
    summary: 'Команды сборки под Linux, Windows и Android (Tauri v2 + NDK)',
    content: buildTargetsDocRaw,
  },
  {
    id: 'contributing',
    path: 'CONTRIBUTING.md',
    title: 'CONTRIBUTING.md',
    category: 'docs',
    language: 'markdown',
    summary: 'Правила контрибьюции, проверки clippy/fmt и стандарты безопасности',
    content: contributingRaw,
  },
  {
    id: 'license',
    path: 'LICENSE',
    title: 'LICENSE (MIT)',
    category: 'docs',
    language: 'text',
    summary: 'Открытая лицензия MIT для публикации на GitHub',
    content: licenseRaw,
  },
  {
    id: 'rust-workspace',
    path: 'rust/Cargo.toml',
    title: 'rust/Cargo.toml',
    category: 'rust',
    language: 'toml',
    summary: 'Корневой Cargo Workspace, объединяющий все 6 крейтов',
    content: workspaceTomlRaw,
  },
  {
    id: 'rust-core',
    path: 'rust/crates/allgram-core/src/lib.rs',
    title: 'allgram-core/src/lib.rs',
    category: 'rust',
    language: 'rust',
    summary: 'Общие типы Platform, UnifiedIdentity, UnifiedMessage и трейт MessengerAdapter',
    content: coreLibRaw,
  },
  {
    id: 'rust-proxy',
    path: 'rust/crates/allgram-proxy/src/lib.rs',
    title: 'allgram-proxy/src/lib.rs',
    category: 'rust',
    language: 'rust',
    summary: 'ProxyRegistry: изолированные reqwest-клиенты, SOCKS5h, HTTP, MTProto',
    content: proxyLibRaw,
  },
  {
    id: 'rust-identity',
    path: 'rust/crates/allgram-identity/src/lib.rs',
    title: 'allgram-identity/src/lib.rs',
    category: 'rust',
    language: 'rust',
    summary: 'IdentityStore: merge_identities, split_channel и единая хронологическая лента',
    content: identityLibRaw,
  },
  {
    id: 'rust-adapters',
    path: 'rust/crates/allgram-adapters/src/lib.rs',
    title: 'allgram-adapters/src/lib.rs',
    category: 'rust',
    language: 'rust',
    summary: 'Фабрика адаптеров Telegram, Discord, VK и WhatsApp с раздельными прокси',
    content: adaptersLibRaw,
  },
  {
    id: 'rust-cli',
    path: 'rust/crates/allgram-cli/src/main.rs',
    title: 'allgram-cli/src/main.rs',
    category: 'rust',
    language: 'rust',
    summary: 'CLI-утилита на clap: send, chats, identities merge/split, proxy set/disable',
    content: cliMainRaw,
  },
  {
    id: 'rust-tauri',
    path: 'rust/apps/allgram-tauri/src/lib.rs',
    title: 'allgram-tauri/src/lib.rs',
    category: 'rust',
    language: 'rust',
    summary: 'Tauri v2 Builder, нативное окно и IPC-команды для Linux, Windows и Android',
    content: tauriLibRaw,
  },
  {
    id: 'rust-tauri-main',
    path: 'rust/apps/allgram-tauri/src/main.rs',
    title: 'allgram-tauri/src/main.rs',
    category: 'rust',
    language: 'rust',
    summary: 'Точка входа десктопного бинарника allgram-desktop (отдельное окно ОС)',
    content: tauriMainRaw,
  },
  {
    id: 'rust-tauri-conf',
    path: 'rust/apps/allgram-tauri/tauri.conf.json',
    title: 'allgram-tauri/tauri.conf.json',
    category: 'rust',
    language: 'toml',
    summary: 'Конфигурация нативного окна (1280x820), встроенного dist/ и пакетов сборки',
    content: tauriConfRaw,
  },
];
