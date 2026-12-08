import { NextRequest, NextResponse } from 'next/server';
import { ApiError, assertContractInput, buildContract } from '@/lib/contractBuild';
import {
  DEFAULT_DEPLOY_FEE_LIMIT,
  errorMessage,
  getOrgonWeb,
  isValidAddress,
  withSigningWindow,
} from '@/lib/orgonServer';

/**
 * Шаг 1 деплоя ORC-20: компилирует контракт и собирает неподписанную
 * транзакцию CreateSmartContract от имени адреса из OrgonLink.
 * Ответ: { transaction } — его нужно подписать в OrgonLink и отправить в POST /api/deploy-contract.
 */
export async function POST(request: NextRequest) {
  try {
    const { contractType, params, issuer } = await request.json();

    assertContractInput(contractType, params);
    if (!isValidAddress(issuer)) {
      throw new ApiError(400, 'Подключите OrgonLink: не задан адрес эмитента');
    }

    const { abi, bytecode } = await buildContract(contractType, params);

    const orgonWeb = getOrgonWeb(issuer);
    const unsigned = await orgonWeb.transactionBuilder.createSmartContract(
      {
        abi,
        bytecode,
        callValue: 0,
        userFeePercentage: 100,
        originEnergyLimit: 10_000_000,
        feeLimit: DEFAULT_DEPLOY_FEE_LIMIT,
        name: String(params.symbol).slice(0, 32),
      },
      issuer
    );
    const transaction = await withSigningWindow(unsigned);

    return NextResponse.json({ success: true, transaction });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    return NextResponse.json(
      {
        success: false,
        error: error instanceof ApiError ? error.message : 'Не удалось подготовить транзакцию деплоя',
        details: error instanceof ApiError ? error.details : errorMessage(error),
      },
      { status }
    );
  }
}
