'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { ContractParams } from './WizardInterface';
import { ContractType, Orc20Features } from '@/types/contract';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { getWalletsFromStorage, decryptPrivateKeyData } from '@/utils/crypto';
import { TEXT } from '@/constants/text';
import { FormFieldLabel, FormInput, ButtonPrimary, ButtonCancel, ButtonGroup } from '@/components/ui/form-components';


interface ContractFormProps {
  contractType: ContractType;
  orc20Features?: Orc20Features;
  onCodeGenerated: (code: string) => void;
  onClearFields?: () => void;
}

export default function ContractForm({ contractType, orc20Features, onCodeGenerated }: ContractFormProps) {

  const [params, setParams] = useState<ContractParams>({
    name: '',
    symbol: '',
    decimals: 6, // Начальное значение для ORC-10 (6), для ORC-20 будет изменено в useEffect
    initialSupply: '1000000',
    url: 'https://forge.orgon.space/' // Начальный URL
  });


  const [errors, setErrors] = useState<Partial<Record<keyof ContractParams, string>>>({});
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [modalPassword, setModalPassword] = useState('');
  const [modalError, setModalError] = useState('');
  const [isModalLoading, setIsModalLoading] = useState(false);
  const [passwordResolve, setPasswordResolve] = useState<((password: string) => void) | null>(null);

  // Получаем адрес пользователя для валидации ORC-10
  const [userAddress, setUserAddress] = useState<string>('');
  const { balanceData } = useWalletBalance(userAddress);

  // Получаем адрес пользователя из новой системы кошельков
  useEffect(() => {
    const updateUserAddress = () => {
      try {
        const storage = getWalletsFromStorage();
        if (storage.currentWalletId) {
          const wallet = storage.wallets.find(w => w.id === storage.currentWalletId);
          if (wallet) {
            setUserAddress(wallet.address);
          } else {
            setUserAddress('');
          }
        } else {
          setUserAddress('');
        }
      } catch (error) {
        console.error('Ошибка при получении адреса кошелька:', error);
        setUserAddress('');
      }
    };

    // Обновляем адрес при загрузке
    updateUserAddress();

    // Слушаем изменения кошелька
    window.addEventListener('walletChanged', updateUserAddress);

    return () => {
      window.removeEventListener('walletChanged', updateUserAddress);
    };
  }, []);

  // Сброс значения decimals и очистка полей при смене типа контракта
  useEffect(() => {
    // Устанавливаем подходящее значение decimals для типа контракта
    const correctDecimals = contractType === 'orc10' ? 6 : 18;

    // Полностью очищаем все поля при смене типа контракта
    setParams({
      name: '',
      symbol: '',
      decimals: correctDecimals,
      initialSupply: '1000000',
      url: ''
    });
    setErrors({});
  }, [contractType]);

  // Очистка ошибок при изменении типа контракта
  useEffect(() => {
    if (contractType !== 'orc10') {
      // Очищаем ошибки валидации ORC-10 при переключении на другие типы
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.symbol;
        return newErrors;
      });
    }
  }, [contractType]);

  // Автоматически обновляем URL при изменении названия токена
  useEffect(() => {
    if (params.name.trim()) {
      setParams(prev => ({
        ...prev,
        url: `https://forge.orgon.space/${params.name.trim()}`
      }));
    } else {
      setParams(prev => ({
        ...prev,
        url: 'https://forge.orgon.space/'
      }));
    }
  }, [params.name]);

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof ContractParams, string>> = {};

    // Валидация названия
    if (!params.name.trim()) {
      newErrors.name = TEXT.ERRORS.FIELD_REQUIRED(TEXT.FORM_FIELDS.TOKEN_NAME);
    } else if (params.name.length > 32) {
      newErrors.name = TEXT.ERRORS.FIELD_TOO_LONG(TEXT.FORM_FIELDS.TOKEN_NAME, 32);
    } else if (!/^[a-zA-Z0-9\s]+$/.test(params.name)) {
      newErrors.name = TEXT.ERRORS.FIELD_INVALID_CHARACTERS(TEXT.FORM_FIELDS.TOKEN_NAME);
    }

    // Валидация символа
    if (!params.symbol.trim()) {
      newErrors.symbol = TEXT.ERRORS.FIELD_REQUIRED(TEXT.FORM_FIELDS.TOKEN_SYMBOL);
    } else if (params.symbol.length > 10) {
      newErrors.symbol = TEXT.ERRORS.FIELD_TOO_LONG(TEXT.FORM_FIELDS.TOKEN_SYMBOL, 10);
    } else if (!/^[a-zA-Z0-9]+$/.test(params.symbol)) {
      newErrors.symbol = TEXT.ERRORS.FIELD_INVALID_FORMAT(TEXT.FORM_FIELDS.TOKEN_SYMBOL);
    }

    // Валидация URL
    if (!params.url.trim()) {
      newErrors.url = TEXT.ERRORS.FIELD_REQUIRED(TEXT.FORM_FIELDS.TOKEN_URL);
    } else if (params.url.length > 256) {
      newErrors.url = TEXT.ERRORS.FIELD_TOO_LONG(TEXT.FORM_FIELDS.TOKEN_URL, 256);
    } else if (!/^https?:\/\/.+/.test(params.url)) {
      newErrors.url = TEXT.ERRORS.INVALID_URL;
    }

    const maxDecimals = contractType === 'orc10' ? 6 : 18;
    const minDecimals = contractType === 'orc10' ? 1 : 0;
    if (params.decimals < minDecimals || params.decimals > maxDecimals) {
      newErrors.decimals = TEXT.ERRORS.INVALID_DECIMALS(minDecimals, maxDecimals);
    }

    // Валидация количества токенов
    if (contractType === 'orc10') {
      // Для ORC-10 валидация обязательна
      if (!params.initialSupply || parseFloat(params.initialSupply) <= 0) {
        newErrors.initialSupply = TEXT.ERRORS.INVALID_SUPPLY;
      } else {
        const supply = parseFloat(params.initialSupply);
        const maxSupply = Math.pow(10, 18 - params.decimals); // Максимальное значение с учетом decimals
        if (supply > maxSupply) {
          newErrors.initialSupply = TEXT.ERRORS.SUPPLY_TOO_LARGE(maxSupply.toString());
        }
      }
    } else if (contractType === 'orc20_mintable' as ContractType) {
      // Для ORC-20 Mintable initial supply необязателен
      if (params.initialSupply && parseFloat(params.initialSupply) <= 0) {
        newErrors.initialSupply = TEXT.ERRORS.SUPPLY_POSITIVE;
      }
    } else {
      // Для других ORC-20 типов
      if (!params.initialSupply || parseFloat(params.initialSupply) <= 0) {
        newErrors.initialSupply = TEXT.ERRORS.SUPPLY_POSITIVE;
      }
    }

    // Если форма заблокирована, не проводим обычную валидацию
    if (isFormBlocked) {
      setErrors(newErrors);
      return false;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof ContractParams, value: string | number) => {
    setParams(prev => ({ ...prev, [field]: value }));

    // Очистка ошибок при изменении поля
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    // Для ORC-10 выполняем Загрузка токена
    if (contractType === 'orc10') {
      try {
        // Получаем текущий кошелек из новой системы
        const storage = getWalletsFromStorage();
        if (!storage.currentWalletId) {
          setModalError('Кошелек не подключен. Пожалуйста, подключите кошелек.');
          return;
        }

        const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
        if (!currentWallet) {
          setModalError('Кошелек не найден. Попробуйте подключить кошелек заново.');
          return;
        }

        // Показываем модальное окно для ввода пароля
        setShowPasswordModal(true);
        setModalError('');

        // Цикл для повторных попыток ввода пароля
        let password = '';
        let privateKey = null;

        while (!privateKey) {
          try {
            // Ждем, пока пользователь введет пароль в модальном окне
            password = await new Promise<string>((resolve, reject) => {
              setPasswordResolve(() => resolve);

              // Таймаут на случай, если пользователь закроет модальное окно
              const timeout = setTimeout(() => {
                setPasswordResolve(null);
                reject(new Error('Модальное окно закрыто'));
              }, 30000); // 30 секунд таймаут

              return () => clearTimeout(timeout);
            });

    if (!password) {
      setModalError(TEXT.ERRORS.PASSWORD_REQUIRED);
      setIsModalLoading(false);
      continue; // Пробуем снова
    }

            setIsModalLoading(true);
            setModalError('');

            // Импортируем функцию расшифровки
            privateKey = await decryptPrivateKeyData(currentWallet.encryptedData, password);

            if (!privateKey) {
              setModalError('Неверный пароль. Попробуйте еще раз.');
              setIsModalLoading(false);
              setModalPassword(''); // Очищаем поле пароля для новой попытки
              privateKey = null; // Сбрасываем, чтобы продолжить цикл
            } else {
              // Пароль верный, выходим из цикла
              break;
            }
          } catch (error) {
            console.error('Ошибка при расшифровке приватного ключа:', error);
            setModalError('Произошла ошибка при расшифровке данных кошелька.');
            setIsModalLoading(false);
            setShowPasswordModal(false);
            return;
          }
        }

        setPasswordResolve(null);
        setIsModalLoading(false);
        setShowPasswordModal(false); // Закрываем модальное окно

        // Подготавливаем параметры для API
        const apiParams = {
          name: params.name,
          abbreviation: params.symbol,
          url: params.url,
          totalSupply: parseInt(params.initialSupply || '0'),
          precision: params.decimals,
          privateKey: privateKey // Передаем расшифрованный приватный ключ
        };

        console.log('📤 Отправляем параметры в API:', apiParams);

        const deployResponse = await fetch('/api/deploy-orc10', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'deploy',
            params: apiParams
          }),
        });

        if (deployResponse.ok) {
          const deployResult = await deployResponse.json();
          console.log('📥 Полный ответ от API:', deployResult);

          // Очищаем состояния модального окна
          setModalPassword('');
          setModalError('');
          setIsModalLoading(false);

          // Проверяем, что токен действительно создан
          if (deployResult.result && deployResult.result.success) {
            toast.success(TEXT.SUCCESS.ORC10_DEPLOYED(params.name));
            onCodeGenerated(`ORC10 токен успешно задеплоен!\n\nИнформация о токене:\n- Название: ${params.name}\n- Символ: ${params.symbol}\n- Decimals: ${params.decimals}\n- Общее предложение: ${params.initialSupply}\n- Адрес: ${deployResult.result.tokenAddress}\n- ID транзакции: ${deployResult.result.tokenId}\n\nЗагрузка завершен!`);
          } else {
            console.error('❌ API вернул success=false:', deployResult);
            throw new Error('Токен не создан. Проверьте ответ API.');
          }
        } else {
          let errorMessage = 'Ошибка при деплое токена';
          try {
            const errorData = await deployResponse.json();
            errorMessage = errorData.error || errorMessage;
            console.error('Детали ошибки из API:', errorData);
          } catch (parseError) {
            console.error('Ошибка парсинга ответа API:', parseError);
            errorMessage += ` (HTTP ${deployResponse.status})`;
          }
          throw new Error(errorMessage);
        }
      } catch (error) {
        console.error('Ошибка при деплое ORC10 токена:', error);

        // Определяем тип ошибки и показываем соответствующее сообщение
        let userMessage: string;
        const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';

        if (errorMessage.includes('Приватный ключ не передан')) {
          userMessage = TEXT.ERRORS.AUTHORIZATION_FAILED;
          setIsModalLoading(false);
        } else if (errorMessage.includes('Неверный формат приватного ключа')) {
          userMessage = TEXT.ERRORS.PRIVATE_KEY_ERROR;
          setIsModalLoading(false);
        } else if (errorMessage.includes('Токен не создан')) {
          userMessage = TEXT.ERRORS.TOKEN_NOT_CREATED;
          setIsModalLoading(false);
        } else if (errorMessage.includes('Проверьте ответ API')) {
          userMessage = TEXT.ERRORS.API_ERROR;
          setIsModalLoading(false);
        } else if (errorMessage.includes('totalSupply должен быть')) {
          userMessage = TEXT.ERRORS.SUPPLY_ERROR;
          setIsModalLoading(false);
        } else if (errorMessage.includes('precision должен быть')) {
          userMessage = TEXT.ERRORS.DECIMALS_ERROR;
          setIsModalLoading(false);
        } else if (errorMessage.includes('Отсутствуют обязательные параметры')) {
          userMessage = TEXT.ERRORS.MISSING_FIELDS;
          setIsModalLoading(false);
        } else if (errorMessage.includes('повреждены данные')) {
          userMessage = TEXT.ERRORS.WALLET_DATA_CORRUPTED;
          setIsModalLoading(false);
        } else {
          userMessage = `${TEXT.ERRORS.DEPLOY_FAILED}: ${errorMessage}`;
          setIsModalLoading(false);
        }

        toast.error(userMessage);
        setModalError(userMessage);
        return;
      }
      return;
    }

    try {
      // Получаем адрес кошелька пользователя из новой системы
      const storage = getWalletsFromStorage();
      let issuer = '';
      let privateKey = null;

      if (storage.currentWalletId) {
        const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
        if (currentWallet) {
          issuer = currentWallet.address;
        }
      }

      // Показываем модальное окно для ввода пароля
      setShowPasswordModal(true);
      setModalError('');

      // Цикл для повторных попыток ввода пароля
      while (!privateKey) {
        try {
          // Ждем, пока пользователь введет пароль в модальном окне
          const password = await new Promise<string>((resolve, reject) => {
            setPasswordResolve(() => resolve);

            // Таймаут на случай, если пользователь закроет модальное окно
            const timeout = setTimeout(() => {
              setPasswordResolve(null);
              reject(new Error('Модальное окно закрыто'));
            }, 30000); // 30 секунд таймаут

            return () => clearTimeout(timeout);
          });

          if (!password) {
            setModalError('Пароль обязателен для деплоя контракта.');
            setIsModalLoading(false);
            continue; // Пробуем снова
          }

          setIsModalLoading(true);
          setModalError('');

          // Импортируем функцию расшифровки
          const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
          if (currentWallet) {
            privateKey = await decryptPrivateKeyData(currentWallet.encryptedData, password);

            if (!privateKey) {
              setModalError('Неверный пароль. Попробуйте еще раз.');
              setIsModalLoading(false);
              setModalPassword(''); // Очищаем поле пароля для новой попытки
              privateKey = null; // Сбрасываем, чтобы продолжить цикл
            } else {
              // Пароль верный, выходим из цикла
              break;
            }
          }
        } catch (error) {
          console.error('Ошибка при расшифровке приватного ключа:', error);
          setModalError('Произошла ошибка при расшифровке данных кошелька.');
          setIsModalLoading(false);
          setShowPasswordModal(false);
          return;
        }
      }

      setPasswordResolve(null);
      setIsModalLoading(false);
      setShowPasswordModal(false); // Закрываем модальное окно

      // Деплоим контракт (генерация, компиляция, Загрузка и сохранение в одном запросе)
      const response = await fetch(`/api/deploy-contract`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contractType,
          params,
          issuer,
          privateKey
        }),
      });

      if (response.ok) {
        const result = await response.json();
        onCodeGenerated(`Контракт успешно задеплоен!\n\nИнформация о контракте:\n- Название: ${result.token.name}\n- Символ: ${result.token.symbol}\n- Тип: ${result.token.type}\n- Decimals: ${result.token.decimals}\n- Адрес контракта: ${result.deployment.contractAddress}\n- ID транзакции: ${result.deployment.transactionHash}\n- Ссылка на транзакцию: ${result.deployment.transactionUrl}\n\nЗагрузка завершен!`);
        toast.success(TEXT.SUCCESS.CONTRACT_DEPLOYED(result.token.name));
      } else {
        const errorData = await response.json();
        console.error('Failed to deploy contract:', errorData.error);
        toast.error(`Ошибка при деплое контракта: ${errorData.error}`);
      }
    } catch (error) {
      console.error('Error deploying contract:', error);
      toast.error('Произошла ошибка при деплое контракта');
    }
  };

  const formatNumberWithCommas = (value: string): string => {
    // Удаляем все нецифровые символы кроме точки
    const numericValue = value.replace(/[^0-9.]/g, '');
    // Разделяем на целую и дробную части
    const parts = numericValue.split('.');
    // Добавляем запятые в целую часть
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  };

  const handleSupplyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/,/g, '');
    // Проверяем, что число положительное
    const numValue = parseFloat(rawValue);
    if (rawValue === '' || (numValue > 0 && !isNaN(numValue))) {
      setParams(prev => ({ ...prev, initialSupply: rawValue }));
    }
  };

  const displaySupply = formatNumberWithCommas(params.initialSupply);

  // Проверяем, заблокирована ли форма из-за существующего ORC-10 токена
  const isFormBlocked = contractType === 'orc10' && balanceData?.rawData && 
    balanceData.rawData.asset_issued_ID && balanceData.rawData.asset_issued_ID !== '';
  console.log(balanceData);
  // Логирование для отладки
  console.log('🔍 ContractForm: Проверка блокировки формы:', {
    contractType,
    hasBalanceData: !!balanceData,
    hasRawData: !!balanceData?.rawData,
    assetIssuedId: balanceData?.rawData?.asset_issued_ID,
    assetIssuedName: balanceData?.rawData?.asset_issued_name,
    isFormBlocked
  });
  
  const existingTokenInfo = isFormBlocked ? {
    name: balanceData.rawData?.asset_issued_name || 'Unknown',
    id: balanceData.rawData?.asset_issued_ID
  } : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 p-6 bg-white rounded-lg border border-gray-200 shadow-sm w-full max-w-full overflow-hidden">
      {/* Информационный блок о невозможности создания ORC-10 токена */}
      {isFormBlocked && existingTokenInfo && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-medium text-red-800 mb-1">
                Невозможно создать новый ORC-10 токен
              </h3>
              <p className="text-sm text-red-700">
                Вы уже создавали ORC-10 токен "{existingTokenInfo.name}" (ID: {existingTokenInfo.id}). 
                В блокчейне Orgon можно создать только один ORC-10 токен на аккаунт.
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="space-y-2">
        <FormFieldLabel htmlFor="name">
          {TEXT.FORM_FIELDS.TOKEN_NAME} *
        </FormFieldLabel>
        <FormInput
          key={`name-${contractType}`}
          id="name"
          value={params.name}
          onChange={(e) => handleInputChange('name', e.target.value)}
          placeholder="MyToken"
          hasError={!!errors.name}
          readOnly={isFormBlocked}
        />
        {errors.name && <p className="mt-1 text-sm text-red-600">
          {errors.name}
        </p>}
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="symbol">
          {TEXT.FORM_FIELDS.TOKEN_SYMBOL} *
        </FormFieldLabel>
        <FormInput
          key={`symbol-${contractType}`}
          id="symbol"
          value={params.symbol}
          onChange={(e) => handleInputChange('symbol', e.target.value.toUpperCase())}
          placeholder="MTK"
          maxLength={10}
          hasError={!!errors.symbol}
          readOnly={isFormBlocked}
        />
        {errors.symbol && <p className="mt-2 text-sm text-red-300">
          {errors.symbol}
        </p>}
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="url">
          {TEXT.FORM_FIELDS.TOKEN_URL} *
        </FormFieldLabel>
        <FormInput
          key={`url-${contractType}`}
          type="url"
          id="url"
          value={params.url}
          onChange={(e) => handleInputChange('url', e.target.value)}
          placeholder="https://forge.orgon.space/MyToken"
          hasError={!!errors.url}
          readOnly={isFormBlocked}
        />
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
          <div className="flex items-start space-x-2">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 text-blue-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm text-blue-700">
                <span className="font-medium">Важная информация:</span> {TEXT.INFO.URL_AUTO_FORMAT}
              </p>
            </div>
          </div>
        </div>
        {errors.url && <p className="mt-2 text-sm text-red-300">
          {errors.url}
        </p>}
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="decimals">
          {TEXT.FORM_FIELDS.DECIMALS} * (Decimals)
        </FormFieldLabel>
        <FormInput
          key={`decimals-${contractType}`}
          type="number"
          id="decimals"
          min={contractType === 'orc10' ? 1 : 0}
          max={contractType === 'orc10' ? 6 : 18}
          value={params.decimals}
          onChange={(e) => {
            const value = parseInt(e.target.value) || (contractType === 'orc10' ? 1 : 0);
            const minValue = contractType === 'orc10' ? 1 : 0;
            if (value >= minValue) {
              handleInputChange('decimals', value);
            }
          }}
          hasError={!!errors.decimals}
          readOnly={isFormBlocked}
        />
        {contractType === 'orc10' && (
          <p className="mt-1 text-sm text-gray-600">
            {TEXT.PLACEHOLDERS.DECIMALS_ORC10}
          </p>
        )}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
          <div className="flex items-start space-x-2">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 text-blue-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm text-blue-700">
                <span className="font-medium">{TEXT.INFO.DECIMAL_HELP}</span><br/>
                {TEXT.INFO.DECIMAL_EXAMPLE}
              </p>
              <p className="text-xs text-blue-600 mt-1">
                {contractType === 'orc10' ? TEXT.INFO.DECIMAL_HELP_ORC10 : TEXT.INFO.DECIMAL_HELP_ORC20}
              </p>
            </div>
          </div>
        </div>
        {errors.decimals && <p className="mt-2 text-sm text-red-300">
          {errors.decimals}
        </p>}
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="initialSupply">
          {contractType === 'orc10' ? `${TEXT.FORM_FIELDS.INITIAL_SUPPLY} *` : `Стартовое кол-во токенов ${contractType === 'orc20_mintable' as ContractType ? TEXT.INFO.SUPPLY_OPTIONAL_MINTABLE : '*'}`} (Total Supply)
        </FormFieldLabel>
        <div className="relative">
          <FormInput
            key={`initialSupply-${contractType}`}
            id="initialSupply"
            value={displaySupply}
            onChange={handleSupplyChange}
            placeholder={contractType === 'orc20_mintable' as ContractType ? TEXT.PLACEHOLDERS.SUPPLY_MINTABLE : contractType === 'orc10' ? TEXT.PLACEHOLDERS.SUPPLY_ORC10 : TEXT.PLACEHOLDERS.SUPPLY_DEFAULT}
            hasError={!!errors.initialSupply}
            className="pr-20"
            readOnly={isFormBlocked}
          />
          <div className="absolute inset-y-0 right-0 pr-5 flex items-center pointer-events-none">
            <span className="text-[#666] text-sm">{TEXT.INFO.TOKENS_UNIT}</span>
          </div>
        </div>
        {errors.initialSupply && <p className="mt-2 text-sm text-red-300">
          {errors.initialSupply}
        </p>}
      </div>

      <div className="pt-6">
        <button
          type="submit"
          disabled={isFormBlocked}
          className="w-full py-3 px-4 font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            backgroundColor: '#f83c3c',
            color: '#ffffff',
            borderRadius: '10px',
            fontSize: '16px'
          }}
        >
          {isFormBlocked ? TEXT.BUTTONS.BLOCKED_FORM : TEXT.BUTTONS.DEPLOY_CONTRACT}
        </button>
      </div>

      {/* Модальное окно для ввода пароля */}
      {showPasswordModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl border border-white/20 p-6 w-full max-w-sm shadow-2xl relative animate-in fade-in-0 zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl  font-semibold text-white">
                {TEXT.MODAL.DEPLOY_TITLE}
              </h2>
              <button
                onClick={() => {
                  setShowPasswordModal(false);
                  setModalPassword('');
                  setModalError('');
                  setIsModalLoading(false);
                  if (passwordResolve) {
                    passwordResolve('');
                  }
                }}
                className="text-white/70 hover:text-white text-2xl leading-none p-1 hover:bg-white/10 rounded-full transition-all duration-200"
              >
                ×
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-white/90 mb-3 ">
                  {TEXT.MODAL.DEPLOY_PASSWORD}
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={modalPassword}
                    onChange={(e) => {
                      setModalPassword(e.target.value);
                      if (modalError) setModalError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !isModalLoading) {
                        e.preventDefault();
                        if (modalPassword && passwordResolve) {
                          passwordResolve(modalPassword);
                          setModalPassword('');
                        } else if (!modalPassword) {
                          setModalError('Пароль обязателен');
                        }
                      }
                    }}
                    className="w-full px-4 py-3 bg-white/10 border-2 border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-[#f83c3c] transition-all duration-200 backdrop-blur-sm"
                    placeholder={TEXT.MODAL.DEPLOY_PASSWORD_PLACEHOLDER}
                    autoFocus
                  />
                </div>
              </div>

              {modalError && (
                <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-4 animate-in slide-in-from-top-2 duration-300 backdrop-blur-sm">
                  <div className="flex items-center space-x-2">
                    <p className="text-red-100 text-sm font-medium">
                      {modalError}
                    </p>
                  </div>
                </div>
              )}

              <div className="bg-blue-500/20 border border-blue-500/30 rounded-xl p-4 backdrop-blur-sm">
                <div className="flex items-start space-x-2">
                  <p className="text-blue-100 text-sm font-medium">
                    Для деплоя контракта введите пароль от вашего кошелька.
                  </p>
                </div>
              </div>

              <div className="flex space-x-3 pt-5">
                <button
                  onClick={() => {
                    setShowPasswordModal(false);
                    setModalPassword('');
                    setModalError('');
                    setIsModalLoading(false);
                    // Не вызываем passwordResolve, так как Promise будет отклонен через setTimeout
                  }}
                  className="flex-1 px-5 py-3 bg-white/10 text-white/90 rounded-xl hover:bg-white/20 transition-all duration-200  font-medium backdrop-blur-sm border border-white/10 hover:border-white/20"
                >
                  {TEXT.BUTTONS.CANCEL}
                </button>
                <button
                  onClick={() => {
                    if (!modalPassword) {
                      setModalError('Пароль обязателен');
                      return;
                    }
                    if (passwordResolve) {
                      passwordResolve(modalPassword);
                      setModalPassword('');
                    }
                  }}
                  disabled={isModalLoading}
                  className="flex-1 px-5 py-3 bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white rounded-xl hover:from-[#e03535] hover:to-[#c92d2d] transition-all duration-200  font-semibold disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl backdrop-blur-sm"
                >
                  {isModalLoading ? TEXT.BUTTONS.CHECKING : TEXT.BUTTONS.CONFIRM}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </form>
  );
}
