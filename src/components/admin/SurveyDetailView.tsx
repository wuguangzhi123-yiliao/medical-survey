import React, { useState, useEffect } from 'react'
import {
  ArrowLeft,
  LogOut,
  Calendar,
  User,
  FileText,
  Camera,
  Download,
  Star,
  CheckCircle,
  Circle,

  Eye
} from 'lucide-react'
import { SubmittedSurvey } from '../../utils/localStorage'
import { sampleSurvey } from '../../data/sampleSurvey'
import { Survey, Question, PhotoData } from '../../types/survey'
import ImageViewer from './ImageViewer'
import { API_ORIGIN } from '../../services/api'
import { printSurveyReport } from '../../utils/pdfExport'

interface SurveyDetailViewProps {
  submission: SubmittedSurvey
  onBack: () => void
  onLogout: () => void
  useLocalStorage?: boolean
}

const SurveyDetailView: React.FC<SurveyDetailViewProps> = ({
  submission,
  onBack,
  onLogout,
  useLocalStorage = false
}) => {
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [imageViewerOpen, setImageViewerOpen] = useState(false)
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0)
  const [viewerPhotos, setViewerPhotos] = useState<PhotoData[]>([])

  const [showPDFPreview, setShowPDFPreview] = useState(false)

  useEffect(() => {
    // 加载问卷结构（这里使用示例问卷，实际应用中应该根据surveyId加载对应的问卷结构）
    setSurvey(sampleSurvey)

    // 详细的调试信息
    console.log('🔍 SurveyDetailView 加载问卷详情:', {
      submissionId: submission.id,
      surveyId: submission.surveyId,
      surveyTitle: submission.surveyTitle,
      totalPhotos: submission.photos.length,
      submittedAt: submission.submittedAt,
      photosBreakdown: submission.photos.reduce((acc, photo) => {
        const qId = photo.questionId || 'unknown'
        acc[qId] = (acc[qId] || 0) + 1
        return acc
      }, {} as Record<string, number>),
      allPhotoIds: submission.photos.map(p => p.id),
      photosWithDataUrl: submission.photos.filter(p => p.dataUrl).length,
      photosWithoutDataUrl: submission.photos.filter(p => !p.dataUrl).length
    })
  }, [submission.surveyId])

  const openImageViewer = (photos: PhotoData[], index: number) => {
    console.log('🖼️ openImageViewer called:', {
      photosCount: photos.length,
      selectedIndex: index,
      photos: photos.map(p => ({ id: p.id, hasDataUrl: !!p.dataUrl }))
    })
    setViewerPhotos(photos)
    setSelectedPhotoIndex(index)
    setImageViewerOpen(true)
    console.log('🖼️ ImageViewer state updated:', {
      imageViewerOpen: true,
      selectedPhotoIndex: index,
      viewerPhotosCount: photos.length
    })
  }

  const closeImageViewer = () => {
    setImageViewerOpen(false)
    setViewerPhotos([])
    setSelectedPhotoIndex(0)
  }

  const renderQuestionValue = (question: Question, value: any) => {
    console.log(`🔍 renderQuestionValue 调用:`, {
      questionId: question.id,
      questionType: question.type,
      questionTitle: question.title,
      hasValue: value !== undefined && value !== null,
      value: value,
      totalPhotos: submission.photos.length,
      photosForThisQuestion: submission.photos.filter(p => p.questionId === question.id).length
    })

    // 对于照片问题，即使没有文本值，也要检查是否有照片
    const hasPhotos = submission.photos.filter(p => p.questionId === question.id).length > 0

    if (!value && value !== 0 && !hasPhotos) {
      return <span className="text-gray-400 italic">未填写</span>
    }

    switch (question.type) {
      case 'text':
        // 检查是否有相关照片
        const textPhotos = submission.photos.filter(photo => photo.questionId === question.id)
        console.log(`📝 文本问题 ${question.id} 的照片:`, {
          totalPhotos: submission.photos.length,
          filteredPhotos: textPhotos.length,
          questionId: question.id,
          allPhotoQuestionIds: submission.photos.map(p => p.questionId),
          allowPhotos: question.allowPhotos,
          submissionId: submission.id,
          photosWithDataUrl: textPhotos.filter(p => p.dataUrl).length,
          photosWithoutDataUrl: textPhotos.filter(p => !p.dataUrl).length
        })

        // 额外的调试信息
        if (textPhotos.length > 0) {
          textPhotos.forEach((photo, index) => {
            console.log(`📝 文本问题照片 ${index + 1}:`, {
              id: photo.id,
              questionId: photo.questionId,
              hasDataUrl: !!photo.dataUrl,
              dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
              dataUrlPrefix: photo.dataUrl ? photo.dataUrl.substring(0, 50) + '...' : 'N/A'
            })
          })
        }

        return (
          <div className="mt-2 space-y-4">
            {/* 文本内容 */}
            {question.multiline ? (
              <div className="bg-gray-50 p-3 rounded-md border">
                <pre className="whitespace-pre-wrap text-sm text-gray-900 font-sans">
                  {value}
                </pre>
              </div>
            ) : (
              <div className="bg-gray-50 p-3 rounded-md border">
                <span className="text-sm text-gray-900">{value}</span>
              </div>
            )}

            {/* 相关照片 */}
            {question.allowPhotos && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center">
                  <Camera className="w-4 h-4 mr-1" />
                  相关照片 ({textPhotos.length})
                  {textPhotos.length === 0 && (
                    <span className="ml-2 text-xs text-gray-500">(无照片)</span>
                  )}
                </h4>
                {textPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 photo-grid">
                    {textPhotos.map((photo, index) => (
                      <div
                        key={photo.id}
                        className="relative group cursor-pointer photo-item"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          console.log('🖱️ 图片点击事件触发:', {
                            photoId: photo.id,
                            index,
                            textPhotosLength: textPhotos.length,
                            hasDataUrl: !!photo.dataUrl
                          })
                          openImageViewer(textPhotos, index)
                        }}
                      >
                        {(photo.dataUrl || photo.url) ? (
                          <img
                            src={
                              photo.dataUrl && photo.dataUrl.startsWith('data:')
                                ? photo.dataUrl
                                : photo.url
                                  ? `${API_ORIGIN}${photo.url}`
                                  : photo.dataUrl && photo.dataUrl.startsWith('/')
                                    ? `${API_ORIGIN}${photo.dataUrl}`
                                    : photo.dataUrl || ''
                            }
                            alt={`照片 ${index + 1}`}
                            className="w-full h-32 object-cover rounded-lg border border-gray-200 hover:opacity-90 transition-opacity"
                            onError={(e) => {
                              console.error(`❌ 照片加载失败:`, {
                                photoId: photo.id,
                                questionId: photo.questionId,
                                dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
                                url: photo.url,
                                fullUrl: (photo.dataUrl && photo.dataUrl.startsWith('data:'))
                                  ? photo.dataUrl
                                  : (photo.url ? `${API_ORIGIN}${photo.url}` : (photo.dataUrl && photo.dataUrl.startsWith('/') ? `${API_ORIGIN}${photo.dataUrl}` : photo.dataUrl))
                              })
                              e.currentTarget.style.display = 'none'
                            }}
                          />
                        ) : (
                          <div className="w-full h-32 bg-gray-200 rounded-lg border border-gray-300 flex items-center justify-center">
                            <span className="text-xs text-gray-500">无图片数据</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all rounded-lg flex items-center justify-center pointer-events-none">
                          <Camera className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {/* 调试信息 */}
                        <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-75 text-white text-xs p-1 rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                          ID: {photo.id.substring(0, 8)}...
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 bg-gray-50 rounded-lg border border-gray-200">
                    <Camera className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                    <span className="text-xs text-gray-500">此问题下暂无照片</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )

      case 'multiple-choice':
        if (question.allowMultiple) {
          const selectedValues = Array.isArray(value) ? value : [value]
          return (
            <div className="mt-2 space-y-2">
              {question.options?.map(option => (
                <div key={option.id} className="flex items-center">
                  {selectedValues.includes(option.value) ? (
                    <CheckCircle className="w-5 h-5 text-blue-600 mr-2" />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-300 mr-2" />
                  )}
                  <span className={`text-sm ${selectedValues.includes(option.value) ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
                    {option.label}
                  </span>
                </div>
              ))}
            </div>
          )
        } else {
          const selectedOption = question.options?.find(opt => opt.value === value)
          return (
            <div className="mt-2">
              <div className="bg-blue-50 p-3 rounded-md border border-blue-200">
                <span className="text-sm text-blue-900 font-medium">
                  {selectedOption?.label || value}
                </span>
              </div>
            </div>
          )
        }

      case 'rating':
        const rating = parseInt(value)
        const maxRating = question.scale?.max || 5
        return (
          <div className="mt-2">
            <div className="flex items-center space-x-1">
              {Array.from({ length: maxRating }, (_, i) => (
                <Star
                  key={i}
                  className={`w-6 h-6 ${
                    i < rating ? 'text-yellow-400 fill-current' : 'text-gray-300'
                  }`}
                />
              ))}
              <span className="ml-2 text-sm font-medium text-gray-900">
                {rating} / {maxRating}
              </span>
            </div>
            {question.scale?.labels && (
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>{question.scale.labels.min}</span>
                <span>{question.scale.labels.max}</span>
              </div>
            )}
          </div>
        )

      case 'photo':
        const photos = submission.photos.filter(photo => photo.questionId === question.id)
        console.log(`📸 照片问题 ${question.id} 的照片:`, {
          totalPhotos: submission.photos.length,
          filteredPhotos: photos.length,
          questionId: question.id,
          allPhotoQuestionIds: submission.photos.map(p => p.questionId),
          allPhotos: submission.photos.map(p => ({ id: p.id, questionId: p.questionId, hasDataUrl: !!p.dataUrl })),
          submissionId: submission.id,
          photosWithDataUrl: photos.filter(p => p.dataUrl).length,
          photosWithoutDataUrl: photos.filter(p => !p.dataUrl).length
        })

        // 额外的调试信息
        if (photos.length > 0) {
          photos.forEach((photo, index) => {
            console.log(`📸 照片问题照片 ${index + 1}:`, {
              id: photo.id,
              questionId: photo.questionId,
              hasDataUrl: !!photo.dataUrl,
              dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
              dataUrlPrefix: photo.dataUrl ? photo.dataUrl.substring(0, 50) + '...' : 'N/A'
            })
          })
        }

        return (
          <div className="mt-2">
            {photos.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 photo-grid">
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="relative group cursor-pointer photo-item"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      console.log('🖱️ 问题图片点击事件触发:', {
                        photoId: photo.id,
                        index,
                        photosLength: photos.length,
                        hasDataUrl: !!photo.dataUrl
                      })
                      openImageViewer(photos, index)
                    }}
                  >
                    {(photo.dataUrl || photo.url) ? (
                      <img
                        src={
                          photo.dataUrl && photo.dataUrl.startsWith('data:')
                            ? photo.dataUrl
                            : photo.url
                              ? `${API_ORIGIN}${photo.url}`
                              : photo.dataUrl && photo.dataUrl.startsWith('/')
                                ? `${API_ORIGIN}${photo.dataUrl}`
                                : photo.dataUrl || ''
                        }
                        alt={`照片 ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg border border-gray-200 hover:opacity-90 transition-opacity"
                        onError={(e) => {
                          console.error(`❌ 照片加载失败:`, {
                            photoId: photo.id,
                            questionId: photo.questionId,
                            dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
                            url: photo.url,
                            fullUrl: (photo.dataUrl && photo.dataUrl.startsWith('data:'))
                              ? photo.dataUrl
                              : (photo.url ? `${API_ORIGIN}${photo.url}` : (photo.dataUrl && photo.dataUrl.startsWith('/') ? `${API_ORIGIN}${photo.dataUrl}` : photo.dataUrl))
                          })
                          e.currentTarget.style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="w-full h-32 bg-gray-200 rounded-lg border border-gray-300 flex items-center justify-center">
                        <span className="text-xs text-gray-500">无图片数据</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all rounded-lg flex items-center justify-center pointer-events-none">
                      <Camera className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    {/* 调试信息 */}
                    <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-75 text-white text-xs p-1 rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      ID: {photo.id.substring(0, 8)}...
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                <Camera className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <span className="text-sm text-gray-500">未上传照片</span>
              </div>
            )}
          </div>
        )

      case 'dynamic-entry':
        // 处理动态条目类型（其他备注）
        if (!Array.isArray(value) || value.length === 0) {
          return (
            <div className="mt-2 text-center py-4 bg-gray-50 rounded-lg border border-gray-200">
              <span className="text-sm text-gray-500">暂无条目</span>
            </div>
          )
        }

        return (
          <div className="mt-2 space-y-4">
            {value.map((entry: any, index: number) => {
              // 获取该条目的照片 - 兼容新旧数据格式
              let entryPhotos: any[] = []

              // 首先尝试使用entryId进行精确匹配（新数据格式）
              entryPhotos = submission.photos.filter(photo =>
                photo.questionId === question.id &&
                photo.entryId === entry.id
              )

              // 如果没有找到照片，且照片没有entryId字段，则使用备用方案（旧数据格式）
              if (entryPhotos.length === 0) {
                const allQuestionPhotos = submission.photos.filter(p => p.questionId === question.id)

                // 如果该问题有照片，但照片没有entryId，则按索引分配照片
                if (allQuestionPhotos.length > 0 && !allQuestionPhotos[0].entryId) {
                  // 简单策略：将所有照片分配给第一个条目
                  if (index === 0) {
                    entryPhotos = allQuestionPhotos
                  }
                }
              }



              return (
                <div key={entry.id || index} className="bg-white border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <h4 className="text-sm font-medium text-gray-900">
                      条目 {index + 1}
                    </h4>
                    <span className="text-xs text-gray-500">
                      {entryPhotos.length} 张照片
                    </span>
                  </div>

                  {/* 文字描述 */}
                  {entry.text && (
                    <div className="mb-3">
                      <div className="bg-gray-50 p-3 rounded-md border">
                        <pre className="whitespace-pre-wrap text-sm text-gray-900 font-sans">
                          {entry.text}
                        </pre>
                      </div>
                    </div>
                  )}

                  {/* 条目照片 */}
                  {entryPhotos.length > 0 && (
                    <div>
                      <h5 className="text-xs font-medium text-gray-700 mb-2 flex items-center">
                        <Camera className="w-3 h-3 mr-1" />
                        相关照片 ({entryPhotos.length})
                      </h5>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {entryPhotos.map((photo, photoIndex) => (
                          <div
                            key={photo.id}
                            className="relative group cursor-pointer"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              openImageViewer(entryPhotos, photoIndex)
                            }}
                          >
                            {photo.dataUrl ? (
                              <img
                                src={photo.dataUrl}
                                alt={`条目${index + 1}照片${photoIndex + 1}`}
                                className="w-full h-24 object-cover rounded-md border border-gray-200 hover:opacity-90 transition-opacity"
                                onError={(e) => {
                                  console.error(`❌ 条目照片加载失败:`, {
                                    photoId: photo.id,
                                    entryIndex: index,
                                    photoIndex
                                  })
                                  e.currentTarget.style.display = 'none'
                                }}
                              />
                            ) : (
                              <div className="w-full h-24 bg-gray-200 rounded-md border border-gray-300 flex items-center justify-center">
                                <span className="text-xs text-gray-500">无图片数据</span>
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all rounded-md flex items-center justify-center">
                              <Camera className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )

      case 'tongue-photo':
      case 'face-photo':
        const specialPhotos = submission.photos.filter(photo => photo.questionId === question.id)
        console.log(`📸 ${question.type} 问题 ${question.id} 的照片:`, {
          totalPhotos: submission.photos.length,
          filteredPhotos: specialPhotos.length,
          questionId: question.id,
          questionType: question.type,
          allPhotoQuestionIds: submission.photos.map(p => p.questionId),
          allPhotos: submission.photos.map(p => ({
            id: p.id,
            questionId: p.questionId,
            hasDataUrl: !!p.dataUrl,
            dataUrlLength: p.dataUrl?.length,
            dataUrlPrefix: p.dataUrl?.substring(0, 100) + '...'
          })),
          submissionId: submission.id,
          photosWithDataUrl: specialPhotos.filter(p => p.dataUrl && p.dataUrl.length > 100).length,
          photosWithoutDataUrl: specialPhotos.filter(p => !p.dataUrl || p.dataUrl.length <= 100).length,
          invalidPhotos: specialPhotos.filter(p => p.dataUrl && p.dataUrl.length <= 100).map(p => ({
            id: p.id,
            dataUrlLength: p.dataUrl?.length,
            dataUrlContent: p.dataUrl
          }))
        })

        // 额外的调试信息
        if (specialPhotos.length > 0) {
          specialPhotos.forEach((photo, index) => {
            console.log(`📸 ${question.type} 照片 ${index + 1}:`, {
              id: photo.id,
              questionId: photo.questionId,
              hasDataUrl: !!photo.dataUrl,
              dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
              dataUrlPrefix: photo.dataUrl ? photo.dataUrl.substring(0, 50) + '...' : 'N/A'
            })
          })
        }

        return (
          <div className="mt-2">
            {specialPhotos.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 photo-grid">
                {specialPhotos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="relative group cursor-pointer photo-item"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      console.log(`🖱️ ${question.type} 图片点击事件触发:`, {
                        photoId: photo.id,
                        index,
                        photosLength: specialPhotos.length,
                        hasDataUrl: !!photo.dataUrl
                      })
                      openImageViewer(specialPhotos, index)
                    }}
                  >
                    {(photo.dataUrl || photo.url) ? (
                      <img
                        src={
                          photo.dataUrl && photo.dataUrl.startsWith('data:')
                            ? photo.dataUrl
                            : photo.url
                              ? `${API_ORIGIN}${photo.url}`
                              : photo.dataUrl && photo.dataUrl.startsWith('/')
                                ? `${API_ORIGIN}${photo.dataUrl}`
                                : photo.dataUrl || ''
                        }
                        alt={`${question.type === 'tongue-photo' ? '舌象' : '面象'}照片 ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg border border-gray-200 hover:opacity-90 transition-opacity"
                        onError={(e) => {
                          console.error(`❌ ${question.type} 照片加载失败:`, {
                            photoId: photo.id,
                            questionId: photo.questionId,
                            dataUrlLength: photo.dataUrl ? photo.dataUrl.length : 0,
                            url: photo.url,
                            dataUrlContent: photo.dataUrl ? photo.dataUrl.substring(0, 200) : 'N/A',
                            resolvedUrl: (photo.dataUrl && photo.dataUrl.startsWith('data:'))
                              ? photo.dataUrl
                              : (photo.url ? `${API_ORIGIN}${photo.url}` : (photo.dataUrl && photo.dataUrl.startsWith('/') ? `${API_ORIGIN}${photo.dataUrl}` : photo.dataUrl))
                          })
                          e.currentTarget.style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="w-full h-32 bg-gray-200 rounded-lg border border-gray-300 flex items-center justify-center">
                        <span className="text-xs text-gray-500">无图片数据</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded-lg flex items-center justify-center">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                <svg className="w-12 h-12 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-sm">暂无{question.type === 'tongue-photo' ? '舌象' : '面象'}照片</p>
              </div>
            )}
          </div>
        )

      default:
        return (
          <div className="mt-2 bg-gray-50 p-3 rounded-md border">
            <span className="text-sm text-gray-900">{String(value)}</span>
          </div>
        )
    }
  }

  const debugSubmissionData = () => {
    console.log('🔍 调试问卷数据:', {
      submissionId: submission.id,
      totalPhotos: submission.photos?.length || 0,
      photos: submission.photos?.map(p => ({
        id: p.id,
        questionId: p.questionId,
        hasDataUrl: !!p.dataUrl,
        dataUrlLength: p.dataUrl?.length,
        dataUrlPrefix: p.dataUrl?.substring(0, 100) + '...'
      })) || [],
      responses: submission.responses,
      tonguePhotosInResponses: submission.responses['tongue-photos'],
      facePhotosInResponses: submission.responses['face-photos']
    })

    // 检查localStorage中的原始数据
    const stored = localStorage.getItem('submitted_surveys')
    if (stored) {
      const parsed = JSON.parse(stored)
      const currentSubmission = parsed.find((s: any) => s.id === submission.id)
      console.log('🔍 localStorage中的原始数据:', currentSubmission)
    }
  }

  const previewPDFContent = () => {
    try {
      console.log('📄 开始预览PDF内容...')

      // 直接使用当前页面的内容进行预览
      const currentPageContent = document.querySelector('.survey-detail-container')
      if (!currentPageContent) {
        throw new Error('找不到问卷详情内容')
      }

      // 创建预览窗口
      const previewWindow = window.open('', '_blank', 'width=800,height=600,scrollbars=yes')
      if (!previewWindow) {
        alert('无法打开预览窗口，请检查浏览器弹窗设置')
        return
      }

      // 生成预览HTML
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>问卷PDF内容预览 - ${submission.surveyTitle}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
            .header { border-bottom: 2px solid #ccc; padding-bottom: 10px; margin-bottom: 20px; }
            .section { margin-bottom: 20px; }
            .question { margin-bottom: 15px; }
            .question-title { font-weight: bold; margin-bottom: 5px; }
            .answer { margin-left: 20px; padding: 5px; background-color: #f5f5f5; border-radius: 3px; }
            .photo-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 10px; }
            .photo-item img { width: 100%; height: auto; border: 1px solid #ddd; border-radius: 5px; }
            @media print { body { margin: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${submission.surveyTitle}</h1>
            <p>提交时间: ${submission.submittedAt}</p>
            <p>问卷编号: ${submission.id}</p>
          </div>
          ${currentPageContent.innerHTML}
        </body>
        </html>
      `

      previewWindow.document.write(htmlContent)
      previewWindow.document.close()
      previewWindow.document.title = `问卷PDF内容预览 - ${submission.surveyTitle}`

      console.log('✅ PDF预览窗口已打开')
    } catch (error) {
      console.error('预览失败:', error)
      alert(`预览失败：${error instanceof Error ? error.message : '未知错误'}`)
    }
  }

  const exportSubmission = async () => {
    try {
      console.log('🚀 开始打印当前页面内容...')
      console.log('📊 问卷数据:', {
        id: submission.id,
        title: submission.surveyTitle,
        responsesCount: Object.keys(submission.responses || {}).length,
        photosCount: (submission.photos || []).length
      })

      printSurveyReport(submission, {
        title: `问卷报告 - ${submission.surveyTitle}`
      })
      console.log('✅ 打印对话框已打开')
    } catch (error) {
      console.error('❌ 打印失败:', error)

      // 提供更详细的错误信息
      const errorMessage = error instanceof Error ? error.message : '未知错误'
      alert(`打印失败：${errorMessage}\n\n请检查浏览器控制台获取更多信息，或联系技术支持。`)
    }
  }

  if (!survey) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 survey-detail-container">
      {/* 头部 */}
      <header className="bg-white shadow-sm border-b no-print">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <button
                onClick={onBack}
                className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 mr-4"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                返回列表
              </button>

              <div>
                <h1 className="text-lg font-semibold text-gray-900">问卷详情</h1>
                <p className="text-sm text-gray-500">编号: {submission.surveyNumber || submission.submissionId || submission.id}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={previewPDFContent}
                className="flex items-center px-3 py-2 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-md hover:bg-green-100"
              >
                <Eye className="w-4 h-4 mr-2" />
                预览内容
              </button>

              <button
                onClick={exportSubmission}
                className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <Download className="w-4 h-4 mr-2" />
                打印报告
              </button>

              <button
                onClick={debugSubmissionData}
                className="flex items-center px-3 py-2 text-sm font-medium text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-md hover:bg-yellow-100"
              >
                <span className="mr-2">🔍</span>
                调试数据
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
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* 问卷信息卡片 */}
        <div className="bg-white rounded-lg shadow-sm border mb-8 survey-info-card">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">{survey.title}</h2>
            <p className="text-gray-600 mt-1">{survey.description}</p>
          </div>

          <div className="px-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 stats-card">
              <div className="flex items-center">
                <Calendar className="w-5 h-5 text-gray-400 mr-3 no-print" />
                <div>
                  <div className="text-sm font-medium text-gray-900">提交时间</div>
                  <div className="text-sm text-gray-600">{submission.submittedAt}</div>
                </div>
              </div>

              <div className="flex items-center">
                <User className="w-5 h-5 text-gray-400 mr-3 no-print" />
                <div>
                  <div className="text-sm font-medium text-gray-900">完成情况</div>
                  <div className="text-sm text-gray-600">
                    {submission.statistics?.answeredQuestions || 0} / {submission.statistics?.totalQuestions || 0} 题
                  </div>
                </div>
              </div>

              <div className="flex items-center">
                <Camera className="w-5 h-5 text-gray-400 mr-3 no-print" />
                <div>
                  <div className="text-sm font-medium text-gray-900">照片数量</div>
                  <div className="text-sm text-gray-600">{submission.statistics?.totalPhotos || 0} 张</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 舌象照片预览区域（按问卷整体汇总） */}
        <div className="bg-white rounded-lg shadow-sm border mb-8">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center">
              <Camera className="w-5 h-5 text-gray-500 mr-2" />
              舌象照片预览
            </h2>
            <span className="text-sm text-gray-500">
              共 {submission.photos.filter(p => p.questionId === 'tongue-photo').length} 张
            </span>
          </div>
          <div className="px-6 py-4">
            {submission.photos.filter(p => p.questionId === 'tongue-photo').length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {submission.photos
                  .filter(p => p.questionId === 'tongue-photo')
                  .map((photo, index) => (
                    <div
                      key={photo.id}
                      className="relative group cursor-pointer"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        openImageViewer(
                          submission.photos.filter(p => p.questionId === 'tongue-photo'),
                          index
                        )
                      }}
                    >
                      {(photo.dataUrl || photo.url) ? (
                        <img
                          src={
                            photo.dataUrl && photo.dataUrl.startsWith('data:')
                              ? photo.dataUrl
                              : photo.url
                                ? `${API_ORIGIN}${photo.url}`
                                : photo.dataUrl && photo.dataUrl.startsWith('/')
                                  ? `${API_ORIGIN}${photo.dataUrl}`
                                  : photo.dataUrl || ''
                          }
                          alt={`舌象照片 ${index + 1}`}
                          className="w-full h-32 object-cover rounded-lg border border-gray-200 hover:opacity-90 transition-opacity"
                        />
                      ) : (
                        <div className="w-full h-32 bg-gray-200 rounded-lg border border-gray-300 flex items-center justify-center">
                          <span className="text-xs text-gray-500">无图片数据</span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all rounded-lg flex items-center justify-center pointer-events-none">
                        <Eye className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                <Camera className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-sm">暂无舌象照片</p>
              </div>
            )}
          </div>
        </div>

        {/* 问卷内容 */}
        <div className="space-y-8">
          {survey.sections.map((section, sectionIndex) => (
            <div key={section.id} className="bg-white rounded-lg shadow-sm border response-item">
              <div className="px-6 py-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium text-gray-900">{section.title}</h3>
                  <span className="text-sm text-gray-500">第 {sectionIndex + 1} 部分</span>
                </div>
                {section.description && (
                  <p className="text-gray-600 mt-1">{section.description}</p>
                )}
              </div>
              
              <div className="px-6 py-6 space-y-6">
                {section.questions.map((question) => (
                  <div key={question.id} className="border-l-4 border-blue-200 pl-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="text-base font-medium text-gray-900">
                          {question.title}
                          {question.required && (
                            <span className="text-red-500 ml-1">*</span>
                          )}
                        </h4>
                        {question.description && (
                          <p className="text-sm text-gray-600 mt-1">{question.description}</p>
                        )}
                      </div>
                    </div>
                    
                    <div className="mt-3">
                      {renderQuestionValue(question, submission.responses[question.id])}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* 图片查看器 */}
      <ImageViewer
        photos={viewerPhotos}
        initialIndex={selectedPhotoIndex}
        isOpen={imageViewerOpen}
        onClose={closeImageViewer}
      />


    </div>
  )
}

export default SurveyDetailView
