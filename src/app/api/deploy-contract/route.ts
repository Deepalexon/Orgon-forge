import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createOrgonWebService, OrgonWebService, validateDeploymentParams } from '@/utils/orgonWeb';
import { compileSolidityJS } from '@/utils/solidityCompiler';
import { processContractTemplate, ContractParams } from '@/utils/contractTemplate';
import { TokenType } from '@prisma/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      contractType,
      params,
      issuer,
      privateKey
    } = body;

    // Валидация обязательных полей
    if (!contractType || !params || !issuer || !privateKey) {
      return NextResponse.json(
        { error: 'Missing required fields: contractType, params, issuer, privateKey' },
        { status: 400 }
      );
    }

    // Валидация параметров
    if (!params.name || !params.symbol || !params.decimals) {
      return NextResponse.json(
        { error: 'Invalid contract parameters' },
        { status: 400 }
      );
    }

    // Валидация типа контракта
    const validTokenTypes = Object.values(TokenType);
    if (!validTokenTypes.includes(contractType as TokenType)) {
      console.error('❌ Неверный тип контракта:', contractType);
      return NextResponse.json(
        { error: `Invalid contract type: ${contractType}. Valid types: ${validTokenTypes.join(', ')}` },
        { status: 400 }
      );
    }

    console.log('🚀 Начинаем Загрузка контракта...');
    console.log('📋 Тип контракта:', contractType);
    console.log('📋 Параметры:', { name: params.name, symbol: params.symbol, decimals: params.decimals });
    console.log('📋 Issuer:', issuer);
    console.log('📋 Private key length (original):', privateKey?.length);

    // Убираем префикс 0x из приватного ключа если есть
    const cleanPrivateKey = privateKey?.startsWith('0x') ? privateKey.slice(2) : privateKey;
    console.log('📋 Private key length (cleaned):', cleanPrivateKey?.length);

    // Проверяем формат адреса issuer
    if (!issuer || issuer.length < 10) {
      console.error('❌ Неверный формат адреса issuer:', issuer);
      return NextResponse.json(
        { error: 'Неверный формат адреса issuer' },
        { status: 400 }
      );
    }

    // Проверяем формат приватного ключа
    if (!OrgonWebService.validatePrivateKey(cleanPrivateKey)) {
      console.error('❌ Неверный формат приватного ключа:', {
        original: privateKey?.substring(0, 10) + '...',
        cleaned: cleanPrivateKey?.substring(0, 10) + '...',
        length: cleanPrivateKey?.length,
        isHex: /^[0-9a-fA-F]+$/.test(cleanPrivateKey || '')
      });
      return NextResponse.json(
        { error: `Неверный формат приватного ключа. Длина: ${cleanPrivateKey?.length}, ожидается: 64 символа` },
        { status: 400 }
      );
    }

    // Обрабатываем шаблон контракта
    const contractParams: ContractParams = {
      name: params.name,
      symbol: params.symbol,
      decimals: params.decimals,
      initialSupply: params.initialSupply,
      url: params.url
    };

    const templateResult = processContractTemplate(contractType, contractParams, true);

    if (!templateResult.success) {
      return NextResponse.json(
        { error: templateResult.error },
        { status: 404 }
      );
    }

    const template = templateResult.template!;

    // Компилируем контракт
    console.log('🔨 Компилируем контракт...');
    const compilationResult = await compileSolidityJS(template, 'TokenContract');

    if (!compilationResult.success) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Ошибка компиляции контракта',
          details: compilationResult.error
        },
        { status: 400 }
      );
    }

    const { abi, bytecode } = compilationResult;
    console.log('✅ Контракт скомпилирован');

    // Используем скомпилированные ABI и bytecode
    const contractABI = abi;
    console.log('📋 ABI загружен, количество функций:', contractABI?.length || 0);
    console.log('📋 Bytecode загружен, длина:', bytecode.length);

    // Валидируем параметры деплоя
    const validation = validateDeploymentParams({
      abi: contractABI,
      bytecode: bytecode
    });

    if (!validation.isValid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // Создаем сервис OrgonWeb
    const orgonWebService = createOrgonWebService(cleanPrivateKey);

    // Проверяем подключение к сети
    const isConnected = await orgonWebService.checkConnection();
    if (!isConnected) {
      return NextResponse.json(
        { error: 'Ошибка подключения к сети Orgon' },
        { status: 500 }
      );
    }

    // Пропускаем проверку баланса - не критично для деплоя

    // Деплоим контракт в блокчейн
    console.log('🔗 Загружаем контракт в блокчейн...');
    
    const deploymentResult = await orgonWebService.deployContract({
      abi: contractABI,
      bytecode: bytecode,
      callValue: 0,
      userFeePercentage: 100,
      feeLimit: 1000000000
    });

    if (!deploymentResult.success) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Ошибка при деплое контракта',
          details: deploymentResult.error
        },
        { status: 500 }
      );
    }

    const { contractAddress, transactionHash } = deploymentResult;
    
    if (!contractAddress) {
      throw new Error('Адрес контракта не получен при деплое');
    }
    
    console.log('✅ Контракт успешно задеплоен!');
    console.log('📍 Contract Address (Orgon):', contractAddress);
    console.log('🔗 Transaction Hash:', transactionHash);

    // Сохраняем токен в БД после успешного деплоя
    const tokenData: any = {
      name: params.name,
      symbol: params.symbol,
      type: contractType as TokenType,
      decimals: params.decimals,
      issuer: issuer,
      sourceCode: template,
      bytecode: bytecode,
      abi: JSON.stringify(abi),
      isDeployed: true,
      deployedTx: transactionHash,
      tokenId: contractAddress, // Для ORC-20 используем tokenId как адрес контракта
      network: 'testnet'
    };

    // Добавляем опциональные поля
    if (params.initialSupply) {
      // Сохраняем totalSupply с учетом decimals (умножаем на 10^decimals)
      tokenData.totalSupply = (parseInt(params.initialSupply) * Math.pow(10, params.decimals)).toString();
    }
    if (params.url) {
      tokenData.url = params.url;
    }

    const savedToken = await prisma.token.create({
      data: tokenData,
    });

    // Получаем URL обозревателя блокчейна из переменных окружения
    const orgonScanUrl = process.env.ORGONSCAN_URL || 'https://quasar.orgonscan.org';
    const transactionUrl = `${orgonScanUrl}/transaction/${transactionHash}`;

    return NextResponse.json({
      success: true,
      deployment: {
        contractAddress: contractAddress,
        tokenId: contractAddress,
        transactionHash: transactionHash,
        transactionUrl: transactionUrl,
        network: 'testnet',
        deployer: issuer,
        timestamp: new Date().toISOString()
      },
      token: {
        id: savedToken.id,
        name: savedToken.name,
        symbol: savedToken.symbol,
        type: savedToken.type,
        isDeployed: savedToken.isDeployed,
        deployedTx: savedToken.deployedTx,
        tokenId: savedToken.tokenId
      },
      message: 'Контракт успешно задеплоен!'
    });

  } catch (error) {
    console.error('❌ Ошибка деплоя контракта:', error);
    console.error('❌ Stack trace:', error instanceof Error ? error.stack : 'No stack trace');
    
    // Проверяем, если это ошибка валидации паттерна
    const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';
    if (errorMessage.includes('pattern') || errorMessage.includes('expected')) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Ошибка валидации данных',
          details: errorMessage
        },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { 
        success: false,
        error: 'Ошибка деплоя контракта',
        details: errorMessage
      },
      { status: 500 }
    );
  }
}
