require('dotenv').config();

async function testGateAPI() {
    const apiKey = process.env.GATE_API_KEY;
    const baseUrl = 'https://quasargate.orgon.space/v1';
    const identifier = '1000034'; // Замените на нужный идентификатор (token_id)
    // Пример (token_id) для orc10 1000035, для orc20 oRhdZnxjrJvEtLjzNG9G15jHvqwPwj7HeG

    try {
        console.log('Отправляем запрос к Gate API...');

        const response = await fetch(`${baseUrl}/assets/${identifier}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            }
        });

        console.log('Статус ответа:', response.status);
        // console.log(response)
        if (!response.ok) {
            throw new Error(`HTTP ошибка! статус: ${response.status}`);
        }

        const data = await response.json();
        console.log('Полученные данные:');
        console.log(JSON.stringify(data, null, 2));

    } catch (error) {
        console.error('Ошибка при запросе к API:', error.message);
    }
}

// Запускаем тест
testGateAPI();
