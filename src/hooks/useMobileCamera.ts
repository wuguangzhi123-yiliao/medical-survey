import { useState, useCallback } from 'react';
import { Camera, CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { PlatformUtil } from '../utils/platform';
import { PhotoData } from '../types/survey';

interface MobileCameraState {
  isCapturing: boolean;
  error: string | null;
  hasPermission: boolean | null;
}

interface UseMobileCameraResult {
  cameraState: MobileCameraState;
  capturePhoto: () => Promise<PhotoData | null>;
  selectFromGallery: () => Promise<PhotoData | null>;
  requestPermissions: () => Promise<boolean>;
}

/**
 * 移动端原生相机 Hook
 * 使用 Capacitor Camera API
 */
export function useMobileCamera(): UseMobileCameraResult {
  const [cameraState, setCameraState] = useState<MobileCameraState>({
    isCapturing: false,
    error: null,
    hasPermission: null,
  });

  /**
   * 请求相机权限
   */
  const requestPermissions = useCallback(async (): Promise<boolean> => {
    try {
      const permissions = await Camera.requestPermissions({
        permissions: ['camera', 'photos'],
      });
      
      const hasPermission = 
        permissions.camera === 'granted' || 
        permissions.photos === 'granted';
      
      setCameraState(prev => ({ 
        ...prev, 
        hasPermission,
        error: hasPermission ? null : '相机权限被拒绝'
      }));
      
      return hasPermission;
    } catch (error) {
      console.error('请求权限失败:', error);
      setCameraState(prev => ({ 
        ...prev, 
        hasPermission: false,
        error: '无法请求相机权限'
      }));
      return false;
    }
  }, []);

  /**
   * 将 Capacitor Photo 转换为 PhotoData
   */
  const convertToPhotoData = useCallback(async (photo: Photo): Promise<PhotoData> => {
    const timestamp = Date.now();
    
    // 优先使用 dataUrl (CameraResultType.DataUrl)
    if (photo.dataUrl) {
      console.log('📸 使用 dataUrl 格式');
      const response = await fetch(photo.dataUrl);
      const blob = await response.blob();
      
      return {
        id: `photo_${timestamp}_${Math.random().toString(36).substring(2, 11)}`,
        dataUrl: photo.dataUrl,
        timestamp,
        blob,
      };
    }
    
    // 如果有 base64 数据，直接使用
    if (photo.base64String) {
      console.log('📸 使用 base64String 格式');
      const dataUrl = `data:image/${photo.format};base64,${photo.base64String}`;
      
      // 转换为 Blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      
      return {
        id: `photo_${timestamp}_${Math.random().toString(36).substring(2, 11)}`,
        dataUrl,
        timestamp,
        blob,
      };
    }
    
    // 使用 webPath
    if (photo.webPath) {
      console.log('📸 使用 webPath 格式');
      const response = await fetch(photo.webPath);
      const blob = await response.blob();
      
      // 创建 dataUrl
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      
      return {
        id: `photo_${timestamp}_${Math.random().toString(36).substring(2, 11)}`,
        dataUrl,
        timestamp,
        blob,
      };
    }
    
    throw new Error('无法获取照片数据');
  }, []);

  /**
   * 拍照（不进行图像分割）
   */
  const capturePhoto = useCallback(async (): Promise<PhotoData | null> => {
    setCameraState(prev => ({ ...prev, isCapturing: true, error: null }));
    
    try {
      // 检查是否为原生平台
      if (!PlatformUtil.isNative()) {
        throw new Error('当前平台不支持原生相机');
      }

      console.log('📱 启动原生相机...');

      // 拍照 - 使用 DataUrl 格式，更可靠
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl, // 使用 DataUrl 更稳定
        source: CameraSource.Camera,
        saveToGallery: false,
        correctOrientation: true,
        width: 1920, // 限制最大宽度
        height: 1920, // 限制最大高度
      });

      console.log('📷 照片拍摄成功:', {
        format: photo.format,
        hasBase64: !!photo.base64String,
        hasWebPath: !!photo.webPath,
        hasDataUrl: !!photo.dataUrl,
      });

      // 转换为 PhotoData
      const photoData = await convertToPhotoData(photo);
      
      console.log('✅ 照片转换成功:', {
        id: photoData.id,
        hasDataUrl: !!photoData.dataUrl,
        dataUrlLength: photoData.dataUrl?.length,
        hasBlob: !!photoData.blob,
        blobSize: photoData.blob?.size,
      });
      
      setCameraState(prev => ({ ...prev, isCapturing: false }));
      return photoData;
    } catch (error: any) {
      console.error('❌ 拍照失败:', error);
      
      let errorMessage = '拍照失败';
      if (error.message === 'User cancelled photos app') {
        errorMessage = '已取消拍照';
        // 用户取消不算错误
        setCameraState(prev => ({ ...prev, isCapturing: false }));
        return null;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setCameraState(prev => ({ 
        ...prev, 
        isCapturing: false,
        error: errorMessage 
      }));
      return null;
    }
  }, [convertToPhotoData]);

  /**
   * 从相册选择照片（不进行图像分割）
   */
  const selectFromGallery = useCallback(async (): Promise<PhotoData | null> => {
    setCameraState(prev => ({ ...prev, isCapturing: true, error: null }));
    
    try {
      // 检查是否为原生平台
      if (!PlatformUtil.isNative()) {
        throw new Error('当前平台不支持相册选择');
      }

      console.log('📱 打开相册...');

      // 从相册选择 - 使用 DataUrl 格式
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Photos,
        saveToGallery: false,
        correctOrientation: true,
        width: 1920,
        height: 1920,
      });

      console.log('📷 照片选择成功');

      // 转换为 PhotoData
      const photoData = await convertToPhotoData(photo);
      
      setCameraState(prev => ({ ...prev, isCapturing: false }));
      return photoData;
    } catch (error: any) {
      console.error('❌ 选择照片失败:', error);
      
      let errorMessage = '选择照片失败';
      if (error.message === 'User cancelled photos app') {
        errorMessage = '已取消选择';
        // 用户取消不算错误
        setCameraState(prev => ({ ...prev, isCapturing: false }));
        return null;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setCameraState(prev => ({ 
        ...prev, 
        isCapturing: false,
        error: errorMessage 
      }));
      return null;
    }
  }, [convertToPhotoData]);

  return {
    cameraState,
    capturePhoto,
    selectFromGallery,
    requestPermissions,
  };
}

export default useMobileCamera;


