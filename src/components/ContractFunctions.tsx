'use client';

import React, {useState, useEffect} from 'react';
import {TEXT} from "@/constants/text";
import {createOrgonWebService} from "@/utils/orgonWeb";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import {FormFieldLabel, FormInput, ButtonPrimary, ButtonSecondary, ButtonCancel, ButtonGroup} from "@/components/ui/form-components";
import {getWalletsFromStorage} from "@/utils/crypto";

/**
 * Рендерит кнопку функции контракта
 */
const renderFunctionButton = (
    func: ContractFunction,
    onSelect: (func: ContractFunction) => void,
    onShowInfo: (func: ContractFunction) => void
) => (
    <button
        key={func.name}
        onClick={() => {
            onSelect(func);
        }}
        className={`w-full px-4 py-3 rounded-xl border text-left transition-all flex items-center justify-between ${
            ['mint', 'pause', 'unpause', 'addToBlacklist', 'addToWhitelist', 'removeFromBlacklist', 'removeFromWhitelist'].includes(func.name)
                ? 'bg-red-50 border-red-200 hover:bg-red-100 hover:border-red-300'
                : func.type === 'send'
                    ? 'bg-pink-50 border-pink-200 hover:bg-pink-100 hover:border-pink-300'
                    : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300'
        }`}
    >
        <span className="font-medium text-gray-900">{func.name}</span>
        <button
            onClick={(e) => {
                e.stopPropagation();
                onShowInfo(func);
            }}
            className="flex-shrink-0 w-5 h-5 rounded-full border border-gray-400 flex items-center justify-center text-gray-600 hover:border-gray-600 hover:text-gray-800 transition-colors"
            title="Информация о функции"
        >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
        </button>
    </button>
);

// Описания функций ERC20 на основе OpenZeppelin комментариев (адаптированные для пользователей)
const ERC20_FUNCTION_DESCRIPTIONS: Record<string, string> = {
    name: 'Показывает полное название вашего токена.',
    symbol: 'Показывает короткое обозначение токена (обычно 3-5 символов).',
    decimals: 'Определяет, сколько знаков после запятой используется для отображения токена. Например, при значении 2 токен с балансом 505 будет показан как 5.05.',
    totalSupply: 'Показывает общее количество токенов, которое существует в сети.',
    balanceOf: 'Показывает, сколько токенов находится на указанном адресе.',
    transfer: 'Переводит токены с вашего адреса на другой адрес. Нужно указать адрес получателя и количество токенов.',
    allowance: 'Показывает, сколько токенов вы разрешили потратить другому адресу от вашего имени.',
    approve: 'Разрешает другому адресу тратить ваши токены. Нужно указать адрес и максимальное количество токенов.',
    transferFrom: 'Переводит токены от одного адреса к другому, используя механизм разрешения. Используется, когда нужно перевести токены от имени другого пользователя.',
    owner: 'Показывает владельца токена.',
    paused: 'Показывает активен токен или приостоновлен.',
    pause: 'Приостанавливает работу токена.',
    unpause: 'Возобновляет работу токена.',
    mint: 'Создает новые токены и добавляет их на указанный адрес.',
    burn: 'Уничтожает указанное количество токенов.',
    addToWhitelist: 'Добавляет адрес в белый список.',
    removeFromWhitelist: 'Удаляет адрес из белого списка.',
    getWhitelist: 'Получает список адресов в белом списке.',
    isWhitelisted: 'Проверяет, находится ли адрес в белом списке.',
    isBlacklisted: 'Проверяет, находится ли адрес в черном списке.',
    addToBlacklist: 'Добавляет адрес в черный список.',
    removeFromBlacklist: 'Удаляет адрес из черного списка.',
    blacklist: 'Показывает, находится адрес в черном списке или нет',
    whitelist: 'Показывает, находится адрес в белом списке или нет'

};

