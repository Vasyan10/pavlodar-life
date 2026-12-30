# Сервер онлайн-режима Pavlodar Life

Общий WebSocket-сервер для города Павлодар на базе **Cloudflare Workers + SQLite-backed Durable Objects** (бесплатный тариф).

- `src/plaza.js` — независимое от среды ядро комнаты (`Mesa`), адаптировано из открытого [Bogotown](https://github.com/juliannunezbarrero/bogotown) (MIT, © 2026 Julián Núñez and Bogotown contributors).
- `src/index.js` — адаптер Cloudflare Workers + Durable Objects с `locationHint: 'eeur'` и одной общей комнатой `pavlodar` (до 50 игроков).
- `wrangler.jsonc` — конфигурация Cloudflare для домена `*.workers.dev` без привязки к `bogo.town`.

## Принципы работы

- **Позиции игроков не пишутся в хранилище Durable Object** — состояние живёт в памяти комнаты, а при простое объект может засыпать (WebSocket Hibernation API).
- **До 5 обновлений в секунду (5 Гц)**, передача только при движении плюс подтверждение остановки (`q: 1`) и редкий keepalive (раз в 25 с).
- **Разрешённые Origin:** `https://vasyan10.github.io`, `localhost`, `127.0.0.1`, `[::1]` и локальная сеть (RFC1918).
- **Аккаунты и сохранения остаются в браузере:** на сервер передаётся только ник активного аккаунта (до 20 символов), координаты и публичный статус сессии — без паролей, хешей, имени/фамилии и сохранений.
- **Проверка здоровья:** `GET /health` возвращает JSON `{ ok: true, service: "pavlodar-life-online", room: "pavlodar", cap: 50 }`.

## Локальный запуск (для разработки и QA)

1. Установите Wrangler (или используйте `npx wrangler`) и запустите сервер из папки `servidor`:

```bash
cd servidor
npx wrangler dev --local --port 8787
```

2. В другом терминале поднимите раздачу клиента `dist/`:

```bash
python3 -m http.server 8000 --directory dist
```

3. Откройте две независимые вкладки/профиля Chrome по адресу:

```text
http://127.0.0.1:8000/?servidor=ws://127.0.0.1:8787
```

Параметр `?servidor=` принимается клиентом **только** для `localhost`, `127.0.0.1` и `[::1]` (произвольные адреса игнорируются в целях безопасности). Без него клиент подключается к опубликованному серверу, поэтому для локальной проверки всегда добавляйте `?servidor=`.

## Деплой на Cloudflare (бесплатный тариф)

### Вариант A: владелец деплоит сам

1. Создайте бесплатный аккаунт на [dash.cloudflare.com](https://dash.cloudflare.com) и включите поддомен `*.workers.dev`.
2. Выполните:

```bash
cd servidor
npx wrangler login
npx wrangler deploy
```

3. Wrangler выдаст адрес вида `https://pavlodar-life-online.<subdomain>.workers.dev`.
4. Адрес сервера уже записан в `SERVIDOR_ONLINE` в `dist/redConfig.js`: `wss://pavlodar-life-online.vasavirimeev.workers.dev`. Если адрес изменится, обновите константу и выполните `python3 source/versionar_modulos.py`.

### Вариант B: деплой через CI / агента

Понадобятся от владельца:
- аккаунт Cloudflare с активированным `workers.dev`;
- `CLOUDFLARE_ACCOUNT_ID`;
- ограниченный API-токен `CLOUDFLARE_API_TOKEN` с правами **Workers Scripts: Edit** (без глобальных прав на аккаунт).

## Планы на следующие части

- Часть 2: список игроков по `Tab` и точки игроков поблизости на карте (~500 м).
- Часть 3: общий чат и личные сообщения.
- Часть 4: совместные поездки в машинах (пассажиры).
- Часть 5: голосовой чат поблизости (WebRTC P2P только с бесплатными STUN-серверами, без платного TURN).

## Альтернативный адрес через Cloudflare Pages (необязательно)

Некоторые сети Казахстана не всегда открывают `workers.dev`. В двух сериях проверок Globalping из Казахстана часть запросов к этому адресу не устанавливала соединение, тогда как проверенные адреса `pages.dev` отвечали.

Чтобы подключить бесплатный альтернативный адрес:

1. Создайте проект Cloudflare Pages с прямой загрузкой (Direct Upload): `npx wrangler pages project create pavlodar-life-online --production-branch main`.
2. В настройках проекта добавьте сервисную привязку (Service binding) с именем `ONLINE` к Worker `pavlodar-life-online` для Production.
3. Загрузите прокси: `cd servidor && npx wrangler pages deploy pages --project-name pavlodar-life-online`.
4. Проверьте `https://<проект>.pages.dev/health`, затем запишите `wss://<проект>.pages.dev` в `SERVIDOR_ONLINE` в `dist/redConfig.js` и выполните `python3 source/versionar_modulos.py`.

Прокси передаёт запросы в тот же Worker, поэтому игроки остаются в одном городе. Пока прокси не развёрнут, клиент использует прежний адрес.
