// Константы для всех текстов интерфейса
// Организовано по категориям для удобства поиска и редактирования

export const TEXT = {
    // Заголовки и основные элементы
    HEADERS: {
        CONTRACT_WIZARD: 'Мастер создания токенов',
        CONTRACT_FORM: 'Форма контракта',
        TOKEN_DETAILS: 'Информация о токене',
        TOKEN_MANAGEMENT: 'Управление токенами',
        WALLETS: 'Кошельки',
        CONTRACTS: 'Контракты',
        SUCCESS: 'Успешно!',
        ERROR: 'Ошибка:',
    },

    // Этапы создания контракта
    STEPS: {
        STEP_1: 'Этап 1: Параметры токена',
        STEP_2: 'Этап 2: Компиляция',
        STEP_3: 'Этап 3: Загрузка',
    },

    // Поля формы
    FORM_FIELDS: {
        TOKEN_NAME: 'Название токена',
        TOKEN_SYMBOL: 'Символ токена',
        TOKEN_URL: 'URL токена',
        DECIMALS: 'Количество десятичных знаков',
        INITIAL_SUPPLY: 'Начальное количество токенов',
        TOTAL_SUPPLY: 'Общее предложение',
        PRECISION: 'Точность',
    },

    // Кнопки
    BUTTONS: {
        GENERATE: 'Сгенерировать код контракта',
        GENERATING: 'Генерируем...',
        COMPILE: 'Скомпилировать контракт',
        COMPILING: 'Компилируем...',
        DEPLOY: 'Загрузить в блокчейн',
        DEPLOYING: 'Загружаем...',
        CANCEL: 'Отмена',
        CONFIRM: 'Подтвердить',
        CHECKING: 'Проверка...',
        SEND: 'Отправка...',
        TRANSFER: 'Перевод...',
        COPY: 'Копировать',
        DOWNLOAD: 'Скачать',
        START_OVER: 'Начать заново',
        CREATE_NEW: 'Создать новый контракт',
        BACK_TO_DEPLOY: 'Перейти к деплою',
        BLOCKED_FORM: 'Форма заблокирована',
        IMPOSSIBLE_CREATE_ORC10: 'Невозможно создать ORC-10',
        DEPLOY_CONTRACT: 'Загрузка контракта',
    },

    // Сообщения об ошибках
    ERRORS: {
        // Валидация формы
        FIELD_REQUIRED: (field: string) => `${field} обязательно`,
        FIELD_TOO_LONG: (field: string, max: number) => `${field} не должно превышать ${max} символов`,
        FIELD_INVALID_FORMAT: (field: string) => `${field} имеет неверный формат`,
        FIELD_INVALID_CHARACTERS: (field: string) => `${field} может содержать только буквы, цифры и пробелы`,
        INVALID_URL: 'URL должен начинаться с http:// или https://',
        INVALID_DECIMALS: (min: number, max: number) => `Decimals должен быть от ${min} до ${max}`,
        INVALID_SUPPLY: 'Количество токенов должно быть положительным числом больше 0',
        SUPPLY_TOO_LARGE: (max: string) => `Количество токенов не должно превышать ${max}`,
        SUPPLY_POSITIVE: 'Количество токенов должно быть положительным числом больше 0',

        // Ошибки API
        GENERATION_FAILED: 'Ошибка генерации кода',
        COMPILATION_FAILED: 'Ошибка компиляции',
        DEPLOY_FAILED: 'Ошибка деплоя',
        DEPLOY_ORC10_FAILED: 'Ошибка деплоя ORC-10 токена',
        DEPLOY_CONTRACT_FAILED: 'Ошибка деплоя контракта',

        // Ошибки аутентификации
        WALLET_NOT_CONNECTED: 'Кошелек не подключен. Пожалуйста, подключите кошелек.',
        WALLET_NOT_FOUND: 'Кошелек не найден. Попробуйте подключить кошелек заново.',
        INVALID_PASSWORD: 'Неверный пароль.',
        PASSWORD_REQUIRED: 'Пароль обязателен',
        AUTHORIZATION_FAILED: 'Ошибка авторизации. Попробуйте обновить страницу.',
        PRIVATE_KEY_ERROR: 'Ошибка приватного ключа. Попробуйте подключить кошелек заново.',

        // Ошибки токенов
        TOKEN_NOT_CREATED: 'Токен не создан. Проверьте ответ API.',
        TOKEN_NOT_FOUND: 'Токен не найден или существует несколько токенов с таким именем',
        SUPPLY_ERROR: 'Ошибка в количестве токенов. Проверьте, что введено положительное число.',
        DECIMALS_ERROR: 'Ошибка в decimals. Для ORC-10 должно быть от 0 до 6.',
        MISSING_FIELDS: 'Заполните все обязательные поля: название, символ, decimals и количество токенов.',
        WALLET_DATA_CORRUPTED: 'Повреждены данные кошелька. Попробуйте подключить кошелек заново.',

        // Ошибки сети
        NETWORK_ERROR: 'Ошибка подключения к сети Orgon',
        BLOCKCHAIN_ERROR: 'Ошибка при запросе к блокчейну',
        TRANSACTION_ERROR: 'Ошибка при переводе токена',
        TRANSACTION_FAILED: (functionName: string) => `Транзакция ${functionName} не удалась`,

        // Общие ошибки
        UNKNOWN_ERROR: 'Неизвестная ошибка',
        API_ERROR: 'API вернул ошибку. Проверьте консоль браузера для подробностей.',
        PARSING_ERROR: 'Ошибка парсинга ответа API',
        TIMEOUT_ERROR: 'Модальное окно закрыто',
        MODAL_CLOSED: 'Модальное окно закрыто',
    },

    // Уведомления об успехе
    SUCCESS: {
        ORC10_DEPLOYED: (name: string) => `ORC-10 токен "${name}" успешно создан!`,
        CONTRACT_DEPLOYED: (name: string) => `Контракт "${name}" успешно задеплоен!`,
        COPIED: 'Скопировано!',
        DEPLOY_CONFIRMED: 'Загрузка подтвержден!',
        TRANSACTION_SENT: (functionName: string) => `Транзакция ${functionName} отправлена`,
        TRANSACTION_CONFIRMED: (functionName: string) => `Транзакция ${functionName} выполнена успешно`,
    },

    // Информационные сообщения
    INFO: {
        // Описание полей
        URL_FIELD_DESC: 'Поле для указания ссылки на сайт проекта/контакт для связи/так далее.',
        URL_AUTO_FORMAT: 'URL формируется автоматически в формате https://forge.orgon.space/название-токена. ' +
            'Название токена будет добавлено к базовому URL автоматически при вводе названия токена. ' +
            'URL нельзя будет изменить в дальнейшем, он навсегда запишется в блокчейне.',

        // Инструкции
        DECIMAL_INSTRUCTION_ORC10: 'Значение от 1 до 6',
        DECIMAL_INSTRUCTION_ORC20: 'Значение от 1 до 18',
        DECIMAL_HELP: 'Минимальная доля токена, на которую он может быть разделён.',
        DECIMAL_EXAMPLE: 'Например, при значении 6 минимальная транзакция может быть 0.000001 токенов',
        DECIMAL_HELP_ORC10: 'Для ORC-10 токенов от 1 до 6',
        DECIMAL_HELP_ORC20: 'Для ORC-20 токенов от 1 до 18',
        SUPPLY_OPTIONAL_MINTABLE: '(необязательно)',
        TOKENS_UNIT: 'токенов',

        // Загрузка
        LOADING_TOKENS: 'Загрузка токенов...',
        SEARCHING_TOKENS: 'Поиск токенов...',

        // Описание этапов
        STEP_1_DESC: 'Заполните параметры для генерации кода токена',
        STEP_2_DESC: 'Код сгенерирован! Теперь скомпилируем контракт',
        STEP_3_DESC: 'Контракт скомпилирован! Готов к загрузке в блокчейн',
        SUCCESS_DESC: 'Контракт успешно задеплоен!',
    },

    // ORC-10 ограничения
    ORC10: {
        BLOCKED_TITLE: 'Невозможно создать новый ORC-10 токен',
        BLOCKED_MESSAGE: (name: string, id: string) =>
            `Вы уже создавали ORC-10 токен "${name}" (ID: ${id}). В блокчейне Orgon можно создать только один ORC-10 токен на аккаунт.`,
    },

    // Результаты компиляции
    COMPILATION: {
        SUCCESS_TITLE: 'Компиляция успешна!',
        CONTRACT_NAME: 'Название контракта:',
        BYTECODE_SIZE: 'Размер bytecode:',
        ABI_FUNCTIONS_COUNT: 'Количество функций ABI:',
        COMPILATION_TIME: 'Время компиляции:',
        SOURCE_CODE: 'Исходный код контракта',
        BYTECODE: 'Bytecode контракта',
        ABI: 'ABI контракта',
        FUNCTIONS: 'Работа с токеном',
        FUNCTION_INFO_TITLE: 'Информация о функции',
        FUNCTION_DESCRIPTION: 'Описание функции',
        FUNCTION_INFO_WARNING: 'Важная информация:',
        LINES_COUNT: (count: number) => `Строк кода: ${count}`,
        SIZE_INFO: (size: number, bytes: number) => `Размер: ${size} символов (${bytes} байт)`,
    },

    // Детали деплоя
    DEPLOYMENT: {
        DETAILS_TITLE: 'Детали загрузки',
        CONTRACT_TYPE: 'Тип контракта:',
        TOKEN_NAME: 'Название:',
        TOKEN_SYMBOL: 'Символ:',
        TOKEN_ID: 'Token ID:',
        CONTRACT_ADDRESS: 'Адрес контракта:',
        TRANSACTION: 'Транзакция:',
        NETWORK: 'Сеть:',
        DEPLOYER: 'Загрузчик:',
        TRANSACTION_URL: 'Посмотреть',
        NOT_AVAILABLE: 'Недоступно',
    },

    // ORC-20 функции
    ORC20_FEATURES: {
        TITLE: 'Выберите функции для ORC-20',
        MINTABLE: 'Mintable (возможность выпуска новых токенов)',
        WHITELIST: 'WithList (управление списком адресов)',
        BLACKLIST: 'BlackList (блокировка нежелательных адресов)',
        WHITELIST_DESC: 'WhiteList (разрешение только для определенных адресов)',
    },

    // Модальные окна
    MODAL: {
        DEPLOY_TITLE: 'Подтверждение деплоя',
        DEPLOY_PASSWORD: 'Введите пароль для подтверждения *',
        DEPLOY_PASSWORD_PLACEHOLDER: 'Введите пароль для разблокировки кошелька',
        DEPLOY_INSTRUCTION: 'Для деплоя контракта введите пароль от вашего кошелька.',
        PASSWORD_REQUIRED_MODAL: 'Пароль обязателен для деплоя токена.',
        TRANSFER_TITLE: 'Перевод токенов',
        TRANSFER_PASSWORD: 'Пароль для перевода токенов',
    },

    // Таблицы и списки
    TABLE: {
        INFO_TAB: 'Информация',
        SOURCE_TAB: 'Исходный код',
        BYTECODE_TAB: 'Bytecode',
        ABI_TAB: 'ABI',
    },

    // Placeholders
    PLACEHOLDERS: {
        TOKEN_NAME: 'MyToken',
        TOKEN_SYMBOL: 'MTK',
        TOKEN_URL: 'https://forge.orgon.space/MyToken',
        SUPPLY_ORC10: '1,000,000 (с 6 decimals)',
        SUPPLY_MINTABLE: '0 (необязательно)',
        SUPPLY_DEFAULT: '1,000,000',
        DECIMALS_ORC10: 'Значение от 1 до 6',
    },
} as const;
