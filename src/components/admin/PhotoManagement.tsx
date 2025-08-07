import React, { useState, useEffect } from 'react'
import { 
  Camera, 
  Download, 
  Trash2, 
  Eye, 
  Grid, 
  List, 
  Search,
  Filter,
  Calendar,
  FileImage,
  HardDrive,
  Folder
} from 'lucide-react'
import { PhotoData } from '../../types/survey'
import { PhotoStats } from '../../types/admin'

interface PhotoWithMetadata extends PhotoData {
  surveyTitle: string
  submissionId: string
  submittedAt: string
  size: number
}

const PhotoManagement: React.FC = () => {
  const [photos, setPhotos] = useState<PhotoWithMetadata[]>([])
  const [filteredPhotos, setFilteredPhotos] = useState<PhotoWithMetadata[]>([])
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([])
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoWithMetadata | null>(null)
  const [stats, setStats] = useState<PhotoStats | null>(null)
  
  const [filters, setFilters] = useState({
    searchTerm: '',
    surveyType: 'all',
    dateRange: 'all',
    sortBy: 'date'
  })

  // 模拟数据加载
  useEffect(() => {
    const mockPhotos: PhotoWithMetadata[] = [
      {
        id: 'photo_001',
        questionId: 'q1',
        blob: new Blob(['mock image data'], { type: 'image/jpeg' }),
        timestamp: Date.now() - 86400000,
        surveyTitle: '客户满意度调查',
        submissionId: 'SUB20240121001',
        submittedAt: '2024-01-21 14:30:00',
        size: 1024 * 512 // 512KB
      },
      {
        id: 'photo_002',
        questionId: 'q2',
        blob: new Blob(['mock image data'], { type: 'image/png' }),
        timestamp: Date.now() - 82800000,
        surveyTitle: '产品使用反馈',
        submissionId: 'SUB20240121002',
        submittedAt: '2024-01-21 15:45:00',
        size: 1024 * 768 // 768KB
      },
      {
        id: 'photo_003',
        questionId: 'q1',
        blob: new Blob(['mock image data'], { type: 'image/jpeg' }),
        timestamp: Date.now() - 79200000,
        surveyTitle: '客户满意度调查',
        submissionId: 'SUB20240121003',
        submittedAt: '2024-01-21 16:20:00',
        size: 1024 * 256 // 256KB
      }
    ]
    
    setPhotos(mockPhotos)
    setFilteredPhotos(mockPhotos)

    // 模拟统计数据
    const mockStats: PhotoStats = {
      totalPhotos: mockPhotos.length,
      totalSize: mockPhotos.reduce((sum, photo) => sum + photo.size, 0),
      averageSize: mockPhotos.reduce((sum, photo) => sum + photo.size, 0) / mockPhotos.length,
      photosByType: {
        'image/jpeg': 2,
        'image/png': 1
      },
      photosByDate: {
        '2024-01-21': 3
      },
      storageByQuestion: {
        'q1': 1024 * 768,
        'q2': 1024 * 768
      }
    }
    setStats(mockStats)
  }, [])

  // 应用筛选
  useEffect(() => {
    let filtered = [...photos]

    // 搜索筛选
    if (filters.searchTerm) {
      filtered = filtered.filter(photo => 
        photo.surveyTitle.toLowerCase().includes(filters.searchTerm.toLowerCase()) ||
        photo.submissionId.toLowerCase().includes(filters.searchTerm.toLowerCase())
      )
    }

    // 问卷类型筛选
    if (filters.surveyType !== 'all') {
      filtered = filtered.filter(photo => photo.surveyTitle === filters.surveyType)
    }

    // 日期筛选
    if (filters.dateRange !== 'all') {
      const now = Date.now()
      const dayMs = 24 * 60 * 60 * 1000
      let cutoff = now
      
      switch (filters.dateRange) {
        case 'today':
          cutoff = now - dayMs
          break
        case 'week':
          cutoff = now - 7 * dayMs
          break
        case 'month':
          cutoff = now - 30 * dayMs
          break
      }
      
      filtered = filtered.filter(photo => photo.timestamp >= cutoff)
    }

    // 排序
    filtered.sort((a, b) => {
      switch (filters.sortBy) {
        case 'size':
          return b.size - a.size
        case 'title':
          return a.surveyTitle.localeCompare(b.surveyTitle)
        default:
          return b.timestamp - a.timestamp
      }
    })

    setFilteredPhotos(filtered)
  }, [photos, filters])

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const handleSelectPhoto = (id: string) => {
    setSelectedPhotos(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id)
        : [...prev, id]
    )
  }

  const handleSelectAll = () => {
    if (selectedPhotos.length === filteredPhotos.length) {
      setSelectedPhotos([])
    } else {
      setSelectedPhotos(filteredPhotos.map(photo => photo.id))
    }
  }

  const handleDownload = (photo: PhotoWithMetadata) => {
    const url = URL.createObjectURL(photo.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${photo.id}.${photo.blob.type.split('/')[1]}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleBatchDownload = () => {
    const photosToDownload = filteredPhotos.filter(photo => selectedPhotos.includes(photo.id))
    photosToDownload.forEach(photo => handleDownload(photo))
  }

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这张照片吗？')) {
      setPhotos(prev => prev.filter(photo => photo.id !== id))
      setSelectedPhotos(prev => prev.filter(item => item !== id))
    }
  }

  const handleBatchDelete = () => {
    if (confirm(`确定要删除选中的 ${selectedPhotos.length} 张照片吗？`)) {
      setPhotos(prev => prev.filter(photo => !selectedPhotos.includes(photo.id)))
      setSelectedPhotos([])
    }
  }

  const getPhotoUrl = (photo: PhotoWithMetadata) => {
    return URL.createObjectURL(photo.blob)
  }

  const surveyTypes = [...new Set(photos.map(photo => photo.surveyTitle))]

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">照片管理</h1>
          <p className="text-gray-600 mt-1">管理所有上传的照片文件</p>
        </div>
        
        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          {selectedPhotos.length > 0 && (
            <>
              <button
                onClick={handleBatchDownload}
                className="btn-outline flex items-center space-x-2 text-sm"
              >
                <Download className="w-4 h-4" />
                <span>批量下载</span>
              </button>
              
              <button
                onClick={handleBatchDelete}
                className="btn-outline text-red-600 border-red-300 hover:bg-red-50 flex items-center space-x-2 text-sm"
              >
                <Trash2 className="w-4 h-4" />
                <span>批量删除</span>
              </button>
            </>
          )}
          
          <div className="flex items-center border border-gray-300 rounded-lg">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 ${viewMode === 'grid' ? 'bg-primary-100 text-primary-600' : 'text-gray-400'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 ${viewMode === 'list' ? 'bg-primary-100 text-primary-600' : 'text-gray-400'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 统计信息 */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">总照片数</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalPhotos}</p>
              </div>
              <Camera className="w-8 h-8 text-blue-500" />
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">总存储大小</p>
                <p className="text-2xl font-bold text-gray-900">{formatBytes(stats.totalSize)}</p>
              </div>
              <HardDrive className="w-8 h-8 text-green-500" />
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">平均大小</p>
                <p className="text-2xl font-bold text-gray-900">{formatBytes(stats.averageSize)}</p>
              </div>
              <FileImage className="w-8 h-8 text-purple-500" />
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">问卷类型</p>
                <p className="text-2xl font-bold text-gray-900">{surveyTypes.length}</p>
              </div>
              <Folder className="w-8 h-8 text-orange-500" />
            </div>
          </div>
        </div>
      )}

      {/* 搜索和筛选 */}
      <div className="card">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
          {/* 搜索框 */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="搜索问卷标题或提交编号..."
              value={filters.searchTerm}
              onChange={(e) => setFilters(prev => ({ ...prev, searchTerm: e.target.value }))}
              className="input pl-10"
            />
          </div>

          {/* 筛选选项 */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={filters.surveyType}
              onChange={(e) => setFilters(prev => ({ ...prev, surveyType: e.target.value }))}
              className="input text-sm"
            >
              <option value="all">所有问卷</option>
              {surveyTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>

            <select
              value={filters.dateRange}
              onChange={(e) => setFilters(prev => ({ ...prev, dateRange: e.target.value }))}
              className="input text-sm"
            >
              <option value="all">所有时间</option>
              <option value="today">今天</option>
              <option value="week">最近一周</option>
              <option value="month">最近一月</option>
            </select>

            <select
              value={filters.sortBy}
              onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value }))}
              className="input text-sm"
            >
              <option value="date">按时间排序</option>
              <option value="size">按大小排序</option>
              <option value="title">按问卷排序</option>
            </select>

            {selectedPhotos.length > 0 && (
              <span className="text-sm text-gray-600">
                已选择 {selectedPhotos.length} 张照片
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 照片列表/网格 */}
      <div className="card">
        {/* 全选控制 */}
        <div className="flex items-center justify-between mb-4 pb-4 border-b">
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={selectedPhotos.length === filteredPhotos.length && filteredPhotos.length > 0}
              onChange={handleSelectAll}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm text-gray-600">
              显示 {filteredPhotos.length} 张照片
            </span>
          </div>
        </div>

        {viewMode === 'grid' ? (
          /* 网格视图 */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredPhotos.map((photo) => (
              <div key={photo.id} className="relative group">
                <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                  <img
                    src={getPhotoUrl(photo)}
                    alt={`Photo ${photo.id}`}
                    className="w-full h-full object-cover"
                  />
                  
                  {/* 选择框 */}
                  <div className="absolute top-2 left-2">
                    <input
                      type="checkbox"
                      checked={selectedPhotos.includes(photo.id)}
                      onChange={() => handleSelectPhoto(photo.id)}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                  </div>

                  {/* 操作按钮 */}
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="flex space-x-1">
                      <button
                        onClick={() => setSelectedPhoto(photo)}
                        className="p-1 bg-black bg-opacity-50 text-white rounded"
                        title="查看"
                      >
                        <Eye className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDownload(photo)}
                        className="p-1 bg-black bg-opacity-50 text-white rounded"
                        title="下载"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDelete(photo.id)}
                        className="p-1 bg-black bg-opacity-50 text-white rounded"
                        title="删除"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* 信息覆盖层 */}
                  <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-xs truncate">{photo.surveyTitle}</p>
                    <p className="text-xs text-gray-300">{formatBytes(photo.size)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* 列表视图 */
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedPhotos.length === filteredPhotos.length && filteredPhotos.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    预览
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    问卷信息
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    大小
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    上传时间
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredPhotos.map((photo) => (
                  <tr key={photo.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selectedPhotos.includes(photo.id)}
                        onChange={() => handleSelectPhoto(photo.id)}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                    </td>
                    
                    <td className="px-6 py-4">
                      <img
                        src={getPhotoUrl(photo)}
                        alt={`Photo ${photo.id}`}
                        className="w-12 h-12 object-cover rounded-lg"
                      />
                    </td>
                    
                    <td className="px-6 py-4">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {photo.surveyTitle}
                        </div>
                        <div className="text-sm text-gray-500">
                          {photo.submissionId}
                        </div>
                      </div>
                    </td>
                    
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {formatBytes(photo.size)}
                    </td>
                    
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-1 text-sm text-gray-900">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span>{photo.submittedAt}</span>
                      </div>
                    </td>
                    
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setSelectedPhoto(photo)}
                          className="text-blue-600 hover:text-blue-800"
                          title="查看"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        
                        <button
                          onClick={() => handleDownload(photo)}
                          className="text-green-600 hover:text-green-800"
                          title="下载"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        
                        <button
                          onClick={() => handleDelete(photo.id)}
                          className="text-red-600 hover:text-red-800"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filteredPhotos.length === 0 && (
          <div className="text-center py-12">
            <Camera className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">没有找到匹配的照片</p>
          </div>
        )}
      </div>

      {/* 照片预览弹窗 */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">照片预览</h3>
              <button
                onClick={() => setSelectedPhoto(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>
            
            <div className="p-4">
              <div className="flex flex-col lg:flex-row space-y-4 lg:space-y-0 lg:space-x-6">
                {/* 照片 */}
                <div className="flex-1">
                  <img
                    src={getPhotoUrl(selectedPhoto)}
                    alt={`Photo ${selectedPhoto.id}`}
                    className="w-full h-auto max-h-96 object-contain rounded-lg"
                  />
                </div>
                
                {/* 信息 */}
                <div className="lg:w-80 space-y-4">
                  <div>
                    <h4 className="font-medium text-gray-900">照片信息</h4>
                    <div className="mt-2 space-y-2 text-sm">
                      <div>
                        <span className="text-gray-600">ID:</span>
                        <span className="ml-2">{selectedPhoto.id}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">大小:</span>
                        <span className="ml-2">{formatBytes(selectedPhoto.size)}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">类型:</span>
                        <span className="ml-2">{selectedPhoto.blob.type}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">上传时间:</span>
                        <span className="ml-2">{selectedPhoto.submittedAt}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-gray-900">关联问卷</h4>
                    <div className="mt-2 space-y-2 text-sm">
                      <div>
                        <span className="text-gray-600">问卷标题:</span>
                        <span className="ml-2">{selectedPhoto.surveyTitle}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">提交编号:</span>
                        <span className="ml-2">{selectedPhoto.submissionId}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">问题ID:</span>
                        <span className="ml-2">{selectedPhoto.questionId}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleDownload(selectedPhoto)}
                      className="btn-primary flex items-center space-x-2 text-sm"
                    >
                      <Download className="w-4 h-4" />
                      <span>下载</span>
                    </button>
                    
                    <button
                      onClick={() => {
                        handleDelete(selectedPhoto.id)
                        setSelectedPhoto(null)
                      }}
                      className="btn-outline text-red-600 border-red-300 hover:bg-red-50 flex items-center space-x-2 text-sm"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>删除</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default PhotoManagement
