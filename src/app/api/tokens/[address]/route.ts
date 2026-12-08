import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;
    const contractAddress = address;

    if (!contractAddress) {
      return NextResponse.json(
        { error: 'Адрес токена обязателен' },
        { status: 400 }
      );
    }

    // Ищем токен по tokenId (адресу контракта) или по issuer в базе данных
    const token = await prisma.token.findFirst({
      where: {
        OR: [
          { tokenId: contractAddress },
          { issuer: contractAddress }
        ],
        isDeployed: true
      }
    });

    if (!token) {
      return NextResponse.json(
        { error: 'Токен не найден' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      token: {
        id: token.id,
        name: token.name,
        symbol: token.symbol,
        decimals: token.decimals,
        initialSupply: (parseInt(token.totalSupply || '0') / Math.pow(10, token.decimals)).toString(),
        contractType: token.type,
        abi: token.abi, // Возвращаем как строку
        issuer: token.issuer,
        createdAt: token.createdAt,
        totalSupply: (parseInt(token.totalSupply || '0') / Math.pow(10, token.decimals)).toString(),
        isDeployed: token.isDeployed,
        network: token.network,
        sourceCode: token.sourceCode,
        bytecode: token.bytecode
      }
    });

  } catch (error) {
    console.error('Ошибка при получении токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении токена' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;
    const contractAddress = address;
    const body = await request.json();
    const { method, parameters, userAddress } = body;

    if (!contractAddress || !method || !userAddress) {
      return NextResponse.json(
        { error: 'Отсутствуют обязательные поля' },
        { status: 400 }
      );
    }

    // Ищем токен по issuer в базе данных
    const token = await prisma.token.findFirst({
      where: {
        issuer: contractAddress,
        isDeployed: true
      }
    });

    if (!token) {
      return NextResponse.json(
        { error: 'Токен не найден' },
        { status: 404 }
      );
    }

    // Проверяем, что пользователь является issuer токена
    if (token.issuer !== userAddress) {
      return NextResponse.json(
        { error: 'У вас нет прав на вызов методов этого токена' },
        { status: 403 }
      );
    }

    // Здесь будет логика вызова метода токена через orgon-web
    // Пока возвращаем мок-данные для демонстрации
    const mockResponse = {
      success: true,
      transactionHash: `0x${Math.random().toString(16).substr(2, 64)}`,
      result: `Результат вызова метода ${method}`,
      gasUsed: Math.floor(Math.random() * 100000) + 10000
    };

    return NextResponse.json(mockResponse);

  } catch (error) {
    console.error('Ошибка при вызове метода токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при вызове метода токена' },
      { status: 500 }
    );
  }
}
