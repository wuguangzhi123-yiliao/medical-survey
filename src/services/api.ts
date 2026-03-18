import { PlatformUtil } from '../utils/platform';

// API服务配置
const API_BASE_URL = PlatformUtil.getApiBaseUrl();
// 服务器 Origin（去掉末尾的 /api 用于拼接静态资源）
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

if (typeof window !== 'undefined') {
  console.log('[API] BASE_URL', API_BASE_URL);
}

// API响应类型
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  pagination?: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

// 问卷提交数据类型
export interface SurveySubmissionData {
  surveyId: string;
  responses: Record<string, any>;
  photos: Array<{
    id: string;
    questionId?: string;
    dataUrl: string;
    timestamp: number;
    blob?: Blob;
  }>;
  surveyNumber?: string; // 添加问卷编号字段
  metadata?: {
    userAgent?: string;
    completionTime?: number;
    deviceInfo?: string;
    ocrfileIds?: string[];
  };
}

// 问卷编号生成响应类型
export interface SurveyNumberData {
  surveyNumber: string;
  date: string;
  sequence: number;
}

// 问卷响应数据类型
export interface SurveyResponseData {
  _id: string;
  surveyId: string;
  submissionId: string;
  surveyNumber?: string; // 添加问卷编号字段
  responses: Record<string, any>;
  photos: Array<{
    id: string;
    questionId: string;
    filename: string;
    url: string;
    thumbnail?: string;
    size: number;
    uploadedAt: string;
  }>;
  status: 'draft' | 'submitted' | 'reviewed' | 'archived';
  createdAt: string;
  updatedAt: string;
  photoCount: number;
}

export interface OcrLabelItem {
  index: number;
  filename: string;
  url: string;
  results?: any[];
  rawText?: string;
  fields?: Record<string, any>;
  extras?: Record<string, any>;
}

export interface OcrPairItem {
  labelIndex: number;
  examCategory: string | null;
  barcodeId: string | null;
  labelUrl?: string;
}

export interface OcrParseResult {
  rawText: string;
  fields: Record<string, string>;
  extras?: Record<string, any>;
  lines?: string[];
  pairs?: OcrPairItem[];
  labels?: OcrLabelItem[];
  ocrFileId?: string;
  ocr?: {
    exitCode?: number | string;
    isErrored?: boolean;
    processingTime?: string;
  };
}

// 超时请求包装器
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeout = 30000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// HTTP请求工具函数
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;

  // 仅在有 JSON body 时设置 Content-Type，避免不必要的 CORS 预检
  const headers: Record<string, string> = { ...(options.headers as any) };
  const hasBody = options.body !== undefined && !(options.body instanceof FormData);
  if (hasBody) {
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  }

  const defaultOptions: RequestInit = {
    ...options,
    headers,
  };

  try {
    const response = await fetchWithTimeout(url, defaultOptions);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || errorData.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('请求超时，请检查网络连接后重试');
    }
    console.error('API请求失败:', {
      endpoint,
      url,
      options: {
        method: defaultOptions.method || 'GET',
        headers: defaultOptions.headers,
      },
      error,
    });
    throw error;
  }
}

// 问卷API服务
export const surveyApi = {
  // 生成问卷编号
  async generateNumber(): Promise<ApiResponse<SurveyNumberData>> {
    return apiRequest('/surveys/generate-number', {
      method: 'POST',
    });
  },

  // 提交问卷
  async submit(data: SurveySubmissionData): Promise<ApiResponse<{ submissionId: string; surveyNumber?: string; photoCount: number }>> {
    return apiRequest('/surveys', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // 获取问卷列表
  async getList(params: {
    page?: number;
    limit?: number;
    surveyId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {}): Promise<ApiResponse<SurveyResponseData[]>> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });

    const endpoint = `/surveys${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    return apiRequest(endpoint);
  },

  // 获取单个问卷详情
  async getById(id: string): Promise<ApiResponse<SurveyResponseData>> {
    return apiRequest(`/surveys/${id}`);
  },

  // 更新问卷状态
  async updateStatus(id: string, status: string, notes?: string): Promise<ApiResponse<SurveyResponseData>> {
    return apiRequest(`/surveys/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    });
  },

  // 删除问卷
  async delete(id: string): Promise<ApiResponse> {
    return apiRequest(`/surveys/${id}`, {
      method: 'DELETE',
    });
  },

  // 获取统计信息
  async getStats(): Promise<ApiResponse<{
    surveys: {
      totalSubmissions: number;
      totalPhotos: number;
      avgPhotosPerSubmission: number;
      latestSubmission: string | null;
      oldestSubmission: string | null;
    };
    photos: {
      totalPhotos: number;
      totalSize: number;
      avgSize: number;
      maxSize: number;
      minSize: number;
    };
    uploads: Array<{
      _id: { year: number; month: number; day: number };
      count: number;
      totalSize: number;
    }>;
  }>> {
    return apiRequest('/surveys/stats');
  },
};

