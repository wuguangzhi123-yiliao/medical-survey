import { SurveyResponse, PhotoData } from '../types/survey'
import { FileStorage } from './fileStorage'
import { UnifiedStorage } from './storage'
import { PlatformUtil } from './platform'

// 本地存储的键名
const STORAGE_KEYS = {
  SUBMITTED_SURVEYS: 'submitted_surveys',
  SURVEY_HISTORY: 'survey_history',
  USER_PREFERENCES: 'user_preferences'
}

// 存储的照片数据（只包含元数据，不包含 base64）
export interface StoredPhotoData {
  id: string
  questionId: string
  filePath: string // 文件路径（移动端）或 dataUrl（Web端）
  timestamp: number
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
  photos: StoredPhotoData[] // 只存储元数据，不存储 base64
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
export const saveSubmittedSurvey = async (
  surveyResponse: SurveyResponse, 
  surveyTitle: string, 
  submissionId?: string, 
  surveyNumber?: string
): Promise<SubmittedSurvey> => {
  try {
    console.log('🔄 开始保存问卷数据:', {
      surveyTitle,
      submissionId,
      responsesCount: Object.keys(surveyResponse.responses).length,
      photosCount: surveyResponse.photos.length,
      platform: PlatformUtil.getPlatform()
    })

    // 处理照片数据：保存到文件系统，只存储元数据
    const storedPhotos: StoredPhotoData[] = []
    
    for (let i = 0; i < surveyResponse.photos.length; i++) {
      const photo = surveyResponse.photos[i]
      console.log(`📸 处理照片 ${i + 1}/${surveyResponse.photos.length}:`, {
        id: photo.id,
        questionId: photo.questionId,
        hasBlob: !!photo.blob,
        blobSize: photo.blob ? photo.blob.size : 0
      })

      try {
        // 保存照片到文件系统（移动端）或使用 dataUrl（Web端）
        const filePath = await FileStorage.savePhoto(
          photo, 
          surveyResponse.surveyId, 
          photo.questionId || 'unknown'
        )
        
        storedPhotos.push({
          id: photo.id,
          questionId: photo.questionId || 'unknown',
          filePath,
          timestamp: photo.timestamp
        })
        
        console.log(`✅ 照片 ${i + 1} 已保存:`, filePath.substring(0, 50))
      } catch (error) {
        console.error(`❌ 保存照片 ${i + 1} 失败:`, error)
        // 继续处理其他照片
      }
    }

    console.log('📸 处理后的照片数据:', storedPhotos.length, '张照片')

    const submittedSurvey: SubmittedSurvey = {
      id: `submission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      surveyId: surveyResponse.surveyId,
      surveyTitle,
      submissionId,
      surveyNumber,
      responses: surveyResponse.responses,
      photos: storedPhotos, // 只存储元数据，不存储 base64
      submittedAt: new Date().toLocaleString('zh-CN'),
      timestamp: surveyResponse.timestamp,
      completed: surveyResponse.completed,
      statistics: {
        totalQuestions: Object.keys(surveyResponse.responses).length,
        answeredQuestions: Object.values(surveyResponse.responses).filter(v => v !== null && v !== undefined && v !== '').length,
        totalPhotos: storedPhotos.length
      }
    }

    // 获取现有的已提交问卷列表
    const existingSubmissions = await getSubmittedSurveys()
    console.log('📋 现有问卷数量:', existingSubmissions.length)

    existingSubmissions.push(submittedSurvey)
    console.log('📋 添加新问卷后数量:', existingSubmissions.length)

    // 保存到本地存储（使用 UnifiedStorage）
    const dataToSave = JSON.stringify(existingSubmissions)

    // 检查数据大小
    const dataSize = dataToSave.length
    console.log('💾 准备写入存储:', {
      dataSize: dataSize,
      dataSizeMB: (dataSize / 1024 / 1024).toFixed(2) + 'MB',
      platform: PlatformUtil.getPlatform(),
      photosCount: storedPhotos.length
    })

    try {
      // 使用 UnifiedStorage 代替 localStorage
      await UnifiedStorage.setItem(STORAGE_KEYS.SUBMITTED_SURVEYS, dataToSave)
      console.log('✅ 数据已写入存储，大小:', (dataSize / 1024).toFixed(2), 'KB')
    } catch (error) {
      console.error('❌ 存储写入失败:', error)
      throw new Error('存储写入失败，可能是容量不足')
    }

    // 验证保存是否成功
    const savedData = await UnifiedStorage.getItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    const parsedData = savedData ? JSON.parse(savedData) : []
    console.log('✅ 验证保存结果，问卷数量:', parsedData.length)

    // 更新问卷历史记录
    await updateSurveyHistory(submittedSurvey)

    console.log('✅ 问卷数据已保存到本地存储:', submittedSurvey.id)
    return submittedSurvey
  } catch (error) {
    console.error('保存已提交问卷失败:', error)
    throw new Error('保存失败')
  }
}

// 获取所有已提交的问卷
export const getSubmittedSurveys = async (): Promise<SubmittedSurvey[]> => {
  try {
    const stored = await UnifiedStorage.getItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    console.log('🔍 从存储读取的数据长度:', stored?.length || 0)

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
            hasFilePath: !!p.filePath,
            filePath: p.filePath?.substring(0, 50) + '...'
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

    console.log('✅ 处理后的问卷数据:', processedSurveys.length, '份')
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
export const clearSubmittedSurveys = async (): Promise<void> => {
  try {
    await UnifiedStorage.removeItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    await UnifiedStorage.removeItem(STORAGE_KEYS.SURVEY_HISTORY)
    // 清理文件系统中的照片
    await FileStorage.clearAll()
    console.log('✅ 已清除所有问卷数据和照片')
  } catch (error) {
    console.error('清除问卷数据失败:', error)
  }
}

// 根据ID获取特定的已提交问卷
export const getSubmittedSurveyById = async (id: string): Promise<SubmittedSurvey | null> => {
  const submissions = await getSubmittedSurveys()
  return submissions.find(s => s.id === id) || null
}

// 根据问卷ID获取所有提交记录
export const getSubmissionsBySurveyId = async (surveyId: string): Promise<SubmittedSurvey[]> => {
  const submissions = await getSubmittedSurveys()
  return submissions.filter(s => s.surveyId === surveyId)
}

// 删除已提交的问卷
export const deleteSubmittedSurvey = async (id: string): Promise<boolean> => {
  try {
    const submissions = await getSubmittedSurveys()
    const survey = submissions.find(s => s.id === id)
    
    // 删除照片文件
    if (survey && survey.photos) {
      const filePaths = survey.photos.map(p => p.filePath)
      await FileStorage.deletePhotos(filePaths)
    }
    
    const filteredSubmissions = submissions.filter(s => s.id !== id)
    await UnifiedStorage.setItem(STORAGE_KEYS.SUBMITTED_SURVEYS, JSON.stringify(filteredSubmissions))
    return true
  } catch (error) {
    console.error('删除已提交问卷失败:', error)
    return false
  }
}

// 更新问卷历史记录
const updateSurveyHistory = async (submission: SubmittedSurvey): Promise<void> => {
  try {
    const history = await getSurveyHistory()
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

    await UnifiedStorage.setItem(STORAGE_KEYS.SURVEY_HISTORY, JSON.stringify(history))
  } catch (error) {
    console.error('更新问卷历史失败:', error)
  }
}

// 获取问卷历史记录
export const getSurveyHistory = async (): Promise<SurveyHistory[]> => {
  try {
    const stored = await UnifiedStorage.getItem(STORAGE_KEYS.SURVEY_HISTORY)
    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('获取问卷历史失败:', error)
    return []
  }
}

// 打印单个已提交问卷
export const printSubmittedSurvey = async (submission: SubmittedSurvey): Promise<void> => {
  try {
    // 加载照片数据
    const loadedPhotos = await loadSurveyPhotos(submission)
    
    // 创建临时提交对象，包含加载的照片
    const submissionWithPhotos = {
      ...submission,
      photos: loadedPhotos as any // 转换为兼容格式
    }

    const { printSurveyReport } = require('./pdfExport')

    printSurveyReport(submissionWithPhotos, {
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
export const printAllSubmittedSurveys = async (): Promise<void> => {
  try {
    const submissions = await getSubmittedSurveys()

    if (submissions.length === 0) {
      throw new Error('没有数据可打印')
    }

    // 加载所有问卷的照片数据
    const submissionsWithPhotos = []
    for (const submission of submissions) {
      const loadedPhotos = await loadSurveyPhotos(submission)
      submissionsWithPhotos.push({
        ...submission,
        photos: loadedPhotos as any // 转换为兼容格式
      })
    }

    const { printMultipleSurveyReports } = require('./pdfExport')

    printMultipleSurveyReports(submissionsWithPhotos, {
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
export const clearAllSubmittedSurveys = async (): Promise<boolean> => {
  try {
    await UnifiedStorage.removeItem(STORAGE_KEYS.SUBMITTED_SURVEYS)
    await UnifiedStorage.removeItem(STORAGE_KEYS.SURVEY_HISTORY)
    await FileStorage.clearAll()
    return true
  } catch (error) {
    console.error('清空问卷记录失败:', error)
    return false
  }
}

// 获取存储统计信息
export const getStorageStats = async () => {
  const submissions = await getSubmittedSurveys()
  const history = await getSurveyHistory()
  
  const totalPhotos = submissions.reduce((sum, s) => sum + s.photos.length, 0)
  const totalQuestions = submissions.reduce((sum, s) => sum + (s.statistics?.totalQuestions || 0), 0)
  
  // 获取文件存储信息
  const fileStorageInfo = await FileStorage.getStorageInfo()
  
  return {
    totalSubmissions: submissions.length,
    totalSurveys: history.length,
    totalPhotos,
    totalQuestions,
    metadataSize: new Blob([JSON.stringify(submissions)]).size,
    photoFilesSize: fileStorageInfo.totalSize,
    lastSubmission: submissions.length > 0 ? submissions[submissions.length - 1].submittedAt : null
  }
}

// 加载问卷的照片数据（将文件路径转换为 dataUrl）
export const loadSurveyPhotos = async (survey: SubmittedSurvey): Promise<PhotoData[]> => {
  const photos: PhotoData[] = []
  
  for (const storedPhoto of survey.photos) {
    try {
      const dataUrl = await FileStorage.readPhoto(storedPhoto.filePath)
      photos.push({
        id: storedPhoto.id,
        questionId: storedPhoto.questionId,
        dataUrl,
        timestamp: storedPhoto.timestamp,
        blob: new Blob(), // 空 Blob，仅用于满足接口要求
      })
    } catch (error) {
      console.error('加载照片失败:', storedPhoto.filePath, error)
      // 添加占位符
      photos.push({
        id: storedPhoto.id,
        questionId: storedPhoto.questionId,
        dataUrl: '',
        timestamp: storedPhoto.timestamp,
        blob: new Blob(),
      })
    }
  }
  
  return photos
}

// 加载问卷详情（包含照片数据）
export const getSubmittedSurveyByIdWithPhotos = async (id: string): Promise<(SubmittedSurvey & { loadedPhotos: PhotoData[] }) | null> => {
  const survey = await getSubmittedSurveyById(id)
  if (!survey) {
    return null
  }
  
  const loadedPhotos = await loadSurveyPhotos(survey)
  
  return {
    ...survey,
    loadedPhotos
  }
}
