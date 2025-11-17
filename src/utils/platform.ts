import { Capacitor } from '@capacitor/core';

/**
 * 平台检测工具
 */
export class PlatformUtil {
  /**
   * 是否为原生移动端
   */
  static isNative(): boolean {
    return Capacitor.isNativePlatform();
  }

  /**
   * 是否为 Web 端
   */
  static isWeb(): boolean {
    return !Capacitor.isNativePlatform();
  }

  /**
   * 是否为 iOS
   */
  static isIOS(): boolean {
    return Capacitor.getPlatform() === 'ios';
  }

  /**
   * 是否为 Android
   */
  static isAndroid(): boolean {
    return Capacitor.getPlatform() === 'android';
  }

  /**
   * 获取当前平台名称
   */
  static getPlatform(): 'ios' | 'android' | 'web' {
    return Capacitor.getPlatform() as 'ios' | 'android' | 'web';
  }

  /**
   * 获取 API 基础 URL
   * 根据平台返回不同的 API 地址
   */
  static getApiBaseUrl(): string {
    const LOCAL_WEB_API = 'http://127.0.0.1:5001/api';
    const LOCAL_ANDROID_EMULATOR_API = 'http://10.0.2.2:5001/api';
    const DEFAULT_REMOTE_API = 'http://192.168.1.27:5001/api';

    const viteEnv = import.meta.env;
    const androidLanApi = viteEnv.VITE_ANDROID_LAN_API_URL;
    const iosLanApi = viteEnv.VITE_IOS_LAN_API_URL;
    const nativeFallbackApi = viteEnv.VITE_NATIVE_API_URL;
    const webLanApi = viteEnv.VITE_WEB_LAN_API_URL;

    // 原生端优先，便于移动端调试
    if (this.isNative()) {
      if (this.isAndroid()) {
        // 优先使用环境变量配置
        if (androidLanApi) {
          return androidLanApi;
        }
        // Android 真机和模拟器都使用局域网 IP（确保服务器在局域网中可访问）
        return DEFAULT_REMOTE_API;
      }

      if (this.isIOS()) {
        if (iosLanApi) {
          return iosLanApi;
        }
        // iOS 默认使用局域网 IP
        return DEFAULT_REMOTE_API;
      }

      if (nativeFallbackApi) {
        return nativeFallbackApi;
      }

      return DEFAULT_REMOTE_API;
    }

    // Web 端再读取环境变量（若存在）
    const envApiUrl = viteEnv.VITE_API_URL;
    if (envApiUrl) {
      return envApiUrl as string;
    }

    if (webLanApi) {
      return webLanApi;
    }

    // Web 端默认
    return DEFAULT_REMOTE_API;
  }

  /**
   * 是否支持原生相机
   */
  static supportsNativeCamera(): boolean {
    return this.isNative();
  }

  /**
   * 是否支持原生存储
   */
  static supportsNativeStorage(): boolean {
    return this.isNative();
  }

  /**
   * 获取设备信息
   */
  static getDeviceInfo(): {
    platform: string;
    isNative: boolean;
    userAgent: string;
  } {
    return {
      platform: this.getPlatform(),
      isNative: this.isNative(),
      userAgent: navigator.userAgent,
    };
  }
}

export default PlatformUtil;

