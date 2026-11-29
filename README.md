# Allgram

**Allgram** — открытый кроссплатформенный единый мессенджер на **Rust**, объединяющий **Telegram, Discord, VK и WhatsApp** в одном быстром и безопасном приложении для **Linux, Windows и Android**.

## Ключевые возможности

- **Четыре мессенджера в одном окне**: Telegram (MTProto), Discord (Gateway + REST), VK (Long Poll API) и WhatsApp (Noise / Multi-Device).
- **Изолированные прокси на каждую платформу**: каждый адаптер использует собственный сетевой стек (`SOCKS5` / `SOCKS5h` с remote DNS, `HTTP/HTTPS`, `MTProto` для Telegram или `Direct`). Включение прокси для Discord не затрагивает трафик VK или Telegram.
- **Объединение чатов в личности (Unified Identities)**: если один человек общается с вами одновременно в Telegram, Discord и WhatsApp, вы объединяете его чаты в единую личность с общей хронологической лентой и выбором канала для каждого ответа.
- **Полноценный CLI (`allgram-cli`)**: отправка сообщений, чтение чатов, управление прокси и объединение личностей из терминала и shell-скриптов (включая `--json` вывод).
- **Кроссплатформенность на Rust + Tauri v2**: нативная сборка под Linux (`.AppImage`, `.deb`, Flatpak), Windows (`.msi`, `.exe`) и Android (`.apk`, `.aab`).

## Структура репозитория

```text
rust/
├── Cargo.toml                    # Единый Cargo Workspace
├── crates/
│   ├── allgram-core/             # Общие доменные типы, трейт MessengerAdapter, события
│   ├── allgram-proxy/            # Per-platform ProxyManager (SOCKS5h, HTTP, MTProto)
│   ├── allgram-identity/         # SQLite-хранилище и движок объединения/разделения личностей
│   ├── allgram-adapters/         # Адаптеры Telegram, Discord, VK, WhatsApp
│   └── allgram-cli/              # CLI-бинарник `allgram` (clap + локальный IPC)
└── apps/
    └── allgram-tauri/            # Графический клиент на Tauri v2 (Linux / Windows / Android)
docs/
├── CLI.md                        # Справочник по командам CLI и автоматизации
├── PROXY.md                      # Настройка раздельных прокси и защита от утечек DNS
└── BUILD_TARGETS.md              # Инструкции по сборке под Linux, Windows и Android
```

## Быстрый старт

### Требования

- Rust `1.82+` (`rustup`)
- Node.js `20+` (для фронтенда Tauri v2)
- Для Android: Android SDK + NDK `r26+` и цели `aarch64-linux-android`, `armv7-linux-androideabi`

### Запуск в отдельном нативном окне (Linux / Windows)

Allgram собирается в **самостоятельное десктопное приложение** на Tauri v2 (`allgram-desktop`) со встроенным интерфейсом — браузер и веб-сервер не требуются:

```bash
# 1. На Linux (Ubuntu/Debian) установите системные библиотеки WebKitGTK (однократно):
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev build-essential libssl-dev \
  libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev

# 2. Сборка и мгновенный запуск отдельного окна Allgram:
./run-linux.sh

# Или вручную на Linux / Windows:
npm install && npm run build
cd rust
cargo build --release --bin allgram-desktop --bin allgram
./target/release/allgram-desktop   # открывает нативное окно Allgram

# Установка CLI-утилиты:
cargo install --path crates/allgram-cli
allgram --help
```

### Примеры работы с CLI

```bash
# Настроить отдельный SOCKS5-прокси только для Discord
allgram proxy set discord socks5 127.0.0.1:10808 --remote-dns

# Перевести VK на прямое соединение
allgram proxy disable vk

# Объединить два чата одного человека в единую личность
allgram identities merge "Дмитрий Орлов" id-dmitry-vk id-dmitry-wa

# Отправить сообщение конкретной личности через выбранную платформу
allgram send --platform telegram --to "Алексей Волков" --text "Релиз собран"
```

## Документация

- [Архитектура проекта (ARCHITECTURE.md)](./ARCHITECTURE.md)
- [Руководство по CLI (docs/CLI.md)](./docs/CLI.md)
- [Настройка прокси по платформам (docs/PROXY.md)](./docs/PROXY.md)
- [Сборка под Linux, Windows и Android (docs/BUILD_TARGETS.md)](./docs/BUILD_TARGETS.md)
- [Участие в разработке (CONTRIBUTING.md)](./CONTRIBUTING.md)

## Лицензия

Проект распространяется под лицензией [MIT](./LICENSE).
