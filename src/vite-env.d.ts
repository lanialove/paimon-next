/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LEGACY_SITE_URL?: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

