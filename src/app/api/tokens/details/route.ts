import { NextRequest, NextResponse } from 'next/server';
import { OrgonWebService, createOrgonWebService } from '@/utils/orgonWeb';

// Интерфейс для данных токена из блокчейна
interface BlockchainToken {
  id: string;
  name: string;
  abbr: string;
  precision: number;
  total_supply: number;
  owner_address?: string;
  description?: string;
  url?: string;
  start_time?: number;
  end_time?: number;
  frozen_supply?: any[];
  free_asset_net_limit?: number;
  public_free_asset_net_limit?: number;
  trx_num?: number;
  num?: number;
}

/**
 * Декодирует токен из blockchain данных в читаемый формат
 */
function decodeBlockchainToken(token: BlockchainToken, orgonweb: any) {
  const decimals = token.precision;
  const rawTotalSupply = token.total_supply;

  // Конвертируем totalSupply из блокчейна (умноженное) в raw значение
  const actualTotalSupply = rawTotalSupply / Math.pow(10, decimals);

  return {
    id: token.id,
    name: Buffer.from(token.name, 'hex').toString('utf-8'),
    symbol: Buffer.from(token.abbr, 'hex').toString('utf-8'),
    totalSupply: actualTotalSupply.toString(), // Возвращаем raw значение (делим на 10^decimals)
    decimals: decimals,
    ownerAddress: token.owner_address ? orgonweb.address.fromHex(token.owner_address) : null,
    description: token.description ? Buffer.from(token.description, 'hex').toString('utf-8') : '',
    url: token.url ? Buffer.from(token.url, 'hex').toString('utf-8') : '',
    startTime: token.start_time,
    endTime: token.end_time,
    frozenSupply: token.frozen_supply || [],
    freeAssetNetLimit: token.free_asset_net_limit,
    publicFreeAssetNetLimit: token.public_free_asset_net_limit,
    trxNum: token.trx_num,
    num: token.num
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbol, tokenType, contractAddress } = body;

    console.log('🔍 API Token Details: Получен запрос для токена:', { symbol, tokenType, contractAddress });

    if (!symbol && !contractAddress) {
      console.log('🔍 API Token Details: Отсутствует символ токена или адрес контракта');
      return NextResponse.json(
        { error: 'Символ токена или адрес контракта обязательны' },
        { status: 400 }
      );
    }

    // Для ORC-10 токенов
    if (!tokenType || tokenType === 'orc10') {
      // Создаем сервис OrgonWeb для конвертации адресов
      const orgonWebService = createOrgonWebService('');
      const orgonweb = orgonWebService.getOrgonWeb();

      // Конвертируем имя токена в hex
      const nameHex = Buffer.from(symbol, 'utf-8').toString('hex');
      console.log('🔍 API Token Details: Конвертируем имя в hex:', { name: symbol, hex: nameHex });

      // Делаем запрос к блокчейну для получения токена по имени
      console.log('🔍 API Token Details: Запрашиваем токен по имени из блокчейна...');
      const blockchainResponse = await fetch(`${process.env.NEXT_PUBLIC_FULLHOST}/wallet/getassetissuebyname`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          value: nameHex
        })
      });

      if (!blockchainResponse.ok) {
        console.error('🔍 API Token Details: Ошибка при запросе к блокчейну:', blockchainResponse.status);
        throw new Error(`Ошибка при запросе к блокчейну: ${blockchainResponse.status}`);
      }

      const blockchainData = await blockchainResponse.json();
      console.log('🔍 API Token Details: Получены данные из блокчейна:', blockchainData);

      // Проверяем, есть ли ошибка в ответе блокчейна
      if (blockchainData.Error || blockchainData.error) {
        console.log('🔍 API Token Details: Ошибка от блокчейна:', blockchainData.Error || blockchainData.error);
        
        // Если ошибка связана с неоднозначностью имени, попробуем найти токен через список всех токенов
        if (blockchainData.Error?.includes('NonUniqueObjectException') || 
            blockchainData.Error?.includes('To get more than one asset')) {
          console.log('🔍 API Token Details: Попытка найти токен через список всех токенов...');
          
          try {
            const allAssetsResponse = await fetch(`${process.env.NEXT_PUBLIC_FULLHOST}/wallet/getassetissuelist`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              }
            });

            if (allAssetsResponse.ok) {
              const allAssetsData = await allAssetsResponse.json();
              console.log('🔍 API Token Details: Получен список всех токенов');
              
              // Ищем токен с нужным символом
              const matchingToken = allAssetsData.assetIssue?.find((asset: any) => {
                if (!asset.name || !asset.abbr) return false;
                try {
                  const assetName = Buffer.from(asset.name, 'hex').toString('utf-8');
                  const assetSymbol = Buffer.from(asset.abbr, 'hex').toString('utf-8');
                  return assetSymbol.toLowerCase() === symbol.toLowerCase();
                } catch (e) {
                  return false;
                }
              });

              if (matchingToken) {
                console.log('🔍 API Token Details: Найден токен через список всех токенов');
                const decodedToken = decodeBlockchainToken(matchingToken, orgonweb);

                return NextResponse.json({
                  success: true,
                  token: decodedToken
                });
              }
            }
          } catch (fallbackError) {
            console.log('🔍 API Token Details: Ошибка при поиске через список токенов:', fallbackError);
          }
        }
        
        return NextResponse.json(
          { error: 'Токен не найден или существует несколько токенов с таким именем' },
          { status: 404 }
        );
      }

      const token = blockchainData;

      // Проверяем, что токен существует и имеет необходимые поля
      if (!token || !token.name || !token.abbr) {
        console.log('🔍 API Token Details: Токен не найден или неполные данные');
        return NextResponse.json(
          { error: 'Токен не найден' },
          { status: 404 }
        );
      }

      // Декодируем токен из blockchain данных
      const decodedToken = decodeBlockchainToken(token, orgonweb);

      console.log('🔍 API Token Details: Декодированный токен:', decodedToken);

      const response = {
        success: true,
        token: decodedToken
      };

      console.log('🔍 API Token Details: Возвращаем ответ:', response);
      return NextResponse.json(response);
    }

    // Для ORC-20 токенов
    if (tokenType?.startsWith('orc20') && contractAddress) {
      return await getOrc20TokenDetails(contractAddress, symbol);
    }

    return NextResponse.json(
      { error: 'Неподдерживаемый тип токена или отсутствует адрес контракта' },
      { status: 400 }
    );

  } catch (error) {
    console.error('Ошибка при получении информации о токене:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// Функция для получения деталей ORC-20 токена
async function getOrc20TokenDetails(contractAddress: string, symbol?: string) {
  try {
    console.log('🔍 API Token Details: Получаем детали ORC-20 токена для контракта:', contractAddress);

    // Импортируем prisma для работы с базой данных
    const { prisma } = await import('@/lib/prisma');

    // Ищем контракт в базе данных по tokenId (адресу контракта)
    let contract = await prisma.token.findFirst({
      where: {
        tokenId: contractAddress,
        isDeployed: true
      }
    });

    // Если не найден по tokenId, ищем по имени
    if (!contract) {
      console.log('🔍 API Token Details: Контракт не найден по tokenId, ищем по имени');
      contract = await prisma.token.findFirst({
        where: {
          name: contractAddress,
          isDeployed: true
        }
      });
    }

    // Если не найден по имени, ищем по symbol
    if (!contract && symbol) {
      console.log('🔍 API Token Details: Контракт не найден по имени, ищем по symbol');
      contract = await prisma.token.findFirst({
        where: {
          symbol: symbol,
          isDeployed: true
        }
      });
    }

    if (!contract) {
      console.log('🔍 API Token Details: Контракт не найден в базе данных');
      return NextResponse.json(
        { error: 'ORC-20 токен не найден' },
        { status: 404 }
      );
    }

    // Создаем сервис OrgonWeb для работы с блокчейном
    const orgonWebService = createOrgonWebService('');
    const orgonweb = orgonWebService.getOrgonWeb();

    // Устанавливаем адрес для вызовов контракта (используем адрес создателя токена)
    orgonweb.setAddress(contract.issuer);

    // Получаем ABI контракта
    if (!contract.abi) {
      return NextResponse.json(
        { error: 'ABI контракта не найден' },
        { status: 404 }
      );
    }

    const abi = JSON.parse(contract.abi);

    // Создаем экземпляр контракта
    const contractInstance = await orgonweb.contract(abi, contractAddress);

        // Получаем базовую информацию о токене
        let tokenDetails: any = {
          id: contract.id,
          name: contract.name,
          symbol: contract.symbol,
          decimals: contract.decimals,
          totalSupply: (parseInt(contract.totalSupply || '0') / Math.pow(10, contract.decimals)).toString(),
          ownerAddress: contract.issuer,
          contractAddress: contractAddress,
          contractType: contract.type,
          isDeployed: contract.isDeployed,
          network: contract.network
        };

    // Пытаемся получить актуальный totalSupply из блокчейна
    try {
      const totalSupplyResult = await contractInstance.totalSupply().call();
      if (totalSupplyResult && totalSupplyResult.toString) {
        // Конвертируем из блокчейна (умноженное) в raw значение
        const rawTotalSupply = parseInt(totalSupplyResult.toString()) / Math.pow(10, contract.decimals);
        tokenDetails.totalSupply = rawTotalSupply.toString();
      }
    } catch (error) {
      console.log('🔍 API Token Details: Не удалось получить totalSupply из блокчейна, используем из БД');
    }

    // Пытаемся получить информацию о паузе (если есть функция pause)
    try {
      const pausedResult = await contractInstance.paused().call();
      if (pausedResult !== undefined) {
        tokenDetails.isPaused = pausedResult;
      }
    } catch (error) {
      console.log('🔍 API Token Details: Функция paused не найдена');
    }

    console.log('🔍 API Token Details: Детали ORC-20 токена:', tokenDetails);

    return NextResponse.json({
      success: true,
      token: tokenDetails
    });

  } catch (error) {
    console.error('🔍 API Token Details: Ошибка при получении деталей ORC-20 токена:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении информации о ORC-20 токене', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
