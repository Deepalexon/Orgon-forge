// Валидационные функции для форм

/**
 * Проверяет, содержит ли строка только латинские символы, цифры и некоторые специальные символы
 * Разрешенные символы: a-z, A-Z, 0-9, пробел, дефис, подчеркивание, точка
 */
export function isLatinOnly(text: string): boolean {
  // Регулярное выражение для латинских букв, цифр и базовых специальных символов
  const latinRegex = /^[a-zA-Z0-9\s\-_.\u0020-\u007E]*$/;
  return latinRegex.test(text);
}

/**
 * Фильтрует ввод, оставляя только латинские символы
 * Заменяет недопустимые символы на пустую строку
 */
export function filterLatinOnly(text: string): string {
  // Оставляем только латинские буквы, цифры и базовые специальные символы
  return text.replace(/[^a-zA-Z0-9\s\-_.\u0020-\u007E]/g, '');
}

/**
 * Валидирует адрес криптовалюты
 * Разрешенные символы: a-f, A-F, 0-9
 */
export function isValidCryptoAddress(address: string): boolean {
  const cryptoAddressRegex = /^[a-fA-F0-9]*$/;
  return cryptoAddressRegex.test(address);
}

/**
 * Валидирует приватный ключ (64 hex символа)
 */
export function isValidPrivateKey(privateKey: string): boolean {
  const privateKeyRegex = /^[0-9a-fA-F]{64}$/;
  return privateKeyRegex.test(privateKey);
}

/**
 * Валидирует URL
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
