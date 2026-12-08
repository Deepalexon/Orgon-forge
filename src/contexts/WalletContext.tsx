'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import {
  OrgonTransaction,
  connectOrgonLink,
  extractAddress,
  getProvider,
  getProviderAddress,
  signWithOrgonLink,
  waitForProvider,
} from '@/lib/orgonlink'

/** Флаг «пользователь подключил Forge к OrgonLink» — чтобы переподключаться без окна после перезагрузки. */
const CONNECTED_FLAG = 'orgonforge_orgonlink_connected'

interface WalletContextType {
  /** Расширение OrgonLink обнаружено на странице */
  isInstalled: boolean
  /** Идёт первичная проверка кошелька */
  isChecking: boolean
  isConnecting: boolean
  isConnected: boolean
  userAddress: string | null
  connect: () => Promise<string>
  disconnect: () => void
  signTransaction: (tx: OrgonTransaction) => Promise<OrgonTransaction>
  refreshWallet: () => void
}

const WalletContext = createContext<WalletContextType | undefined>(undefined)

function readFlag(): boolean {
  try {
    return localStorage.getItem(CONNECTED_FLAG) === '1'
  } catch {
    return false
  }
}

function writeFlag(value: boolean) {
  try {
    if (value) localStorage.setItem(CONNECTED_FLAG, '1')
    else localStorage.removeItem(CONNECTED_FLAG)
  } catch {
    /* хранилище недоступно — не критично */
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [isInstalled, setIsInstalled] = useState(false)
  const [isChecking, setIsChecking] = useState(true)
  const [isConnecting, setIsConnecting] = useState(false)
  const [userAddress, setUserAddress] = useState<string | null>(null)
  const addressRef = useRef<string | null>(null)

  const applyAddress = useCallback((address: string | null) => {
    if (addressRef.current === address) return
    addressRef.current = address
    setUserAddress(address)
    // Старые компоненты слушают это событие
    window.dispatchEvent(new CustomEvent('walletChanged'))
  }, [])

  const refreshWallet = useCallback(() => {
    const provider = getProvider()
    setIsInstalled(!!provider)
    if (!provider || !readFlag()) {
      applyAddress(null)
      return
    }
    applyAddress(getProviderAddress(provider))
  }, [applyAddress])

  // Первичная проверка и подписка на события OrgonLink
  useEffect(() => {
    let cancelled = false
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let provider: any = null

    const onConnect = () => refreshWallet()
    const onDisconnect = () => applyAddress(null)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onAccountsChanged = (address: any) => {
      if (!readFlag()) return
      applyAddress(extractAddress(address))
    }

    ;(async () => {
      provider = await waitForProvider(3000)
      if (cancelled) return
      setIsInstalled(!!provider)
      if (provider) {
        provider.on?.('connect', onConnect)
        provider.on?.('disconnect', onDisconnect)
        provider.on?.('accountsChanged', onAccountsChanged)
        // Состояние кошелька приходит асинхронно — даём провайдеру прогрузиться
        if (readFlag() && !provider.ready) await new Promise((r) => setTimeout(r, 500))
        if (!cancelled) refreshWallet()
      }
      setIsChecking(false)
    })()

    return () => {
      cancelled = true
      provider?.off?.('connect', onConnect)
      provider?.off?.('disconnect', onDisconnect)
      provider?.off?.('accountsChanged', onAccountsChanged)
    }
  }, [applyAddress, refreshWallet])

  const connect = useCallback(async () => {
    setIsConnecting(true)
    try {
      const address = await connectOrgonLink()
      writeFlag(true)
      setIsInstalled(true)
      applyAddress(address)
      return address
    } finally {
      setIsConnecting(false)
    }
  }, [applyAddress])

  const disconnect = useCallback(() => {
    writeFlag(false)
    applyAddress(null)
  }, [applyAddress])

  const signTransaction = useCallback(
    (tx: OrgonTransaction) => signWithOrgonLink(tx, addressRef.current),
    []
  )

  const value: WalletContextType = {
    isInstalled,
    isChecking,
    isConnecting,
    isConnected: !!userAddress,
    userAddress,
    connect,
    disconnect,
    signTransaction,
    refreshWallet,
  }

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

export function useWallet() {
  const context = useContext(WalletContext)
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider')
  }
  return context
}
