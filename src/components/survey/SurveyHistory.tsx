import React, { useState, useEffect } from 'react'
import { FileText, Download, Trash2, Eye, Calendar, BarChart3, X, Search } from 'lucide-react'
import { 
  getSubmittedSurveys, 
  getSurveyHistory, 
  deleteSubmittedSurvey, 
  exportSubmittedSurvey, 
  exportAllSubmittedSurveys,
  getStorageStats,
  SubmittedSurvey,
  SurveyHistory as SurveyHistoryType
} from '../../utils/localStorage'

interface SurveyHistoryProps {
  isVisible: boolean
  onClose: () => void
}

const SurveyHistory: React.FC<SurveyHistoryProps> = ({ isVisible, onClose }) => {
  const [submissions, setSubmissions] = useState<SubmittedSurvey[]>([])
  const [history, setHistory] = useState<SurveyHistoryType[]>([])
  const [stats, setStats] = useState<any>(null)
  const [selectedSubmission, setSelectedSubmission] = useState<SubmittedSurvey | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState<'date' | 'title'>('date')

  useEffect(() => {
    if (isVisible) {
      loadData()
    }
  }, [isVisible])

  const loadData = () => {
    setSubmissions(getSubmittedSurveys())
    setHistory(getSurveyHistory())
    setStats(getStorageStats())
  }

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这个问卷记录吗？此操作无法撤销。')) {
      if (deleteSubmittedSurvey(id)) {
        loadData()
        setSelectedSubmission(null)
      } else {
        alert('删除失败，请重试')
      }
    }
  }

  const handleExport = (submission: SubmittedSurvey) => {
    try {
      exportSubmittedSurvey(submission)
    } catch (error) {
      alert('导出失败，请重试')
    }
  }

  const handleExportAll = () => {
    try {
      exportAllSubmittedSurveys()
    } catch (error) {
      alert('导出失败，请重试')
    }
  }

  const filteredSubmissions = submissions
    .filter(s =>
      s.surveyTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.surveyNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.submissionId?.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      if (sortBy === 'date') {
        return b.timestamp - a.timestamp
      } else {
        return a.surveyTitle.localeCompare(b.surveyTitle)
      }
    })

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-hidden">
        {/* 标题栏 */}
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-xl font-semibold text-gray-900">问卷历史记录</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 统计信息 */}
        {stats && (
          <div className="p-6 bg-gray-50 border-b">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{stats.totalSubmissions}</div>
                <div className="text-sm text-gray-600">总提交数</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{stats.totalSurveys}</div>
                <div className="text-sm text-gray-600">问卷类型</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{stats.totalPhotos}</div>
                <div className="text-sm text-gray-600">总照片数</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">
                  {(stats.storageUsed / 1024).toFixed(1)}KB
                </div>
                <div className="text-sm text-gray-600">存储占用</div>
              </div>
            </div>
          </div>
        )}

        <div className="flex h-[60vh]">
          {/* 左侧列表 */}
          <div className="w-1/2 border-r flex flex-col">
            {/* 搜索和排序 */}
            <div className="p-4 border-b space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="搜索问卷标题或提交编号..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="input pl-10"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'date' | 'title')}
                  className="input text-sm"
                >
                  <option value="date">按日期排序</option>
                  <option value="title">按标题排序</option>
                </select>
                
                <button
                  type="button"
                  onClick={handleExportAll}
                  className="btn-outline text-sm flex items-center space-x-1"
                  disabled={submissions.length === 0}
                >
                  <Download className="w-3 h-3" />
                  <span>导出全部</span>
                </button>
              </div>
            </div>

            {/* 问卷列表 */}
            <div className="flex-1 overflow-y-auto">
              {filteredSubmissions.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <p>暂无问卷记录</p>
                  {searchTerm && <p className="text-sm mt-1">尝试修改搜索条件</p>}
                </div>
              ) : (
                <div className="space-y-2 p-4">
                  {filteredSubmissions.map((submission) => (
                    <div
                      key={submission.id}
                      onClick={() => setSelectedSubmission(submission)}
                      className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                        selectedSubmission?.id === submission.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-gray-900 truncate">
                            {submission.surveyTitle}
                          </h4>
                          <div className="flex items-center space-x-2 mt-1 text-xs text-gray-500">
                            <Calendar className="w-3 h-3" />
                            <span>{submission.submittedAt}</span>
                          </div>
                          {submission.submissionId && (
                            <div className="text-xs text-gray-400 mt-1">
                              ID: {submission.submissionId}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center space-x-1 ml-2">
                          {submission.statistics && (
                            <div className="text-xs text-gray-500 text-right">
                              <div>{submission.statistics.totalPhotos} 张照片</div>
                              <div>{submission.statistics.answeredQuestions} 个回答</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 右侧详情 */}
          <div className="w-1/2 flex flex-col">
            {selectedSubmission ? (
              <>
                {/* 详情标题 */}
                <div className="p-4 border-b">
                  <h4 className="font-semibold text-gray-900">{selectedSubmission.surveyTitle}</h4>
                  <p className="text-sm text-gray-600 mt-1">提交时间：{selectedSubmission.submittedAt}</p>
                </div>

                {/* 详情内容 */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* 基本信息 */}
                  <div className="space-y-2">
                    <h5 className="font-medium text-gray-900">基本信息</h5>
                    <div className="text-sm space-y-1">
                      <div>问卷ID: {selectedSubmission.surveyId}</div>
                      {selectedSubmission.submissionId && (
                        <div>提交编号: {selectedSubmission.submissionId}</div>
                      )}
                      <div>本地编号: {selectedSubmission.id}</div>
                      <div>状态: {selectedSubmission.completed ? '已完成' : '未完成'}</div>
                    </div>
                  </div>

                  {/* 统计信息 */}
                  {selectedSubmission.statistics && (
                    <div className="space-y-2">
                      <h5 className="font-medium text-gray-900">统计信息</h5>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <div className="text-gray-600">总问题数</div>
                          <div className="font-medium">{selectedSubmission.statistics.totalQuestions}</div>
                        </div>
                        <div>
                          <div className="text-gray-600">已回答</div>
                          <div className="font-medium">{selectedSubmission.statistics.answeredQuestions}</div>
                        </div>
                        <div>
                          <div className="text-gray-600">照片数量</div>
                          <div className="font-medium">{selectedSubmission.statistics.totalPhotos}</div>
                        </div>
                        <div>
                          <div className="text-gray-600">完成率</div>
                          <div className="font-medium">
                            {Math.round((selectedSubmission.statistics.answeredQuestions / selectedSubmission.statistics.totalQuestions) * 100)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 回答预览 */}
                  <div className="space-y-2">
                    <h5 className="font-medium text-gray-900">回答预览</h5>
                    <div className="max-h-40 overflow-y-auto bg-gray-50 rounded p-3 text-sm">
                      {Object.entries(selectedSubmission.responses).map(([key, value]) => (
                        <div key={key} className="mb-2">
                          <span className="font-medium text-gray-700">{key}:</span>
                          <span className="ml-2 text-gray-600">
                            {Array.isArray(value) ? value.join(', ') : String(value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="p-4 border-t bg-gray-50">
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => handleExport(selectedSubmission)}
                      className="btn-primary flex items-center space-x-1 text-sm"
                    >
                      <Download className="w-3 h-3" />
                      <span>导出</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedSubmission.id)}
                      className="btn-outline text-red-600 border-red-300 hover:bg-red-50 flex items-center space-x-1 text-sm"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>删除</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <Eye className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <p>选择一个问卷查看详情</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SurveyHistory
