import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { tokenId, tokenType } = body;

    console.log('🔍 Получен запрос на проверку статуса:', { body, tokenId, tokenType });

    if (!tokenId || !tokenType) {
      console.error('🔍 Отсутствуют обязательные параметры:', { tokenId, tokenType });
      return NextResponse.json(
        { success: false, error: 'Не указан ID токена или тип токена' },
        { status: 400 }
      );
    }

    console.log('🔍 Проверяем статус токена:', { tokenId, tokenType });

    // Получаем API ключ из переменных окружения
    const apiKey = process.env.GATE_API_KEY;
    if (!apiKey) {
      console.error('🔍 GATE_API_KEY не найден в переменных окружения');
      return NextResponse.json(
        { success: false, error: 'API ключ не настроен' },
        { status: 500 }
      );
    }

    const baseUrl = 'https://quasargate.orgon.space/v1';

    try {
      // Делаем запрос к Gate API для проверки статуса токена
      const requestUrl = `${baseUrl}/assets/${tokenId}`;
      console.log('🔍 Делаем запрос к Gate API:', requestUrl);
      console.log('🔍 Заголовки запроса:', {
        'Authorization': `Bearer ${apiKey?.substring(0, 10)}...`,
        'Content-Type': 'application/json'
      });

      const response = await fetch(requestUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('🔍 Статус ответа Gate API:', response.status);
      console.log('🔍 Заголовки ответа:', Object.fromEntries(response.headers.entries()));

      if (response.ok) {
        const data = await response.json();
        console.log('🔍 Полные данные токена из Gate API:', JSON.stringify(data, null, 2));

        // Проверяем, что токен найден в блокчейне
        // Для orc10 и orc20 данные находятся в data.data[0]
        if (data && data.data && data.data.length > 0 && data.data[0]) {
          const tokenData = data.data[0];
          console.log('🔍 Найден токен в блокчейне:', tokenData);

          return NextResponse.json({
            success: true,
            token: {
              id: tokenData.id,
              name: tokenData.name,
              symbol: tokenData.symbol,
              decimals: tokenData.decimals,
              type: tokenData.type,
              issuer_address: tokenData.issuer_address,
              owner_address: tokenData.owner_address,
              total_supply: tokenData.total_supply,
              status: 'created',
              isDeployed: true,
              // Добавляем дополнительные поля для orc20
              ...(tokenData.abi && { abi: tokenData.abi }),
              ...(tokenData.bytecode && { bytecode: tokenData.bytecode })
            }
          });
        } else {
          console.log('🔍 Токен не найден в блокчейне или data.data[0] пустой');
          return NextResponse.json({
            success: false,
            error: 'Токен не найден в блокчейне'
          });
        }
      } else if (response.status === 404) {
        // Токен не найден - вероятно отменен или еще не создан
        console.log('🔍 Токен не найден в Gate API (404)');
        return NextResponse.json({
          success: false,
          error: 'Токен не найден'
        });
      } else {
        // Другие ошибки API
        const errorText = await response.text();
        console.error('🔍 Ошибка Gate API:', response.status, response.statusText);
        console.error('🔍 Тело ошибки:', errorText);
        return NextResponse.json({
          success: false,
          error: `Ошибка API: ${response.status} - ${response.statusText}`,
          details: errorText
        });
      }
    } catch (apiError) {
      console.error('🔍 Ошибка при запросе к Gate API:', apiError);
      return NextResponse.json({
        success: false,
        error: 'Ошибка при подключении к Gate API'
      });
    }

  } catch (error) {
    console.error('🔍 Ошибка при проверке статуса токена:', error);
    return NextResponse.json(
      { success: false, error: 'Внутренняя ошибка сервера' },
      { status: 500 }
    );
  }
}
