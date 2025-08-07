import { SurveyResponse, PhotoData } from '../types/survey'

// 本地存储的键名
const STORAGE_KEYS = {
  SUBMITTED_SURVEYS: 'submitted_surveys',
  SURVEY_HISTORY: 'survey_history',
  USER_PREFERENCES: 'user_preferences'
}

// 从问卷回答中提取姓名的辅助函数
export const extractNameFromResponses = (responses: Record<string, any>): string | null => {
  // 可能的姓名字段名称（按优先级排序）
  const nameFields = [
    'name',           // 英文姓名字段
    '姓名',           // 中文姓名字段
    'patient-name',   // 患者姓名
    'user-name',      // 用户姓名
    'userName',       // 驼峰命名的用户姓名
    'fullName',       // 全名
    '用户姓名',       // 中文用户姓名
    '填写人',         // 填写人
    '联系人',         // 联系人
    'contact-name',   // 联系人姓名
    'applicant-name', // 申请人姓名
    '申请人姓名'      // 中文申请人姓名
  ]

  // 遍历可能的字段名，查找姓名
  for (const field of nameFields) {
    const value = responses[field]
    if (value && typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }

  return null
}

// 清理姓名，确保文件名安全
export const sanitizeName = (name: string): string => {
  return name
    .replace(/[<>:"/\\|?*]/g, '') // 移除文件名不安全的字符
    .replace(/[^\u4e00-\u9fa5\w\s]/g, '') // 保留中文、英文、数字、空格
    .replace(/\s+/g, '-') // 空格替换为连字符
    .trim()
    .substring(0, 20) // 限制姓名长度
}

// 生成基于姓名的动态标识符
export const generateSurveyIdentifier = (
  surveyTitle: string,
  surveyId?: string,
  timestamp?: number,
  responses?: Record<string, any>
): string => {
  // 优先尝试从问卷回答中提取姓名
  let baseName = ''

  if (responses) {
    const extractedName = extractNameFromResponses(responses)
    if (extractedName) {
      baseName = sanitizeName(extractedName)
    }
  }

  // 如果没有找到姓名，回退到问卷标题
  if (!baseName) {
    // 清理标题，移除特殊字符，保留中文、英文、数字
    const cleanTitle = surveyTitle
      .replace(/[^\u4e00-\u9fa5\w\s]/g, '') // 保留中文、英文、数字、空格
      .replace(/\s+/g, '-') // 空格替换为连字符
      .trim()

    baseName = cleanTitle || '问卷调查'
  }

  // 生成时间戳后缀
  const date = new Date(timestamp || Date.now())
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '') // YYYYMMDD格式

  // 如果有原始surveyId且不是默认值，可以作为后缀
  if (surveyId && surveyId !== 'sample-survey' && surveyId !== 'medical-survey-001') {
    return `${baseName}-${dateStr}`
  }

  // 使用基础名称（姓名或标题）
  return `${baseName}-${dateStr}`
}

// 生成文件安全的标识符（用于文件名等）
export const generateFileSafeIdentifier = (
  surveyTitle: string,
  surveyId?: string,
  timestamp?: number,
  responses?: Record<string, any>
): string => {
  const identifier = generateSurveyIdentifier(surveyTitle, surveyId, timestamp, responses)

  // 进一步清理，确保文件名安全
  return identifier
    .replace(/[<>:"/\\|?*]/g, '') // 移除文件名不允许的字符
    .replace(/\s+/g, '-') // 空格替换为连字符
    .substring(0, 100) // 限制长度
}

// 生成显示用的标识符（保留更多中文字符）
export const generateDisplayIdentifier = (
  surveyTitle: string,
  surveyId?: string,
  timestamp?: number,
  responses?: Record<string, any>
): string => {
  // 优先尝试从问卷回答中提取姓名
  let baseName = ''

  if (responses) {
    const extractedName = extractNameFromResponses(responses)
    if (extractedName) {
      // 对于显示用标识符，保留更多字符
      baseName = extractedName
        .replace(/[<>:"/\\|?*]/g, '') // 只移除文件名不安全的字符
        .trim()
        .substring(0, 30) // 显示用可以稍长一些
    }
  }

  // 如果没有找到姓名，回退到问卷标题
  if (!baseName) {
    // 保留原始标题的更多字符，只移除明显的特殊符号
    const cleanTitle = surveyTitle
      .replace(/[<>:"/\\|?*]/g, '') // 只移除文件名不安全的字符
      .trim()

    baseName = cleanTitle || '问卷调查'
  }

  // 生成时间戳后缀
  const date = new Date(timestamp || Date.now())
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '')

  // 如果有原始surveyId且不是默认值，可以作为后缀
  if (surveyId && surveyId !== 'sample-survey' && surveyId !== 'medical-survey-001') {
    return `${baseName}-${dateStr}`
  }

  return `${baseName}-${dateStr}`
}

// 已提交问卷的接口
export interface SubmittedSurvey {
  id: string
  surveyId: string
  surveyTitle: string
  submissionId?: string
  surveyNumber?: string // 添加问卷编号字段
  responses: Record<string, any>
  photos: PhotoData[]
  submittedAt: string
  timestamp: number
  completed: boolean
  statistics?: {
    totalQuestions: number
    answeredQuestions: number
    totalPhotos: number
    completionTime?: number
  }
}

// 问卷历史记录
export interface SurveyHistory {
  surveyId: string
  surveyTitle: string
  submissions: SubmittedSurvey[]
  lastSubmitted: string
  totalSubmissions: number
}

// 保存已提交的问卷到本地存储
export const saveSubmittedSurvey = (surveyResponse: SurveyResponse, surveyTitle: string, submissionId?: string, surveyNumber?: string): SubmittedSurvey => {
  try {
    console.log('🔄 开始保存问卷数据:', {
      surveyTitle,
      submissionId,
      responsesCount: Object.keys(surveyResponse.responses).length,
      photosCount: surveyResponse.photos.length,
      responsesKeys: Object.keys(surveyResponse.responses),
      tonguePhotosInResponses: surveyResponse.responses['tongue-photos'],
      facePhotosInResponses: surveyResponse.responses['face-photos']
    })

    // 处理照片数据，确保dataUrl可以持久化
    const processedPhotos = surveyResponse.photos.map((photo, index) => {
      console.log(`📸 处理照片 ${index + 1}:`, {
        id: photo.id,
        questionId: photo.questionId,
        hasDataUrl: !!photo.dataUrl,
        dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
        dataUrlPrefix: photo.dataUrl ? photo.dataUrl.substring(0, 100) + '...' : 'N/A',
        hasBlob: !!photo.blob,
        blobSize: photo.blob ? photo.blob.size : 0
      })

      // 检查dataUrl是否是有效的base64图片数据
      if (photo.dataUrl && photo.dataUrl.length < 100) {
        console.error(`❌ 照片 ${photo.id} 的dataUrl异常短:`, {
          length: photo.dataUrl.length,
          content: photo.dataUrl,
          type: typeof photo.dataUrl,
          isString: typeof photo.dataUrl === 'string',
          startsWithData: photo.dataUrl.startsWith('data:'),
          photoObject: photo
        })
      } else if (photo.dataUrl && !photo.dataUrl.startsWith('data:image')) {
        console.error(`❌ 照片 ${photo.id} 的dataUrl格式无效:`, {
          length: photo.dataUrl.length,
          prefix: photo.dataUrl.substring(0, 50),
          type: typeof photo.dataUrl
        })
      }

      return {
        ...photo,
        // 确保dataUrl字段存在并且可以持久化
        dataUrl: photo.dataUrl || '',
        // 将blob转换为可序列化的格式
        blob: undefined // 移除blob，因为它不能被JSON序列化
      }
    })

    console.log('📸 处理后的照片数据:', processedPhotos.length, '张照片')
    if (processedPhotos.length > 0) {
      console.log('📸 第一张照片详情:', {
        id: processedPhotos[0].id,
        questionId: processedPhotos[0].questionId,
        dataUrlPreview: processedPhotos[0].dataUrl.substring(0, 50) + '...'
      })
    }

    const submittedSurvey: SubmittedSurvey = {
      id: `submission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      surveyId: surveyResponse.surveyId,
      surveyTitle,
      submissionId,
      surveyNumber,
      responses: surveyResponse.responses,
      photos: processedPhotos,
      submittedAt: new Date().toLocaleString('zh-CN'),
      timestamp: surveyResponse.timestamp,
      completed: surveyResponse.completed,
      statistics: {
        totalQuestions: Object.keys(surveyResponse.responses).length,
        answeredQuestions: Object.values(surveyResponse.responses).filter(v => v !== null && v !== undefined && v !== '').length,
        totalPhotos: processedPhotos.length
      }
    }

    // 获取现有的已提交问卷列表
    const existingSubmissions = getSubmittedSurveys()
    console.log('📋 现有问卷数量:', existingSubmissions.length)

    existingSubmissions.push(submittedSurvey)
    console.log('📋 添加新问卷后数量:', existingSubmissions.length)

    // 保存到本地存储
    const dataToSave = JSON.stringify(existingSubmissions)

    // 检查localStorage容量
    const dataSize = dataToSave.length
    const maxSize = 5 * 1024 * 1024 // 5MB (大多数浏览器的localStorage限制)

    console.log('💾 准备写入localStorage:', {
      dataSize: dataSize,
      dataSizeMB: (dataSize / 1024 / 1024).toFixed(2) + 'MB',
      maxSizeMB: (maxSize / 1024 / 1024).toFixed(2) + 'MB',
      usage: ((dataSize / maxSize) * 100).toFixed(2) + '%'
    })

    if (dataSize > maxSize) {
      console.error('❌ localStorage容量超限:', {
        dataSize,
        maxSize,
        overage: dataSize - maxSize
      })
      throw new Error('数据过大，无法保存到localStorage')
    }

    try {
      localStorage.setItem(STORAGE_KEYS.SUBMITTED_SURVEYS, dataToSave)
      console.log('✅ 数据已写入localStorage，大小:', dataSize, '字符')
    } catch (error) {
      console.error('❌ localStorage写入失败:', error)
      throw new Error('localStorage写入失败，可能是容量不足')
    }

    // 验证保存是否成功
    const savedData = localStorage.getItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    const parsedData = savedData ? JSON.parse(savedData) : []
    console.log('✅ 验证保存结果，问卷数量:', parsedData.length)

    // 更新问卷历史记录
    updateSurveyHistory(submittedSurvey)

    console.log('✅ 问卷数据已保存到本地存储:', submittedSurvey.id)
    return submittedSurvey
  } catch (error) {
    console.error('保存已提交问卷失败:', error)
    throw new Error('保存失败')
  }
}

// 获取所有已提交的问卷
export const getSubmittedSurveys = (): SubmittedSurvey[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    console.log('🔍 从localStorage读取的原始数据:', stored)

    const surveys = stored ? JSON.parse(stored) : []
    console.log('📊 解析后的问卷数量:', surveys.length)

    // 检查照片数据的完整性
    surveys.forEach((survey: any, index: number) => {
      if (survey.photos && survey.photos.length > 0) {
        console.log(`📸 问卷 ${index + 1} 的照片数据:`, {
          surveyId: survey.id,
          photosCount: survey.photos.length,
          photoDetails: survey.photos.map((p: any) => ({
            id: p.id,
            questionId: p.questionId,
            hasDataUrl: !!p.dataUrl,
            dataUrlLength: p.dataUrl?.length,
            dataUrlPrefix: p.dataUrl?.substring(0, 50) + '...'
          }))
        })
      }
    })

    // 确保数据结构完整性
    const processedSurveys = surveys.map((survey: any) => ({
      ...survey,
      statistics: survey.statistics || {
        totalQuestions: Object.keys(survey.responses || {}).length,
        answeredQuestions: Object.values(survey.responses || {}).filter(v => v !== null && v !== undefined && v !== '').length,
        totalPhotos: (survey.photos || []).length
      }
    }))

    console.log('✅ 处理后的问卷数据:', processedSurveys)
    return processedSurveys
  } catch (error) {
    console.error('❌ 获取已提交问卷失败:', error)
    return []
  }
}

// 将File对象转换为base64字符串以便持久化存储
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

// 清除所有已提交的问卷数据（用于测试或重置）
export const clearSubmittedSurveys = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    localStorage.removeItem(STORAGE_KEYS.SURVEY_HISTORY)
    console.log('✅ 已清除所有问卷数据')
  } catch (error) {
    console.error('清除问卷数据失败:', error)
  }
}

// 根据ID获取特定的已提交问卷
export const getSubmittedSurveyById = (id: string): SubmittedSurvey | null => {
  const submissions = getSubmittedSurveys()
  return submissions.find(s => s.id === id) || null
}

// 根据问卷ID获取所有提交记录
export const getSubmissionsBySurveyId = (surveyId: string): SubmittedSurvey[] => {
  const submissions = getSubmittedSurveys()
  return submissions.filter(s => s.surveyId === surveyId)
}

// 删除已提交的问卷
export const deleteSubmittedSurvey = (id: string): boolean => {
  try {
    const submissions = getSubmittedSurveys()
    const filteredSubmissions = submissions.filter(s => s.id !== id)
    localStorage.setItem(STORAGE_KEYS.SUBMITTED_SURVEYS, JSON.stringify(filteredSubmissions))
    return true
  } catch (error) {
    console.error('删除已提交问卷失败:', error)
    return false
  }
}

// 更新问卷历史记录
const updateSurveyHistory = (submission: SubmittedSurvey): void => {
  try {
    const history = getSurveyHistory()
    const existingHistory = history.find(h => h.surveyId === submission.surveyId)

    if (existingHistory) {
      existingHistory.submissions.push(submission)
      existingHistory.lastSubmitted = submission.submittedAt
      existingHistory.totalSubmissions = existingHistory.submissions.length
    } else {
      history.push({
        surveyId: submission.surveyId,
        surveyTitle: submission.surveyTitle,
        submissions: [submission],
        lastSubmitted: submission.submittedAt,
        totalSubmissions: 1
      })
    }

    localStorage.setItem(STORAGE_KEYS.SURVEY_HISTORY, JSON.stringify(history))
  } catch (error) {
    console.error('更新问卷历史失败:', error)
  }
}

// 获取问卷历史记录
export const getSurveyHistory = (): SurveyHistory[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.SURVEY_HISTORY)
    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('获取问卷历史失败:', error)
    return []
  }
}

// 打印单个已提交问卷
export const printSubmittedSurvey = (submission: SubmittedSurvey): void => {
  try {
    const { printSurveyReport } = require('./pdfExport')

    printSurveyReport(submission, {
      includePhotos: true,
      includeResponses: true,
      includeStatistics: true,
      format: 'A4',
      orientation: 'portrait'
    })
  } catch (error) {
    console.error('打印已提交问卷失败:', error)
    throw new Error('打印失败')
  }
}

// 打印所有已提交问卷
export const printAllSubmittedSurveys = (): void => {
  try {
    const submissions = getSubmittedSurveys()

    if (submissions.length === 0) {
      throw new Error('没有数据可打印')
    }

    const { printMultipleSurveyReports } = require('./pdfExport')

    printMultipleSurveyReports(submissions, {
      includePhotos: true,
      includeResponses: true,
      includeStatistics: true,
      format: 'A4',
      orientation: 'portrait'
    })
  } catch (error) {
    console.error('打印所有问卷失败:', error)
    throw new Error('打印失败')
  }
}

// 清空所有已提交问卷（谨慎使用）
export const clearAllSubmittedSurveys = (): boolean => {
  try {
    localStorage.removeItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    localStorage.removeItem(STORAGE_KEYS.SURVEY_HISTORY)
    return true
  } catch (error) {
    console.error('清空问卷记录失败:', error)
    return false
  }
}

// 获取存储统计信息
export const getStorageStats = () => {
  const submissions = getSubmittedSurveys()
  const history = getSurveyHistory()
  
  const totalPhotos = submissions.reduce((sum, s) => sum + s.photos.length, 0)
  const totalQuestions = submissions.reduce((sum, s) => sum + (s.statistics?.totalQuestions || 0), 0)
  
  return {
    totalSubmissions: submissions.length,
    totalSurveys: history.length,
    totalPhotos,
    totalQuestions,
    storageUsed: new Blob([JSON.stringify(submissions)]).size,
    lastSubmission: submissions.length > 0 ? submissions[submissions.length - 1].submittedAt : null
  }
}
