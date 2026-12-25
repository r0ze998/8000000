
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { restoreFromDevice } from './utils/native';

// 書体の一覧は大きいので、最初の表示を待たせないよう後から読み込む
import('./fonts');

// Service Workerを無効化（開発中のエラーを防ぐため）
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function(registrations) {
    for(let registration of registrations) {
      registration.unregister();
    }
  });
}

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
restoreFromDevice().then(() => root.render(<App />));
