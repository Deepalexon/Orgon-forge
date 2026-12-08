'use client'

import React, { useState } from 'react'
import {
  createWallet,
  addWalletToStorage,
  deriveAddressFromPrivateKey,
  WalletInfo
} from '@/utils/crypto'
import { filterLatinOnly } from '@/utils/validation'

interface AddWalletModalProps {
  isOpen: boolean
  onClose: () => void
  onWalletAdded: (wallet: WalletInfo) => void
}

export default function AddWalletModal({
  isOpen,
  onClose,
  onWalletAdded
}: AddWalletModalProps) {
  const [formData, setFormData] = useState({
    privateKey: '',
    password: '',
    confirmPassword: '',
    walletName: ''
  })
  const [errors, setErrors] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showPrivateKey, setShowPrivateKey] = useState(false)

  // Валидация приватного ключа
  const validatePrivateKey = (privateKey: string): string[] => {
    const errors: string[] = []

    if (!privateKey) {
      errors.push('Приватный ключ обязателен')
      return errors
    }

    if (privateKey.length !== 64) {
      errors.push('Приватный ключ должен содержать 64 символа')
    }

    if (!/^[0-9a-fA-F]+$/.test(privateKey)) {
      errors.push('Приватный ключ должен содержать только шестнадцатеричные символы (0-9, a-f, A-F)')
    }

    return errors
  }

  // Обработка изменения полей формы
  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))

    // Очищаем ошибки при изменении
    if (errors.length > 0) {
      setErrors([])
    }
  }

  // Обработка отправки формы
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors([])
    setIsLoading(true)

    try {
      // Валидация
      const validationErrors = validatePrivateKey(formData.privateKey)
      if (validationErrors.length > 0) {
        setErrors(validationErrors)
        setIsLoading(false)
        return
      }

      if (!formData.password) {
        setErrors(['Пароль обязателен'])
        setIsLoading(false)
        return
      }

      if (formData.password !== formData.confirmPassword) {
        setErrors(['Пароли не совпадают'])
        setIsLoading(false)
        return
      }

      if (!formData.walletName.trim()) {
        setErrors(['Название кошелька обязательно'])
        setIsLoading(false)
        return
      }

      // Получение адреса из приватного ключа
      const address = await deriveAddressFromPrivateKey(formData.privateKey)

      // Создание кошелька
      const wallet = await createWallet(
        formData.privateKey,
        formData.password,
        formData.walletName.trim()
      )

      // Добавление в хранилище
      addWalletToStorage(wallet)

      // Уведомляем родительский компонент
      onWalletAdded(wallet)

      // Сброс формы
      setFormData({
        privateKey: '',
        password: '',
        confirmPassword: '',
        walletName: ''
      })

      // Закрываем модальное окно
      onClose()

    } catch (error) {
      console.error('Ошибка при создании кошелька:', error)
      setErrors([error instanceof Error ? error.message : 'Произошла ошибка при создании кошелька'])
    } finally {
      setIsLoading(false)
    }
  }

  // Обработка закрытия модального окна
  const handleClose = () => {
    setFormData({
      privateKey: '',
      password: '',
      confirmPassword: '',
      walletName: ''
    })
    setErrors([])
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white/80 backdrop-blur-md rounded-lg p-6 w-full max-w-md shadow-2xl border border-white/20">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Добавить кошелек</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Название кошелька
            </label>
            <input
              type="text"
              value={formData.walletName}
              onChange={(e) => handleInputChange('walletName', filterLatinOnly(e.target.value))}
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:border-blue-500"
              placeholder="Например: Основной кошелек"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Приватный ключ
            </label>
            <div className="relative">
              <input
                type={showPrivateKey ? 'text' : 'password'}
                value={formData.privateKey}
                onChange={(e) => handleInputChange('privateKey', e.target.value)}
                className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 pr-10 text-gray-900 focus:outline-none focus:border-blue-500"
                placeholder="Введите 64-символьный приватный ключ"
              />
              <button
                type="button"
                onClick={() => setShowPrivateKey(!showPrivateKey)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 text-sm"
              >
                {showPrivateKey ? 'Скрыть' : 'Показать'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Пароль для шифрования
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:border-blue-500"
              placeholder="Введите пароль"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Подтвердите пароль
            </label>
            <input
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:border-blue-500"
              placeholder="Повторите пароль"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmit(e as any);
                }
              }}
            />
          </div>

          {errors.length > 0 && (
            <div className="bg-red-50/80 backdrop-blur-sm border border-red-200/60 rounded-lg p-3">
              <ul className="text-red-600 text-sm space-y-1">
                {errors.map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex space-x-3 pt-4">
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 bg-gradient-to-r from-blue-500/80 to-blue-600/80 backdrop-blur-sm text-white py-2 px-4 rounded-lg hover:from-blue-600/90 hover:to-blue-700/90 disabled:bg-gray-300/50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg"
            >
              {isLoading ? 'Создание...' : 'Создать кошелек'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 border border-gray-300/60 text-gray-700 rounded-lg hover:bg-white/70 backdrop-blur-sm transition-all duration-200"
            >
              Отмена
            </button>
          </div>
        </form>

        <div className="mt-4 p-3 bg-yellow-50/80 backdrop-blur-sm border border-yellow-200/60 rounded-lg">
          <p className="text-yellow-800 text-sm">
            <strong>Важно:</strong> Приватный ключ будет зашифрован и сохранен локально.
            Убедитесь, что вы сохранили его в безопасном месте.
          </p>
        </div>
      </div>
    </div>
  )
}
