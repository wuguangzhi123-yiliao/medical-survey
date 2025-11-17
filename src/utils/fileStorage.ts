import { Filesystem, Directory } from '@capacitor/filesystem';
import { PlatformUtil } from './platform';
import { PhotoData } from '../types/survey';

/**
 * 文件存储工具
 * 用于永久保存照片到设备文件系统
 */
export class FileStorage {
  // 照片存储目录
  private static readonly PHOTO_DIR = 'medical-survey-photos';
  
  /**
   * 初始化存储目录
   */
  private static async ensureDirectory(): Promise<void> {
    if (!PlatformUtil.isNative()) {
      return; // Web 端不需要创建目录
    }

    try {
      await Filesystem.mkdir({
        path: this.PHOTO_DIR,
        directory: Directory.Data,
        recursive: true,
      });
    } catch (error: any) {
      // 目录已存在时会报错，忽略
      if (error.message && !error.message.includes('exists')) {
        console.error('创建存储目录失败:', error);
      }
    }
  }

  /**
   * 将 Blob 转换为 base64
   */
  private static blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // 移除 data:image/xxx;base64, 前缀
        const base64 = result.split(',')[1] || result;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * 将 base64 转换为 Blob
   */
  private static base64ToBlob(base64: string, mimeType: string = 'image/jpeg'): Blob {
    // 如果包含 data: 前缀，先移除
    const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
    
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  }

  /**
   * 保存照片到文件系统
   * @param photo 照片数据
   * @param surveyId 问卷 ID
   * @param questionId 问题 ID
   * @returns 文件路径
   */
  static async savePhoto(
    photo: PhotoData,
    surveyId: string,
    questionId: string
  ): Promise<string> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端：保存到文件系统
        await this.ensureDirectory();

        // 生成文件名
        const timestamp = photo.timestamp || Date.now();
        const fileName = `${surveyId}_${questionId}_${timestamp}_${photo.id}.jpg`;
        const filePath = `${this.PHOTO_DIR}/${fileName}`;

        // 将 Blob 转换为 base64
        const base64Data = await this.blobToBase64(photo.blob);

        // 写入文件
        await Filesystem.writeFile({
          path: filePath,
          data: base64Data,
          directory: Directory.Data,
          recursive: true,
        });

        console.log('✅ 照片已保存到文件系统:', filePath);
        return filePath;
      } else {
        // Web 端：返回 dataUrl（仍使用 base64，但提示用户这不是永久存储）
        console.warn('⚠️ Web 端使用 dataUrl，刷新页面后可能丢失');
        return photo.dataUrl;
      }
    } catch (error) {
      console.error('❌ 保存照片失败:', error);
      throw new Error('保存照片失败');
    }
  }

  /**
   * 读取照片
   * @param filePath 文件路径
   * @returns 照片的 dataUrl
   */
  static async readPhoto(filePath: string): Promise<string> {
    try {
      if (PlatformUtil.isNative()) {
        // 移动端：从文件系统读取
        const result = await Filesystem.readFile({
          path: filePath,
          directory: Directory.Data,
        });

        // Capacitor 返回的是 base64 字符串
        const base64Data = typeof result.data === 'string' ? result.data : result.data.toString();
        
        // 添加 data URL 前缀
        return `data:image/jpeg;base64,${base64Data}`;
      } else {
        // Web 端：filePath 就是 dataUrl
        return filePath;
      }
    } catch (error) {
      console.error('❌ 读取照片失败:', error, filePath);
      throw new Error('读取照片失败');
    }
  }

  /**
   * 删除照片
   * @param filePath 文件路径
   */
  static async deletePhoto(filePath: string): Promise<void> {
    try {
      if (PlatformUtil.isNative()) {
        await Filesystem.deleteFile({
          path: filePath,
          directory: Directory.Data,
        });
        console.log('✅ 照片已删除:', filePath);
      } else {
        // Web 端无需删除（dataUrl 会随着 localStorage 清除而消失）
        console.log('ℹ️ Web 端照片无需删除');
      }
    } catch (error) {
      console.error('❌ 删除照片失败:', error, filePath);
      // 不抛出错误，因为文件可能已经不存在了
    }
  }

  /**
   * 批量保存照片
   * @param photos 照片数组
   * @param surveyId 问卷 ID
   * @param questionId 问题 ID
   * @returns 文件路径数组
   */
  static async savePhotos(
    photos: PhotoData[],
    surveyId: string,
    questionId: string
  ): Promise<string[]> {
    const filePaths: string[] = [];
    
    for (const photo of photos) {
      try {
        const filePath = await this.savePhoto(photo, surveyId, questionId);
        filePaths.push(filePath);
      } catch (error) {
        console.error('批量保存照片失败:', error, photo.id);
        // 继续处理其他照片
      }
    }
    
    return filePaths;
  }

  /**
   * 批量读取照片
   * @param filePaths 文件路径数组
   * @returns dataUrl 数组
   */
  static async readPhotos(filePaths: string[]): Promise<string[]> {
    const dataUrls: string[] = [];
    
    for (const filePath of filePaths) {
      try {
        const dataUrl = await this.readPhoto(filePath);
        dataUrls.push(dataUrl);
      } catch (error) {
        console.error('批量读取照片失败:', error, filePath);
        // 返回占位符
        dataUrls.push('');
      }
    }
    
    return dataUrls;
  }

  /**
   * 批量删除照片
   * @param filePaths 文件路径数组
   */
  static async deletePhotos(filePaths: string[]): Promise<void> {
    for (const filePath of filePaths) {
      try {
        await this.deletePhoto(filePath);
      } catch (error) {
        console.error('批量删除照片失败:', error, filePath);
        // 继续删除其他照片
      }
    }
  }

  /**
   * 获取存储目录信息
   */
  static async getStorageInfo(): Promise<{
    totalFiles: number;
    totalSize: number;
    directory: string;
  }> {
    if (!PlatformUtil.isNative()) {
      return {
        totalFiles: 0,
        totalSize: 0,
        directory: 'N/A (Web)',
      };
    }

    try {
      await this.ensureDirectory();
      
      const result = await Filesystem.readdir({
        path: this.PHOTO_DIR,
        directory: Directory.Data,
      });

      let totalSize = 0;
      for (const file of result.files) {
        try {
          const stat = await Filesystem.stat({
            path: `${this.PHOTO_DIR}/${file.name}`,
            directory: Directory.Data,
          });
          totalSize += stat.size || 0;
        } catch (error) {
          console.error('获取文件信息失败:', file.name);
        }
      }

      return {
        totalFiles: result.files.length,
        totalSize,
        directory: this.PHOTO_DIR,
      };
    } catch (error) {
      console.error('获取存储信息失败:', error);
      return {
        totalFiles: 0,
        totalSize: 0,
        directory: this.PHOTO_DIR,
      };
    }
  }

  /**
   * 清空所有照片（谨慎使用）
   */
  static async clearAll(): Promise<void> {
    if (!PlatformUtil.isNative()) {
      console.log('Web 端无需清空照片');
      return;
    }

    try {
      const result = await Filesystem.readdir({
        path: this.PHOTO_DIR,
        directory: Directory.Data,
      });

      for (const file of result.files) {
        try {
          await Filesystem.deleteFile({
            path: `${this.PHOTO_DIR}/${file.name}`,
            directory: Directory.Data,
          });
        } catch (error) {
          console.error('删除文件失败:', file.name);
        }
      }

      console.log('✅ 已清空所有照片');
    } catch (error) {
      console.error('清空照片失败:', error);
    }
  }
}

export default FileStorage;

