/**
 * Пример использования API для деплоя смарт-контракта
 * 
 * Этот файл демонстрирует, как использовать обновленный API endpoint
 * для реального деплоя смарт-контрактов в сети Orgon
 */

// Пример данных для деплоя
const exampleDeploymentData = {
  tokenId: "your-token-id-from-database",
  deployerAddress: "your-wallet-address",
  privateKey: "your-private-key-64-chars-hex"
};

// Пример вызова API для деплоя контракта
async function deployContractExample() {
  try {
    console.log('🚀 Начинаем Загрузка контракта...');
    
    const response = await fetch('/api/deploy-contract', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(exampleDeploymentData)
    });

    const result = await response.json();

    if (result.success) {
      console.log('✅ Контракт успешно задеплоен!');
      console.log('📍 Адрес контракта:', result.deployment.contractAddress);
      console.log('🔗 Хеш транзакции:', result.deployment.transactionHash);
      if (result.deployment.transactionUrl) {
        console.log('🔍 Ссылка на обозреватель:', result.deployment.transactionUrl);
        console.log('💡 Пользователь может нажать "Посмотреть" для перехода к транзакции');
      }
      console.log('🌐 Сеть:', result.deployment.network);
      console.log('👤 Деплоер:', result.deployment.deployer);
      console.log('⏰ Время деплоя:', result.deployment.timestamp);
      
      // Сохраняем информацию о деплое
      const deploymentInfo = {
        contractAddress: result.deployment.contractAddress,
        transactionHash: result.deployment.transactionHash,
        transactionUrl: result.deployment.transactionUrl,
        network: result.deployment.network,
        deployer: result.deployment.deployer,
        timestamp: result.deployment.timestamp
      };
      
      console.log('💾 Информация о деплое:', deploymentInfo);
      
      return deploymentInfo;
    } else {
      console.error('❌ Ошибка деплоя:', result.error);
      if (result.details) {
        console.error('📋 Детали ошибки:', result.details);
      }
      throw new Error(result.error);
    }
  } catch (error) {
    console.error('❌ Ошибка при деплое контракта:', error);
    throw error;
  }
}

// Пример проверки статуса деплоя
async function checkDeploymentStatus(txHash: string, privateKey: string) {
  try {
    console.log('🔍 Проверяем статус деплоя...');
    
    const response = await fetch(`/api/contract-status?txHash=${txHash}&privateKey=${privateKey}`);
    const result = await response.json();

    if (result.success) {
      console.log('📊 Статус транзакции:', result.result.transaction);
      if (result.result.contract) {
        console.log('📋 Информация о контракте:', result.result.contract);
      }
      return result.result;
    } else {
      console.error('❌ Ошибка получения статуса:', result.error);
      throw new Error(result.error);
    }
  } catch (error) {
    console.error('❌ Ошибка при проверке статуса:', error);
    throw error;
  }
}

// Пример полного процесса деплоя с проверкой статуса
async function fullDeploymentProcess() {
  try {
    // Шаг 1: Загрузка контракта
    const deploymentInfo = await deployContractExample();
    
    // Шаг 2: Ждем некоторое время для подтверждения транзакции
    console.log('⏳ Ждем подтверждения транзакции...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Шаг 3: Проверяем статус деплоя
    const status = await checkDeploymentStatus(
      deploymentInfo.transactionHash,
      exampleDeploymentData.privateKey
    );
    
    if (status.transaction?.confirmed) {
      console.log('🎉 Загрузка подтвержден!');
      console.log('📍 Адрес контракта:', deploymentInfo.contractAddress);
    } else {
      console.log('⏳ Транзакция еще не подтверждена');
    }
    
    return {
      deployment: deploymentInfo,
      status: status
    };
  } catch (error) {
    console.error('❌ Ошибка в процессе деплоя:', error);
    throw error;
  }
}

// Экспортируем функции для использования
export {
  deployContractExample,
  checkDeploymentStatus,
  fullDeploymentProcess
};

// Пример использования в компоненте React
export const useContractDeployment = () => {
  // Импортируйте useState из React в вашем компоненте
  // const [isDeploying, setIsDeploying] = useState(false);
  // const [deploymentResult, setDeploymentResult] = useState(null);
  // const [error, setError] = useState(null);
  
  // Для примера используем простые переменные
  let isDeploying = false;
  let deploymentResult = null;
  let error = null;

  const deployContract = async (tokenId: string, deployerAddress: string, privateKey: string) => {
    isDeploying = true;
    error = null;
    
    try {
      const response = await fetch('/api/deploy-contract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tokenId,
          deployerAddress,
          privateKey
        })
      });

      const result = await response.json();
      
      if (result.success) {
        deploymentResult = result;
        return result;
      } else {
        error = result.error;
        throw new Error(result.error);
      }
    } catch (err: any) {
      error = err.message;
      throw err;
    } finally {
      isDeploying = false;
    }
  };

  return {
    deployContract,
    isDeploying,
    deploymentResult,
    error
  };
};

/**
 * Важные замечания по безопасности:
 * 
 * 1. НИКОГДА не передавайте приватные ключи через URL параметры в production
 * 2. Используйте HTTPS для всех запросов
 * 3. Храните приватные ключи в безопасном месте (environment variables, secure storage)
 * 4. Валидируйте все входные данные на сервере
 * 5. Используйте rate limiting для предотвращения злоупотреблений
 * 6. Логируйте все операции для аудита
 * 
 * Пример безопасной передачи приватного ключа:
 * 
 * // На клиенте
 * const encryptedPrivateKey = await encryptPrivateKey(privateKey, userPassword);
 * 
 * // На сервере
 * const privateKey = await decryptPrivateKey(encryptedPrivateKey, userPassword);
 */
