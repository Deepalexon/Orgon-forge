const {TronWeb: OrgonWeb} = require('orgonweb');

// Настройка приватного ключа и сети Orgon
require('dotenv').config();
const privateKey = process.env.ORGON_PRIVATE_KEY; // задайте в .env, не храните ключ в коде
const fullHost = process.env.NEXT_PUBLIC_FULLHOST || 'http://5.35.81.72:19667'; // Тестовая сеть Orgon

// Инициализация OrgonWeb
const orgonweb = new OrgonWeb({
    fullHost: fullHost,
    privateKey: privateKey
});

console.log('OrgonWeb инициализирован');
console.log('Адрес:', orgonweb.defaultAddress.base58);

// Функция для создания orc10 ассета
async function createOrc10Asset() {
    try {
        console.log('\n=== Создание orc10 ассета ===');

        const orc10_options = {
            name: "Choto",
            abbreviation: "CHO",
            url: "www.Orgon-Forge",
            totalSupply: Math.pow(10, 12),
            saleStart: Date.now() + (60 * 1000), // Текущая дата + 1 минута
            saleEnd: Date.now() + (10 * 365 * 24 * 60 * 60 * 1000), // Текущая дата + 10 лет
            freeBandwidth: 0,
            freeBandwidthLimit: 0,
            frozenAmount: 0,
            frozenDuration: 0,
            precision: 6
        };

        console.log('Параметры ассета:', orc10_options);

        // Создаем неподписанную транзакцию для выпуска orc10
        const tradeobj = await orgonweb.transactionBuilder.createAsset(
            orc10_options,
            orgonweb.defaultAddress.base58
        );

        console.log('Созданная транзакция:\n', tradeobj);

        // Подписываем транзакцию
        const signedtxn = await orgonweb.trx.sign(tradeobj);
        // console.log('Подписанная транзакция:\n', signedtxn);

        // Отправляем транзакцию
        const receipt = await orgonweb.trx.sendRawTransaction(signedtxn);
        console.log('Результат отправки:\n', receipt);

        return {
            assetId: tradeobj.txID,
            transaction: tradeobj,
            receipt: receipt
        };

    } catch (error) {
        console.error('Ошибка при создании orc10 ассета:', error);
        throw error;
    }
}

createOrc10Asset()
