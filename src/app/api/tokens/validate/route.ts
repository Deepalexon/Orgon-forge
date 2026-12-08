import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { contractAddress, userAddress } = body;

    if (!contractAddress || !userAddress) {
      return NextResponse.json(
        { error: 'Отсутствуют обязательные поля: contractAddress, userAddress' },
        { status: 400 }
      );
    }

    // Ищем токен по адресу (issuer) в базе данных
    const token = await prisma.token.findFirst({
      where: {
        issuer: contractAddress,
        isDeployed: true
      }
    });

    if (!token) {
      return NextResponse.json({
        valid: false,
        message: 'Токен не найден или не развернут'
      });
    }

    // Проверяем, что issuer совпадает с адресом пользователя
    if (token.issuer !== userAddress) {
      return NextResponse.json({
        valid: false,
        message: 'Вы не являетесь issuer этого токена'
      });
    }

    return NextResponse.json({
      valid: true,
      contract: {
        id: token.id,
        name: token.name,
        symbol: token.symbol,
        decimals: token.decimals,
        initialSupply: (parseInt(token.totalSupply || '0') / Math.pow(10, token.decimals)).toString(),
        contractType: token.type,
        abi: JSON.parse(token.abi || '[]'),
        issuer: token.issuer,
        createdAt: token.createdAt
      }
    });

  } catch (error) {
    console.error('Ошибка при валидации токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при валидации токена' },
      { status: 500 }
    );
  }
}
