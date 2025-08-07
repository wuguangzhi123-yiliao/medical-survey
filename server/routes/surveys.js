const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const SurveyResponse = require('../models/Survey');
const Photo = require('../models/Photo');
const SurveyNumber = require('../models/SurveyNumber');
const {
  generateUniqueSubmissionId,
  getSurveyTitleFromId,
  generateFileSafeIdentifier
} = require('../utils/surveyIdentifier');

// 问卷必填字段定义
const REQUIRED_FIELDS = {
  'sample-survey': [
    'patient-name',
    'age',
    'gender',
    'medical-history',
    'current-symptoms',
    'additional-notes'  // 新增必填字段
  ],
  'medical-survey-001': [
    'patient-name',
    'age',
    'gender',
    'medical-history',
    'current-symptoms',
    'additional-notes'  // 新增必填字段
  ]
};

// 验证必填字段函数
function validateRequiredFields(surveyId, responses) {
  const requiredFields = REQUIRED_FIELDS[surveyId] || [];
  const missingFields = [];

  for (const field of requiredFields) {
    const value = responses[field];

    // 检查字段是否存在且不为空
    if (!value || (typeof value === 'string' && value.trim().length === 0)) {
      missingFields.push(field);
    }
  }

  return {
    isValid: missingFields.length === 0,
    missingFields
  };
}

// 生成问卷编号
router.post('/generate-number', async (req, res) => {
  try {
    console.log('🔢 收到编号生成请求');

    // 生成新的问卷编号
    const result = await SurveyNumber.generateNextNumber();

    console.log('✅ 编号生成成功:', result);

    res.status(200).json({
      success: true,
      data: result,
      message: '编号生成成功'
    });

  } catch (error) {
    console.error('❌ 编号生成失败:', error);

    // 根据错误类型返回不同的状态码
    if (error.message.includes('已达上限')) {
      res.status(429).json({
        success: false,
        error: '编号生成失败',
        message: error.message
      });
    } else {
      res.status(500).json({
        success: false,
        error: '编号生成失败',
        message: '系统繁忙，请稍后重试'
      });
    }
  }
});

// 提交问卷
router.post('/', async (req, res) => {
  try {
    const { surveyId, responses, photos = [], metadata = {}, surveyNumber } = req.body;

    // 验证必需字段
    if (!surveyId || !responses) {
      return res.status(400).json({
        error: '缺少必需字段',
        details: 'surveyId和responses是必需的'
      });
    }

    // 验证问卷必填字段
    const validation = validateRequiredFields(surveyId, responses);
    if (!validation.isValid) {
      return res.status(400).json({
        error: '必填字段验证失败',
        details: `以下字段为必填项：${validation.missingFields.join(', ')}`,
        missingFields: validation.missingFields
      });
    }

    // 验证问卷编号（如果提供）
    if (surveyNumber && !SurveyNumber.validateNumber(surveyNumber)) {
      return res.status(400).json({
        error: '问卷编号格式无效',
        details: '问卷编号必须是11位数字（YYYYMMDD + 3位序号）'
      });
    }

    // 生成基于姓名的动态提交ID
    const uuid = uuidv4();
    const surveyTitle = getSurveyTitleFromId(surveyId);
    const submissionId = generateUniqueSubmissionId(surveyTitle, surveyId, uuid, responses);

    // 处理照片数据
    const processedPhotos = [];
    for (const photo of photos) {
      if (photo.dataUrl && photo.id && photo.questionId) {
        try {
          // 解析base64数据
          const matches = photo.dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
          if (matches && matches.length === 3) {
            const mimeType = matches[1];
            const base64Data = matches[2];
            const buffer = Buffer.from(base64Data, 'base64');
            
            // 生成基于姓名的文件名
            const timestamp = Date.now();
            const extension = mimeType.split('/')[1] || 'jpg';
            const safeIdentifier = generateFileSafeIdentifier(surveyTitle, surveyId, new Date(), responses);
            const filename = `${safeIdentifier}_${photo.id}_${timestamp}.${extension}`;
            
            // 保存到文件系统（这里简化处理，实际应用中可能需要更复杂的存储逻辑）
            const fs = require('fs');
            const path = require('path');
            const uploadDir = process.env.UPLOAD_DIR || 'uploads';
            
            // 确保上传目录存在
            if (!fs.existsSync(uploadDir)) {
              fs.mkdirSync(uploadDir, { recursive: true });
            }
            
            const filePath = path.join(uploadDir, filename);
            fs.writeFileSync(filePath, buffer);
            
            // 构建照片数据
            const photoData = {
              id: photo.id,
              questionId: photo.questionId,
              filename: filename,
              originalName: `photo_${photo.id}`,
              mimeType: mimeType,
              size: buffer.length,
              url: `/uploads/${filename}`,
              uploadedAt: new Date(),
              metadata: {
                width: photo.width || null,
                height: photo.height || null,
                format: extension
              }
            };
            
            processedPhotos.push(photoData);
            
            // 同时保存到独立的Photo集合
            const photoDoc = new Photo({
              ...photoData,
              surveySubmissionId: submissionId,
              storage: {
                type: 'local',
                path: filePath
              }
            });
            await photoDoc.save();
            
          }
        } catch (photoError) {
          console.error('处理照片失败:', photoError);
          // 继续处理其他照片，不中断整个提交过程
        }
      }
    }

    // 创建问卷回答记录
    const surveyResponse = new SurveyResponse({
      surveyId,
      submissionId,
      surveyNumber, // 添加问卷编号
      responses,
      photos: processedPhotos,
      metadata: {
        ...metadata,
        submissionTime: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    await surveyResponse.save();

    res.status(201).json({
      success: true,
      submissionId,
      surveyNumber,
      message: '问卷提交成功',
      data: {
        id: surveyResponse._id,
        submissionId,
        surveyNumber,
        photoCount: processedPhotos.length,
        submittedAt: surveyResponse.createdAt
      }
    });

  } catch (error) {
    console.error('问卷提交失败:', error);
    res.status(500).json({
      error: '问卷提交失败',
      message: error.message
    });
  }
});

// 获取问卷列表
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      surveyId,
      status,
      startDate,
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // 构建查询条件
    const query = {};
    
    if (surveyId) {
      query.surveyId = surveyId;
    }
    
    if (status) {
      query.status = status;
    }
    
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        query.createdAt.$lte = new Date(endDate);
      }
    }

    // 分页参数
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const limitNum = parseInt(limit);

    // 排序
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // 查询数据
    const [surveys, total] = await Promise.all([
      SurveyResponse.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .select('-responses'), // 不返回详细回答，只返回基本信息
      SurveyResponse.countDocuments(query)
    ]);

    // 计算分页信息
    const totalPages = Math.ceil(total / limitNum);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    res.json({
      success: true,
      data: surveys,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: limitNum,
        hasNextPage,
        hasPrevPage
      }
    });

  } catch (error) {
    console.error('获取问卷列表失败:', error);
    res.status(500).json({
      error: '获取问卷列表失败',
      message: error.message
    });
  }
});

