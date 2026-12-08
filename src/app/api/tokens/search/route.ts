import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, searchType } = body;

    if (!query || query.trim().length === 0) {
      return NextResponse.json(
        { error: 'Поисковый запрос не может быть пустым' },
        { status: 400 }
      );
    }

    const searchQuery = query.trim();

    let whereCondition: any;

    // Всегда используем общий поиск по всем полям (упрощенная версия)
    whereCondition = {
      OR: [
        { name: { contains: searchQuery, mode: 'insensitive' } },
        { symbol: { contains: searchQuery, mode: 'insensitive' } },
        //{ tokenId: { contains: searchQuery, mode: 'insensitive' } },
        { issuer: { contains: searchQuery, mode: 'insensitive' } }
      ]
    };

    // Выполняем поиск токенов
    const tokens = await prisma.token.findMany({
      where: whereCondition,
      take: 50, // Ограничиваем количество результатов
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Форматируем данные для фронтенда
    const formattedTokens = tokens.map((token: any) => ({
      name: token.name,
      symbol: token.symbol,
      type: token.type,
      decimals: token.decimals,
      totalSupply: (parseInt(token.totalSupply || '0') / Math.pow(10, token.decimals)).toString(),
      issuer: token.issuer,
      createdAt: token.createdAt
    }));

    return NextResponse.json({
      success: true,
      tokens: formattedTokens,
      count: formattedTokens.length
    });

  } catch (error) {
    console.error('Ошибка при поиске токенов:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
