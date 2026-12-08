import { NextRequest, NextResponse } from 'next/server';
import {decryptPrivateKeyData} from "@/utils/crypto";
import { OrgonWebService, createOrgonWebService } from '@/utils/orgonWeb';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      tokenId,
      tokenType,
      fromAddress,
      toAddress,
      amount,
      encryptedPrivateKey,
      password
    } = body;

    // Валидация входных данных
    if (!tokenId || !tokenType || !fromAddress || !toAddress || !amount || !encryptedPrivateKey || !password) {
      return NextResponse.json(
        { error: 'Не все обязательные поля переданы' },
        { status: 400 }
      );
    }

    if (parseFloat(amount) <= 0) {
      return NextResponse.json(
        { error: 'Сумма должна быть больше 0' },
        { status: 400 }
      );
    }

    // Общая логика: расшифровываем приватный ключ
    const privateKey = await decryptPrivateKeyData(encryptedPrivateKey, password);

    if (!privateKey) {
      return NextResponse.json(
        { error: 'Неверный пароль' },
        { status: 401 }
      );
    }

    // Валидация приватного ключа
    if (!OrgonWebService.validatePrivateKey(privateKey)) {
      return NextResponse.json(
        { error: 'Неверный формат приватного ключа' },
        { status: 400 }
      );
    }

    // Создаем сервис OrgonWeb
    const orgonWebService = createOrgonWebService(privateKey);
    const orgonweb = orgonWebService.getOrgonWeb();
    orgonweb.setAddress(fromAddress);

    // Для ORC-10 токенов
    if (tokenType === 'orc10') {
      try {

        // Получаем информацию о токене для определения decimals
        const tokenInfo = await orgonweb.trx.getTokenByID(tokenId);
        const decimals = tokenInfo.precision || 6;
        
        // Конвертируем сумму с учетом decimals (умножаем на 10^decimals)
        const amountWithDecimals = Math.floor(parseFloat(amount) * Math.pow(10, decimals));
        
        console.log('🔍 Transfer: Конвертация суммы:', {
          originalAmount: amount,
          decimals: decimals,
          convertedAmount: amountWithDecimals
        });

        // Выполняем перевод ORC-10 токена
        const tx = await orgonweb.transactionBuilder.sendToken(
          toAddress,
          amountWithDecimals, // Сумма с учетом decimals
          tokenId
        );
        
        const signedTx = await orgonweb.trx.sign(tx);
        const transferResult = await orgonweb.trx.sendRawTransaction(signedTx);

        if (transferResult.result) {
          return NextResponse.json({
            success: true,
            transactionId: transferResult.txid,
            message: `ORC-10 токен успешно переведен на адрес ${toAddress}`
          });
        } else {
          throw new Error(transferResult.message || 'Ошибка при переводе токена');
        }

      } catch (error) {
        console.error('Ошибка при переводе ORC-10 токена:', error);
        return NextResponse.json(
          { 
            error: 'Ошибка при переводе ORC-10 токена', 
            details: error instanceof Error ? error.message : 'Unknown error' 
          },
          { status: 500 }
        );
      }
    }

    // Для ORC-20 токенов
    if (tokenType?.startsWith('orc20')) {
      try {

        // Импортируем prisma для работы с базой данных
        const { prisma } = await import('@/lib/prisma');

        // Ищем контракт в базе данных по tokenId (адресу контракта)
        const contract = await prisma.token.findFirst({
          where: {
            tokenId: tokenId, // Для ORC-20 токенов tokenId - это адрес контракта
            isDeployed: true
          }
        });

        if (!contract) {
          return NextResponse.json(
            { error: 'ORC-20 токен не найден' },
            { status: 404 }
          );
        }

        // Получаем ABI контракта
        if (!contract.abi) {
          return NextResponse.json(
            { error: 'ABI контракта не найден' },
            { status: 404 }
          );
        }

        const abi = JSON.parse(contract.abi);

        // Создаем экземпляр контракта
        const contractInstance = await orgonweb.contract(abi, tokenId);

        // Конвертируем сумму с учетом decimals (умножаем на 10^decimals)
        const amountWithDecimals = Math.floor(parseFloat(amount) * Math.pow(10, contract.decimals));
        
        console.log('🔍 Transfer ORC-20: Конвертация суммы:', {
          originalAmount: amount,
          decimals: contract.decimals,
          convertedAmount: amountWithDecimals
        });

        // Выполняем перевод ORC-20 токена через смарт-контракт
        const tx = await contractInstance.transfer(toAddress, amountWithDecimals).send();
        
        console.log('🔍 Transfer ORC-20: Результат перевода:', tx);

        // Проверяем результат перевода
        let transactionId = null;
        
        if (tx) {
          // Если tx - это строка (хеш транзакции)
          if (typeof tx === 'string') {
            transactionId = tx;
          }
          // Если tx - это объект с полем txid
          else if (tx.txid) {
            transactionId = tx.txid;
          }
          // Если tx - это объект с другими полями
          else if (tx.transactionHash || tx.hash) {
            transactionId = tx.transactionHash || tx.hash;
          }
        }

        if (transactionId) {
          return NextResponse.json({
            success: true,
            transactionId: transactionId,
            message: `ORC-20 токен успешно переведен на адрес ${toAddress}`
          });
        } else {
          throw new Error('Ошибка при переводе токена: не удалось получить хеш транзакции');
        }

      } catch (error) {
        console.error('Ошибка при переводе ORC-20 токена:', error);
        return NextResponse.json(
          { 
            error: 'Ошибка при переводе ORC-20 токена', 
            details: error instanceof Error ? error.message : 'Unknown error' 
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Неподдерживаемый тип токена' },
      { status: 400 }
    );

  } catch (error) {
    console.error('Ошибка при переводе токена:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
