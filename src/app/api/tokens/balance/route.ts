import { NextRequest, NextResponse } from 'next/server';
import { OrgonWebService, createOrgonWebService } from '@/utils/orgonWeb';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { contractAddress, userAddress, tokenType } = body;

    console.log('🔍 API Token Balance: Получен запрос баланса:', { contractAddress, userAddress, tokenType });

    if (!contractAddress || !userAddress) {
      return NextResponse.json(
        { error: 'Адрес контракта и адрес пользователя обязательны' },
        { status: 400 }
      );
    }

    // Для ORC-20 токенов
    if (tokenType?.startsWith('orc20')) {
      try {
        // Создаем сервис OrgonWeb для работы с блокчейном
        const orgonWebService = createOrgonWebService('');
        const orgonweb = orgonWebService.getOrgonWeb();

        // Устанавливаем адрес для вызовов контракта
        orgonweb.setAddress(userAddress);

        console.log('🔍 API Token Balance: Инициализация TronWeb:', {
          fullHost: process.env.NEXT_PUBLIC_FULLHOST,
          contractAddress,
          userAddress
        });

        // Импортируем prisma для работы с базой данных
        const { prisma } = await import('@/lib/prisma');

        // Ищем контракт в базе данных по tokenId (адресу контракта)
        const contract = await prisma.token.findFirst({
          where: {
            tokenId: contractAddress,
            isDeployed: true
          }
        });

        if (!contract) {
          return NextResponse.json(
            { error: 'ORC-20 токен не найден' },
            { status: 404 }
          );
        }

        // Получаем ABI контракта
        if (!contract.abi) {
          return NextResponse.json(
            { error: 'ABI контракта не найден' },
            { status: 404 }
          );
        }

        const abi = JSON.parse(contract.abi);

        // Создаем экземпляр контракта
        console.log('🔍 API Token Balance: Создаем экземпляр контракта:', {
          abiLength: abi.length,
          contractAddress,
          abiKeys: abi.map((item: any) => item.name)
        });

        const contractInstance = await orgonweb.contract(abi, contractAddress);

        console.log('🔍 API Token Balance: Экземпляр контракта создан, получаем баланс для:', userAddress);

        // Получаем баланс пользователя
        const balanceResult = await contractInstance.balanceOf(userAddress).call();
        
        // Конвертируем баланс с учетом decimals
        const rawBalance = parseInt(balanceResult.toString());
        const balanceInTokens = rawBalance / Math.pow(10, contract.decimals);

        console.log('🔍 API Token Balance: Баланс ORC-20 токена:', {
          rawBalance,
          decimals: contract.decimals,
          balanceInTokens
        });

        return NextResponse.json({
          success: true,
          balance: balanceInTokens,
          rawBalance: rawBalance.toString(),
          decimals: contract.decimals
        });

      } catch (error) {
        console.error('🔍 API Token Balance: Ошибка при получении баланса ORC-20 токена:', error);
        return NextResponse.json(
          { error: 'Ошибка при получении баланса ORC-20 токена', details: error instanceof Error ? error.message : 'Unknown error' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Неподдерживаемый тип токена' },
      { status: 400 }
    );

  } catch (error) {
    console.error('🔍 API Token Balance: Ошибка при получении баланса токена:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
