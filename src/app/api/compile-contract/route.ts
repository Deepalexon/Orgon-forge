import { NextRequest, NextResponse } from 'next/server';
import { compileSolidityJS } from '@/utils/solidityCompiler';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sourceCode, contractName = 'TokenContract' } = body;

    if (!sourceCode) {
      return NextResponse.json(
        { error: 'Source code is required' },
        { status: 400 }
      );
    }

    console.log('🔨 Компилируем контракт...');
    console.log('📄 Исходный код (первые 500 символов):', sourceCode.substring(0, 500));

    const compilationResult = await compileSolidityJS(sourceCode, contractName);

    if (!compilationResult.success) {
      console.error('❌ Ошибка компиляции:', compilationResult.error);
      return NextResponse.json(
        { 
          success: false,
          error: compilationResult.error,
          details: 'Ошибка компиляции Solidity контракта'
        },
        { status: 400 }
      );
    }

    console.log('✅ Контракт успешно скомпилирован');
    console.log('📊 Размер байткода:', compilationResult.bytecode.length, 'символов');

    return NextResponse.json({
      success: true,
      bytecode: compilationResult.bytecode,
      abi: compilationResult.abi,
      contractName: contractName,
      sourceCode: sourceCode,
      compilationInfo: {
        bytecodeLength: compilationResult.bytecode.length,
        abiLength: compilationResult.abi.length,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('❌ Ошибка API компиляции:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Внутренняя ошибка сервера при компиляции',
        details: error instanceof Error ? error.message : 'Неизвестная ошибка'
      },
      { status: 500 }
    );
  }
}