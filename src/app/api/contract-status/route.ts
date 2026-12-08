import { NextRequest, NextResponse } from 'next/server';
import { createOrgonWebService } from '@/utils/orgonWeb';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const txHash = searchParams.get('txHash');
    const contractAddress = searchParams.get('contractAddress');
    const privateKey = searchParams.get('privateKey');

    if (!privateKey) {
      return NextResponse.json(
        { error: 'Private key is required' },
        { status: 400 }
      );
    }

    if (!txHash && !contractAddress) {
      return NextResponse.json(
        { error: 'Either transaction hash or contract address is required' },
        { status: 400 }
      );
    }

    const orgonWebService = createOrgonWebService(privateKey);

    // Проверяем подключение к сети
    const isConnected = await orgonWebService.checkConnection();
    if (!isConnected) {
      return NextResponse.json(
        { error: 'Ошибка подключения к сети Orgon' },
        { status: 500 }
      );
    }

    let result: any = {};

    // Получаем информацию о транзакции, если передан txHash
    if (txHash) {
      try {
        const txInfo = await orgonWebService.getTransactionInfo(txHash);
        result.transaction = {
          hash: txHash,
          confirmed: txInfo?.receipt?.result === 'SUCCESS',
          blockNumber: txInfo?.blockNumber,
          energyUsed: txInfo?.receipt?.energy_used,
          energyFee: txInfo?.receipt?.energy_fee,
          netFee: txInfo?.receipt?.net_fee,
          contractAddress: txInfo?.contract_address
        };
      } catch (error) {
        console.error('Ошибка получения информации о транзакции:', error);
        result.transaction = {
          hash: txHash,
          error: 'Не удалось получить информацию о транзакции'
        };
      }
    }

    // Получаем информацию о контракте, если передан contractAddress
    if (contractAddress) {
      try {
        const contractInfo = await orgonWebService.getContractInfo(contractAddress);
        result.contract = {
          address: contractAddress,
          exists: !!contractInfo,
          bytecode: contractInfo?.bytecode,
          name: contractInfo?.contract_name,
          compilerVersion: contractInfo?.compiler_version
        };
      } catch (error) {
        console.error('Ошибка получения информации о контракте:', error);
        result.contract = {
          address: contractAddress,
          error: 'Не удалось получить информацию о контракте'
        };
      }
    }

    return NextResponse.json({
      success: true,
      result: result
    });

  } catch (error) {
    console.error('❌ Ошибка получения статуса контракта:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Ошибка получения статуса контракта',
        details: error instanceof Error ? error.message : 'Неизвестная ошибка'
      },
      { status: 500 }
    );
  }
}