// Группировка функций по категориям
const FUNCTION_CATEGORIES = {
    supply: {
        title: 'Управление выпуском',
        functions: ['mint', 'burn']
    },
    circulation: {
        title: 'Управление обращением',
        functions: ['transfer', 'approve', 'transferFrom']
    },
    access: {
        title: 'Управление доступом и ограничениями',
        functions: ['addToWhitelist', 'removeFromWhitelist', 'addToBlacklist', 'removeFromBlacklist']
    },
    condition: {
        title: 'Управление состоянием токена',
        functions: ['pause', 'unpause']
    },
    view: {
        title: 'Только для просмотра',
        functions: ['balanceOf', 'totalSupply', 'isWhitelisted', 'paused', 'getWhitelist', 'owner', 'name', 'symbol', 'decimals', 'allowance', "blacklist", 'whitelist']
    }

};


interface FunctionInput {
    name: string;
    type: string;
    label?: string;
    placeholder?: string;
    internalType?: string;
}

interface FunctionOutput {
    name: string;
    type: string;
}

interface ContractFunction {
    name: string;
    type: 'call' | 'send';
    inputs: FunctionInput[];
    outputs: FunctionOutput[];
    stateMutability: string;
    payable: boolean;
}

interface ContractFunctions {
    call: ContractFunction[];
    send: ContractFunction[];
}

interface ContractFunctionsProps {
    contractAddress: string;
    contractName: string;
    contractSymbol: string;
}

