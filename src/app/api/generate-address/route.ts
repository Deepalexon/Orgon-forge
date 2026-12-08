import { NextRequest, NextResponse } from 'next/server';
import { OrgonWebService } from '@/utils/orgonWeb';

export async function POST(request: NextRequest) {
  try {
    const { privateKey } = await request.json();

    // Валидация приватного ключа
    if (!privateKey || typeof privateKey !== 'string') {
      return NextResponse.json(
        { error: 'Приватный ключ обязателен' },
        { status: 400 }
      );
    }

    // Валидация формата приватного ключа
    if (!OrgonWebService.validatePrivateKey(privateKey)) {
      return NextResponse.json(
        { error: 'Приватный ключ должен содержать 64 символа в hex формате' },
        { status: 400 }
      );
    }

    // Генерируем адрес из приватного ключа
    const address = OrgonWebService.getAddressFromPrivateKey(privateKey);

    return NextResponse.json({ address });

  } catch (error) {
    console.error('Ошибка при генерации адреса:', error);
    return NextResponse.json(
      { error: 'Ошибка при генерации адреса' },
      { status: 500 }
    );
  }
}
