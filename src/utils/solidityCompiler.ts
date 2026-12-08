import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execAsync = promisify(exec);

export interface CompilationResult {
  bytecode: string;
  abi: any[];
  success: boolean;
  error?: string;
}

export async function compileSolidity(sourceCode: string, contractName: string = 'TokenContract'): Promise<CompilationResult> {
  try {
    // Создаем временный файл для компиляции
    const tempDir = path.join(process.cwd(), 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const tempFile = path.join(tempDir, `${contractName}.sol`);
    fs.writeFileSync(tempFile, sourceCode);

    // Компилируем через solc
    const command = `solc --bin --abi --optimize ${tempFile}`;
    const { stdout, stderr } = await execAsync(command);

    // Удаляем временный файл
    fs.unlinkSync(tempFile);

    if (stderr) {
      console.error('Compilation stderr:', stderr);
    }

    // Парсим результат
    const lines = stdout.split('\n');
    let bytecode = '';
    let abi = '';

    let currentSection = '';
    for (const line of lines) {
      if (line.includes('Binary:')) {
        currentSection = 'binary';
        continue;
      }
      if (line.includes('Contract JSON ABI')) {
        currentSection = 'abi';
        continue;
      }
      
      if (currentSection === 'binary' && line.trim()) {
        bytecode += line.trim();
      }
      if (currentSection === 'abi' && line.trim()) {
        abi += line.trim();
      }
    }

    if (!bytecode || !abi) {
      return {
        bytecode: '',
        abi: [],
        success: false,
        error: 'Не удалось извлечь bytecode или ABI из результата компиляции'
      };
    }

    // Парсим ABI
    let parsedAbi;
    try {
      parsedAbi = JSON.parse(abi);
    } catch (e) {
      return {
        bytecode: '',
        abi: [],
        success: false,
        error: 'Ошибка парсинга ABI: ' + (e as Error).message
      };
    }

    return {
      bytecode: '0x' + bytecode,
      abi: parsedAbi,
      success: true
    };

  } catch (error) {
    console.error('Compilation error:', error);
    return {
      bytecode: '',
      abi: [],
      success: false,
      error: error instanceof Error ? error.message : 'Неизвестная ошибка компиляции'
    };
  }
}

// Альтернативный метод через solc-js (если solc не установлен)
export async function compileSolidityJS(sourceCode: string, contractName: string = 'TokenContract'): Promise<CompilationResult> {
  try {
    // Используем установленную версию solc 0.5.10
    const solc = require('solc');
    
    const input = {
      language: 'Solidity',
      sources: {
        [`${contractName}.sol`]: {
          content: sourceCode
        }
      },
      settings: {
        optimizer: {
          enabled: true,
          runs: 200
        },
        evmVersion: "byzantium", // Используем byzantium для 0.5.10
        outputSelection: {
          '*': {
            '*': ['*']
          }
        }
      }
    };

    const output = JSON.parse(solc.compile(JSON.stringify(input)));
    
    if (output.errors && output.errors.length > 0) {
      const errors = output.errors.map((e: any) => e.message).join('\n');
      return {
        bytecode: '',
        abi: [],
        success: false,
        error: errors
      };
    }

    const contract = output.contracts[`${contractName}.sol`][contractName];
    
    if (!contract) {
      return {
        bytecode: '',
        abi: [],
        success: false,
        error: `Контракт ${contractName} не найден в результате компиляции`
      };
    }

    return {
      bytecode: contract.evm.bytecode.object,
      abi: contract.abi,
      success: true
    };

  } catch (error) {
    console.error('Compilation error with specific version:', error);
    
    // Fallback: попробуем с текущей версией solc
    try {
      console.log('Пробуем fallback с текущей версией solc...');
      const solc = require('solc');
      
      const input = {
        language: 'Solidity',
        sources: {
          [`${contractName}.sol`]: {
            content: sourceCode
          }
        },
        settings: {
          optimizer: {
            enabled: true,
            runs: 200
          },
          evmVersion: "byzantium",
          outputSelection: {
            '*': {
              '*': ['*']
            }
          }
        }
      };

      const output = JSON.parse(solc.compile(JSON.stringify(input)));
      
      if (output.errors && output.errors.length > 0) {
        const errors = output.errors.map((e: any) => e.message).join('\n');
        return {
          bytecode: '',
          abi: [],
          success: false,
          error: `Fallback compilation failed: ${errors}`
        };
      }

      const contract = output.contracts[`${contractName}.sol`][contractName];
      
      if (!contract) {
        return {
          bytecode: '',
          abi: [],
          success: false,
          error: `Fallback: Контракт ${contractName} не найден в результате компиляции`
        };
      }

      return {
        bytecode: contract.evm.bytecode.object,
        abi: contract.abi,
        success: true
      };
      
    } catch (fallbackError) {
      console.error('Fallback compilation also failed:', fallbackError);
      return {
        bytecode: '',
        abi: [],
        success: false,
        error: `Ошибка компиляции: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`
      };
    }
  }
}
