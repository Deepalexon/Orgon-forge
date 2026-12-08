import { TokenType } from '@prisma/client';
import { compileSolidityJS } from '@/utils/solidityCompiler';
import { processContractTemplate, ContractParams } from '@/utils/contractTemplate';

export interface BuiltContract {
  sourceCode: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  abi: any[];
  bytecode: string;
}

/** Ошибка с HTTP-статусом для ответа API. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: string) {
    super(message);
  }
}

export function assertContractInput(contractType: unknown, params: unknown): asserts params is ContractParams {
  const validTokenTypes = Object.values(TokenType) as string[];
  if (typeof contractType !== 'string' || !validTokenTypes.includes(contractType) || contractType === 'orc10') {
    throw new ApiError(400, `Неверный тип контракта: ${String(contractType)}`);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = params as any;
  if (!p || !p.name || !p.symbol || p.decimals === undefined || p.decimals === null) {
    throw new ApiError(400, 'Не заданы параметры контракта: name, symbol, decimals');
  }
}

/**
 * Генерирует исходный код из шаблона и компилирует его.
 * Результат детерминирован: один и тот же вход даёт тот же bytecode,
 * поэтому при приёме подписанной транзакции его можно сверить повторно.
 */
export async function buildContract(contractType: string, params: ContractParams): Promise<BuiltContract> {
  const contractParams: ContractParams = {
    name: params.name,
    symbol: params.symbol,
    decimals: Number(params.decimals),
    initialSupply: params.initialSupply,
    url: params.url,
  };

  const templateResult = processContractTemplate(contractType, contractParams, true);
  if (!templateResult.success || !templateResult.template) {
    throw new ApiError(404, templateResult.error || 'Шаблон контракта не найден');
  }

  const compilation = await compileSolidityJS(templateResult.template, 'TokenContract');
  if (!compilation.success || !compilation.bytecode || !Array.isArray(compilation.abi)) {
    throw new ApiError(400, 'Ошибка компиляции контракта', compilation.error);
  }

  return {
    sourceCode: templateResult.template,
    abi: compilation.abi,
    bytecode: compilation.bytecode.replace(/^0x/, ''),
  };
}
