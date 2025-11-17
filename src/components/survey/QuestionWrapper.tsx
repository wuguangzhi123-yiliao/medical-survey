import React, { useState } from 'react'
import { Camera } from 'lucide-react'
import { Question, PhotoData } from '../../types/survey'
import PhotoGallery from '../camera/PhotoGallery'
import UnifiedCameraCapture from '../camera/UnifiedCameraCapture'

interface QuestionWrapperProps {
  question: Question
  children: React.ReactNode
  error?: string
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const QuestionWrapper: React.FC<QuestionWrapperProps> = ({
  question,
  children,
  error,
  photos = [],
  onPhotosChange,
}) => {
  const [showCamera, setShowCamera] = useState(false)

  const handleAddPhoto = (photo: PhotoData) => {
    console.log('📸 QuestionWrapper: 接收到新照片', {
      questionId: question.id,
      photoId: photo.id,
      hasDataUrl: !!photo.dataUrl,
      originalQuestionId: photo.questionId
    })

    const updatedPhotos = [...photos, { ...photo, questionId: question.id }]
    console.log('📸 QuestionWrapper: 更新照片列表', {
      questionId: question.id,
      previousCount: photos.length,
      newCount: updatedPhotos.length,
      newPhoto: { id: photo.id, questionId: question.id, hasDataUrl: !!photo.dataUrl }
    })

    onPhotosChange?.(updatedPhotos)
    setShowCamera(false)
  }

  const handleRemovePhoto = (photoId: string) => {
    const updatedPhotos = photos.filter(p => p.id !== photoId)
    onPhotosChange?.(updatedPhotos)
  }

  return (
    <div className="card space-y-4">
      {/* Question header */}
      <div className="space-y-2">
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-medium text-gray-900">
            {question.title}
            {question.required && (
              <span className="text-red-500 ml-1">*</span>
            )}
          </h3>
          {question.allowPhotos && (
            <div className="flex items-center text-sm text-gray-500">
              <Camera className="w-4 h-4 mr-1" />
              <span>可添加照片</span>
            </div>
          )}
        </div>
        
        {question.description && (
          <p className="text-sm text-gray-600">{question.description}</p>
        )}
      </div>

      {/* Question content */}
      <div className="space-y-4">
        {children}
        
        {/* Error message */}
        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </div>
        )}

        {/* Photo attachment section */}
        {question.allowPhotos && (
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium text-gray-700">
                照片附件
              </h4>
              {photos.length > 0 && (
                <span className="text-xs text-gray-500">
                  已附加 {photos.length} 张照片
                </span>
              )}
            </div>

            {/* 照片说明 */}
            {question.instructions && (
              <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-700">{question.instructions}</p>
              </div>
            )}

            <PhotoGallery
              photos={photos}
              onAddPhoto={handleAddPhoto}
              onRemovePhoto={handleRemovePhoto}
              onOpenCamera={() => setShowCamera(true)}
              maxPhotos={question.maxPhotos || 10}
              allowFileUpload={true}
            />
          </div>
        )}
      </div>

      {/* Camera modal */}
      {showCamera && (
        <UnifiedCameraCapture
          onPhotoCapture={handleAddPhoto}
          onClose={() => setShowCamera(false)}
          maxPhotos={question.type === 'photo' ? question.maxPhotos : 5}
          currentPhotos={photos}
          instructions={question.type === 'photo' ? question.instructions : undefined}
        />
      )}
    </div>
  )
}

export default QuestionWrapper
