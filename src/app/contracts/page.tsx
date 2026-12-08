'use client';

import { useState, useEffect } from 'react';
import { Contract } from '@/types/contract';
import CodeEditor from '@/components/CodeEditor';
import { downloadFileByExtension } from '@/utils/downloadFile';

export default function ContractsPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'source' | 'abi' | 'bytecode'>('source');

  useEffect(() => {
    loadContracts();
  }, []);

  // Обработчик нажатия клавиш для закрытия модального окна
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && selectedContract) {
        setSelectedContract(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedContract]);

  const loadContracts = async () => {
    try {
      const response = await fetch('/api/contracts');
      if (response.ok) {
        const data = await response.json();
        setContracts(data.contracts);
      }
    } catch (error) {
      console.error('Ошибка при загрузке контрактов:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateValue: string | Date) => {
    return new Date(dateValue).toString();
  };

  const getContractTypeLabel = (type: string) => {
    const labels: Record<string, { name: string; isInDevelopment?: boolean }> = {
      'orc10': { name: 'ORC-10' },
      'orc20_mintable': { name: 'ORC-20 Mintable', isInDevelopment: true },
      'orc20_blacklist': { name: 'ORC-20 Blacklist', isInDevelopment: true },
      'orc20_whitelist': { name: 'ORC-20 Whitelist', isInDevelopment: true }
    };
    return labels[type] || { name: type };
  };

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  const copyToClipboard = async (text: string, id: string) => {
    try {
      setCopyingId(id);
      await navigator.clipboard.writeText(text);
      showNotification('success', 'Скопировано в буфер обмена!');
    } catch (error) {
      showNotification('error', 'Ошибка копирования');
    } finally {
      setTimeout(() => setCopyingId(null), 1000);
    }
  };

  const formatAddress = (address: string) => {
    if (address.length <= 12) return address;
    return `${address.substring(0, 6)}...${address.substring(address.length - 6)}`;
  };

  const formatSupply = (supply: string, decimals: number) => {
    // totalSupply уже приходит в правильном формате из API (поделенном на 10^decimals)
    const actualSupply = parseFloat(supply);
    return actualSupply;
  };

  const getStatusBadge = (contract: Contract) => {
    if (contract.isDeployed) {
      return (
        <span className="bg-green-500/20 text-green-300 px-2 py-1 rounded-full text-xs font-medium border border-green-500/30">
          Развернут
        </span>
      );
    }
    return (
      <span className="bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded-full text-xs font-medium border border-yellow-500/30">
        ⏳ Не развернут
      </span>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#876BB7] via-[#5B0872] to-[#4A0564] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
          <div className="text-white text-lg ">Загрузка контрактов...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#876BB7] via-[#5B0872] to-[#4A0564] p-4 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-2xl lg:text-2xl font-bold text-white mb-2 ">
            Мои контракты
          </h1>
          <p className="text-white/70 text-base sm:text-lg">
            Управляйте своими смарт-контрактами
          </p>
        </div>

        {contracts.length === 0 ? (
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 sm:p-12 text-center border border-white/20">
            <div className="text-white text-2xl sm:text-2xl mb-4 sm:mb-6"></div>
            <h3 className="text-xl sm:text-2xl font-semibold text-white mb-3 sm:mb-4 ">
              Контракты не найдены
            </h3>
            <p className="text-white/80 text-base sm:text-lg mb-4 sm:mb-6 max-w-md mx-auto px-4">
              Сгенерируйте свой первый контракт на главной странице
            </p>
            <button
              onClick={() => window.location.href = '/'}
              className="px-4 sm:px-6 py-2 sm:py-3 bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white rounded-lg hover:from-[#e03535] hover:to-[#c92d2d] transition-all duration-200  font-medium shadow-lg text-sm sm:text-base"
            >
              Создать контракт
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            {contracts.map((contract) => (
              <div
                key={contract.id}
                className="group bg-gradient-to-br from-white/15 to-white/5 backdrop-blur-sm rounded-2xl p-4 sm:p-6 border border-white/20 hover:border-white/30 hover:from-white/20 hover:to-white/10 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-xl"
                onClick={() => setSelectedContract(contract)}
              >
                {/* Заголовок контракта */}
                <div className="flex flex-col sm:flex-row justify-between items-start mb-4 sm:mb-6 space-y-2 sm:space-y-0">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg sm:text-xl font-bold text-white  mb-1 group-hover:text-white/90 transition-colors truncate">
                      {contract.name}
                    </h3>
                    <p className="text-white/80 font-medium text-sm sm:text-base">
                      {contract.symbol}
                    </p>
                  </div>
                  <div className="flex flex-col space-y-2 self-end sm:self-start">
                    {getStatusBadge(contract)}
                        <div className="flex items-center space-x-1">
                          <span className="bg-gradient-to-r from-[#f83c3c]/20 to-[#f83c3c]/10 text-[#f83c3c] px-2 sm:px-3 py-1 rounded-full text-xs font-bold border border-[#f83c3c]/30 text-center">
                            {getContractTypeLabel(contract.contractType).name}
                          </span>
                          {getContractTypeLabel(contract.contractType).isInDevelopment && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200">
                              В разработке
                            </span>
                          )}
                        </div>
                  </div>
                </div>

                {/* Информация контракта */}
                <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                  <div className="flex justify-between items-center">
                    <span className="text-white/70 font-medium text-sm sm:text-base">Decimals:</span>
                    <span className="text-white font-bold bg-white/10 px-2 py-1 rounded text-sm">{contract.decimals}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-white/70 font-medium text-sm sm:text-base">Supply:</span>
                    <span className="text-white font-mono text-xs sm:text-sm">{formatSupply(contract.initialSupply, contract.decimals)}</span>
                  </div>
                  <div className="flex justify-between items-start">
                    <span className="text-white/70 font-medium text-sm sm:text-base">Создатель:</span>
                    <span className="text-white font-mono text-xs text-right max-w-24 sm:max-w-32 break-all">
                      {formatAddress(contract.issuer)}
                    </span>
                  </div>
                  <div className="flex justify-between items-start">
                    <span className="text-white/70 font-medium text-sm sm:text-base">Создан:</span>
                    <span className="text-white/80 text-xs text-right">
                      {new Date(contract.createdAt).toString()}
                    </span>
                  </div>
                </div>

                {/* Действия */}
                <div className="flex gap-2">
                  <button
                    className={`flex-1 py-2 sm:py-3 px-2 sm:px-4 rounded-lg font-medium transition-all duration-200  text-sm ${
                      copyingId === contract.id
                        ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                        : 'bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white hover:from-[#e03535] hover:to-[#c92d2d] shadow-lg hover:shadow-xl'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      copyToClipboard(contract.id, contract.id);
                    }}
                    disabled={copyingId === contract.id}
                  >
                        {copyingId === contract.id ? 'Скопировано' : 'ID'}
                  </button>
                  <button
                    className="flex-1 bg-white/15 text-white py-2 sm:py-3 px-2 sm:px-4 rounded-lg font-medium hover:bg-white/25 transition-all duration-200  border border-white/20 text-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedContract(contract);
                    }}
                  >
                    Код
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Уведомления */}
        {notification && (
          <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-xl transition-all duration-300 ${
            notification.type === 'success'
              ? 'bg-green-500/90 text-white border border-green-400/30'
              : 'bg-red-500/90 text-white border border-red-400/30'
          }`}>
            <div className="flex items-center space-x-2">
              <span></span>
              <span className=" font-medium">{notification.message}</span>
            </div>
          </div>
        )}

        {/* Модальное окно с кодом контракта */}
        {selectedContract && (
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4"
            onClick={() => setSelectedContract(null)}
          >
            <div
              className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-2xl border border-gray-600 w-full max-w-7xl h-full max-h-screen overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Заголовок модального окна */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 sm:p-6 pb-4 border-b border-gray-600 space-y-3 sm:space-y-0">
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-white  truncate">
                    {selectedContract.name} ({selectedContract.symbol})
                  </h2>
                  <p className="text-gray-400 mt-1 text-xs sm:text-sm lg:text-base">
                    ID: {formatAddress(selectedContract.id)}
                  </p>
                </div>
                <div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
                  <button
                    onClick={() => copyToClipboard(selectedContract.id, selectedContract.id)}
                    className="px-2 sm:px-3 lg:px-4 py-1 sm:py-2 bg-blue-500/20 text-blue-300 rounded-lg hover:bg-blue-500/30 transition-colors  font-medium border border-blue-500/30 text-xs sm:text-sm"
                  >
                    ID
                  </button>
                  <button
                    onClick={() => setSelectedContract(null)}
                    className="text-gray-400 hover:text-white text-xl sm:text-2xl lg:text-2xl leading-none p-1 sm:p-2 hover:bg-gray-700 rounded-lg transition-colors"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Табы для переключения между типами кода */}
              <div className="flex flex-wrap gap-2 p-3 sm:p-4 border-b border-gray-600">
                <button
                  className={`px-3 sm:px-4 py-2 rounded-lg font-medium transition-all duration-200 text-xs sm:text-sm ${
                    activeTab === 'source'
                      ? 'bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white shadow-lg'
                      : 'bg-gray-700/50 text-gray-300 hover:bg-gray-700 border border-gray-600'
                  }`}
                  onClick={() => setActiveTab('source')}
                >
                  Исходный код
                </button>
                <button
                  className={`px-3 sm:px-4 py-2 rounded-lg font-medium transition-all duration-200 text-xs sm:text-sm ${
                    activeTab === 'abi'
                      ? 'bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white shadow-lg'
                      : 'bg-gray-700/50 text-gray-300 hover:bg-gray-700 border border-gray-600'
                  }`}
                  onClick={() => setActiveTab('abi')}
                >
                  ABI
                </button>
                {selectedContract.bytecode && (
                  <button
                    className={`px-3 sm:px-4 py-2 rounded-lg font-medium transition-all duration-200 text-xs sm:text-sm ${
                      activeTab === 'bytecode'
                        ? 'bg-gradient-to-r from-[#f83c3c] to-[#d63031] text-white shadow-lg'
                        : 'bg-gray-700/50 text-gray-300 hover:bg-gray-700 border border-gray-600'
                    }`}
                    onClick={() => setActiveTab('bytecode')}
                  >
                    Bytecode
                  </button>
                )}
              </div>

              {/* Основное содержимое */}
              <div className="flex flex-col h-full min-h-96">
                {/* Редактор кода */}
                <div className="flex-1 min-h-0">
                  {activeTab === 'source' && (
                    <CodeEditor
                      code={selectedContract.sourceCode}
                      language="solidity"
                      title={`${selectedContract.name}.sol`}
                    />
                  )}

                  {activeTab === 'abi' && (
                    <CodeEditor
                      code={JSON.stringify(
                        JSON.parse(selectedContract.abi),
                        null,
                        2
                      )}
                      language="json"
                      title={`${selectedContract.name}_abi.json`}
                    />
                  )}

                  {activeTab === 'bytecode' && selectedContract.bytecode && (
                    <CodeEditor
                      code={selectedContract.bytecode}
                      language="text"
                      title={`${selectedContract.name}_bytecode.txt`}
                    />
                  )}
                </div>

                {/* Боковая панель с информацией */}
                <div className="w-full lg:w-72 xl:w-80 border-t lg:border-t-0 lg:border-l border-gray-600 p-3 sm:p-4 lg:p-6 space-y-3 sm:space-y-4 overflow-y-auto">
                  <h3 className="text-base sm:text-lg font-semibold text-white  mb-3 sm:mb-4 sticky top-0 bg-gray-900/95 backdrop-blur-sm py-2">
                    Информация о контракте
                  </h3>

                  <div className="space-y-3 sm:space-y-4">
                    <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 border border-gray-600">
                      <p className="text-gray-400 text-xs sm:text-sm mb-1 sm:mb-2">Тип контракта</p>
                      <div className="flex items-center space-x-2">
                        <span className="text-white font-medium text-sm sm:text-base">{getContractTypeLabel(selectedContract.contractType).name}</span>
                        {getContractTypeLabel(selectedContract.contractType).isInDevelopment && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200">
                            В разработке
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 border border-gray-600">
                      <p className="text-gray-400 text-xs sm:text-sm mb-1 sm:mb-2">Decimals</p>
                      <p className="text-white font-medium text-base sm:text-lg">{selectedContract.decimals}</p>
                    </div>

                    <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 border border-gray-600">
                      <p className="text-gray-400 text-xs sm:text-sm mb-1 sm:mb-2">Total Supply</p>
                      <p className="text-white font-mono text-xs sm:text-sm">{formatSupply(selectedContract.initialSupply, selectedContract.decimals)}</p>
                    </div>

                    <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 border border-gray-600">
                      <p className="text-gray-400 text-xs sm:text-sm mb-1 sm:mb-2">Статус</p>
                      <div className="flex items-center space-x-2">
                        <div className={`w-2 h-2 sm:w-3 sm:h-3 rounded-full ${selectedContract.isDeployed ? 'bg-green-400' : 'bg-yellow-400'}`}></div>
                        <p className={`font-medium text-xs sm:text-sm ${selectedContract.isDeployed ? 'text-green-400' : 'text-yellow-400'}`}>
                          {selectedContract.isDeployed ? 'Развернут' : 'Не развернут'}
                        </p>
                      </div>
                    </div>

                    <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 border border-gray-600">
                      <p className="text-gray-400 text-xs sm:text-sm mb-1 sm:mb-2">Создатель</p>
                      <p className="text-white font-mono text-xs break-all">{selectedContract.issuer}</p>
                    </div>

                    <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 border border-gray-600">
                      <p className="text-gray-400 text-xs sm:text-sm mb-1 sm:mb-2">Создан</p>
                      <p className="text-white text-xs sm:text-sm">
                        {new Date(selectedContract.createdAt).toString()}
                      </p>
                    </div>
                  </div>

                  {/* Действия */}
                  <div className="pt-3 sm:pt-4 border-t border-gray-600">
                    <p className="text-gray-400 text-xs mb-2 sm:mb-3 text-center">
                      Действия с активной вкладкой:
                    </p>
                    <div className="flex flex-col space-y-2">
                      <button
                        onClick={() => {
                          // Копировать активный контент
                          let contentToCopy = '';
                          switch (activeTab) {
                            case 'source':
                              contentToCopy = selectedContract.sourceCode;
                              break;
                            case 'abi':
                              contentToCopy = JSON.stringify(
                                typeof selectedContract.abi === 'string'
                                  ? JSON.parse(selectedContract.abi)
                                  : selectedContract.abi,
                                null,
                                2
                              );
                              break;
                            case 'bytecode':
                              contentToCopy = selectedContract.bytecode || '';
                              break;
                          }
                          copyToClipboard(contentToCopy, `${activeTab}-content`);
                        }}
                        className="w-full py-2 px-3 bg-gradient-to-r from-blue-500/20 to-blue-600/20 text-blue-300 rounded-lg hover:from-blue-500/30 hover:to-blue-600/30 transition-colors  font-medium border border-blue-500/30 text-xs sm:text-sm"
                      >
                        Копировать {activeTab === 'source' ? 'код' : activeTab === 'abi' ? 'ABI' : 'bytecode'}
                      </button>
                      <button
                        onClick={() => {
                          // Скачать активный контент
                          let contentToDownload = '';
                          let fileName = '';

                          switch (activeTab) {
                            case 'source':
                              contentToDownload = selectedContract.sourceCode;
                              fileName = `${selectedContract.name}.sol`;
                              break;
                            case 'abi':
                              contentToDownload = JSON.stringify(
                                typeof selectedContract.abi === 'string'
                                  ? JSON.parse(selectedContract.abi)
                                  : selectedContract.abi,
                                null,
                                2
                              );
                              fileName = `${selectedContract.name}_abi.json`;
                              break;
                            case 'bytecode':
                              contentToDownload = selectedContract.bytecode || '';
                              fileName = `${selectedContract.name}_bytecode.txt`;
                              break;
                          }

                          downloadFileByExtension({
                            content: contentToDownload,
                            filename: fileName,
                            successMessage: `${fileName} успешно скачан`,
                            errorMessage: `${fileName} недоступен для скачивания`
                          });
                        }}
                        className="w-full py-2 px-3 bg-gradient-to-r from-green-500/20 to-green-600/20 text-green-300 rounded-lg hover:from-green-500/30 hover:to-green-600/30 transition-colors  font-medium border border-green-500/30 text-xs sm:text-sm"
                      >
                        Скачать {activeTab === 'source' ? '.sol' : activeTab === 'abi' ? '.json' : '.txt'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
