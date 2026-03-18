import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.medical.halinsurvey',
  appName: '医疗问卷调查 2',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    // 开发时使用本地服务器（可选配置，用于实时预览）
    // url: 'http://192.168.31.30:3000',
    // cleartext: true
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#3B82F6',
      androidScaleType: 'CENTER_CROP',
      showSpinner: true,
      spinnerColor: '#FFFFFF',
    },
    Camera: {
      // 相机插件配置
      saveToGallery: false,
      correctOrientation: true,
    },
  },
  // iOS 配置
  ios: {
    contentInset: 'automatic',
  },
  // Android 配置
  android: {
    allowMixedContent: true,
  },
};

export default config;

