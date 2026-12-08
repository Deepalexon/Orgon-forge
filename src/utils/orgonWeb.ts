const { TronWeb } = require('orgonweb');

// Типизация для OrgonWeb
type OrgonWebType = any;

export interface OrgonWebConfig {
  fullHost: string;
  privateKey: string;
}

export interface ContractDeploymentParams {
  abi: any[];
  bytecode: string;
  callValue?: number;
  userFeePercentage?: number;
  feeLimit?: number;
  constructorParams?: any[];
}

export interface DeploymentResult {
  success: boolean;
  contractAddress?: string;
  transactionHash?: string;
  receipt?: any;
  error?: string;
}

export class OrgonWebService {
  public orgonWeb: OrgonWebType;
  private config: OrgonWebConfig;

  constructor(config: OrgonWebConfig) {
    this.config = config;
    this.orgonWeb = new TronWeb({
      fullHost: config.fullHost,
      privateKey: config.privateKey
    });
  }

  /**
   * Получить адрес кошелька
   */
  getAddress(): string {
    return this.orgonWeb.defaultAddress.base58;
  }

  /**
   * Получить адрес из приватного ключа
   */
  static getAddressFromPrivateKey(privateKey: string): string {
    const fullHost = process.env.NEXT_PUBLIC_FULLHOST || 'http://5.35.81.72:19667';

    const orgonWeb = new TronWeb({
      fullHost: fullHost,
      privateKey: privateKey
    });

    return orgonWeb.address.fromPrivateKey(privateKey);
  }


  /**
   * Проверить подключение к сети
   */
  async checkConnection(): Promise<boolean> {
    try {
      const nodeInfo = await this.orgonWeb.trx.getNodeInfo();
      return !!nodeInfo;
    } catch (error) {
      console.error('Ошибка подключения к сети:', error);
      return false;
    }
  }

  /**
   * Валидация приватного ключа
   */
  static validatePrivateKey(privateKey: string): boolean {
    // Убираем префикс 0x если есть
    const cleanKey = privateKey.startsWith('0x') ? privateKey.slice(2) : privateKey;
    return cleanKey.length === 64 && /^[0-9a-fA-F]+$/.test(cleanKey);
  }

  /**
   * Загрузка смарт-контракта
   */
  async deployContract(params: ContractDeploymentParams): Promise<DeploymentResult> {
    try {
      console.log('🚀 Начинаем Загрузка смарт-контракта...');
      console.log('📍 Адрес деплоера:', this.getAddress());
      console.log('🔗 Сеть:', this.config.fullHost);

      // Проверяем подключение к сети
      const isConnected = await this.checkConnection();
      if (!isConnected) {
        throw new Error('Нет подключения к сети Orgon');
      }

      // Пропускаем проверку баланса - не критично для деплоя

      // Создаем транзакцию для деплоя контракта
      console.log('📝 Создание транзакции деплоя...');
      console.log('📋 Параметры деплоя:', {
        abiLength: params.abi?.length || 0,
        bytecodeLength: params.bytecode?.length || 0,
        callValue: params.callValue || 0,
        userFeePercentage: params.userFeePercentage || 100,
        feeLimit: params.feeLimit || 1000000000,
        constructorParams: params.constructorParams || []
      });
      
      const tx = await this.orgonWeb.transactionBuilder.createSmartContract(
        {
          abi: params.abi,
          bytecode: params.bytecode,
          callValue: params.callValue || 0,
          userFeePercentage: params.userFeePercentage || 100,
          feeLimit: params.feeLimit || 1000000000,
          constructorParams: params.constructorParams || []
        },
        this.getAddress()
      );

      console.log('✅ Транзакция создана:', tx.txID);

      // Подписываем транзакцию
      console.log('🔐 Подписание транзакции...');
      const signedTx = await this.orgonWeb.trx.sign(tx);
      console.log('✅ Транзакция подписана');

      // Отправляем транзакцию
      console.log('📤 Отправка транзакции в сеть...');
      const receipt = await this.orgonWeb.trx.sendRawTransaction(signedTx);
      console.log('📊 Результат отправки:', receipt);

      // Проверяем результат
      if (!receipt || receipt.result !== true) {
        throw new Error(`Транзакция не выполнена успешно. Результат: ${receipt?.result || 'undefined'}`);
      }

      // Получаем адрес контракта
      const rawContractAddress = receipt.transaction?.contract_address;
      if (!rawContractAddress) {
        throw new Error('Не удалось получить адрес контракта');
      }

      // Конвертируем адрес контракта из TRON формата (префикс 41) в Orgon формат (префикс 73)
      const tronHex = this.orgonWeb.address.toHex(rawContractAddress);
      const orgonHex = '73' + tronHex.substring(2); // Заменяем префикс 41 на 73
      const contractAddress = this.orgonWeb.address.fromHex(orgonHex);

      console.log('🎉 Контракт успешно задеплоен!');
      console.log('📍 Raw contract address (TRON):', rawContractAddress);
      console.log('📍 Contract address (Orgon):', contractAddress);
      console.log('🔗 Хеш транзакции:', receipt.txid);

      return {
        success: true,
        contractAddress: contractAddress,
        transactionHash: receipt.txid,
        receipt: receipt
      };

    } catch (error) {
      console.error('❌ Ошибка при деплое контракта:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Неизвестная ошибка'
      };
    }
  }

