import { Question, PhotoData } from '../types/survey'

export interface ValidationResult {
  isValid: boolean
  errors: string[]
}

export const validateQuestion = (
  question: Question,
  value: any,
  photos: PhotoData[] = []
): ValidationResult => {
  const errors: string[] = []

  // 检查必填字段是否为空
  if (question.required) {
    if (question.type === 'photo') {
      if (!photos || photos.length === 0) {
        errors.push('至少需要一张照片')
      }
    } else if (question.type === 'multiple-choice' && question.allowMultiple) {
      if (!Array.isArray(value) || value.length === 0) {
        errors.push('请至少选择一个选项')
      }
    } else if (value === undefined || value === null || value === '') {
      errors.push('此字段为必填项')
    }
  }

  // Type-specific validation
  switch (question.type) {
    case 'text':
      if (value && typeof value === 'string') {
        if (question.maxLength && value.length > question.maxLength) {
          errors.push(`最多允许 ${question.maxLength} 个字符`)
        }
      }
      break

    case 'multiple-choice':
      if (value !== undefined && value !== null && value !== '') {
        if (question.allowMultiple) {
          if (!Array.isArray(value)) {
            errors.push('选择格式无效')
          } else {
            const validOptions = question.options.map(opt => opt.value)
            const invalidSelections = value.filter(v => !validOptions.includes(v))
            if (invalidSelections.length > 0) {
              errors.push('选择了无效的选项')
            }
          }
        } else {
          const validOptions = question.options.map(opt => opt.value)
          if (!validOptions.includes(value)) {
            errors.push('选择了无效的选项')
          }
        }
      }
      break

    case 'rating':
      if (value !== undefined && value !== null) {
        const numValue = Number(value)
        if (isNaN(numValue)) {
          errors.push('评分必须是数字')
        } else if (numValue < question.scale.min || numValue > question.scale.max) {
          errors.push(`评分必须在 ${question.scale.min} 到 ${question.scale.max} 之间`)
        }
      }
      break

    case 'photo':
      if (photos && photos.length > question.maxPhotos) {
        errors.push(`最多允许 ${question.maxPhotos} 张照片`)
      }
      break
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

export const validateSection = (
  questions: Question[],
  values: Record<string, any>,
  photos: Record<string, PhotoData[]>
): Record<string, ValidationResult> => {
  const results: Record<string, ValidationResult> = {}

  questions.forEach(question => {
    const value = values[question.id]
    const questionPhotos = photos[question.id] || []
    results[question.id] = validateQuestion(question, value, questionPhotos)
  })

  return results
}

export const hasValidationErrors = (
  validationResults: Record<string, ValidationResult>
): boolean => {
  return Object.values(validationResults).some(result => !result.isValid)
}

export const getValidationErrorMessages = (
  validationResults: Record<string, ValidationResult>
): string[] => {
  const messages: string[] = []
  
  Object.entries(validationResults).forEach(([questionId, result]) => {
    if (!result.isValid) {
      messages.push(...result.errors)
    }
  })

  return messages
}

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export const validatePhoneNumber = (phone: string): boolean => {
  const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/
  return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''))
}

export const sanitizeInput = (input: string): string => {
  return input.trim().replace(/[<>]/g, '')
}

export const validateFileSize = (file: File, maxSizeMB: number = 10): boolean => {
  const maxSizeBytes = maxSizeMB * 1024 * 1024
  return file.size <= maxSizeBytes
}

export const validateImageFile = (file: File): ValidationResult => {
  const errors: string[] = []

  // 检查文件类型
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    errors.push('请选择有效的图片文件（JPEG、PNG 或 WebP）')
  }

  // 检查文件大小（10MB限制）
  if (!validateFileSize(file, 10)) {
    errors.push('图片文件大小必须小于 10MB')
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}
