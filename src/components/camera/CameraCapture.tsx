import React, { useState } from 'react'
import { Camera, RotateCcw, X, Download, FlipHorizontal } from 'lucide-react'
import { useCamera } from '../../hooks/useCamera'
import { PhotoData } from '../../types/survey'
import { downloadPhoto } from '../../utils/photoUtils'

interface CameraCaptureProps {
  onPhotoCapture: (photo: PhotoData) => void
  onClose: () => void
  maxPhotos?: number
  currentPhotos?: PhotoData[]
  instructions?: string
}

const CameraCapture: React.FC<CameraCaptureProps> = ({
  onPhotoCapture,
  onClose,
  maxPhotos = 5,
  currentPhotos = [],
  instructions,
}) => {
  const [capturedPhoto, setCapturedPhoto] = useState<PhotoData | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  
  const {
    videoRef,
    canvasRef,
    cameraState,
    startCamera,
    stopCamera,
    capturePhoto,
    switchCamera,
    hasMultipleCameras,
  } = useCamera()

  const handleStartCamera = async () => {
    await startCamera()
  }

  const handleCapturePhoto = async () => {
    setIsCapturing(true)
    try {
      const photo = await capturePhoto()
      if (photo) {
        setCapturedPhoto(photo)
      }
    } finally {
      setIsCapturing(false)
    }
  }

  const handleRetakePhoto = () => {
    setCapturedPhoto(null)
  }

  const handleSavePhoto = () => {
    if (capturedPhoto) {
      onPhotoCapture(capturedPhoto)
      setCapturedPhoto(null)
    }
  }

  const handleClose = () => {
    stopCamera()
    onClose()
  }

  const canTakeMorePhotos = currentPhotos.length < maxPhotos

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
      <div className="relative w-full max-w-2xl mx-4">
        <div className="bg-white rounded-lg overflow-hidden">
          {/* 标题栏 */}
          <div className="flex items-center justify-between p-4 border-b">
            <h3 className="text-lg font-semibold">相机</h3>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 说明 */}
          {instructions && (
            <div className="p-4 bg-blue-50 border-b">
              <p className="text-sm text-blue-800">{instructions}</p>
            </div>
          )}

          {/* 照片计数 */}
          <div className="px-4 py-2 bg-gray-50 border-b">
            <p className="text-sm text-gray-600">
              照片：{currentPhotos.length} / {maxPhotos}
              {!canTakeMorePhotos && (
                <span className="ml-2 text-orange-600 font-medium">
                  已达到最大照片数量
                </span>
              )}
            </p>
          </div>

          {/* Camera view */}
          <div className="relative">
            {!cameraState.isActive && !capturedPhoto && (
              <div className="aspect-video bg-gray-900 flex items-center justify-center">
                {cameraState.error ? (
                  <div className="text-center p-6">
                    <div className="text-red-400 mb-4">
                      <Camera className="w-12 h-12 mx-auto mb-2" />
                      <p className="text-sm">{cameraState.error}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartCamera}
                      className="btn-primary"
                    >
                      重试
                    </button>
                  </div>
                ) : (
                  <div className="text-center">
                    <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <button
                      type="button"
                      onClick={handleStartCamera}
                      className="btn-primary"
                      disabled={!canTakeMorePhotos}
                    >
                      {canTakeMorePhotos ? '启动相机' : '已达到最大照片数量'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {cameraState.isActive && !capturedPhoto && (
              <div className="relative">
                <video
                  ref={videoRef}
                  className="camera-preview"
                  playsInline
                  muted
                />
                
                {/* Camera controls overlay */}
                <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center space-x-4">
                  {hasMultipleCameras && (
                    <button
                      type="button"
                      onClick={switchCamera}
                      className="p-3 bg-white bg-opacity-20 backdrop-blur-sm rounded-full text-white hover:bg-opacity-30 transition-colors"
                      title="切换相机"
                    >
                      <FlipHorizontal className="w-6 h-6" />
                    </button>
                  )}
                  
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    disabled={isCapturing || !canTakeMorePhotos}
                    className="p-4 bg-white rounded-full shadow-lg hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="拍照"
                  >
                    <Camera className="w-8 h-8 text-gray-800" />
                  </button>
                </div>
              </div>
            )}

            {capturedPhoto && (
              <div className="relative">
                <img
                  src={capturedPhoto.dataUrl}
                  alt="Captured photo"
                  className="camera-preview"
                />
                
                {/* Photo preview controls */}
                <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center space-x-4">
                  <button
                    type="button"
                    onClick={handleRetakePhoto}
                    className="btn-secondary flex items-center space-x-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>重拍</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadPhoto(capturedPhoto)}
                    className="btn-outline flex items-center space-x-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>下载</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSavePhoto}
                    className="btn-primary flex items-center space-x-2"
                  >
                    <span>保存照片</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Hidden canvas for photo capture */}
          <canvas ref={canvasRef} className="hidden" />
        </div>
      </div>
    </div>
  )
}

export default CameraCapture
