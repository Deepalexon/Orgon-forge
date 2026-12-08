'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { getCurrentWallet, decryptPrivateKeyData } from '@/utils/crypto';
import { Orc20Features, ContractType } from '@/types/contract';
import { TEXT } from '@/constants/text';
import { filterLatinOnly } from '@/utils/validation';
import { ButtonPrimary, ButtonCancel, ButtonGroup } from '@/components/ui/form-components';
import { downloadFile, downloadFileByExtension } from '@/utils/downloadFile';

// Простая форма для параметров контракта
interface ContractParamsFormProps {
  contractType: ContractType;
  onGenerate: (params: any) => void;
  loading: boolean;
  balanceData?: any;
  orc20Features?: Orc20Features;
  onFeatureChange?: (feature: keyof Orc20Features, value: boolean | string) => void;
}

function ContractParamsForm({ contractType, onGenerate, loading, balanceData, orc20Features, onFeatureChange }: ContractParamsFormProps) {
  const [params, setParams] = useState({
    name: '',
    symbol: '',
    decimals: 6,
    initialSupply: '1000000',
    url: 'https://forge.orgon.space/'
  });

  // Автоматически обновляем URL при изменении названия токена
  React.useEffect(() => {
    if (params.name.trim()) {
      setParams(prev => ({
        ...prev,
        url: `https://forge.orgon.space/${params.name.trim()}`
      }));
    } else {
      setParams(prev => ({
        ...prev,
        url: 'https://forge.orgon.space/'
      }));
    }
  }, [params.name]);

  // Проверяем, заблокирована ли форма из-за существующего ORC-10 токена
  const isFormBlocked = contractType === 'orc10' && balanceData?.rawData &&
    balanceData.rawData.asset_issued_ID && balanceData.rawData.asset_issued_ID !== '';

  const existingTokenInfo = isFormBlocked ? {
    name: balanceData.rawData?.asset_issued_name || 'Unknown',
    id: balanceData.rawData?.asset_issued_ID
  } : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormBlocked) {
      return; // Не отправляем форму, если она заблокирована
    }
    onGenerate(params);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Информационный блок о невозможности создания ORC-10 токена */}
      {isFormBlocked && existingTokenInfo && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-medium text-red-800 mb-1">
                Невозможно создать новый ORC-10 токен
              </h3>
              <p className="text-sm text-red-700">
                Вы уже создавали ORC-10 токен "{existingTokenInfo.name}" (ID: {existingTokenInfo.id}).
                В блокчейне Orgon можно создать только один ORC-10 токен на аккаунт.
              </p>
            </div>
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {TEXT.FORM_FIELDS.TOKEN_NAME}
        </label>
        <input
          type="text"
          value={params.name}
          onChange={(e) => setParams({...params, name: filterLatinOnly(e.target.value)})}
          className="w-full px-3 py-2 border-2 border-gray-300 rounded-md focus:outline-none focus:border-blue-500 text-gray-900"
          placeholder="MyToken"
          required
          readOnly={isFormBlocked}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {TEXT.FORM_FIELDS.TOKEN_SYMBOL}
        </label>
        <input
          type="text"
          value={params.symbol}
          onChange={(e) => setParams({...params, symbol: filterLatinOnly(e.target.value)})}
          className="w-full px-3 py-2 border-2 border-gray-300 rounded-md focus:outline-none focus:border-blue-500 text-gray-900"
          placeholder="MTK"
          required
          readOnly={isFormBlocked}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {TEXT.FORM_FIELDS.DECIMALS}
        </label>
        <input
          type="number"
          value={params.decimals}
          onChange={(e) => setParams({...params, decimals: parseInt(e.target.value) || 18})}
          className="w-full px-3 py-2 border-2 border-gray-300 rounded-md focus:outline-none focus:border-blue-500 text-gray-900"
          min="0"
          max="18"
          required
          readOnly={isFormBlocked}
        />
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
          <div className="flex items-start space-x-2">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 text-blue-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm text-blue-700">
                <span className="font-medium">{TEXT.INFO.DECIMAL_HELP}</span><br/>
                {TEXT.INFO.DECIMAL_EXAMPLE}
              </p>
              <p className="text-xs text-blue-600 mt-1">
                {contractType === 'orc10' ? TEXT.INFO.DECIMAL_HELP_ORC10 : TEXT.INFO.DECIMAL_HELP_ORC20}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {TEXT.FORM_FIELDS.INITIAL_SUPPLY}
        </label>
        <input
          type="text"
          value={params.initialSupply}
          onChange={(e) => setParams({...params, initialSupply: filterLatinOnly(e.target.value)})}
          className="w-full px-3 py-2 border-2 border-gray-300 rounded-md focus:outline-none focus:border-blue-500 text-gray-900"
          placeholder="1000000"
          readOnly={isFormBlocked}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {TEXT.FORM_FIELDS.TOKEN_URL} (опционально)
        </label>
        <input
          type="url"
          value={params.url}
          onChange={(e) => setParams({...params, url: filterLatinOnly(e.target.value)})}
          className="w-full px-3 py-2 border-2 border-gray-300 rounded-md focus:outline-none focus:border-blue-500 text-gray-900"
          placeholder="https://forge.orgon.space/MyToken"
          readOnly={isFormBlocked}
        />
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
          <div className="flex items-start space-x-2">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 text-blue-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm text-blue-700">
                <span className="font-medium">Важная информация:</span> {TEXT.INFO.URL_AUTO_FORMAT}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Выбор функций ORC-20 */}
      {contractType.startsWith('orc20') && orc20Features && onFeatureChange && (
        <div className="bg-purple-50 rounded-lg p-6 border border-purple-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <div className="w-1 h-6 bg-purple-500 rounded-full mr-3"></div>
            {TEXT.ORC20_FEATURES.TITLE}
          </h3>

          <div className="space-y-4">
            {/* Mintable функция */}
            <div className="flex items-center">
              <input
                id="mintable"
                type="checkbox"
                checked={orc20Features.mintable}
                onChange={(e) => onFeatureChange('mintable', e.target.checked)}
                className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                disabled={isFormBlocked}
              />
              <label htmlFor="mintable" className="ml-3 text-sm font-medium text-gray-700">
                {TEXT.ORC20_FEATURES.MINTABLE}
              </label>
            </div>

            {/* WithList функция */}
            <div className="space-y-3">
              <div className="flex items-center">
                <input
                  id="withList"
                  type="checkbox"
                  checked={orc20Features.withList}
                  onChange={(e) => onFeatureChange('withList', e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  disabled={isFormBlocked}
                />
                <label htmlFor="withList" className="ml-3 text-sm font-medium text-gray-700">
                  {TEXT.ORC20_FEATURES.WHITELIST}
                </label>
              </div>

              {/* Выбор типа списка */}
              {orc20Features.withList && (
                <div className="ml-7 space-y-2">
                  <div className="flex items-center">
                    <input
                      id="blacklist"
                      type="radio"
                      name="listType"
                      value="blacklist"
                      checked={orc20Features.listType === 'blacklist'}
                      onChange={(e) => onFeatureChange('listType', e.target.value)}
                      className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                      disabled={isFormBlocked}
                    />
                    <label htmlFor="blacklist" className="ml-3 text-sm text-gray-700">
                      {TEXT.ORC20_FEATURES.BLACKLIST}
                    </label>
                  </div>
                  <div className="flex items-center">
                    <input
                      id="whitelist"
                      type="radio"
                      name="listType"
                      value="whitelist"
                      checked={orc20Features.listType === 'whitelist'}
                      onChange={(e) => onFeatureChange('listType', e.target.value)}
                      className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                      disabled={isFormBlocked}
                    />
                    <label htmlFor="whitelist" className="ml-3 text-sm text-gray-700">
                      {TEXT.ORC20_FEATURES.WHITELIST_DESC}
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || isFormBlocked}
        className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isFormBlocked ? TEXT.BUTTONS.IMPOSSIBLE_CREATE_ORC10 : (loading ? TEXT.BUTTONS.GENERATING : TEXT.BUTTONS.GENERATE)}
      </button>
    </form>
  );
}

interface ContractWizardProps {
  contractType: ContractType;
  orc20Features?: Orc20Features;
  onStepChange?: (step: string) => void;
  balanceData?: any;
  onFeatureChange?: (feature: keyof Orc20Features, value: boolean | string) => void;
  onReset?: () => void;
}

interface CompilationResult {
  success: boolean;
  bytecode: string;
  abi: any[];
  contractName: string;
  sourceCode: string;
  compilationInfo: {
    bytecodeLength: number;
    abiLength: number;
    timestamp: string;
  };
}

interface DeploymentResult {
  success: boolean;
  deployment: {
    contractAddress: string;
    transactionHash: string;
    transactionUrl?: string;
    network: string;
    deployer: string;
    timestamp: string;
    tokenId?: string; // Для ORC-10
  };
  token?: {
    id: string;
    name: string;
    symbol: string;
    type: string;
    isDeployed: boolean;
    status: 'pending' | 'created' | 'cancelled';
    deployedTx: string;
    tokenId?: string; // Для ORC-20
  };
}

type WizardStep = 'form' | 'compilation' | 'deployment' | 'success';

// Компонент для отображения результатов компиляции
interface CompilationResultsProps {
  result: CompilationResult;
  activeTab: 'bytecode' | 'abi' | 'info' | 'source';
  onTabChange: (tab: 'bytecode' | 'abi' | 'info' | 'source') => void;
}

function CompilationResults({ result, activeTab, onTabChange }: CompilationResultsProps) {
  const [copied, setCopied] = useState<string | null>(null);
  // Состояние для отслеживания открытых аккордеонов в списке функций
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Используем утилиту для скачивания файлов
  const handleDownloadFile = (content: string, filename: string, type: string) => {
    downloadFileByExtension({
      content,
      filename,
      successMessage: `${filename} успешно скачан`,
      errorMessage: `${filename} недоступен для скачивания`
    });
  };

  const formatBytecode = (bytecode: string) => {
    // Разбиваем байткод на строки по 64 символа для лучшей читаемости
    return bytecode.match(/.{1,64}/g)?.join('\n') || bytecode;
  };

  const formatABI = (abi: any[]) => {
    return JSON.stringify(abi, null, 2);
  };

  const highlightSolidity = (code: string) => {
    // Простая подсветка синтаксиса для Solidity
    return code
      .replace(/\b(pragma|contract|function|modifier|event|struct|enum|mapping|address|uint|string|bool|bytes|public|private|internal|external|view|pure|payable|returns|require|assert|revert|emit|constructor|fallback|receive)\b/g,
        '<span class="text-blue-400 font-semibold">$1</span>')
      .replace(/\b(if|else|for|while|do|break|continue|return|new|delete|this|super)\b/g,
        '<span class="text-purple-400 font-semibold">$1</span>')
      .replace(/\b(true|false|null)\b/g,
        '<span class="text-yellow-400">$1</span>')
      .replace(/(\/\/.*$)/gm,
        '<span class="text-green-400">$1</span>')
      .replace(/(\/\*[\s\S]*?\*\/)/g,
        '<span class="text-green-400">$1</span>');
  };

  return (
    <div className="space-y-4">
      {/* Табы */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8">
          {[
            { id: 'info', name: TEXT.TABLE.INFO_TAB },
            { id: 'source', name: TEXT.TABLE.SOURCE_TAB },
            { id: 'bytecode', name: TEXT.TABLE.BYTECODE_TAB },
            { id: 'abi', name: TEXT.TABLE.ABI_TAB }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id as 'bytecode' | 'abi' | 'info' | 'source')}
              className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab.id
                  ? 'border-purple-500 text-purple-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.name}
            </button>
          ))}
        </nav>
      </div>

      {/* Контент табов */}
      <div className="min-h-96">
        {activeTab === 'info' && (
          <div className="space-y-4">
            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <h4 className="font-semibold text-purple-800 mb-2">{TEXT.COMPILATION.SUCCESS_TITLE}</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium text-purple-700">{TEXT.COMPILATION.CONTRACT_NAME}</span>
                  <p className="text-purple-600 font-mono">{result.contractName}</p>
                </div>
                <div>
                  <span className="font-medium text-purple-700">{TEXT.COMPILATION.BYTECODE_SIZE}</span>
                  <p className="text-purple-600">{result.compilationInfo.bytecodeLength} байт</p>
                </div>
                <div>
                  <span className="font-medium text-purple-700">{TEXT.COMPILATION.ABI_FUNCTIONS_COUNT}</span>
                  <p className="text-purple-600">{result.compilationInfo.abiLength}</p>
                </div>
                <div>
                  <span className="font-medium text-purple-700">{TEXT.COMPILATION.COMPILATION_TIME}</span>
                  <p className="text-purple-600">{new Date(result.compilationInfo.timestamp).toLocaleTimeString()}</p>
                </div>
              </div>
            </div>

            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <h4 className="font-semibold text-purple-800 mb-3">{TEXT.COMPILATION.FUNCTIONS}</h4>

              <div className="space-y-2">
                {/* Группируем функции по типу (read/write) */}
                {(() => {
                  // Разделяем функции на read и write
                  const readFunctions = result.abi.filter(item => 
                    item.stateMutability === 'view' || item.stateMutability === 'pure');
                  
                  const writeFunctions = result.abi.filter(item => 
                    item.stateMutability === 'nonpayable' || item.stateMutability === 'payable');
                  
                  return (
                    <>
                      {/* Секция Read функций */}
                      <div className="mb-3">
                        <button
                          onClick={() => setOpenAccordion(openAccordion === 'read' ? null : 'read')}
                          className="w-full flex items-center justify-between bg-green-50 hover:bg-green-100 rounded-lg p-3 border border-green-200 transition-colors"
                        >
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-green-800">Функции чтения (Read)</span>
                            <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                              {readFunctions.length}
                            </span>
                          </div>
                          <svg 
                            className={`w-5 h-5 text-green-600 transition-transform ${openAccordion === 'read' ? 'transform rotate-180' : ''}`}
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                        
                        {/* Содержимое аккордеона */}
                        {openAccordion === 'read' && (
                          <div className="mt-2 space-y-2 pl-2 border-l-2 border-green-200">
                            {readFunctions.map((item, index) => (
                              <div key={index} className="flex items-center justify-between bg-white rounded p-2 border">
                                <div className="flex items-center space-x-2">
                                  <span className="font-medium text-green-700">{item.name || 'constructor'}</span>
                                  <span className="text-green-600 text-sm">({item.type})</span>
                                </div>
                                <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                                  {item.stateMutability || 'view'}
                                </span>
                              </div>
                            ))}
                            {readFunctions.length === 0 && (
                              <div className="text-center py-3 text-gray-500">
                                Нет функций чтения
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      
                      {/* Секция Write функций */}
                      <div>
                        <button
                          onClick={() => setOpenAccordion(openAccordion === 'write' ? null : 'write')}
                          className="w-full flex items-center justify-between bg-orange-50 hover:bg-orange-100 rounded-lg p-3 border border-orange-200 transition-colors"
                        >
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-orange-800">Функции записи (Write)</span>
                            <span className="text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded">
                              {writeFunctions.length}
                            </span>
                          </div>
                          <svg 
                            className={`w-5 h-5 text-orange-600 transition-transform ${openAccordion === 'write' ? 'transform rotate-180' : ''}`}
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                        
                        {/* Содержимое аккордеона */}
                        {openAccordion === 'write' && (
                          <div className="mt-2 space-y-2 pl-2 border-l-2 border-orange-200">
                            {writeFunctions.map((item, index) => (
                              <div key={index} className="flex items-center justify-between bg-white rounded p-2 border">
                                <div className="flex items-center space-x-2">
                                  <span className="font-medium text-orange-700">{item.name || 'constructor'}</span>
                                  <span className="text-orange-600 text-sm">({item.type})</span>
                                </div>
                                <span className="text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded">
                                  {item.stateMutability || 'nonpayable'}
                                </span>
                              </div>
                            ))}
                            {writeFunctions.length === 0 && (
                              <div className="text-center py-3 text-gray-500">
                                Нет функций записи
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'source' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-800">{TEXT.COMPILATION.SOURCE_CODE}</h4>
              <div className="flex space-x-2">
                <button
                  onClick={() => copyToClipboard(result.sourceCode, 'source')}
                  className="flex items-center space-x-2 px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  <span>{copied === 'source' ? 'Скопировано!' : 'Копировать'}</span>
                </button>
                <button
                  onClick={() => handleDownloadFile(result.sourceCode, `${result.contractName}.sol`, 'text/plain')}
                  className="flex items-center space-x-2 px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  <span>Скачать</span>
                </button>
              </div>
            </div>
            <div className="bg-gray-900 text-gray-100 p-4 rounded-lg font-mono text-sm overflow-auto max-h-96">
              <pre
                className="whitespace-pre-wrap"
                dangerouslySetInnerHTML={{ __html: highlightSolidity(result.sourceCode) }}
              />
            </div>
            <div className="text-xs text-gray-500">
              Строк кода: {result.sourceCode.split('\n').length}
            </div>
          </div>
        )}

        {activeTab === 'bytecode' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-800">{TEXT.COMPILATION.BYTECODE}</h4>
              <div className="flex space-x-2">
                <button
                  onClick={() => copyToClipboard(result.bytecode, 'bytecode')}
                  className="flex items-center space-x-2 px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  <span>{copied === 'bytecode' ? 'Скопировано!' : 'Копировать'}</span>
                </button>
                <button
                  onClick={() => handleDownloadFile(result.bytecode, `${result.contractName}_bytecode.txt`, 'text/plain')}
                  className="flex items-center space-x-2 px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  <span>Скачать</span>
                </button>
              </div>
            </div>
            <div className="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-sm overflow-auto max-h-96">
              <pre className="whitespace-pre-wrap">{formatBytecode(result.bytecode)}</pre>
            </div>
            <div className="text-xs text-gray-500">
              Размер: {result.bytecode.length} символов ({result.compilationInfo.bytecodeLength} байт)
            </div>
          </div>
        )}

        {activeTab === 'abi' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-800">{TEXT.COMPILATION.ABI}</h4>
              <div className="flex space-x-2">
                <button
                  onClick={() => copyToClipboard(formatABI(result.abi), 'abi')}
                  className="flex items-center space-x-2 px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  <span>{copied === 'abi' ? 'Скопировано!' : 'Копировать'}</span>
                </button>
                <button
                  onClick={() => handleDownloadFile(formatABI(result.abi), `${result.contractName}_abi.json`, 'application/json')}
                  className="flex items-center space-x-2 px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  <span>Скачать</span>
                </button>
              </div>
            </div>
            <div className="bg-gray-900 text-blue-400 p-4 rounded-lg font-mono text-sm overflow-auto max-h-96">
              <pre className="whitespace-pre-wrap">{formatABI(result.abi)}</pre>
            </div>
            <div className="text-xs text-gray-500">
              Количество функций: {result.abi.length}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ContractWizard({ contractType, orc20Features, onStepChange, balanceData, onFeatureChange, onReset }: ContractWizardProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>('form');
  const [activeCompilationTab, setActiveCompilationTab] = useState<'bytecode' | 'abi' | 'info' | 'source'>('info');

  // Уведомляем родительский компонент об изменении этапа
  React.useEffect(() => {
    onStepChange?.(currentStep);
  }, [currentStep, onStepChange]);

  // Сбрасываем состояние при изменении типа контракта
  React.useEffect(() => {
    handleReset();
  }, [contractType]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Данные для передачи между этапами
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [compilationResult, setCompilationResult] = useState<CompilationResult | null>(null);
  const [deploymentResult, setDeploymentResult] = useState<DeploymentResult | null>(null);
  const [contractParams, setContractParams] = useState<any>(null);

  // Состояние для модального окна подтверждения деплоя
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [modalPassword, setModalPassword] = useState('');
  const [modalError, setModalError] = useState('');
  const [isDeployLoading, setIsDeployLoading] = useState(false);

  const handleGenerateCode = async (params: any) => {
    setLoading(true);
    setError(null);

    try {
      console.log('Генерируем код контракта...');

      const response = await fetch('/api/generate-contract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contractType,
          params,
          issuer: '0x1234567890123456789012345678901234567890' // TODO: получить из кошелька
        }),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error || 'Ошибка генерации кода');
        return;
      }

      setGeneratedCode(result.sourceCode);
      setContractParams(result.parameters);

      // Для ORC-10 переходим сразу к деплою, для ORC-20 - к компиляции
      if (contractType === 'orc10') {
        setCurrentStep('deployment');
        console.log('ORC-10 код сгенерирован, переходим к деплою');
      } else {
        setCurrentStep('compilation');
        console.log('ORC-20 код сгенерирован, переходим к компиляции');
      }

    } catch (err) {
      console.error('Ошибка генерации:', err);
      setError(err instanceof Error ? err.message : 'Ошибка генерации кода');
    } finally {
      setLoading(false);
    }
  };

  const handleCompile = async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('Компилируем контракт...');

      const response = await fetch('/api/compile-contract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourceCode: generatedCode,
          contractName: 'TokenContract'
        }),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error || 'Ошибка компиляции');
        return;
      }

      setCompilationResult(result);
      setCurrentStep('deployment');
      console.log('Контракт скомпилирован, переходим к деплою');

    } catch (err) {
      console.error('Ошибка компиляции:', err);
      setError(err instanceof Error ? err.message : 'Ошибка компиляции');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndDeploy = async () => {
    // Проверяем подключение кошелька
    const currentWallet = getCurrentWallet();
    if (!currentWallet) {
      setError('Кошелек не подключен. Пожалуйста, подключите кошелек.');
      return;
    }

    // Показываем модальное окно для ввода пароля
    setShowPasswordModal(true);
    setModalError('');
  };

  const handlePasswordSubmit = async () => {
    if (!modalPassword) {
      setModalError('Пароль обязателен');
      return;
    }

    setIsDeployLoading(true);
    setModalError('');

    try {
      if (contractType === 'orc10') {
        // Для ORC-10 используем специальный API
        console.log('Загружаем ORC-10 токен...');

        // Получаем текущий кошелек
        const currentWallet = getCurrentWallet();
        if (!currentWallet) {
          setModalError('Кошелек не подключен. Пожалуйста, подключите кошелек.');
          return;
        }

        // Расшифровываем приватный ключ
        const privateKey = await decryptPrivateKeyData(currentWallet.encryptedData, modalPassword);
        if (!privateKey) {
          setModalError('Неверный пароль.');
          return;
        }

        const deployResponse = await fetch('/api/deploy-orc10', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'deploy',
            params: {
              name: contractParams?.name || 'MyToken',
              abbreviation: contractParams?.symbol || 'MTK',
              url: contractParams?.url || '',
              totalSupply: parseInt(contractParams?.initialSupply || '1000000'),
              precision: contractParams?.decimals || 18,
              privateKey: privateKey
            }
          }),
        });

        const deployResult = await deployResponse.json();

        if (!deployResult.success) {
          setModalError(deployResult.error || 'Ошибка деплоя ORC-10 токена');
          return;
        }

        setDeploymentResult(deployResult);
        setCurrentStep('success');
        console.log('ORC-10 токен успешно задеплоен!');

        // Закрываем модальное окно
        setShowPasswordModal(false);
        setModalPassword('');
        setModalError('');

      } else {
        // Для ORC-20 используем стандартный процесс
        console.log('Сохраняем контракт в БД...');

        // Получаем текущий кошелек
        const currentWallet = getCurrentWallet();
        if (!currentWallet) {
          setModalError('Кошелек не подключен. Пожалуйста, подключите кошелек.');
          return;
        }

        // Расшифровываем приватный ключ для получения адреса
        const privateKey = await decryptPrivateKeyData(currentWallet.encryptedData, modalPassword);
        if (!privateKey) {
          setModalError('Неверный пароль.');
          return;
        }

        // Деплоим контракт (генерация, компиляция, Загрузка и сохранение в одном запросе)
        const deployResponse = await fetch('/api/deploy-contract', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contractType,
            params: contractParams,
            issuer: currentWallet.address,
            privateKey: privateKey
          }),
        });

        const deployResult = await deployResponse.json();

        if (!deployResult.success) {
          setModalError(deployResult.error || 'Ошибка деплоя контракта');
          return;
        }

        setDeploymentResult(deployResult);
        setCurrentStep('success');

        // Для всех типов токенов показываем сообщение об ожидании подтверждения
        if (deployResult.token) {
          console.log(`${contractType} токен отправлен на деплой, ждем 171 секунду перед проверкой...`);
          // Запускаем проверку статуса токена через 171 секунду
          // Используем tokenId (реальный адрес контракта/assetIssueID) для проверки статуса в Gate API
          setTimeout(async () => {
            await checkTokenStatus(deployResult.token.tokenId);
          }, 30_000); // 171 секунда
        } else {
          console.log('Контракт успешно задеплоен!');
        }

        // Закрываем модальное окно
        setShowPasswordModal(false);
        setModalPassword('');
        setModalError('');
      }

    } catch (err) {
      console.error('Ошибка деплоя:', err);
      setModalError(err instanceof Error ? err.message : 'Ошибка деплоя');
    } finally {
      setIsDeployLoading(false);
    }
  };

  const checkTokenStatus = async (tokenId: string) => {
    try {
      console.log('🔍 Проверяем статус токена:', tokenId, 'тип:', contractType);

      const response = await fetch('/api/tokens/check-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tokenId,
          tokenType: contractType
        }),
      });

      console.log('🔍 Статус ответа check-status API:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('🔍 Ошибка HTTP:', response.status, errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.json();
      console.log('🔍 Результат проверки статуса:', result);

      if (result.success) {
        console.log('✅ Токен успешно создан:', result.token);

        // Обновляем deploymentResult с информацией о создании токена
        setDeploymentResult(prev => prev && prev.token ? {
          ...prev,
          token: {
            ...prev.token,
            isDeployed: true,
            status: 'created',
            // Добавляем дополнительные данные из Gate API
            ...(result.token && {
              name: result.token.name,
              symbol: result.token.symbol,
              decimals: result.token.decimals,
              type: result.token.type,
              issuer_address: result.token.issuer_address,
              owner_address: result.token.owner_address,
              total_supply: result.token.total_supply
            })
          }
        } : null);

        // Показываем уведомление об успешном создании токена
        toast.success(`Токен ${result.token?.name || tokenId} успешно создан в блокчейне!`);
      } else {
        console.log('❌ Токен не создан или отменен:', result.error);

        // Обновляем deploymentResult с информацией об отмене токена
        setDeploymentResult(prev => prev && prev.token ? {
          ...prev,
          token: {
            ...prev.token,
            isDeployed: false,
            status: 'cancelled'
          }
        } : null);

        // Показываем уведомление об отмене токена
        toast.error(`Создание токена было отменено: ${result.error}`);
      }
    } catch (error) {
      console.error('🔍 Ошибка при проверке статуса токена:', error);

      // В случае ошибки считаем токен отмененным
      setDeploymentResult(prev => prev && prev.token ? {
        ...prev,
        token: {
          ...prev.token,
          isDeployed: false,
          status: 'cancelled'
        }
      } : null);

      toast.error('Ошибка при проверке статуса токена');
    }
  };

  const handleReset = () => {
    setCurrentStep('form');
    setGeneratedCode('');
    setCompilationResult(null);
    setDeploymentResult(null);
    setContractParams(null);
    setError(null);
    setActiveCompilationTab('info');
    setShowPasswordModal(false);
    setModalPassword('');
    setModalError('');
    setIsDeployLoading(false);
    onReset?.();
  };

  const renderStep = () => {
    switch (currentStep) {
      case 'form':
        return (
          <div className="space-y-6">
            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <h3 className="text-lg font-semibold text-purple-800 mb-2">{TEXT.STEPS.STEP_1}</h3>
              <p className="text-purple-600">{TEXT.INFO.STEP_1_DESC}</p>
            </div>

            <ContractParamsForm
              contractType={contractType}
              onGenerate={handleGenerateCode}
              loading={loading}
              balanceData={balanceData}
              orc20Features={orc20Features}
              onFeatureChange={onFeatureChange}
            />
          </div>
        );

      case 'compilation':
        return (
          <div className="space-y-6">
            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <h3 className="text-lg font-semibold text-purple-800 mb-2">{TEXT.STEPS.STEP_2}</h3>
              <p className="text-purple-600">
                {compilationResult
                  ? 'Контракт успешно скомпилирован! Просмотрите результаты ниже.'
                  : TEXT.INFO.STEP_2_DESC
                }
              </p>
            </div>

            {!compilationResult ? (
              <div className="space-y-4">
                {/* Индикатор загрузки */}
                {loading && (
                  <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                    <div className="flex items-center space-x-3">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-purple-600"></div>
                      <div>
                        <p className="text-purple-800 font-medium">Компилируем контракт...</p>
                        <p className="text-purple-600 text-sm">Это может занять несколько секунд</p>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleCompile}
                  disabled={loading}
                  className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? (
                    <div className="flex items-center justify-center space-x-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Компилируем...</span>
                    </div>
                  ) : (
                    'Скомпилировать контракт'
                  )}
                </button>

                <button
                  onClick={handleReset}
                  className="w-full bg-gray-500 text-white py-2 px-4 rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Начать заново
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Результаты компиляции */}
                <CompilationResults
                  result={compilationResult}
                  activeTab={activeCompilationTab}
                  onTabChange={setActiveCompilationTab}
                />

                {/* Кнопки действий */}
                <div className="flex space-x-4">
                  <button
                    onClick={() => setCurrentStep('deployment')}
                    className="flex-1 bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700 transition-colors"
                  >
                    Перейти к деплою
                  </button>
                  <button
                    onClick={handleReset}
                    className="flex-1 bg-gray-500 text-white py-3 px-4 rounded-lg hover:bg-gray-600 transition-colors"
                  >
                    Начать заново
                  </button>
                </div>
              </div>
            )}
          </div>
        );

      case 'deployment':
        return (
          <div className="space-y-6">
            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <h3 className="text-lg font-semibold text-purple-800 mb-2">{TEXT.STEPS.STEP_3}</h3>
              <p className="text-purple-600">{TEXT.INFO.STEP_3_DESC}</p>
            </div>

            {/* Показываем результаты компиляции для ORC-20 */}
            {contractType.startsWith('orc20') && compilationResult && (
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-gray-800">Результаты компиляции</h4>
                <CompilationResults
                  result={compilationResult}
                  activeTab={activeCompilationTab}
                  onTabChange={setActiveCompilationTab}
                />
              </div>
            )}

            <button
              onClick={handleSaveAndDeploy}
              disabled={loading}
              className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Загружаем...' : 'Загрузить в блокчейн'}
            </button>

            <button
              onClick={handleReset}
              className="w-full bg-gray-500 text-white py-2 px-4 rounded-lg hover:bg-gray-600"
            >
              Начать заново
            </button>
          </div>
        );

      case 'success':
        return (
          <div className="space-y-6">
            <div className={`${contractType.startsWith('orc20') ? 'bg-yellow-50 border-yellow-200' : 'bg-green-50 border-green-200'} rounded-lg p-4`}>
              <h3 className={`text-lg font-semibold mb-2 ${contractType.startsWith('orc20') ? 'text-yellow-800' : 'text-green-800'}`}>
                {contractType.startsWith('orc20') ? 'Токен отправлен на создание' : TEXT.HEADERS.SUCCESS}
              </h3>
              <p className={`${contractType.startsWith('orc20') ? 'text-yellow-600' : 'text-green-600'}`}>
                {contractType.startsWith('orc20')
                  ? 'Токен отправлен на создание в блокчейн.'
                  : TEXT.INFO.SUCCESS_DESC
                }
              </p>
            </div>

            {deploymentResult && (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <h4 className="text-lg font-semibold text-gray-800 mb-4">{TEXT.DEPLOYMENT.DETAILS_TITLE}</h4>

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.CONTRACT_TYPE}</span>
                    <span className="text-sm text-gray-800">{contractType}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.TOKEN_NAME}</span>
                    <span className="text-sm text-gray-800">{contractParams?.name}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.TOKEN_SYMBOL}</span>
                    <span className="text-sm text-gray-800">{contractParams?.symbol}</span>
                  </div>

                  {deploymentResult.token && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-600">Статус токена:</span>
                      <span className={`text-sm font-medium px-2 py-1 rounded-full ${
                        deploymentResult.token.status === 'created'
                          ? 'bg-green-100 text-green-800'
                          : deploymentResult.token.status === 'cancelled'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {deploymentResult.token.status === 'created'
                          ? 'Создан'
                          : deploymentResult.token.status === 'cancelled'
                          ? 'Отменен блокчейном'
                          : 'В ожидании'
                        }
                      </span>
                    </div>
                  )}

                  {deploymentResult.deployment && (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-600">
                          {contractType === 'orc10' ? TEXT.DEPLOYMENT.TOKEN_ID : TEXT.DEPLOYMENT.CONTRACT_ADDRESS}
                        </span>
                        <span className="text-sm text-gray-800 font-mono">
                          {deploymentResult.deployment.tokenId || deploymentResult.deployment.contractAddress}
                        </span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.TRANSACTION}</span>
                        {deploymentResult.deployment.transactionUrl ? (
                          <a
                            href={deploymentResult.deployment.transactionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm text-accent text-gray-600 hover:text-red-700 font-medium transition-colors underline decoration-accent decoration-2 underline-offset-2"
                          >
                            <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.TRANSACTION_URL}</span>
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                              />
                            </svg>
                          </a>
                        ) : (
                          <span className="text-sm text-gray-500">{TEXT.DEPLOYMENT.NOT_AVAILABLE}</span>
                        )}
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.NETWORK}</span>
                        <span className="text-sm text-gray-800">{deploymentResult.deployment.network}</span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-600">{TEXT.DEPLOYMENT.DEPLOYER}</span>
                        <span className="text-sm text-gray-800 font-mono">
                          {deploymentResult.deployment.deployer}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleReset}
              className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700"
            >
              {TEXT.BUTTONS.CREATE_NEW}
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-6xl mx-auto">

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-semibold mb-2">Ошибка:</h3>
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {renderStep()}

      {/* Модальное окно для ввода пароля */}
      {showPasswordModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Подтверждение деплоя
            </h3>

            <div className="mb-4 p-4 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600 mb-2">
                <strong>Тип токена:</strong> {contractType === 'orc10' ? 'ORC-10' : 'ORC-20'}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <strong>Название:</strong> {contractParams?.name || 'MyToken'}
              </p>
              <p className="text-sm text-gray-600">
                <strong>Символ:</strong> {contractParams?.symbol || 'MTK'}
              </p>
            </div>

            <div className="mb-6">
              <label htmlFor="modalPassword" className="block text-sm font-medium text-gray-700 mb-2">
                Введите пароль для подтверждения *
              </label>
              <input
                type="password"
                id="modalPassword"
                value={modalPassword}
                onChange={(e) => setModalPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isDeployLoading) {
                    e.preventDefault();
                    if (modalPassword) {
                      handlePasswordSubmit();
                    } else {
                      setModalError('Пароль обязателен');
                    }
                  }
                }}
                placeholder="Введите пароль"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                autoFocus
              />
              {modalError && (
                <p className="mt-2 text-sm text-red-600">{modalError}</p>
              )}
            </div>

            <ButtonGroup className="flex space-x-3">
              <ButtonCancel
                onClick={() => {
                  setShowPasswordModal(false);
                  setModalPassword('');
                  setModalError('');
                }}
                disabled={isDeployLoading}
              >
                Отмена
              </ButtonCancel>
              <ButtonPrimary
                onClick={handlePasswordSubmit}
                disabled={isDeployLoading}
                loading={isDeployLoading}
              >
                Подтвердить
              </ButtonPrimary>
            </ButtonGroup>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
