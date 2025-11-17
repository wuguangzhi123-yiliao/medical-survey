import React, { useState, useEffect } from 'react'
import { X, ZoomIn, ZoomOut, RotateCw, Download, ChevronLeft, ChevronRight } from 'lucide-react'
import { PhotoData } from '../../types/survey'
import { API_ORIGIN } from '../../services/api'

interface ImageViewerProps {
  photos: PhotoData[]
  initialIndex: number
  isOpen: boolean
  onClose: () => void
}

const ImageViewer: React.FC<ImageViewerProps> = ({
  photos,
  initialIndex,
  isOpen,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)

  // Debug logging
  useEffect(() => {
    console.log('🖼️ ImageViewer props changed:', {
      isOpen,
      photosCount: photos.length,
      initialIndex,
      photos: photos.map(p => ({ id: p.id, hasDataUrl: !!p.dataUrl, dataUrlLength: p.dataUrl?.length }))
    })

    if (isOpen && photos.length > 0) {
      console.log('🖼️ ImageViewer should be visible now!')
    }
  }, [isOpen, photos, initialIndex])

  useEffect(() => {
    setCurrentIndex(initialIndex)
    setZoom(1)
    setRotation(0)
  }, [initialIndex, isOpen])

  // 键盘事件处理
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return

      switch (e.key) {
        case 'Escape':
          onClose()
          break
        case 'ArrowLeft':
          goToPrevious()
          break
        case 'ArrowRight':
          goToNext()
          break
        case '+':
        case '=':
          zoomIn()
          break
        case '-':
          zoomOut()
          break
        case 'r':
        case 'R':
          rotate()
          break
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown)
      // 防止页面滚动
      document.body.style.overflow = 'hidden'
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, currentIndex])

  // 早期返回检查
  if (!isOpen) {
    console.log('🖼️ ImageViewer not open')
    return null
  }

  if (!photos || photos.length === 0) {
    console.log('🖼️ ImageViewer no photos:', { photosLength: photos?.length })
    return null
  }

  const currentPhoto = photos[currentIndex]
  if (!currentPhoto) {
    console.log('🖼️ ImageViewer no current photo:', { currentIndex, photosLength: photos.length })
    return null
  }

  if (!currentPhoto.dataUrl && !currentPhoto.url) {
    console.log('🖼️ ImageViewer no dataUrl or url for current photo:', { photoId: currentPhoto.id })
    return null
  }

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1))
    setZoom(1)
    setRotation(0)
  }

  const goToNext = () => {
    setCurrentIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0))
    setZoom(1)
    setRotation(0)
  }

  const zoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.25, 3))
  }

  const zoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.25, 0.25))
  }

  const rotate = () => {
    setRotation((prev) => (prev + 90) % 360)
  }

  const resetView = () => {
    setZoom(1)
    setRotation(0)
  }

  const downloadPhoto = () => {
    const link = document.createElement('a')
    link.href = currentPhoto.dataUrl
    link.download = `photo_${currentPhoto.timestamp || Date.now()}.jpg`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const downloadImage = () => {
    if (!currentPhoto.dataUrl) return
    
    const link = document.createElement('a')
    link.href = currentPhoto.dataUrl
    link.download = `photo_${currentPhoto.id}.jpg`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  console.log('🖼️ ImageViewer rendering:', {
    isOpen,
    photosLength: photos.length,
    currentIndex,
    currentPhotoId: currentPhoto?.id
  })

  console.log('🖼️ ImageViewer rendering with photo:', {
    photoId: currentPhoto.id,
    hasDataUrl: !!currentPhoto.dataUrl,
    dataUrlLength: currentPhoto.dataUrl?.length,
    currentIndex,
    totalPhotos: photos.length
  })

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center"
      style={{
        zIndex: 9999,
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0
      }}
      onClick={onClose}
    >
      {/* 主容器 */}
      <div
        className="relative bg-white rounded-lg shadow-2xl max-w-[95vw] max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部工具栏 */}
        <div className="flex items-center justify-between p-4 border-b bg-gray-50 rounded-t-lg">
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">
              {currentIndex + 1} / {photos.length}
            </span>
            {photos.length > 1 && (
              <div className="flex items-center space-x-2">
                <button
                  onClick={goToPrevious}
                  className="p-1 rounded hover:bg-gray-200 transition-colors"
                  title="上一张 (←)"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={goToNext}
                  className="p-1 rounded hover:bg-gray-200 transition-colors"
                  title="下一张 (→)"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={zoomOut}
              className="p-2 rounded hover:bg-gray-200 transition-colors"
              title="缩小 (-)"
              disabled={zoom <= 0.25}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-600 min-w-[3rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={zoomIn}
              className="p-2 rounded hover:bg-gray-200 transition-colors"
              title="放大 (+)"
              disabled={zoom >= 3}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={rotate}
              className="p-2 rounded hover:bg-gray-200 transition-colors"
              title="旋转 (R)"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              onClick={downloadPhoto}
              className="p-2 rounded hover:bg-gray-200 transition-colors"
              title="下载"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded hover:bg-gray-200 transition-colors"
              title="关闭 (ESC)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 图片显示区域 */}
        <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
          <div className="relative">
            <img
               src={
                currentPhoto.dataUrl && currentPhoto.dataUrl.startsWith('data:')
                  ? currentPhoto.dataUrl
                  : currentPhoto.url
                    ? `${API_ORIGIN}${currentPhoto.url}`
                    : currentPhoto.dataUrl && currentPhoto.dataUrl.startsWith('/')
                      ? `${API_ORIGIN}${currentPhoto.dataUrl}`
                      : currentPhoto.dataUrl || ''
              }
              alt={`照片 ${currentIndex + 1}`}
              className="max-w-full max-h-full object-contain transition-transform duration-200"
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                maxWidth: '80vw',
                maxHeight: '70vh',
                cursor: zoom > 1 ? 'grab' : 'default'
              }}
              onError={(e) => {
                console.error('❌ 图片加载失败:', {
                  photoId: currentPhoto.id,
                  dataUrlLength: currentPhoto.dataUrl?.length,
                  resolvedUrl: currentPhoto.dataUrl && currentPhoto.dataUrl.startsWith('data:')
                    ? currentPhoto.dataUrl
                    : currentPhoto.url
                      ? `${API_ORIGIN}${currentPhoto.url}`
                      : currentPhoto.dataUrl && currentPhoto.dataUrl.startsWith('/')
                        ? `${API_ORIGIN}${currentPhoto.dataUrl}`
                        : currentPhoto.dataUrl || ''
                })
              }}
              onLoad={() => {
                console.log('✅ 图片加载成功:', {
                  photoId: currentPhoto.id,
                  dataUrlLength: currentPhoto.dataUrl?.length
                })
              }}
            />
          </div>
        </div>

        {/* 底部信息 */}
        <div className="p-4 border-t bg-gray-50 rounded-b-lg">
          <div className="flex items-center justify-between text-sm text-gray-600">
            <div>
              照片 ID: {currentPhoto.id}
            </div>
            <div>
              {currentPhoto.timestamp && new Date(currentPhoto.timestamp).toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ImageViewer
