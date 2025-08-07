import React, { useState } from 'react'
import { Camera, Upload, Info, Eye } from 'lucide-react'
import { PhotoData } from '../../types/survey'
import FacePhotoGuide from './FacePhotoGuide'
import FaceCameraCapture from './FaceCameraCapture'
import PhotoGallery from './PhotoGallery'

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

  const handleStartGuide = () => {
    // 直接进入拍摄，跳过引导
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
            className="btn-primary bg-green-600 hover:bg-green-700 border-green-600 flex items-center space-x-2"
          >
            <Camera className="w-4 h-4" />
            <span>拍摄面象</span>
          </button>

          {/* Regular file upload */}
          <label className="btn-outline border-green-300 text-green-700 hover:bg-green-50 flex items-center space-x-2 cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>上传照片</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const files = e.target.files
                if (!files) return

                Array.from(files).forEach((file) => {
                  if (photos.length >= maxPhotos) return

                  const reader = new FileReader()
                  reader.onload = (event) => {
                    const dataUrl = event.target?.result as string
                    console.log('📸 FacePhotoUpload: 文件上传完成', {
                      fileName: file.name,
                      fileSize: file.size,
                      dataUrlLength: dataUrl.length,
                      dataUrlPrefix: dataUrl.substring(0, 100) + '...'
                    })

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

                e.target.value = ''
              }}
              className="hidden"
            />
          </label>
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

      {/* Photo count */}
      <div className="flex justify-between items-center text-sm">
        <span className="text-gray-600">
          已拍摄 {photos.length} / {maxPhotos} 张面象照片
        </span>
        {photos.length > 0 && (
          <span className="text-green-600 flex items-center space-x-1">
            <Eye className="w-4 h-4" />
            <span>点击照片可预览</span>
          </span>
        )}
      </div>

      {/* Guide modal */}
      <FacePhotoGuide
        isVisible={showGuide}
        onStartCapture={handleStartCapture}
        onClose={() => setShowGuide(false)}
      />

      {/* Camera modal */}
      {showCamera && (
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
