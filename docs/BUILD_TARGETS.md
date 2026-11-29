# Сборка под Linux, Windows и Android

Allgram использует **Rust + Tauri v2**, что позволяет переиспользовать 100% логики `allgram-core`, `allgram-proxy`, `allgram-identity` и `allgram-adapters` на всех трёх целевых ОС.

## Linux (отдельное окно `allgram-desktop`, `.AppImage`, `.deb`)

```bash
# Системные зависимости Ubuntu / Debian (однократно)
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev build-essential curl wget libssl-dev \
  libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev

# Быстрая сборка и запуск отдельного окна (встроенный UI без браузера):
./run-linux.sh

# Или вручную:
npm install && npm run build
cd rust
cargo build --release --bin allgram-desktop --bin allgram
./target/release/allgram-desktop

# Сборка установочных пакетов .AppImage и .deb:
cd rust/apps/allgram-tauri
cargo tauri build --bundles appimage,deb
```

## Windows (отдельное окно `allgram-desktop.exe`, `.msi`)

Требуются MSVC Build Tools (Visual Studio C++ workload) и WebView2 Runtime (предустановлен в Windows 10/11):

```powershell
rustup target add x86_64-pc-windows-msvc
npm install; npm run build
cd rust
cargo build --release --bin allgram-desktop --bin allgram
.\target\release\allgram-desktop.exe
```

## Android (`.apk`, `.aab`)

Tauri v2 компилирует Rust-ядро в нативные `.so`-библиотеки через Android NDK (`aarch64`, `armv7`, `x86_64`):

```bash
# Установка Rust-таргетов для Android
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android

# Инициализация Android-проекта (однократно)
cd rust/apps/allgram-tauri
cargo tauri android init

# Релизная сборка APK / AAB
cargo tauri android build --apk --aab
```

## Матрица CI/CD (GitHub Actions)

| Целевая ОС | Runner | Артефакты релиза |
| --- | --- | --- |
| Linux x86_64 | `ubuntu-24.04` | `Allgram_amd64.AppImage`, `allgram_amd64.deb`, `allgram-cli-linux-x64` |
| Windows x64 | `windows-2022` | `Allgram_x64.msi`, `allgram-cli-win-x64.exe` |
| Android ARM64 | `ubuntu-24.04` + NDK r26 | `Allgram-universal-release.apk`, `Allgram-release.aab` |
