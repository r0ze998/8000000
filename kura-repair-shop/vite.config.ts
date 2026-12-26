import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base を相対にしておくと、Web配信でも Tauri/Electron の file 読み込みでも同じ dist が使える
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' }, // 形と採点の計算は重い。混んだ機械でも時間切れにしない
  test: { testTimeout: 60000 }, build: { chunkSizeWarningLimit: 2000 } });
