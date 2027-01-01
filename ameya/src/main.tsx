import { createRoot } from 'react-dom/client';
import { App } from './view/App';
import './style.css';

// 暖簾や札の字は絵として描くので、書体が届くのを少しだけ待つ
const ready = document.fonts.load("700 40px 'Shippori Mincho'", '路地の飴屋京司飴茶扇花菓紙香植木古着道具茶碗玩具匠源小大円0123456789').catch(() => undefined);
void Promise.race([ready, new Promise((r) => setTimeout(r, 2000))]).then(() => createRoot(document.getElementById('root')!).render(<App />));
