const express = require('express');
const router = express.Router();
const SurveyResponse = require('../models/Survey');
const Photo = require('../models/Photo');
const { generateFileSafeIdentifier } = require('../utils/surveyIdentifier');

// 获取管理后台仪表板数据
router.get('/dashboard', async (req, res) => {
  try {
    // 获取基本统计
    const [surveyStats, photoStats] = await Promise.all([
      SurveyResponse.getStats(),
      Photo.getStorageStats()
    ]);

    // 获取最近7天的提交统计
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentSubmissions = await SurveyResponse.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          count: { $sum: 1 },
          photoCount: { $sum: { $size: '$photos' } }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 }
      }
    ]);

    // 获取问卷状态分布
    const statusDistribution = await SurveyResponse.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // 获取照片类型分布
    const photoTypeDistribution = await Photo.aggregate([
      {
        $match: { status: { $ne: 'deleted' } }
      },
      {
        $group: {
          _id: '$questionId',
          count: { $sum: 1 },
          totalSize: { $sum: '$size' }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        overview: {
          surveys: surveyStats[0] || {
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
          }
        },
        charts: {
          recentSubmissions,
          statusDistribution,
          photoTypeDistribution
        }
      }
    });

  } catch (error) {
    console.error('获取仪表板数据失败:', error);
    res.status(500).json({
      error: '获取仪表板数据失败',
      message: error.message
    });
  }
});

// 获取问卷列表（管理后台专用）
router.get('/surveys', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      startDate,
      endDate,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // 构建查询条件
    const query = {};
    
    if (status && status !== 'all') {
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

    // 搜索功能
    if (search) {
      query.$or = [
        { surveyNumber: { $regex: search, $options: 'i' } },
        { submissionId: { $regex: search, $options: 'i' } },
        { 'metadata.ipAddress': { $regex: search, $options: 'i' } },
        { notes: { $regex: search, $options: 'i' } }
      ];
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
        .limit(limitNum),
        // 移除 .select('-responses') 以包含用户回答数据
      SurveyResponse.countDocuments(query)
    ]);

    // 计算分页信息
    const totalPages = Math.ceil(total / limitNum);

    res.json({
      success: true,
      data: surveys,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: limitNum,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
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

// 获取问卷详情（管理后台专用）
router.get('/surveys/:id', async (req, res) => {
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

    // 获取相关的独立照片记录（用于更详细的照片管理）
    const photos = await Photo.find({
      surveySubmissionId: survey.submissionId,
      status: { $ne: 'deleted' }
    }).sort({ uploadedAt: 1 });

    res.json({
      success: true,
      data: {
        ...survey.toObject(),
        detailedPhotos: photos
      }
    });

  } catch (error) {
    console.error('获取问卷详情失败:', error);
    res.status(500).json({
      error: '获取问卷详情失败',
      message: error.message
    });
  }
});

// 批量操作问卷
router.post('/surveys/batch', async (req, res) => {
  try {
    const { action, ids, data = {} } = req.body;

    if (!action || !ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        error: '请提供操作类型和问卷ID列表'
      });
    }

    let result;

    switch (action) {
      case 'updateStatus':
        if (!data.status) {
          return res.status(400).json({
            error: '请提供新的状态'
          });
        }
        
        result = await SurveyResponse.updateMany(
          { submissionId: { $in: ids } },
          { 
            status: data.status,
            notes: data.notes || undefined,
            updatedAt: new Date()
          }
        );
        break;

      case 'delete':
        // 获取要删除的问卷
        const surveysToDelete = await SurveyResponse.find({
          submissionId: { $in: ids }
        });

        // 删除相关照片文件
        const fs = require('fs');
        const path = require('path');
        
        for (const survey of surveysToDelete) {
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
        }

        // 删除独立的Photo记录
        await Photo.deleteMany({ surveySubmissionId: { $in: ids } });

        // 删除问卷记录
        result = await SurveyResponse.deleteMany({
          submissionId: { $in: ids }
        });
        break;

      case 'addTags':
        if (!data.tags || !Array.isArray(data.tags)) {
          return res.status(400).json({
            error: '请提供标签列表'
          });
        }
        
        result = await SurveyResponse.updateMany(
          { submissionId: { $in: ids } },
          { 
            $addToSet: { tags: { $each: data.tags } },
            updatedAt: new Date()
          }
        );
        break;

      default:
        return res.status(400).json({
          error: '不支持的操作类型'
        });
    }

    res.json({
      success: true,
      message: `批量操作完成，影响 ${result.modifiedCount || result.deletedCount} 条记录`,
      data: result
    });

  } catch (error) {
    console.error('批量操作失败:', error);
    res.status(500).json({
      error: '批量操作失败',
      message: error.message
    });
  }
});

// 导出数据
router.get('/export', async (req, res) => {
  try {
    const { format = 'json', startDate, endDate, status } = req.query;

    // 构建查询条件
    const query = {};
    
    if (status && status !== 'all') {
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

    const surveys = await SurveyResponse.find(query).sort({ createdAt: -1 });

    if (format === 'csv') {
      // 生成CSV格式
      const csv = require('csv-stringify');
      
      const records = surveys.map(survey => ({
        submissionId: survey.submissionId,
        surveyId: survey.surveyId,
        status: survey.status,
        photoCount: survey.photos.length,
        submittedAt: survey.createdAt.toISOString(),
        ipAddress: survey.metadata?.ipAddress || '',
        userAgent: survey.metadata?.userAgent || '',
        notes: survey.notes || ''
      }));

      csv(records, { header: true }, (err, output) => {
        if (err) {
          throw err;
        }
        
        const timestamp = new Date();
        const filename = generateFileSafeIdentifier('问卷调查导出', 'export', timestamp);

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
        res.send(output);
      });
    } else {
      // 默认JSON格式
      const timestamp = new Date();
      const filename = generateFileSafeIdentifier('问卷调查导出', 'export', timestamp);

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      res.json({
        exportedAt: timestamp.toISOString(),
        totalRecords: surveys.length,
        data: surveys
      });
    }

  } catch (error) {
    console.error('导出数据失败:', error);
    res.status(500).json({
      error: '导出数据失败',
      message: error.message
    });
  }
});

module.exports = router;
