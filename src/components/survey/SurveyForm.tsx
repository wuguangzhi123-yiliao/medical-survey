import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { ChevronLeft, ChevronRight, Send, CheckCircle, AlertCircle } from 'lucide-react'
import { Survey, PhotoData, SurveyResponse } from '../../types/survey'
import { sampleSurvey } from '../../data/sampleSurvey'
import QuestionRenderer from './QuestionRenderer'
import ProgressIndicator from '../ui/ProgressIndicator'
import { mockSubmitSurvey } from '../../utils/submission'
import { saveSubmittedSurvey } from '../../utils/localStorage'
import { surveyApi, SurveySubmissionData, ocrApi } from '../../services/api'
import { useMobileCamera } from '../../hooks/useMobileCamera'
import { PlatformUtil } from '../../utils/platform'

type OcrResultState = {
  rawText: string
  fields: Record<string, string>
  extras?: Record<string, any>
  lines?: string[]
}

const SurveyForm: React.FC = () => {
  const [survey] = useState<Survey>(sampleSurvey)
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0)
  const [photos, setPhotos] = useState<Record<string, PhotoData[]>>({})
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionError, setSubmissionError] = useState<string | null>(null)
  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [surveyNumber, setSurveyNumber] = useState<string | null>(null)
  const [submissionTime, setSubmissionTime] = useState<string | null>(null)
  const [isGeneratingNumber, setIsGeneratingNumber] = useState(false)
  const [numberError, setNumberError] = useState<string | null>(null)
  const [isOcrProcessing, setIsOcrProcessing] = useState(false)
  const [ocrError, setOcrError] = useState<string | null>(null)
  const [ocrResult, setOcrResult] = useState<OcrResultState | null>(null)
  const [ocrFileIds, setOcrFileIds] = useState<string[]>([])
  const [dynamicBarcodeFields, setDynamicBarcodeFields] = useState<string[]>([])
  const [dynamicExamCategoryFields, setDynamicExamCategoryFields] = useState<string[]>([])
  const [isNativePlatform] = useState(() => PlatformUtil.isNative())

  const { cameraState, capturePhoto, requestPermissions } = useMobileCamera()

  // 记录问卷开始时间（用于计算完成时间）
  React.useEffect(() => {
    if (!(window as any).surveyStartTime) {
      (window as any).surveyStartTime = Date.now()
    }
  }, [])

  // 生成问卷编号
  const generateSurveyNumber = async () => {
    setIsGeneratingNumber(true)
    setNumberError(null)

    try {
      console.log('🔢 开始生成问卷编号...')
      const result = await surveyApi.generateNumber()

      if (result.success && result.data) {
        setSurveyNumber(result.data.surveyNumber)
        console.log('✅ 问卷编号生成成功:', result.data.surveyNumber)
      } else {
        throw new Error(result.error || '编号生成失败')
      }
    } catch (error) {
      console.error('❌ 编号生成失败:', error)
      setNumberError(error instanceof Error ? error.message : '编号生成失败，请重试')
    } finally {
      setIsGeneratingNumber(false)
    }
  }

  // 页面加载时生成编号
  React.useEffect(() => {
    generateSurveyNumber()
  }, [])

  const currentSection = survey.sections[currentSectionIndex]
  const isLastSection = currentSectionIndex === survey.sections.length - 1
  const isFirstSection = currentSectionIndex === 0

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    trigger,
    unregister,
    formState: { errors },
  } = useForm({
    mode: 'onChange',
  })

  // 验证所有必填字段
  const validateRequiredFields = async () => {
    const allQuestions = survey.sections.flatMap(section => section.questions)
    const requiredQuestions = allQuestions.filter(q => q.required)
    const currentValues = getValues()
    const missingFields: string[] = []
    const missingFieldIds: string[] = []

    for (const question of requiredQuestions) {
      const value = currentValues[question.id]

      // 检查不同类型的字段
      if (question.type === 'text') {
        if (!value || (typeof value === 'string' && value.trim().length === 0)) {
          missingFields.push(question.title)
          missingFieldIds.push(question.id)
        }
      } else if (question.type === 'multiple-choice') {
        if (!value || (Array.isArray(value) && value.length === 0)) {
          missingFields.push(question.title)
          missingFieldIds.push(question.id)
        }
      } else if (question.type === 'rating') {
        if (!value || value < 1) {
          missingFields.push(question.title)
          missingFieldIds.push(question.id)
        }
      }
    }

    if (missingFields.length > 0) {
      const errorMessage = `以下必填字段尚未填写：\n${missingFields.map(field => `• ${field}`).join('\n')}\n\n请完成所有必填项后再提交。`
      setSubmissionError(errorMessage)

      // 触发所有字段的验证以显示错误
      await trigger()

      // 滚动到第一个错误字段
      if (missingFieldIds.length > 0) {
        setTimeout(() => {
          const firstErrorElement = document.querySelector(`[name="${missingFieldIds[0]}"]`) ||
                                   document.querySelector(`input[name="${missingFieldIds[0]}"]`) ||
                                   document.querySelector(`textarea[name="${missingFieldIds[0]}"]`)
          if (firstErrorElement) {
            firstErrorElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
            // 尝试聚焦到字段
            if (firstErrorElement instanceof HTMLElement) {
              firstErrorElement.focus()
            }
          }
        }, 100)
      }

      return false
    }

    return true
  }

  const uniqStable = (arr: string[]) => {
    const seen = new Set<string>()
    return arr.filter((v) => {
      const s = (v || '').trim()
      if (!s || seen.has(s)) return false
      seen.add(s)
      return true
    })
  }

  const normalizeExamCategory = (value: string) => {
    const s = (value || '').trim()
    if (!s) return ''
    if (/(肠|汤|湯|扬|揚)/.test(s) || /(肠|汤|湯|扬|揚).{0,2}镜/.test(s) || /(肠镜|汤镜|湯镜|扬镜|揚镜)/.test(s)) return '无痛肠镜'
    if (/(胃|周|用|问).{0,2}镜/.test(s) || /胃/.test(s)) return '无痛胃镜'
    return s
  }

  const normalizeCategories = (arr: string[]) => {
    const mapped = arr.map(normalizeExamCategory).filter(Boolean)
    const unique = uniqStable(mapped)
    return unique.slice(0, 2)
  }

  const deriveCategoriesFromText = (text?: string, lines?: string[]) => {
    const src = `${text || ''}\n${(lines || []).join('\n')}`
    const out: string[] = []
    if (/(肠|汤|湯|扬|揚).{0,2}镜|肠镜|汤镜|湯镜|扬镜|揚镜/.test(src)) out.push('无痛肠镜')
    if (/(胃|周|用|问).{0,2}镜|胃镜/.test(src)) out.push('无痛胃镜')
    return out
  }

  const deriveBarcodesFromText = (text?: string, lines?: string[]) => {
    const src = `${text || ''}\n${(lines || []).join('\n')}`
    const matches = Array.from(src.matchAll(/\b\d{10,14}\b/g)).map(m => m[0])
    return uniqStable(matches)
  }

  const prioritizeCategories = (cats: string[]) => {
    const hasC = cats.includes('无痛肠镜')
    const hasW = cats.includes('无痛胃镜')
    if (hasC && hasW) return ['无痛肠镜', '无痛胃镜']
    return cats
  }

  const clearDynamicFields = (prefix: 'exam-category' | 'barcode-id') => {
    const current = getValues() as Record<string, any>
    Object.keys(current)
      .filter((k) => new RegExp(`^${prefix}-\\d+$`).test(k))
      .forEach((k) => {
        setValue(k as any, undefined, { shouldDirty: false, shouldValidate: false })
        unregister(k as any)
      })
  }

  const handlePhotosChange = (questionId: string, newPhotos: PhotoData[]) => {
    console.log('📸 SurveyForm: 照片状态更新', {
      questionId,
      newPhotosCount: newPhotos.length,
      newPhotos: newPhotos.map(p => ({ id: p.id, questionId: p.questionId, hasDataUrl: !!p.dataUrl }))
    })

    setPhotos(prev => {
      const updated = {
        ...prev,
        [questionId]: newPhotos,
      }
      console.log('📸 SurveyForm: 更新后的照片状态', {
        totalQuestions: Object.keys(updated).length,
        totalPhotos: Object.values(updated).reduce((sum, photos) => sum + photos.length, 0),
        byQuestion: Object.entries(updated).map(([qId, photos]) => ({ questionId: qId, count: photos.length }))
      })
      return updated
    })
  }

  const handleOcrCapture = async () => {
    setOcrError(null)
    setIsOcrProcessing(true)

    try {
      if (!isNativePlatform) {
        throw new Error('请在移动端应用中使用快速识别功能')
      }

      if (cameraState.hasPermission !== true) {
        const granted = await requestPermissions()
        if (!granted) {
          throw new Error('需要相机权限以继续拍照')
        }
      }

      const photo = await capturePhoto()
      if (!photo) {
        return
      }

      const result = await ocrApi.extractFromImage(photo.blob, `${photo.id}.jpg`)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'OCR 识别失败')
      }

      const { fields = {}, extras, rawText = '', lines, ocrFileId } = result.data
      const triggeredFields: string[] = []
      
      // Store OCR file ID if provided
      if (ocrFileId) {
        setOcrFileIds(prev => {
          if (!prev.includes(ocrFileId)) {
            return [...prev, ocrFileId]
          }
          return prev
        })
      }

      if (fields.name) {
        setValue('name', fields.name, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push('name')
      }

      if (fields.gender) {
        setValue('gender', fields.gender, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push('gender')
      }

      if (fields.age) {
        setValue('age', fields.age, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push('age')
      }

      if (fields.hospitalName) {
        setValue('hospital-name', fields.hospitalName, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push('hospital-name')
      }

      if (extras?.caseNumber) {
        setValue('outpatient-number', extras.caseNumber, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push('outpatient-number')
      }

      let normalizedCategories: string[] = []
      const candidates: string[] = []
      const currentAll = getValues() as Record<string, any>
      if (currentAll['exam-category']) {
        candidates.push(String(currentAll['exam-category']))
      }
      Object.keys(currentAll)
        .filter((k) => /^exam-category-\d+$/.test(k))
        .sort((a, b) => {
          const ai = parseInt(a.split('-').pop() || '0', 10)
          const bi = parseInt(b.split('-').pop() || '0', 10)
          return ai - bi
        })
        .forEach((k) => {
          const v = currentAll[k]
          if (v) candidates.push(String(v))
        })

      clearDynamicFields('exam-category')
      clearDynamicFields('barcode-id')

      if (extras?.checkCategories && Array.isArray(extras.checkCategories) && extras.checkCategories.length > 0) {
        candidates.push(...(extras.checkCategories as string[]))
      } else if (extras?.checkCategory) {
        candidates.push(String(extras.checkCategory))
      }
      candidates.push(...deriveCategoriesFromText(rawText, lines))
      normalizedCategories = normalizeCategories(candidates)
      normalizedCategories = prioritizeCategories(normalizedCategories)

      if (normalizedCategories.length > 0) {
        const newExamFieldIds: string[] = ['exam-category']
        setValue('exam-category', normalizedCategories[0], { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push('exam-category')
        if (normalizedCategories[1]) {
          const secondId = 'exam-category-2'
          setValue(secondId, normalizedCategories[1], { shouldDirty: true, shouldValidate: true, shouldTouch: true })
          triggeredFields.push(secondId)
          newExamFieldIds.push(secondId)
        }
        setDynamicExamCategoryFields(newExamFieldIds)
      } else {
        setDynamicExamCategoryFields([])
      }

      let allBarcodes: string[] = []
      if (extras?.barcodeIds && Array.isArray(extras.barcodeIds) && extras.barcodeIds.length > 0) {
        allBarcodes = uniqStable((extras.barcodeIds as string[]).map((b) => (b || '').trim()).filter(Boolean))
      } else if (extras?.barcodeId) {
        allBarcodes = [String(extras.barcodeId)]
      }
      const textBarcodes = deriveBarcodesFromText(rawText, lines)
      allBarcodes = uniqStable([...(allBarcodes || []), ...textBarcodes])

      const barcodeFieldIds: string[] = []
      if (normalizedCategories.length > 0) {
        const used = new Set<string>()
        normalizedCategories.forEach((_, index) => {
          const fieldId = index === 0 ? 'barcode-id' : `barcode-id-${index + 1}`
          barcodeFieldIds.push(fieldId)
          const bv = index < allBarcodes.length ? allBarcodes[index] : undefined
          if (bv && !used.has(bv)) {
            used.add(bv)
            setValue(fieldId, bv, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
            triggeredFields.push(fieldId)
          } else {
            setValue(fieldId, undefined, { shouldDirty: true, shouldValidate: true, shouldTouch: true })
          }
        })
      } else if (allBarcodes.length > 0) {
        const fieldId = 'barcode-id'
        barcodeFieldIds.push(fieldId)
        setValue(fieldId, allBarcodes[0], { shouldDirty: true, shouldValidate: true, shouldTouch: true })
        triggeredFields.push(fieldId)
      }
      setDynamicBarcodeFields(barcodeFieldIds)

      if (triggeredFields.length > 0) {
        await trigger(triggeredFields as any)
      }

      setOcrResult({
        rawText,
        fields,
        extras: {
          ...(extras || {}),
          checkCategories: (typeof normalizedCategories !== 'undefined' ? normalizedCategories : []),
          ...(Array.isArray(normalizedCategories) && normalizedCategories.length > 0 ? { checkCategory: normalizedCategories[0] } : {}),
          ...(typeof allBarcodes !== 'undefined' && allBarcodes.length > 0
            ? { barcodeIds: allBarcodes, barcodeId: allBarcodes[0] }
            : { barcodeIds: [] }),
        },
        lines,
      })
    } catch (error: any) {
      console.error('OCR 识别失败:', error)
      const message = error?.message || 'OCR 识别失败，请重试'
      setOcrError(message)
    } finally {
      setIsOcrProcessing(false)
    }
  }

  const handleNext = () => {
    console.log('🔄 handleNext 被调用', {
      currentSectionIndex,
      isLastSection,
      sectionsLength: survey.sections.length
    })

    if (!isLastSection) {
      setCurrentSectionIndex(prev => prev + 1)

      // 自动滚动到页面顶部
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    } else {
      console.log('⚠️ 已经是最后一个部分，不执行导航')
    }
  }

  const handlePrevious = () => {
    if (!isFirstSection) {
      setCurrentSectionIndex(prev => prev - 1)

      // 自动滚动到页面顶部
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    }
  }

  const onSubmit = async (data: any) => {
    console.log('🚨 表单提交被触发！', {
      currentSection: currentSectionIndex,
      sectionTitle: currentSection.title,
      isSubmitting,
      surveyNumber,
      data
    })

    if (isSubmitting) {
      console.log('⚠️ 已经在提交中，忽略此次提交')
      return
    }

    // 检查是否有问卷编号
    if (!surveyNumber) {
      setSubmissionError('问卷编号未生成，请刷新页面重试')
      return
    }

    // 验证所有必填字段
    const isValid = await validateRequiredFields()
    if (!isValid) {
      console.log('❌ 必填字段验证失败，阻止提交')
      return
    }

    setIsSubmitting(true)
    setSubmissionError(null)

    try {
      // Collect all photos
      console.log('📸 SurveyForm: 开始收集照片数据', {
        photosState: photos,
        questionsWithPhotos: Object.keys(photos),
        totalPhotoArrays: Object.keys(photos).length
      })

      const allPhotos: PhotoData[] = []
      Object.entries(photos).forEach(([questionId, photoArray]) => {
        console.log(`📸 SurveyForm: 处理问题 ${questionId} 的照片`, {
          questionId,
          photoCount: photoArray.length,
          photos: photoArray.map(p => ({ id: p.id, questionId: p.questionId, hasDataUrl: !!p.dataUrl }))
        })
        allPhotos.push(...photoArray)
      })

      console.log('📸 SurveyForm: 照片收集完成', {
        totalPhotos: allPhotos.length,
        photoDetails: allPhotos.map(p => ({
          id: p.id,
          questionId: p.questionId,
          hasDataUrl: !!p.dataUrl,
          dataUrlLength: p.dataUrl?.length,
          dataUrlPrefix: p.dataUrl?.substring(0, 100) + '...'
        }))
      })

      // 检查表单数据中是否包含照片字段
      console.log('📋 SurveyForm: 表单数据检查', {
        formDataKeys: Object.keys(data),
        formData: data,
        tonguePhotosInForm: data['tongue-photos'],
        facePhotosInForm: data['face-photos']
      })

      // 清理表单数据，移除照片字段（因为我们使用photos数组）
      const cleanedResponses = { ...data }
      delete cleanedResponses['tongue-photos']
      delete cleanedResponses['face-photos']

      const response: SurveyResponse = {
        surveyId: survey.id,
        responses: cleanedResponses,
        photos: allPhotos,
        timestamp: Date.now(),
        completed: true,
      }

      // 准备API提交数据
      const submissionData: SurveySubmissionData = {
        surveyId: survey.id,
        responses: cleanedResponses, // 使用清理后的responses
        photos: allPhotos,
        surveyNumber: surveyNumber || undefined, // 包含问卷编号
        metadata: {
          userAgent: navigator.userAgent,
          completionTime: Date.now() - (window as any).surveyStartTime || 0,
          deviceInfo: `${navigator.platform} - ${navigator.language}`,
          ocrfileIds: ocrFileIds  // Include OCR file IDs
        }
      }

      console.log('🚀 提交到服务器...')

      try {
        // 使用新的API提交
        const result = await surveyApi.submit(submissionData)

        if (result.success && result.data) {
          console.log('✅ 服务器提交成功:', result.data)
          setSubmissionId(result.data.submissionId)

          // 设置提交时间
          const currentTime = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          })
          setSubmissionTime(currentTime)

          // 🎯 重要：API提交成功后，也保存到本地作为备份
          // 新存储系统会自动将照片保存到文件系统，避免localStorage容量问题
          console.log('💾 API提交成功，保存到本地文件系统作为备份')
          try {
            await saveSubmittedSurvey(response, survey.title, result.data.submissionId, surveyNumber || undefined)
            console.log('✅ 本地备份保存成功')
          } catch (saveError) {
            console.error('❌ 本地备份失败（但API已提交成功）:', saveError)
            // 即使本地存储失败，也认为提交成功（因为服务器已保存）
          }

          setIsSubmitted(true)
        } else {
          throw new Error(result.error || '服务器提交失败')
        }
      } catch (apiError) {
        console.warn('API提交失败，回退到本地存储:', apiError)

        // 如果API提交失败，回退到本地存储（同样使用轻量化版本）
        const mockResult = await mockSubmitSurvey(response)
        if (mockResult.success) {
          setSubmissionId(mockResult.submissionId || null)

          // 设置提交时间
          const currentTime = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          })
          setSubmissionTime(currentTime)

          try {
            await saveSubmittedSurvey(response, survey.title, mockResult.submissionId, surveyNumber || undefined)
            setIsSubmitted(true)
            console.log('💾 本地文件系统存储成功')
          } catch (saveError) {
            console.error('❌ 本地存储失败:', saveError)
            throw new Error('保存失败')
          }
        } else {
          throw new Error(mockResult.error || 'Submission failed')
        }
      }
    } catch (error) {
      console.error('Failed to submit survey:', error)
      setSubmissionError(error instanceof Error ? error.message : '提交失败，请重试')
    } finally {
      setIsSubmitting(false)
    }
  }







  if (isSubmitted) {
    return (
      <div className="survey-container">
        <div className="text-center py-12">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            谢谢您！
          </h2>
          <p className="text-gray-600 mb-6">
            您的问卷已成功提交。感谢您的反馈！
          </p>

          {/* 提交信息 */}
          <div className="space-y-4 mb-6">
            {surveyNumber && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800">
                  <strong>问卷编号：</strong> {surveyNumber}
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  这是您的问卷编号，请妥善保存
                </p>
              </div>
            )}

            {submissionTime && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800">
                  <strong>提交时间：</strong> {submissionTime}
                </p>
                <p className="text-xs text-green-600 mt-1">
                  问卷提交成功的时间
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="btn-primary flex items-center justify-center space-x-2"
          >
            <CheckCircle className="w-4 h-4" />
            <span>填写新问卷</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="survey-container">

      {/* Survey header - 添加顶部安全区域避免被前置摄像头遮挡 */}
      <div className="mb-8 survey-header-safe">
        {/* 问卷编号显示 */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          {isGeneratingNumber ? (
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              <span className="text-blue-700 text-sm">正在生成问卷编号...</span>
            </div>
          ) : numberError ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <span className="text-red-700 text-sm">{numberError}</span>
              </div>
              <button
                type="button"
                onClick={generateSurveyNumber}
                className="text-blue-600 hover:text-blue-800 text-sm underline"
              >
                重试
              </button>
            </div>
          ) : surveyNumber ? (
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-green-500" />
              <span className="text-blue-700 font-medium">问卷编号：{surveyNumber}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* OCR 快速识别 */}
      <div className="mb-8">
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">快速识别并自动填写</h3>
            <p className="text-sm text-gray-600 mt-1">
              拍摄检查单或就诊凭证，系统将识别姓名、性别、年龄及医院名称，自动填入表单。
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 space-y-3 sm:space-y-0">
            <button
              type="button"
              onClick={handleOcrCapture}
              disabled={isOcrProcessing || !isNativePlatform}
              className="btn-primary flex items-center justify-center space-x-2 min-h-[44px] px-4 py-2 disabled:opacity-60"
            >
              {isOcrProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>识别中...</span>
                </>
              ) : (
                <>
                  <span>拍照并识别</span>
                </>
              )}
            </button>

            {!isNativePlatform && (
              <p className="text-sm text-gray-500">
                请在安装后的移动端应用中使用拍照识别功能。
              </p>
            )}

            {cameraState.error && (
              <p className="text-sm text-red-600">
                {cameraState.error}
              </p>
            )}
          </div>

          {ocrError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
              {ocrError}
            </div>
          )}

          {ocrResult && (
            <div className="bg-gray-50 border border-gray-200 rounded-md p-3 space-y-2">
              <div>
                <h4 className="text-sm font-medium text-gray-700">已识别信息</h4>
              </div>
              <ul className="text-sm text-gray-600 space-y-1">
                {ocrResult.fields.name && (
                  <li>
                    <span className="font-medium text-gray-700">姓名：</span>
                    {ocrResult.fields.name}
                    {ocrResult.extras?.caseNumber ? `（${ocrResult.extras.caseNumber}）` : ''}
                  </li>
                )}
                {ocrResult.fields.gender && (
                  <li>
                    <span className="font-medium text-gray-700">性别：</span>
                    {ocrResult.fields.gender === 'male' ? '男' : ocrResult.fields.gender === 'female' ? '女' : ocrResult.fields.gender}
                  </li>
                )}
                {ocrResult.fields.age && (
                  <li><span className="font-medium text-gray-700">年龄：</span>{ocrResult.fields.age}</li>
                )}
                {ocrResult.fields.hospitalName && (
                  <li><span className="font-medium text-gray-700">医院：</span>{ocrResult.fields.hospitalName}</li>
                )}
                {ocrResult.extras?.checkCategories && Array.isArray(ocrResult.extras.checkCategories) && ocrResult.extras.checkCategories.length > 0 && (
                  ocrResult.extras.checkCategories.map((category: string, index: number) => (
                    <li key={index}>
                      <span className="font-medium text-gray-700">
                        {index === 0 ? '检查类别' : `检查类别（${index + 1}）`}：
                      </span>
                      {category}
                    </li>
                  ))
                )}
                {!ocrResult.extras?.checkCategories && ocrResult.extras?.checkCategory && (
                  <li><span className="font-medium text-gray-700">检查类别：</span>{ocrResult.extras.checkCategory}</li>
                )}
                {/* 排队号已移除，不再展示 */}
                {ocrResult.extras?.barcodeIds && Array.isArray(ocrResult.extras.barcodeIds) && ocrResult.extras.barcodeIds.length > 0 && (
                  ocrResult.extras.barcodeIds.map((barcodeId: string, index: number) => (
                    <li key={index}>
                      <span className="font-medium text-gray-700">
                        {index === 0 ? '条码编号' : `条码编号（${index + 1}）`}：
                      </span>
                      {barcodeId}
                    </li>
                  ))
                )}
                {!ocrResult.extras?.barcodeIds && ocrResult.extras?.barcodeId && (
                  <li><span className="font-medium text-gray-700">条码编号：</span>{ocrResult.extras.barcodeId}</li>
                )}
              </ul>

              {ocrResult.rawText && (
                <details className="text-xs text-gray-500">
                  <summary className="cursor-pointer text-gray-600">查看 OCR 原文</summary>
                  <pre className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-gray-500">
                    {ocrResult.rawText}
                  </pre>
                </details>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 进度指示器 */}
      {survey.settings.showProgress && (
        <div className="mb-8">
          <ProgressIndicator
            steps={survey.sections.map((section, index) => ({
              id: section.id,
              title: section.title,
              completed: index < currentSectionIndex,
              current: index === currentSectionIndex,
            }))}
          />
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-8"
      >
        {/* Current section */}
        <div className="space-y-6">
          <div className="border-b pb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              {currentSection.title}
            </h2>
            {currentSection.description && (
              <p className="text-gray-600 mt-1">{currentSection.description}</p>
            )}
          </div>

          {/* Questions */}
          <div className="space-y-6">
            {currentSection.questions.map((question) => (
              <QuestionRenderer
                key={question.id}
                question={question}
                register={register}
                setValue={setValue}
                watch={watch}
                errors={errors}
                photos={photos}
                onPhotosChange={handlePhotosChange}
              />
            ))}
            
            {/* 额外动态字段的渲染已在组合卡中处理 */}
          </div>
        </div>

        {/* 提交错误 */}
        {submissionError && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="text-sm font-medium text-red-800">提交失败</h4>
                <div className="text-sm text-red-700 mt-1 whitespace-pre-line">
                  {submissionError}
                </div>
                <div className="mt-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary text-sm"
                  >
                    重试
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}



        {/* 导航 - 移动端优化 */}
        <div className="flex flex-col sm:flex-row justify-between items-center pt-6 border-t space-y-4 sm:space-y-0">
          <div className="flex items-center space-x-4 w-full sm:w-auto">
            <button
              type="button"
              onClick={handlePrevious}
              disabled={isFirstSection}
              className="btn-outline flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px] px-4 py-3 text-sm sm:text-base"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>上一步</span>
            </button>
          </div>

          <div className="text-sm text-gray-500 order-first sm:order-none">
            第 {currentSectionIndex + 1} 部分，共 {survey.sections.length} 部分
          </div>

          <button
            type="button"
            onClick={isLastSection ? undefined : handleNext}
            className="btn-primary flex items-center space-x-2 min-h-[48px] px-4 py-3 text-sm sm:text-base w-full sm:w-auto"
            style={{ display: isLastSection ? 'none' : 'flex' }}
          >
            <span>下一步</span>
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary flex items-center space-x-2 disabled:opacity-50 min-h-[48px] px-4 py-3 text-sm sm:text-base w-full sm:w-auto"
            style={{ display: isLastSection ? 'flex' : 'none' }}
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>提交中...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>提交问卷</span>
              </>
            )}
          </button>
        </div>
      </form>


    </div>
  )
}

export default SurveyForm
