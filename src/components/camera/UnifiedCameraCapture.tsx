import React from 'react'
import { PlatformUtil } from '../../utils/platform'
import CameraCapture from './CameraCapture'
import MobileCameraCapture from './MobileCameraCapture'
import { PhotoData } from '../../types/survey'

interface UnifiedCameraCaptureProps {
  onPhotoCapture: (photo: PhotoData) => void
  onClose: () => void
  maxPhotos?: number
  currentPhotos?: PhotoData[]
  instructions?: string
}

/**
 * 统一相机组件
 * 根据平台自动选择 Web 相机或原生相机
 */
const UnifiedCameraCapture: React.FC<UnifiedCameraCaptureProps> = (props) => {
  // 如果是原生平台，使用原生相机
  if (PlatformUtil.isNative()) {
    return <MobileCameraCapture {...props} />
  }

  // 否则使用 Web 相机
  return <CameraCapture {...props} />
}

export default UnifiedCameraCapture






