import React, { useState, useRef } from 'react'
import { Upload, FileText, X, AlertCircle, CheckCircle } from 'lucide-react'

interface LoadSurveyProps {
  onLoad: (data: any) => void
  isVisible: boolean
  onClose: () => void
}

const LoadSurvey: React.FC<LoadSurveyProps> = ({
  onLoad,
  isVisible,
  onClose,
}) => {
  const [dragActive, setDragActive] = useState(false)
  const [loadStatus, setLoadStatus] = useState<{
    type: 'success' | 'error' | null
    message: string
  }>({ type: null, message: '' })
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!isVisible) return null

  const showMessage = (type: 'success' | 'error', message: string) => {
    setLoadStatus({ type, message })
    setTimeout(() => {
      setLoadStatus({ type: null, message: '' })
    }, 3000)
  }

  const handleFile = async (file: File) => {
    try {
      if (!file.name.endsWith('.json')) {
        showMessage('error', '请选择 JSON 格式的文件')
        return
      }

      const text = await file.text()
      const data = JSON.parse(text)

      // 验证文件格式
      if (!data.surveyId && !data.templateInfo) {
        showMessage('error', '无效的问卷文件格式')
        return
      }

      // 根据文件类型处理
      if (data.type === 'progress') {
        // 加载进度文件
        showMessage('success', '问卷进度加载成功！')
        onLoad({
          type: 'progress',
          responses: data.responses || {},
          photos: data.photos || [],
          currentSection: data.currentSection || 0,
          timestamp: data.timestamp
        })
      } else if (data.type === 'template') {
        // 加载模板文件
        showMessage('success', '问卷模板加载成功！')
        onLoad({
          type: 'template',
          responses: data.sampleResponses || {},
          templateInfo: data.templateInfo
        })
      } else if (data.type === 'export') {
        // 加载导出文件
        showMessage('success', '问卷数据加载成功！')
        onLoad({
          type: 'export',
          responses: data.responses || {},
          statistics: data.statistics
        })
      } else {
        // 尝试作为通用格式加载
        showMessage('success', '文件加载成功！')
        onLoad({
          type: 'general',
          responses: data.responses || data,
          photos: data.photos || [],
          currentSection: data.currentSection || 0
        })
      }

      setTimeout(() => {
        onClose()
      }, 1500)

    } catch (error) {
      console.error('加载文件失败:', error)
      showMessage('error', '文件格式错误或损坏')
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    const files = e.dataTransfer.files
    if (files && files[0]) {
      handleFile(files[0])
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files[0]) {
      handleFile(files[0])
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        {/* 标题栏 */}
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">加载问卷</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 内容 */}
        <div className="p-6 space-y-4">
          {/* 状态消息 */}
          {loadStatus.type && (
            <div className={`p-3 rounded-lg flex items-center space-x-2 ${
              loadStatus.type === 'success' 
                ? 'bg-green-50 border border-green-200 text-green-800' 
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}>
              {loadStatus.type === 'success' ? (
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span className="text-sm">{loadStatus.message}</span>
            </div>
          )}

          {/* 拖拽上传区域 */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive 
                ? 'border-primary-500 bg-primary-50' 
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-2">
              拖拽 JSON 文件到此处，或点击选择文件
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary"
            >
              <Upload className="w-4 h-4 mr-2" />
              选择文件
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileInput}
              className="hidden"
            />
          </div>

          {/* 支持的文件类型说明 */}
          <div className="text-sm text-gray-500 space-y-2">
            <p className="font-medium">支持的文件类型：</p>
            <ul className="space-y-1 ml-4">
              <li>• 问卷进度文件（.json）</li>
              <li>• 问卷模板文件（.json）</li>
              <li>• 问卷导出数据（.json）</li>
            </ul>
          </div>

          {/* 注意事项 */}
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-yellow-800">
                <p className="font-medium mb-1">注意事项：</p>
                <ul className="space-y-1">
                  <li>• 加载进度文件将覆盖当前填写内容</li>
                  <li>• 照片文件需要重新上传或拍摄</li>
                  <li>• 建议先保存当前进度再加载新文件</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* 底部 */}
        <div className="px-6 py-4 bg-gray-50 border-t rounded-b-lg">
          <button
            type="button"
            onClick={onClose}
            className="w-full btn-secondary"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  )
}

export default LoadSurvey