// 照片API服务
export const photoApi = {
  // 上传照片
  async upload(
    files: File[],
    surveySubmissionId: string,
    questionId: string
  ): Promise<ApiResponse<Array<{
    id: string;
    filename: string;
    url: string;
    thumbnail?: string;
  }>>> {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('photos', file);
    });
    formData.append('surveySubmissionId', surveySubmissionId);
    formData.append('questionId', questionId);

    return apiRequest('/photos/upload', {
      method: 'POST',
      body: formData,
      headers: {}, // 让浏览器自动设置Content-Type
    });
  },

  // 获取照片列表
  async getList(params: {
    surveySubmissionId?: string;
    questionId?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {}): Promise<ApiResponse<Array<{
    id: string;
    questionId: string;
    filename: string;
    url: string;
    thumbnail?: string;
    size: number;
    uploadedAt: string;
  }>>> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });

    const endpoint = `/photos${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    return apiRequest(endpoint);
  },

  // 删除照片
  async delete(id: string, deleteFiles = false): Promise<ApiResponse> {
    return apiRequest(`/photos/${id}?deleteFiles=${deleteFiles}`, {
      method: 'DELETE',
    });
  },

  // 批量删除照片
  async batchDelete(ids: string[], deleteFiles = false): Promise<ApiResponse> {
    return apiRequest('/photos', {
      method: 'DELETE',
      body: JSON.stringify({ ids, deleteFiles }),
    });
  },
};

// OCR API 服务
export const ocrApi = {
  async extractFromImage(image: Blob, filename = 'image.jpg'): Promise<ApiResponse<OcrParseResult>> {
    const formData = new FormData();
    formData.append('image', image, filename);

    try {
      const response = await fetch(`${API_BASE_URL}/ocr/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('OCR 请求失败:', error);
      throw error;
    }
  },
};

// 管理后台API服务
export const adminApi = {
  // 获取仪表板数据
  async getDashboard(): Promise<ApiResponse<{
    overview: {
      surveys: {
        totalSubmissions: number;
        totalPhotos: number;
        avgPhotosPerSubmission: number;
        latestSubmission: string | null;
        oldestSubmission: string | null;
      };
      photos: {
        totalPhotos: number;
        totalSize: number;
        avgSize: number;
        maxSize: number;
        minSize: number;
      };
    };
    charts: {
      recentSubmissions: Array<{
        _id: { year: number; month: number; day: number };
        count: number;
        photoCount: number;
      }>;
      statusDistribution: Array<{
        _id: string;
        count: number;
      }>;
      photoTypeDistribution: Array<{
        _id: string;
        count: number;
        totalSize: number;
      }>;
    };
  }>> {
    return apiRequest('/admin/dashboard');
  },

  // 获取问卷列表（管理后台专用）
  async getSurveys(params: {
    page?: number;
    limit?: number;
    status?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {}): Promise<ApiResponse<SurveyResponseData[]>> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });

    const endpoint = `/admin/surveys${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    return apiRequest(endpoint);
  },

  // 获取问卷详情（管理后台专用）
  async getSurveyById(id: string): Promise<ApiResponse<SurveyResponseData & {
    detailedPhotos: Array<{
      id: string;
      questionId: string;
      filename: string;
      url: string;
      thumbnail?: string;
      size: number;
      uploadedAt: string;
      metadata: {
        width?: number;
        height?: number;
        format?: string;
      };
    }>;
  }>> {
    return apiRequest(`/admin/surveys/${id}`);
  },

  // 批量操作问卷
  async batchOperation(
    action: 'updateStatus' | 'delete' | 'addTags',
    ids: string[],
    data?: any
  ): Promise<ApiResponse> {
    return apiRequest('/admin/surveys/batch', {
      method: 'POST',
      body: JSON.stringify({ action, ids, data }),
    });
  },

  // 导出数据
  async export(params: {
    format?: 'json' | 'csv';
    startDate?: string;
    endDate?: string;
    status?: string;
  } = {}): Promise<Response> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });

    const url = `${API_BASE_URL}/admin/export${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    return fetch(url);
  },
};

// 健康检查
export const healthApi = {
  async check(): Promise<ApiResponse<{
    status: string;
    timestamp: string;
    uptime: number;
    environment: string;
  }>> {
    return apiRequest('/health');
  },
};

