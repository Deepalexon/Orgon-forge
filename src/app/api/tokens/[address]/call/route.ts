import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { decryptPrivateKeyData, EncryptedPrivateKeyData } from '@/utils/crypto';
import { OrgonWebService, createOrgonWebService } from '@/utils/orgonWeb';

// Функция для конвертации BigInt в строку для JSON сериализации
function serializeBigInt(value: any): any {
  if (typeof value === 'bigint') {
    return value.toString();
  }
  
  if (Array.isArray(value)) {
    return value.map(serializeBigInt);
  }
  
  if (value && typeof value === 'object') {
    const serialized: any = {};
    for (const [key, val] of Object.entries(value)) {
      serialized[key] = serializeBigInt(val);
    }
    return serialized;
  }
  
  return value;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const resolvedParams = await params;
    const contractAddress = resolvedParams.address;
    const body = await request.json();
    const { functionName, parameters = [], functionType = 'call', password } = body;

    if (!contractAddress || !functionName) {
      return NextResponse.json(
        { error: 'Адрес контракта и название функции обязательны' },
        { status: 400 }
      );
    }

    // Ищем контракт в базе данных
    const contract = await prisma.token.findFirst({
      where: {
        tokenId: contractAddress,
        isDeployed: true
      }
    });

    if (!contract) {
      return NextResponse.json(
        { error: 'Контракт не найден' },
        { status: 404 }
      );
    }

    if (!contract.abi) {
      return NextResponse.json(
        { error: 'ABI контракта не найден' },
        { status: 404 }
      );
    }

    // Создаем сервис OrgonWeb
    const orgonWebService = createOrgonWebService('');
    const orgonweb = orgonWebService.getOrgonWeb();

    // Парсим ABI
    const abi = JSON.parse(contract.abi);

    // Создаем экземпляр контракта
    const contractInstance = await orgonweb.contract(abi, contractAddress);

    // Находим функцию в ABI
    const func = abi.find((item: any) => 
      item.type === 'function' && item.name === functionName
    );

    if (!func) {
      return NextResponse.json(
        { error: `Функция ${functionName} не найдена в ABI` },
        { status: 404 }
      );
    }

    // Проверяем тип функции
    const isViewFunction = func.stateMutability === 'view' || func.stateMutability === 'pure';
    
    if (functionType === 'send' && isViewFunction) {
      return NextResponse.json(
        { error: 'Нельзя отправить транзакцию для view/pure функции' },
        { status: 400 }
      );
    }

    if (functionType === 'call' && !isViewFunction) {
      return NextResponse.json(
        { error: 'Нельзя вызвать state-changing функцию как call' },
        { status: 400 }
      );
    }

    // Для всех функций нужен адрес, для send функций нужен приватный ключ
    const { encryptedPrivateKey } = body;
    let fromAddress = null;

    if (functionType === 'send') {
      if (!password) {
        return NextResponse.json(
          { error: 'Для отправки транзакции необходим пароль' },
          { status: 400 }
        );
      }

      if (!encryptedPrivateKey) {
        return NextResponse.json(
          { error: 'Данные кошелька не найдены' },
          { status: 400 }
        );
      }

      try {
        // Используем правильную функцию расшифровки из crypto.ts
        const privateKey = await decryptPrivateKeyData(encryptedPrivateKey, password);
        if (!privateKey) {
          return NextResponse.json(
            { error: 'Неверный пароль' },
            { status: 401 }
          );
        }

        fromAddress = orgonweb.address.fromPrivateKey(privateKey);
        
        orgonweb.setPrivateKey(privateKey);
        orgonweb.setAddress(fromAddress);
      } catch (error) {
        console.error('Ошибка расшифровки приватного ключа:', error);
        return NextResponse.json(
          { error: 'Ошибка при расшифровке приватного ключа' },
          { status: 401 }
        );
      }
    } else {
      // Для call функций нужен только адрес (без приватного ключа)
      const { fromAddress: paramAddress } = body;
      if (!paramAddress || paramAddress.trim() === '') {
        return NextResponse.json(
          { error: 'Для вызова функций необходим адрес отправителя' },
          { status: 400 }
        );
      }

      try {
        // Проверяем, что адрес валидный
        if (!orgonweb.isAddress(paramAddress)) {
          return NextResponse.json(
            { error: 'Неверный формат адреса' },
            { status: 400 }
          );
        }

        fromAddress = paramAddress;
        orgonweb.setAddress(fromAddress);
      } catch (error) {
        return NextResponse.json(
          { error: 'Ошибка установки адреса' },
          { status: 400 }
        );
      }
    }

    // Проверяем, что адрес установлен
    if (!fromAddress) {
      return NextResponse.json(
        { error: 'Адрес не установлен' },
        { status: 400 }
      );
    }

    // Вызываем функцию
    let result;
    if (functionType === 'call') {
      // Вызов функции без отправки транзакции
      result = await contractInstance[functionName](...parameters).call();
    } else {
      // Отправка транзакции
      result = await contractInstance[functionName](...parameters).send();
    }

    console.log(`🔍 Contract ${functionType}:`, {
      contractAddress,
      functionName,
      parameters,
      fromAddress,
      result
    });

    // Обрабатываем результат
    let transactionId = null;
    let returnValue = null;
    let transactionUrl = null;

    if (functionType === 'send') {
      // Для send функций получаем хеш транзакции
      if (typeof result === 'string') {
        transactionId = result;
      } else if (result && result.txid) {
        transactionId = result.txid;
      } else if (result && (result.transactionHash || result.hash)) {
        transactionId = result.transactionHash || result.hash;
      }

      // Если получили transactionId, формируем URL для просмотра транзакции
      if (transactionId) {
        transactionUrl = `https://quasar.orgonscan.org/transaction/${transactionId}`;
      }

      // Ждем 12 секунд для подтверждения транзакции
      if (transactionId) {
        await new Promise(resolve => setTimeout(resolve, 12000));

        // Проверяем статус транзакции через API
        try {
          const orgonWebService = createOrgonWebService('');
          const orgonweb = orgonWebService.getOrgonWeb();

          // Пытаемся получить информацию о транзакции
          const txInfo = await orgonweb.trx.getTransaction(transactionId);

          if (!txInfo || txInfo.ret && txInfo.ret.length > 0 && txInfo.ret[0].contractRet !== 'SUCCESS') {
            return NextResponse.json({
              success: false,
              functionName,
              functionType,
              parameters,
              transactionId,
              transactionUrl,
              message: `Транзакция ${functionName} не удалась`
            });
          }
        } catch (txError) {
          console.warn('Не удалось проверить статус транзакции:', txError);
          // Продолжаем выполнение даже если проверка не удалась
        }
      }

      return NextResponse.json({
        success: true,
        functionName,
        functionType,
        parameters,
        result: null,
        transactionId,
        transactionUrl,
        message: transactionId
          ? `Транзакция ${functionName} выполнена успешно`
          : `Транзакция ${functionName} отправлена, но не удалось получить ID транзакции`
      });
    } else {
      // Для call функций возвращаем значение
      returnValue = result;

      return NextResponse.json({
        success: true,
        functionName,
        functionType,
        parameters,
        result: serializeBigInt(returnValue),
        transactionId: null,
        transactionUrl: null,
        message: `Функция ${functionName} выполнена успешно`
      });
    }

  } catch (error) {
    console.error('Ошибка при вызове функции контракта:', error);
    return NextResponse.json(
      { 
        error: 'Ошибка при вызове функции контракта',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}