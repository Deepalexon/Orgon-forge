import { useState, useEffect } from 'react';

interface WalletBalanceData {
  address: string;
  orgonBalance: number;
  orgonBalanceFormatted: string;
  energy: number;
  energyFormatted: string;
  bandwidth: number;
  bandwidthFormatted: string;
  frozenV2: any;
  timestamp: string;
  rawData?: any;
}

interface UseWalletBalanceReturn {
  balanceData: WalletBalanceData | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export const useWalletBalance = (address: string | null): UseWalletBalanceReturn => {
  const [balanceData, setBalanceData] = useState<WalletBalanceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBalance = async () => {
    if (!address) {
      setBalanceData(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/wallet/balance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ address }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Ошибка при получении баланса');
      }

      const result = await response.json();
      setBalanceData(result.data);
    } catch (err) {
      console.error('Ошибка при получении баланса кошелька:', err);
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalance();
  }, [address]);

  return {
    balanceData,
    loading,
    error,
    refetch: fetchBalance,
  };
};
