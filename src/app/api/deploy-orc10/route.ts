import {NextRequest, NextResponse} from 'next/server';
import {prisma} from '@/lib/prisma';
import {OrgonWebService, createOrgonWebService} from '@/utils/orgonWeb';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const {action, params} = body;

        // Получаем приватный ключ из параметров (расшифрованный)
        const privateKey = params.privateKey;
        if (!privateKey) {
            return NextResponse.json(
                {error: 'Приватный ключ не передан. Пожалуйста, обновите страницу и введите пароль.'},
                {status: 400}
            );
        }

        // Проверяем формат приватного ключа
        if (!OrgonWebService.validatePrivateKey(privateKey)) {
            return NextResponse.json(
                {error: 'Неверный формат приватного ключа'},
                {status: 400}
            );
        }

        // Создаем сервис OrgonWeb для работы с блокчейном
        const orgonWebService = createOrgonWebService(privateKey);
        const orgonweb = orgonWebService.getOrgonWeb();

        let result;

        switch (action) {
            case 'deploy':
                result = await deployOrc10Token(orgonweb, params);
                break;
            default:
                return NextResponse.json(
                    {error: 'Неизвестное действие. Доступное действие: deploy'},
                    {status: 400}
                );
        }

        return NextResponse.json({
            success: true,
            action: action,
            result: result
        });

    } catch (error) {
        console.error('Ошибка при деплое ORC10 токена:', error);
        return NextResponse.json(
            {error: 'Ошибка при деплое токена', details: error instanceof Error ? error.message : 'Unknown error'},
            {status: 500}
        );
    }
}

