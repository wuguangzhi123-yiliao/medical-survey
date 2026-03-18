import React from 'react'
import { UseFormRegister, FieldError } from 'react-hook-form'
import { TextQuestion as TextQuestionType, PhotoData } from '../../types/survey'
import QuestionWrapper from './QuestionWrapper'

interface TextQuestionProps {
  question: TextQuestionType
  register: UseFormRegister<any>
  error?: FieldError
  value?: string
  photos?: PhotoData[]
  onPhotosChange?: (photos: PhotoData[]) => void
}

const TextQuestion: React.FC<TextQuestionProps> = ({
  question,
  register,
  error,
  value,
  photos,
  onPhotosChange,
}) => {
  if (question.displayOnly) {
    return (
      <QuestionWrapper
        question={question}
        error={undefined}
        photos={[]}
        onPhotosChange={undefined}
      >
        <div className="text-lg font-bold text-gray-800">{question.title}</div>
      </QuestionWrapper>
    )
  }

  const inputProps = {
    ...register(question.id, {
      required: question.required ? `${question.title}为必填项，请填写` : false,
      minLength: question.required ? {
        value: 1,
        message: `${question.title}不能为空`
      } : undefined,
      validate: question.required ? (value: string) => {
        if (!value || value.trim().length === 0) {
          return `${question.title}为必填项，请填写`
        }
        return true
      } : undefined
    }),
    placeholder: question.placeholder || '',
    maxLength: question.maxLength,
    className: `input ${error ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`,
  }

  return (
    <QuestionWrapper
      question={question}
      error={error?.message}
      photos={photos}
      onPhotosChange={onPhotosChange}
    >
      <div className="form-group">
        {question.multiline ? (
          <textarea
            {...inputProps}
            rows={4}
            className={`${inputProps.className} resize-vertical`}
          />
        ) : (
          <input
            type="text"
            {...inputProps}
          />
        )}
        
        {question.maxLength && (
          <div className="flex justify-between text-xs text-gray-500">
            <span>
              {question.required ? '必填项' : '选填项'}
            </span>
            <span>
              {value?.length || 0} / {question.maxLength} 字符
            </span>
          </div>
        )}
      </div>
    </QuestionWrapper>
  )
}

export default TextQuestion
