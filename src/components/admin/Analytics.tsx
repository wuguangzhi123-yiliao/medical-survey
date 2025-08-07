import React, { useState, useEffect } from 'react'
import {
  BarChart3,
  TrendingUp,
  PieChart,
  Calendar,
  Download,
  RefreshCw,
  Users,
  Camera,
  FileText,
  Clock
} from 'lucide-react'
import { ChartData } from '../../types/admin'
import { getSubmittedSurveys } from '../../utils/localStorage'
import { printStatisticsReport } from '../../utils/pdfExport'

const Analytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d')
  const [isLoading, setIsLoading] = useState(false)
  const [chartData, setChartData] = useState<{
    submissions: ChartData
    completion: ChartData
    photos: ChartData
    engagement: ChartData
  } | null>(null)

  // 模拟数据加载
  useEffect(() => {
    setIsLoading(true)
    
    // 模拟API调用延迟
    setTimeout(() => {
      const mockData = {
        submissions: {
          labels: ['01-15', '01-16', '01-17', '01-18', '01-19', '01-20', '01-21'],
          datasets: [{
            label: '问卷提交数',
            data: [45, 52, 38, 67, 71, 58, 63],
            backgroundColor: 'rgba(59, 130, 246, 0.5)',
            borderColor: 'rgb(59, 130, 246)',
            fill: true
          }]
        },
        completion: {
          labels: ['客户满意度', '产品反馈', '服务评价', '用户体验', '其他'],
          datasets: [{
            label: '完成率 (%)',
            data: [87, 92, 78, 85, 90],
            backgroundColor: [
              'rgba(34, 197, 94, 0.8)',
              'rgba(59, 130, 246, 0.8)',
              'rgba(251, 191, 36, 0.8)',
              'rgba(168, 85, 247, 0.8)',
              'rgba(239, 68, 68, 0.8)'
            ]
          }]
        },
        photos: {
          labels: ['01-15', '01-16', '01-17', '01-18', '01-19', '01-20', '01-21'],
          datasets: [{
            label: '照片上传数',
            data: [23, 31, 18, 42, 38, 29, 35],
            backgroundColor: 'rgba(168, 85, 247, 0.5)',
            borderColor: 'rgb(168, 85, 247)',
            fill: true
          }]
        },
        engagement: {
          labels: ['新用户', '回访用户', '活跃用户'],
          datasets: [{
            label: '用户参与度',
            data: [156, 89, 245],
            backgroundColor: [
              'rgba(34, 197, 94, 0.8)',
              'rgba(59, 130, 246, 0.8)',
              'rgba(251, 191, 36, 0.8)'
            ]
          }]
        }
      }
      
      setChartData(mockData)
      setIsLoading(false)
    }, 1000)
  }, [timeRange])

  const handleRefresh = () => {
    setIsLoading(true)
    // 重新加载数据
    setTimeout(() => setIsLoading(false), 1000)
  }

  const handlePrint = () => {
    try {
      const submissions = getSubmittedSurveys()
      if (submissions.length === 0) {
        alert('没有数据可打印分析报告')
        return
      }

      printStatisticsReport(submissions)
      console.log('分析报告打印窗口已打开')
    } catch (error) {
      console.error('分析报告打印失败:', error)
      alert('分析报告打印失败，请重试')
    }
  }

  // 模拟统计数据
  const stats = {
    totalSubmissions: 1247,
    avgCompletionRate: 87.5,
    totalPhotos: 3891,
    activeUsers: 892,
    growthRate: 12.5,
    responseTime: 2.3
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">数据分析</h1>
          <p className="text-gray-600 mt-1">问卷系统数据分析和趋势报告</p>
        </div>
        
        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="input text-sm"
          >
            <option value="7d">最近7天</option>
            <option value="30d">最近30天</option>
            <option value="90d">最近90天</option>
            <option value="1y">最近1年</option>
          </select>
          
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="btn-outline flex items-center space-x-2 text-sm"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>刷新</span>
          </button>
          
          <button
            onClick={handlePrint}
            className="btn-primary flex items-center space-x-2 text-sm"
          >
            <Download className="w-4 h-4" />
            <span>导出报告</span>
          </button>
        </div>
      </div>

      {/* 关键指标 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="card text-center">
          <FileText className="w-8 h-8 text-blue-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats.totalSubmissions}</div>
          <div className="text-sm text-gray-600">总提交数</div>
          <div className="text-xs text-green-600 mt-1">+{stats.growthRate}%</div>
        </div>

        <div className="card text-center">
          <BarChart3 className="w-8 h-8 text-green-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats.avgCompletionRate}%</div>
          <div className="text-sm text-gray-600">平均完成率</div>
          <div className="text-xs text-green-600 mt-1">+2.3%</div>
        </div>

        <div className="card text-center">
          <Camera className="w-8 h-8 text-purple-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats.totalPhotos}</div>
          <div className="text-sm text-gray-600">总照片数</div>
          <div className="text-xs text-green-600 mt-1">+18.7%</div>
        </div>

        <div className="card text-center">
          <Users className="w-8 h-8 text-orange-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats.activeUsers}</div>
          <div className="text-sm text-gray-600">活跃用户</div>
          <div className="text-xs text-green-600 mt-1">+8.9%</div>
        </div>

        <div className="card text-center">
          <TrendingUp className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats.growthRate}%</div>
          <div className="text-sm text-gray-600">增长率</div>
          <div className="text-xs text-green-600 mt-1">本月</div>
        </div>

        <div className="card text-center">
          <Clock className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats.responseTime}s</div>
          <div className="text-sm text-gray-600">平均响应时间</div>
          <div className="text-xs text-green-600 mt-1">-0.5s</div>
        </div>
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 提交趋势图 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">问卷提交趋势</h3>
            <TrendingUp className="w-5 h-5 text-gray-400" />
          </div>
          
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : chartData ? (
            <div className="h-64">
              {/* 简化的图表显示 */}
              <div className="space-y-3">
                {chartData.submissions.labels.map((label, index) => (
                  <div key={index} className="flex items-center space-x-3">
                    <span className="text-sm text-gray-600 w-12">{label}</span>
                    <div className="flex-1 bg-gray-200 rounded-full h-3">
                      <div
                        className="bg-blue-500 h-3 rounded-full transition-all duration-300"
                        style={{ 
                          width: `${(chartData.submissions.datasets[0].data[index] / Math.max(...chartData.submissions.datasets[0].data)) * 100}%` 
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-900 w-8">
                      {chartData.submissions.datasets[0].data[index]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* 完成率分析 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">问卷完成率</h3>
            <BarChart3 className="w-5 h-5 text-gray-400" />
          </div>
          
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : chartData ? (
            <div className="h-64">
              <div className="space-y-4">
                {chartData.completion.labels.map((label, index) => (
                  <div key={index} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-700">{label}</span>
                      <span className="font-medium">{chartData.completion.datasets[0].data[index]}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all duration-300"
                        style={{ 
                          width: `${chartData.completion.datasets[0].data[index]}%`,
                          backgroundColor: chartData.completion.datasets[0].backgroundColor![index]
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* 照片上传趋势 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">照片上传趋势</h3>
            <Camera className="w-5 h-5 text-gray-400" />
          </div>
          
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : chartData ? (
            <div className="h-64">
              <div className="space-y-3">
                {chartData.photos.labels.map((label, index) => (
                  <div key={index} className="flex items-center space-x-3">
                    <span className="text-sm text-gray-600 w-12">{label}</span>
                    <div className="flex-1 bg-gray-200 rounded-full h-3">
                      <div
                        className="bg-purple-500 h-3 rounded-full transition-all duration-300"
                        style={{ 
                          width: `${(chartData.photos.datasets[0].data[index] / Math.max(...chartData.photos.datasets[0].data)) * 100}%` 
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-900 w-8">
                      {chartData.photos.datasets[0].data[index]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* 用户参与度 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">用户参与度</h3>
            <PieChart className="w-5 h-5 text-gray-400" />
          </div>
          
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : chartData ? (
            <div className="h-64">
              <div className="space-y-4">
                {chartData.engagement.labels.map((label, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div 
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: chartData.engagement.datasets[0].backgroundColor![index] }}
                      />
                      <span className="text-sm text-gray-700">{label}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-medium text-gray-900">
                        {chartData.engagement.datasets[0].data[index]}
                      </span>
                      <span className="text-xs text-gray-500 ml-1">
                        ({Math.round((chartData.engagement.datasets[0].data[index] / chartData.engagement.datasets[0].data.reduce((a, b) => a + b, 0)) * 100)}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* 总计 */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-900">总用户数</span>
                  <span className="text-lg font-bold text-gray-900">
                    {chartData.engagement.datasets[0].data.reduce((a, b) => a + b, 0)}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* 详细分析表格 */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">详细分析报告</h3>
          <Calendar className="w-5 h-5 text-gray-400" />
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  指标
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  当前值
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  上期值
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  变化率
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  趋势
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {[
                { metric: '问卷提交数', current: '1,247', previous: '1,108', change: '+12.5%', trend: 'up' },
                { metric: '平均完成率', current: '87.5%', previous: '85.2%', change: '+2.3%', trend: 'up' },
                { metric: '照片上传数', current: '3,891', previous: '3,278', change: '+18.7%', trend: 'up' },
                { metric: '活跃用户数', current: '892', previous: '819', change: '+8.9%', trend: 'up' },
                { metric: '平均响应时间', current: '2.3s', previous: '2.8s', change: '-17.9%', trend: 'down' },
                { metric: '用户满意度', current: '4.6/5', previous: '4.4/5', change: '+4.5%', trend: 'up' }
              ].map((row, index) => (
                <tr key={index} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {row.metric}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {row.current}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {row.previous}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className={`${
                      row.change.startsWith('+') ? 'text-green-600' : 
                      row.change.startsWith('-') && row.trend === 'down' ? 'text-green-600' :
                      'text-red-600'
                    }`}>
                      {row.change}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <TrendingUp className={`w-4 h-4 ${
                      (row.change.startsWith('+') && row.trend === 'up') || 
                      (row.change.startsWith('-') && row.trend === 'down')
                        ? 'text-green-500' : 'text-red-500 transform rotate-180'
                    }`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 洞察和建议 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">关键洞察</h3>
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
              <div>
                <p className="text-sm text-gray-900 font-medium">问卷完成率持续提升</p>
                <p className="text-xs text-gray-600">本月平均完成率达到87.5%，比上月提升2.3%</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
              <div>
                <p className="text-sm text-gray-900 font-medium">照片功能使用率高</p>
                <p className="text-xs text-gray-600">照片上传数量增长18.7%，用户积极使用拍照功能</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-purple-500 rounded-full mt-2"></div>
              <div>
                <p className="text-sm text-gray-900 font-medium">用户参与度稳定</p>
                <p className="text-xs text-gray-600">活跃用户数量保持增长，用户粘性良好</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">优化建议</h3>
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-yellow-500 rounded-full mt-2"></div>
              <div>
                <p className="text-sm text-gray-900 font-medium">优化移动端体验</p>
                <p className="text-xs text-gray-600">移动端用户占比较高，建议进一步优化移动端界面</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-orange-500 rounded-full mt-2"></div>
              <div>
                <p className="text-sm text-gray-900 font-medium">增加问卷模板</p>
                <p className="text-xs text-gray-600">提供更多行业专用模板，提高问卷创建效率</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-red-500 rounded-full mt-2"></div>
              <div>
                <p className="text-sm text-gray-900 font-medium">加强数据分析</p>
                <p className="text-xs text-gray-600">提供更深入的数据分析功能，帮助用户获得更多洞察</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Analytics
