import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base を相対にしておくと、どの階層に置いても同じ dist が動く。日本語書体は細切れなので CSS に埋め込まない
export default defineConfig({ base: './', plugins: [react()], build: { assetsInlineLimit: 0 } });
