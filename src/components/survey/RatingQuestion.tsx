import React, { useState } from 'react'
import { UseFormRegister, FieldError, UseFormSetValue } from 'react-hook-form'
import { Star } from 'lucide-react'
import { RatingQuestion as RatingQuestionType, PhotoData } from '../../types/survey'
import QuestionWrapper from './QuestionWrapper'

interface RatingQuestionProps {
  question: RatingQuestionType
  register: UseFormRegister<any>
  setValue: UseFormSetValue<any>
  error?: FieldError
  value?: number
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const RatingQuestion: React.FC<RatingQuestionProps> = ({
  question,
  register,
  setValue,
  error,
  value,
  photos,
  onPhotosChange,
}) => {
  const [hoveredValue, setHoveredValue] = useState<number | null>(null)
  const { scale } = question
  
  // Generate rating options based on scale
  const ratingOptions = []
  for (let i = scale.min; i <= scale.max; i += scale.step) {
    ratingOptions.push(i)
  }

  const handleRatingClick = (rating: number) => {
    setValue(question.id, rating)
  }

  const displayValue = hoveredValue !== null ? hoveredValue : value

  // Determine if we should show stars (for 1-5 or 1-10 scales)
  const showStars = scale.min === 1 && (scale.max === 5 || scale.max === 10) && scale.step === 1

  return (
    <QuestionWrapper
      question={question}
      error={error?.message}
      photos={photos}
      onPhotosChange={onPhotosChange}
    >
      <div className="form-group">
        {/* Hidden input for form registration */}
        <input
          type="hidden"
          {...register(question.id, {
            valueAsNumber: true,
            required: question.required ? `${question.title}为必填项，请评分` : false,
            validate: question.required ? (value: number) => {
              if (!value || value < 1) {
                return `${question.title}为必填项，请评分`
              }
              return true
            } : undefined
          })}
        />

        {showStars ? (
          // Star rating display
          <div className="space-y-4">
            <div className="flex items-center space-x-1">
              {ratingOptions.map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => handleRatingClick(rating)}
                  onMouseEnter={() => setHoveredValue(rating)}
                  onMouseLeave={() => setHoveredValue(null)}
                  className="p-1 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 rounded"
                >
                  <Star
                    className={`w-8 h-8 ${
                      rating <= (displayValue || 0)
                        ? 'text-yellow-400 fill-current'
                        : 'text-gray-300'
                    } transition-colors`}
                  />
                </button>
              ))}
            </div>
            
            {/* Current rating display */}
            <div className="text-center">
              {displayValue ? (
                <span className="text-lg font-medium text-gray-900">
                  {displayValue} / {scale.max}
                </span>
              ) : (
                <span className="text-gray-500">点击评分</span>
              )}
            </div>
          </div>
        ) : (
          // Number/button rating display
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {ratingOptions.map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => handleRatingClick(rating)}
                  onMouseEnter={() => setHoveredValue(rating)}
                  onMouseLeave={() => setHoveredValue(null)}
                  className={`px-4 py-2 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 ${
                    rating === value
                      ? 'border-primary-500 bg-primary-500 text-white'
                      : rating === hoveredValue
                      ? 'border-primary-300 bg-primary-50 text-primary-700'
                      : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {rating}
                </button>
              ))}
            </div>
            
            {/* 当前评分显示 */}
            <div className="text-center">
              {displayValue ? (
                <span className="text-sm font-medium text-gray-900">
                  已选择：{displayValue}
                </span>
              ) : (
                <span className="text-sm text-gray-500">
                  请选择 {scale.min} 到 {scale.max} 的评分
                </span>
              )}
            </div>
          </div>
        )}

        {/* Scale labels */}
        {(scale.labels?.min || scale.labels?.max) && (
          <div className="flex justify-between text-xs text-gray-500 mt-2">
            <span>{scale.labels?.min || scale.min}</span>
            <span>{scale.labels?.max || scale.max}</span>
          </div>
        )}

        {/* 必填指示器 */}
        <div className="text-xs text-gray-500 mt-2">
          {question.required ? '必填项' : '选填项'}
        </div>
      </div>
    </QuestionWrapper>
  )
}

export default RatingQuestion
