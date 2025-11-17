/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ANDROID_LAN_API_URL?: string;
  readonly VITE_IOS_LAN_API_URL?: string;
  readonly VITE_NATIVE_API_URL?: string;
  readonly VITE_WEB_LAN_API_URL?: string;
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}


