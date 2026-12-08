import { useState, useEffect } from 'react';
import { getWalletsFromStorage } from '@/utils/crypto';
import { useWalletBalance } from './useWalletBalance';

interface UseCurrentWalletBalanceReturn {
  balanceData: any;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  currentWallet: any;
}

/**
 * Хук для получения баланса текущего активного кошелька
 * Автоматически определяет текущий wallet из storage и загружает его баланс
 */
export const useCurrentWalletBalance = (): UseCurrentWalletBalanceReturn => {
  const [currentWallet, setCurrentWallet] = useState<any>(null);

  // Определяем адрес текущего кошелька
  const getCurrentWalletAddress = (): string | null => {
    const storage = getWalletsFromStorage();

    if (!storage.currentWalletId) {
      return null;
    }

    const wallet = storage.wallets.find(w => w.id === storage.currentWalletId);
    return wallet?.address || null;
  };

  const walletAddress = getCurrentWalletAddress();
  const { balanceData, loading, error, refetch } = useWalletBalance(walletAddress);

  useEffect(() => {
    // Обновляем currentWallet при изменении storage
    const updateCurrentWallet = () => {
      const storage = getWalletsFromStorage();
      if (storage.currentWalletId) {
        const wallet = storage.wallets.find(w => w.id === storage.currentWalletId);
        setCurrentWallet(wallet || null);
      } else {
        setCurrentWallet(null);
      }
    };

    updateCurrentWallet();

    // Слушаем изменения кошелька и обновления баланса
    window.addEventListener('walletChanged', updateCurrentWallet);
    window.addEventListener('balanceUpdated', updateCurrentWallet);

    return () => {
      window.removeEventListener('walletChanged', updateCurrentWallet);
      window.removeEventListener('balanceUpdated', updateCurrentWallet);
    };
  }, []);

  return {
    balanceData,
    loading,
    error,
    refetch,
    currentWallet,
  };
};
