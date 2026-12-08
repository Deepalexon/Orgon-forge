'use client';

import {useState, useContext} from 'react';
import {ContractWizard} from './ContractWizard';
import CodeEditor from './CodeEditor';
import {ContractType, Orc20Features} from '@/types/contract';
import {TEXT} from '@/constants/text';
import {useWallet} from '@/contexts/WalletContext';
import {useWalletBalance} from '@/hooks/useWalletBalance';

export interface ContractParams {
    name: string;
    symbol: string;
    decimals: number;
    initialSupply: string;
    url: string;
}

const contractTypes: { id: ContractType; name: string; description: string; isInDevelopment?: boolean }[] = [
    {
        id: 'orc10' as ContractType,
        name: 'ORC-10',
        description: 'Базовый токен стандарта ORC-10'
    },
    {
        id: 'orc20' as ContractType,
        name: 'ORC-20',
        description: 'Настраиваемый токен стандарта ORC-20 с опциональными функциями. Выберите нужные функции для вашего токена.',
        isInDevelopment: true
    }
];

export default function WizardInterface() {
    const {userAddress} = useWallet();
    const {balanceData} = useWalletBalance(userAddress);
    const [activeTab, setActiveTab] = useState<ContractType>('orc10' as ContractType);
    const [generatedCode, setGeneratedCode] = useState<string>('');
    const [currentWizardStep, setCurrentWizardStep] = useState<string>('form');
    const [orc20Features, setOrc20Features] = useState<Orc20Features>({
        mintable: false,
        withList: false,
        listType: null
    });

    const handleCodeGenerated = (code: string) => {
        setGeneratedCode(code);
    };

    const handleTabChange = (tabId: ContractType) => {
        setActiveTab(tabId);
        setGeneratedCode(''); // Очищаем код при переключении вкладки
        // Сбрасываем функции ORC-20 при переключении между токенами
        setOrc20Features({
            mintable: false,
            withList: false,
            listType: null
        });
    };

    const handleClearFields = () => {
        setGeneratedCode(''); // Очищаем код при очистке полей
    };

    const handleWizardReset = () => {
        setGeneratedCode('');
        setCurrentWizardStep('form');
    };

    // Функция для форматирования названия типа контракта
    const formatContractType = (contractType: string): string => {
        // Заменяем _ на пробелы
        const withSpaces = contractType.replace(/_/g, ' ');

        // Проверяем, были ли замены
        const hadUnderscores = contractType.includes('_');

        // Делаем первую букву заглавной и первые буквы после пробелов
        const capitalized = withSpaces
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');

        // Добавляем "with" перед функциями и "Functions" если были замены по _
        if (hadUnderscores) {
            const parts = capitalized.split(' ');
            const baseType = parts[0]; // orc20
            const functions = parts.slice(1); // mintable, blacklist, etc.
            return `${baseType} With ${functions.join(' ')} Functions`;
        }

        return capitalized;
    };

    const handleFeatureChange = (feature: keyof Orc20Features, value: boolean | string) => {
        setOrc20Features(prev => {
            const newFeatures = {...prev};

            if (feature === 'mintable') {
                newFeatures.mintable = value as boolean;
            } else if (feature === 'withList') {
                newFeatures.withList = value as boolean;
                if (!value) {
                    newFeatures.listType = null;
                } else if (!newFeatures.listType) {
                    newFeatures.listType = 'blacklist'; // По умолчанию blacklist
                }
            } else if (feature === 'listType') {
                newFeatures.listType = value as 'blacklist' | 'whitelist' | null;
            }

            return newFeatures;
        });
        setGeneratedCode(''); // Очищаем код при изменении функций
    };

    // Функция для определения типа контракта на основе выбранных функций
    const getContractType = (): ContractType => {
        if (activeTab === 'orc10') {
            return 'orc10';
        }

        if (activeTab === 'orc20') {
            if (!orc20Features) {
                return 'orc20'; // Базовый ORC-20 без функций
            }

            // Определяем тип на основе выбранных функций
            if (orc20Features.mintable && orc20Features.withList) {
                if (orc20Features.listType === 'blacklist') {
                    return 'orc20_mintable_blacklist' as ContractType;
                } else if (orc20Features.listType === 'whitelist') {
                    return 'orc20_mintable_whitelist' as ContractType;
                }
            } else if (orc20Features.mintable) {
                return 'orc20_mintable' as ContractType;
            } else if (orc20Features.withList) {
                if (orc20Features.listType === 'blacklist') {
                    return 'orc20_blacklist' as ContractType;
                } else if (orc20Features.listType === 'whitelist') {
                    return 'orc20_whitelist' as ContractType;
                }
            }

            return 'orc20'; // Базовый ORC-20 без функций
        }

        return activeTab;
    };

    return (
        <div className="bg-white rounded-lg border border-gray-200">
            {/* Вкладки */}
            <div className="border-b border-gray-200">
                <nav className="flex space-x-8 px-6" aria-label="Tabs">
                    {contractTypes.map((contract) => (
                        <button
                            key={contract.id}
                            onClick={() => handleTabChange(contract.id)}
                            className={`py-4 px-1 font-medium text-sm border-b-2 transition-colors ${activeTab === contract.id
                                ? 'border-red-500 text-red-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            <div className="flex items-center space-x-2">
                                <span>{contract.name}</span>
                                {contract.isInDevelopment && (
                                    <span
                                        className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200">
                    В разработке
                  </span>
                                )}
                            </div>
                        </button>
                    ))}
                </nav>
            </div>

            {/* Контент */}
            <div className="p-6">

                <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-900 mb-2 flex items-center">
                        <div className="w-1 h-4 bg-red-500 rounded-full mr-3"></div>
                        <div className="flex items-center space-x-2">
                            <span>{contractTypes.find(c => c.id === activeTab)?.name}</span>
                            {contractTypes.find(c => c.id === activeTab)?.isInDevelopment && (
                                <span
                                    className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200">
                  В разработке
                </span>
                            )}
                        </div>
                    </h2>
                    <p className="text-gray-600 leading-relaxed text-base">
                        {contractTypes.find(c => c.id === activeTab)?.description}
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-full overflow-hidden">
                    {/* Левая колонка - форма */}
                    <div className="space-y-6 min-w-0">


                        <ContractWizard
                            contractType={getContractType()}
                            orc20Features={activeTab === 'orc20' ? orc20Features : undefined}
                            onStepChange={setCurrentWizardStep}
                            balanceData={balanceData}
                            onFeatureChange={activeTab === 'orc20' ? handleFeatureChange : undefined}
                            onReset={handleWizardReset}
                        />
                    </div>

                    {/* Правая колонка - навигация по этапам */}
                    <div className="space-y-6 min-w-0">
                        <div className="h-full min-h-96">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                                <div className="w-1 h-6 bg-purple-500 rounded-full mr-3"></div>
                                Прогресс
                            </h3>
                            <div className="bg-white rounded-lg">
                                <div className="space-y-4">
                                    {/* {TEXT.STEPS.STEP_1} */}
                                    <div
                                        className={`flex items-center space-x-3 p-3 rounded-lg ${currentWizardStep === 'form'
                                            ? 'bg-purple-50 border border-purple-200'
                                            : currentWizardStep === 'compilation' || currentWizardStep === 'deployment' || currentWizardStep === 'success'
                                                ? 'bg-green-50 border border-green-200'
                                                : 'bg-gray-50 border border-gray-200'
                                        }`}>
                                        <div
                                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${currentWizardStep === 'form'
                                                ? 'bg-purple-600 text-white'
                                                : currentWizardStep === 'compilation' || currentWizardStep === 'deployment' || currentWizardStep === 'success'
                                                    ? 'bg-green-600 text-white'
                                                    : 'bg-gray-300 text-gray-600'
                                            }`}>
                                            1
                                        </div>
                                        <div className="flex-1">
                                            <div className={`font-medium ${currentWizardStep === 'form'
                                                ? 'text-purple-800'
                                                : currentWizardStep === 'compilation' || currentWizardStep === 'deployment' || currentWizardStep === 'success'
                                                    ? 'text-green-800'
                                                    : 'text-gray-600'
                                            }`}>
                                                Параметры
                                            </div>
                                            <div className="text-xs text-gray-500">
                                                Заполнение формы
                                            </div>
                                        </div>
                                        {(currentWizardStep === 'compilation' || currentWizardStep === 'deployment' || currentWizardStep === 'success') && (
                                            <div className="text-green-600">
                                                ✓
                                            </div>
                                        )}
                                    </div>

                                    {/* {TEXT.STEPS.STEP_2} */}
                                    {activeTab === 'orc20' && (
                                        <div
                                            className={`flex items-center space-x-3 p-3 rounded-lg ${currentWizardStep === 'compilation'
                                                ? 'bg-purple-50 border border-purple-200'
                                                : currentWizardStep === 'deployment' || currentWizardStep === 'success'
                                                    ? 'bg-green-50 border border-green-200'
                                                    : 'bg-gray-50 border border-gray-200'
                                            }`}>
                                            <div
                                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${currentWizardStep === 'compilation'
                                                    ? 'bg-purple-600 text-white'
                                                    : currentWizardStep === 'deployment' || currentWizardStep === 'success'
                                                        ? 'bg-green-600 text-white'
                                                        : 'bg-gray-300 text-gray-600'
                                                }`}>
                                                2
                                            </div>
                                            <div className="flex-1">
                                                <div className={`font-medium ${currentWizardStep === 'compilation'
                                                    ? 'text-purple-800'
                                                    : currentWizardStep === 'deployment' || currentWizardStep === 'success'
                                                        ? 'text-green-800'
                                                        : 'text-gray-600'
                                                }`}>
                                                    {TEXT.BUTTONS.COMPILE}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    Генерация bytecode
                                                </div>
                                            </div>
                                            {(currentWizardStep === 'deployment' || currentWizardStep === 'success') && (
                                                <div className="text-green-600">
                                                    ✓
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* {TEXT.STEPS.STEP_3} */}
                                    <div
                                        className={`flex items-center space-x-3 p-3 rounded-lg ${currentWizardStep === 'deployment'
                                            ? 'bg-purple-50 border border-purple-200'
                                            : currentWizardStep === 'success'
                                                ? 'bg-green-50 border border-green-200'
                                                : 'bg-gray-50 border border-gray-200'
                                        }`}>
                                        <div
                                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${currentWizardStep === 'deployment'
                                                ? 'bg-purple-600 text-white'
                                                : currentWizardStep === 'success'
                                                    ? 'bg-green-600 text-white'
                                                    : 'bg-gray-300 text-gray-600'
                                            }`}>
                                            {activeTab === 'orc10' ? '2' : '3'}
                                        </div>
                                        <div className="flex-1">
                                            <div className={`font-medium ${currentWizardStep === 'deployment'
                                                ? 'text-purple-800'
                                                : currentWizardStep === 'success'
                                                    ? 'text-green-800'
                                                    : 'text-gray-600'
                                            }`}>
                                                {TEXT.BUTTONS.DEPLOY}
                                            </div>
                                            <div className="text-xs text-gray-500">
                                                Развертывание в сети
                                            </div>
                                        </div>
                                        {currentWizardStep === 'success' && (
                                            <div className="text-green-600">
                                                ✓
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Дополнительная информация */}
                                <div className="mt-6 pt-4 border-t border-gray-200">
                                    <div className="text-sm text-gray-600">
                                        <div className="mb-4">
                                            <span className="font-medium text-gray-700">Тип токена:</span>
                                            <div className="flex items-center mt-2">
                                                <div className={`w-full px-3 py-2 rounded-lg ${
                                                    activeTab === 'orc10'
                                                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                        : 'bg-purple-50 text-purple-700 border border-purple-200'
                                                }`}>
                                                    <div className="flex items-center space-x-2">
                            <span className="font-semibold text-base">
                              {activeTab === 'orc10' ? 'ORC-10' : 'ORC-20'}
                            </span>
                                                        {activeTab === 'orc20' && (
                                                            <div className="flex flex-wrap gap-1">
                                                                {orc20Features.mintable && (
                                                                    <span
                                                                        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 border border-green-200">
                                    Mintable
                                  </span>
                                                                )}
                                                                {orc20Features.withList && (
                                                                    <span
                                                                        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800 border border-orange-200">
                                    {orc20Features.listType === 'blacklist' ? 'Blacklist' : 'Whitelist'}
                                  </span>
                                                                )}
                                                                {!orc20Features.mintable && !orc20Features.withList && (
                                                                    <span
                                                                        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800 border border-gray-200">
                                    Standard
                                  </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
             

                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
