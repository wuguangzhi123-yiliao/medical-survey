import React from 'react'
import { UseFormRegister, FieldError } from 'react-hook-form'
import { MultipleChoiceQuestion as MultipleChoiceQuestionType, PhotoData } from '../../types/survey'
import QuestionWrapper from './QuestionWrapper'

interface MultipleChoiceQuestionProps {
  question: MultipleChoiceQuestionType
  register: UseFormRegister<any>
  error?: FieldError
  value?: string | string[]
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const MultipleChoiceQuestion: React.FC<MultipleChoiceQuestionProps> = ({
  question,
  register,
  error,
  value,
  photos,
  onPhotosChange,
}) => {
  const inputType = question.allowMultiple ? 'checkbox' : 'radio'
  const selectedValues = Array.isArray(value) ? value : value ? [value] : []

  return (
    <QuestionWrapper
      question={question}
      error={error?.message}
      photos={photos}
      onPhotosChange={onPhotosChange}
    >
      <div className="form-group">
        <div className="space-y-3">
          {question.options.map((option, index) => {
            const isSelected = question.allowMultiple
              ? selectedValues.includes(option.value)
              : value === option.value

            // 生成序号标签 - 统一使用字母序号
            const getOptionLabel = (index: number) => {
              return String.fromCharCode(65 + index)
            }

            return (
              <label
                key={option.id}
                className={`flex items-center p-3 rounded-lg border cursor-pointer transition-colors ${
                  isSelected
                    ? 'border-primary-300 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                } ${error ? 'border-red-300' : ''}`}
              >
                {/* 序号标签 */}
                <div className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium mr-3 ${
                  isSelected
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {getOptionLabel(index)}
                </div>

                <input
                  type={inputType}
                  {...register(question.id, {
                    required: question.required ? `${question.title}为必填项，请选择` : false,
                    validate: question.required ? (value: string | string[]) => {
                      if (question.allowMultiple) {
                        // 多选题验证
                        if (!value || (Array.isArray(value) && value.length === 0)) {
                          return `${question.title}为必填项，请至少选择一项`
                        }
                      } else {
                        // 单选题验证
                        if (!value) {
                          return `${question.title}为必填项，请选择`
                        }
                      }
                      return true
                    } : undefined
                  })}
                  value={option.value}
                  className="sr-only"
                />
                <div className="flex-1">
                  <div className="text-sm font-medium text-gray-900">
                    {option.label}
                  </div>
                </div>
              </label>
            )
          })}
        </div>

        <div className="mt-3 text-xs text-gray-500">
          {question.allowMultiple ? (
            <>
              可多选
              {question.required && '（至少选择一项）'}
            </>
          ) : (
            <>
              单选
              {question.required && '（必选）'}
            </>
          )}
        </div>
      </div>
    </QuestionWrapper>
  )
}

export default MultipleChoiceQuestion
