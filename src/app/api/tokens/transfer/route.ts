import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  DEFAULT_CALL_FEE_LIMIT,
  errorMessage,
  getOrgonWeb,
  isValidAddress,
  toBaseUnits,
  withSigningWindow,
} from '@/lib/orgonServer';

/**
 * Подготовка перевода токена: собирает неподписанную транзакцию.
 * Подпись — в OrgonLink, отправка — через POST /api/tx/broadcast.
 *
 * Тело: { tokenId, tokenType, fromAddress, toAddress, amount }
 * Ответ: { transaction }
 */
export async function POST(request: NextRequest) {
  try {
    const { tokenId, tokenType, fromAddress, toAddress, amount } = await request.json();

    if (!tokenId || !tokenType || !amount) {
      return NextResponse.json({ error: 'Не все обязательные поля переданы' }, { status: 400 });
    }
    if (!isValidAddress(fromAddress)) {
      return NextResponse.json({ error: 'Подключите OrgonLink: не задан адрес отправителя' }, { status: 400 });
    }
    if (!isValidAddress(toAddress)) {
      return NextResponse.json({ error: 'Неверный адрес получателя' }, { status: 400 });
    }
    if (fromAddress === toAddress) {
      return NextResponse.json({ error: 'Адрес получателя совпадает с адресом отправителя' }, { status: 400 });
    }

    const orgonWeb = getOrgonWeb(fromAddress);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let unsigned: any;

    if (tokenType === 'orc10') {
      const tokenInfo = await orgonWeb.trx.getTokenByID(String(tokenId));
      const decimals = Number(tokenInfo?.precision ?? 0);
      const units = toBaseUnits(amount, decimals);
      if (!Number.isSafeInteger(Number(units))) {
        return NextResponse.json({ error: 'Слишком большая сумма перевода' }, { status: 400 });
      }
      unsigned = await orgonWeb.transactionBuilder.sendToken(toAddress, Number(units), String(tokenId), fromAddress);
    } else if (String(tokenType).startsWith('orc20')) {
      const token = await prisma.token.findFirst({ where: { tokenId: String(tokenId), isDeployed: true } });
      if (!token) {
        return NextResponse.json({ error: 'ORC-20 токен не найден' }, { status: 404 });
      }
      const units = toBaseUnits(amount, token.decimals);
      const result = await orgonWeb.transactionBuilder.triggerSmartContract(
        String(tokenId),
        'transfer(address,uint256)',
        { feeLimit: DEFAULT_CALL_FEE_LIMIT, callValue: 0 },
        [
          { type: 'address', value: toAddress },
          { type: 'uint256', value: units },
        ],
        fromAddress
      );
      if (!result?.result?.result || !result.transaction) {
        throw new Error(result?.result?.message || 'Нода не вернула транзакцию перевода');
      }
      unsigned = result.transaction;
    } else {
      return NextResponse.json({ error: 'Неподдерживаемый тип токена' }, { status: 400 });
    }

    const transaction = await withSigningWindow(unsigned);
    return NextResponse.json({ success: true, transaction });
  } catch (error) {
    console.error('Ошибка подготовки перевода:', error);
    return NextResponse.json(
      { error: 'Не удалось подготовить перевод', details: errorMessage(error) },
      { status: 500 }
    );
  }
}
