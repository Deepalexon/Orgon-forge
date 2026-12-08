import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tokenId } = await params;

    if (!tokenId) {
      return NextResponse.json(
        { error: 'ID токена обязателен' },
        { status: 400 }
      );
    }

    const token = await prisma.token.findUnique({
      where: {
        id: tokenId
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
      token: token
    });

  } catch (error) {
    console.error('Ошибка при получении токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении токена' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tokenId } = await params;
    const body = await request.json();

    const updateData: any = {};

    // Обновляем только те поля, которые переданы
    if (body.name !== undefined) updateData.name = body.name;
    if (body.symbol !== undefined) updateData.symbol = body.symbol;
    if (body.decimals !== undefined) updateData.decimals = body.decimals;
    if (body.totalSupply !== undefined) updateData.totalSupply = body.totalSupply;
    if (body.sourceCode !== undefined) updateData.sourceCode = body.sourceCode;
    if (body.abi !== undefined) updateData.abi = body.abi;
    if (body.bytecode !== undefined) updateData.bytecode = body.bytecode;
    if (body.isDeployed !== undefined) updateData.isDeployed = body.isDeployed;
    if (body.deployedTx !== undefined) updateData.deployedTx = body.deployedTx;
    if (body.network !== undefined) updateData.network = body.network;

    const token = await prisma.token.update({
      where: {
        id: tokenId
      },
      data: updateData
    });

    return NextResponse.json({
      success: true,
      token: token
    });

  } catch (error) {
    console.error('Ошибка при обновлении токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при обновлении токена' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tokenId } = await params;

    if (!tokenId) {
      return NextResponse.json(
        { error: 'ID токена обязателен' },
        { status: 400 }
      );
    }

    await prisma.token.delete({
      where: {
        id: tokenId
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Токен удален'
    });

  } catch (error) {
    console.error('Ошибка при удалении токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при удалении токена' },
      { status: 500 }
    );
  }
}
