import React, { useState, useCallback } from 'react'
import { UseFormRegister, FieldError, UseFormSetValue } from 'react-hook-form'
import { DynamicEntryQuestion as DynamicEntryQuestionType, PhotoData, DynamicEntryItem } from '../../types/survey'
import QuestionWrapper from './QuestionWrapper'
import PhotoUpload from './PhotoUpload'
import { Plus, X, Camera } from 'lucide-react'

interface DynamicEntryQuestionProps {
  question: DynamicEntryQuestionType
  register: UseFormRegister<any>
  setValue: UseFormSetValue<any>
  error?: FieldError
  value?: DynamicEntryItem[]
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const DynamicEntryQuestion: React.FC<DynamicEntryQuestionProps> = ({
  question,
  register,
  setValue,
  error,
  value = [],
  photos = [],
  onPhotosChange,
}) => {
  const [entries, setEntries] = useState<DynamicEntryItem[]>(
    value.length > 0 ? value : []
  )

  const maxEntries = question.maxEntries || 10
  const maxPhotosPerEntry = question.maxPhotosPerEntry || 10
  const textMaxLength = question.textMaxLength || 200

  // 生成唯一ID
  const generateId = () => `entry_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 添加新条目
  const addEntry = useCallback(() => {
    if (entries.length >= maxEntries) return

    const newEntry: DynamicEntryItem = {
      id: generateId(),
      text: '',
      photos: []
    }

    const updatedEntries = [...entries, newEntry]
    setEntries(updatedEntries)
    setValue(question.id, updatedEntries)
  }, [entries, maxEntries, setValue, question.id])

  // 删除条目
  const removeEntry = useCallback((entryId: string) => {
    const updatedEntries = entries.filter(entry => entry.id !== entryId)
    setEntries(updatedEntries)
    setValue(question.id, updatedEntries)

    // 同时更新总的照片列表
    if (onPhotosChange) {
      const remainingPhotos = photos.filter(photo => 
        updatedEntries.some(entry => 
          entry.photos.some(entryPhoto => entryPhoto.id === photo.id)
        )
      )
      onPhotosChange(remainingPhotos)
    }
  }, [entries, setValue, question.id, photos, onPhotosChange])

  // 更新条目文本
  const updateEntryText = useCallback((entryId: string, text: string) => {
    const updatedEntries = entries.map(entry =>
      entry.id === entryId ? { ...entry, text } : entry
    )
    setEntries(updatedEntries)
    setValue(question.id, updatedEntries)
  }, [entries, setValue, question.id])

  // 更新条目照片
  const updateEntryPhotos = useCallback((entryId: string, entryPhotos: PhotoData[]) => {
    // 为照片添加entryId标识
    const photosWithEntryId = entryPhotos.map(photo => ({
      ...photo,
      questionId: question.id,
      entryId: entryId
    }))

    const updatedEntries = entries.map(entry =>
      entry.id === entryId ? { ...entry, photos: photosWithEntryId } : entry
    )
    setEntries(updatedEntries)
    setValue(question.id, updatedEntries)

    // 更新总的照片列表
    if (onPhotosChange) {
      const allPhotos = updatedEntries.flatMap(entry => entry.photos)
      onPhotosChange(allPhotos)
    }
  }, [entries, setValue, question.id, onPhotosChange])

  return (
    <QuestionWrapper
      question={{...question, allowPhotos: false}} // 禁用QuestionWrapper的照片功能，由内部处理
      error={error}
    >
      <div className="space-y-4">
        {/* 条目列表 */}
        {entries.map((entry, index) => (
          <div key={entry.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
            <div className="flex items-start justify-between mb-3">
              <h4 className="text-sm font-medium text-gray-700">
                条目 {index + 1}
              </h4>
              {entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => removeEntry(entry.id)}
                  className="text-red-500 hover:text-red-700 transition-colors"
                  title="删除此条目"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* 文字输入 */}
            <div className="mb-3">
              <textarea
                value={entry.text}
                onChange={(e) => updateEntryText(entry.id, e.target.value)}
                placeholder={question.textPlaceholder || '请输入描述信息...'}
                maxLength={textMaxLength}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                rows={3}
              />
              <div className="flex justify-between items-center mt-1">
                <span className="text-xs text-gray-500">
                  {entry.text.length} / {textMaxLength} 字符
                </span>
              </div>
            </div>

            {/* 照片上传 */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Camera className="w-4 h-4 text-gray-500" />
                <span className="text-sm text-gray-600">
                  照片 ({entry.photos.length}/{maxPhotosPerEntry})
                </span>
              </div>
              <PhotoUpload
                photos={entry.photos}
                onPhotosChange={(entryPhotos) => updateEntryPhotos(entry.id, entryPhotos)}
                maxPhotos={maxPhotosPerEntry}
                instructions={`最多上传${maxPhotosPerEntry}张照片`}
              />
            </div>
          </div>
        ))}

        {/* 添加按钮 */}
        {entries.length < maxEntries && (
          <button
            type="button"
            onClick={addEntry}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>添加新条目</span>
          </button>
        )}

        {/* 说明文字 */}
        {question.instructions && (
          <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded-md">
            {question.instructions}
          </div>
        )}

        {/* 统计信息 */}
        <div className="text-xs text-gray-500 flex justify-between">
          <span>已添加 {entries.length} 个条目</span>
          <span>总计 {entries.reduce((sum, entry) => sum + entry.photos.length, 0)} 张照片</span>
        </div>
      </div>
    </QuestionWrapper>
  )
}

export default DynamicEntryQuestion