// 图像分割API
export const segmentationApi = {
  /**
   * 人脸分割
   * @param imageBlob - 图像Blob对象
   * @param options - 分割选项
   * @returns Promise<Blob> - 分割后的图像Blob
   */
  async segmentFace(
    imageBlob: Blob,
    options: {
      outputFormat?: 'png' | 'jpeg';
      quality?: number;
      threshold?: number; // 边缘检测阈值
      timeout?: number; // 超时时间（毫秒），默认 60 秒
      retries?: number; // 重试次数，默认 2 次
    } = {}
  ): Promise<Blob> {
    const formData = new FormData();
    formData.append('image', imageBlob);
    
    if (options.outputFormat) {
      formData.append('outputFormat', options.outputFormat);
    }
    if (options.quality) {
      formData.append('quality', options.quality.toString());
    }
    if (options.threshold) {
      formData.append('threshold', options.threshold.toString());
    }

    const url = `${API_BASE_URL}/segmentation/face`;
    const timeout = options.timeout || 60000; // 默认 60 秒
    const maxRetries = options.retries !== undefined ? options.retries : 2; // 默认重试 2 次
    
    let lastError: Error | null = null;
    
    // 重试机制
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🔍 人脸分割请求 (尝试 ${attempt + 1}/${maxRetries + 1})...`);
        
        // 使用 AbortController 实现超时控制
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
          const response = await fetch(url, {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          const blob = await response.blob();
          console.log(`✅ 人脸分割成功 (尝试 ${attempt + 1}/${maxRetries + 1})`);
          return blob;
          
        } catch (fetchError: any) {
          clearTimeout(timeoutId);
          
          if (fetchError.name === 'AbortError') {
            throw new Error(`请求超时 (${timeout}ms)`);
          }
          throw fetchError;
        }
        
      } catch (error: any) {
        lastError = error;
        console.warn(`⚠️ 人脸分割失败 (尝试 ${attempt + 1}/${maxRetries + 1}):`, error.message);
        
        // 最后一次尝试后不再等待
        if (attempt < maxRetries) {
          // 等待一段时间后重试（指数退避）
          const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
          console.log(`⏳ ${delay}ms 后重试...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // 所有尝试都失败
    throw new Error(`人脸分割失败 (已重试 ${maxRetries} 次): ${lastError?.message || '未知错误'}`);
  },

  /**
   * 舌头分割
   * @param imageBlob - 图像Blob对象
   * @param options - 分割选项
   * @returns Promise<Blob> - 分割后的图像Blob
   */
  async segmentTongue(
    imageBlob: Blob,
    options: {
      outputFormat?: 'png' | 'jpeg';
      quality?: number;
      timeout?: number; // 超时时间（毫秒），默认 60 秒
      retries?: number; // 重试次数，默认 2 次
    } = {}
  ): Promise<Blob> {
    const formData = new FormData();
    formData.append('image', imageBlob);
    
    if (options.outputFormat) {
      formData.append('outputFormat', options.outputFormat);
    }
    if (options.quality) {
      formData.append('quality', options.quality.toString());
    }

    const url = `${API_BASE_URL}/segmentation/tongue`;
    const timeout = options.timeout || 60000; // 默认 60 秒
    const maxRetries = options.retries !== undefined ? options.retries : 2; // 默认重试 2 次
    
    let lastError: Error | null = null;
    
    // 重试机制
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🔍 舌头分割请求 (尝试 ${attempt + 1}/${maxRetries + 1})...`);
        
        // 使用 AbortController 实现超时控制
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
          const response = await fetch(url, {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          const blob = await response.blob();
          console.log(`✅ 舌头分割成功 (尝试 ${attempt + 1}/${maxRetries + 1})`);
          return blob;
          
        } catch (fetchError: any) {
          clearTimeout(timeoutId);
          
          if (fetchError.name === 'AbortError') {
            throw new Error(`请求超时 (${timeout}ms)`);
          }
          throw fetchError;
        }
        
      } catch (error: any) {
        lastError = error;
        console.warn(`⚠️ 舌头分割失败 (尝试 ${attempt + 1}/${maxRetries + 1}):`, error.message);
        
        // 最后一次尝试后不再等待
        if (attempt < maxRetries) {
          // 等待一段时间后重试（指数退避）
          const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
          console.log(`⏳ ${delay}ms 后重试...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // 所有尝试都失败
    throw new Error(`舌头分割失败 (已重试 ${maxRetries} 次): ${lastError?.message || '未知错误'}`);
  },

  /**
   * 批量分割
   * @param imageBlobs - 图像Blob数组
   * @param type - 分割类型：'face' 或 'tongue'
   * @param options - 分割选项
   * @returns Promise<string[]> - 分割后的图像DataURL数组
   */
  async batchSegment(
    imageBlobs: Blob[],
    type: 'face' | 'tongue',
    options: {
      outputFormat?: 'png' | 'jpeg';
      quality?: number;
      removeBackground?: boolean;
    } = {}
  ): Promise<string[]> {
    const formData = new FormData();
    
    imageBlobs.forEach((blob, index) => {
      formData.append('images', blob, `image_${index}.jpg`);
    });
    
    formData.append('type', type);
    
    if (options.outputFormat) {
      formData.append('outputFormat', options.outputFormat);
    }
    if (options.quality) {
      formData.append('quality', options.quality.toString());
    }
    if (options.removeBackground !== undefined) {
      formData.append('removeBackground', options.removeBackground.toString());
    }

    const response = await apiRequest<{
      results: Array<{ index: number; data: string; size: number }>;
    }>('/segmentation/batch', {
      method: 'POST',
      body: formData,
      headers: {}, // 让浏览器自动设置Content-Type
    });

    if (!response.success || !response.data) {
      throw new Error('批量分割失败');
    }

    return response.data.results.map(r => r.data);
  },
};

export default {
  survey: surveyApi,
  photo: photoApi,
  admin: adminApi,
  health: healthApi,
  segmentation: segmentationApi,
  ocr: ocrApi,
};
