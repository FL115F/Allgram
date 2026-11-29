# Раздельные прокси по платформам (`allgram-proxy`)

Одна из главных задач Allgram — независимая маршрутизация каждого мессенджера без необходимости проксировать всю операционную систему целиком.

## Поддерживаемые протоколы

| Платформа | Direct | SOCKS5 / SOCKS5h | HTTP / HTTPS CONNECT | MTProto |
| --- | :---: | :---: | :---: | :---: |
| **Telegram** | Да | Да | Да | Да |
| **Discord** | Да | Да | Да | Нет |
| **VK** | Да | Да | Да | Нет |
| **WhatsApp** | Да | Да | Да | Нет |

## Формат файла `proxy.toml`

Конфигурация хранится в `~/.config/allgram/proxy.toml` (Linux), `%APPDATA%\Allgram\proxy.toml` (Windows) и во внутреннем хранилище приложения на Android:

```toml
[proxies.telegram]
enabled = true
protocol = "mtproto"
host = "tg-edge-nl.allgram.local"
port = 443
remote_dns = true
mtproto_secret = "ee308304416d9c2a0d7a948a11223344"

[proxies.discord]
enabled = true
protocol = "socks5"
host = "127.0.0.1"
port = 10808
remote_dns = true
username = "allgram_dc"

[proxies.vk]
enabled = false
protocol = "direct"

[proxies.whatsapp]
enabled = true
protocol = "http"
host = "proxy-de.office.local"
port = 8080
remote_dns = true
```

## Защита от утечек

1. **Изоляция HTTP-пулов**: каждый адаптер создаёт свой `reqwest::ClientBuilder::new().no_proxy()`.
2. **Удалённый DNS**: при `remote_dns = true` используется схема `socks5h://`, поэтому доменные имена мессенджеров не отправляются локальному ISP DNS.
3. **Fail-closed**: если прокси настроен, но недоступен, адаптер возвращает ошибку и не откатывается на прямое соединение.
