import { defineConfig } from 'vite';

// base を相対にしておくと、Web配信でも Electron の file 読み込みでも同じ dist が使える
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 6000 } });
