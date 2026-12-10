import { defineConfig } from 'vite';
import baseConfig from '../vite.config.ts';
import { BACKEND_URL } from './config.ts';

export default defineConfig(env => {
  const base = typeof baseConfig === 'function' ? baseConfig(env) : baseConfig;
  const proxy = {
    ...base.server?.proxy,
    '/api/v1': { target: BACKEND_URL, changeOrigin: true },
    '/api/auth': { target: BACKEND_URL, changeOrigin: true },
    '/api/staff': { target: BACKEND_URL, changeOrigin: true },
  };
  return {
    ...base,
    server: { ...base.server, proxy },
    preview: { ...base.preview, proxy },
  };
});
