# Orgon Forge — кабинет эмитента

Orgon Forge — веб-приложение для выпуска и управления токенами в блокчейне **Orgon**. Через мастер в браузере эмитент задаёт параметры токена, получает сгенерированный Solidity-контракт, компилирует его и загружает в сеть, а затем управляет выпущенными токенами: смотрит детали, баланс, вызывает функции контракта и делает переводы.

Начиная с версии 0.2.0 все транзакции подписываются в браузерном кошельке **[OrgonLink](https://github.com/Deepalexon/orgonlink)**. Приватные ключи не вводятся на сайте, не хранятся в браузере и не передаются на сервер.

## Возможности

- **Мастер создания токенов** в три этапа: параметры → компиляция → загрузка в блокчейн.
- **Стандарты токенов:**
  - `ORC-10` — нативный ассет сети Orgon (без смарт-контракта);
  - `ORC-20` — смарт-контракт с вариантами:
    - базовый;
    - `mintable` — дополнительная эмиссия;
    - `blacklist` / `whitelist` — ограничение адресов;
    - `mintable + blacklist`, `mintable + whitelist`.
- **Генерация и компиляция** контрактов из шаблонов (`solc` 0.5.x) с просмотром и скачиванием исходного кода.
- **Управление токенами:** список токенов пользователя, поиск, детали токена, проверка статуса деплоя, баланс, переводы.
- **Вызов функций контракта** из интерфейса; функции владельца (`mint`, `pause`, `unpause`, `addToBlacklist`, `addToWhitelist`, `removeFromBlacklist`, `removeFromWhitelist`) выделены отдельно.
- **Кошелёк OrgonLink:** подключение сайта к расширению, подпись деплоя, выпуска ORC-10, переводов и вызовов функций в окне OrgonLink, баланс ORGON и ресурсы аккаунта.

## Технологии

| Слой | Стек |
|---|---|
| Фронтенд | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Radix) |
| Блокчейн | `orgonweb` (форк TronWeb для Orgon), `orgon-snap`, `solc` 0.5.17 |
| Данные | PostgreSQL + Prisma 6 |
| Внешние сервисы | Orgon Gate API, OrgonScan |

## Работа с OrgonLink

Каждая операция, которая меняет состояние сети, проходит три шага:

```
Forge (браузер)            Сервер Forge                     OrgonLink
───────────────            ────────────                     ─────────
1. POST …/prepare   ──▶    собирает НЕподписанную
                           транзакцию от адреса
                           пользователя
                    ◀──    { transaction }
2. trx.sign(tx)     ─────────────────────────────────────▶  окно подтверждения,
                    ◀─────────────────────────────────────  подпись ключом кошелька
3. POST submit      ──▶    транслирует в сеть,
   { signedTransaction }   сохраняет токен в БД
```

| Операция | Шаг 1 (prepare) | Шаг 3 (submit) |
|---|---|---|
| Деплой ORC-20 | `POST /api/deploy-contract/prepare` | `POST /api/deploy-contract` (сверяет bytecode с шаблоном) |
| Выпуск ORC-10 | `POST /api/deploy-orc10/prepare` | `POST /api/deploy-orc10` |
| Перевод токена | `POST /api/tokens/transfer` | `POST /api/tx/broadcast` |
| send-функция контракта | `POST /api/tokens/[address]/call` (`functionType: "send"`) | `POST /api/tx/broadcast` |

Особенности:
- Сервер продлевает срок жизни транзакции до 10 минут, чтобы хватило времени подтвердить её в OrgonLink.
- Перед подписью Forge проверяет, что в OrgonLink выбран тот же аккаунт, от имени которого собрана транзакция.
- Сеть определяет сервер (`NEXT_PUBLIC_FULLHOST`): OrgonLink только подписывает, а в сеть транзакцию отправляет Forge, поэтому сеть, выбранная в кошельке, на неё не влияет.
- Если на странице одновременно установлен TronLink, он занимает `window.tron`, и OrgonLink не встраивается. Для работы с Forge оставьте включённым только OrgonLink.

## Структура проекта

```
prisma/
  schema.prisma              # модели Token, UserToken, enum TokenType
  migrations/                # миграции БД
public/                      # иконки, favicon, шрифт Tilda Sans
src/
  app/
    page.tsx                 # главная — мастер создания токена
    contracts/               # страница контрактов
    tokens/manage/           # управление токенами
    tokens/[address]/        # карточка токена
    api/                     # серверные API-роуты (см. ниже)
  components/                # ContractWizard, ContractForm, TokenManagement,
                             # ContractFunctions, WalletSelector и др.
  contexts/WalletContext.tsx # подключение OrgonLink, адрес, подпись
  lib/orgonlink.ts           # клиент: провайдер OrgonLink, подпись, prepare → sign → submit
  lib/orgonServer.ts         # сервер: сборка транзакций без ключей, broadcast, ожидание подтверждения
  hooks/                     # балансы кошельков
  templates/contracts/       # шаблоны Solidity для ORC-10 / ORC-20
  utils/                     # компилятор, генератор контрактов, OrgonWeb, валидация
  constants/text.ts          # все тексты интерфейса
```