  /**
   * Получить информацию о транзакции
   */
  async getTransactionInfo(txHash: string): Promise<any> {
    try {
      return await this.orgonWeb.trx.getTransactionInfo(txHash);
    } catch (error) {
      console.error('Ошибка получения информации о транзакции:', error);
      throw error;
    }
  }

  /**
   * Получить информацию о контракте
   */
  async getContractInfo(contractAddress: string): Promise<any> {
    try {
      return await this.orgonWeb.trx.getContract(contractAddress);
    } catch (error) {
      console.error('Ошибка получения информации о контракте:', error);
      throw error;
    }
  }

  /**
   * Вызвать метод контракта
   */
  async callContract(contractAddress: string, functionSelector: string, parameters: any[] = []): Promise<any> {
    try {
      return await this.orgonWeb.transactionBuilder.triggerSmartContract(
        contractAddress,
        functionSelector,
        {},
        parameters,
        this.getAddress()
      );
    } catch (error) {
      console.error('Ошибка вызова контракта:', error);
      throw error;
    }
  }

  /**
   * Получить экземпляр OrgonWeb
   */
  getOrgonWeb(): OrgonWebType {
    return this.orgonWeb;
  }
}

/**
 * Создать экземпляр OrgonWebService с настройками по умолчанию
 */
export function createOrgonWebService(privateKey: string): OrgonWebService {
  const fullHost = process.env.NEXT_PUBLIC_FULLHOST || 'http://5.35.81.72:19667';
  
  return new OrgonWebService({
    fullHost: fullHost,
    privateKey: privateKey
  });
}

/**
 * Валидация параметров деплоя
 */
export function validateDeploymentParams(params: any): { isValid: boolean; error?: string } {
  if (!params.abi || !Array.isArray(params.abi)) {
    return { isValid: false, error: 'ABI должен быть массивом' };
  }

  if (!params.bytecode || typeof params.bytecode !== 'string') {
    return { isValid: false, error: 'Bytecode должен быть строкой' };
  }

  if (params.callValue && (typeof params.callValue !== 'number' || params.callValue < 0)) {
    return { isValid: false, error: 'callValue должен быть неотрицательным числом' };
  }

  if (params.userFeePercentage && (params.userFeePercentage < 0 || params.userFeePercentage > 30)) {
    return { isValid: false, error: 'userFeePercentage должен быть от 0 до 30' };
  }

  if (params.feeLimit && (typeof params.feeLimit !== 'number' || params.feeLimit <= 0)) {
    return { isValid: false, error: 'feeLimit должен быть положительным числом' };
  }

  return { isValid: true };
}
