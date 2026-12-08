'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { filterLatinOnly } from '@/utils/validation';
import { FormFieldLabel, FormInput } from '@/components/ui/form-components';


interface Token {
  name: string;
  symbol: string;
  type: 'orc10' | 'orc20';
  address: string;
  decimals: number;
  totalSupply?: string;
  balance?: string;
  issuer?: string; // Address of token creator
  isOwned: boolean; // true если это собственный токен пользователя
  contractAddress?: string; // Для ORC-20 токенов - адрес контракта
  status?: 'pending' | 'created' | 'cancelled'; // Статус токена
  isDeployed?: boolean; // Флаг деплоя токена
}

export default function TokenManagement() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [tokens, setTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(true);
  const [userAddress, setUserAddress] = useState<string>('');
  const [searchResults, setSearchResults] = useState<Token[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchPerformed, setSearchPerformed] = useState(false);

  // Получаем данные кошелька
  const { balanceData } = useWalletBalance(userAddress);

  // Получаем адрес пользователя из новой системы кошельков
  useEffect(() => {
    const updateUserAddress = async () => {
      try {
        const { getWalletsFromStorage } = await import('@/utils/crypto');
        const storage = getWalletsFromStorage();
        
        if (storage.currentWalletId) {
          const currentWallet = storage.wallets.find(w => w.id === storage.currentWalletId);
          if (currentWallet) {
            setUserAddress(currentWallet.address);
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

  // Загружаем токены пользователя из базы данных
  useEffect(() => {
    const loadUserTokens = async () => {
      if (!userAddress) {
        setLoading(false);
        return;
      }

      setLoading(true);
      
      try {
        const response = await fetch('/api/tokens/user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userAddress }),
        });

        if (response.ok) {
          const data = await response.json();
          setTokens(data.tokens || []);
        } else {
          console.error('Ошибка при загрузке токенов пользователя');
          setTokens([]);
        }
      } catch (error) {
        console.error('Ошибка при загрузке токенов пользователя:', error);
        setTokens([]);
      }
      
      setLoading(false);
    };

    loadUserTokens();
  }, [userAddress]);

  const handleSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      setSearchPerformed(false);
      return;
    }
    
    setIsSearching(true);
    setSearchPerformed(true);
    
    try {
      const response = await fetch('/api/tokens/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query.trim()
          // Убираем searchType - используем общий поиск
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setSearchResults(data.tokens || []);
      } else {
        const errorData = await response.json();
        console.error('Ошибка при поиске токенов:', errorData.error);
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Ошибка при поиске токенов:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Автоматический поиск с debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      handleSearch(searchQuery);
    }, 500); // Задержка 500мс

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleAddToken = async (token: Token) => {
    try {
      const response = await fetch('/api/tokens/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userAddress: userAddress,
          tokenId: token.name // Используем имя токена как идентификатор
        }),
      });

      if (response.ok) {
        toast.success(`Токен "${token.name}" добавлен в ваш список`);
        // Обновляем список токенов пользователя
        const loadUserTokens = async () => {
          try {
            const response = await fetch('/api/tokens/user', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ userAddress }),
            });

            if (response.ok) {
              const data = await response.json();
              setTokens(data.tokens || []);
            }
          } catch (error) {
            console.error('Ошибка при обновлении списка токенов:', error);
          }
        };
        await loadUserTokens();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Ошибка при добавлении токена');
      }
    } catch (error) {
      console.error('Ошибка при добавлении токена:', error);
      toast.error('Ошибка при добавлении токена');
    }
  };

  return (
    <div>
        {/* Поиск токенов */}
        <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 mb-6">
          <FormFieldLabel htmlFor="searchQuery">
            Поиск токена
          </FormFieldLabel>
          
          <div className="mb-4">
            <FormInput
              id="searchQuery"
              value={searchQuery}
              onChange={(e) => setSearchQuery(filterLatinOnly(e.target.value))}
              placeholder="Введите название, символ, ID токена или адрес создателя..."
            />
          </div>

          <p className="text-sm text-gray-500">
            Поиск работает по всем полям: название, символ, ID токена и адрес создателя
          </p>
        </div>

        {/* Результаты поиска */}
        {searchPerformed && (
          <div className="bg-blue-50 rounded-lg border border-blue-200 p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <div className="w-1 h-6 bg-blue-500 rounded-full mr-3"></div>
              Результаты поиска ({searchResults.length})
            </h3>

            {isSearching ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
                <p className="text-gray-500 mt-2">Поиск токенов...</p>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-gray-400 mb-4">
                  <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <p className="text-gray-500">Токены не найдены</p>
                <p className="text-sm text-gray-400 mt-1">
                  Попробуйте изменить поисковый запрос или тип поиска
                </p>
              </div>
            ) : (
                  <div className="space-y-3">
                    {searchResults.map((token, index) => (
                      <div
                        key={`${token.name}-${index}`}
                        className="bg-white rounded-lg border border-gray-200 p-4 hover:border-blue-300 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900 text-lg">{token.name}</h4>
                            <p className="text-sm text-gray-500 mt-1">{token.symbol}</p>
                            <p className="text-xs text-gray-400 mt-1">
                              Создатель: {token.issuer}
                            </p>
                          </div>
                        <div className="text-right">
                          <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 mb-2">
                            {token.type.toUpperCase()}
                          </div>
                          {token.status && (
                            <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mb-2 ${
                              token.status === 'created'
                                ? 'bg-green-100 text-green-800'
                                : token.status === 'cancelled'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {token.status === 'created'
                                ? 'Создан'
                                : token.status === 'cancelled'
                                ? 'Отменен'
                                : 'В ожидании'
                              }
                            </div>
                          )}
                          <button
                            onClick={() => handleAddToken(token)}
                            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
                          >
                            Добавить
                          </button>
                        </div>
                        </div>
                      </div>
                    ))}
                  </div>
            )}
          </div>
        )}

        {/* Список токенов */}
        <div className="bg-gray-50 rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <div className="w-1 h-6 bg-red-500 rounded-full mr-3"></div>
            Ваши токены ({tokens.length})
          </h3>

          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto"></div>
              <p className="text-gray-500 mt-2">Загрузка токенов...</p>
            </div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-400 mb-4">
                <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
                <p className="text-gray-500">Токены не найдены</p>
              <p className="text-sm text-gray-400 mt-1">
                {searchQuery ? 'Попробуйте изменить поисковый запрос' : 'Создайте токен через мастер или найдите и добавьте существующие токены'}
              </p>
            </div>
          ) : (
                <div className="space-y-3">
                  {tokens.map((token, index) => (
                    <div
                      key={`${token.name}-${index}`}
                      onClick={() => {
                        // Сохраняем выбранный токен в localStorage
                        const tokenData = {
                          ...token,
                          contractAddress: token.type?.startsWith('orc20') ? token.address : undefined
                        };
                        localStorage.setItem('selected_token', JSON.stringify(tokenData));
                        // Переходим на страницу деталей токена
                        router.push(`/tokens/${token.name}`);
                      }}
                      className="bg-white rounded-lg border border-gray-200 p-4 hover:border-red-300 hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-gray-900 text-lg">{token.name}</h4>
                          <p className="text-sm text-gray-500 mt-1">{token.symbol}</p>
                          <p className="text-xs text-gray-400 mt-1">
                            {token.isOwned ? 'Создан вами' : 'Добавлен вами'}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gradient-to-r from-red-500 to-purple-600 text-white mb-2">
                            {token.type.toUpperCase()}
                          </div>
                          {token.status && (
                            <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mb-2 ${
                              token.status === 'created'
                                ? 'bg-green-100 text-green-800'
                                : token.status === 'cancelled'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {token.status === 'created'
                                ? 'Создан'
                                : token.status === 'cancelled'
                                ? 'Отменен'
                                : 'В ожидании'
                              }
                            </div>
                          )}
                        </div>
                        <div className="text-gray-400 ml-4">
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
          )}
        </div>
    </div>
  );
}
