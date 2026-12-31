import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { imagetools } from 'vite-imagetools';

// main.tsx imports the shell dynamically, so without these links the browser finds the shell
// only after it has downloaded and run the entry script.
function preloadShell(shell: string): Plugin {
  return {
    name: 'preload-shell',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return;
        const chunks = Object.values(bundle).filter(output => output.type === 'chunk');
        const root = chunks.find(chunk => chunk.facadeModuleId?.endsWith(shell));
        if (!root) throw new Error(`Shell chunk not found: ${shell}`);
        const files = new Set([root.fileName]);
        for (const file of files) {
          chunks.find(chunk => chunk.fileName === file)?.imports.forEach(name => files.add(name));
        }
        return [...files].filter(file => !html.includes(file)).map((file): HtmlTagDescriptor => ({
          tag: 'link',
          attrs: { rel: 'modulepreload', crossorigin: true, href: `/${file}` },
          injectTo: 'head',
        }));
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(), tailwindcss(), imagetools(),
    preloadShell(mode === 'staff' ? '/src/staff/StaffApp.tsx' : '/src/app/App.tsx'),
  ],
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

