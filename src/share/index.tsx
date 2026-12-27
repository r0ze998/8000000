// 招かれた人が開くページ。アプリとは別に、紹介サイトへ置く（scripts/build-site.js）。何も保存せず、何も送らない

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/zen-antique-soft/400.css';
import '@fontsource/zen-kaku-gothic-new/500.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import '../index.css';
import '../App.css';
import Guest from './Guest';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
const show = () => root.render(<Guest key={window.location.hash} link={window.location.hash} />);
window.addEventListener('hashchange', show);
show();
