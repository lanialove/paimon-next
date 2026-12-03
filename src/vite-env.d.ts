/// <reference types="vite/client" />

declare module '*&as=srcset' {
  const sources: string;
  export default sources;
}

declare module '*&format=webp' {
  const url: string;
  export default url;
}

interface ImportMetaEnv {
  readonly VITE_LEGACY_SITE_URL?: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

