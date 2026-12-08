'use client'

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { WalletInfo, getCurrentWallet, getWalletsFromStorage } from '@/utils/crypto'

interface WalletContextType {
  currentWallet: WalletInfo | null
  isConnected: boolean
  userAddress: string | null
  refreshWallet: () => void
}

const WalletContext = createContext<WalletContextType | undefined>(undefined)

interface WalletProviderProps {
  children: ReactNode
}

export function WalletProvider({ children }: WalletProviderProps) {
  const [currentWallet, setCurrentWallet] = useState<WalletInfo | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [userAddress, setUserAddress] = useState<string | null>(null)

  const refreshWallet = () => {
    try {
      const storage = getWalletsFromStorage()
      
      if (storage.wallets.length > 0 && storage.currentWalletId) {
        const wallet = storage.wallets.find(w => w.id === storage.currentWalletId)
        if (wallet) {
          setCurrentWallet(wallet)
          setUserAddress(wallet.address)
          setIsConnected(true)
        } else {
          setCurrentWallet(null)
          setUserAddress(null)
          setIsConnected(false)
        }
      } else {
        setCurrentWallet(null)
        setUserAddress(null)
        setIsConnected(false)
      }
    } catch (error) {
      console.error('Ошибка при обновлении кошелька:', error)
      setCurrentWallet(null)
      setUserAddress(null)
      setIsConnected(false)
    }
  }

  // Обновляем кошелек при загрузке
  useEffect(() => {
    refreshWallet()
  }, [])

  // Слушаем изменения в localStorage
  useEffect(() => {
    const handleStorageChange = () => {
      refreshWallet()
    }

    window.addEventListener('storage', handleStorageChange)
    
    // Также слушаем изменения в том же окне через кастомное событие
    window.addEventListener('walletChanged', handleStorageChange)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('walletChanged', handleStorageChange)
    }
  }, [])

  const value: WalletContextType = {
    currentWallet,
    isConnected,
    userAddress,
    refreshWallet
  }

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  )
}

export function useWallet() {
  const context = useContext(WalletContext)
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider')
  }
  return context
}