export default function ContractFunctions({
                                              contractAddress,
                                              contractName,
                                              contractSymbol
                                          }: ContractFunctionsProps) {
    const [functions, setFunctions] = useState<ContractFunctions | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedFunction, setSelectedFunction] = useState<ContractFunction | null>(null);
    const [parameters, setParameters] = useState<Record<string, any>>({});
    const [result, setResult] = useState<any>(null);
    const [loadingCall, setLoadingCall] = useState(false);
    const [password, setPassword] = useState('');
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [isWalletConnected, setIsWalletConnected] = useState(false);
    const [showFunctionInfo, setShowFunctionInfo] = useState(false);
    const [selectedFunctionInfo, setSelectedFunctionInfo] = useState<ContractFunction | null>(null);
    const [contractDecimals, setContractDecimals] = useState<number | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    // Проверяем подключение кошелька
    useEffect(() => {
        const checkWalletConnection = async () => {
            try {
                const storage = getWalletsFromStorage();
                setIsWalletConnected(!!storage.currentWalletId && !!storage.wallets.find(w => w.id === storage.currentWalletId));
            } catch (err) {
                setIsWalletConnected(false);
            }
        };

        checkWalletConnection();
    }, []);

    // Загружаем функции контракта
    useEffect(() => {
        const fetchFunctions = async () => {
            try {
                setLoading(true);
                setContractDecimals(null); // Сбрасываем decimals при смене контракта
                const response = await fetch(`/api/tokens/${contractAddress}/functions`);
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || 'Ошибка загрузки функций');
                }

                setFunctions(data.functions);

                // Загружаем значение decimals отдельно
                try {
                    // Получаем адрес подключенного кошелька
                    const storage = getWalletsFromStorage();

                    let walletAddress = null;
                    if (storage.currentWalletId) {
                        const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
                        if (currentWallet) {
                            walletAddress = currentWallet.address;
                        }
                    }

                    const decimalsResponse = await fetch(`/api/tokens/${contractAddress}/call`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            functionName: 'decimals',
                            parameters: [],
                            functionType: 'call',
                            fromAddress: walletAddress || ''
                        }),
                    });

                    if (decimalsResponse.ok) {
                        const decimalsData = await decimalsResponse.json();
                        console.log('Decimals response:', decimalsData);
                        if (decimalsData.result !== undefined) {
                            const decimalsValue = Number(decimalsData.result);
                            console.log('Setting decimals to:', decimalsValue);
                            setContractDecimals(decimalsValue);
                        }
                    } else {
                        console.warn('Failed to load decimals:', decimalsResponse.status, decimalsResponse.statusText);
                    }
                } catch (err) {
                    console.warn('Не удалось загрузить decimals:', err);
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Ошибка загрузки функций');
            } finally {
                setLoading(false);
            }
        };

        if (contractAddress) {
            fetchFunctions();
        }
    }, [contractAddress]);

    // Сброс параметров при смене функции
    useEffect(() => {
        if (selectedFunction) {
            const newParameters: Record<string, any> = {};
            selectedFunction.inputs.forEach((input, index) => {
                newParameters[`${input.name || ''}_${index}`] = '';
            });
            setParameters(newParameters);
            setResult(null);
            setError(null);
        }
    }, [selectedFunction]);

    // Сброс состояния при закрытии Sheet
    useEffect(() => {
        if (!isSheetOpen) {
            setResult(null);
            setError(null);
        }
    }, [isSheetOpen]);

    // Обработка вызова функции
    const handleFunctionCall = async () => {
        if (!selectedFunction) return;

        try {
            setLoadingCall(true);
            setError(null);

            // Для send функций показываем модалку с паролем
            if (selectedFunction.type === 'send') {
                setShowPasswordModal(true);
                return;
            }

            // Для call функций сразу вызываем
            await callFunction();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка вызова функции');
        } finally {
            setLoadingCall(false);
        }
    };

    // Вызов функции
    const callFunction = async () => {
        if (!selectedFunction) return;

        try {
            setLoadingCall(true);
            setError(null);

            // Преобразуем параметры в правильные типы
            const processedParameters = selectedFunction.inputs.map((input, index) => {
                const value = parameters[`${input.name || ''}_${index}`];

                // Простая конвертация типов
                if (input.type.includes('uint') || input.type.includes('int')) {
                    return parseInt(value) || 0;
                } else if (input.type.includes('bool')) {
                    return value === 'true';
                } else {
                    return value;
                }
            });

            // Получаем зашифрованный приватный ключ и адрес из новой системы кошельков
            const storage = getWalletsFromStorage();

            let currentWalletAddress = null;
            let encryptedPrivateKey = null;

            if (storage.currentWalletId) {
                const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
                if (currentWallet) {
                    currentWalletAddress = currentWallet.address;
                    // Передаем полный объект encryptedData
                    encryptedPrivateKey = currentWallet.encryptedData;
                }
            }

            if (!currentWalletAddress) {
                throw new Error('Кошелек не подключен');
            }

            const response = await fetch(`/api/tokens/${contractAddress}/call`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    functionName: selectedFunction.name,
                    parameters: processedParameters,
                    functionType: selectedFunction.type,
                    password: selectedFunction.type === 'send' ? password : undefined,
                    encryptedPrivateKey: encryptedPrivateKey,
                    fromAddress: currentWalletAddress
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Ошибка вызова функции');
            }

            setResult(data);
            setShowPasswordModal(false);
            setPassword('');

            // Сохраняем значение decimals при вызове функции decimals
            if (data.functionName === 'decimals' && data.result !== undefined) {
                setContractDecimals(Number(data.result));
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка вызова функции');
        } finally {
            setLoadingCall(false);
        }
    };

    // Обработка подтверждения пароля
    const handlePasswordConfirm = () => {
        if (password.trim()) {
            callFunction();
        }
    };

    // Показать информацию о функции
    const handleShowFunctionInfo = (func: ContractFunction) => {
        setSelectedFunctionInfo(func);
        setShowFunctionInfo(true);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center p-8">
                <div className="text-gray-600">Загрузка функций контракта...</div>
            </div>
        );
    }


    if (!isWalletConnected) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                <div className="text-yellow-800">
                    <strong>Кошелек не подключен</strong>
                    <br/>
                    Для работы с функциями контракта необходимо подключить кошелек.
                </div>
            </div>
        );
    }

    if (!functions) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                <div className="text-yellow-800">Функции контракта не найдены</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Заголовок */}
            <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    {TEXT.COMPILATION.FUNCTIONS}
                </h2>
                <div className="text-gray-600">
                    <div><strong>Название:</strong> {contractName}</div>
                    <div><strong>Символ:</strong> {contractSymbol}</div>
                    <div><strong>Адрес:</strong> {contractAddress}</div>
                </div>
            </div>

            {/* Общие ошибки */}
            {error && !selectedFunction && (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                    <div className="text-red-800">{error}</div>
                    <button
                        onClick={() => setError(null)}
                        className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                    >
                        Закрыть
                    </button>
                </div>
            )}

            {/* Все функции на одной странице */}
            <div className="bg-white rounded-lg shadow p-6">
                {/* Список функций с группировкой */}
                {Object.entries(FUNCTION_CATEGORIES).map(([categoryKey, category]) => {
                    // Объединяем функции из обоих типов (call и send)
                    const allFunctions = [...functions.call, ...functions.send];
                    const categoryFunctions = allFunctions.filter(func =>
                        category.functions.includes(func.name)
                    );

                    if (categoryFunctions.length === 0) return null;

                    return (
                        <div key={categoryKey} className="mb-6 last:mb-0">
                            <h3 className="text-sm font-medium text-gray-700 mb-3">
                                {category.title}
                            </h3>
                            <div className="grid grid-cols-2 gap-2">
                                {categoryFunctions.map((func) => (
                                    renderFunctionButton(
                                        func,
                                        (selectedFunc) => {
                                            setSelectedFunction(selectedFunc);
                                            setShowPasswordModal(false);
                                            setPassword('');
                                            setResult(null);
                                            setError(null);
                                            setIsSheetOpen(true);
                                        },
                                        handleShowFunctionInfo
                                    )
                                ))}
                            </div>
                        </div>
                    );
                })}

                {/* Функции, которые не попали в категории */}
                {(() => {
                    const allCategoryFunctions = Object.values(FUNCTION_CATEGORIES).flatMap(cat => cat.functions);
                    const allFunctions = [...functions.call, ...functions.send];
                    const uncategorizedFunctions = allFunctions.filter(func =>
                        !allCategoryFunctions.includes(func.name)
                    );

                    if (uncategorizedFunctions.length === 0) return null;

                    return (
                        <div className="mb-6">
                            <h3 className="text-sm font-medium text-gray-700 mb-3">
                                Другие функции
                            </h3>
                            <div className="grid grid-cols-2 gap-2">
                                {uncategorizedFunctions.map((func) => (
                                    renderFunctionButton(
                                        func,
                                        (selectedFunc) => {
                                            setSelectedFunction(selectedFunc);
                                            setShowPasswordModal(false);
                                            setPassword('');
                                            setResult(null);
                                            setError(null);
                                            setIsSheetOpen(true);
                                        },
                                        handleShowFunctionInfo
                                    )
                                ))}
                            </div>
                        </div>
                    );
                })()}
            </div>

            {/* Sheet для интерфейса вызова функции */}
            <Sheet open={isSheetOpen} onOpenChange={(open) => {
                if (!open) {
                    setIsSheetOpen(false);
                    setShowPasswordModal(false);
                    setPassword('');
                }
            }}>
                <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-6 sm:p-8">
                    {selectedFunction && (
                        <div className="h-full flex flex-col">
                            {showPasswordModal ? (
                                <div className="h-full flex flex-col">
                                    <SheetHeader className="text-left space-y-3 pb-6 border-b border-gray-200">
                                        <SheetTitle className="text-2xl font-bold text-gray-900">
                                            Подтверждение операции
                                        </SheetTitle>
                                    </SheetHeader>
                                    
                                    <div className="flex-1 space-y-6 pt-6 pb-4">
                                        <div className="mb-6 p-5 bg-gray-50 rounded-lg border border-gray-200">
                                            <p className="text-sm text-gray-700 mb-2.5">
                                                <strong className="font-semibold">Функция:</strong> {selectedFunction.name}
                                            </p>
                                            <p className="text-sm text-gray-600 leading-relaxed">
                                                Для отправки транзакции необходим пароль для расшифровки приватного ключа
                                            </p>
                                        </div>

                                        <div className="mb-6">
                                            <FormFieldLabel htmlFor="modalPassword">
                                                Введите пароль для подтверждения *
                                            </FormFieldLabel>
                                            <FormInput
                                                type="password"
                                                id="modalPassword"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !loadingCall) {
                                                        e.preventDefault();
                                                        if (password.trim()) {
                                                            handlePasswordConfirm();
                                                        }
                                                    }
                                                }}
                                                placeholder="Введите пароль"
                                            />
                                        </div>

                                        <ButtonGroup>
                                            <ButtonCancel
                                                onClick={() => {
                                                    setShowPasswordModal(false);
                                                    setPassword('');
                                                }}
                                                disabled={loadingCall}
                                            >
                                                Отмена
                                            </ButtonCancel>
                                            <ButtonPrimary
                                                onClick={handlePasswordConfirm}
                                                disabled={!password.trim() || loadingCall}
                                                loading={loadingCall}
                                            >
                                                Подтвердить
                                            </ButtonPrimary>
                                        </ButtonGroup>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <SheetHeader className="text-left space-y-3 pb-6 border-b border-gray-200">
                                        <div className="text-base font-medium" style={{color: '#876BB7'}}>
                                            Работа с токеном {contractName}
                                        </div>
                                        <SheetTitle className="text-2xl font-bold text-gray-900">
                                            {selectedFunction.name}
                                        </SheetTitle>
                                        {ERC20_FUNCTION_DESCRIPTIONS[selectedFunction.name] && (
                                            <SheetDescription className="text-sm text-gray-600 leading-relaxed">
                                                {ERC20_FUNCTION_DESCRIPTIONS[selectedFunction.name]}
                                            </SheetDescription>
                                        )}
                                    </SheetHeader>

                                    <div className="flex-1 space-y-6 pt-6 pb-4">
                                        {/* Параметры */}
                                        {selectedFunction.inputs.length > 0 && (
                                            <div className="space-y-5">
                                                {selectedFunction.inputs.map((input, index) => (
                                                    <div key={`${input.name}-${index}`}>
                                                        <label className="block text-sm font-semibold text-gray-900 mb-2.5">
                                                            {selectedFunction.name === 'allowance' && index === 0 
                                                              ? 'Адрес владельца токенов (ownerAddress)'
                                                              : selectedFunction.name === 'allowance' && index === 1
                                                              ? 'Адрес получателя разрешения (spenderAddress)'
                                                              : input.label || input.name}
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={parameters[`${input.name || ''}_${index}`] || ''}
                                                            onChange={(e) => setParameters(prev => ({
                                                                ...prev,
                                                                [`${input.name || ''}_${index}`]: e.target.value
                                                            }))}
                                                            className="w-full px-4 py-3.5 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-purple-500 bg-white transition-all text-gray-900 text-base"
                                                            placeholder={
                                                                // Адреса
                                                                selectedFunction.name === 'blacklist' || 
                                                                selectedFunction.name === 'whitelist' || 
                                                                selectedFunction.name === 'isBlacklisted' || 
                                                                selectedFunction.name === 'isWhitelisted' || 
                                                                selectedFunction.name === 'addToBlacklist' || 
                                                                selectedFunction.name === 'removeFromBlacklist' || 
                                                                selectedFunction.name === 'addToWhitelist' || 
                                                                selectedFunction.name === 'removeFromWhitelist' ||
                                                                selectedFunction.name === 'balanceOf' ||
                                                                (selectedFunction.name === 'transferFrom' && input.name === 'from') ||
                                                                (selectedFunction.name === 'transfer' && input.name === 'to') ||
                                                                (selectedFunction.name === 'transferFrom' && input.name === 'to') ||
                                                                (selectedFunction.name === 'approve' && input.name === 'spender')
                                                                ? 'Введите адрес' 
                                                                // Специальные случаи для allowance
                                                                : (selectedFunction.name === 'allowance' && index === 0)
                                                                ? 'Введите адрес владельца токенов (ownerAddress)'
                                                                : (selectedFunction.name === 'allowance' && index === 1)
                                                                ? 'Введите адрес получателя разрешения (spenderAddress)'
                                                                // Суммы
                                                                : (selectedFunction.name === 'transfer' && input.name === 'value') ||
                                                                  (selectedFunction.name === 'transferFrom' && input.name === 'value') ||
                                                                  (selectedFunction.name === 'approve' && input.name === 'value') ||
                                                                  (selectedFunction.name === 'mint' && input.name === 'amount') ||
                                                                  (selectedFunction.name === 'burn' && input.name === 'amount')
                                                                ? 'Введите количество токенов'
                                                                // По умолчанию
                                                                : input.placeholder || 'Введите значение'
                                                            }
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Кнопка вызова */}
                                        {selectedFunction.type === 'send' ? (
                                            <ButtonPrimary
                                                onClick={handleFunctionCall}
                                                disabled={loadingCall}
                                                loading={loadingCall}
                                                className="w-full px-6 py-4 shadow-md"
                                            >
                                                Отправить транзакцию
                                            </ButtonPrimary>
                                        ) : (
                                            <ButtonSecondary
                                                onClick={handleFunctionCall}
                                                disabled={loadingCall}
                                                loading={loadingCall}
                                                className="w-full px-6 py-4 shadow-md"
                                            >
                                                Вызвать функцию
                                            </ButtonSecondary>
                                        )}

                                        {/* Ошибка */}
                                        {error && (
                                            <div className="p-5 bg-red-50 border-2 border-red-200 rounded-lg">
                                                <h4 className="font-semibold text-red-900 mb-2 text-base">Ошибка</h4>
                                                <div className="text-sm text-red-700 leading-relaxed">{error}</div>
                                            </div>
                                        )}

                                        {/* Результат */}
                                        {result && (
                                            <div className="bg-gray-50 p-6 rounded-lg border-2 border-gray-200">
                                                {result.functionType === 'send' ? (
                                                    // Для функций записи показываем статус
                                                    <div className="space-y-4">
                                                        {result.success === false ? (
                                                            <div className="text-sm text-red-700">
                                                                <div className="font-semibold mb-2 text-base">Ошибка транзакции</div>
                                                                <div>{result.message}</div>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <div
                                                                    className="bg-green-50 border-2 border-green-200 rounded-lg p-5">
                                                                    <div className="font-semibold text-green-900 mb-1.5 text-base">
                                                                        Транзакция отправлена!
                                                                    </div>
                                                                    <div className="text-sm text-green-700">
                                                                        Статус можно отследить в разделе "История операций"
                                                                    </div>
                                                                </div>
                                                                {result.transactionUrl && (
                                                                    <div>
                                                                        <div className="text-sm text-gray-600 mb-2 font-medium">
                                                                            Просмотреть транзакцию:
                                                                        </div>
                                                                        <a
                                                                            href={result.transactionUrl}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="text-purple-600 hover:text-purple-800 font-medium underline break-all text-sm"
                                                                        >
                                                                            {result.transactionUrl}
                                                                        </a>
                                                                    </div>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                ) : (
                                                    // Для функций чтения показываем результат
                                                    <div>
                                                        <div className="text-sm font-semibold text-gray-900 mb-3">Результат:</div>
                                                        <div
                                                            className="text-gray-900 p-4 bg-white rounded-lg border border-gray-300 font-mono text-sm break-all leading-relaxed">
                                                            {result.result !== undefined ? (
                                                                result.functionName === 'owner' ? (
                                                                    (() => {
                                                                        try {
                                                                            const tempService = createOrgonWebService('');
                                                                            return tempService.getOrgonWeb().address.fromHex(result.result);
                                                                        } catch (error) {
                                                                            console.error('Ошибка преобразования адреса:', error);
                                                                            return result.result;
                                                                        }
                                                                    })()
                                                                ) : result.functionName === 'paused' ? (
                                                                    result.result ? 'Активен' : 'Приостановлен'
                                                                ) : result.functionName === 'blacklist' || result.functionName === 'isBlacklisted' ? (
                                                                    result.result ? 'Адрес входит в черный список' : 'Адрес не входит в черный список'
                                                                ) : result.functionName === 'whitelist' || result.functionName === 'isWhitelisted' ? (
                                                                    result.result ? 'Адрес входит в белый список' : 'Адрес не входит в белый список'
                                                                ) : result.functionName === 'totalSupply' ? (
                                                                    (() => {
                                                                        try {
                                                                            const decimals = contractDecimals !== null ? contractDecimals : 0;
                                                                            const totalSupply = BigInt(result.result);
                                                                            const divisor = BigInt(10) ** BigInt(decimals);
                                                                            const formattedValue = Number(totalSupply) / Number(divisor);
                                                                            return formattedValue;
                                                                        } catch (error) {
                                                                            console.error('Ошибка форматирования totalSupply:', error);
                                                                            return result.result;
                                                                        }
                                                                    })()
                                                                ) : (
                                                                    result.result
                                                                )
                                                            ) : (
                                                                'Результат не получен'
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </SheetContent>
            </Sheet>

            {/* Модальное окно для ввода пароля теперь в SheetContent */}

            {/* Модальное окно с информацией о функции теперь в отдельном Sheet */}
            <Sheet open={showFunctionInfo} onOpenChange={(open) => {
                if (!open) {
                    setShowFunctionInfo(false);
                    setSelectedFunctionInfo(null);
                }
            }}>
                <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-6 sm:p-8">
                    {selectedFunctionInfo && (
                        <div className="h-full flex flex-col">
                            <SheetHeader className="text-left space-y-3 pb-6 border-b border-gray-200">
                                <SheetTitle className="text-2xl font-bold text-gray-900">
                                    {TEXT.COMPILATION.FUNCTION_INFO_TITLE}: {selectedFunctionInfo.name}
                                </SheetTitle>
                            </SheetHeader>

                            <div className="flex-1 space-y-6 pt-6 pb-4">
                                <div className="bg-gray-50 rounded-lg p-5 border border-gray-200">
                                    <h4 className="font-semibold text-gray-900 mb-3 text-base">{TEXT.COMPILATION.FUNCTION_DESCRIPTION}:</h4>
                                    <p className="text-gray-700 text-sm leading-relaxed">
                                        {ERC20_FUNCTION_DESCRIPTIONS[selectedFunctionInfo.name] || 'Описание функции не найдено.'}
                                    </p>
                                </div>

                                <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-5">
                                    <div className="flex items-start space-x-3">
                                        <div className="flex-shrink-0 mt-0.5">
                                            <svg className="h-5 w-5 text-yellow-500" fill="currentColor"
                                                viewBox="0 0 20 20">
                                                <path fillRule="evenodd"
                                                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                                                    clipRule="evenodd"/>
                                            </svg>
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm text-yellow-800 leading-relaxed">
                                                <span
                                                    className="font-semibold">{TEXT.COMPILATION.FUNCTION_INFO_WARNING}</span><br/>
                                                {['mint', 'pause', 'unpause', 'addToBlacklist', 'addToWhitelist', 'removeFromBlacklist', 'removeFromWhitelist'].includes(selectedFunctionInfo.name)
                                                    ? 'Доступна для вызова только владельцу токена'
                                                    : 'Доступна для вызова всем'
                                                }
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end pt-2">
                                    <button
                                        onClick={() => {
                                            setShowFunctionInfo(false);
                                            setSelectedFunctionInfo(null);
                                        }}
                                        className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
                                    >
                                        Закрыть
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </SheetContent>
            </Sheet>
        </div>
    );
}
