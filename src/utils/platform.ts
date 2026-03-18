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
   * 检测是否在模拟器中运行
   */
  static isEmulator(): boolean {
    const userAgent = navigator.userAgent.toLowerCase();
    const isCapacitor = typeof window !== 'undefined' && (window as any).Capacitor !== undefined;
    
    // Capacitor Android 环境默认使用模拟器地址
    if (isCapacitor && this.isAndroid()) {
      return true;
    }
    
    return (
      userAgent.includes('sdk') ||
      userAgent.includes('emulator') ||
      userAgent.includes('android studio')
    );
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
    const EMULATOR_API = 'http://10.0.2.2:8580/api';
    const LAN_IP_API = 'http://192.168.1.14:8580/api';
    const DEFAULT_REMOTE_API = 'http://182.45.244.122:8580/api';

    const viteEnv = import.meta.env;
    const androidLanApi = viteEnv.VITE_ANDROID_LAN_API_URL;

    // 开发环境（Vite dev server）使用代理
    if (viteEnv.DEV) {
      return '/api';
    }

    // 原生端优先，便于移动端调试
    if (this.isNative()) {
      // Android 优先使用环境变量配置
      if (androidLanApi) {
        console.log('📡 使用配置的 Android 局域网 API:', androidLanApi);
        return androidLanApi;
      }

      // Android 模拟器：优先尝试局域网 IP（更稳定）
      if (this.isEmulator()) {
        console.log('📡 使用局域网 API:', LAN_IP_API);
        return LAN_IP_API;
      }

      // Android 真机使用远程地址
      console.log('📡 使用远程 API:', DEFAULT_REMOTE_API);
      return DEFAULT_REMOTE_API;
    }

    // Web 端默认
    console.log('📡 使用 Web API:', DEFAULT_REMOTE_API);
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

