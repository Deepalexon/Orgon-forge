import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress, tokenId } = body;

    if (!userAddress || !tokenId) {
      return NextResponse.json(
        { error: 'Адрес пользователя и ID токена обязательны' },
        { status: 400 }
      );
    }

    // Проверяем, существует ли токен по символу (так как теперь используем имя токена как идентификатор)
    const token = await prisma.token.findFirst({
      where: {
        OR: [
          { symbol: tokenId }, // Ищем по символу
          { name: tokenId },   // Или по имени
          { tokenId: tokenId },
          { id: tokenId }
        ]
      }
    });

    if (!token) {
      return NextResponse.json(
        { error: 'Токен не найден' },
        { status: 404 }
      );
    }

    // Проверяем, не добавлен ли уже этот токен пользователю
    const existingUserToken = await prisma.userToken.findUnique({
      where: {
        userAddress_tokenId: {
          userAddress: userAddress,
          tokenId: token.id
        }
      }
    });

    if (existingUserToken) {
      return NextResponse.json(
        { error: 'Токен уже добавлен в ваш список' },
        { status: 409 }
      );
    }

    // Добавляем связь пользователя с токеном
    const userToken = await prisma.userToken.create({
      data: {
        userAddress: userAddress,
        tokenId: token.id
      },
      include: {
        token: true
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Токен успешно добавлен',
      token: {
        id: userToken.token.tokenId || userToken.token.id,
        name: userToken.token.name,
        symbol: userToken.token.symbol,
        type: userToken.token.type,
        decimals: userToken.token.decimals,
        totalSupply: (parseInt(userToken.token.totalSupply || '0') / Math.pow(10, userToken.token.decimals)).toString(),
        issuer: userToken.token.issuer
      }
    });

  } catch (error) {
    console.error('Ошибка при добавлении токена:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
