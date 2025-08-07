const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const Photo = require('../models/Photo');

// 配置multer用于文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_DIR || 'uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, `photo-${uniqueSuffix}${extension}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760, // 10MB
    files: 10 // 最多10个文件
  },
  fileFilter: (req, file, cb) => {
    // 只允许图片文件
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'), false);
    }
  }
});

// 上传照片
router.post('/upload', upload.array('photos', 10), async (req, res) => {
  try {
    const { surveySubmissionId, questionId } = req.body;

    if (!surveySubmissionId || !questionId) {
      return res.status(400).json({
        error: '缺少必需参数',
        details: 'surveySubmissionId和questionId是必需的'
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: '没有上传文件'
      });
    }

    const uploadedPhotos = [];

    for (const file of req.files) {
      try {
        // 使用Sharp获取图片元数据
        const metadata = await sharp(file.path).metadata();

        // 生成缩略图
        const thumbnailPath = file.path.replace(/(\.[^.]+)$/, '_thumb$1');
        await sharp(file.path)
          .resize(150, 150, { fit: 'cover' })
          .jpeg({ quality: 80 })
          .toFile(thumbnailPath);

        // 创建照片记录
        const photo = new Photo({
          id: `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          surveySubmissionId,
          questionId,
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          url: `/uploads/${file.filename}`,
          thumbnail: `/uploads/${path.basename(thumbnailPath)}`,
          metadata: {
            width: metadata.width,
            height: metadata.height,
            format: metadata.format
          },
          storage: {
            type: 'local',
            path: file.path
          }
        });

        await photo.save();
        uploadedPhotos.push(photo);

      } catch (photoError) {
        console.error('处理照片失败:', photoError);
        // 删除已上传的文件
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      }
    }

    res.status(201).json({
      success: true,
      message: `成功上传 ${uploadedPhotos.length} 张照片`,
      data: uploadedPhotos
    });

  } catch (error) {
    console.error('照片上传失败:', error);
    
    // 清理已上传的文件
    if (req.files) {
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }

    res.status(500).json({
      error: '照片上传失败',
      message: error.message
    });
  }
});

// 获取照片列表
router.get('/', async (req, res) => {
  try {
    const {
      surveySubmissionId,
      questionId,
      page = 1,
      limit = 20,
      sortBy = 'uploadedAt',
      sortOrder = 'desc'
    } = req.query;

    // 构建查询条件
    const query = { status: { $ne: 'deleted' } };
    
    if (surveySubmissionId) {
      query.surveySubmissionId = surveySubmissionId;
    }
    
    if (questionId) {
      query.questionId = questionId;
    }

    // 分页参数
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const limitNum = parseInt(limit);

    // 排序
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // 查询数据
    const [photos, total] = await Promise.all([
      Photo.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNum),
      Photo.countDocuments(query)
    ]);

    // 计算分页信息
    const totalPages = Math.ceil(total / limitNum);

    res.json({
      success: true,
      data: photos,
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
    console.error('获取照片列表失败:', error);
    res.status(500).json({
      error: '获取照片列表失败',
      message: error.message
    });
  }
});

// 获取单张照片详情
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const photo = await Photo.findOne({ 
      id: id,
      status: { $ne: 'deleted' }
    });
    
    if (!photo) {
      return res.status(404).json({
        error: '照片不存在'
      });
    }

    res.json({
      success: true,
      data: photo
    });

  } catch (error) {
    console.error('获取照片详情失败:', error);
    res.status(500).json({
      error: '获取照片详情失败',
      message: error.message
    });
  }
});

// 删除照片
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const photo = await Photo.findOne({ id: id });
    
    if (!photo) {
      return res.status(404).json({
        error: '照片不存在'
      });
    }

    // 软删除
    await photo.softDelete();

    // 可选：删除实际文件
    const deleteFiles = req.query.deleteFiles === 'true';
    if (deleteFiles) {
      try {
        if (photo.storage.path && fs.existsSync(photo.storage.path)) {
          fs.unlinkSync(photo.storage.path);
        }
        
        // 删除缩略图
        if (photo.thumbnail) {
          const thumbnailPath = path.join(
            process.env.UPLOAD_DIR || 'uploads',
            path.basename(photo.thumbnail)
          );
          if (fs.existsSync(thumbnailPath)) {
            fs.unlinkSync(thumbnailPath);
          }
        }
      } catch (fileError) {
        console.error('删除文件失败:', fileError);
      }
    }

    res.json({
      success: true,
      message: '照片删除成功'
    });

  } catch (error) {
    console.error('删除照片失败:', error);
    res.status(500).json({
      error: '删除照片失败',
      message: error.message
    });
  }
});

// 批量删除照片
router.delete('/', async (req, res) => {
  try {
    const { ids, deleteFiles = false } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        error: '请提供要删除的照片ID列表'
      });
    }

    const photos = await Photo.find({ id: { $in: ids } });
    
    if (photos.length === 0) {
      return res.status(404).json({
        error: '没有找到要删除的照片'
      });
    }

    // 批量软删除
    await Photo.updateMany(
      { id: { $in: ids } },
      { 
        status: 'deleted',
        deletedAt: new Date()
      }
    );

    // 可选：删除实际文件
    if (deleteFiles) {
      for (const photo of photos) {
        try {
          if (photo.storage.path && fs.existsSync(photo.storage.path)) {
            fs.unlinkSync(photo.storage.path);
          }
          
          if (photo.thumbnail) {
            const thumbnailPath = path.join(
              process.env.UPLOAD_DIR || 'uploads',
              path.basename(photo.thumbnail)
            );
            if (fs.existsSync(thumbnailPath)) {
              fs.unlinkSync(thumbnailPath);
            }
          }
        } catch (fileError) {
          console.error('删除文件失败:', fileError);
        }
      }
    }

    res.json({
      success: true,
      message: `成功删除 ${photos.length} 张照片`
    });

  } catch (error) {
    console.error('批量删除照片失败:', error);
    res.status(500).json({
      error: '批量删除照片失败',
      message: error.message
    });
  }
});

module.exports = router;
