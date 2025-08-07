import React, { useState, useRef, useEffect } from 'react'
import { Camera, X, RotateCcw, FlipHorizontal, CheckCircle } from 'lucide-react'
import { PhotoData } from '../../types/survey'

interface FaceCameraCaptureProps {
  onCapture: (photo: PhotoData) => void
  onClose: () => void
  maxPhotos?: number
  currentCount?: number
}

const FaceCameraCapture: React.FC<FaceCameraCaptureProps> = ({
  onCapture,
  onClose,
  maxPhotos = 10,
  currentCount = 0
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [isActive, setIsActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment') // 默认后置摄像头
  const [capturedPhoto, setCapturedPhoto] = useState<PhotoData | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)

  useEffect(() => {
    startCamera()
    return () => {
      stopCamera()
    }
  }, [facingMode])

  const startCamera = async () => {
    try {
      setError(null)
      setIsActive(false)

      // 先停止当前流
      if (stream) {
        stream.getTracks().forEach(track => track.stop())
        setStream(null)
      }

      // 清理video元素
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }

      // 等待一小段时间确保资源完全释放
      await new Promise(resolve => setTimeout(resolve, 100))

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('此浏览器不支持相机访问')
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      }

      const newStream = await navigator.mediaDevices.getUserMedia(constraints)

      if (videoRef.current) {
        videoRef.current.srcObject = newStream
        await videoRef.current.play()
      }

      setStream(newStream)
      setIsActive(true)
    } catch (err) {
      console.error('Camera error:', err)
      setError('无法访问相机，请检查权限设置')
      setIsActive(false)
    }
  }

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsActive(false)
  }

  const switchCamera = async () => {
    // 防止快速连续点击
    if (!isActive) return

    setFacingMode(prev => prev === 'user' ? 'environment' : 'user')
  }

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return

    setIsCapturing(true)

    try {
      const video = videoRef.current
      const canvas = canvasRef.current
      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('无法获取画布上下文')
      }

      // 🎯 精确计算引导框区域，确保只保存框选内容
      console.log('📸 开始计算引导框截取区域...')

      const videoElement = video.getBoundingClientRect()
      const videoWidth = video.videoWidth
      const videoHeight = video.videoHeight

      console.log('📏 视频尺寸信息:', {
        videoWidth,
        videoHeight,
        elementWidth: videoElement.width,
        elementHeight: videoElement.height,
        windowWidth: window.innerWidth
      })

      // 🎯 最大化引导框尺寸，避免与底部按钮重叠
      let frameWidth, frameHeight
      const screenWidth = window.innerWidth
      const screenHeight = window.innerHeight

      // 计算最大可用尺寸（考虑顶部导航和底部按钮+导航栏空间）
      const maxWidth = Math.min(screenWidth * 0.85, 450) // 最大85%屏幕宽度，不超过450px
      const maxHeight = Math.min(screenHeight - 350, 580) // 减去更多顶部和底部空间，不超过580px

      // 保持面部比例（约3:4）
      const aspectRatio = 3 / 4

      if (maxWidth / maxHeight > aspectRatio) {
        // 高度限制
        frameHeight = maxHeight
        frameWidth = maxHeight * aspectRatio
      } else {
        // 宽度限制
        frameWidth = maxWidth
        frameHeight = maxWidth / aspectRatio
      }

      // 确保最小尺寸
      frameWidth = Math.max(frameWidth, 260)
      frameHeight = Math.max(frameHeight, 320)

      console.log('📐 引导框尺寸:', { frameWidth, frameHeight })

      // 计算视频元素与实际视频的缩放比例
      const scaleX = videoWidth / videoElement.width
      const scaleY = videoHeight / videoElement.height

      console.log('📊 缩放比例:', { scaleX, scaleY })

      // 🎯 精确计算引导框在屏幕上的实际位置
      // 考虑CSS中的marginTop: '-12%'和paddingBottom: '180px'
      const containerMarginTop = -0.12 * screenHeight // -12%的像素值
      const containerPaddingBottom = 180 // 底部预留空间

      // 计算引导框容器的实际可用高度和位置
      const availableHeight = screenHeight - containerPaddingBottom
      const containerTop = containerMarginTop

      // 引导框在容器中居中显示
      const frameScreenCenterY = containerTop + availableHeight / 2

      // 计算引导框在视频元素中的相对位置
      const videoElementTop = videoElement.top
      const frameRelativeY = frameScreenCenterY - videoElementTop

      // 转换到视频坐标系
      const videoCenterX = videoWidth / 2
      const videoCenterY = (frameRelativeY / videoElement.height) * videoHeight

      // 计算最终的截取区域
      const cropWidth = frameWidth * scaleX
      const cropHeight = frameHeight * scaleY
      const cropX = Math.max(0, videoCenterX - cropWidth / 2)
      const cropY = Math.max(0, videoCenterY - cropHeight / 2)

      // 确保截取区域不超出视频边界
      const finalCropWidth = Math.min(cropWidth, videoWidth - cropX)
      const finalCropHeight = Math.min(cropHeight, videoHeight - cropY)

      console.log('✂️ 最终截取区域:', {
        cropX,
        cropY,
        cropWidth: finalCropWidth,
        cropHeight: finalCropHeight,
        frameScreenCenterY,
        frameRelativeY,
        videoCenterY,
        containerMarginTop,
        availableHeight
      })

      // 设置canvas尺寸为截取区域的尺寸
      canvas.width = finalCropWidth
      canvas.height = finalCropHeight

      // 清除canvas
      context.clearRect(0, 0, finalCropWidth, finalCropHeight)

      // 🎯 关键：只绘制引导框区域内的视频内容
      context.drawImage(
        video,
        cropX, cropY, finalCropWidth, finalCropHeight, // 源区域（引导框精确位置）
        0, 0, finalCropWidth, finalCropHeight // 目标区域（整个canvas）
      )

      // 🎯 应用椭圆形遮罩，确保最终图片是椭圆形状
      context.globalCompositeOperation = 'destination-in'

      // 绘制椭圆遮罩
      context.beginPath()
      context.ellipse(
        finalCropWidth / 2,   // 椭圆中心X（canvas中心）
        finalCropHeight / 2,  // 椭圆中心Y（canvas中心）
        finalCropWidth / 2,   // 椭圆半径X
        finalCropHeight / 2,  // 椭圆半径Y
        0,                    // 旋转角度
        0,                    // 起始角度
        2 * Math.PI          // 结束角度
      )
      context.fill()

      // 恢复正常的合成操作
      context.globalCompositeOperation = 'source-over'

      console.log('✅ 人脸椭圆形遮罩应用完成:', {
        ellipseMask: {
          centerX: finalCropWidth / 2,
          centerY: finalCropHeight / 2,
          radiusX: finalCropWidth / 2,
          radiusY: finalCropHeight / 2
        }
      })

      console.log('✅ 引导框内容截取完成')

      // Convert to blob
      canvas.toBlob((blob) => {
        if (blob) {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
          console.log('📸 FaceCameraCapture: 生成照片数据', {
            blobSize: blob.size,
            dataUrlLength: dataUrl.length,
            dataUrlPrefix: dataUrl.substring(0, 100) + '...',
            canvasWidth: canvas.width,
            canvasHeight: canvas.height
          })

          const photo: PhotoData = {
            id: `face_photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            blob,
            dataUrl,
            timestamp: Date.now(),
          }
          console.log('📸 FaceCameraCapture: 设置拍摄的照片', photo)
          setCapturedPhoto(photo)
        }
      }, 'image/jpeg', 0.9)
    } catch (err) {
      console.error('Capture error:', err)
      setError('拍照失败，请重试')
    } finally {
      setIsCapturing(false)
    }
  }



  const handleConfirmPhoto = () => {
    if (capturedPhoto) {
      onCapture(capturedPhoto)
      setCapturedPhoto(null)
      // 确认使用后关闭拍照界面
      onClose()
    }
  }

  const handleRetakePhoto = async () => {
    setCapturedPhoto(null)
    setError(null) // 清除错误状态，允许重新拍照

    // 强制重新启动相机，确保视频流正常
    console.log('🔄 重拍：重新启动相机', { isActive, hasStream: !!stream })
    await startCamera()
  }

  const canTakeMorePhotos = currentCount < maxPhotos

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col">
      {/* Header */}
      <div className="bg-black bg-opacity-50 text-white p-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">面象拍摄</h3>
        <div className="flex items-center space-x-4">
          <span className="text-sm">
            {currentCount}/{maxPhotos}
          </span>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Camera view */}
      <div className="flex-1 relative">
        {(() => {
          console.log('📸 FaceCameraCapture: 渲染状态检查', { capturedPhoto: !!capturedPhoto })
          return !capturedPhoto
        })() ? (
          <>
            {/* Video stream - 显示完整视频内容，不进行椭圆裁剪 */}
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              playsInline
              muted
            />
            
            {/* Overlay guide frame - 最大化显示，避免与底部按钮重叠 */}
            <div className="absolute inset-0 flex items-center justify-center" style={{
              marginTop: '-12%',
              paddingBottom: '180px' // 为底部按钮和导航栏预留更多空间
            }}>
              <div className="relative w-full h-full flex items-center justify-center">
                {/* Face guide frame - 人脸识别轮廓 */}
                <div className="relative flex items-center justify-center">
                  {/* 人脸识别轮廓框架 - 最大化尺寸，确保不与底部按钮重叠 */}
                  <div
                    className="relative"
                    style={{
                      width: 'min(85vw, 450px)',
                      height: 'min(calc(100vh - 350px), 580px)', // 减去更多顶部和底部空间
                      maxWidth: '450px',
                      maxHeight: '580px',
                      minWidth: '260px',
                      minHeight: '320px',
                      aspectRatio: '3/4'
                    }}
                  >
                    {/* 主要人脸轮廓 - 类似人脸识别的形状 */}
                    <div
                      className="w-full h-full border-4 border-white border-dashed bg-black bg-opacity-20"
                      style={{
                        borderRadius: '50% 50% 50% 50% / 40% 40% 60% 60%'
                      }}
                    ></div>

                    {/* 人脸内部轮廓 */}
                    <div className="absolute inset-4 flex items-center justify-center">
                      <div className="relative w-full h-full">
                        <div
                          className="w-full h-full border-2 border-white opacity-50"
                          style={{
                            borderRadius: '50% 50% 50% 50% / 40% 40% 60% 60%',
                            background: 'rgba(255, 255, 255, 0.05)'
                          }}
                        ></div>

                        {/* 面部中线参考 */}
                        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-0.5 h-4/5 bg-white opacity-25"></div>

                        {/* 眼部参考线 */}
                        <div className="absolute top-1/3 left-1/4 right-1/4 h-0.5 bg-white opacity-25"></div>

                        {/* 左眼参考框 */}
                        <div className="absolute top-1/4 left-1/4 w-6 h-4 border border-white opacity-30 rounded-sm"></div>

                        {/* 右眼参考框 */}
                        <div className="absolute top-1/4 right-1/4 w-6 h-4 border border-white opacity-30 rounded-sm"></div>

                        {/* 鼻部参考区域 */}
                        <div className="absolute top-2/5 left-1/2 transform -translate-x-1/2 w-4 h-8 border border-white opacity-25 rounded-sm"></div>

                        {/* 嘴部参考框 */}
                        <div className="absolute bottom-1/4 left-1/2 transform -translate-x-1/2 w-8 h-3 border border-white opacity-30 rounded-sm"></div>
                      </div>
                    </div>

                    {/* 人脸识别关键点 */}
                    <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-1.5 h-1.5 bg-green-400 rounded-full"></div>
                    <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 w-1.5 h-1.5 bg-green-400 rounded-full"></div>
                    <div className="absolute left-4 top-2/5 transform -translate-y-1/2 w-1.5 h-1.5 bg-green-400 rounded-full"></div>
                    <div className="absolute right-4 top-2/5 transform -translate-y-1/2 w-1.5 h-1.5 bg-green-400 rounded-full"></div>

                    {/* 额外的面部关键点 */}
                    <div className="absolute top-1/4 left-1/4 w-1 h-1 bg-green-400 rounded-full opacity-75"></div>
                    <div className="absolute top-1/4 right-1/4 w-1 h-1 bg-green-400 rounded-full opacity-75"></div>
                    <div className="absolute bottom-1/4 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-green-400 rounded-full opacity-75"></div>

                    {/* 角落标记 - 类似人脸识别的角标 */}
                    <div className="absolute top-0 left-0 w-4 h-4 border-l-2 border-t-2 border-green-400"></div>
                    <div className="absolute top-0 right-0 w-4 h-4 border-r-2 border-t-2 border-green-400"></div>
                    <div className="absolute bottom-0 left-0 w-4 h-4 border-l-2 border-b-2 border-green-400"></div>
                    <div className="absolute bottom-0 right-0 w-4 h-4 border-r-2 border-b-2 border-green-400"></div>

                    {/* 提示文字 */}
                    <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 text-white text-center">
                      <p className="text-sm whitespace-nowrap">将面部对准此区域</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>



            {/* Camera controls - 移动端优化，大幅提高位置避免被底部导航栏遮挡 */}
            <div className="absolute bottom-20 sm:bottom-8 left-0 right-0 flex items-center justify-center space-x-6 sm:space-x-8 px-4" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
              <button
                onClick={switchCamera}
                disabled={!isActive}
                className={`p-4 sm:p-4 bg-black bg-opacity-50 backdrop-blur-sm rounded-full text-white transition-all duration-200 min-w-[56px] min-h-[56px] flex items-center justify-center shadow-2xl border-2 border-white border-opacity-30 ${
                  isActive ? 'hover:bg-opacity-70' : 'opacity-50 cursor-not-allowed'
                }`}
                title="切换相机"
              >
                <FlipHorizontal className="w-6 h-6 sm:w-6 sm:h-6" />
              </button>

              <button
                onClick={async () => {
                  console.log('🔍 面象拍照按钮点击状态检查:', {
                    isCapturing,
                    canTakeMorePhotos,
                    isActive,
                    error,
                    currentCount,
                    maxPhotos
                  })

                  if (!canTakeMorePhotos) {
                    console.error('❌ 已达到最大照片数量')
                    return
                  }

                  if (isCapturing) {
                    console.error('❌ 正在拍照中，请等待')
                    return
                  }

                  // 如果相机未激活，尝试重新启动
                  if (!isActive) {
                    console.log('🔄 相机未激活，尝试重新启动...')
                    await startCamera()
                    // 等待一小段时间让相机完全启动
                    await new Promise(resolve => setTimeout(resolve, 500))
                  }

                  console.log('✅ 开始拍照')
                  capturePhoto()
                }}
                disabled={isCapturing || !canTakeMorePhotos}
                className={`relative p-2 bg-white rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed min-w-[80px] min-h-[80px] sm:min-w-[88px] sm:min-h-[88px] flex items-center justify-center border-4 border-gray-300 ${
                  isActive && !isCapturing ? 'pulse-camera' : ''
                }`}
                title={
                  !canTakeMorePhotos ? '已达到最大照片数量' :
                  isCapturing ? '拍照中...' :
                  !isActive ? '点击启动相机并拍照' : '拍照'
                }
              >
                <div className="w-16 h-16 sm:w-18 sm:h-18 bg-white rounded-full border-4 border-gray-800 flex items-center justify-center">
                  <Camera className="w-8 h-8 sm:w-9 sm:h-9 text-gray-800" />
                </div>
              </button>
            </div>
          </>
        ) : (
          /* Photo preview */
          <div className="w-full h-full relative bg-black flex flex-col">
            {/* 图片容器 - 留出底部按钮空间，图片往上移动 */}
            <div className="flex-1 flex items-center justify-center p-4" style={{ paddingBottom: '100px' }}>
              <img
                src={capturedPhoto.dataUrl}
                alt="Captured face photo"
                className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
              />
            </div>

            {/* Action buttons - 更紧凑的设计 */}
            <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-95 p-3 flex justify-center space-x-3 z-50" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
              <button
                onClick={handleRetakePhoto}
                className="flex items-center space-x-2 px-4 py-2.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 active:scale-95 transition-all duration-200 text-sm font-medium shadow-lg"
              >
                <RotateCcw className="w-4 h-4" />
                <span>重拍</span>
              </button>
              <button
                onClick={handleConfirmPhoto}
                className="flex items-center space-x-2 px-5 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 active:scale-95 transition-all duration-200 text-sm font-medium shadow-lg"
              >
                <CheckCircle className="w-4 h-4" />
                <span>确认使用</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hidden canvas for photo capture */}
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Error message */}
      {error && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-red-600 text-white p-4 rounded-lg">
          <p>{error}</p>
          <button
            onClick={startCamera}
            className="mt-2 px-4 py-2 bg-red-700 rounded hover:bg-red-800 transition-colors"
          >
            重试
          </button>
        </div>
      )}
    </div>
  )
}

export default FaceCameraCapture
