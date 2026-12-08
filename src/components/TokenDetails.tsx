'use client';

import {useState, useEffect} from 'react';
import {createPortal} from 'react-dom';
import toast from 'react-hot-toast';
import {filterLatinOnly} from '@/utils/validation';
import {getWalletsFromStorage} from "@/utils/crypto";
import {FormFieldLabel, FormInput, ButtonPrimary, ButtonCancel, ButtonGroup} from "@/components/ui/form-components";


interface Token {
    name: string;
    symbol: string;
    type: 'orc10' | 'orc20';
    address: string;
    decimals: number;
    totalSupply?: string;
    balance?: string;
    issuer?: string;
    isOwned: boolean;
    id?: string; // Добавляем поле ID для токенов из блокчейна
    contractAddress?: string; // Для ORC-20 токенов - адрес контракта
}

interface TokenDetailsProps {
    token: Token;
    onBack: () => void;
    balanceData?: any;
    onBalanceUpdate?: () => void;
}

export default function TokenDetails({token, onBack, balanceData, onBalanceUpdate}: TokenDetailsProps) {
    const [transferAmount, setTransferAmount] = useState('');
    const [transferAddress, setTransferAddress] = useState('');
    const [isTransferLoading, setIsTransferLoading] = useState(false);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [modalPassword, setModalPassword] = useState('');
    const [modalError, setModalError] = useState('');
    const [tokenDetails, setTokenDetails] = useState<any>(null);
    const [loadingDetails, setLoadingDetails] = useState(true);
    const [orc20Balance, setOrc20Balance] = useState<string | null>(null);

    // Загружаем детальную информацию о токене из блокчейна
    useEffect(() => {
        const loadTokenDetails = async () => {
            console.log('🔍 TokenDetails: Загружаем детали токена:', {
                type: token.type,
                name: token.name,
                address: token.address
            });
            setLoadingDetails(true);

            try {
                const requestBody: any = {
                    tokenType: token.type,
                };

                if (token.type === 'orc10') {
                    requestBody.symbol = token.name;
                } else if (token.type?.startsWith('orc20')) {
                    requestBody.contractAddress = token.address;
                }

                const response = await fetch('/api/tokens/details', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(requestBody),
                });

                if (response.ok) {
                    const data = await response.json();
                    console.log('🔍 TokenDetails: Получены детали токена:', data);
                    setTokenDetails(data.token);

                    // Для ORC-20 токенов также загружаем актуальный баланс из блокчейна
                    if (token.type?.startsWith('orc20') && balanceData?.data?.rawData?.address) {
                        await loadOrc20Balance(data.token.contractAddress, balanceData.data.rawData.address);
                    }
                } else {
                    console.error('🔍 TokenDetails: Ошибка при загрузке деталей токена');
                }
            } catch (error) {
                console.error('🔍 TokenDetails: Ошибка при загрузке деталей токена:', error);
            } finally {
                setLoadingDetails(false);
            }
        };

        loadTokenDetails();
    }, [token.name, token.type, token.address]);

    // Функция для загрузки актуального баланса ORC-20 токена
    const loadOrc20Balance = async (contractAddress: string, userAddress: string) => {
        try {
            console.log('🔍 TokenDetails: Загружаем баланс ORC-20 токена:', {contractAddress, userAddress});

            const response = await fetch('/api/tokens/balance', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    contractAddress,
                    userAddress,
                    tokenType: 'orc20'
                }),
            });

            if (response.ok) {
                const data = await response.json();
                console.log('🔍 TokenDetails: Получен баланс ORC-20 токена:', data);
                setOrc20Balance(data.balance);
            } else {
                console.error('🔍 TokenDetails: Ошибка при загрузке баланса ORC-20 токена');
            }
        } catch (error) {
            console.error('🔍 TokenDetails: Ошибка при загрузке баланса ORC-20 токена:', error);
        }
    };

    // Получаем актуальный баланс токена из balanceData
    const getTokenBalance = () => {
        console.log('🔍 TokenDetails: Получаем баланс токена:', {
            tokenType: token.type,
            hasBalanceData: !!balanceData?.data?.rawData?.assetV2,
            assetV2Length: balanceData?.data?.rawData?.assetV2?.length,
            tokenDetailsId: tokenDetails?.id,
            tokenName: token.name
        });

        // Для ORC-10 токенов используем assetV2
        if (token.type === 'orc10') {
            if (!balanceData?.data?.rawData?.assetV2 || !Array.isArray(balanceData.data.rawData.assetV2)) {
                console.log('🔍 TokenDetails: Нет данных баланса ORC-10, возвращаем fallback');
                return token.balance || '0';
            }

            const tokenAsset = balanceData.data.rawData.assetV2.find((asset: any) => {
                // Ищем баланс по ID токена из блокчейна
                console.log('🔍 TokenDetails: Ищем баланс ORC-10 токена:', {
                    tokenId: tokenDetails?.id,
                    assetKey: asset.key,
                    match: asset.key == tokenDetails?.id
                });
                return asset.key == tokenDetails?.id;
            });

            if (tokenAsset && tokenAsset.value) {
                // Конвертируем из SUN в токены (делим на 10^decimals)
                const rawBalance = parseInt(tokenAsset.value);
                const balanceInTokens = rawBalance / Math.pow(10, token.decimals);
                console.log('🔍 TokenDetails: Найден баланс ORC-10 токена:', {
                    rawBalance,
                    balanceInTokens,
                    decimals: token.decimals
                });
                return balanceInTokens;
            }
        }

        // Для ORC-20 токенов используем актуальный баланс из блокчейна или trc20TokenBalances
        if (token.type?.startsWith('orc20')) {
            // Приоритет: актуальный баланс из блокчейна
            if (orc20Balance !== null) {
                console.log('🔍 TokenDetails: Используем актуальный баланс ORC-20 токена из блокчейна:', orc20Balance);
                return orc20Balance;
            }

            // Fallback: баланс из balanceData
            if (balanceData?.data?.rawData?.trc20TokenBalances && Array.isArray(balanceData.data.rawData.trc20TokenBalances)) {
                const tokenAsset = balanceData.data.rawData.trc20TokenBalances.find((asset: any) => {
                    // Ищем баланс по адресу контракта
                    console.log('🔍 TokenDetails: Ищем баланс ORC-20 токена в balanceData:', {
                        contractAddress: token.address,
                        assetAddress: asset.contract_address,
                        match: asset.contract_address === token.address
                    });
                    return asset.contract_address === token.address;
                });

                if (tokenAsset && tokenAsset.balance) {
                    // Для ORC-20 токенов баланс уже в правильном формате (с учетом decimals)
                    const balanceInTokens = parseInt(tokenAsset.balance) / Math.pow(10, token.decimals);
                    console.log('🔍 TokenDetails: Найден баланс ORC-20 токена в balanceData:', {
                        rawBalance: tokenAsset.balance,
                        balanceInTokens,
                        decimals: token.decimals
                    });
                    return balanceInTokens;
                }
            }

            console.log('🔍 TokenDetails: Нет данных баланса ORC-20, возвращаем fallback');
            return token.balance || '0';
        }

        console.log('🔍 TokenDetails: Баланс токена не найден, возвращаем fallback');
        return token.balance || '0';
    };

    // Пересчитываем баланс когда загружаются детали токена
    const currentBalance = getTokenBalance();

    const handleTransfer = async () => {
        if (!transferAmount || !transferAddress) {
            toast.error('Заполните все поля');
            return;
        }

        if (parseFloat(transferAmount) <= 0) {
            toast.error('Сумма должна быть больше 0');
            return;
        }

        // Валидация адреса получателя
        if (transferAddress.length < 10) {
            toast.error('Неверный адрес получателя');
            return;
        }

        // Показываем модальное окно для ввода пароля
        setShowPasswordModal(true);
        setModalError('');
    };

    const handlePasswordSubmit = async () => {
        if (!modalPassword) {
            setModalError('Пароль обязателен');
            return;
        }

        setIsTransferLoading(true);
        setModalError('');

        try {
            // Получаем данные кошелька из новой системы
            const storage = getWalletsFromStorage();

            if (!storage.currentWalletId) {
                setModalError('Кошелек не подключен');
                return;
            }

            const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
            if (!currentWallet) {
                setModalError('Кошелек не найден');
                return;
            }

            const response = await fetch('/api/tokens/transfer', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    tokenId: token.type === 'orc10' ? (tokenDetails?.id || token.name) : token.address, // Для ORC-10 используем ID, для ORC-20 - адрес контракта
                    tokenType: token.type,
                    fromAddress: currentWallet.address,
                    toAddress: transferAddress,
                    amount: transferAmount,
                    encryptedPrivateKey: currentWallet.encryptedData,
                    password: modalPassword
                }),
            });

            if (response.ok) {
                const result = await response.json();
                toast.success(result.message || 'Токен успешно переведен!');

                // Очищаем форму и закрываем модальное окно
                setTransferAmount('');
                setTransferAddress('');
                setModalPassword('');
                setShowPasswordModal(false);

                // Обновляем баланс токена
                if (onBalanceUpdate) {
                    onBalanceUpdate();
                }

                // Для ORC-20 токенов также обновляем актуальный баланс из блокчейна
                if (token.type?.startsWith('orc20') && tokenDetails?.contractAddress && balanceData?.data?.rawData?.address) {
                    await loadOrc20Balance(tokenDetails.contractAddress, balanceData.data.rawData.address);
                }

            } else {
                const errorData = await response.json();
                setModalError(errorData.error || 'Ошибка при переводе токена');
            }

        } catch (error) {
            console.error('Ошибка при переводе:', error);
            setModalError('Ошибка при переводе токена');
        } finally {
            setIsTransferLoading(false);
        }
    };

    return (
        <div>
            {loadingDetails ? (
                <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto"></div>
                    <p className="text-gray-500 mt-2">Загрузка деталей токена...</p>
                </div>
            ) : (
                <>
                    {/* Блок с информацией о токене */}
                    <div className="rounded-lg p-6 mb-6" style={{backgroundColor: '#f4edff'}}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-4">
                            {/* Левая колонка */}
                            <div className="space-y-3">
                                <div>
                                    <div className="text-gray-700 font-medium mb-1">Название токена:</div>
                                    <div className="text-gray-900">{token.name}</div>
                                </div>

                                <div>
                                    <div className="text-gray-700 font-medium mb-1">Символ токена:</div>
                                    <div className="text-gray-900">{token.symbol}</div>
                                </div>

                                {token.type?.startsWith('orc20') && tokenDetails && tokenDetails.contractAddress && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">Адрес контракта:</div>
                                        <div className="text-gray-900 font-mono text-sm break-all">
                                            {tokenDetails.contractAddress}
                                        </div>
                                    </div>
                                )}

                                {tokenDetails && tokenDetails.ownerAddress && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">Адрес создателя:</div>
                                        <div className="text-gray-900 font-mono text-sm break-all">
                                            {tokenDetails.ownerAddress}
                                        </div>
                                    </div>
                                )}

                                {tokenDetails && tokenDetails.id && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">ID токена:</div>
                                        <div className="text-gray-900 font-mono text-sm">{tokenDetails.id}</div>
                                    </div>
                                )}

                                <div>
                                    <div className="text-gray-700 font-medium mb-1">Тип токена:</div>
                                    <div className="text-gray-900">{token.type.toUpperCase()}</div>
                                </div>

                                <div>
                                    <div className="text-gray-700 font-medium mb-1">Decimals:</div>
                                    <div className="text-gray-900">{token.decimals}</div>
                                </div>

                                {tokenDetails && tokenDetails.description && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">Описание:</div>
                                        <div className="text-gray-900">{tokenDetails.description}</div>
                                    </div>
                                )}

                                {tokenDetails && tokenDetails.url && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">URL:</div>
                                        <div className="text-gray-900">
                                            <a
                                                href={tokenDetails.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-600 hover:text-blue-800 underline ">
                                                {tokenDetails.url}
                                            </a>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Правая колонка */}
                            <div className="space-y-3">
                                <div>
                                    <div className="text-gray-700 font-medium mb-1">Сеть:</div>
                                    <div className="text-gray-900">
                                        {tokenDetails?.network ?
                                            (tokenDetails.network.charAt(0).toUpperCase() + tokenDetails.network.slice(1)) :
                                            'Testnet'
                                        }
                                    </div>
                                </div>

                                {token.totalSupply && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">TotalSupply:</div>
                                        <div className="text-gray-900">
                                            {(() => {
                                                try {
                                                    // totalSupply уже должен быть в правильном формате из API
                                                    // Если это строка, просто возвращаем как есть
                                                    if (typeof token.totalSupply === 'string') {
                                                        const numericValue = parseFloat(token.totalSupply);
                                                        return isNaN(numericValue) ? token.totalSupply : numericValue;
                                                    }
                                                    // Если это число, возвращаем как есть
                                                    return token.totalSupply;
                                                } catch (error) {
                                                    return token.totalSupply;
                                                }
                                            })()}
                                        </div>
                                    </div>
                                )}

                                {token.type?.startsWith('orc20') && tokenDetails && tokenDetails.isPaused !== undefined && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">Статус:</div>
                                        <div className="text-gray-900">
                                            {tokenDetails.isPaused ? 'Приостановлен' : 'Активен'}
                                        </div>
                                    </div>
                                )}

                                {token.type?.startsWith('orc20') && tokenDetails && tokenDetails.contractType && (
                                    <div>
                                        <div className="text-gray-700 font-medium mb-1">Тип контракта:</div>
                                        <div className="text-gray-900">{tokenDetails.contractType}</div>
                                    </div>
                                )}

                                <div>
                                    <div className="text-gray-700 font-medium mb-1">Ваш баланс:</div>
                                    <div className="text-gray-900 font-semibold">
                                        {currentBalance} {token.symbol}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Кнопка История операций */}
                        <div className="mt-6">
                            <button
                                className="px-6 py-2 font-medium text-white rounded-lg transition-colors"
                                style={{backgroundColor: '#f83c3c'}}
                            >
                                История операций
                            </button>
                        </div>
                    </div>

                    {/* Перевод токенов */}
                    <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                            <div className="w-1 h-6 bg-red-500 rounded-full mr-3"></div>
                            Перевод токенов
                        </h3>

                        <div className="space-y-4">
                            <div>
                                <FormFieldLabel htmlFor="transferAddress">
                                    Адрес получателя *
                                </FormFieldLabel>
                                <FormInput
                                    id="transferAddress"
                                    value={transferAddress}
                                    onChange={(e) => setTransferAddress(filterLatinOnly(e.target.value))}
                                    placeholder="Введите адрес получателя"
                                />
                            </div>

                            <div>
                                <FormFieldLabel htmlFor="transferAmount">
                                    Сумма для перевода *
                                </FormFieldLabel>
                                <div className="relative">
                                    <FormInput
                                        type="number"
                                        id="transferAmount"
                                        value={transferAmount}
                                        onChange={(e) => setTransferAmount(e.target.value)}
                                        placeholder="0.00"
                                        className="pr-20"
                                    />
                                    <div
                                        className="absolute inset-y-0 right-0 pr-5 flex items-center pointer-events-none">
                                        <span className="text-[#666] text-sm">{token.symbol}</span>
                                    </div>
                                </div>
                                <p className="mt-1 text-sm text-gray-600">
                                    Доступно: {currentBalance} {token.symbol}
                                </p>
                            </div>

                            <div className="pt-4">
                                <ButtonPrimary
                                    onClick={handleTransfer}
                                    disabled={isTransferLoading || !transferAmount || !transferAddress}
                                    loading={isTransferLoading}
                                    style={{
                                        borderRadius: '10px',
                                        fontSize: '16px',
                                        width: '100%'
                                    }}
                                >
                                    {`Перевести ${token.symbol}`}
                                </ButtonPrimary>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Модальное окно для ввода пароля */}
            {showPasswordModal && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">
                            Подтверждение перевода
                        </h3>

                        <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                            <p className="text-sm text-gray-600 mb-2">
                                <strong>Переводим:</strong> {transferAmount} {token.symbol}
                            </p>
                            <p className="text-sm text-gray-600">
                                <strong>Получатель:</strong> {transferAddress}
                            </p>
                        </div>

                        <div className="mb-6">
                            <FormFieldLabel htmlFor="modalPassword">
                                Введите пароль для подтверждения *
                            </FormFieldLabel>
                            <FormInput
                                type="password"
                                id="modalPassword"
                                value={modalPassword}
                                onChange={(e) => setModalPassword(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !isTransferLoading) {
                                        e.preventDefault();
                                        if (modalPassword) {
                                            handlePasswordSubmit();
                                        } else {
                                            setModalError('Пароль обязателен');
                                        }
                                    }
                                }}
                                placeholder="Введите пароль"
                            />
                            {modalError && (
                                <p className="mt-2 text-sm text-red-600">{modalError}</p>
                            )}
                        </div>

                        <ButtonGroup className="flex space-x-3">
                            <ButtonCancel
                                onClick={() => {
                                    setShowPasswordModal(false);
                                    setModalPassword('');
                                    setModalError('');
                                }}
                                disabled={isTransferLoading}
                            >
                                Отмена
                            </ButtonCancel>
                            <ButtonPrimary
                                onClick={handlePasswordSubmit}
                                disabled={isTransferLoading}
                                loading={isTransferLoading}
                            >
                                Подтвердить
                            </ButtonPrimary>
                        </ButtonGroup>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
