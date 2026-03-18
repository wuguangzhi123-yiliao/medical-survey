import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    // Capacitor 开发时支持
    hmr: {
      host: 'localhost',
    },
    // 代理配置 - 解决 CORS 问题
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8580',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    // 确保资源路径正确
    assetsDir: 'assets',
    // Capacitor 需要相对路径
    base: './',
  },
  // 确保环境变量正确处理
  envPrefix: 'VITE_',
  define: {
    // 为了兼容性，可以定义一些全局变量
    global: 'globalThis',
  },
  optimizeDeps: {
    // 预构建 Capacitor 插件
    include: [
      '@capacitor/core',
      '@capacitor/camera',
      '@capacitor/preferences',
      '@capacitor/filesystem',
      '@capacitor/app',
    ],
  },
})
