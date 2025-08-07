import React from 'react'
import { PhotoData } from '../../types/survey'
import PhotoGallery from '../camera/PhotoGallery'

interface PhotoUploadProps {
  photos: PhotoData[]
  onPhotosChange: (photos: PhotoData[]) => void
  maxPhotos?: number
  instructions?: string
  questionId?: string
}

const PhotoUpload: React.FC<PhotoUploadProps> = ({
  photos = [],
  onPhotosChange,
  maxPhotos = 10,
  instructions,
  questionId,
}) => {
  const handleAddPhoto = (photo: PhotoData) => {
    const updatedPhotos = [...photos, { ...photo, questionId }]
    onPhotosChange(updatedPhotos)
  }

  const handleRemovePhoto = (photoId: string) => {
    const updatedPhotos = photos.filter(p => p.id !== photoId)
    onPhotosChange(updatedPhotos)
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files) return

    Array.from(files).forEach((file) => {
      if (photos.length >= maxPhotos) return

      const reader = new FileReader()
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string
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
    })

    // 清空input值，允许重复选择同一文件
    event.target.value = ''
  }

  const canAddMore = photos.length < maxPhotos

  return (
    <div className="space-y-3">
      {/* 照片展示和上传功能 - 使用PhotoGallery统一处理 */}
      <PhotoGallery
        photos={photos}
        onAddPhoto={handleAddPhoto}
        onRemovePhoto={handleRemovePhoto}
        maxPhotos={maxPhotos}
        allowFileUpload={true}
      />

      {/* 说明文字 */}
      {instructions && (
        <div className="text-sm text-gray-600">
          {instructions}
        </div>
      )}

      {/* 照片数量提示 */}
      <div className="text-xs text-gray-500">
        已上传 {photos.length} / {maxPhotos} 张照片
      </div>
    </div>
  )
}

export default PhotoUpload
