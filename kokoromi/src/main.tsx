import { createRoot } from 'react-dom/client';
import { App } from './view/App';
import './style.css';

// 看板や札の字は絵として描くので、書体が届くのを少しだけ待つ
const ready = document.fonts.load("700 40px 'Shippori Mincho'", '京の魚市場一二三鮨割烹食堂飴花茶扇菓紙香御神燈絵馬').catch(() => undefined);
void Promise.race([ready, new Promise((r) => setTimeout(r, 2000))]).then(() => createRoot(document.getElementById('root')!).render(<App />));
