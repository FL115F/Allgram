# Участие в разработке Allgram

Мы приветствуем Pull Request'ы, отчёты об ошибках и новые адаптеры протоколов.

## Локальная настройка

1. Сделайте форк репозитория и клонируйте его локально.
2. Установите стабильный тулчейн Rust (`rustup toolchain install stable`) и `clippy` / `rustfmt`.
3. Проверьте сборку и тесты ядра:

```bash
cd rust
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

## Стандарты безопасности

- Никогда не коммитьте токены сессий Telegram, Discord, VK, WhatsApp и учётные данные прокси.
- Все секреты в приложении должны храниться через системный keychain (`keyring` на Linux/Windows, Android Keystore на Android).
- Каждый новый адаптер обязан принимать `PlatformProxyConfig` и запрещать системный fallback при явно заданном прокси.

## Оформление коммитов

Используйте Conventional Commits:
- `feat(proxy): add MTProto fake-TLS secret validation`
- `fix(identity): preserve chronological order on split`
- `docs(cli): document JSON output flags`
