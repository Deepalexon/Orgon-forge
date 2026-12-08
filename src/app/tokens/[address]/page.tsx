'use client';

import React, { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import TokenDetails from '@/components/TokenDetails';
import ContractFunctions from '@/components/ContractFunctions';
import {TEXT} from "@/constants/text";
import toast from 'react-hot-toast';
import { useCurrentWalletBalance } from '@/hooks/useCurrentWalletBalance';
import { downloadFile } from '@/utils/downloadFile';

type TabType = 'details' | 'functions' | 'sourceCode' | 'bytecode' | 'abi';

export default function TokenDetailPage({ params }: { params: Promise<{ address: string }> }) {
  const resolvedParams = use(params);
  const [token, setToken] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('details');
  const [tokenDbData, setTokenDbData] = useState<any>(null);
  const router = useRouter();

  // Используем хук для загрузки баланса текущего кошелька
  const { balanceData, refetch: refetchBalance } = useCurrentWalletBalance();

  // Функция для обновления баланса
  const handleBalanceUpdate = async () => {
    await refetchBalance();
    // Уведомляем другие компоненты об обновлении баланса
    window.dispatchEvent(new CustomEvent('balanceUpdated'));
  };

  useEffect(() => {
    const loadTokenData = async () => {
      try {
        // Здесь можно загрузить данные токена по address из URL
        // Пока используем mock данные или данные из localStorage
        const tokenDataStr = localStorage.getItem('selected_token');
        if (tokenDataStr) {
          const tokenData = JSON.parse(tokenDataStr);
          setToken(tokenData);

          // Загружаем данные из базы данных для всех токенов
          try {
            const dbResponse = await fetch('/api/tokens/details', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                symbol: tokenData.symbol,
                tokenType: tokenData.type,
                contractAddress: tokenData.address || tokenData.name
              }),
            });

            if (dbResponse.ok) {
              const dbData = await dbResponse.json();
              if (dbData.token) {
                // Обновляем основные данные токена из БД
                const updatedToken = {
                  ...tokenData,
                  ...dbData.token,
                  // Сохраняем оригинальные данные, которые могут быть нужны
                  originalData: tokenData
                };
                setToken(updatedToken);
                setTokenDbData(dbData.token);

                // Обновляем localStorage с правильными данными
                localStorage.setItem('selected_token', JSON.stringify(updatedToken));
              }
            }
          } catch (error) {
            console.error('Ошибка при загрузке данных токена из БД:', error);
          }
        }

        // Баланс теперь загружается автоматически через хук useCurrentWalletBalance
      } catch (error) {
        console.error('Ошибка при загрузке данных токена:', error);
      } finally {
        setLoading(false);
      }
    };

    const updateTokenData = () => {
      loadTokenData();
    };

    // Загружаем данные при монтировании
    loadTokenData();

    // Слушаем изменения кошелька
    window.addEventListener('walletChanged', updateTokenData);

    return () => {
      window.removeEventListener('walletChanged', updateTokenData);
    };
  }, [resolvedParams.address]);

  const handleBack = () => {
    router.push('/tokens/manage');
  };

  // Функция для копирования текста
  const handleCopy = (text: string, label: string) => {
    if (!text) {
      toast.error(`${label} недоступен для копирования`);
      return;
    }
    navigator.clipboard.writeText(text);
    toast.success(`${label} скопирован в буфер обмена`);
  };

  // Функция для скачивания текста в файл
  const handleDownload = (text: string, filename: string, label: string) => {
    downloadFile({
      content: text,
      filename,
      mimeType: 'text/plain',
      successMessage: `${label} успешно скачан`,
      errorMessage: `${label} недоступен для скачивания`
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Токен не найден</h2>
          <button
            onClick={handleBack}
            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition-colors"
          >
            ← Назад к списку
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{
      background: 'linear-gradient(0turn, rgba(241,241,240,1) 0%, rgba(255,255,255,1) 100%), linear-gradient(0turn, rgba(255,255,255,1) 0%, rgba(241,241,240,1) 100%)'
    }}>
      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
          {/* Заголовок секции */}
          <div className="px-8 py-6" style={{ backgroundColor: '#876BB7' }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold mb-2" style={{ color: '#ffffff', fontSize: '28px' }}>
                  {token.name}
                </h2>
                <p className="font-light" style={{ color: '#ffffff', fontSize: '16px' }}>
                  Подробная информация о токене
                </p>
              </div>
              <div className="flex items-center space-x-4">
                <button
                  onClick={handleBack}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                  style={{ color: '#ffffff' }}
                >
                  ← Назад к списку
                </button>
                <button
                  onClick={() => router.push('/')}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                  style={{ color: '#ffffff' }}
                >
                  ← На главную
                </button>
              </div>
            </div>
          </div>

          {/* Контент */}
          <div className="p-8">
            {/* Табы */}
            <div className="mb-6">
              <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8">
                  <button
                    onClick={() => setActiveTab('details')}
                    className={`py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'details'
                        ? 'border-purple-500 text-purple-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    Детали токена
                  </button>
                  {token?.type?.startsWith('orc20') && (
                    <>
                      <button
                        onClick={() => setActiveTab('functions')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${
                          activeTab === 'functions'
                            ? 'border-purple-500 text-purple-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        Функции токена
                      </button>
                      <button
                        onClick={() => setActiveTab('sourceCode')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${
                          activeTab === 'sourceCode'
                            ? 'border-purple-500 text-purple-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        Исходный код
                      </button>
                      <button
                        onClick={() => setActiveTab('bytecode')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${
                          activeTab === 'bytecode'
                            ? 'border-purple-500 text-purple-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        Bytecode
                      </button>
                      <button
                        onClick={() => setActiveTab('abi')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${
                          activeTab === 'abi'
                            ? 'border-purple-500 text-purple-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        ABI
                      </button>
                    </>
                  )}
                </nav>
              </div>
            </div>

            {/* Контент табов */}
            {activeTab === 'details' && (
              <TokenDetails 
                token={token} 
                onBack={handleBack}
                balanceData={balanceData}
                onBalanceUpdate={handleBalanceUpdate}
              />
            )}
            
            {activeTab === 'functions' && token?.type?.startsWith('orc20') && (
              <ContractFunctions
                contractAddress={token.address}
                contractName={token.name}
                contractSymbol={token.symbol}
              />
            )}

            {/* Исходный код */}
            {activeTab === 'sourceCode' && token?.type?.startsWith('orc20') && (
              <div>
                <div className="flex justify-end mb-4 space-x-3">
                  <button
                    onClick={() => handleCopy(tokenDbData?.sourceCode || '', 'Исходный код')}
                    className="px-4 py-2 font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#f83c3c' }}
                  >
                    Копировать
                  </button>
                  <button
                    onClick={() => handleDownload(tokenDbData?.sourceCode || '', `${token.name}_source.sol`, 'Исходный код')}
                    className="px-4 py-2 font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#f83c3c' }}
                  >
                    Скачать
                  </button>
                </div>
                <div 
                  className="rounded-lg p-6 overflow-auto"
                  style={{ 
                    backgroundColor: '#f4edff',
                    maxHeight: '600px',
                    fontFamily: 'monospace',
                    fontSize: '14px',
                    lineHeight: '1.6'
                  }}
                >
                  {tokenDbData?.sourceCode ? (
                    <pre className="whitespace-pre-wrap text-gray-800">{tokenDbData.sourceCode}</pre>
                  ) : (
                    <p className="text-gray-500">Исходный код недоступен</p>
                  )}
                </div>
              </div>
            )}

            {/* Bytecode */}
            {activeTab === 'bytecode' && token?.type?.startsWith('orc20') && (
              <div>
                <div className="flex justify-end mb-4 space-x-3">
                  <button
                    onClick={() => handleCopy(tokenDbData?.bytecode || '', 'Bytecode')}
                    className="px-4 py-2 font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#f83c3c' }}
                  >
                    Копировать
                  </button>
                  <button
                    onClick={() => handleDownload(tokenDbData?.bytecode || '', `${token.name}_bytecode.txt`, 'Bytecode')}
                    className="px-4 py-2 font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#f83c3c' }}
                  >
                    Скачать
                  </button>
                </div>
                <div 
                  className="rounded-lg p-6 overflow-auto"
                  style={{ 
                    backgroundColor: '#f4edff',
                    maxHeight: '600px',
                    fontFamily: 'monospace',
                    fontSize: '14px',
                    lineHeight: '1.6',
                    wordBreak: 'break-all'
                  }}
                >
                  {tokenDbData?.bytecode ? (
                    <pre className="whitespace-pre-wrap text-gray-800">{tokenDbData.bytecode}</pre>
                  ) : (
                    <p className="text-gray-500">Bytecode недоступен</p>
                  )}
                </div>
              </div>
            )}

            {/* ABI */}
            {activeTab === 'abi' && token?.type?.startsWith('orc20') && (
              <div>
                <div className="flex justify-end mb-4 space-x-3">
                  <button
                    onClick={() => {
                      const abiText = tokenDbData?.abi 
                        ? (typeof tokenDbData.abi === 'string' ? tokenDbData.abi : JSON.stringify(tokenDbData.abi, null, 2))
                        : '';
                      handleCopy(abiText, 'ABI');
                    }}
                    className="px-4 py-2 font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#f83c3c' }}
                  >
                    Копировать
                  </button>
                  <button
                    onClick={() => {
                      const abiText = tokenDbData?.abi 
                        ? (typeof tokenDbData.abi === 'string' ? tokenDbData.abi : JSON.stringify(tokenDbData.abi, null, 2))
                        : '';
                      handleDownload(abiText, `${token.name}_abi.json`, 'ABI');
                    }}
                    className="px-4 py-2 font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#f83c3c' }}
                  >
                    Скачать
                  </button>
                </div>
                <div 
                  className="rounded-lg p-6 overflow-auto"
                  style={{ 
                    backgroundColor: '#f4edff',
                    maxHeight: '600px',
                    fontFamily: 'monospace',
                    fontSize: '14px',
                    lineHeight: '1.6'
                  }}
                >
                  {tokenDbData?.abi ? (
                    <pre className="whitespace-pre-wrap text-gray-800">
                      {typeof tokenDbData.abi === 'string' 
                        ? (() => {
                            try {
                              return JSON.stringify(JSON.parse(tokenDbData.abi), null, 2);
                            } catch {
                              return tokenDbData.abi;
                            }
                          })()
                        : JSON.stringify(tokenDbData.abi, null, 2)
                      }
                    </pre>
                  ) : (
                    <p className="text-gray-500">ABI недоступен</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}