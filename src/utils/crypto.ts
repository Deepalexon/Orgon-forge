// Криптографические утилиты для безопасного хранения приватного ключа

/**
 * Утилита для получения адреса из приватного ключа через API
 */
export async function deriveAddressFromPrivateKey(privateKey: string): Promise<string> {
  try {
    // Проверяем, что приватный ключ валидный (64 hex символа)
    if (!/^[0-9a-fA-F]{64}$/.test(privateKey)) {
      throw new Error('Неверный формат приватного ключа');
    }

    // Вызываем API для получения адреса
    const response = await fetch('/api/generate-address', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ privateKey }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Ошибка при генерации адреса');
    }

    const data = await response.json();
    return data.address;

  } catch (error) {
    console.error('Ошибка при генерации адреса:', error);
    // Fallback: генерируем адрес на основе приватного ключа
    const shortKey = privateKey.substring(0, 8);
    return `o${shortKey}...`;
  }
}

/**
 * Генерирует случайную соль для криптографических операций
 */
export async function generateSalt(): Promise<string> {
  const salt = new Uint8Array(16)
  crypto.getRandomValues(salt)
  return Array.from(salt, byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Преобразует пароль и соль в криптографический ключ
 */
async function deriveKey(password: string, salt: string): Promise<CryptoKey> {
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

/**
 * Шифрует приватный ключ с использованием пароля
 */
export async function encryptPrivateKey(privateKey: string, password: string): Promise<{
  encryptedKey: string
  salt: string
  iv: string
}> {
  const salt = await generateSalt()
  const iv = new Uint8Array(12)
  crypto.getRandomValues(iv)

  const key = await deriveKey(password, salt)
  const encoder = new TextEncoder()
  const data = encoder.encode(privateKey)

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    key,
    data
  )

  return {
    encryptedKey: Array.from(new Uint8Array(encrypted), byte => byte.toString(16).padStart(2, '0')).join(''),
    salt: salt,
    iv: Array.from(iv, byte => byte.toString(16).padStart(2, '0')).join('')
  }
}

/**
 * Расшифровывает приватный ключ с использованием пароля
 */
export async function decryptPrivateKey(
  encryptedKey: string,
  password: string,
  salt: string,
  iv: string
): Promise<string> {
  try {
    const key = await deriveKey(password, salt)
    const decoder = new TextDecoder()

    const encryptedData = new Uint8Array(
      encryptedKey.match(/.{1,2}/g)?.map(byte => parseInt(byte, 16)) || []
    )
    const ivData = new Uint8Array(
      iv.match(/.{1,2}/g)?.map(byte => parseInt(byte, 16)) || []
    )

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivData },
      key,
      encryptedData
    )

    return decoder.decode(decrypted)
  } catch (error) {
    throw new Error('Неверный пароль')
  }
}

/**
 * Создает хеш пароля для проверки без возможности восстановления
 */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Проверяет соответствие пароля хешу
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const passwordHash = await hashPassword(password)
  return passwordHash === hash
}

/**
 * Интерфейс для основной сессии (без приватного ключа)
 */
export interface SessionData {
  timestamp: number
  isAuthenticated: boolean
}

/**
 * Интерфейс для зашифрованного приватного ключа
 */
export interface EncryptedPrivateKeyData {
  encryptedPrivateKey: string
  salt: string
  iv: string
  passwordHash: string
  userAddress: string
}

/**
 * Интерфейс для кошелька с метаданными
 */
export interface WalletInfo {
  id: string
  name: string
  address: string
  encryptedData: EncryptedPrivateKeyData
  createdAt: number
  lastUsed: number
}

/**
 * Интерфейс для хранения множественных кошельков
 */
export interface WalletStorage {
  wallets: WalletInfo[]
  currentWalletId: string | null
  version: string
}

/**
 * Создает зашифрованный приватный ключ для хранения в localStorage
 */
export async function createEncryptedPrivateKey(
  privateKey: string,
  password: string,
  userAddress: string
): Promise<EncryptedPrivateKeyData> {
  // Шифруем приватный ключ с пользовательским паролем
  const { encryptedKey, salt, iv } = await encryptPrivateKey(privateKey, password)
  const passwordHash = await hashPassword(password)

  return {
    encryptedPrivateKey: encryptedKey,
    salt: salt,
    iv: iv,
    passwordHash: passwordHash,
    userAddress: userAddress
  }
}

/**
 * Расшифровывает приватный ключ с проверкой пароля
 */
export async function decryptPrivateKeyData(
  encryptedData: EncryptedPrivateKeyData,
  password: string
): Promise<string | null> {
  try {
    // Проверяем пароль
    const isValidPassword = await verifyPassword(password, encryptedData.passwordHash)
    if (!isValidPassword) {
      return null
    }

    // Расшифровываем приватный ключ
    return await decryptPrivateKey(
      encryptedData.encryptedPrivateKey,
      password,
      encryptedData.salt,
      encryptedData.iv
    )
  } catch (error) {
    console.error('Ошибка при расшифровке приватного ключа:', error)
    return null
  }
}

/**
 * Расшифровывает приватный ключ автоматически (для чтения)
 */
export async function decryptPrivateKeyAuto(
  encryptedData: EncryptedPrivateKeyData
): Promise<string> {
  // Для операций чтения используем хеш от userAddress из encryptedData как фиксированный ключ
  const fixedKey = await hashPassword(encryptedData.userAddress)

  // Расшифровываем приватный ключ
  return decryptPrivateKey(
    encryptedData.encryptedPrivateKey,
    fixedKey,
    encryptedData.salt,
    encryptedData.iv
  )
}

