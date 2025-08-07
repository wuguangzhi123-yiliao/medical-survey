import React from 'react'
import { UseFormRegister, FieldError, UseFormSetValue } from 'react-hook-form'
import { PhotoQuestion as PhotoQuestionType, PhotoData } from '../../types/survey'
import PhotoGallery from '../camera/PhotoGallery'
import QuestionWrapper from './QuestionWrapper'

interface PhotoQuestionProps {
  question: PhotoQuestionType
  register: UseFormRegister<any>
  setValue: UseFormSetValue<any>
  error?: FieldError
  value?: PhotoData[]
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const PhotoQuestion: React.FC<PhotoQuestionProps> = ({
  question,
  register,
  setValue,
  error,
  value = [],
  photos = [],
  onPhotosChange,
}) => {
  const currentPhotos = photos.length > 0 ? photos : value || []

  const handleAddPhoto = (photo: PhotoData) => {
    const updatedPhotos = [...currentPhotos, { ...photo, questionId: question.id }]

    // 同时更新表单值和照片状态
    setValue(question.id, updatedPhotos)
    if (onPhotosChange) {
      onPhotosChange(updatedPhotos)
    }
  }

  const handleRemovePhoto = (photoId: string) => {
    const updatedPhotos = currentPhotos.filter(p => p.id !== photoId)

    // 同时更新表单值和照片状态
    setValue(question.id, updatedPhotos)
    if (onPhotosChange) {
      onPhotosChange(updatedPhotos)
    }
  }

  return (
    <div className="card space-y-4">
      {/* Question header */}
      <div className="space-y-2">
        <h3 className="text-lg font-medium text-gray-900">
          {question.title}
          {question.required && (
            <span className="text-red-500 ml-1">*</span>
          )}
        </h3>
        
        {question.description && (
          <p className="text-sm text-gray-600">{question.description}</p>
        )}

        {question.instructions && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">{question.instructions}</p>
          </div>
        )}
      </div>

      {/* Hidden input for form registration */}
      <input
        type="hidden"
        {...register(question.id)}
      />

      {/* Photo gallery */}
      <div className="space-y-4">
        <PhotoGallery
          photos={currentPhotos}
          onAddPhoto={handleAddPhoto}
          onRemovePhoto={handleRemovePhoto}
          maxPhotos={question.maxPhotos}
          allowFileUpload={true}
        />

        {/* 照片计数和要求 */}
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-600">
            {currentPhotos.length} / {question.maxPhotos} 张照片
          </span>
          <span className="text-gray-500">
            {question.required ? '至少需要1张照片' : '选填'}
          </span>
        </div>

        {/* Error message */}
        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
            {error.message}
          </div>
        )}
      </div>


    </div>
  )
}

export default PhotoQuestion
