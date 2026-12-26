import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans-jp/400.css';
import '@fontsource/ibm-plex-sans-jp/600.css';
import '@fontsource/ibm-plex-sans-jp/700.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/dela-gothic-one/400.css';
import '@fontsource/yuji-boku/400.css';
import '@fontsource/zen-maru-gothic/700.css';
import '@fontsource/dotgothic16/400.css';
import './ui/styles.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);

// 開発時だけ、局面を直接呼び出して画面を確かめられるようにする
if (import.meta.env.DEV) {
  void Promise.all([import('./ui/store'), import('./engine'), import('./ui/scene'), import('./ui/fx')]).then(([{ store }, engine, { Scene }, { fx }]) => { Object.assign(window, { __block: { store, engine, Scene, fx } }); });
}
