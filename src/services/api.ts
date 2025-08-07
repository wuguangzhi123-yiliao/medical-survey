// API服务配置
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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
    questionId: string;
    dataUrl: string;
    timestamp: number;
    blob?: Blob;
  }>;
  surveyNumber?: string; // 添加问卷编号字段
  metadata?: {
    userAgent?: string;
    completionTime?: number;
    deviceInfo?: string;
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

// HTTP请求工具函数
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultOptions: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  };

  try {
    const response = await fetch(url, defaultOptions);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || errorData.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API请求失败:', error);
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

export default {
  survey: surveyApi,
  photo: photoApi,
  admin: adminApi,
  health: healthApi,
};
