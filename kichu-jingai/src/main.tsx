import '@fontsource/shippori-mincho-b1/800.css';
import '@fontsource/zen-kaku-gothic-new/500.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import '@fontsource/zen-kaku-gothic-new/900.css';
import '@fontsource/dela-gothic-one/400.css';
import '@fontsource/yuji-boku/400.css';
import '@fontsource/anton/400.css';
import './ui/style.css';
import './ui/debate.css';
import './ui/main/theory.css';
import './ui/main/kura.css';
import { createRoot } from 'react-dom/client';
import { L } from './ui/lang';
import { App } from './ui/App';
import { allPortraits, preload, trickle } from './ui/portraits';
import { allStages, stageUrl } from './ui/rooms';

const root = createRoot(document.getElementById('root')!);
root.render(<div className="boot">{L('座を整えています', 'Preparing the wake')}</div>);
const fonts = ['800 40px "Shippori Mincho B1"', '700 20px "Zen Kaku Gothic New"', '400 30px "Dela Gothic One"', '400 200px "Yuji Boku"', '400 200px Anton'];
void Promise.all([
  preload(allPortraits().filter((u) => u.includes('_normal')).concat(stageUrl('title')!)),
  ...fonts.map((f) => document.fonts.load(f, 'GUILTYISHUMAN忌中剥覆暴黙可否送道連引導渡').catch(() => undefined)),
]).then(() => {
  root.render(<App />);
  // 残りの表情と背景は、題字を見ている間に読み込む
  void trickle([...allPortraits(), ...allStages()]);
});
