/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_ENABLE_ROLE_PREVIEW?: string;
  readonly VITE_ENABLE_SEED_DATA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
