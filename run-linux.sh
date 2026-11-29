#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "==> 1/3 Установка зависимостей фронтенда и сборка встроенного UI (dist/)..."
if [ ! -d "node_modules" ]; then
  npm install
fi
npm run build

echo "==> 2/3 Компиляция нативного окна Allgram (allgram-desktop) и CLI (allgram)..."
cd "$ROOT_DIR/rust"
cargo build --release --bin allgram-desktop --bin allgram

echo "==> 3/3 Запуск отдельного окна Allgram..."
exec "$ROOT_DIR/rust/target/release/allgram-desktop"
