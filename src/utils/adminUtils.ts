import { SubmittedSurvey, getSubmittedSurveys } from './localStorage'
import { SurveyStats, PhotoStats, ExportOptions } from '../types/admin'

// 获取管理后台统计数据
export const getAdminStats = (): SurveyStats => {
  const submissions = getSubmittedSurveys()
  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000

  const today = submissions.filter(s => s.timestamp > now - dayMs).length
  const thisWeek = submissions.filter(s => s.timestamp > now - 7 * dayMs).length
  const thisMonth = submissions.filter(s => s.timestamp > now - 30 * dayMs).length

  const totalPhotos = submissions.reduce((sum, s) => sum + s.photos.length, 0)
  const totalQuestions = submissions.reduce((sum, s) => sum + (s.statistics?.totalQuestions || 0), 0)
  const answeredQuestions = submissions.reduce((sum, s) => sum + (s.statistics?.answeredQuestions || 0), 0)

  const storageUsed = submissions.reduce((sum, s) => {
    return sum + s.photos.reduce((photoSum, photo) => photoSum + photo.blob.size, 0)
  }, 0)

  return {
    totalSubmissions: submissions.length,
    totalSurveys: new Set(submissions.map(s => s.surveyId)).size,
    totalPhotos,
    totalUsers: new Set(submissions.map(s => s.responses.email || s.responses.name || 'anonymous')).size,
    submissionsToday: today,
    submissionsThisWeek: thisWeek,
    submissionsThisMonth: thisMonth,
    averageCompletionRate: totalQuestions > 0 ? (answeredQuestions / totalQuestions) * 100 : 0,
    storageUsed,
    storageLimit: 10 * 1024 * 1024 * 1024 // 10GB
  }
}

// 获取照片统计数据
export const getPhotoStats = (): PhotoStats => {
  const submissions = getSubmittedSurveys()
  const allPhotos = submissions.flatMap(s => s.photos)

  const photosByType: Record<string, number> = {}
  const photosByDate: Record<string, number> = {}
  const storageByQuestion: Record<string, number> = {}

  let totalSize = 0

  allPhotos.forEach(photo => {
    // 按类型统计
    const type = photo.blob.type
    photosByType[type] = (photosByType[type] || 0) + 1

    // 按日期统计
    const date = new Date(photo.timestamp).toISOString().split('T')[0]
    photosByDate[date] = (photosByDate[date] || 0) + 1

    // 按问题统计存储
    const questionId = photo.questionId
    storageByQuestion[questionId] = (storageByQuestion[questionId] || 0) + photo.blob.size

    totalSize += photo.blob.size
  })

  return {
    totalPhotos: allPhotos.length,
    totalSize,
    averageSize: allPhotos.length > 0 ? totalSize / allPhotos.length : 0,
    photosByType,
    photosByDate,
    storageByQuestion
  }
}

// 导出数据为不同格式
export const exportData = async (options: ExportOptions): Promise<void> => {
  const submissions = getSubmittedSurveys()
  let filteredSubmissions = submissions

  // 应用日期筛选
  if (options.dateRange) {
    const startTime = new Date(options.dateRange.start).getTime()
    const endTime = new Date(options.dateRange.end).getTime()
    filteredSubmissions = submissions.filter(s => 
      s.timestamp >= startTime && s.timestamp <= endTime
    )
  }

  switch (options.format) {
    case 'excel':
      await exportToExcel(filteredSubmissions, options)
      break
    case 'csv':
      await exportToCSV(filteredSubmissions, options)
      break
    case 'json':
      await exportToJSON(filteredSubmissions, options)
      break
    case 'pdf':
      printToPDF(filteredSubmissions, options)
      break
  }
}

