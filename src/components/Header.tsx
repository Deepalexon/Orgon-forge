'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import WalletConnectButton from './WalletConnectButton';

export default function Header() {
  const router = useRouter();

  const handleLogoClick = () => {
    router.push('/');
  };

  return (
    <header className="shadow-lg" style={{ backgroundColor: '#876BB7' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div 
            className="flex items-center cursor-pointer hover:opacity-80 transition-opacity"
            onClick={handleLogoClick}
          >
            <div>
              <h1 className="text-white text-xl font-bold">Orgon Forge</h1>
              <p className="text-white/80 text-sm">Быстрый выпуск токенов на блокчейне Orgon</p>
            </div>
          </div>
          <WalletConnectButton />
        </div>
      </div>
    </header>
  );
}
