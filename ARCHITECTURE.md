# Архитектура Allgram

Allgram построен как модульный **Cargo Workspace** на Rust с чётким разделением ядра, сетевого слоя прокси, движка объединения личностей, протокольных адаптеров и пользовательских интерфейсов (GUI на Tauri v2 и CLI).

## Схема слоёв

```text
+---------------------------+       +---------------------------+
|  allgram-tauri (GUI)      |       |  allgram-cli (Terminal)   |
|  Linux · Windows · Android|       |  clap + JSON / IPC client |
+-------------+-------------+       +-------------+-------------+
              |                                   |
              +-----------------+-----------------+
                                |
                                v
                  +---------------------------+
                  |      allgram-core         |
                  |  EventBus · Domain Models |
                  +------+-------------+------+
                         |             |
           +-------------+             +-------------+
           v                                         v
+---------------------+                   +---------------------+
|  allgram-identity   |                   |   allgram-proxy     |
|  SQLite · Merge/    |                   |  Per-platform HTTP, |
|  Split · Timeline   |                   |  SOCKS5h, MTProto   |
+---------------------+                   +----------+----------+
                                                     |
                                                     v
                                          +---------------------+
                                          |  allgram-adapters   |
                                          | TG | DC | VK | WA   |
                                          +---------------------+
```

## Принципы проектирования

### 1. Изоляция сетевых контуров (`allgram-proxy`)
Каждый адаптер получает **собственный экземпляр** HTTP/TCP/WebSocket-клиента, сконфигурированный строго под его `PlatformProxyConfig`.
- Глобальные переменные окружения (`HTTP_PROXY`, `ALL_PROXY`) принудительно игнорируются методом `.no_proxy()` перед установкой целевого маршрута, чтобы исключить перекрёстные утечки трафика между мессенджерами.
- Для `SOCKS5` по умолчанию используется схема `socks5h://` — DNS-запросы разрешаются на стороне прокси-сервера.

### 2. Единая модель личности (`allgram-identity`)
База данных SQLite хранит три нормализованные таблицы:
- `identities` (`id`, `display_name`, `note`, `avatar_path`, `created_at`)
- `identity_channels` (`id`, `identity_id`, `platform`, `external_chat_id`, `handle`)
- `messages` (`id`, `channel_id`, `platform`, `sender`, `body`, `sent_at`, `delivery_route`)

Объединение двух чатов — это атомарная SQL-транзакция, перепривязывающая строки `identity_channels` к общему `identity_id`. Сообщения не дублируются и не теряются при последующем разъединении (`split`).

### 3. Адаптеры протоколов (`allgram-adapters`)
Все четыре мессенджера реализуют единый асинхронный трейт `MessengerAdapter`:
- **Telegram**: `grammers-client` / `grammers-mtsender` (поддержка MTProto proxy + SOCKS5).
- **Discord**: `twilight-gateway` и `twilight-http` с кастомным `hyper` proxy-коннектором.
- **VK**: `reqwest` Long Poll клиент с поддержкой `socks5h` и `http`.
- **WhatsApp**: `whatsapp-rust` (Noise Protocol поверх WebSocket через `tokio-socks`).

### 4. Совместная работа GUI и CLI (Local IPC)
Ядро может работать как фоновый процесс или внутри Tauri-приложения, открывая локальный сокет:
- **Linux**: `$XDG_RUNTIME_DIR/allgram.sock` (Unix Domain Socket, права `0600`)
- **Windows**: `\\.\pipe\allgram-ipc` (Named Pipe с ACL текущего пользователя)
- **Android**: локальный loopback IPC + Termux CLI companion

Благодаря этому команда `allgram send ...` или `allgram proxy set ...` мгновенно синхронизируется с открытым графическим интерфейсом.
