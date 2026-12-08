/**
 * Утилита для работы с метаданными контрактов
 * Определяет читаемые названия и плейсхолдеры для параметров функций
 */

export interface InputMetadata {
    name: string;
    label: string;
    placeholder: string;
    type?: string;
    internalType?: string;
}

interface FunctionMetadata {
    [functionName: string]: {
        [inputName: string]: {
            label: string;
            placeholder: string;
        };
    };
}

// Маппинг параметров функций на читаемые названия
const FUNCTION_INPUT_METADATA: FunctionMetadata = {
    // Общие правила для всех функций
    '*': {
        'amount': {
            label: 'Количество токенов',
            placeholder: 'Введите количество'
        },
        'value': {
            label: 'Количество токенов',
            placeholder: 'Введите количество'
        },
        'to': {
            label: 'Адрес получателя',
            placeholder: 'Введите адрес получателя'
        },
        'recipient': {
            label: 'Адрес получателя',
            placeholder: 'Введите адрес получателя'
        },
        'account': {
            label: 'Адрес',
            placeholder: 'Введите адрес'
        },
        'owner': {
            label: 'Адрес',
            placeholder: 'Введите адрес'
        },
        'spender': {
            label: 'Адрес того, кто может тратить',
            placeholder: 'Введите адрес'
        },
        'from': {
            label: 'Адрес отправителя',
            placeholder: 'Введите адрес отправителя'
        }
    },
    // Специфичные правила для конкретных функций
    'burn': {
        'amount': {
            label: 'Количество токенов для сжигания',
            placeholder: 'Введите количество'
        },
        'value': {
            label: 'Количество токенов для сжигания',
            placeholder: 'Введите количество'
        }
    },
    'mint': {
        'amount': {
            label: 'Количество токенов для создания',
            placeholder: 'Введите количество'
        },
        'value': {
            label: 'Количество токенов для создания',
            placeholder: 'Введите количество'
        }
    },

};

/**
 * Получает метаданные для параметра функции
 * @param functionName - Название функции
 * @param inputName - Название параметра
 * @returns Объект с label и placeholder
 */
export function getInputMetadata(functionName: string, inputName: string): { label: string; placeholder: string } {
    // Проверяем специфичные правила для функции
    if (FUNCTION_INPUT_METADATA[functionName]?.[inputName]) {
        return FUNCTION_INPUT_METADATA[functionName][inputName];
    }

    // Проверяем общие правила
    if (FUNCTION_INPUT_METADATA['*']?.[inputName]) {
        return FUNCTION_INPUT_METADATA['*'][inputName];
    }

    // Возвращаем значения по умолчанию
    return {
        label: inputName,
        placeholder: 'Введите значение'
    };
}

/**
 * Обогащает информацию о параметрах функции метаданными
 * @param functionName - Название функции
 * @param inputs - Массив параметров из ABI
 * @returns Массив параметров с добавленными метаданными
 */
export function enrichInputsWithMetadata(functionName: string, inputs: any[]): InputMetadata[] {
    return inputs.map(input => {
        const metadata = getInputMetadata(functionName, input.name);
        return {
            name: input.name,
            label: metadata.label,
            placeholder: metadata.placeholder,
            type: input.type,
            internalType: input.internalType
        };
    });
}

