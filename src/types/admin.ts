// 管理后台相关类型定义

export interface AdminUser {
  id: string
  username: string
  email: string
  role: 'admin' | 'manager' | 'viewer'
  lastLogin: string
  permissions: string[]
}

export interface SurveyStats {
  totalSubmissions: number
  totalSurveys: number
  totalPhotos: number
  totalUsers: number
  submissionsToday: number
  submissionsThisWeek: number
  submissionsThisMonth: number
  averageCompletionRate: number
  storageUsed: number
  storageLimit: number
}

export interface SubmissionFilter {
  dateRange?: {
    start: string
    end: string
  }
  surveyType?: string
  status?: 'completed' | 'incomplete' | 'all'
  searchTerm?: string
  sortBy?: 'date' | 'title' | 'completion'
  sortOrder?: 'asc' | 'desc'
}

export interface PhotoStats {
  totalPhotos: number
  totalSize: number
  averageSize: number
  photosByType: Record<string, number>
  photosByDate: Record<string, number>
  storageByQuestion: Record<string, number>
}

export interface ChartData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    backgroundColor?: string
    borderColor?: string
    fill?: boolean
  }[]
}

export interface SystemLog {
  id: string
  timestamp: string
  level: 'info' | 'warning' | 'error'
  action: string
  user?: string
  details: string
  ip?: string
}

export interface BackupInfo {
  id: string
  filename: string
  size: number
  createdAt: string
  type: 'manual' | 'automatic'
  status: 'completed' | 'failed' | 'in_progress'
  description?: string
}

export interface SurveyTemplate {
  id: string
  name: string
  description: string
  sections: any[]
  createdAt: string
  updatedAt: string
  createdBy: string
  isActive: boolean
  usageCount: number
}

export interface UserActivity {
  userId: string
  action: string
  timestamp: string
  details: Record<string, any>
  ip?: string
  userAgent?: string
}

export interface DashboardWidget {
  id: string
  title: string
  type: 'chart' | 'stat' | 'list' | 'table'
  size: 'small' | 'medium' | 'large'
  position: { x: number; y: number }
  data: any
  refreshInterval?: number
}

export interface ExportOptions {
  format: 'excel' | 'csv' | 'json' | 'pdf'
  includePhotos: boolean
  dateRange?: {
    start: string
    end: string
  }
  fields: string[]
  groupBy?: string
}

export interface NotificationSettings {
  emailNotifications: boolean
  pushNotifications: boolean
  dailyReports: boolean
  weeklyReports: boolean
  errorAlerts: boolean
  storageAlerts: boolean
  thresholds: {
    storageWarning: number
    submissionSpike: number
  }
}
