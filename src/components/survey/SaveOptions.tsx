import React, { useState } from 'react'
import { Save, Download, FileText, Check, X, Info } from 'lucide-react'
import { PhotoData, SurveyResponse } from '../../types/survey'

interface SaveOptionsProps {
  surveyId: string
  surveyTitle: string
  responses: Record<string, any>
  photos: Record<string, PhotoData[]>
  currentSection: number
  totalSections: number
  isVisible: boolean
  onClose: () => void
}

const SaveOptions: React.FC<SaveOptionsProps> = ({
  surveyId,
  surveyTitle,
  responses,
  photos,
  currentSection,
  totalSections,
  isVisible,
  onClose,
}) => {
  const [saveStatus, setSaveStatus] = useState<{
    type: 'success' | 'error' | null
    message: string
  }>({ type: null, message: '' })

  if (!isVisible) return null

  const getAllPhotos = (): PhotoData[] => {
    const allPhotos: PhotoData[] = []
    Object.values(photos).forEach(photoArray => {
      allPhotos.push(...photoArray)
    })
    return allPhotos
  }

  const showMessage = (type: 'success' | 'error', message: string) => {
    setSaveStatus({ type, message })
    setTimeout(() => {
      setSaveStatus({ type: null, message: '' })
    }, 3000)
  }

  const handleSaveProgress = () => {
    try {
      const allPhotos = getAllPhotos()
      const saveData = {
        surveyId,
        title: surveyTitle,
        responses,
        photos: allPhotos,
        timestamp: Date.now(),
        completed: false,
        currentSection,
        progress: ((currentSection + 1) / totalSections) * 100,
        savedAt: new Date().toLocaleString('zh-CN'),
        type: 'progress'
      }

      const dataStr = JSON.stringify(saveData, null, 2)
      const dataBlob = new Blob([dataStr], { type: 'application/json' })
      
      const link = document.createElement('a')
      link.href = URL.createObjectURL(dataBlob)
      link.download = `问卷进度_${surveyTitle}_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      URL.revokeObjectURL(link.href)
      showMessage('success', '问卷进度已保存成功！')
    } catch (error) {
      showMessage('error', '保存失败，请重试')
    }
  }

  const handleSaveTemplate = () => {
    try {
      const templateData = {
        templateInfo: {
          name: `${surveyTitle}_模板`,
          description: '基于已填写问卷创建的模板',
          createdAt: new Date().toLocaleString('zh-CN')
        },
        surveyStructure: {
          id: surveyId,
          title: surveyTitle
        },
        sampleResponses: responses,
        photoCount: getAllPhotos().length,
        timestamp: Date.now(),
        type: 'template'
      }

      const dataStr = JSON.stringify(templateData, null, 2)
      const dataBlob = new Blob([dataStr], { type: 'application/json' })
      
      const link = document.createElement('a')
      link.href = URL.createObjectURL(dataBlob)
      link.download = `问卷模板_${surveyTitle}_${Date.now()}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      URL.revokeObjectURL(link.href)
      showMessage('success', '问卷模板已保存成功！')
    } catch (error) {
      showMessage('error', '保存模板失败，请重试')
    }
  }

  const handlePrintData = () => {
    try {
      const allPhotos = getAllPhotos()

      // 转换为SubmittedSurvey格式
      const submittedSurvey = {
        id: `export_${Date.now()}`,
        surveyId,
        surveyTitle,
        responses,
        photos: allPhotos,
        submittedAt: new Date().toLocaleString('zh-CN'),
        completed: (currentSection + 1) === totalSections,
        timestamp: Date.now()
      }

      const { printSurveyReport } = require('../../utils/pdfExport')

      printSurveyReport(submittedSurvey, {
        includePhotos: true,
        includeResponses: true,
        includeStatistics: true,
        format: 'A4',
        orientation: 'portrait'
      })

      showMessage('success', '问卷数据打印窗口已打开！')
    } catch (error) {
      console.error('打印失败:', error)
      showMessage('error', '打印失败，请重试')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        {/* 标题栏 */}
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">保存选项</h3>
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
          {saveStatus.type && (
            <div className={`p-3 rounded-lg flex items-center space-x-2 ${
              saveStatus.type === 'success' 
                ? 'bg-green-50 border border-green-200 text-green-800' 
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}>
              {saveStatus.type === 'success' ? (
                <Check className="w-4 h-4 flex-shrink-0" />
              ) : (
                <X className="w-4 h-4 flex-shrink-0" />
              )}
              <span className="text-sm">{saveStatus.message}</span>
            </div>
          )}

          {/* 进度信息 */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center space-x-2 text-blue-800">
              <Info className="w-4 h-4 flex-shrink-0" />
              <span className="text-sm">
                当前进度：第 {currentSection + 1} 部分，共 {totalSections} 部分
                （{Math.round(((currentSection + 1) / totalSections) * 100)}%）
              </span>
            </div>
          </div>

          {/* 保存选项 */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleSaveProgress}
              className="w-full btn-primary flex items-center justify-center space-x-2"
            >
              <Save className="w-4 h-4" />
              <span>保存填写进度</span>
            </button>
            <p className="text-xs text-gray-500 text-center">
              保存当前填写的所有内容，包括照片，可稍后继续填写
            </p>

            <button
              type="button"
              onClick={handleSaveTemplate}
              className="w-full btn-outline flex items-center justify-center space-x-2"
            >
              <FileText className="w-4 h-4" />
              <span>保存为模板</span>
            </button>
            <p className="text-xs text-gray-500 text-center">
              将当前问卷结构和回答保存为模板，用于创建类似问卷
            </p>

            <button
              type="button"
              onClick={handlePrintData}
              className="w-full btn-outline flex items-center justify-center space-x-2"
            >
              <Download className="w-4 h-4" />
              <span>打印报告</span>
            </button>
            <p className="text-xs text-gray-500 text-center">
              打印问卷数据和统计信息，包含照片内容
            </p>
          </div>
        </div>

        {/* 底部 */}
        <div className="px-6 py-4 bg-gray-50 border-t rounded-b-lg">
          <button
            type="button"
            onClick={onClose}
            className="w-full btn-secondary"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}

export default SaveOptions
