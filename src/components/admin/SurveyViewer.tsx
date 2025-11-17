import React, { useState, useEffect } from 'react'
import {
  Search,
  Eye,
  Calendar,
  User,
  FileText,
  Camera,
  LogOut,
  RefreshCw,
  Download,
  ArrowLeft,
  TestTube,
  Bug,
  Trash2
} from 'lucide-react'
import { getSubmittedSurveys, SubmittedSurvey, generateDisplayIdentifier, deleteSubmittedSurvey } from '../../utils/localStorage'
import SurveyDetailView from './SurveyDetailView'
import { adminApi, surveyApi } from '../../services/api'
import { printMultipleSurveyReports, printStatisticsReport } from '../../utils/pdfExport'

interface SurveyViewerProps {
  onLogout: () => void
}

// 根据surveyId获取问卷标题的辅助函数
const getSurveyTitleFromId = (surveyId: string): string => {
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
  if (surveyTitleMap[surveyId]) {
    return surveyTitleMap[surveyId]
  }

  // 如果surveyId看起来像是动态生成的（包含中文或特定格式），直接使用
  if (/[\u4e00-\u9fa5]/.test(surveyId) || surveyId.includes('-')) {
    return surveyId.replace(/-\d{8}$/, '') // 移除日期后缀
  }

  // 默认标题
  return '问卷调查'
}