// 获取单个问卷详情
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // 支持通过MongoDB _id或submissionId查询
    const query = id.length === 24 ? { _id: id } : { submissionId: id };
    
    const survey = await SurveyResponse.findOne(query);
    
    if (!survey) {
      return res.status(404).json({
        error: '问卷不存在',
        message: '未找到指定的问卷记录'
      });
    }

    res.json({
      success: true,
      data: survey
    });

  } catch (error) {
    console.error('获取问卷详情失败:', error);
    res.status(500).json({
      error: '获取问卷详情失败',
      message: error.message
    });
  }
});

// 更新问卷状态
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    if (!status) {
      return res.status(400).json({
        error: '缺少状态参数'
      });
    }

    const query = id.length === 24 ? { _id: id } : { submissionId: id };
    
    const updateData = { status };
    if (notes !== undefined) {
      updateData.notes = notes;
    }

    const survey = await SurveyResponse.findOneAndUpdate(
      query,
      updateData,
      { new: true }
    );

    if (!survey) {
      return res.status(404).json({
        error: '问卷不存在'
      });
    }

    res.json({
      success: true,
      data: survey,
      message: '状态更新成功'
    });

  } catch (error) {
    console.error('更新问卷状态失败:', error);
    res.status(500).json({
      error: '更新问卷状态失败',
      message: error.message
    });
  }
});

// 删除问卷
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = id.length === 24 ? { _id: id } : { submissionId: id };
    
    const survey = await SurveyResponse.findOne(query);
    
    if (!survey) {
      return res.status(404).json({
        error: '问卷不存在'
      });
    }

    // 删除相关照片文件
    const fs = require('fs');
    const path = require('path');
    
    for (const photo of survey.photos) {
      try {
        const filePath = path.join(process.env.UPLOAD_DIR || 'uploads', photo.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (fileError) {
        console.error('删除照片文件失败:', fileError);
      }
    }

    // 删除独立的Photo记录
    await Photo.deleteMany({ surveySubmissionId: survey.submissionId });

    // 删除问卷记录
    await SurveyResponse.findOneAndDelete(query);

    res.json({
      success: true,
      message: '问卷删除成功'
    });

  } catch (error) {
    console.error('删除问卷失败:', error);
    res.status(500).json({
      error: '删除问卷失败',
      message: error.message
    });
  }
});

// 获取问卷统计信息
router.get('/stats', async (req, res) => {
  try {
    const stats = await SurveyResponse.getStats();

    // 获取照片统计
    const photoStats = await Photo.getStorageStats();

    // 获取最近30天的上传统计
    const uploadStats = await Photo.getUploadStats(30);

    res.json({
      success: true,
      data: {
        surveys: stats[0] || {
          totalSubmissions: 0,
          totalPhotos: 0,
          avgPhotosPerSubmission: 0,
          latestSubmission: null,
          oldestSubmission: null
        },
        photos: photoStats[0] || {
          totalPhotos: 0,
          totalSize: 0,
          avgSize: 0,
          maxSize: 0,
          minSize: 0
        },
        uploads: uploadStats
      }
    });

  } catch (error) {
    console.error('获取统计信息失败:', error);
    res.status(500).json({
      error: '获取统计信息失败',
      message: error.message
    });
  }
});

module.exports = router;
