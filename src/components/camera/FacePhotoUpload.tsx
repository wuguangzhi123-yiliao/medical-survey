import React, { useState } from 'react'
import { Camera, Upload, Eye } from 'lucide-react'
import { PhotoData } from '../../types/survey'
import FacePhotoGuide from './FacePhotoGuide'
import FaceCameraCapture from './FaceCameraCapture'
import PhotoGallery from './PhotoGallery'
import { PlatformUtil } from '../../utils/platform'
import { useMobileCamera } from '../../hooks/useMobileCamera'

interface FacePhotoUploadProps {
  photos: PhotoData[]
  onPhotosChange: (photos: PhotoData[]) => void
  maxPhotos?: number
  instructions?: string
  questionId?: string
}

const FacePhotoUpload: React.FC<FacePhotoUploadProps> = ({
  photos = [],
  onPhotosChange,
  maxPhotos = 10,
  instructions,
  questionId,
}) => {
  const [showGuide, setShowGuide] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  
  // 移动端原生相机
  const { cameraState, capturePhoto: captureNativePhoto } = useMobileCamera()
  const isNative = PlatformUtil.isNative()

  const handleAddPhoto = (photo: PhotoData) => {
    console.log('📸 FacePhotoUpload: 添加照片', {
      photoId: photo.id,
      questionId: photo.questionId || questionId,
      hasDataUrl: !!photo.dataUrl,
      dataUrlLength: photo.dataUrl?.length,
      dataUrlPrefix: photo.dataUrl?.substring(0, 50) + '...'
    })

    const updatedPhotos = [...photos, { ...photo, questionId }]
    onPhotosChange(updatedPhotos)
  }

  const handleRemovePhoto = (photoId: string) => {
    const updatedPhotos = photos.filter(p => p.id !== photoId)
    onPhotosChange(updatedPhotos)
  }

  const handleStartGuide = async () => {
    // 移动端：直接调用原生相机（不进行分割）
    if (isNative) {
      const photo = await captureNativePhoto() // 不启用分割
      if (photo) {
        handleAddPhoto(photo)
      }
      return
    }
    // Web端：进入浏览器相机
    setShowCamera(true)
  }

  const handleStartCapture = () => {
    setShowGuide(false)
    setShowCamera(true)
  }

  const handleCloseCamera = () => {
    setShowCamera(false)
  }

  const handleCameraCapture = (photo: PhotoData) => {
    handleAddPhoto(photo)
    // Don't close camera automatically, allow multiple captures
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    for (const file of Array.from(files)) {
      if (photos.length >= maxPhotos) break

      try {
        console.log('📸 FacePhotoUpload: 开始处理文件', file.name)

        // 直接读取图像，不进行分割
        const reader = new FileReader()
        reader.onload = (event) => {
          const dataUrl = event.target?.result as string
          const photo: PhotoData = {
            id: `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            blob: file,
            dataUrl,
            timestamp: Date.now(),
            questionId,
          }
          handleAddPhoto(photo)
        }
        reader.readAsDataURL(file)
      } catch (error) {
        console.error('❌ 图片处理失败:', error)
      }
    }

    e.target.value = ''
  }

  const canAddMore = photos.length < maxPhotos

  return (
    <div className="space-y-4">
      {/* Action buttons */}
      {canAddMore && (
        <div className="flex flex-wrap gap-3">
          {/* Direct camera capture */}
          <button
            type="button"
            onClick={handleStartGuide}
            disabled={isNative && cameraState.isCapturing}
            className="btn-primary bg-green-600 hover:bg-green-700 border-green-600 flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Camera className="w-4 h-4" />
            <span>
              {isNative && cameraState.isCapturing ? '拍摄中...' : '拍摄面象'}
            </span>
            {isNative && cameraState.isCapturing && (
              <div className="ml-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            )}
          </button>

          {/* Regular file upload */}
          <label className="btn-outline border-green-300 text-green-700 hover:bg-green-50 flex items-center space-x-2 cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>上传照片</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* 移动端相机错误提示 */}
      {isNative && cameraState.error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
          {cameraState.error}
        </div>
      )}

      {/* Photo gallery */}
      <PhotoGallery
        photos={photos}
        onAddPhoto={handleAddPhoto}
        onRemovePhoto={handleRemovePhoto}
        maxPhotos={maxPhotos}
        allowFileUpload={false} // We handle file upload above
      />

      {/* Preview hint - shown only when there are photos */}
      {photos.length > 0 && (
        <div className="flex justify-end items-center text-sm">
          <span className="text-green-600 flex items-center space-x-1">
            <Eye className="w-4 h-4" />
            <span>点击照片可预览</span>
          </span>
        </div>
      )}

      {/* Guide modal */}
      <FacePhotoGuide
        isVisible={showGuide}
        onStartCapture={handleStartCapture}
        onClose={() => setShowGuide(false)}
      />

      {/* Camera modal - 仅Web端显示 */}
      {!isNative && showCamera && (
        <FaceCameraCapture
          onCapture={handleCameraCapture}
          onClose={handleCloseCamera}
          maxPhotos={maxPhotos}
          currentCount={photos.length}
        />
      )}
    </div>
  )
}

export default FacePhotoUpload
