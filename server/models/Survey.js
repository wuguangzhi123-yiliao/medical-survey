const mongoose = require('mongoose');

// 照片数据模式
const PhotoSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true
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
    type: String
  },
  mimeType: {
    type: String,
    required: true
  },
  size: {
    type: Number,
    required: true
  },
  url: {
    type: String,
    required: true
  },
  thumbnail: {
    type: String // 缩略图URL
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  },
  metadata: {
    width: Number,
    height: Number,
    format: String
  }
});

// 问卷回答模式
const SurveyResponseSchema = new mongoose.Schema({
  surveyId: {
    type: String,
    required: true,
    index: true
  },
  submissionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  surveyNumber: {
    type: String,
    index: true,
    match: /^\d{11}$/, // YYYYMMDD + 3位数字格式
    sparse: true // 允许null值，用于向后兼容
  },
  responses: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  photos: [PhotoSchema],
  metadata: {
    userAgent: String,
    ipAddress: String,
    submissionTime: {
      type: Date,
      default: Date.now
    },
    completionTime: Number, // 完成时间（毫秒）
    deviceInfo: {
      type: String
    }
  },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'reviewed', 'archived'],
    default: 'submitted'
  },
  tags: [String], // 用于分类和搜索
  notes: String, // 管理员备注
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// 更新时间中间件
SurveyResponseSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// 索引优化
SurveyResponseSchema.index({ surveyId: 1, createdAt: -1 });
SurveyResponseSchema.index({ submissionId: 1 });
SurveyResponseSchema.index({ surveyNumber: 1 });
SurveyResponseSchema.index({ 'metadata.submissionTime': -1 });
SurveyResponseSchema.index({ status: 1 });

// 虚拟字段：照片数量
SurveyResponseSchema.virtual('photoCount').get(function() {
  return this.photos ? this.photos.length : 0;
});

// 虚拟字段：按问题分组的照片
SurveyResponseSchema.virtual('photosByQuestion').get(function() {
  if (!this.photos) return {};
  
  return this.photos.reduce((acc, photo) => {
    if (!acc[photo.questionId]) {
      acc[photo.questionId] = [];
    }
    acc[photo.questionId].push(photo);
    return acc;
  }, {});
});

// 实例方法：获取特定问题的照片
SurveyResponseSchema.methods.getPhotosByQuestion = function(questionId) {
  return this.photos.filter(photo => photo.questionId === questionId);
};

// 实例方法：添加照片
SurveyResponseSchema.methods.addPhoto = function(photoData) {
  this.photos.push(photoData);
  return this.save();
};

// 实例方法：删除照片
SurveyResponseSchema.methods.removePhoto = function(photoId) {
  this.photos = this.photos.filter(photo => photo.id !== photoId);
  return this.save();
};

// 静态方法：按日期范围查询
SurveyResponseSchema.statics.findByDateRange = function(startDate, endDate) {
  return this.find({
    createdAt: {
      $gte: startDate,
      $lte: endDate
    }
  }).sort({ createdAt: -1 });
};

// 静态方法：按问卷ID查询
SurveyResponseSchema.statics.findBySurveyId = function(surveyId) {
  return this.find({ surveyId }).sort({ createdAt: -1 });
};

// 静态方法：获取统计信息
SurveyResponseSchema.statics.getStats = function() {
  return this.aggregate([
    {
      $group: {
        _id: null,
        totalSubmissions: { $sum: 1 },
        totalPhotos: { $sum: { $size: '$photos' } },
        avgPhotosPerSubmission: { $avg: { $size: '$photos' } },
        latestSubmission: { $max: '$createdAt' },
        oldestSubmission: { $min: '$createdAt' }
      }
    }
  ]);
};

// JSON序列化时包含虚拟字段
SurveyResponseSchema.set('toJSON', { virtuals: true });
SurveyResponseSchema.set('toObject', { virtuals: true });

const SurveyResponse = mongoose.model('SurveyResponse', SurveyResponseSchema);

module.exports = SurveyResponse;
