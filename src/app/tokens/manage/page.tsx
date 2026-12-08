'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import TokenManagement from '@/components/TokenManagement';
import TokenDetails from '@/components/TokenDetails';
import { useCurrentWalletBalance } from '@/hooks/useCurrentWalletBalance';

export default function TokenManagePage() {
  const [currentView, setCurrentView] = useState<'management' | 'details'>('management');
  const [selectedToken, setSelectedToken] = useState<any>(null);
  const router = useRouter();

  // Используем хук для автоматической загрузки баланса текущего кошелька
  const { balanceData, loading: balanceLoading, error: balanceError, currentWallet } = useCurrentWalletBalance();

  // Убираем handleTokenSelect, так как теперь используется роутинг

  const handleBack = () => {
    setCurrentView('management');
    setSelectedToken(null);
  };

  const handleBackToHome = () => {
    router.push('/');
  };

  return (
    <div className="min-h-screen" style={{
      background: 'linear-gradient(0turn, rgba(241,241,240,1) 0%, rgba(255,255,255,1) 100%), linear-gradient(0turn, rgba(255,255,255,1) 0%, rgba(241,241,240,1) 100%)'
    }}>
      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
          {/* Заголовок секции */}
          <div className="px-8 py-6" style={{ backgroundColor: '#876BB7' }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold mb-2" style={{ color: '#ffffff', fontSize: '20px' }}>
                  {currentView === 'management' ? 'Управление токенами' : 'Детали токена'}
                </h2>
                <p className="font-light" style={{ color: '#ffffff', fontSize: '20px' }}>
                  {currentView === 'management' ? 'Поиск и управление вашими токенами' : 'Детальная информация и управление токеном'}
                </p>
              </div>
              <div className="flex items-center space-x-4">
                {currentView === 'details' && (
                  <button
                    onClick={handleBack}
                    className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                    style={{ color: '#ffffff' }}
                  >
                    ← Назад к списку
                  </button>
                )}
                <button
                  onClick={handleBackToHome}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                  style={{ color: '#ffffff' }}
                >
                  ← На главную
                </button>
              </div>
            </div>
          </div>

          {/* Контент */}
          <div className="p-8">
            {currentView === 'management' ? (
              <TokenManagement />
            ) : (
              <TokenDetails 
                token={selectedToken} 
                onBack={handleBack}
                balanceData={balanceData}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}