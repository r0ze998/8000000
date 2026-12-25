import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/shippori-mincho/500.css';
import '@fontsource/shippori-mincho/700.css';
import '@fontsource/zen-kaku-gothic-new/500.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import './ui/styles.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);

// 開発時だけ、局面を直接呼び出して画面を確かめられるようにする
if (import.meta.env.DEV) {
  void Promise.all([import('./ui/store'), import('./ui/scene/hand'), import('./ui/sound'), import('./craft/robot')]).then(([{ store }, { hand }, sound, robot]) => { Object.assign(window, { __kura: { store, hand, sound, ...robot } }); });
}