const SurveyViewer: React.FC<SurveyViewerProps> = ({ onLogout }) => {
  const [submissions, setSubmissions] = useState<SubmittedSurvey[]>([])
  const [filteredSubmissions, setFilteredSubmissions] = useState<SubmittedSurvey[]>([])
  const [selectedSubmission, setSelectedSubmission] = useState<SubmittedSurvey | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [useLocalStorage, setUseLocalStorage] = useState(false)

  // 加载问卷数据
  useEffect(() => {
    loadSubmissions()
  }, [])

  // 搜索过滤
  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredSubmissions(submissions)
    } else {
      const filtered = submissions.filter(submission => 
        submission.surveyTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
        submission.submissionId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        submission.submittedAt.includes(searchTerm)
      )
      setFilteredSubmissions(filtered)
    }
  }, [submissions, searchTerm])

  const loadSubmissions = async () => {
    setIsLoading(true)
    setError(null)

    try {
      // 尝试从API加载数据
      try {
        console.log('🔄 尝试从API加载问卷数据...')
        console.log('🔗 API URL:', '/api/admin/surveys')

        const response = await adminApi.getSurveys({
          page: 1,
          limit: 20,
          sortBy: 'createdAt',
          sortOrder: 'desc'
        })

        console.log('📡 API响应:', response)

        if (response.success && response.data) {
          console.log('✅ API加载成功，数据数量:', response.data.length)
          console.log('📊 API数据详情:', response.data)

          // 转换API数据格式为前端使用的格式
          const apiSubmissions = response.data.map(item => {
            const photos = item.photos || []

            // 生成动态的问卷标题和标识符（基于姓名）
            const surveyTitle = getSurveyTitleFromId(item.surveyId)
            const displayId = generateDisplayIdentifier(
              surveyTitle,
              item.surveyId,
              new Date(item.createdAt).getTime(),
              item.responses
            )

            return {
              id: item._id,
              surveyId: item.surveyId,
              surveyTitle: surveyTitle,
              submissionId: item.submissionId || displayId,
              surveyNumber: item.surveyNumber, // 添加问卷编号字段
              responses: item.responses || {},
              photos: photos.map(photo => ({
                id: photo.id,
                questionId: photo.questionId,
                // 不再把相对路径放进dataUrl，避免误判
                dataUrl: '',
                url: photo.url, // 仅保留相对路径
                timestamp: new Date(photo.uploadedAt).getTime(),
                // @ts-ignore
                blob: undefined,
              })),
              submittedAt: new Date(item.createdAt).toLocaleString('zh-CN'),
              timestamp: new Date(item.createdAt).getTime(),
              completed: true,
              statistics: {
                totalQuestions: Object.keys(item.responses || {}).length,
                answeredQuestions: Object.values(item.responses || {}).filter(v => v !== null && v !== undefined && v !== '').length,
                totalPhotos: photos.length
              }
            }
          })

          setSubmissions(apiSubmissions)
          setFilteredSubmissions(apiSubmissions)
          setUseLocalStorage(false)
          console.log('✅ 问卷数据从API加载完成，共', apiSubmissions.length, '份问卷')
          console.log('🎯 使用API数据，不使用localStorage')
          return
        }
      } catch (apiError) {
        console.error('❌ API加载失败:', apiError)
        console.log('🔄 API失败原因:', apiError.message)

        // 🎯 临时修改：API失败时回退到localStorage用于演示
        console.log('🔄 API失败，回退到localStorage')

        try {
          const localSubmissions = getSubmittedSurveys()
          console.log('📋 从localStorage加载的问卷数量:', localSubmissions.length)

          if (localSubmissions.length > 0) {
            setSubmissions(localSubmissions)
            setFilteredSubmissions(localSubmissions)
            setUseLocalStorage(true)
            console.log('✅ 使用localStorage数据，共', localSubmissions.length, '份问卷')
            return
          }
        } catch (localError) {
          console.error('❌ localStorage加载失败:', localError)
        }

        // 如果localStorage也没有数据，显示错误信息
        setError(`无法连接到服务器，且本地无数据: ${apiError.message}`)
        setSubmissions([])
        setFilteredSubmissions([])
        setUseLocalStorage(false)
      }
    } catch (error) {
      console.error('❌ 加载问卷数据失败:', error)
      setError('加载问卷数据失败，请刷新页面重试')
    } finally {
      setIsLoading(false)
    }
  }

  const handleViewSubmission = (submission: SubmittedSurvey) => {
    setSelectedSubmission(submission)
  }

  const handleBackToList = () => {
    setSelectedSubmission(null)
  }

  const printReports = () => {
    try {
      if (submissions.length === 0) {
        alert('没有数据可打印')
        return
      }

      printMultipleSurveyReports(submissions, {
        includePhotos: true,
        includeResponses: true,
        includeStatistics: true,
        format: 'A4',
        orientation: 'portrait'
      })
      console.log('打印窗口已打开')
    } catch (error) {
      console.error('打印失败:', error)
      alert('打印失败，请重试')
    }
  }

  const printStatistics = () => {
    try {
      if (submissions.length === 0) {
        alert('没有数据可打印统计报告')
        return
      }

      printStatisticsReport(submissions)
      console.log('统计报告打印窗口已打开')
    } catch (error) {
      console.error('统计报告打印失败:', error)
      alert('统计报告打印失败，请重试')
    }
  }

  // 删除问卷提交
  const handleDeleteSubmission = async (submission: SubmittedSurvey) => {
    try {
      if (!confirm(`确定删除该问卷记录？\n编号: ${submission.surveyNumber || submission.submissionId || submission.id}`)) {
        return
      }

      if (!useLocalStorage) {
        const resp = await surveyApi.delete(submission.id)
        if (!resp.success) throw new Error(resp.error || '删除失败')
      } else {
        deleteSubmittedSurvey(submission.id)
      }

      setSubmissions(prev => prev.filter(s => s.id !== submission.id))
      setFilteredSubmissions(prev => prev.filter(s => s.id !== submission.id))
      if (selectedSubmission?.id === submission.id) setSelectedSubmission(null)

      alert('已删除')
    } catch (e: any) {
      console.error('删除失败:', e)
      alert(`删除失败：${e?.message || '未知错误'}`)
    }
  }



  if (selectedSubmission) {
    return (
      <SurveyDetailView 
        submission={selectedSubmission}
        onBack={handleBackToList}
        onLogout={onLogout}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 头部 */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <FileText className="w-8 h-8 text-blue-600 mr-3" />
              <div>
                <h1 className="text-xl font-semibold text-gray-900">问卷管理系统</h1>
                <p className="text-sm text-gray-500">查看已提交的问卷</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <button
                onClick={printReports}
                className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <Download className="w-4 h-4 mr-2" />
                打印报告
              </button>

              <button
                onClick={printStatistics}
                className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <FileText className="w-4 h-4 mr-2" />
                统计报告
              </button>



              <button
                onClick={loadSubmissions}
                className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                刷新
              </button>
              
              <button
                onClick={onLogout}
                className="flex items-center px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
              >
                <LogOut className="w-4 h-4 mr-2" />
                退出
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 主内容 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">


        {/* 搜索和统计 */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="搜索问卷标题、编号或提交时间..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div className="flex items-center space-x-6 text-sm text-gray-600">
              <div className="flex items-center">
                <FileText className="w-4 h-4 mr-1" />
                <span>总计: {submissions.length} 份问卷</span>
              </div>
              <div className="flex items-center">
                <Eye className="w-4 h-4 mr-1" />
                <span>显示: {filteredSubmissions.length} 份</span>
              </div>
            </div>
          </div>
        </div>

        {/* 问卷列表 */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">加载中...</p>
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {searchTerm ? '未找到匹配的问卷' : '暂无问卷数据'}
            </h3>
            <p className="text-gray-500">
              {searchTerm ? '请尝试其他搜索条件' : '用户提交问卷后，数据将显示在这里'}
            </p>
          </div>
        ) : (
          <div className="bg-white shadow-sm rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      问卷信息
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      提交时间
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      统计信息
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredSubmissions.map((submission) => (
                    <tr key={submission.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0">
                            <FileText className="w-8 h-8 text-blue-500" />
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {submission.surveyTitle}
                            </div>
                            <div className="text-sm text-gray-500">
                              编号: {submission.surveyNumber || submission.submissionId || submission.id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-sm text-gray-900">
                          <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                          {submission.submittedAt}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-4 text-sm text-gray-600">
                          <div className="flex items-center">
                            <User className="w-4 h-4 mr-1" />
                            {submission.statistics?.answeredQuestions || 0}/{submission.statistics?.totalQuestions || 0} 题
                          </div>
                          <div className="flex items-center">
                            <Camera className="w-4 h-4 mr-1" />
                            {submission.statistics?.totalPhotos || 0} 张照片
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => handleViewSubmission(submission)}
                          className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          查看详情
                        </button>
                        <button
                          onClick={() => handleDeleteSubmission(submission)}
                          className="inline-flex items-center ml-3 px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          删除
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default SurveyViewer
