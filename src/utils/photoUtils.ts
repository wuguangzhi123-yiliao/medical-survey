import { PhotoData } from '../types/survey'

export const createPhotoFromFile = async (file: File): Promise<PhotoData> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (event) => {
      if (event.target?.result) {
        const photoData: PhotoData = {
          id: `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          blob: file,
          dataUrl: event.target.result as string,
          timestamp: Date.now(),
        }
        resolve(photoData)
      } else {
        reject(new Error('Failed to read file'))
      }
    }
    
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

export const resizePhoto = async (
  photoData: PhotoData,
  maxWidth: number = 1200,
  maxHeight: number = 1200,
  quality: number = 0.8
): Promise<PhotoData> => {
  return new Promise((resolve) => {
    const img = new Image()
    
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      
      if (!ctx) {
        resolve(photoData) // Return original if canvas context not available
        return
      }
      
      // Calculate new dimensions
      let { width, height } = img
      
      if (width > height) {
        if (width > maxWidth) {
          height = (height * maxWidth) / width
          width = maxWidth
        }
      } else {
        if (height > maxHeight) {
          width = (width * maxHeight) / height
          height = maxHeight
        }
      }
      
      canvas.width = width
      canvas.height = height
      
      // Draw resized image
      ctx.drawImage(img, 0, 0, width, height)
      
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality)
            resolve({
              ...photoData,
              blob,
              dataUrl,
            })
          } else {
            resolve(photoData)
          }
        },
        'image/jpeg',
        quality
      )
    }
    
    img.src = photoData.dataUrl
  })
}

export const validatePhotoFile = (file: File): { valid: boolean; error?: string } => {
  const maxSize = 10 * 1024 * 1024 // 10MB
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: '请选择有效的图片文件（JPEG、PNG 或 WebP）',
    }
  }

  if (file.size > maxSize) {
    return {
      valid: false,
      error: '图片文件大小必须小于 10MB',
    }
  }

  return { valid: true }
}

export const downloadPhoto = (photoData: PhotoData, filename?: string) => {
  const link = document.createElement('a')
  link.href = photoData.dataUrl
  link.download = filename || `photo_${photoData.timestamp}.jpg`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export const getPhotoMetadata = (photoData: PhotoData) => {
  return new Promise<{
    width: number
    height: number
    size: number
    type: string
  }>((resolve) => {
    const img = new Image()
    
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        size: photoData.blob.size,
        type: photoData.blob.type,
      })
    }
    
    img.src = photoData.dataUrl
  })
}
