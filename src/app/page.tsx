'use client';

import React from 'react';
import WizardInterface from '../components/WizardInterface';


export default function Home() {
  return (
    <div className="min-h-screen" style={{
      background: 'linear-gradient(0turn, rgba(241,241,240,1) 0%, rgba(255,255,255,1) 100%), linear-gradient(0turn, rgba(255,255,255,1) 0%, rgba(241,241,240,1) 100%)'
    }}>
      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 w-full">
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden w-full">
          {/* Заголовок секции */}
          <div className="px-8 py-6" style={{ backgroundColor: '#876BB7' }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold mb-2" style={{ color: '#ffffff', fontSize: '20px' }}>
                  Мастер создания токенов
                </h2>
                <p className="font-light" style={{ color: '#ffffff', fontSize: '20px' }}>
                  Выпустите свой собственный токен под необходимый шаблон
                </p>
              </div>
            </div>
          </div>

          {/* Контент мастера */}
          <div className="p-8">
            <WizardInterface />
          </div>
        </div>
      </main>
    </div>
  );
}