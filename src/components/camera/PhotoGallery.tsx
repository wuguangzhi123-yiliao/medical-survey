import React, { useState } from 'react'
import { Trash2, Download, Eye, Upload } from 'lucide-react'
import { PhotoData } from '../../types/survey'
import { downloadPhoto, createPhotoFromFile, validatePhotoFile } from '../../utils/photoUtils'

interface PhotoGalleryProps {
  photos: PhotoData[]
  onAddPhoto: (photo: PhotoData) => void
  onRemovePhoto: (photoId: string) => void
  maxPhotos?: number
  allowFileUpload?: boolean
  className?: string
}

const PhotoGallery: React.FC<PhotoGalleryProps> = ({
  photos,
  onAddPhoto,
  onRemovePhoto,
  maxPhotos = 10,
  allowFileUpload = true,
  className = '',
}) => {
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoData | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    console.log('📁 文件上传事件触发:', event.target.files)
    const files = event.target.files
    if (!files || files.length === 0) {
      console.log('⚠️ 没有选择文件')
      return
    }

    console.log(`📊 选择了 ${files.length} 个文件`)
    setUploadError(null)

    for (let i = 0; i < files.length && photos.length + i < maxPhotos; i++) {
      const file = files[i]
      console.log(`🔍 处理文件 ${i + 1}:`, file.name, file.type, file.size)

      const validation = validatePhotoFile(file)

      if (!validation.valid) {
        console.error('❌ 文件验证失败:', validation.error)
        setUploadError(validation.error || 'Invalid file')
        continue
      }

      try {
        console.log('🔄 开始处理图片文件...', {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type
        })
        const photoData = await createPhotoFromFile(file)
        console.log('✅ 图片处理成功:', {
          id: photoData.id,
          hasDataUrl: !!photoData.dataUrl,
          dataUrlLength: photoData.dataUrl.length,
          hasBlob: !!photoData.blob,
          timestamp: photoData.timestamp,
          questionId: photoData.questionId
        })
        console.log('📤 调用 onAddPhoto 回调')
        onAddPhoto(photoData)
      } catch (error) {
        console.error('❌ 图片处理失败:', error)
        setUploadError('Failed to process image file')
      }
    }

    // Reset input
    event.target.value = ''
    console.log('🔄 文件输入已重置')
  }

  const canAddMorePhotos = photos.length < maxPhotos

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Add photo buttons */}
      {canAddMorePhotos && (
        <div className="flex flex-wrap gap-2">
          {allowFileUpload && (
            <>
              {/* 上传照片按钮 */}
              <label
                className="btn-primary flex items-center space-x-2 cursor-pointer hover:bg-blue-600 transition-colors duration-200"
                onClick={() => console.log('🖱️ 上传按钮被点击')}
              >
                <Upload className="w-4 h-4" />
                <span>上传照片</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  onClick={(e) => {
                    console.log('🖱️ 文件输入被点击')
                    e.stopPropagation()
                  }}
                  className="hidden"
                  style={{ display: 'none' }}
                />
              </label>
            </>
          )}
        </div>
      )}

      {/* Upload error */}
      {uploadError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{uploadError}</p>
        </div>
      )}

      {/* 照片计数 */}
      {photos.length > 0 && (
        <div className="text-sm text-gray-600">
          {photos.length} / {maxPhotos} 张照片
          {!canAddMorePhotos && (
            <span className="ml-2 text-orange-600 font-medium">
              （已达上限）
            </span>
          )}
        </div>
      )}

      {/* Photo grid */}
      {photos.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {photos.map((photo) => (
            <div key={photo.id} className="group">
              {/* Tight wrapper sized to the thumbnail to ensure overlay anchors to the image corner */}
              <div className="relative inline-block">
                <img
                  src={photo.dataUrl}
                  alt={`Photo ${photo.id}`}
                  className="photo-thumbnail cursor-pointer hover:opacity-80 transition-opacity block"
                  onClick={() => setSelectedPhoto(photo)}
                />
                
                {/* Photo actions */}
                <div className="absolute top-1 right-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemovePhoto(photo.id)
                    }}
                    className="p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                    title="删除照片"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <Upload className="w-12 h-12 mx-auto mb-2 text-gray-300" />
          <p className="text-sm">还没有添加照片</p>
          {canAddMorePhotos && (
            <p className="text-xs mt-1">点击"上传照片"来添加图片</p>
          )}
        </div>
      )}

      {/* Photo preview modal */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
          <div className="relative max-w-4xl max-h-full p-4">
            <img
              src={selectedPhoto.dataUrl}
              alt="Photo preview"
              className="max-w-full max-h-full object-contain rounded-lg"
            />
            
            {/* Modal controls */}
            <div className="absolute top-4 right-4 flex space-x-2">
              <button
                type="button"
                onClick={() => downloadPhoto(selectedPhoto)}
                className="p-2 bg-white bg-opacity-20 backdrop-blur-sm rounded-full text-white hover:bg-opacity-30 transition-colors"
                title="下载照片"
              >
                <Download className="w-5 h-5" />
              </button>
              
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="p-2 bg-white bg-opacity-20 backdrop-blur-sm rounded-full text-white hover:bg-opacity-30 transition-colors"
                title="关闭预览"
              >
                <Eye className="w-5 h-5" />
              </button>
            </div>
            
            {/* Click outside to close */}
            <div
              className="absolute inset-0 -z-10"
              onClick={() => setSelectedPhoto(null)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default PhotoGallery
