import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress } = body;

    if (!userAddress) {
      return NextResponse.json(
        { error: 'Адрес пользователя не передан' },
        { status: 400 }
      );
    }

    // Получаем токены пользователя из базы данных (добавленные)
    const userTokens = await prisma.userToken.findMany({
      where: {
        userAddress: userAddress
      },
      include: {
        token: true
      }
    });

    // Получаем токены, созданные пользователем (даже если не добавлены в UserToken)
    const createdTokens = await prisma.token.findMany({
      where: {
        issuer: userAddress
      }
    });

    // Объединяем и убираем дубликаты
    const allTokens = new Map();
    
    // Добавляем созданные токены
    createdTokens.forEach((token: any) => {
      allTokens.set(token.id, {
        name: token.name,
        symbol: token.symbol,
        type: token.type,
        address: token.type?.startsWith('orc20') ? token.tokenId : token.tokenId, // Для ORC-20 используем tokenId как адрес контракта
        decimals: token.decimals,
        totalSupply: token.totalSupply ? (parseInt(token.totalSupply) / Math.pow(10, token.decimals)).toString() : '0', // Конвертируем из БД в отображаемое значение
        issuer: token.issuer, // Создатель токена
        isOwned: true // Созданные пользователем токены
      });
    });

    // Добавляем добавленные токены (не созданные пользователем)
    userTokens.forEach((userToken: any) => {
      if (!allTokens.has(userToken.token.id)) {
        allTokens.set(userToken.token.id, {
          name: userToken.token.name,
          symbol: userToken.token.symbol,
          type: userToken.token.type,
          address: userToken.token.type?.startsWith('orc20') ? userToken.token.tokenId : userToken.token.tokenId, // Для ORC-20 используем tokenId как адрес контракта
          decimals: userToken.token.decimals,
          totalSupply: userToken.token.totalSupply ? (parseInt(userToken.token.totalSupply) / Math.pow(10, userToken.token.decimals)).toString() : '0', // Конвертируем из БД в отображаемое значение
          issuer: userToken.token.issuer, // Создатель токена
          isOwned: false // Добавленные токены
        });
      }
    });

    const formattedTokens = Array.from(allTokens.values());

    return NextResponse.json({
      success: true,
      tokens: formattedTokens
    });

  } catch (error) {
    console.error('Ошибка при получении токенов пользователя:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
