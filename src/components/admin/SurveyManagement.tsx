import React, { useState, useEffect } from 'react'
import {
  Search,
  Filter,
  Download,
  Eye,
  Edit,
  Trash2,
  Calendar,
  User,
  FileText,
  Camera,
  MoreVertical,
  ChevronDown
} from 'lucide-react'
import { SubmittedSurvey } from '../../utils/localStorage'
import { printMultipleSurveyReports, printStatisticsReport } from '../../utils/pdfExport'
import { SubmissionFilter } from '../../types/admin'

const SurveyManagement: React.FC = () => {
  const [submissions, setSubmissions] = useState<SubmittedSurvey[]>([])
  const [filteredSubmissions, setFilteredSubmissions] = useState<SubmittedSurvey[]>([])
  const [selectedSubmissions, setSelectedSubmissions] = useState<string[]>([])
  const [showFilters, setShowFilters] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<SubmittedSurvey | null>(null)

  // 格式化回答内容显示
  const formatResponseValue = (key: string, value: any): string => {
    if (value === null || value === undefined) {
      return '未填写'
    }

    // 处理动态条目类型（其他备注）
    if (key === 'additional-notes' && Array.isArray(value)) {
      if (value.length === 0) {
        return '暂无条目'
      }

      return value.map((entry: any, index: number) => {
        const text = entry.text || '无文字描述'
        const photoCount = entry.photos ? entry.photos.length : 0
        return `条目${index + 1}: ${text} (${photoCount}张照片)`
      }).join('\n')
    }

    // 处理数组类型
    if (Array.isArray(value)) {
      return value.join(', ')
    }

    // 处理对象类型
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2)
    }

    return String(value)
  }
  
  const [filters, setFilters] = useState<SubmissionFilter>({
    searchTerm: '',
    status: 'all',
    sortBy: 'date',
    sortOrder: 'desc'
  })

  // 模拟数据加载
  useEffect(() => {
    const mockSubmissions: SubmittedSurvey[] = [
      {
        id: 'sub_001',
        surveyId: 'survey_001',
        surveyTitle: '客户满意度调查',
        submissionId: 'SUB20240121001',
        responses: { name: '张三', rating: 5, feedback: '非常满意' },
        photos: [],
        submittedAt: '2024-01-21 14:30:00',
        timestamp: Date.now() - 86400000,
        completed: true,
        statistics: { totalQuestions: 10, answeredQuestions: 10, totalPhotos: 2 }
      },
      {
        id: 'sub_002',
        surveyId: 'survey_002',
        surveyTitle: '产品使用反馈',
        submissionId: 'SUB20240121002',
        responses: { name: '李四', rating: 4, feedback: '还不错' },
        photos: [],
        submittedAt: '2024-01-21 15:45:00',
        timestamp: Date.now() - 82800000,
        completed: true,
        statistics: { totalQuestions: 8, answeredQuestions: 7, totalPhotos: 1 }
      },
      {
        id: 'sub_003',
        surveyId: 'survey_001',
        surveyTitle: '客户满意度调查',
        submissionId: 'SUB20240121003',
        responses: { name: '王五', rating: 3 },
        photos: [],
        submittedAt: '2024-01-21 16:20:00',
        timestamp: Date.now() - 79200000,
        completed: false,
        statistics: { totalQuestions: 10, answeredQuestions: 5, totalPhotos: 0 }
      }
    ]
    setSubmissions(mockSubmissions)
    setFilteredSubmissions(mockSubmissions)
  }, [])

  // 应用筛选
  useEffect(() => {
    let filtered = [...submissions]

    // 搜索筛选
    if (filters.searchTerm) {
      filtered = filtered.filter(sub => 
        sub.surveyTitle.toLowerCase().includes(filters.searchTerm!.toLowerCase()) ||
        sub.surveyNumber?.toLowerCase().includes(filters.searchTerm!.toLowerCase()) ||
        sub.submissionId?.toLowerCase().includes(filters.searchTerm!.toLowerCase()) ||
        JSON.stringify(sub.responses).toLowerCase().includes(filters.searchTerm!.toLowerCase())
      )
    }

    // 状态筛选
    if (filters.status !== 'all') {
      filtered = filtered.filter(sub => 
        filters.status === 'completed' ? sub.completed : !sub.completed
      )
    }

    // 排序
    filtered.sort((a, b) => {
      let aValue, bValue
      
      switch (filters.sortBy) {
        case 'title':
          aValue = a.surveyTitle
          bValue = b.surveyTitle
          break
        case 'completion':
          aValue = a.statistics?.answeredQuestions || 0
          bValue = b.statistics?.answeredQuestions || 0
          break
        default:
          aValue = a.timestamp
          bValue = b.timestamp
      }

      if (filters.sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1
      } else {
        return aValue < bValue ? 1 : -1
      }
    })

    setFilteredSubmissions(filtered)
  }, [submissions, filters])

  const handleSelectSubmission = (id: string) => {
    setSelectedSubmissions(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id)
        : [...prev, id]
    )
  }

  const handleSelectAll = () => {
    if (selectedSubmissions.length === filteredSubmissions.length) {
      setSelectedSubmissions([])
    } else {
      setSelectedSubmissions(filteredSubmissions.map(sub => sub.id))
    }
  }

  const handlePrintReports = () => {
    const dataToExport = selectedSubmissions.length > 0
      ? filteredSubmissions.filter(sub => selectedSubmissions.includes(sub.id))
      : filteredSubmissions

    if (dataToExport.length === 0) {
      alert('没有数据可打印')
      return
    }

    try {
      printMultipleSurveyReports(dataToExport, {
        title: `问卷汇总报告 (${dataToExport.length}条记录)`
      })
      console.log(`打印对话框已打开，共 ${dataToExport.length} 条记录`)
    } catch (error) {
      console.error('打印失败:', error)
      alert('打印失败，请重试')
    }
  }

  const handlePrintStatistics = () => {
    const dataToExport = selectedSubmissions.length > 0
      ? filteredSubmissions.filter(sub => selectedSubmissions.includes(sub.id))
      : filteredSubmissions

    if (dataToExport.length === 0) {
      alert('没有数据可打印统计报告')
      return
    }

    try {
      printStatisticsReport(dataToExport, {
        title: `问卷统计报告 (${dataToExport.length}条记录)`
      })
      console.log(`统计报告打印对话框已打开，共 ${dataToExport.length} 条记录`)
    } catch (error) {
      console.error('统计报告打印失败:', error)
      alert('统计报告打印失败，请重试')
    }
  }

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这个提交记录吗？')) {
      setSubmissions(prev => prev.filter(sub => sub.id !== id))
      setSelectedSubmissions(prev => prev.filter(item => item !== id))
    }
  }

  const getCompletionRate = (submission: SubmittedSurvey) => {
    if (!submission.statistics) return 0
    return Math.round((submission.statistics.answeredQuestions / submission.statistics.totalQuestions) * 100)
  }

  return (
    <div className="space-y-6 survey-list-container">
      {/* 页面标题 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">问卷管理</h1>
          <p className="text-gray-600 mt-1">管理所有提交的问卷数据</p>
        </div>

        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          <button
            onClick={handlePrintReports}
            className="btn-outline flex items-center space-x-2 text-sm"
            disabled={filteredSubmissions.length === 0}
          >
            <Download className="w-4 h-4" />
            <span>打印报告</span>
          </button>

          <button
            onClick={handlePrintStatistics}
            className="btn-outline flex items-center space-x-2 text-sm"
            disabled={filteredSubmissions.length === 0}
          >
            <FileText className="w-4 h-4" />
            <span>统计报告</span>
          </button>
        </div>
      </div>

      {/* 搜索和筛选 */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          {/* 搜索框 */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="搜索问卷标题、问卷编号或内容..."
              value={filters.searchTerm || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, searchTerm: e.target.value }))}
              className="input pl-10"
            />
          </div>

          {/* 筛选按钮 */}
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="btn-outline flex items-center space-x-2"
            >
              <Filter className="w-4 h-4" />
              <span>筛选</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
            </button>

            {selectedSubmissions.length > 0 && (
              <span className="text-sm text-gray-600">
                已选择 {selectedSubmissions.length} 项
              </span>
            )}
          </div>
        </div>

        {/* 筛选选项 */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">状态</label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value as any }))}
                  className="input"
                >
                  <option value="all">全部</option>
                  <option value="completed">已完成</option>
                  <option value="incomplete">未完成</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">排序方式</label>
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as any }))}
                  className="input"
                >
                  <option value="date">提交时间</option>
                  <option value="title">问卷标题</option>
                  <option value="completion">完成度</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">排序顺序</label>
                <select
                  value={filters.sortOrder}
                  onChange={(e) => setFilters(prev => ({ ...prev, sortOrder: e.target.value as any }))}
                  className="input"
                >
                  <option value="desc">降序</option>
                  <option value="asc">升序</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 统计信息 */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="card text-center">
          <div className="text-2xl font-bold text-blue-600">{filteredSubmissions.length}</div>
          <div className="text-sm text-gray-600">总提交数</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-green-600">
            {filteredSubmissions.filter(s => s.completed).length}
          </div>
          <div className="text-sm text-gray-600">已完成</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-yellow-600">
            {filteredSubmissions.filter(s => !s.completed).length}
          </div>
          <div className="text-sm text-gray-600">未完成</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-purple-600">
            {filteredSubmissions.reduce((sum, s) => sum + (s.statistics?.totalPhotos || 0), 0)}
          </div>
          <div className="text-sm text-gray-600">总照片数</div>
        </div>
      </div>

      {/* 问卷列表 */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedSubmissions.length === filteredSubmissions.length && filteredSubmissions.length > 0}
                    onChange={handleSelectAll}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  问卷信息
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  提交者
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  完成度
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  提交时间
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredSubmissions.map((submission) => (
                <tr key={submission.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <input
                      type="checkbox"
                      checked={selectedSubmissions.includes(submission.id)}
                      onChange={() => handleSelectSubmission(submission.id)}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0">
                        <FileText className="w-8 h-8 text-gray-400" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {submission.surveyTitle}
                        </div>
                        <div className="text-sm text-gray-500">
                          编号: {submission.surveyNumber || submission.submissionId}
                        </div>
                      </div>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-2">
                      <User className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-900">
                        {(submission.responses.name || '匿名用户')}{(() => {
                          const r = submission.responses || {}
                          const cn = r['outpatient-number'] || r['门诊号'] || r['病人号'] || r['门诊号 / 病人号'] || r['caseNumber']
                          return cn ? `（${cn}）` : ''
                        })()}
                      </span>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-20">
                        <div
                          className={`h-2 rounded-full ${
                            submission.completed ? 'bg-green-500' : 'bg-yellow-500'
                          }`}
                          style={{ width: `${getCompletionRate(submission)}%` }}
                        />
                      </div>
                      <span className="text-sm text-gray-600">
                        {getCompletionRate(submission)}%
                      </span>
                    </div>
                    <div className="flex items-center space-x-1 mt-1">
                      <Camera className="w-3 h-3 text-gray-400" />
                      <span className="text-xs text-gray-500">
                        {submission.statistics?.totalPhotos || 0} 张照片
                      </span>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-1 text-sm text-gray-900">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span>{submission.submittedAt}</span>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setSelectedSubmission(submission)}
                        className="text-blue-600 hover:text-blue-800"
                        title="查看详情"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      
                      <button
                        onClick={() => handleDelete(submission.id)}
                        className="text-red-600 hover:text-red-800"
                        title="删除"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      
                      <button className="text-gray-400 hover:text-gray-600">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredSubmissions.length === 0 && (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">没有找到匹配的问卷提交记录</p>
          </div>
        )}
      </div>

      {/* 详情弹窗 */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="text-lg font-semibold">问卷详情</h3>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900">{selectedSubmission.surveyTitle}</h4>
                  <p className="text-sm text-gray-600">问卷编号: {selectedSubmission.surveyNumber || selectedSubmission.submissionId}</p>
                </div>
                
                <div>
                  <h5 className="font-medium text-gray-900 mb-2">回答内容</h5>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    {Object.entries(selectedSubmission.responses || {}).map(([key, value]) => (
                      <div key={key} className="border-b border-gray-200 pb-2 last:border-b-0">
                        <div className="text-xs font-medium text-gray-600 mb-1">
                          {key === 'additional-notes' ? '其他备注' : key}
                        </div>
                        <div className="text-sm text-gray-900">
                          <pre className="whitespace-pre-wrap font-sans">
                            {formatResponseValue(key, value)}
                          </pre>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                {selectedSubmission.statistics && (
                  <div>
                    <h5 className="font-medium text-gray-900 mb-2">统计信息</h5>
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <div className="text-lg font-bold text-blue-600">
                          {selectedSubmission.statistics.totalQuestions}
                        </div>
                        <div className="text-xs text-gray-600">总问题数</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold text-green-600">
                          {selectedSubmission.statistics.answeredQuestions}
                        </div>
                        <div className="text-xs text-gray-600">已回答</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold text-purple-600">
                          {selectedSubmission.statistics.totalPhotos}
                        </div>
                        <div className="text-xs text-gray-600">照片数</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default SurveyManagement
