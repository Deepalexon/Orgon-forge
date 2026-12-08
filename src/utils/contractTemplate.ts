import fs from 'fs';
import path from 'path';

export interface ContractParams {
  name: string;
  symbol: string;
  decimals: number;
  initialSupply?: string;
  url?: string;
}

export interface TemplateResult {
  success: boolean;
  template?: string;
  error?: string;
  templateName?: string;
}

/**
 * Получить путь к файлу шаблона контракта
 */
export function getTemplatePath(contractType: string): string {
  const templateFileName = `${contractType.replace(/_/g, '-')}.template.sol`;
  return path.join(process.cwd(), 'src', 'templates', 'contracts', templateFileName);
}

/**
 * Проверить существование файла шаблона
 */
export function templateExists(contractType: string): boolean {
  const templatePath = getTemplatePath(contractType);
  return fs.existsSync(templatePath);
}

/**
 * Загрузить и обработать шаблон контракта
 */
export function processContractTemplate(
  contractType: string,
  params: ContractParams,
  includeInitialSupply: boolean = false
): TemplateResult {
  const templatePath = getTemplatePath(contractType);

  if (!templateExists(contractType)) {
    console.error('❌ Шаблон не найден:', templatePath);
    return {
      success: false,
      error: `Template file not found: ${contractType.replace(/_/g, '-')}.template.sol`
    };
  }

  try {
    let template = fs.readFileSync(templatePath, 'utf8');

    // Заменяем базовые плейсхолдеры
    template = template.replace(/CONTRACT_NAME_PLACEHOLDER/g, params.name);
    template = template.replace(/CONTRACT_SYMBOL_PLACEHOLDER/g, params.symbol);
    template = template.replace(/CONTRACT_DECIMALS_PLACEHOLDER/g, params.decimals.toString());

    // Заменяем дополнительные плейсхолдеры если указаны
    if (includeInitialSupply && params.initialSupply) {
      // Используем строковое представление для больших чисел, чтобы избежать переполнения
      let supplyWithDecimals: string;

      // Преобразуем initialSupply в строку и удаляем все запятые
      const initialSupplyStr = params.initialSupply.toString().replace(/,/g, '');

      // Проверяем, содержит ли число десятичную точку
      if (initialSupplyStr.includes('.')) {
        // Разделяем на целую и дробную части
        const [integerPart, decimalPart] = initialSupplyStr.split('.');

        // Вычисляем количество нулей, которые нужно добавить
        const zerosToAdd = params.decimals - decimalPart.length;

        if (zerosToAdd >= 0) {
          // Если дробная часть короче или равна decimals, добавляем нули
          supplyWithDecimals = integerPart + decimalPart + '0'.repeat(zerosToAdd);
        } else {
          // Если дробная часть длиннее decimals, обрезаем её
          supplyWithDecimals = integerPart + decimalPart.substring(0, params.decimals);
        }
      } else {
        // Если число целое, просто добавляем нули
        supplyWithDecimals = initialSupplyStr + '0'.repeat(params.decimals);
      }

      // Удаляем ведущие нули, но оставляем хотя бы один 0, если число равно 0
      supplyWithDecimals = supplyWithDecimals.replace(/^0+/, '') || '0';
      template = template.replace(/CONTRACT_INITIAL_SUPPLY_PLACEHOLDER/g, supplyWithDecimals);
    }

    if (params.url) {
      template = template.replace(/CONTRACT_URL_PLACEHOLDER/g, params.url);
    }

    console.log('✅ Код контракта сгенерирован');
    return {
      success: true,
      template: template,
      templateName: `${contractType.replace(/_/g, '-')}.template.sol`
    };

  } catch (error) {
    console.error('❌ Ошибка обработки шаблона:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Неизвестная ошибка при обработке шаблона'
    };
  }
}
