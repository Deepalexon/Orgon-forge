'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  createEncryptedPrivateKey,
  decryptPrivateKeyData,
  EncryptedPrivateKeyData,
  WalletInfo,
  getCurrentWallet,
  getWalletsFromStorage,
  deriveAddressFromPrivateKey
} from '@/utils/crypto';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import WalletSelector from './WalletSelector';
import AddWalletModal from './AddWalletModal';
import {TEXT} from "@/constants/text";

// Интерфейс для данных кошелька
export interface WalletData {
  encryptedPrivateKey: string
  salt: string
  iv: string
  passwordHash: string
  userAddress: string
}


export default function WalletConnectButton() {
  const [isConnected, setIsConnected] = useState(false);
  const [userAddress, setUserAddress] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [currentWallet, setCurrentWallet] = useState<WalletInfo | null>(null);
  const [balances, setBalances] = useState({
    orgon: 0,
    bandwidth: 0,
    energy: 0
  });

  // Хук для получения баланса кошелька
  const { balanceData, loading: balanceLoading, error: balanceError, refetch: refetchBalance } = useWalletBalance(userAddress || null);
  
  // Состояние для модальных окон
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [showAddWalletModal, setShowAddWalletModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Получение балансов пользователя
  const fetchBalances = useCallback(async (address: string) => {
    try {
      // Здесь будет API вызов для получения балансов
      // Пока устанавливаем заглушки
      setBalances({
        orgon: 1000.50,
        bandwidth: 5000,
        energy: 2500
      });
    } catch (error) {
      console.error('Ошибка при получении балансов:', error);
    }
  }, []);

  // Проверка подключенного кошелька при загрузке
  useEffect(() => {
    const checkWalletConnection = async () => {
      try {
        const storage = getWalletsFromStorage();
        
        if (storage.wallets.length > 0) {
          if (storage.currentWalletId) {
            const wallet = storage.wallets.find(w => w.id === storage.currentWalletId);
            if (wallet) {
              setCurrentWallet(wallet);
              setUserAddress(wallet.address);
              setIsConnected(true);
              await fetchBalances(wallet.address);
            }
          } else {
            // Если есть кошельки, но не выбран текущий, показываем селектор
            setShowWalletSelector(true);
          }
        }
      } catch (error) {
        console.error('Ошибка при проверке подключения кошелька:', error);
      } finally {
        setIsInitialLoading(false);
      }
    };

    checkWalletConnection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Слушаем события обновления баланса
  useEffect(() => {
    const handleBalanceUpdate = async () => {
      if (userAddress) {
        await fetchBalances(userAddress);
      }
    };

    window.addEventListener('balanceUpdated', handleBalanceUpdate);

    return () => {
      window.removeEventListener('balanceUpdated', handleBalanceUpdate);
    };
  }, [userAddress, fetchBalances]);


  // Показ уведомления
  const showNotification = (type: 'success' | 'error' | 'info', message: string) => {
    switch (type) {
      case 'success':
        toast.success(message);
        break;
      case 'error':
        toast.error(message);
        break;
      case 'info':
        toast(message, { icon: 'ℹ️' });
        break;
    }
  };

  // Функции для дроп-дауна
  const router = useRouter();
  
  const handleManageTokens = () => {
    setShowDropdown(false);
    // Переходим на страницу управления токенами
    router.push('/tokens/manage');
  };

  const handleSwitchWallet = () => {
    setShowDropdown(false);
    // Показываем селектор кошельков
    setShowWalletSelector(true);
  };

  const handleLogout = () => {
    setShowDropdown(false);
    handleDisconnect();
  };

  // Отключение кошелька
  const handleDisconnect = () => {
    try {
      setIsConnected(false);
      setUserAddress('');
      setCurrentWallet(null);
      setBalances({ orgon: 0, bandwidth: 0, energy: 0 });
      setShowDropdown(false);
      showNotification('success', 'Кошелек отключен');
      
      // Уведомляем другие компоненты об изменении кошелька
      window.dispatchEvent(new CustomEvent('walletChanged'));
    } catch (error) {
      console.error('Ошибка при отключении кошелька:', error);
      showNotification('error', 'Ошибка при отключении кошелька');
    }
  };

  // Обработчики для модальных окон
  const handleWalletSelected = async (wallet: WalletInfo) => {
    setCurrentWallet(wallet);
    setUserAddress(wallet.address);
    setIsConnected(true);
    await fetchBalances(wallet.address);
    showNotification('success', `Подключен кошелек: ${wallet.name}`);
    
    // Уведомляем другие компоненты об изменении кошелька
    window.dispatchEvent(new CustomEvent('walletChanged'));
  };

  const handleWalletRemoved = () => {
    setIsConnected(false);
    setUserAddress('');
    setCurrentWallet(null);
    setBalances({ orgon: 0, bandwidth: 0, energy: 0 });
    showNotification('info', 'Все кошельки удалены');
    
    // Уведомляем другие компоненты об изменении кошелька
    window.dispatchEvent(new CustomEvent('walletChanged'));
  };

  const handleWalletAdded = async (wallet: WalletInfo) => {
    setCurrentWallet(wallet);
    setUserAddress(wallet.address);
    setIsConnected(true);
    await fetchBalances(wallet.address);
    showNotification('success', `Добавлен новый кошелек: ${wallet.name}`);
    
    // Уведомляем другие компоненты об изменении кошелька
    window.dispatchEvent(new CustomEvent('walletChanged'));
  };

  const handleAddWallet = () => {
    setShowDropdown(false);
    setShowAddWalletModal(true);
  };


  // Закрытие дроп-дауна при клике вне его
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showDropdown && !isHovering && !(event.target as Element).closest('.dropdown-container')) {
        setShowDropdown(false);
        setIsHovering(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDropdown, isHovering]);

  // Обработчики для hover эффектов
  const handleMouseEnter = () => {
    setIsHovering(true);
    setShowDropdown(true);
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    // Закрываем меню только если курсор не над меню
    setTimeout(() => {
      if (!isHovering) {
        setShowDropdown(false);
      }
    }, 150);
  };

  const handleMenuMouseEnter = () => {
    setIsHovering(true);
  };

  const handleMenuMouseLeave = () => {
    setIsHovering(false);
    // Закрываем меню с задержкой
    setTimeout(() => {
      if (!isHovering) {
        setShowDropdown(false);
      }
    }, 150);
  };

  return (
    <>
      {/* Кнопка подключения/статус кошелька */}
      <div className="flex items-center space-x-3">
        {isInitialLoading ? (
          <div className="bg-white/10 backdrop-blur-sm px-6 py-2 rounded-full border border-white/20">
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span className="text-sm text-white">Загрузка...</span>
            </div>
          </div>
        ) : isConnected ? (
          <div className="flex items-center space-x-3">

            {/* Дроп-даун меню с адресом кошелька */}
            <div
              className="relative dropdown-container"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="bg-green-500/20 backdrop-blur-sm px-4 py-2 rounded-full border border-green-500/40 hover:bg-green-500/30 hover:border-green-400 transition-all duration-200"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shadow-sm"></div>
                  <span className="text-sm font-bold text-white font-mono">
                    {currentWallet ? currentWallet.name : userAddress}
                  </span>
                  <svg
                    className={`w-4 h-4 text-white transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {/* Дроп-даун меню */}
              {showDropdown && (
                <div
                  className="absolute right-0 mt-2 w-80 bg-white/95 backdrop-blur-sm border border-gray-200 rounded-xl shadow-2xl z-[9999]"
                  onMouseEnter={handleMenuMouseEnter}
                  onMouseLeave={handleMenuMouseLeave}
                >
                  {/* Заголовок с адресом */}
                  <div className="px-4 py-3 border-b border-gray-200">
                    <div className="flex items-center space-x-2 mb-2">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                      <span className="text-sm font-medium text-gray-700">Подключенный кошелек</span>
                    </div>
                    <p className="text-xs text-gray-500 font-mono">{userAddress}</p>
                    {currentWallet && (
                      <p className="text-xs text-gray-400">{currentWallet.name}</p>
                    )}
                  </div>

                  {/* Баланс ORGON */}
                  <div className="px-4 py-3 border-b border-gray-200">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-700">Баланс:</span>
                      <div className="flex items-center space-x-1">
                        {balanceLoading ? (
                          <span className="text-sm text-gray-500">Загрузка...</span>
                        ) : balanceError ? (
                          <span className="text-sm text-red-500">Ошибка</span>
                        ) : (
                          <>
                            <span className="text-lg font-bold text-gray-900">
                              {balanceData?.orgonBalanceFormatted || '0.000000'}
                            </span>
                            <img src="/icons/orgon_red.png" alt="ORGON" className="w-6 h-6" />
                            <span className="text-sm font-medium text-gray-700">ORGON</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Информация о ресурсах */}
                  <div className="px-4 py-3 border-b border-gray-200">
                    <h3 className="text-sm font-medium text-gray-700 mb-3">Ресурсы кошелька</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-gradient-to-r from-purple-500/10 to-purple-600/10 rounded-lg p-3 border border-purple-500/20">
                        <div className="text-xs text-purple-600 font-medium mb-1">BANDWIDTH</div>
                        <div className="text-lg font-bold text-purple-700">
                          {balanceLoading ? (
                            <span className="text-sm text-gray-500">...</span>
                          ) : (
                            balanceData?.bandwidthFormatted || '0'
                          )}
                        </div>
                      </div>
                      <div className="bg-gradient-to-r from-amber-500/10 to-amber-600/10 rounded-lg p-3 border border-amber-500/20">
                        <div className="text-xs text-amber-600 font-medium mb-1">ENERGY</div>
                        <div className="text-lg font-bold text-amber-700">
                          {balanceLoading ? (
                            <span className="text-sm text-gray-500">...</span>
                          ) : (
                            balanceData?.energyFormatted || '0'
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Навигация */}
                  <div className="py-2">
                    <button
                      onClick={() => {
                        refetchBalance();
                      }}
                      disabled={balanceLoading}
                      className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center space-x-3 disabled:opacity-50"
                    >
                      <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
                      <span>{balanceLoading ? 'Обновление...' : 'Обновить баланс'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowDropdown(false);
                        setIsHovering(false);
                        handleManageTokens();
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center space-x-3"
                    >
                      <div className="w-1 h-4 bg-red-500 rounded-full"></div>
                      <span>{TEXT.HEADERS.TOKEN_MANAGEMENT}</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowDropdown(false);
                        setIsHovering(false);
                        handleSwitchWallet();
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center space-x-3"
                    >
                      <div className="w-1 h-4 bg-gray-400 rounded-full"></div>
                      <span>Сменить кошелек</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowDropdown(false);
                        setIsHovering(false);
                        handleAddWallet();
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-blue-600 hover:bg-blue-50 transition-colors flex items-center space-x-3"
                    >
                      <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
                      <span>Добавить кошелек</span>
                    </button>
                  </div>

                  {/* Выход */}
                  <div className="border-t border-gray-200">
                    <button
                      onClick={() => {
                        setShowDropdown(false);
                        setIsHovering(false);
                        handleLogout();
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center space-x-3"
                    >
                      <div className="w-1 h-4 bg-red-500 rounded-full"></div>
                      <span>Выход</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              const storage = getWalletsFromStorage();
              if (storage.wallets.length > 0) {
                setShowWalletSelector(true);
              } else {
                setShowAddWalletModal(true);
              }
            }}
            className="px-6 py-2 text-sm text-white rounded-lg transition-all duration-200 font-medium shadow-lg"
            style={{
              backgroundColor: '#f83c3c',
              borderRadius: '10px',
              fontSize: '16px'
            }}
          >
            Подключить кошелек
          </button>
        )}
      </div>



      {/* Модальное окно выбора кошелька */}
      <WalletSelector
        isOpen={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        onWalletSelected={handleWalletSelected}
        onWalletRemoved={handleWalletRemoved}
      />

      {/* Модальное окно добавления кошелька */}
      <AddWalletModal
        isOpen={showAddWalletModal}
        onClose={() => setShowAddWalletModal(false)}
        onWalletAdded={handleWalletAdded}
      />

    </>
  );
}
