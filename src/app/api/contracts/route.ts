import { NextRequest, NextResponse } from 'next/server';
import { TokenType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      tokenType,
      params,
      sourceCode,
      abi,
      bytecode,
      issuer
    }: {
      tokenType: TokenType;
      params: {
        name: string;
        symbol: string;
        decimals: number;
        initialSupply: string;
      };
      sourceCode: string;
      abi: string;
      bytecode?: string;
      issuer: string;
    } = body;

    // Валидация обязательных полей
    if (!tokenType || !params || !sourceCode || !abi || !issuer) {
      return NextResponse.json(
        { error: 'Отсутствуют обязательные поля' },
        { status: 400 }
      );
    }

    // Создаем токен в базе данных
    const token = await prisma.token.create({
      data: {
        name: params.name,
        symbol: params.symbol,
        type: tokenType,
        decimals: params.decimals,
        totalSupply: (parseInt(params.initialSupply) * Math.pow(10, params.decimals)).toString(),
        sourceCode: sourceCode,
        abi: abi,
        bytecode: bytecode || null,
        issuer: issuer,
        isDeployed: false,
        network: 'testnet'
      },
    });

    return NextResponse.json({
      success: true,
      token: token
    });

  } catch (error) {
    console.error('Ошибка при сохранении токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при сохранении токена' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const issuer = searchParams.get('issuer');
    const tokenType = searchParams.get('tokenType');

    // Построение фильтра
    const where: any = {};
    if (issuer) {
      where.issuer = issuer;
    }
    if (tokenType) {
      where.type = tokenType as TokenType;
    }

    const tokens = await prisma.token.findMany({
      where: where,
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Конвертируем totalSupply для отображения (делим на 10^decimals)
    const formattedTokens = tokens.map((token: any) => ({
      ...token,
      totalSupply: token.totalSupply ? (parseInt(token.totalSupply) / Math.pow(10, token.decimals)).toString() : '0',
      initialSupply: token.totalSupply ? (parseInt(token.totalSupply) / Math.pow(10, token.decimals)).toString() : '0'
    }));

    return NextResponse.json({
      success: true,
      tokens: formattedTokens
    });

  } catch (error) {
    console.error('Ошибка при получении токенов:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении токенов' },
      { status: 500 }
    );
  }
}
