# Руководство по CLI (`allgram-cli`)

`allgram-cli` предоставляет полный доступ ко всем функциям Allgram из терминала — для автоматизации, headless-серверов, SSH-сессий и интеграции со скриптами.

## Базовые команды

### Проверка статуса всех платформ
```bash
allgram status
allgram status --json
```

### Работа с чатами и сообщениями
```bash
# Список всех чатов
allgram chats list

# Фильтрация по одной платформе
allgram chats list --platform discord

# Отправка сообщения конкретной личности через выбранный мессенджер
allgram send --platform telegram --to "Алексей Волков" --text "Сборка прошла успешно"
allgram send --platform whatsapp --to "+7 916 402-18-90" --text "Созвон в 17:00"
```

### Управление личностями (объединение и разделение)
```bash
# Вывести все личности и их ID
allgram identities list

# Объединить два или более чата в одну личность
allgram identities merge "Дмитрий Орлов" id-dmitry-vk id-dmitry-wa

# Отвязать конкретную платформу от личности без потери переписки
allgram identities split id-alexey vk
```

### Управление индивидуальными прокси
```bash
# Показать маршруты всех 4 платформ
allgram proxy list

# Задать SOCKS5-прокси для Discord
allgram proxy set discord socks5 127.0.0.1:10808

# Задать MTProto-прокси для Telegram
allgram proxy set telegram mtproto tg-edge-nl.allgram.local:443 ee308304416d9c2a0d7a948a11223344

# Отключить прокси для VK (прямое подключение)
allgram proxy disable vk

# Экспортировать конфигурацию в TOML
allgram export config > ~/.config/allgram/proxy.toml
```

## Использование в shell-скриптах

Флаг `--json` гарантирует стабильный машиночитаемый вывод и стандартные коды возврата (`0` — успех, `1` — ошибка валидации/сети, `2` — демон недоступен).
