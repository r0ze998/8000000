import { createRoot } from 'react-dom/client';
import '@fontsource/gloock/latin-400.css';
import '@fontsource/kaisei-tokumin/500.css';
import '@fontsource/kaisei-tokumin/700.css';
import '@fontsource/zen-kaku-gothic-new/500.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import './ui/styles.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);

// 開発時だけ、局面を直接呼び出して画面を確かめられるようにする
if (import.meta.env.DEV) {
  void Promise.all([import('./ui/store'), import('./engine/bot')]).then(([{ store }, bot]) => { Object.assign(window, { __zeppan: { store, printed: Promise.resolve(), ...bot } }); });
}
