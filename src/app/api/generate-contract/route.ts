import { NextRequest, NextResponse } from 'next/server';
import { processContractTemplate, ContractParams } from '@/utils/contractTemplate';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { contractType, params, issuer } = body;

    // Валидация обязательных полей
    if (!contractType || !params || !issuer) {
      return NextResponse.json(
        { error: 'Missing required fields: contractType, params, issuer' },
        { status: 400 }
      );
    }

    // Валидация параметров
    if (!params.name || !params.symbol || !params.decimals) {
      return NextResponse.json(
        { error: 'Invalid contract parameters' },
        { status: 400 }
      );
    }

    console.log('🔨 Генерируем код контракта...');
    console.log('📋 Тип контракта:', contractType);
    console.log('📋 Параметры:', { name: params.name, symbol: params.symbol, decimals: params.decimals });

    // Обрабатываем шаблон контракта
    const contractParams: ContractParams = {
      name: params.name,
      symbol: params.symbol,
      decimals: params.decimals,
      initialSupply: params.initialSupply,
      url: params.url
    };

    const templateResult = processContractTemplate(contractType, contractParams, true);

    if (!templateResult.success) {
      return NextResponse.json(
        { error: templateResult.error },
        { status: 404 }
      );
    }

    // Возвращаем только сгенерированный код (без компиляции и сохранения)
    return NextResponse.json({
      success: true,
      sourceCode: templateResult.template,
      contractType: contractType,
      contractName: 'TokenContract',
      parameters: {
        name: params.name,
        symbol: params.symbol,
        decimals: params.decimals,
        initialSupply: params.initialSupply,
        url: params.url
      },
      issuer: issuer,
      message: 'Код контракта готов к компиляции'
    }, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    console.error('❌ Ошибка генерации контракта:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Ошибка генерации кода контракта',
        details: error instanceof Error ? error.message : 'Неизвестная ошибка'
      },
      { status: 500 }
    );
  }
}