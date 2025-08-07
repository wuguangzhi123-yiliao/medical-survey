import React from 'react'
import { UseFormRegister, UseFormSetValue, FieldError } from 'react-hook-form'
import { TonguePhotoQuestion as TonguePhotoQuestionType, PhotoData } from '../../types/survey'
import TonguePhotoUpload from '../camera/TonguePhotoUpload'

interface TonguePhotoQuestionProps {
  question: TonguePhotoQuestionType
  register: UseFormRegister<any>
  setValue: UseFormSetValue<any>
  error?: FieldError
  value?: PhotoData[]
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const TonguePhotoQuestion: React.FC<TonguePhotoQuestionProps> = ({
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
    console.log('📸 TonguePhotoQuestion: 添加照片', {
      photoId: photo.id,
      questionId: question.id,
      totalPhotos: updatedPhotos.length,
      hasDataUrl: !!photo.dataUrl,
      dataUrlLength: photo.dataUrl?.length
    })

    // 只使用onPhotosChange来管理照片状态
    if (onPhotosChange) {
      onPhotosChange(updatedPhotos)
    }
  }

  const handleRemovePhoto = (photoId: string) => {
    const updatedPhotos = currentPhotos.filter(p => p.id !== photoId)
    console.log('📸 TonguePhotoQuestion: 删除照片', {
      photoId,
      questionId: question.id,
      remainingPhotos: updatedPhotos.length
    })

    // 只使用onPhotosChange来管理照片状态
    if (onPhotosChange) {
      onPhotosChange(updatedPhotos)
    }
  }

  const handlePhotosChange = (newPhotos: PhotoData[]) => {
    console.log('📸 TonguePhotoQuestion: 照片变更', {
      questionId: question.id,
      newPhotosCount: newPhotos.length,
      photos: newPhotos.map(p => ({ id: p.id, hasDataUrl: !!p.dataUrl }))
    })

    // 只使用onPhotosChange来管理照片状态
    if (onPhotosChange) {
      onPhotosChange(newPhotos)
    }
  }

  return (
    <div className="space-y-4">
      {/* Question header */}
      <div>
        <label className="block text-lg font-medium text-gray-900 mb-2">
          {question.title}
          {question.required && <span className="text-red-500 ml-1">*</span>}
        </label>
        {question.description && (
          <p className="text-gray-600 text-sm mb-4">{question.description}</p>
        )}
      </div>

      {/* Hidden input for form registration */}
      <input
        type="hidden"
        {...register(question.id, {
          required: question.required ? '此项为必填项' : false,
          validate: () => {
            // 使用实际的照片数据进行验证，而不是表单字段值
            if (question.required && currentPhotos.length === 0) {
              return '请至少拍摄一张舌象照片'
            }
            return true
          }
        })}
        value={currentPhotos.length.toString()}
      />

      {/* Tongue photo upload component */}
      <div className="space-y-4">
        <TonguePhotoUpload
          photos={currentPhotos}
          onPhotosChange={handlePhotosChange}
          maxPhotos={question.maxPhotos || 10}
          instructions={question.instructions}
          questionId={question.id}
        />

        {/* Photo count and requirements */}
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-600">
            {currentPhotos.length} / {question.maxPhotos || 10} 张舌象照片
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

export default TonguePhotoQuestion
