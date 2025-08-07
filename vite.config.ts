import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  // 确保环境变量正确处理
  envPrefix: 'VITE_',
  define: {
    // 为了兼容性，可以定义一些全局变量
    global: 'globalThis',
  },
})
