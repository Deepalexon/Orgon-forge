import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  DEFAULT_CALL_FEE_LIMIT,
  errorMessage,
  getOrgonWeb,
  isValidAddress,
  serializeBigInt,
  withSigningWindow,
} from '@/lib/orgonServer';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AbiItem = any;

function normalizeParam(type: string, value: unknown): unknown {
  if (type === 'bool') return value === true || value === 'true' || value === '1';
  if (/^u?int\d*$/.test(type)) return String(value).trim();
  return value;
}

/**
 * Вызов функции контракта.
 *
 * functionType = 'call' (view/pure): выполняется на сервере, возвращает результат.
 * functionType = 'send': сервер собирает неподписанную транзакцию и возвращает
 *   { transaction }; её нужно подписать в OrgonLink и отправить в POST /api/tx/broadcast.
 *
 * Тело: { functionName, parameters, functionType, fromAddress }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  try {
    const { address: contractAddress } = await params;
    const { functionName, parameters = [], functionType = 'call', fromAddress } = await request.json();

    if (!contractAddress || !functionName) {
      return NextResponse.json({ error: 'Адрес контракта и название функции обязательны' }, { status: 400 });
    }
    if (functionType === 'send' && !isValidAddress(fromAddress)) {
      return NextResponse.json({ error: 'Подключите OrgonLink: не задан адрес' }, { status: 400 });
    }
    // Для view-функций адрес не обязателен: если кошелёк не подключён, вызываем от имени контракта
    const callerAddress: string = isValidAddress(fromAddress) ? fromAddress : contractAddress;

    const contract = await prisma.token.findFirst({ where: { tokenId: contractAddress, isDeployed: true } });
    if (!contract) return NextResponse.json({ error: 'Контракт не найден' }, { status: 404 });
    if (!contract.abi) return NextResponse.json({ error: 'ABI контракта не найден' }, { status: 404 });

    const abi: AbiItem[] = JSON.parse(contract.abi);
    const func = abi.find((item) => item.type === 'function' && item.name === functionName);
    if (!func) {
      return NextResponse.json({ error: `Функция ${functionName} не найдена в ABI` }, { status: 404 });
    }

    const isViewFunction = func.stateMutability === 'view' || func.stateMutability === 'pure' || func.constant === true;
    if (functionType === 'send' && isViewFunction) {
      return NextResponse.json({ error: 'Нельзя отправить транзакцию для view/pure функции' }, { status: 400 });
    }
    if (functionType === 'call' && !isViewFunction) {
      return NextResponse.json({ error: 'Нельзя вызвать state-changing функцию как call' }, { status: 400 });
    }

    const inputs: AbiItem[] = func.inputs ?? [];
    if (!Array.isArray(parameters) || parameters.length !== inputs.length) {
      return NextResponse.json(
        { error: `Функция ${functionName} ожидает ${inputs.length} параметр(ов)` },
        { status: 400 }
      );
    }

    const orgonWeb = getOrgonWeb(callerAddress);

    if (functionType === 'call') {
      const instance = await orgonWeb.contract(abi, contractAddress);
      const result = await instance[functionName](...parameters).call();
      return NextResponse.json({
        success: true,
        functionName,
        functionType,
        parameters,
        result: serializeBigInt(result),
        transactionId: null,
        transactionUrl: null,
        message: `Функция ${functionName} выполнена успешно`,
      });
    }

    // send: собираем неподписанную транзакцию для OrgonLink
    const selector = `${functionName}(${inputs.map((i) => i.type).join(',')})`;
    const typedParams = inputs.map((input, idx) => ({
      type: input.type,
      value: normalizeParam(input.type, parameters[idx]),
    }));

    const built = await orgonWeb.transactionBuilder.triggerSmartContract(
      contractAddress,
      selector,
      { feeLimit: DEFAULT_CALL_FEE_LIMIT, callValue: 0 },
      typedParams,
      callerAddress
    );
    if (!built?.result?.result || !built.transaction) {
      throw new Error(built?.result?.message || 'Нода не вернула транзакцию');
    }

    const transaction = await withSigningWindow(built.transaction);
    return NextResponse.json({ success: true, functionName, functionType, transaction });
  } catch (error) {
    console.error('Ошибка при вызове функции контракта:', error);
    return NextResponse.json(
      { error: 'Ошибка при вызове функции контракта', details: errorMessage(error) },
      { status: 500 }
    );
  }
}
