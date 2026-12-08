import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address } = body;

    if (!address) {
      return NextResponse.json(
        { error: 'Адрес кошелька не передан' },
        { status: 400 }
      );
    }

    // URL для Orgon API
    const orgonApiUrl = `${process.env.NEXT_PUBLIC_FULLHOST}/wallet/getaccount`;
    
    // Получаем данные аккаунта из Orgon API
    const accountResponse = await fetch(orgonApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        address: address,
        visible: true
      }),
    });

    if (!accountResponse.ok) {
      console.error('Ошибка при получении данных аккаунта:', accountResponse.status);
      return NextResponse.json(
        { error: 'Не удалось получить данные аккаунта' },
        { status: accountResponse.status }
      );
    }

    const accountData = await accountResponse.json();
    
    // Извлекаем данные из ответа
    const balance = accountData.balance || 0; // Баланс в ORGON
    
    // Энергия из frozenV2 массива
    const energyFrozen = accountData.frozenV2?.find((item: any) => item.type === 'ENERGY');
    const energy = energyFrozen?.amount || 0;
    
    // Бандвиз = 600 - free_net_usage
    const freeNetUsage = accountData.free_net_usage || 0;
    const bandwidth = Math.max(0, 600 - freeNetUsage);

    // Форматируем данные
    const result = {
      address: address,
      orgonBalance: balance,
      orgonBalanceFormatted: formatBalance(balance),
      energy: energy,
      energyFormatted: formatCompactNumber(energy),
      bandwidth: bandwidth,
      bandwidthFormatted: formatCompactNumber(bandwidth),
      frozenV2: accountData.frozenV2 || {},
      timestamp: new Date().toISOString(),
      rawData: accountData // Полные данные для отладки
    };

    return NextResponse.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Ошибка при получении данных аккаунта:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// Функция для форматирования баланса ORGON (1 ORGON = 1,000,000 SUN)
function formatBalance(balanceSun: number): string {
  const orgon = balanceSun / 1000000;
  return orgon.toString();
}

// Функция для сокращения больших чисел
function formatCompactNumber(num: number): string {
  return num.toString();
}
