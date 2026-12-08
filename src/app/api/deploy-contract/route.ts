import { NextRequest, NextResponse } from 'next/server';
import { TokenType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ApiError, assertContractInput, buildContract } from '@/lib/contractBuild';
import {
  NETWORK,
  broadcastSigned,
  errorMessage,
  getTxContractType,
  getTxOwner,
  toOrgonAddress,
  waitForTxInfo,
} from '@/lib/orgonServer';

/**
 * Шаг 2 деплоя ORC-20: принимает транзакцию, подписанную в OrgonLink,
 * сверяет bytecode с тем, что даёт шаблон, транслирует в сеть и сохраняет токен в БД.
 *
 * Тело: { signedTransaction, contractType, params }
 */
export async function POST(request: NextRequest) {
  try {
    const { signedTransaction, contractType, params } = await request.json();

    assertContractInput(contractType, params);
    if (getTxContractType(signedTransaction) !== 'CreateSmartContract') {
      throw new ApiError(400, 'Ожидалась подписанная транзакция CreateSmartContract');
    }

    const issuer = getTxOwner(signedTransaction);
    if (!issuer) throw new ApiError(400, 'В транзакции не указан адрес владельца');

    // Проверяем, что в транзакции именно тот контракт, который мы сохраним в БД
    const built = await buildContract(contractType, params);
    const txBytecode: string =
      signedTransaction.raw_data.contract[0].parameter.value?.new_contract?.bytecode ?? '';
    if (txBytecode.replace(/^0x/, '').toLowerCase() !== built.bytecode.toLowerCase()) {
      throw new ApiError(400, 'Bytecode в транзакции не совпадает с параметрами контракта');
    }

    const { txid, transactionUrl } = await broadcastSigned(signedTransaction);

    // Адрес контракта: TronWeb кладёт его в транзакцию при сборке; иначе берём из info
    let rawContractAddress: string | undefined = signedTransaction.contract_address;
    if (!rawContractAddress) {
      const info = await waitForTxInfo(txid);
      rawContractAddress = info?.contract_address;
    }
    if (!rawContractAddress) {
      throw new ApiError(
        502,
        'Транзакция отправлена, но адрес контракта пока не получен',
        `Проверьте транзакцию в обозревателе: ${transactionUrl}`
      );
    }
    const contractAddress = toOrgonAddress(rawContractAddress);

    const decimals = Number(params.decimals);
    const savedToken = await prisma.token.create({
      data: {
        name: params.name,
        symbol: params.symbol,
        type: contractType as TokenType,
        decimals,
        issuer,
        sourceCode: built.sourceCode,
        bytecode: built.bytecode,
        abi: JSON.stringify(built.abi),
        isDeployed: true,
        deployedTx: txid,
        tokenId: contractAddress, // для ORC-20 tokenId — адрес контракта
        network: NETWORK,
        totalSupply: /^\d+$/.test(String(params.initialSupply ?? '').trim())
          ? (BigInt(String(params.initialSupply).trim()) * BigInt(10) ** BigInt(decimals)).toString()
          : undefined,
        url: params.url || undefined,
      },
    });

    return NextResponse.json({
      success: true,
      deployment: {
        contractAddress,
        tokenId: contractAddress,
        transactionHash: txid,
        transactionUrl,
        network: NETWORK,
        deployer: issuer,
        timestamp: new Date().toISOString(),
      },
      token: {
        id: savedToken.id,
        name: savedToken.name,
        symbol: savedToken.symbol,
        type: savedToken.type,
        isDeployed: savedToken.isDeployed,
        deployedTx: savedToken.deployedTx,
        tokenId: savedToken.tokenId,
      },
      message: 'Контракт успешно задеплоен!',
    });
  } catch (error) {
    console.error('Ошибка деплоя контракта:', error);
    const status = error instanceof ApiError ? error.status : 500;
    return NextResponse.json(
      {
        success: false,
        error: error instanceof ApiError ? error.message : 'Ошибка деплоя контракта',
        details: error instanceof ApiError ? error.details : errorMessage(error),
      },
      { status }
    );
  }
}
