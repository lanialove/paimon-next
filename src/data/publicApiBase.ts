const defaultApiBase = import.meta.env.DEV && !import.meta.env.VITEST
  ? '/api/v1'
  : 'https://murrlestia.ru/api/v1';

export const publicApiBase = (import.meta.env.VITE_API_BASE_URL ?? defaultApiBase).replace(/\/$/, '');
