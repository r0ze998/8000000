import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({ base: './', plugins: [react()], test: { testTimeout: 60000 }, build: { chunkSizeWarningLimit: 2000 } });
