import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base を相対にしておくと、Web配信でも Tauri/Electron の file 読み込みでも同じ dist が使える
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' }, build: { chunkSizeWarningLimit: 1600 } });
