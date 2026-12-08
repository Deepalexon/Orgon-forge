import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { enrichInputsWithMetadata } from '@/utils/contractMetadata';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const resolvedParams = await params;
    const contractAddress = resolvedParams.address;

    if (!contractAddress) {
      return NextResponse.json(
        { error: 'Адрес контракта обязателен' },
        { status: 400 }
      );
    }

    // Ищем контракт в базе данных
    const contract = await prisma.token.findFirst({
      where: {
        tokenId: contractAddress,
        isDeployed: true
      }
    });

    if (!contract) {
      return NextResponse.json(
        { error: 'Контракт не найден' },
        { status: 404 }
      );
    }

    if (!contract.abi) {
      return NextResponse.json(
        { error: 'ABI контракта не найден' },
        { status: 404 }
      );
    }

    // Парсим ABI
    const abi = JSON.parse(contract.abi);

    // Извлекаем функции из ABI и обогащаем метаданными
    const functions = abi
      .filter((item: any) => item.type === 'function')
      .map((func: any) => ({
        name: func.name,
        type: func.stateMutability === 'view' || func.stateMutability === 'pure' ? 'call' : 'send',
        inputs: enrichInputsWithMetadata(func.name, func.inputs || []),
        outputs: func.outputs || [],
        stateMutability: func.stateMutability,
        payable: func.payable || false
      }));

    // Разделяем функции на call и send
    const callFunctions = functions.filter((func: any) => func.type === 'call');
    const sendFunctions = functions.filter((func: any) => func.type === 'send');

    return NextResponse.json({
      success: true,
      contractAddress,
      contractName: contract.name,
      contractSymbol: contract.symbol,
      functions: {
        call: callFunctions,
        send: sendFunctions
      }
    });

  } catch (error) {
    console.error('Ошибка при получении функций контракта:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении функций контракта' },
      { status: 500 }
    );
  }
}
