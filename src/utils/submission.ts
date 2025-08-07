import { SurveyResponse, PhotoData } from '../types/survey'
import { generateDisplayIdentifier, generateFileSafeIdentifier, extractNameFromResponses } from './localStorage'

// 从问卷响应中获取问卷标题的辅助函数
const getSurveyTitleFromResponse = (surveyResponse: SurveyResponse): string => {
  // 问卷ID到标题的映射
  const surveyTitleMap: Record<string, string> = {
    'sample-survey': '医疗健康调查问卷',
    'medical-survey-001': '医疗健康调查问卷',
    'health-survey': '健康状况调查',
    'customer-feedback': '客户反馈调查',
    'employee-satisfaction': '员工满意度调查',
    'product-evaluation': '产品评估问卷',
    'service-quality': '服务质量调查'
  }

  // 如果有映射，使用映射的标题
  if (surveyTitleMap[surveyResponse.surveyId]) {
    return surveyTitleMap[surveyResponse.surveyId]
  }

  // 尝试从响应中获取标题（如果问卷包含标题字段）
  if (surveyResponse.responses.title) {
    return surveyResponse.responses.title as string
  }

  // 如果surveyId看起来像是动态生成的（包含中文或特定格式），直接使用
  if (/[\u4e00-\u9fa5]/.test(surveyResponse.surveyId) || surveyResponse.surveyId.includes('-')) {
    return surveyResponse.surveyId.replace(/-\d{8}$/, '') // 移除日期后缀
  }

  // 默认标题
  return '问卷调查'
}

export interface SubmissionOptions {
  endpoint?: string
  timeout?: number
  retries?: number
  includePhotos?: boolean
}

export interface SubmissionResult {
  success: boolean
  message: string
  submissionId?: string
  error?: string
}

export const prepareSubmissionData = (
  surveyResponse: SurveyResponse,
  options: SubmissionOptions = {}
): FormData => {
  const formData = new FormData()
  
  // Add survey metadata
  formData.append('surveyId', surveyResponse.surveyId)
  formData.append('timestamp', surveyResponse.timestamp.toString())
  formData.append('completed', surveyResponse.completed.toString())
  
  // Add responses as JSON
  formData.append('responses', JSON.stringify(surveyResponse.responses))
  
  // Add photos if included
  if (options.includePhotos !== false && surveyResponse.photos.length > 0) {
    surveyResponse.photos.forEach((photo, index) => {
      formData.append(`photo_${index}`, photo.blob, `photo_${photo.id}.jpg`)
      formData.append(`photo_${index}_metadata`, JSON.stringify({
        id: photo.id,
        timestamp: photo.timestamp,
        questionId: photo.questionId,
      }))
    })
    formData.append('photoCount', surveyResponse.photos.length.toString())
  }
  
  return formData
}

export const submitSurvey = async (
  surveyResponse: SurveyResponse,
  options: SubmissionOptions = {}
): Promise<SubmissionResult> => {
  const {
    endpoint = '/api/surveys/submit',
    timeout = 30000,
    retries = 3,
    includePhotos = true,
  } = options

  let lastError: Error | null = null

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const formData = prepareSubmissionData(surveyResponse, { includePhotos })
      
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)
      
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
        headers: {
          // Don't set Content-Type header - let browser set it for FormData
        },
      })
      
      clearTimeout(timeoutId)
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      
      const result = await response.json()
      
      return {
        success: true,
        message: 'Survey submitted successfully',
        submissionId: result.submissionId || result.id,
      }
      
    } catch (error) {
      lastError = error as Error
      
      if (error instanceof Error && error.name === 'AbortError') {
        lastError = new Error('Request timeout')
      }
      
      // Don't retry on certain errors
      if (error instanceof Error && (
        error.message.includes('400') || // Bad request
        error.message.includes('401') || // Unauthorized
        error.message.includes('403')    // Forbidden
      )) {
        break
      }
      
      // Wait before retry (exponential backoff)
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000))
      }
    }
  }
  
  return {
    success: false,
    message: 'Failed to submit survey',
    error: lastError?.message || 'Unknown error',
  }
}

export const saveDraftToStorage = (
  surveyId: string,
  responses: Record<string, any>,
  photos: Record<string, PhotoData[]>,
  currentSection: number = 0
): void => {
  try {
    const draftData = {
      responses,
      photos,
      currentSection,
      timestamp: Date.now(),
      version: '1.0',
    }
    
    localStorage.setItem(`survey_draft_${surveyId}`, JSON.stringify(draftData))
  } catch (error) {
    console.warn('Failed to save draft to localStorage:', error)
  }
}

export const loadDraftFromStorage = (surveyId: string): {
  responses?: Record<string, any>
  photos?: Record<string, PhotoData[]>
  currentSection?: number
  timestamp?: number
} | null => {
  try {
    const draftData = localStorage.getItem(`survey_draft_${surveyId}`)
    if (draftData) {
      return JSON.parse(draftData)
    }
  } catch (error) {
    console.warn('Failed to load draft from localStorage:', error)
  }
  return null
}

export const clearDraftFromStorage = (surveyId: string): void => {
  try {
    localStorage.removeItem(`survey_draft_${surveyId}`)
  } catch (error) {
    console.warn('Failed to clear draft from localStorage:', error)
  }
}

export const printSurveyData = (surveyResponse: SurveyResponse): void => {
  try {
    // 生成基于姓名的动态标题和标识符
    const surveyTitle = getSurveyTitleFromResponse(surveyResponse)
    const displayId = generateDisplayIdentifier(
      surveyTitle,
      surveyResponse.surveyId,
      surveyResponse.timestamp,
      surveyResponse.responses
    )

    // 转换为SubmittedSurvey格式
    const submittedSurvey = {
      id: displayId,
      surveyId: surveyResponse.surveyId,
      surveyTitle: surveyTitle,
      responses: surveyResponse.responses,
      photos: surveyResponse.photos,
      submittedAt: new Date(surveyResponse.timestamp).toLocaleString('zh-CN'),
      completed: surveyResponse.completed,
      timestamp: surveyResponse.timestamp
    }

    const { printSurveyReport } = require('./pdfExport')

    printSurveyReport(submittedSurvey, {
      includePhotos: true,
      includeResponses: true,
      includeStatistics: true,
      format: 'A4',
      orientation: 'portrait'
    })
  } catch (error) {
    console.error('Failed to export survey data as PDF:', error)
    throw new Error('PDF导出失败')
  }
}

// Mock submission for demo purposes
export const mockSubmitSurvey = async (
  surveyResponse: SurveyResponse,
  delay: number = 2000
): Promise<SubmissionResult> => {
  await new Promise(resolve => setTimeout(resolve, delay))
  
  // Simulate random success/failure for demo
  const success = Math.random() > 0.1 // 90% success rate
  
  if (success) {
    return {
      success: true,
      message: 'Survey submitted successfully!',
      submissionId: `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    }
  } else {
    return {
      success: false,
      message: 'Failed to submit survey',
      error: 'Network error or server unavailable',
    }
  }
}
