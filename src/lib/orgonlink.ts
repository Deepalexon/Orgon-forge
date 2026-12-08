'use client';

/**
 * Работа с браузерным кошельком OrgonLink (Chrome MV3).
 *
 * OrgonLink инжектирует в страницу провайдер:
 *   window.orgonWeb           — экземпляр (isOrgonLink === true)
 *   window.tron.tronWeb       — тот же экземпляр (совместимость с TronLink)
 *
 * Forge использует только стабильную часть API:
 *   requestAccess()   — запрос подключения сайта
 *   defaultAddress    — { base58, hex } текущего аккаунта
 *   trx.sign(tx)      — подпись с окном подтверждения
 *   события connect / disconnect / accountsChanged
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrgonLinkProvider = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrgonTransaction = any;

export const ORGONLINK_INSTALL_URL = 'https://github.com/Deepalexon/orgonlink';

export class OrgonLinkError extends Error {
  constructor(message: string, public code?: number) {
    super(message);
    this.name = 'OrgonLinkError';
  }
}

export function getProvider(): OrgonLinkProvider | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (w.orgonWeb?.isOrgonLink) return w.orgonWeb;
  if (w.tron?.tronWeb?.isOrgonLink) return w.tron.tronWeb;
  return null;
}

/** Ждёт появления провайдера (content script может отработать после гидратации). */
export async function waitForProvider(timeoutMs = 3000): Promise<OrgonLinkProvider | null> {
  const started = Date.now();
  let provider = getProvider();
  while (!provider && Date.now() - started < timeoutMs) {
    await new Promise((r) => setTimeout(r, 150));
    provider = getProvider();
  }
  return provider;
}

/** Достаёт base58-адрес из того, что отдаёт OrgonLink (объект { base58, hex } или строка). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractAddress(value: any): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value.base58 === 'string') return value.base58;
  if (typeof value.address === 'string') return value.address;
  return null;
}

export function getProviderAddress(provider: OrgonLinkProvider | null): string | null {
  if (!provider || !provider.ready) return null;
  return extractAddress(provider.defaultAddress);
}

/** Понятный текст ошибки OrgonLink для пользователя. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function describeOrgonLinkError(error: any): string {
  const code = error?.code;
  const message: string = error?.message ?? String(error ?? '');
  if (code === 4001 && /unlock/i.test(message)) return 'Разблокируйте OrgonLink и повторите подключение';
  if (code === 4001 && /timeout/i.test(message)) return 'Время ожидания подтверждения в OrgonLink истекло';
  if (code === 4001) return 'Действие отклонено в OrgonLink';
  if (code === 4100) return 'OrgonLink заблокирован или сайт не подключён';
  return message || 'Ошибка OrgonLink';
}

/** Запрашивает подключение сайта к OrgonLink и возвращает адрес. */
export async function connectOrgonLink(): Promise<string> {
  const provider = await waitForProvider();
  if (!provider) throw new OrgonLinkError('OrgonLink не найден. Установите расширение и обновите страницу');
  try {
    const result = await provider.requestAccess();
    const address = extractAddress(result) ?? getProviderAddress(provider);
    if (!address) throw new OrgonLinkError('OrgonLink не вернул адрес');
    return address;
  } catch (error) {
    if (error instanceof OrgonLinkError) throw error;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new OrgonLinkError(describeOrgonLinkError(error), (error as any)?.code);
  }
}

/**
 * Совпадает ли владелец транзакции с текущим аккаунтом OrgonLink.
 * owner_address приходит либо в base58 (o…), либо в hex (73…/41…) — сравниваем 20-байтовое тело.
 */
function isTxOwner(provider: OrgonLinkProvider, tx: OrgonTransaction): boolean | null {
  const owner: string | undefined = tx?.raw_data?.contract?.[0]?.parameter?.value?.owner_address;
  if (!owner) return null;
  const current = provider?.defaultAddress;
  if (owner.startsWith('o') || owner.startsWith('T')) return owner === extractAddress(current);
  const currentHex: string | undefined = current?.hex;
  if (!currentHex) return null;
  return owner.toLowerCase().slice(-40) === currentHex.toLowerCase().slice(-40);
}

/**
 * Подписывает транзакцию в OrgonLink (открывается окно подтверждения).
 * Проверяет, что в кошельке выбран тот же аккаунт, от имени которого собрана транзакция.
 */
export async function signWithOrgonLink(tx: OrgonTransaction, expectedAddress?: string | null): Promise<OrgonTransaction> {
  const provider = getProvider();
  if (!provider) throw new OrgonLinkError('OrgonLink не найден');
  const current = getProviderAddress(provider);
  if (!current) throw new OrgonLinkError('OrgonLink заблокирован — разблокируйте кошелёк');

  const ownerMatches = isTxOwner(provider, tx);
  if (ownerMatches === false || (ownerMatches === null && expectedAddress && expectedAddress !== current)) {
    throw new OrgonLinkError(
      `В OrgonLink выбран другой аккаунт${expectedAddress ? `. Переключитесь на ${expectedAddress}` : ''}`
    );
  }

  try {
    const signed = await provider.trx.sign(tx);
    if (!signed?.signature?.length) throw new OrgonLinkError('OrgonLink не вернул подпись');
    return signed;
  } catch (error) {
    if (error instanceof OrgonLinkError) throw error;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new OrgonLinkError(describeOrgonLinkError(error), (error as any)?.code);
  }
}

/** Общий хелпер: prepare-запрос → подпись в OrgonLink → submit-запрос. */
export async function postJson<T = unknown>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* пустой ответ */
  }
  if (!res.ok || data?.success === false) {
    const msg = data?.error || `Ошибка запроса (${res.status})`;
    throw new Error(data?.details ? `${msg}: ${data.details}` : msg);
  }
  return data as T;
}

export interface SignedFlowOptions {
  prepareUrl: string;
  prepareBody: unknown;
  submitUrl: string;
  /** Дополнительные поля для submit-запроса (кроме signedTransaction). */
  submitBody?: Record<string, unknown>;
  address: string | null;
  onStage?: (stage: 'prepare' | 'sign' | 'submit') => void;
}

export async function runSignedFlow<T = unknown>(options: SignedFlowOptions): Promise<T> {
  const { prepareUrl, prepareBody, submitUrl, submitBody = {}, address, onStage } = options;
  if (!address) throw new OrgonLinkError('Подключите OrgonLink');

  onStage?.('prepare');
  const { transaction } = await postJson<{ transaction: OrgonTransaction }>(prepareUrl, prepareBody);

  onStage?.('sign');
  const signedTransaction = await signWithOrgonLink(transaction, address);

  onStage?.('submit');
  return postJson<T>(submitUrl, { ...submitBody, signedTransaction });
}
