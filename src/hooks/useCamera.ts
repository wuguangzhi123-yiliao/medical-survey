import { useState, useRef, useCallback, useEffect } from 'react'
import { CameraState, PhotoData } from '../types/survey'

interface UseCameraOptions {
  facingMode?: 'user' | 'environment'
  width?: number
  height?: number
}

interface UseCameraReturn {
  videoRef: React.RefObject<HTMLVideoElement>
  canvasRef: React.RefObject<HTMLCanvasElement>
  cameraState: CameraState
  startCamera: () => Promise<void>
  stopCamera: () => void
  capturePhoto: () => Promise<PhotoData | null>
  switchCamera: () => Promise<void>
  hasMultipleCameras: boolean
}

export const useCamera = (options: UseCameraOptions = {}): UseCameraReturn => {
  const { facingMode = 'environment', width = 1280, height = 720 } = options
  
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  
  const [cameraState, setCameraState] = useState<CameraState>({
    isActive: false,
    hasPermission: false,
    error: null,
    stream: null,
  })
  
  const [currentFacingMode, setCurrentFacingMode] = useState<'user' | 'environment'>(facingMode)
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false)

  // Check for multiple cameras
  useEffect(() => {
    const checkCameras = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const videoDevices = devices.filter(device => device.kind === 'videoinput')
        setHasMultipleCameras(videoDevices.length > 1)
      } catch (error) {
        console.warn('Could not enumerate devices:', error)
      }
    }

    checkCameras()
  }, [])

  // Restart camera when facing mode changes
  useEffect(() => {
    if (cameraState.isActive) {
      startCamera()
    }
  }, [currentFacingMode])

  const stopCamera = useCallback(() => {
    if (cameraState.stream) {
      cameraState.stream.getTracks().forEach(track => track.stop())
    }

    // 清理video元素
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setCameraState(prev => ({
      ...prev,
      isActive: false,
      stream: null,
      error: null,
    }))
  }, [cameraState.stream])

  const startCamera = useCallback(async () => {
    try {
      setCameraState(prev => ({ ...prev, error: null, isActive: false }))

      // Stop existing stream
      if (cameraState.stream) {
        cameraState.stream.getTracks().forEach(track => track.stop())
      }

      // 清理video元素
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }

      // 等待一小段时间确保资源完全释放
      await new Promise(resolve => setTimeout(resolve, 100))

      // 检查是否支持getUserMedia
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('此浏览器不支持相机访问')
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: currentFacingMode,
          width: { ideal: width },
          height: { ideal: height },
        },
        audio: false,
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints)

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      setCameraState({
        isActive: true,
        hasPermission: true,
        error: null,
        stream,
      })
    } catch (error) {
      let errorMessage = '无法访问相机'

      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          errorMessage = '相机权限被拒绝。请允许相机访问并重试。'
        } else if (error.name === 'NotFoundError') {
          errorMessage = '此设备上未找到相机。'
        } else if (error.name === 'NotSupportedError') {
          errorMessage = '此浏览器不支持相机。'
        } else {
          errorMessage = error.message
        }
      }

      setCameraState(prev => ({
        ...prev,
        isActive: false,
        hasPermission: false,
        error: errorMessage,
        stream: null,
      }))
    }
  }, [currentFacingMode, width, height, cameraState.stream])

  const capturePhoto = useCallback(async (): Promise<PhotoData | null> => {
    if (!videoRef.current || !canvasRef.current || !cameraState.isActive) {
      return null
    }

    try {
      const video = videoRef.current
      const canvas = canvasRef.current
      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('无法获取画布上下文')
      }

      // Set canvas dimensions to match video
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      // Draw the video frame to canvas
      context.drawImage(video, 0, 0, canvas.width, canvas.height)

      // Convert to blob
      return new Promise((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8)
            const photoData: PhotoData = {
              id: `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              blob,
              dataUrl,
              timestamp: Date.now(),
            }
            resolve(photoData)
          } else {
            resolve(null)
          }
        }, 'image/jpeg', 0.8)
      })
    } catch (error) {
      console.error('Error capturing photo:', error)
      setCameraState(prev => ({
        ...prev,
        error: '拍照失败。请重试。',
      }))
      return null
    }
  }, [cameraState.isActive])

  const switchCamera = useCallback(async () => {
    if (!hasMultipleCameras || !cameraState.isActive) return

    const newFacingMode = currentFacingMode === 'user' ? 'environment' : 'user'
    setCurrentFacingMode(newFacingMode)

    // startCamera 会在 useEffect 中自动调用，因为 currentFacingMode 改变了
  }, [hasMultipleCameras, currentFacingMode, cameraState.isActive])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  return {
    videoRef,
    canvasRef,
    cameraState,
    startCamera,
    stopCamera,
    capturePhoto,
    switchCamera,
    hasMultipleCameras,
  }
}
