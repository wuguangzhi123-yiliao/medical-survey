const mongoose = require('mongoose');

// 独立的照片模型（用于照片管理）
const PhotoSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  surveySubmissionId: {
    type: String,
    required: true,
    index: true
  },
  questionId: {
    type: String,
    required: true,
    index: true
  },
  filename: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  mimeType: {
    type: String,
    required: true,
    enum: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  },
  size: {
    type: Number,
    required: true,
    min: 0,
    max: 10485760 // 10MB
  },
  url: {
    type: String,
    required: true
  },
  thumbnail: {
    type: String // 缩略图URL
  },
  metadata: {
    width: {
      type: Number,
      min: 1
    },
    height: {
      type: Number,
      min: 1
    },
    format: String,
    quality: Number,
    exif: mongoose.Schema.Types.Mixed // EXIF数据
  },
  storage: {
    type: {
      type: String,
      enum: ['local', 'cloudinary', 's3'],
      default: 'local'
    },
    path: String, // 本地存储路径
    cloudinaryId: String, // Cloudinary ID
    s3Key: String // S3 Key
  },
  status: {
    type: String,
    enum: ['uploading', 'processed', 'failed', 'deleted'],
    default: 'processed'
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  processedAt: Date,
  deletedAt: Date,
  tags: [String], // 用于分类
  description: String, // 照片描述
  isPublic: {
    type: Boolean,
    default: false
  }
});

// 索引优化
PhotoSchema.index({ surveySubmissionId: 1, questionId: 1 });
PhotoSchema.index({ uploadedAt: -1 });
PhotoSchema.index({ status: 1 });
PhotoSchema.index({ mimeType: 1 });

// 虚拟字段：文件大小（人类可读）
PhotoSchema.virtual('sizeFormatted').get(function() {
  const bytes = this.size;
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
});

// 虚拟字段：是否为图片
PhotoSchema.virtual('isImage').get(function() {
  return this.mimeType.startsWith('image/');
});

// 实例方法：生成缩略图URL
PhotoSchema.methods.getThumbnailUrl = function(width = 150, height = 150) {
  if (this.thumbnail) {
    return this.thumbnail;
  }
  
  // 根据存储类型生成缩略图URL
  switch (this.storage.type) {
    case 'cloudinary':
      return `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/w_${width},h_${height},c_fill/${this.storage.cloudinaryId}`;
    case 's3':
      // 如果使用S3，可能需要Lambda函数或其他服务来生成缩略图
      return this.url;
    default:
      // 本地存储，可以使用Sharp等库生成缩略图
      return this.url;
  }
};

// 实例方法：软删除
PhotoSchema.methods.softDelete = function() {
  this.status = 'deleted';
  this.deletedAt = new Date();
  return this.save();
};

// 静态方法：按问卷查询照片
PhotoSchema.statics.findBySurveySubmission = function(submissionId) {
  return this.find({ 
    surveySubmissionId: submissionId,
    status: { $ne: 'deleted' }
  }).sort({ uploadedAt: 1 });
};

// 静态方法：按问题查询照片
PhotoSchema.statics.findByQuestion = function(questionId) {
  return this.find({ 
    questionId,
    status: { $ne: 'deleted' }
  }).sort({ uploadedAt: -1 });
};

// 静态方法：获取存储统计
PhotoSchema.statics.getStorageStats = function() {
  return this.aggregate([
    {
      $match: { status: { $ne: 'deleted' } }
    },
    {
      $group: {
        _id: null,
        totalPhotos: { $sum: 1 },
        totalSize: { $sum: '$size' },
        avgSize: { $avg: '$size' },
        maxSize: { $max: '$size' },
        minSize: { $min: '$size' }
      }
    }
  ]);
};

// 静态方法：按日期统计
PhotoSchema.statics.getUploadStats = function(days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return this.aggregate([
    {
      $match: {
        uploadedAt: { $gte: startDate },
        status: { $ne: 'deleted' }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$uploadedAt' },
          month: { $month: '$uploadedAt' },
          day: { $dayOfMonth: '$uploadedAt' }
        },
        count: { $sum: 1 },
        totalSize: { $sum: '$size' }
      }
    },
    {
      $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 }
    }
  ]);
};

// 中间件：删除前清理文件
PhotoSchema.pre('remove', async function(next) {
  // 这里可以添加删除实际文件的逻辑
  console.log(`准备删除照片文件: ${this.filename}`);
  next();
});

// JSON序列化时包含虚拟字段
PhotoSchema.set('toJSON', { virtuals: true });
PhotoSchema.set('toObject', { virtuals: true });

const Photo = mongoose.model('Photo', PhotoSchema);

module.exports = Photo;
