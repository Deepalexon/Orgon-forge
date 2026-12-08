'use client'

import React, { useState, useEffect } from 'react'
import {
  WalletInfo,
  getWalletsFromStorage,
  switchToWallet,
  removeWalletFromStorage,
  updateWalletInfo,
  decryptPrivateKeyData
} from '@/utils/crypto'
import { filterLatinOnly } from '@/utils/validation'

interface WalletSelectorProps {
  isOpen: boolean
  onClose: () => void
  onWalletSelected: (wallet: WalletInfo) => void
  onWalletRemoved: () => void
}

export default function WalletSelector({ 
  isOpen, 
  onClose, 
  onWalletSelected, 
  onWalletRemoved 
}: WalletSelectorProps) {
  const [wallets, setWallets] = useState<WalletInfo[]>([])
  const [passwordInput, setPasswordInput] = useState('')
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null)
  const [newWalletName, setNewWalletName] = useState('')

  // Загружаем кошельки при открытии модального окна
  useEffect(() => {
    if (isOpen) {
      const storage = getWalletsFromStorage()
      setWallets(storage.wallets)
      setSelectedWalletId(storage.currentWalletId)
    }
  }, [isOpen])

  // Обработка выбора кошелька
  const handleWalletSelect = async () => {
    if (!selectedWalletId || !passwordInput) {
      setPasswordError('Выберите кошелек и введите пароль')
      return
    }

    setIsLoading(true)
    setPasswordError('')

    try {
      const wallet = wallets.find(w => w.id === selectedWalletId)
      if (!wallet) {
        throw new Error('Кошелек не найден')
      }

      // Проверяем пароль
      const privateKey = await decryptPrivateKeyData(wallet.encryptedData, passwordInput)
      
      if (!privateKey) {
        setPasswordError('Неверный пароль')
        return
      }

      // Переключаемся на выбранный кошелек
      switchToWallet(selectedWalletId)
      
      // Обновляем время последнего использования
      updateWalletInfo(selectedWalletId, { lastUsed: Date.now() })

      // Уведомляем родительский компонент
      onWalletSelected(wallet)
      
      // Закрываем модальное окно
      onClose()
      setPasswordInput('')
      setSelectedWalletId(null)

    } catch (error) {
      console.error('Ошибка при выборе кошелька:', error)
      setPasswordError('Произошла ошибка при выборе кошелька')
    } finally {
      setIsLoading(false)
    }
  }

  // Обработка удаления кошелька
  const handleWalletRemove = (walletId: string) => {
    if (confirm('Вы уверены, что хотите удалить этот кошелек? Это действие нельзя отменить.')) {
      removeWalletFromStorage(walletId)
      
      // Обновляем список кошельков
      const storage = getWalletsFromStorage()
      setWallets(storage.wallets)
      
      // Если удалили текущий кошелек, сбрасываем выбор
      if (selectedWalletId === walletId) {
        setSelectedWalletId(storage.currentWalletId)
      }
      
      // Если кошельков не осталось, уведомляем родительский компонент
      if (storage.wallets.length === 0) {
        onWalletRemoved()
        onClose()
      }
    }
  }

  // Обработка редактирования имени кошелька
  const handleWalletRename = (walletId: string) => {
    if (newWalletName.trim()) {
      updateWalletInfo(walletId, { name: newWalletName.trim() })
      
      // Обновляем список кошельков
      const storage = getWalletsFromStorage()
      setWallets(storage.wallets)
      
      setEditingWalletId(null)
      setNewWalletName('')
    }
  }

  // Форматирование адреса для отображения
  const formatAddress = (address: string) => {
    if (address.length <= 12) return address
    return `${address.substring(0, 6)}...${address.substring(address.length - 6)}`
  }

  // Форматирование даты
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toString()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white/80 backdrop-blur-md rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-2xl border border-white/20">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Выбор кошелька</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl transition-colors"
          >
            ×
          </button>
        </div>

        {wallets.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 mb-4">У вас нет сохраненных кошельков</p>
            <p className="text-sm text-gray-400">
              Создайте новый кошелек, чтобы начать работу
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3 mb-6">
              {wallets.map((wallet) => (
                <div
                  key={wallet.id}
                  className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 backdrop-blur-sm ${
                    selectedWalletId === wallet.id
                      ? 'border-blue-500/60 bg-blue-50/80 shadow-lg'
                      : 'border-gray-300/50 hover:border-gray-400/70 hover:bg-white/60'
                  }`}
                  onClick={() => setSelectedWalletId(wallet.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <input
                          type="radio"
                          checked={selectedWalletId === wallet.id}
                          onChange={() => setSelectedWalletId(wallet.id)}
                          className="text-blue-600"
                        />
                        <div className="flex-1">
                          {editingWalletId === wallet.id ? (
                            <div className="flex items-center space-x-2">
                              <input
                                type="text"
                                value={newWalletName}
                                onChange={(e) => setNewWalletName(filterLatinOnly(e.target.value))}
                                className="border rounded px-2 py-1 text-sm text-gray-900 flex-1"
                                placeholder="Название кошелька"
                                autoFocus
                              />
                              <button
                                onClick={() => handleWalletRename(wallet.id)}
                                className="text-green-600 hover:text-green-800 text-sm px-2 py-1 rounded"
                                title="Сохранить"
                              >
                                ✓
                              </button>
                              <button
                                onClick={() => {
                                  setEditingWalletId(null)
                                  setNewWalletName('')
                                }}
                                className="text-red-600 hover:text-red-800 text-sm px-2 py-1 rounded"
                                title="Отмена"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center space-x-2">
                              <h3 className="font-medium text-gray-900">{wallet.name}</h3>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setEditingWalletId(wallet.id)
                                  setNewWalletName(wallet.name)
                                }}
                                className="text-gray-400 hover:text-gray-600 text-sm px-2 py-1 rounded"
                                title="Редактировать название"
                              >
                                ✏️
                              </button>
                            </div>
                          )}
                          <p className="text-sm text-gray-600 font-mono">
                            {formatAddress(wallet.address)}
                          </p>
                          <p className="text-xs text-gray-400">
                            Последнее использование: {formatDate(wallet.lastUsed)}
                          </p>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleWalletRemove(wallet.id)
                      }}
                      className="text-red-500 hover:text-red-700 ml-2 px-2 py-1 rounded"
                      title="Удалить кошелек"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Пароль для выбранного кошелька
                </label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full border border-gray-300/60 rounded-lg px-3 py-2 text-gray-900 bg-white/70 backdrop-blur-sm focus:outline-none focus:border-blue-500/70 transition-all duration-200"
                  placeholder="Введите пароль"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleWalletSelect();
                    }
                  }}
                />
                {passwordError && (
                  <p className="text-red-500 text-sm mt-1">{passwordError}</p>
                )}
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={handleWalletSelect}
                  disabled={!selectedWalletId || !passwordInput || isLoading}
                  className="flex-1 bg-gradient-to-r from-blue-500/80 to-blue-600/80 backdrop-blur-sm text-white py-2 px-4 rounded-lg hover:from-blue-600/90 hover:to-blue-700/90 disabled:bg-gray-300/50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg"
                >
                  {isLoading ? 'Подключение...' : 'Подключить кошелек'}
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2 border border-gray-300/60 text-gray-700 rounded-lg hover:bg-white/70 backdrop-blur-sm transition-all duration-200"
                >
                  Отмена
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
