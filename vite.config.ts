import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { imagetools } from 'vite-imagetools';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), imagetools()],
  build: {
    outDir: mode === 'staff' ? 'dist-staff' : 'dist',
  },
  server: {
    proxy: {
      '/api/v1': {
        target: 'https://murrlestia.ru',
        changeOrigin: true,
      },
      '/api/auth': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/api/staff': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/static/tierlists/characters/': {
        target: 'https://murrlestia.ru',
        changeOrigin: true,
      },
    },
    watch: {
      ignored: [/[/\\]work[/\\]/],
    },
  },
}));

