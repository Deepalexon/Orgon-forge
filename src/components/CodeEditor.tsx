'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import SyntaxHighlighter from 'react-syntax-highlighter/dist/esm/prism';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { downloadFileByExtension } from '@/utils/downloadFile';

interface CodeEditorProps {
  code: string;
  language?: 'solidity' | 'json' | 'text';
  title?: string;
  contractType?: string;
}

export default function CodeEditor({ code, language, title, contractType }: CodeEditorProps) {
  const [copied, setCopied] = useState(false);

  // Определяем язык по умолчанию на основе contractType, если language не указан
  const defaultLanguage = contractType === 'orc10' ? 'text' : 'solidity';
  const currentLanguage = language || defaultLanguage;

  // Для txt файлов используем простой текст без подсветки
  const shouldUseSyntaxHighlighter = currentLanguage !== 'text';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Код скопирован в буфер обмена!');
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy code:', error);
      toast.error('Ошибка при копировании кода');
    }
  };

  const handleDownload = () => {
    if (!code) return;

    // Для txt файлов используем простое имя без попытки извлечь имя контракта
    const contractName = shouldUseSyntaxHighlighter ? (code.match(/contract (\w+)/)?.[1] || 'Contract') : 'Contract';
    const fileExtension = currentLanguage === 'solidity' ? '.sol' : currentLanguage === 'json' ? '.json' : '.txt';
    const filename = `${contractName}${fileExtension}`;

    downloadFileByExtension({
      content: code,
      filename,
      successMessage: `Файл ${filename} загружен!`,
      errorMessage: `Файл ${filename} недоступен для скачивания`
    });
  };

  if (!code) {
    return (
      <div className="h-full w-full max-w-full rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center bg-gray-900/30 backdrop-blur-sm min-h-[200px]">
        <div className="text-center text-white p-6 w-full max-w-md">
          <div className="relative mb-4">
            <svg className="mx-auto h-12 w-12 text-white/40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-base font-medium mb-2 text-white/90">
            Код контракта
          </h3>
          <p className="text-sm font-light leading-relaxed text-white/60">
            Заполните форму и нажмите "Сгенерировать код"
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full max-w-full rounded-xl border border-white/20 overflow-hidden bg-gray-900/95 backdrop-blur-sm shadow-xl min-h-[200px]">
      <div className="bg-gray-800/80 px-4 py-3 flex justify-between items-center border-b border-white/10 flex-shrink-0">
        <div className="flex items-center space-x-3">
          <div className="flex space-x-1">
            <div className="w-3 h-3 bg-red-400 rounded-full"></div>
            <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
            <div className="w-3 h-3 bg-green-400 rounded-full"></div>
          </div>
          <span className="text-white/80 text-sm font-light truncate">
            {title || (shouldUseSyntaxHighlighter
              ? (currentLanguage === 'solidity' ? 'Contract.sol' : 'Contract.json')
              : 'Contract.txt'
            )}
          </span>
        </div>

        <div className="flex space-x-2 flex-shrink-0">
          <button
            onClick={handleCopy}
            className={`px-3 py-2 text-xs sm:text-sm rounded-lg transition-all duration-200 font-semibold ${
              copied
                ? 'bg-green-500 text-white'
                : 'bg-white/10 text-white/90 hover:bg-white/20 border border-white/20'
            }`}
          >
            {copied ? 'Скопировано!' : 'Копировать'}
          </button>
          <button
            onClick={handleDownload}
            className="px-3 py-2 text-xs sm:text-sm bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white rounded-lg hover:from-[#e03535] hover:to-[#c92d2d] transition-all duration-200 font-semibold"
          >
            Скачать {shouldUseSyntaxHighlighter
              ? (currentLanguage === 'solidity' ? '.sol' : '.json')
              : '.txt'
            }
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto min-h-0 bg-gray-900/50">
        <div className="h-full w-full">
          {shouldUseSyntaxHighlighter ? (
            // Для других языков используем SyntaxHighlighter
            <SyntaxHighlighter
              language={currentLanguage}
              style={oneDark}
              customStyle={{
                margin: 0,
                padding: '1.5rem',
                background: 'transparent',
                fontSize: '13px',
                lineHeight: '1.5',
                fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Consolas, "Liberation Mono", Menlo, monospace',
                width: '100%',
                minWidth: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                wordBreak: 'break-all',
                overflowWrap: 'break-word',
                whiteSpace: 'pre-wrap'
              }}
              codeTagProps={{
                style: {
                  width: '100%',
                  display: 'block',
                  wordBreak: 'break-all',
                  overflowWrap: 'break-word'
                }
              }}
              showLineNumbers={false}
              wrapLongLines={true}
            >
              {code}
            </SyntaxHighlighter>
          ) : (
            // Для txt файлов используем простой преформатированный текст без подсветки синтаксиса
            <pre
              style={{
                margin: 0,
                padding: '1.5rem',
                background: 'transparent',
                fontSize: '13px',
                lineHeight: '1.5',
                fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Consolas, "Liberation Mono", Menlo, monospace',
                width: '100%',
                minWidth: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                wordBreak: 'break-all',
                overflowWrap: 'break-word',
                whiteSpace: 'pre-wrap',
                color: '#d4d4d4'
              }}
            >
              {code}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