// 导出为CSV格式
const exportToCSV = async (submissions: SubmittedSurvey[], options: ExportOptions): Promise<void> => {
  const headers = ['提交ID', '问卷标题', '提交时间', '完成状态', '照片数量']
  
  // 添加自定义字段
  if (options.fields.includes('responses')) {
    headers.push('回答内容')
  }
  if (options.fields.includes('statistics')) {
    headers.push('完成率', '总问题数', '已回答数')
  }

  const rows = submissions.map(submission => {
    const row = [
      submission.submissionId || submission.id,
      submission.surveyTitle,
      submission.submittedAt,
      submission.completed ? '已完成' : '未完成',
      submission.photos.length.toString()
    ]

    if (options.fields.includes('responses')) {
      row.push(JSON.stringify(submission.responses))
    }
    if (options.fields.includes('statistics') && submission.statistics) {
      row.push(
        Math.round((submission.statistics.answeredQuestions / submission.statistics.totalQuestions) * 100) + '%',
        submission.statistics.totalQuestions.toString(),
        submission.statistics.answeredQuestions.toString()
      )
    }

    return row
  })

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${cell}"`).join(','))
    .join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `问卷数据_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(link.href)
}

// 导出为JSON格式
const exportToJSON = async (submissions: SubmittedSurvey[], options: ExportOptions): Promise<void> => {
  const exportData = {
    exportInfo: {
      timestamp: Date.now(),
      format: 'json',
      totalRecords: submissions.length,
      exportedAt: new Date().toLocaleString('zh-CN'),
      options
    },
    data: submissions.map(submission => ({
      ...submission,
      photos: options.includePhotos ? submission.photos : submission.photos.map(photo => ({
        id: photo.id,
        questionId: photo.questionId,
        timestamp: photo.timestamp,
        size: photo.blob.size,
        type: photo.blob.type
      }))
    }))
  }

  const jsonContent = JSON.stringify(exportData, null, 2)
  const blob = new Blob([jsonContent], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `问卷数据_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(link.href)
}

// 导出为Excel格式（简化版，实际应用中可使用专门的库）
const exportToExcel = async (submissions: SubmittedSurvey[], options: ExportOptions): Promise<void> => {
  // 这里简化为CSV格式，实际应用中可以使用 xlsx 库
  await exportToCSV(submissions, options)
}

// 打印为PDF格式
const printToPDF = (submissions: SubmittedSurvey[], options: ExportOptions): void => {
  const { printMultipleSurveyReports } = require('./pdfExport')

  printMultipleSurveyReports(submissions, {
    includePhotos: options.includePhotos,
    includeResponses: options.fields.includes('responses'),
    includeStatistics: options.fields.includes('statistics'),
    format: 'A4',
    orientation: 'portrait'
  })
}

// 生成趋势数据
export const generateTrendData = (days: number = 30) => {
  const submissions = getSubmittedSurveys()
  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000

  const trendData = []
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now - i * dayMs)
    const dateStr = date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
    const dayStart = date.setHours(0, 0, 0, 0)
    const dayEnd = date.setHours(23, 59, 59, 999)

    const daySubmissions = submissions.filter(s => 
      s.timestamp >= dayStart && s.timestamp <= dayEnd
    )

    trendData.push({
      date: dateStr,
      submissions: daySubmissions.length,
      photos: daySubmissions.reduce((sum, s) => sum + s.photos.length, 0),
      completionRate: daySubmissions.length > 0 
        ? daySubmissions.filter(s => s.completed).length / daySubmissions.length * 100
        : 0
    })
  }

  return trendData
}

// 生成问卷类型分布数据
export const getSurveyTypeDistribution = () => {
  const submissions = getSubmittedSurveys()
  const distribution: Record<string, number> = {}

  submissions.forEach(submission => {
    const title = submission.surveyTitle
    distribution[title] = (distribution[title] || 0) + 1
  })

  return Object.entries(distribution).map(([name, count]) => ({
    name,
    count,
    percentage: Math.round((count / submissions.length) * 100)
  }))
}

// 格式化文件大小
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 生成系统日志（模拟）
export const generateSystemLogs = () => {
  const logs = [
    { timestamp: Date.now() - 300000, level: 'info', action: '用户登录', user: 'admin', details: '管理员登录成功' },
    { timestamp: Date.now() - 600000, level: 'warning', action: '存储警告', user: 'system', details: '存储使用率达到80%' },
    { timestamp: Date.now() - 900000, level: 'info', action: '问卷提交', user: 'user123', details: '客户满意度调查提交成功' },
    { timestamp: Date.now() - 1200000, level: 'error', action: '上传失败', user: 'user456', details: '照片上传失败，文件过大' },
    { timestamp: Date.now() - 1500000, level: 'info', action: '自动备份', user: 'system', details: '数据备份完成' }
  ]

  return logs.map(log => ({
    ...log,
    id: Math.random().toString(36).substr(2, 9),
    timestamp: new Date(log.timestamp).toLocaleString('zh-CN'),
    ip: '192.168.1.' + Math.floor(Math.random() * 255)
  }))
}
