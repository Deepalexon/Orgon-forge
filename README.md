# Orgon Forge — кабинет эмитента

Orgon Forge — веб-приложение для выпуска и управления токенами в блокчейне **Orgon**. Через мастер в браузере эмитент задаёт параметры токена, получает сгенерированный Solidity-контракт, компилирует его и загружает в сеть, а затем управляет выпущенными токенами: смотрит детали, баланс, вызывает функции контракта и делает переводы.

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
- **Кошельки:** добавление кошелька по приватному ключу, переключение между кошельками, отображение баланса.

## Технологии

| Слой | Стек |
|---|---|
| Фронтенд | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Radix) |
| Блокчейн | `orgonweb` (форк TronWeb для Orgon), `orgon-snap`, `solc` 0.5.17 |
| Данные | PostgreSQL + Prisma 6 |
| Внешние сервисы | Orgon Gate API, OrgonScan |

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
  contexts/WalletContext.tsx # состояние текущего кошелька
  hooks/                     # балансы кошельков
  templates/contracts/       # шаблоны Solidity для ORC-10 / ORC-20
  utils/                     # компилятор, генератор контрактов, OrgonWeb, валидация
  constants/text.ts          # все тексты интерфейса
  examples/                  # пример программного деплоя контракта
```

## API

| Метод / путь | Назначение |
|---|---|
| `POST /api/generate-contract` | Генерация исходного кода контракта из шаблона |
| `POST /api/compile-contract` | Компиляция контракта (ABI + bytecode) |
| `POST /api/deploy-contract` | Деплой ORC-20 контракта |
| `POST /api/deploy-orc10` | Выпуск ORC-10 ассета |
| `GET /api/contract-status` | Статус транзакции/контракта |
| `/api/contracts`, `/api/contracts/[id]` | Работа с сохранёнными контрактами |
| `POST /api/generate-address` | Получение адреса из приватного ключа |
| `/api/tokens/*` | `add`, `user`, `search`, `details`, `validate`, `check-status`, `balance`, `transfer` |
| `/api/tokens/[address]`, `.../functions`, `.../call` | Данные токена, список функций и вызов функций контракта |
| `GET /api/wallet/balance` | Баланс кошелька |

## Быстрый старт

### Требования

- Node.js 20+
- PostgreSQL
- Доступ к узлу сети Orgon (по умолчанию — тестовая сеть)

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

- Приватные ключи кошельков используются для подписи транзакций; не используйте ключи от кошельков с реальными средствами в тестовой среде.
- Секреты храните только в `.env` или в менеджере секретов окружения.

## Часть экосистемы

Orgon Forge входит в экосистему блокчейна Orgon (F2C Consortium) вместе с OrgonLink, DEX и сервисами токенизации.
