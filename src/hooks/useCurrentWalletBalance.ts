import { useWallet } from '@/contexts/WalletContext';
import { useWalletBalance } from './useWalletBalance';

interface UseCurrentWalletBalanceReturn {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  balanceData: any;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  currentWallet: { address: string } | null;
}

/**
 * Баланс аккаунта, подключённого через OrgonLink.
 */
export const useCurrentWalletBalance = (): UseCurrentWalletBalanceReturn => {
  const { userAddress } = useWallet();
  const { balanceData, loading, error, refetch } = useWalletBalance(userAddress);

  return {
    balanceData,
    loading,
    error,
    refetch,
    currentWallet: userAddress ? { address: userAddress } : null,
  };
};
