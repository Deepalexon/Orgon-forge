/**
 * Обёртка над OrgonWeb для read-only запросов к сети.
 *
 * Начиная с версии для OrgonLink сервер не работает с приватными ключами:
 * сборка транзакций — в src/lib/orgonServer.ts, подпись — в OrgonLink.
 */
import { getOrgonWeb, OrgonWebInstance } from '@/lib/orgonServer';

export class OrgonWebService {
  public orgonWeb: OrgonWebInstance;

  constructor(ownerAddress?: string) {
    this.orgonWeb = getOrgonWeb(ownerAddress);
  }

  /** Проверить подключение к сети */
  async checkConnection(): Promise<boolean> {
    try {
      const nodeInfo = await this.orgonWeb.trx.getNodeInfo();
      return !!nodeInfo;
    } catch (error) {
      console.error('Ошибка подключения к сети:', error);
      return false;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getTransactionInfo(txHash: string): Promise<any> {
    return this.orgonWeb.trx.getTransactionInfo(txHash);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getContractInfo(contractAddress: string): Promise<any> {
    return this.orgonWeb.trx.getContract(contractAddress);
  }

  getOrgonWeb(): OrgonWebInstance {
    return this.orgonWeb;
  }
}

/**
 * Экземпляр сервиса без приватного ключа.
 * Аргумент оставлен для совместимости со старыми вызовами и игнорируется.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function createOrgonWebService(_legacyPrivateKey?: string): OrgonWebService {
  return new OrgonWebService();
}
