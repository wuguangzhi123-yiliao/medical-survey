import React, { useState, useEffect } from 'react'
import { Camera, Image as ImageIcon, Upload, X } from 'lucide-react'
import { useMobileCamera } from '../../hooks/useMobileCamera'
import { PhotoData } from '../../types/survey'
import { PlatformUtil } from '../../utils/platform'

interface MobileCameraCaptureProps {
  onPhotoCapture: (photo: PhotoData) => void
  onClose: () => void
  maxPhotos?: number
  currentPhotos?: PhotoData[]
  instructions?: string
}

/**
 * 移动端原生相机组件
 * 使用 Capacitor Camera API
 */
const MobileCameraCapture: React.FC<MobileCameraCaptureProps> = ({
  onPhotoCapture,
  onClose,
  maxPhotos = 5,
  currentPhotos = [],
  instructions,
}) => {
  const [capturedPhoto, setCapturedPhoto] = useState<PhotoData | null>(null)
  const { cameraState, capturePhoto, selectFromGallery, requestPermissions } = useMobileCamera()

  useEffect(() => {
    // 组件加载时请求权限
    requestPermissions()
  }, [requestPermissions])

  const handleCapturePhoto = async () => {
    const photo = await capturePhoto()
    if (photo) {
      setCapturedPhoto(photo)
    }
  }

  const handleSelectFromGallery = async () => {
    const photo = await selectFromGallery()
    if (photo) {
      setCapturedPhoto(photo)
    }
  }

  const handleRetakePhoto = () => {
    setCapturedPhoto(null)
  }

  const handleSavePhoto = () => {
    if (capturedPhoto) {
      onPhotoCapture(capturedPhoto)
      setCapturedPhoto(null)
    }
  }

  const canTakeMorePhotos = currentPhotos.length < maxPhotos

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-90">
      <div className="relative w-full h-full max-w-2xl mx-auto flex flex-col bg-white">
        {/* 标题栏 */}
        <div className="flex items-center justify-between p-4 border-b bg-white">
          <h3 className="text-lg font-semibold">拍照</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 说明 */}
        {instructions && (
          <div className="p-4 bg-blue-50 border-b">
            <p className="text-sm text-blue-800">{instructions}</p>
          </div>
        )}

        {/* 照片计数 */}
        <div className="px-4 py-2 bg-gray-50 border-b">
          <p className="text-sm text-gray-600">
            照片：{currentPhotos.length} / {maxPhotos}
            {!canTakeMorePhotos && (
              <span className="ml-2 text-orange-600 font-medium">
                已达到最大照片数量
              </span>
            )}
          </p>
        </div>

        {/* 内容区域 */}
        <div className="flex-1 flex items-center justify-center bg-gray-100 overflow-hidden">
          {capturedPhoto ? (
            // 预览已拍摄的照片
            <div className="relative w-full h-full">
              <img
                src={capturedPhoto.dataUrl}
                alt="已拍摄照片"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            // 等待拍照状态
            <div className="text-center p-6">
              <Camera className="w-20 h-20 text-gray-400 mx-auto mb-6" />
              <p className="text-gray-600 mb-6">
                {cameraState.error || '点击下方按钮拍照或选择照片'}
              </p>
              
              {/* 平台信息（仅开发模式） */}
              {import.meta.env.DEV && (
                <div className="text-xs text-gray-400 mb-4">
                  <p>平台: {PlatformUtil.getPlatform()}</p>
                  <p>原生: {PlatformUtil.isNative() ? '是' : '否'}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 底部操作按钮 */}
        <div className="p-4 bg-white border-t safe-area-bottom">
          {capturedPhoto ? (
            // 照片预览时的按钮
            <div className="flex items-center justify-center space-x-3">
              <button
                type="button"
                onClick={handleRetakePhoto}
                className="flex-1 btn-secondary flex items-center justify-center space-x-2"
              >
                <Camera className="w-4 h-4" />
                <span>重拍</span>
              </button>

              <button
                type="button"
                onClick={handleSavePhoto}
                className="flex-1 btn-primary flex items-center justify-center space-x-2"
              >
                <ImageIcon className="w-4 h-4" />
                <span>保存照片</span>
              </button>
            </div>
          ) : (
            // 拍照选择按钮
            <div className="flex items-center justify-center space-x-3">
              <button
                type="button"
                onClick={handleSelectFromGallery}
                disabled={cameraState.isCapturing || !canTakeMorePhotos}
                className="flex-1 btn-outline flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Upload className="w-5 h-5" />
                <span>相册</span>
              </button>

              <button
                type="button"
                onClick={handleCapturePhoto}
                disabled={cameraState.isCapturing || !canTakeMorePhotos}
                className="flex-1 btn-primary flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Camera className="w-5 h-5" />
                <span>
                  {cameraState.isCapturing ? '拍照中...' : '拍照'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MobileCameraCapture






