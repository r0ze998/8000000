import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base: './' にして、Tauri/Electron の file:// 配信でもそのまま動くようにする
export default defineConfig({
  base: './',
  plugins: [react()],
  // 絵を焼き直しても、遊んでいる画面を再読み込みしない
  server: { port: 5188, strictPort: true, watch: { ignored: ['**/src/assets/**', '**/dist/**'] } },
  preview: { port: 5189, strictPort: true },
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx'] },
});
