import React, { useState, useEffect } from 'react'
import {
  FileText,
  Camera,
  Users,
  TrendingUp,
  Download,
  Calendar,
  BarChart3,
  PieChart,
  Activity
} from 'lucide-react'
import { SurveyStats } from '../../types/admin'
import { getSubmittedSurveys } from '../../utils/localStorage'
import { printStatisticsReport } from '../../utils/pdfExport'

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<SurveyStats>({
    totalSubmissions: 0,
    totalSurveys: 0,
    totalPhotos: 0,
    totalUsers: 0,
    submissionsToday: 0,
    submissionsThisWeek: 0,
    submissionsThisMonth: 0,
    averageCompletionRate: 0,
    storageUsed: 0,
    storageLimit: 0
  })

  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d')

  const handlePrintReport = () => {
    try {
      const submissions = getSubmittedSurveys()
      if (submissions.length === 0) {
        alert('没有数据可打印报告')
        return
      }

      printStatisticsReport(submissions)
      console.log('仪表板报告打印窗口已打开')
    } catch (error) {
      console.error('仪表板报告打印失败:', error)
      alert('报告打印失败，请重试')
    }
  }

  // 模拟数据加载
  useEffect(() => {
    const mockStats: SurveyStats = {
      totalSubmissions: 1247,
      totalSurveys: 15,
      totalPhotos: 3891,
      totalUsers: 892,
      submissionsToday: 23,
      submissionsThisWeek: 156,
      submissionsThisMonth: 687,
      averageCompletionRate: 87.5,
      storageUsed: 2.3 * 1024 * 1024 * 1024, // 2.3GB
      storageLimit: 10 * 1024 * 1024 * 1024  // 10GB
    }
    setStats(mockStats)
  }, [])

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const storagePercentage = (stats.storageUsed / stats.storageLimit) * 100

  // 模拟图表数据
  const submissionTrend = [
    { date: '01-15', count: 45 },
    { date: '01-16', count: 52 },
    { date: '01-17', count: 38 },
    { date: '01-18', count: 67 },
    { date: '01-19', count: 71 },
    { date: '01-20', count: 58 },
    { date: '01-21', count: 63 }
  ]

  const surveyTypes = [
    { name: '客户满意度', count: 456, color: 'bg-blue-500' },
    { name: '产品反馈', count: 321, color: 'bg-green-500' },
    { name: '服务评价', count: 287, color: 'bg-yellow-500' },
    { name: '其他', count: 183, color: 'bg-purple-500' }
  ]

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">仪表板</h1>
          <p className="text-gray-600 mt-1">问卷系统数据概览</p>
        </div>
        
        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as '7d' | '30d' | '90d')}
            className="input text-sm"
          >
            <option value="7d">最近7天</option>
            <option value="30d">最近30天</option>
            <option value="90d">最近90天</option>
          </select>
          
          <button
            onClick={handlePrintReport}
            className="btn-outline flex items-center space-x-2 text-sm"
          >
            <Download className="w-4 h-4" />
            <span>打印报告</span>
          </button>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">总提交数</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalSubmissions.toLocaleString()}</p>
              <p className="text-sm text-green-600 mt-1">
                +{stats.submissionsToday} 今日
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">活跃问卷</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalSurveys}</p>
              <p className="text-sm text-gray-500 mt-1">
                完成率 {stats.averageCompletionRate}%
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">上传照片</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalPhotos.toLocaleString()}</p>
              <p className="text-sm text-gray-500 mt-1">
                {formatBytes(stats.storageUsed)} 已使用
              </p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Camera className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">参与用户</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalUsers.toLocaleString()}</p>
              <p className="text-sm text-green-600 mt-1">
                +{Math.round(stats.totalUsers * 0.05)} 本月
              </p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 提交趋势图 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">提交趋势</h3>
            <TrendingUp className="w-5 h-5 text-gray-400" />
          </div>
          
          <div className="space-y-4">
            {submissionTrend.map((item, index) => (
              <div key={index} className="flex items-center space-x-3">
                <span className="text-sm text-gray-600 w-12">{item.date}</span>
                <div className="flex-1 bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(item.count / 80) * 100}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-900 w-8">{item.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 问卷类型分布 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">问卷类型分布</h3>
            <PieChart className="w-5 h-5 text-gray-400" />
          </div>
          
          <div className="space-y-4">
            {surveyTypes.map((type, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-3 h-3 rounded-full ${type.color}`} />
                  <span className="text-sm text-gray-700">{type.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-medium text-gray-900">{type.count}</span>
                  <span className="text-xs text-gray-500 ml-1">
                    ({Math.round((type.count / stats.totalSubmissions) * 100)}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 存储使用情况 */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">存储使用情况</h3>
          <Activity className="w-5 h-5 text-gray-400" />
        </div>
        
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">已使用</span>
            <span className="font-medium">
              {formatBytes(stats.storageUsed)} / {formatBytes(stats.storageLimit)}
            </span>
          </div>
          
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className={`h-3 rounded-full transition-all duration-300 ${
                storagePercentage > 80 ? 'bg-red-500' : 
                storagePercentage > 60 ? 'bg-yellow-500' : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(storagePercentage, 100)}%` }}
            />
          </div>
          
          <div className="flex justify-between text-xs text-gray-500">
            <span>0%</span>
            <span>{storagePercentage.toFixed(1)}% 已使用</span>
            <span>100%</span>
          </div>
        </div>
      </div>

      {/* 最近活动 */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">最近活动</h3>
        
        <div className="space-y-3">
          {[
            { action: '新问卷提交', user: '用户123', time: '2分钟前', type: 'submission' },
            { action: '照片上传', user: '用户456', time: '5分钟前', type: 'photo' },
            { action: '问卷创建', user: '管理员', time: '1小时前', type: 'create' },
            { action: '数据导出', user: '管理员', time: '2小时前', type: 'export' },
          ].map((activity, index) => (
            <div key={index} className="flex items-center space-x-3 py-2">
              <div className={`w-2 h-2 rounded-full ${
                activity.type === 'submission' ? 'bg-blue-500' :
                activity.type === 'photo' ? 'bg-green-500' :
                activity.type === 'create' ? 'bg-purple-500' : 'bg-orange-500'
              }`} />
              <div className="flex-1">
                <span className="text-sm text-gray-900">{activity.action}</span>
                <span className="text-sm text-gray-500 ml-2">by {activity.user}</span>
              </div>
              <span className="text-xs text-gray-400">{activity.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default Dashboard
