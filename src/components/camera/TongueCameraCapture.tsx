import React, { useState, useRef, useEffect } from 'react'
import { Camera, X, RotateCcw, FlipHorizontal, CheckCircle } from 'lucide-react'
import { PhotoData } from '../../types/survey'

interface TongueCameraCaptureProps {
  onCapture: (photo: PhotoData) => void
  onClose: () => void
  maxPhotos?: number
  currentCount?: number
}

const TongueCameraCapture: React.FC<TongueCameraCaptureProps> = ({
  onCapture,
  onClose,
  maxPhotos = 10,
  currentCount = 0
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const guideFrameRef = useRef<HTMLDivElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [isActive, setIsActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment')

  const [capturedPhoto, setCapturedPhoto] = useState<PhotoData | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)

  useEffect(() => {
    startCamera()
    return () => {
      stopCamera()
    }
  }, [facingMode])

  // 全局错误处理
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error('未处理的Promise错误:', event.reason)
      if (event.reason?.message?.includes('Could not establish connection')) {
        console.log('🔧 检测到连接错误，可能是浏览器扩展冲突')
        // 不显示错误给用户，因为这通常是浏览器扩展问题
        event.preventDefault()
      }
    }

    window.addEventListener('unhandledrejection', handleUnhandledRejection)

    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [])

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
    console.log('📸 capturePhoto 函数被调用')

    if (!videoRef.current) {
      console.error('❌ videoRef.current 为空')
      setError('视频元素未找到')
      return
    }

    if (!canvasRef.current) {
      console.error('❌ canvasRef.current 为空')
      setError('画布元素未找到')
      return
    }

    console.log('✅ 视频和画布元素检查通过')
    setIsCapturing(true)

    try {
      const video = videoRef.current
      const canvas = canvasRef.current
      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('无法获取画布上下文')
      }

      // 检查视频是否有有效的尺寸
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        throw new Error('视频流无效或未加载')
      }

      console.log('✅ 视频尺寸检查通过:', {
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight
      })

      // 🎯 精确获取椭圆引导框的位置和尺寸进行截取
      console.log('📸 开始获取舌象椭圆引导框的实际位置...')

      if (!guideFrameRef.current) {
        console.error('❌ 引导框元素未找到')
        setError('引导框元素未找到')
        return
      }

      const videoElement = video.getBoundingClientRect()
      const guideFrameElement = guideFrameRef.current.getBoundingClientRect()
      const videoWidth = video.videoWidth
      const videoHeight = video.videoHeight

      console.log('📏 元素位置信息:', {
        videoWidth,
        videoHeight,
        videoElement: {
          x: videoElement.x,
          y: videoElement.y,
          width: videoElement.width,
          height: videoElement.height
        },
        guideFrameElement: {
          x: guideFrameElement.x,
          y: guideFrameElement.y,
          width: guideFrameElement.width,
          height: guideFrameElement.height
        }
      })

      // 计算视频元素与实际视频的缩放比例
      const scaleX = videoWidth / videoElement.width
      const scaleY = videoHeight / videoElement.height

      console.log('📊 缩放比例:', { scaleX, scaleY })

      // 🎯 椭圆引导框的精确参数（基于SVG定义）
      // 椭圆中心: cx="140", cy="130"
      // 椭圆半径: rx="95", ry="115"
      // SVG viewBox: "0 0 280 400"
      const svgWidth = 280
      const svgHeight = 400
      const ellipseCx = 140
      const ellipseCy = 130
      const ellipseRx = 95
      const ellipseRy = 115

      // 计算椭圆边界框在SVG中的位置
      const ellipseSvgX = ellipseCx - ellipseRx  // 45
      const ellipseSvgY = ellipseCy - ellipseRy  // 15
      const ellipseSvgWidth = 2 * ellipseRx      // 190
      const ellipseSvgHeight = 2 * ellipseRy     // 230

      // 计算椭圆在引导框中的相对位置（0-1范围）
      const ellipseRelativeX = ellipseSvgX / svgWidth
      const ellipseRelativeY = ellipseSvgY / svgHeight
      const ellipseRelativeWidth = ellipseSvgWidth / svgWidth
      const ellipseRelativeHeight = ellipseSvgHeight / svgHeight

      // 计算椭圆在屏幕上的实际位置
      const ellipseScreenX = guideFrameElement.x + (ellipseRelativeX * guideFrameElement.width)
      const ellipseScreenY = guideFrameElement.y + (ellipseRelativeY * guideFrameElement.height)
      const ellipseScreenWidth = ellipseRelativeWidth * guideFrameElement.width
      const ellipseScreenHeight = ellipseRelativeHeight * guideFrameElement.height

      // 转换为视频坐标系
      const ellipseVideoX = (ellipseScreenX - videoElement.x) * scaleX
      const ellipseVideoY = (ellipseScreenY - videoElement.y) * scaleY
      const ellipseVideoWidth = ellipseScreenWidth * scaleX
      const ellipseVideoHeight = ellipseScreenHeight * scaleY

      // 确保截取区域在视频边界内
      const finalCropX = Math.max(0, Math.min(ellipseVideoX, videoWidth))
      const finalCropY = Math.max(0, Math.min(ellipseVideoY, videoHeight))
      const finalCropWidth = Math.min(ellipseVideoWidth, videoWidth - finalCropX)
      const finalCropHeight = Math.min(ellipseVideoHeight, videoHeight - finalCropY)

      const cropRegion = {
        x: finalCropX,
        y: finalCropY,
        width: finalCropWidth,
        height: finalCropHeight
      }

      console.log('✂️ 椭圆截取区域:', {
        svgEllipse: { x: ellipseSvgX, y: ellipseSvgY, width: ellipseSvgWidth, height: ellipseSvgHeight },
        screenEllipse: { x: ellipseScreenX, y: ellipseScreenY, width: ellipseScreenWidth, height: ellipseScreenHeight },
        videoEllipse: { x: ellipseVideoX, y: ellipseVideoY, width: ellipseVideoWidth, height: ellipseVideoHeight },
        finalCrop: cropRegion
      })

      // 🎯 设置canvas尺寸为椭圆区域
      canvas.width = finalCropWidth
      canvas.height = finalCropHeight

      // 清除canvas
      context.clearRect(0, 0, finalCropWidth, finalCropHeight)

      // 🎯 只绘制椭圆引导框区域内的视频内容
      context.drawImage(
        video,
        cropRegion.x, cropRegion.y, cropRegion.width, cropRegion.height, // 源区域（椭圆精确位置）
        0, 0, cropRegion.width, cropRegion.height // 目标区域（整个canvas）
      )

      // 🎯 应用椭圆形遮罩，确保只显示椭圆内的内容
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

      console.log('✅ 舌象椭圆内容截取完成:', {
        cropRegion,
        canvasSize: { width: canvas.width, height: canvas.height },
        ellipseMask: { centerX: finalCropWidth / 2, centerY: finalCropHeight / 2, radiusX: finalCropWidth / 2, radiusY: finalCropHeight / 2 }
      })



      // Convert to blob with error handling
      try {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9)

        canvas.toBlob((blob) => {
          try {
            if (blob) {
              console.log('📸 TongueCameraCapture: 生成照片数据', {
                blobSize: blob.size,
                dataUrlLength: dataUrl.length,
                dataUrlPrefix: dataUrl.substring(0, 100) + '...',
                canvasWidth: canvas.width,
                canvasHeight: canvas.height
              })

              const photo: PhotoData = {
                id: `tongue_photo_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
                blob,
                dataUrl,
                timestamp: Date.now(),
              }
              setCapturedPhoto(photo)
            } else {
              console.error('❌ Blob 生成失败')
              setError('照片生成失败，请重试')
            }
          } catch (blobError) {
            console.error('❌ Blob 处理错误:', blobError)
            setError('照片处理失败，请重试')
          }
        }, 'image/jpeg', 0.9)
      } catch (canvasError) {
        console.error('❌ Canvas 转换错误:', canvasError)
        setError('图像转换失败，请重试')
      }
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
        <h3 className="text-lg font-semibold">舌象拍摄</h3>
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
        {!capturedPhoto ? (
          <>
            {/* Video stream - 显示完整视频内容，不进行裁剪 */}
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              playsInline
              muted
            />



            {/* Overlay guide frame - 最大化显示，适配手机浏览器 */}
            <div className="absolute inset-0 flex items-center justify-center" style={{ marginTop: '-5%' }}>
              <div className="relative w-full h-full flex items-center justify-center">
                {/* Tongue guide frame - 最大化尺寸 */}
                <div className="relative flex items-center justify-center">
                  {/* 舌象轮廓 SVG - 最大化尺寸，适配手机浏览器，确保不超出屏幕 */}
                  <div
                    ref={guideFrameRef}
                    className="relative w-[95vw] h-[70vh] max-w-[800px] max-h-[900px] min-w-[350px] min-h-[400px] sm:w-[90vw] sm:h-[75vh] md:w-[80vw] md:h-[80vh] lg:w-[70vw] lg:h-[75vh]"
                    style={{
                      maxHeight: 'calc(100vh - 180px)', // 确保不被底部按钮遮挡
                      maxWidth: 'calc(100vw - 20px)' // 确保不超出屏幕宽度
                    }}
                  >
                    <svg
                      viewBox="0 0 280 400"
                      className="w-full h-full"
                      style={{ filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.3))' }}
                    >
                      {/* 外层圆形轮廓 - 移到最上面并进一步放大 */}
                      <circle
                        cx="140"
                        cy="120"
                        r="135"
                        fill="none"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="4"
                        strokeDasharray="10,5"
                        className="animate-pulse"
                      />

                      {/* 舌头椭圆轮廓 - 移到最上面并进一步放大 */}
                      <ellipse
                        cx="140"
                        cy="130"
                        rx="95"
                        ry="115"
                        fill="rgba(255,255,255,0.05)"
                        stroke="rgba(255,255,255,0.8)"
                        strokeWidth="3"
                      />

                      {/* 舌头分区线 - 水平线 - 移到最上面并适应更大椭圆 */}
                      <line
                        x1="65"
                        y1="75"
                        x2="215"
                        y2="75"
                        stroke="rgba(255,255,255,0.6)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      <line
                        x1="50"
                        y1="115"
                        x2="230"
                        y2="115"
                        stroke="rgba(255,255,255,0.6)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      <line
                        x1="55"
                        y1="155"
                        x2="225"
                        y2="155"
                        stroke="rgba(255,255,255,0.6)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      <line
                        x1="75"
                        y1="195"
                        x2="205"
                        y2="195"
                        stroke="rgba(255,255,255,0.6)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      {/* 舌头中线 - 移到最上面并调整适应更大椭圆 */}
                      <line
                        x1="140"
                        y1="35"
                        x2="140"
                        y2="225"
                        stroke="rgba(255,255,255,0.7)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      {/* 绿色定位标记点 - 移到最上面并调整位置 */}
                      <circle cx="140" cy="15" r="5" fill="#10B981" className="animate-pulse" />
                      <circle cx="25" cy="130" r="5" fill="#10B981" className="animate-pulse" />
                      <circle cx="255" cy="130" r="5" fill="#10B981" className="animate-pulse" />
                      <circle cx="140" cy="245" r="5" fill="#10B981" className="animate-pulse" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>





            {/* Camera controls - 移动端优化，大幅提高位置避免被底部导航栏遮挡 */}
            <div className="absolute bottom-16 sm:bottom-6 left-0 right-0 flex items-center justify-center space-x-6 sm:space-x-8 px-4" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 15px)' }}>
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
                  console.log('🔍 拍照按钮点击状态检查:', {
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

              {/* 调试：强制拍照按钮 */}
              {error && (
                <button
                  onClick={() => {
                    console.log('🔧 强制拍照尝试')
                    capturePhoto()
                  }}
                  className="p-3 bg-red-500 text-white rounded-full text-sm font-medium"
                  title="强制拍照（调试用）"
                >
                  强制拍照
                </button>
              )}
            </div>
          </>
        ) : (
          /* Photo preview */
          <div className="w-full h-full relative bg-black flex flex-col">
            {/* 图片容器 - 留出底部按钮空间，图片往上移动 */}
            <div className="flex-1 flex items-center justify-center p-4" style={{ paddingBottom: '100px' }}>
              <img
                src={capturedPhoto.dataUrl}
                alt="Captured tongue photo"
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
                className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:scale-95 transition-all duration-200 text-sm font-medium shadow-lg"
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

export default TongueCameraCapture