## API

| Метод / путь | Назначение |
|---|---|
| `POST /api/generate-contract` | Генерация исходного кода контракта из шаблона |
| `POST /api/compile-contract` | Компиляция контракта (ABI + bytecode) |
| `POST /api/deploy-contract/prepare` → `POST /api/deploy-contract` | Деплой ORC-20: неподписанная транзакция → приём подписанной |
| `POST /api/deploy-orc10/prepare` → `POST /api/deploy-orc10` | Выпуск ORC-10: неподписанная транзакция → приём подписанной |
| `POST /api/tx/broadcast` | Отправка подписанной транзакции и ожидание результата |
| `GET /api/contract-status` | Статус транзакции/контракта |
| `/api/contracts`, `/api/contracts/[id]` | Работа с сохранёнными контрактами |
| `/api/tokens/*` | `add`, `user`, `search`, `details`, `validate`, `check-status`, `balance`, `transfer` (prepare перевода) |
| `/api/tokens/[address]`, `.../functions`, `.../call` | Данные токена, список функций, view-вызовы и prepare для send-функций |
| `GET /api/wallet/balance` | Баланс кошелька |

## Быстрый старт

### Требования

- Node.js 20+
- PostgreSQL
- Доступ к узлу сети Orgon (по умолчанию — тестовая сеть)
- Браузер с расширением [OrgonLink](https://github.com/Deepalexon/orgonlink)

### Установка

```bash
git clone https://github.com/Deepalexon/Orgon-forge.git
cd Orgon-forge
npm install
```

### Переменные окружения

Создайте файл `.env` в корне проекта:

```env
# PostgreSQL
DATABASE_URL="postgresql://user:password@localhost:5432/orgon_forge"

# Узел сети Orgon
NEXT_PUBLIC_FULLHOST="http://<orgon-node-host>:<port>"

# Orgon Gate API и обозреватель
GATE_API_KEY="<ключ Gate API>"
ORGONSCAN_URL="<адрес OrgonScan>"

# Сеть, которая записывается в БД для новых токенов (testnet / mainnet)
ORGON_NETWORK="testnet"

# Только для тестовых скриптов в src/app/api/tests
ORGON_PRIVATE_KEY="<приватный ключ тестового кошелька>"
```

> `.env` уже исключён в `.gitignore` — не коммитьте ключи и пароли.

### База данных

```bash
npm run prisma:generate
npm run prisma:migrate        # применить миграции
# или для разработки:
npm run prisma:migrate:dev
```

### Запуск

```bash
npm run dev      # режим разработки, http://localhost:3000
npm run build    # сборка
npm run start    # продакшен-сервер
```

## Скрипты

| Скрипт | Описание |
|---|---|
| `dev` / `build` / `start` | Запуск, сборка, прод-сервер Next.js |
| `lint` | ESLint |
| `prisma:generate` | Генерация Prisma Client |
| `prisma:migrate` | Применение миграций |
| `prisma:migrate:dev` | Миграции в режиме разработки |
| `prisma:studio` | Prisma Studio |
| `prisma:db:push` | Синхронизация схемы без миграций |

## Модель данных

- **Token** — выпущенный токен: тип (`orc10`, `orc20`, `orc20_mintable`, `orc20_blacklist`, `orc20_whitelist`, `orc20_mintable_blacklist`, `orc20_mintable_whitelist`), название, символ, decimals, эмиссия, эмитент, исходный код / ABI / bytecode, статус деплоя, хеш транзакции, сеть (`testnet`/`mainnet`).
- **UserToken** — связь адреса пользователя с токеном (какие токены пользователь добавил в кабинет).

## Безопасность

- Приватные ключи остаются в OrgonLink: Forge получает только адрес и уже подписанные транзакции.
- При деплое ORC-20 сервер пересобирает контракт из шаблона и сверяет bytecode в подписанной транзакции с ожидаемым, прежде чем сохранить токен в БД.
- Эмитентом в БД записывается владелец подписанной транзакции, а не адрес, переданный клиентом.
- Секреты сервера (`DATABASE_URL`, `GATE_API_KEY`) храните только в `.env` или в менеджере секретов окружения.

## Переход с версии 0.1.x

- Локальные кошельки (приватный ключ + пароль в localStorage) удалены. Пользователям нужно импортировать свой ключ в OrgonLink и подключить его к Forge кнопкой «Подключить OrgonLink».
- Удалён роут `/api/generate-address`; `/api/contract-status` больше не принимает `privateKey`.
- Схема БД не менялась, миграции не нужны.

## Часть экосистемы

Orgon Forge входит в экосистему блокчейна Orgon (F2C Consortium) вместе с OrgonLink, DEX и сервисами токенизации.