// Функция деплоя ORC10 токена
async function deployOrc10Token(orgonweb: any, params: any) {
    const {
        name,           // Из формы
        abbreviation,   // Из формы
        url,            // Из формы
        totalSupply,    // Из формы
        precision       // Из формы
    } = params;

    // Валидация обязательных параметров
    if (!name || !abbreviation || !totalSupply || precision === undefined) {
        console.error('Валидация параметров не пройдена:', {name, abbreviation, totalSupply, precision});
        throw new Error('Отсутствуют обязательные параметры: name, abbreviation, totalSupply, precision');
    }

    // Дополнительная валидация
    if (typeof totalSupply !== 'number' || totalSupply <= 0) {
        console.error('Неверное значение totalSupply:', totalSupply);
        throw new Error('totalSupply должен быть положительным числом');
    }

    if (typeof precision !== 'number' || precision < 1 || precision > 6) {
        console.error('Неверное значение precision:', precision);
        throw new Error('precision должен быть от 1 до 6');
    }

    // Устанавливаем динамические даты
    const saleStart = Date.now() + (60 * 1000); // Текущая дата + 1 минута
    const saleEnd = Date.now() + (10 * 365 * 24 * 60 * 60 * 1000); // Текущая дата + 10 лет

    try {
        console.log('🚀 Начинаем Загрузка ORC10 токена...');
        console.log('📋 Полученные параметры из формы:', params);
        console.log('📋 Извлеченные параметры токена:', {
            name,
            abbreviation,
            url,
            totalSupply,
            precision,
            saleStart,
            saleEnd
        });

        // Рассчитываем totalSupply с учетом decimals (precision)
        const adjustedTotalSupply = totalSupply * Math.pow(10, precision);

        console.log('📊 Расчет totalSupply с учетом decimals:', {
            originalTotalSupply: totalSupply,
            precision: precision,
            adjustedTotalSupply: adjustedTotalSupply
        });

        // Создаем параметры для ORC10 токена
        const orc10_options = {
            name: name,
            abbreviation: abbreviation,
            url: url,
            totalSupply: adjustedTotalSupply,
            saleStart: saleStart,
            saleEnd: saleEnd,
            freeBandwidth: 0,
            freeBandwidthLimit: 0,
            frozenAmount: 0,
            frozenDuration: 0,
            precision: precision
        };

        console.log('📊 Создание неподписанной транзакции...');

        // Создаем неподписанную транзакцию для выпуска ORC10
        const tradeobj = await orgonweb.transactionBuilder.createAsset(
            orc10_options,
            orgonweb.defaultAddress.base58
        );

        console.log('✅ Транзакция создана:', tradeobj.txID);

        // Подписываем транзакцию
        console.log('📝 Подписание транзакции...');
        const signedtxn = await orgonweb.trx.sign(tradeobj);
        console.log('✅ Транзакция подписана');

        // Отправляем транзакцию
        console.log('📤 Отправка транзакции в сеть...');
        const receipt = await orgonweb.trx.sendRawTransaction(signedtxn);
        console.log('📊 Результат отправки транзакции:', receipt);

        // Проверяем результат создания токена
        if (!receipt || receipt.result !== true) {
            console.error('❌ Транзакция не выполнена успешно:', receipt);
            throw new Error(`Токен не создан. Результат: ${receipt?.result || 'undefined'}`);
        }
        console.log(receipt);
        console.log('✅ Транзакция выполнена успешно:', receipt.txid || receipt.transactionHash);

        // Получаем assetIssueID из информации о транзакции
        const transactionHash = receipt.txid || receipt.transactionHash;
        console.log('🔍 Получаем информацию о транзакции для извлечения assetIssueID...');

        // Ожидаем 30 секунд перед запросом информации о транзакции,
        // чтобы дать время блокчейну на обработку и индексацию транзакции
        console.log('⏳ Ожидаем 30 секунд для обработки транзакции в блокчейне...');
        await new Promise(resolve => setTimeout(resolve, 30_000)); // 30 секунд

        let assetIssueID = null;
        try {
            console.log('🔍 Запрашиваем информацию о транзакции после ожидания...');
            const txInfoResponse = await fetch(`${orgonweb.fullNode.host}/wallet/gettransactioninfobyid`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    value: transactionHash
                })
            });

            if (txInfoResponse.ok) {
                const txInfo = await txInfoResponse.json();
                console.log('📊 Информация о транзакции:', txInfo);

                // Проверяем наличие assetIssueID напрямую в ответе
                if (txInfo.assetIssueID) {
                    assetIssueID = txInfo.assetIssueID;
                    console.log('✅ Получен assetIssueID напрямую из ответа:', assetIssueID);
                }
                // Если assetIssueID не найден напрямую, проверяем в receipt
                else if (txInfo.receipt && txInfo.receipt.assetIssueID) {
                    assetIssueID = txInfo.receipt.assetIssueID;
                    console.log('✅ Получен assetIssueID из receipt:', assetIssueID);
                }

                if (!assetIssueID) {
                    console.warn('⚠️ assetIssueID не найден в ответе API');
                } else {
                    console.log('🎯 Успешно извлечен assetIssueID:', assetIssueID);
                }
            } else {
                console.error('❌ Ошибка при получении информации о транзакции:', txInfoResponse.status);
            }
        } catch (txInfoError) {
            console.error('❌ Ошибка при запросе информации о транзакции:', txInfoError);
        }

        // Получаем информацию о созданном токене
        const tokenInfo = {
            name: name,
            symbol: abbreviation,
            decimals: precision,
            totalSupply: adjustedTotalSupply, // Используем скорректированный totalSupply
            originalTotalSupply: totalSupply, // Сохраняем оригинальное значение для справки
            creator: orgonweb.defaultAddress.base58,
            createdAt: new Date().toISOString(),
            saleStart: new Date(saleStart).toISOString(),
            saleEnd: new Date(saleEnd).toISOString(),
            assetIssueID: assetIssueID,
            deployed_tx: transactionHash
        };

        console.log('🎉 ORC10 токен успешно задеплоен!');

        // Сохраняем токен в базу данных
        let savedToken = null;
        try {
            savedToken = await prisma.token.create({
                data: {
                    tokenId: assetIssueID, // Используем assetIssueID
                    name: name,
                    symbol: abbreviation,
                    type: 'orc10',
                    decimals: precision,
                    totalSupply: adjustedTotalSupply.toString(), // Сохраняем значение с учетом decimals
                    issuer: orgonweb.defaultAddress.base58,
                    url: `https://forge.orgon.space/${name}`,
                    deployedTx: transactionHash,
                    isDeployed: true,
                    network: 'testnet'
                }
            });
            console.log('💾 Токен сохранен в базу данных:', savedToken.id);
        } catch (dbError) {
            console.error('⚠️ Ошибка при сохранении токена в базу данных:', dbError);
            // Не прерываем выполнение, так как токен уже создан в блокчейне
        }

        // Получаем URL обозревателя блокчейна из переменных окружения
        const orgonScanUrl = process.env.ORGONSCAN_URL || 'https://quasar.orgonscan.org';
        const transactionUrl = `${orgonScanUrl}/transaction/${transactionHash}`;

        return NextResponse.json({
            success: true,
            deployment: {
                contractAddress: assetIssueID || tradeobj.txID,
                tokenId: assetIssueID,
                transactionHash: transactionHash,
                transactionUrl: transactionUrl,
                network: 'testnet',
                deployer: orgonweb.defaultAddress.base58,
                timestamp: new Date().toISOString()
            },
            token: {
                id: savedToken?.id || 'unknown',
                name: name,
                symbol: abbreviation,
                type: 'orc10',
                decimals: precision,
                isDeployed: true,
                deployedTx: transactionHash,
                tokenId: assetIssueID,
                totalSupply: adjustedTotalSupply.toString(),
                issuer: orgonweb.defaultAddress.base58,
                url: `https://forge.orgon.space/${name}`
            },
            message: 'ORC-10 токен успешно задеплоен!'
        });

    } catch (error) {
        console.error('❌ Ошибка при деплое ORC10 токена:', error);
        throw error;
    }
}