/**
 * Генерирует уникальный ID для кошелька
 */
export function generateWalletId(): string {
  return 'wallet_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
}

/**
 * Создает новый кошелек и добавляет его в хранилище
 */
export async function createWallet(
  privateKey: string,
  password: string,
  walletName: string
): Promise<WalletInfo> {
  const address = await deriveAddressFromPrivateKey(privateKey)
  const encryptedData = await createEncryptedPrivateKey(privateKey, password, address)
  
  return {
    id: generateWalletId(),
    name: walletName,
    address: address,
    encryptedData: encryptedData,
    createdAt: Date.now(),
    lastUsed: Date.now()
  }
}

/**
 * Получает все кошельки из localStorage
 */
export function getWalletsFromStorage(): WalletStorage {
  try {
    const storageData = localStorage.getItem('wallets_storage')
    if (storageData) {
      const parsed = JSON.parse(storageData) as WalletStorage
      // Проверяем версию и мигрируем при необходимости
      if (parsed.version !== '1.0') {
        return migrateFromOldStorage()
      }
      return parsed
    }
  } catch (error) {
    console.error('Ошибка при чтении кошельков из localStorage:', error)
  }
  
  return {
    wallets: [],
    currentWalletId: null,
    version: '1.0'
  }
}

/**
 * Сохраняет кошельки в localStorage
 */
export function saveWalletsToStorage(walletStorage: WalletStorage): void {
  try {
    localStorage.setItem('wallets_storage', JSON.stringify(walletStorage))
  } catch (error) {
    console.error('Ошибка при сохранении кошельков в localStorage:', error)
    throw new Error('Не удалось сохранить кошельки')
  }
}

/**
 * Мигрирует данные из старого формата (один кошелек) в новый (множественные кошельки)
 */
export function migrateFromOldStorage(): WalletStorage {
  try {
    const oldWalletData = localStorage.getItem('wallet_data')
    if (oldWalletData) {
      const oldData = JSON.parse(oldWalletData) as EncryptedPrivateKeyData
      const walletInfo: WalletInfo = {
        id: generateWalletId(),
        name: 'Основной кошелек',
        address: oldData.userAddress,
        encryptedData: oldData,
        createdAt: Date.now(),
        lastUsed: Date.now()
      }
      
      const newStorage: WalletStorage = {
        wallets: [walletInfo],
        currentWalletId: walletInfo.id,
        version: '1.0'
      }
      
      // Сохраняем новый формат
      saveWalletsToStorage(newStorage)
      
      // Удаляем старые данные
      localStorage.removeItem('wallet_data')
      
      return newStorage
    }
  } catch (error) {
    console.error('Ошибка при миграции старых данных:', error)
  }
  
  return {
    wallets: [],
    currentWalletId: null,
    version: '1.0'
  }
}

/**
 * Добавляет новый кошелек в хранилище
 */
export function addWalletToStorage(wallet: WalletInfo): void {
  const storage = getWalletsFromStorage()
  
  // Проверяем, что кошелек с таким адресом не существует
  const existingWallet = storage.wallets.find(w => w.address === wallet.address)
  if (existingWallet) {
    throw new Error('Кошелек с таким адресом уже существует')
  }
  
  storage.wallets.push(wallet)
  storage.currentWalletId = wallet.id
  
  saveWalletsToStorage(storage)
}

/**
 * Удаляет кошелек из хранилища
 */
export function removeWalletFromStorage(walletId: string): void {
  const storage = getWalletsFromStorage()
  
  storage.wallets = storage.wallets.filter(w => w.id !== walletId)
  
  // Если удаляем текущий кошелек, выбираем другой
  if (storage.currentWalletId === walletId) {
    storage.currentWalletId = storage.wallets.length > 0 ? storage.wallets[0].id : null
  }
  
  saveWalletsToStorage(storage)
}

/**
 * Переключается на другой кошелек
 */
export function switchToWallet(walletId: string): void {
  const storage = getWalletsFromStorage()
  
  const wallet = storage.wallets.find(w => w.id === walletId)
  if (!wallet) {
    throw new Error('Кошелек не найден')
  }
  
  storage.currentWalletId = walletId
  wallet.lastUsed = Date.now()
  
  saveWalletsToStorage(storage)
}

/**
 * Получает текущий активный кошелек
 */
export function getCurrentWallet(): WalletInfo | null {
  const storage = getWalletsFromStorage()
  
  if (!storage.currentWalletId) {
    return null
  }
  
  return storage.wallets.find(w => w.id === storage.currentWalletId) || null
}

/**
 * Получает кошелек по ID
 */
export function getWalletById(walletId: string): WalletInfo | null {
  const storage = getWalletsFromStorage()
  return storage.wallets.find(w => w.id === walletId) || null
}

/**
 * Обновляет информацию о кошельке
 */
export function updateWalletInfo(walletId: string, updates: Partial<Pick<WalletInfo, 'name' | 'lastUsed'>>): void {
  const storage = getWalletsFromStorage()
  
  const walletIndex = storage.wallets.findIndex(w => w.id === walletId)
  if (walletIndex === -1) {
    throw new Error('Кошелек не найден')
  }
  
  storage.wallets[walletIndex] = {
    ...storage.wallets[walletIndex],
    ...updates
  }
  
  saveWalletsToStorage(storage)
}
