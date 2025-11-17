import { Preferences } from '@capacitor/preferences';
import { PlatformUtil } from './platform';

/**
 * 统一存储接口
 * 在移动端使用 Capacitor Preferences，在 Web 端使用 localStorage
 */
export class UnifiedStorage {
  /**
   * 保存数据
   */
  static async setItem(key: string, value: string): Promise<void> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端使用 Capacitor Preferences
        await Preferences.set({ key, value });
      } else {
        // Web 端使用 localStorage
        localStorage.setItem(key, value);
      }
    } catch (error) {
      console.error('保存数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取数据
   */
  static async getItem(key: string): Promise<string | null> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端使用 Capacitor Preferences
        const { value } = await Preferences.get({ key });
        return value;
      } else {
        // Web 端使用 localStorage
        return localStorage.getItem(key);
      }
    } catch (error) {
      console.error('获取数据失败:', error);
      return null;
    }
  }

  /**
   * 删除数据
   */
  static async removeItem(key: string): Promise<void> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端使用 Capacitor Preferences
        await Preferences.remove({ key });
      } else {
        // Web 端使用 localStorage
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.error('删除数据失败:', error);
      throw error;
    }
  }

  /**
   * 清空所有数据
   */
  static async clear(): Promise<void> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端使用 Capacitor Preferences
        await Preferences.clear();
      } else {
        // Web 端使用 localStorage
        localStorage.clear();
      }
    } catch (error) {
      console.error('清空数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取所有键名
   */
  static async keys(): Promise<string[]> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端使用 Capacitor Preferences
        const { keys } = await Preferences.keys();
        return keys;
      } else {
        // Web 端使用 localStorage
        return Object.keys(localStorage);
      }
    } catch (error) {
      console.error('获取键名失败:', error);
      return [];
    }
  }

  /**
   * 保存 JSON 对象
   */
  static async setJSON<T = any>(key: string, value: T): Promise<void> {
    try {
      const jsonString = JSON.stringify(value);
      await this.setItem(key, jsonString);
    } catch (error) {
      console.error('保存 JSON 数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取 JSON 对象
   */
  static async getJSON<T = any>(key: string): Promise<T | null> {
    try {
      const jsonString = await this.getItem(key);
      if (!jsonString) {
        return null;
      }
      return JSON.parse(jsonString) as T;
    } catch (error) {
      console.error('获取 JSON 数据失败:', error);
      return null;
    }
  }

  /**
   * 获取存储大小（仅 Web 端）
   */
  static getStorageSize(): number {
    if (PlatformUtil.isNative()) {
      console.warn('移动端暂不支持获取存储大小');
      return 0;
    }

    try {
      let totalSize = 0;
      for (const key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          const value = localStorage[key];
          totalSize += key.length + value.length;
        }
      }
      return totalSize;
    } catch (error) {
      console.error('获取存储大小失败:', error);
      return 0;
    }
  }

  /**
   * 获取存储统计信息
   */
  static async getStorageStats(): Promise<{
    used: number;
    usedMB: string;
    keys: number;
  }> {
    try {
      const keys = await this.keys();
      const used = this.getStorageSize();
      return {
        used,
        usedMB: (used / 1024 / 1024).toFixed(2),
        keys: keys.length,
      };
    } catch (error) {
      console.error('获取存储统计失败:', error);
      return {
        used: 0,
        usedMB: '0.00',
        keys: 0,
      };
    }
  }
}

/**
 * 同步版本的存储接口（仅 Web 端使用）
 * 注意：移动端必须使用异步接口
 */
export class SyncStorage {
  /**
   * 保存数据（同步，仅 Web 端）
   */
  static setItem(key: string, value: string): void {
    if (PlatformUtil.isNative()) {
      throw new Error('移动端不支持同步存储，请使用 UnifiedStorage');
    }
    localStorage.setItem(key, value);
  }

  /**
   * 获取数据（同步，仅 Web 端）
   */
  static getItem(key: string): string | null {
    if (PlatformUtil.isNative()) {
      throw new Error('移动端不支持同步存储，请使用 UnifiedStorage');
    }
    return localStorage.getItem(key);
  }

  /**
   * 删除数据（同步，仅 Web 端）
   */
  static removeItem(key: string): void {
    if (PlatformUtil.isNative()) {
      throw new Error('移动端不支持同步存储，请使用 UnifiedStorage');
    }
    localStorage.removeItem(key);
  }

  /**
   * 保存 JSON 对象（同步，仅 Web 端）
   */
  static setJSON<T = any>(key: string, value: T): void {
    if (PlatformUtil.isNative()) {
      throw new Error('移动端不支持同步存储，请使用 UnifiedStorage');
    }
    localStorage.setItem(key, JSON.stringify(value));
  }

  /**
   * 获取 JSON 对象（同步，仅 Web 端）
   */
  static getJSON<T = any>(key: string): T | null {
    if (PlatformUtil.isNative()) {
      throw new Error('移动端不支持同步存储，请使用 UnifiedStorage');
    }
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('解析 JSON 失败:', error);
      return null;
    }
  }
}

export default UnifiedStorage;






