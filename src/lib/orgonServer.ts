/**
 * Серверные утилиты для работы с сетью Orgon без приватных ключей.
 *
 * Схема работы с OrgonLink:
 *   1. Сервер собирает НЕподписанную транзакцию (prepare-роуты).
 *   2. Браузер подписывает её в OrgonLink (window.tron.tronWeb.trx.sign).
 *   3. Сервер принимает подписанную транзакцию и транслирует её в сеть.
 *
 * Приватные ключи на сервер больше не передаются и нигде не хранятся.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { TronWeb } = require('orgonweb');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrgonWebInstance = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrgonTransaction = any;

export const FULL_HOST = process.env.NEXT_PUBLIC_FULLHOST || 'http://5.35.81.72:19667';
export const ORGONSCAN_URL = process.env.ORGONSCAN_URL || 'https://quasar.orgonscan.org';
export const NETWORK = process.env.ORGON_NETWORK || 'testnet';

/** Сколько секунд даём пользователю на подтверждение в OrgonLink. */
const SIGN_WINDOW_SECONDS = 10 * 60;

/** fee_limit по умолчанию (в SUN): 1000 ORGON на деплой, 150 ORGON на вызов. */
export const DEFAULT_DEPLOY_FEE_LIMIT = 1_000_000_000;
export const DEFAULT_CALL_FEE_LIMIT = 150_000_000;

/** Экземпляр OrgonWeb только для чтения и сборки транзакций (без ключа). */
export function getOrgonWeb(ownerAddress?: string): OrgonWebInstance {
  const orgonWeb = new TronWeb({ fullHost: FULL_HOST });
  if (ownerAddress) orgonWeb.setAddress(ownerAddress);
  return orgonWeb;
}

export function isValidAddress(address: unknown): address is string {
  if (typeof address !== 'string' || !address) return false;
  try {
    return !!getOrgonWeb().isAddress(address);
  } catch {
    return false;
  }
}

/** Ссылка на транзакцию в обозревателе. */
export function txUrl(txid: string): string {
  return `${ORGONSCAN_URL}/transaction/${txid}`;
}

/**
 * Продлевает срок жизни неподписанной транзакции, чтобы пользователь успел
 * подтвердить её в OrgonLink (по умолчанию нода даёт ~60 секунд).
 * txID пересчитывает нода. Если продлить не удалось — возвращаем исходную транзакцию.
 */
export async function withSigningWindow(tx: OrgonTransaction): Promise<OrgonTransaction> {
  if (!tx?.raw_data || !tx?.txID) {
    throw new Error(`Нода вернула некорректную транзакцию: ${errorMessage(tx?.Error ?? tx)}`);
  }
  try {
    const orgonWeb = getOrgonWeb();
    const extended = await orgonWeb.transactionBuilder.extendExpiration(
      JSON.parse(JSON.stringify(tx)),
      SIGN_WINDOW_SECONDS
    );
    if (!extended?.txID || !extended?.raw_data) return tx;
    // Служебные поля, которые нода не возвращает повторно
    if (tx.contract_address && !extended.contract_address) extended.contract_address = tx.contract_address;
    return extended;
  } catch (error) {
    console.warn('Не удалось продлить срок жизни транзакции:', errorMessage(error));
    return tx;
  }
}

/** Адрес владельца (base58) из подписанной или неподписанной транзакции. */
export function getTxOwner(tx: OrgonTransaction): string | null {
  const value = tx?.raw_data?.contract?.[0]?.parameter?.value;
  const owner = value?.owner_address;
  if (!owner) return null;
  const orgonWeb = getOrgonWeb();
  return owner.startsWith('o') || owner.startsWith('T') ? owner : orgonWeb.address.fromHex(owner);
}

export function getTxContractType(tx: OrgonTransaction): string | null {
  return tx?.raw_data?.contract?.[0]?.type ?? null;
}

/** Переводит адрес с префиксом 41 (формат TronWeb) в адрес Orgon с префиксом 73. */
export function toOrgonAddress(rawAddress: string): string {
  const orgonWeb = getOrgonWeb();
  const hex: string = orgonWeb.address.toHex(rawAddress);
  return orgonWeb.address.fromHex('73' + hex.substring(2));
}

export interface BroadcastResult {
  txid: string;
  transactionUrl: string;
}

/** Транслирует подписанную транзакцию в сеть. Бросает ошибку с понятным текстом. */
export async function broadcastSigned(signedTx: OrgonTransaction): Promise<BroadcastResult> {
  if (!signedTx?.txID || !Array.isArray(signedTx?.signature) || signedTx.signature.length === 0) {
    throw new Error('Транзакция не подписана');
  }
  const orgonWeb = getOrgonWeb();
  const receipt = await orgonWeb.trx.sendRawTransaction(signedTx);
  if (!receipt || receipt.result !== true) {
    const code = receipt?.code ? `${receipt.code}: ` : '';
    let message = receipt?.message ?? '';
    // Нода возвращает message в hex
    if (message && /^[0-9a-fA-F]+$/.test(message)) {
      try {
        message = Buffer.from(message, 'hex').toString('utf8');
      } catch {
        /* оставляем как есть */
      }
    }
    throw new Error(`Сеть отклонила транзакцию. ${code}${message}`.trim());
  }
  const txid: string = receipt.txid || receipt.transaction?.txID || signedTx.txID;
  return { txid, transactionUrl: txUrl(txid) };
}

/** Ожидает, пока транзакция попадёт в блок, и возвращает её info (или null по таймауту). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function waitForTxInfo(txid: string, timeoutMs = 60_000, intervalMs = 3_000): Promise<any | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${FULL_HOST}/wallet/gettransactioninfobyid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: txid }),
      });
      if (res.ok) {
        const info = await res.json();
        if (info && Object.keys(info).length > 0 && info.blockNumber) return info;
      }
    } catch {
      /* повторим */
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return null;
}

/**
 * Переводит десятичную сумму в целое количество минимальных единиц без потери точности.
 * "1.5" при decimals=6 → "1500000".
 */
export function toBaseUnits(amount: string | number, decimals: number): string {
  const str = String(amount).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(str)) throw new Error('Неверный формат суммы');
  const [whole, frac = ''] = str.split('.');
  if (frac.length > decimals) throw new Error(`Слишком много знаков после запятой (максимум ${decimals})`);
  const units = BigInt(whole) * BigInt(10) ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0');
  if (units <= BigInt(0)) throw new Error('Сумма должна быть больше 0');
  return units.toString();
}

/** Сериализация BigInt для JSON-ответов. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeBigInt(value: any): any {
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return value.map(serializeBigInt);
  if (value && typeof value === 'object') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: any = {};
    for (const [k, v] of Object.entries(value)) out[k] = serializeBigInt(v);
    return out;
  }
  return value;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return 'Неизвестная ошибка';
  }
}
