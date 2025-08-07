const mongoose = require('mongoose');

// 问卷编号计数器模式
const SurveyNumberSchema = new mongoose.Schema({
  date: {
    type: String,
    required: true,
    unique: true,
    index: true,
    match: /^\d{8}$/ // YYYYMMDD格式
  },
  counter: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
    max: 999 // 支持每天最多999个问卷
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// 更新时间中间件
SurveyNumberSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// 静态方法：生成下一个编号
SurveyNumberSchema.statics.generateNextNumber = async function() {
  try {
    // 获取当前日期（YYYYMMDD格式）
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}${month}${day}`;

    // 使用原子操作增加计数器
    const result = await this.findOneAndUpdate(
      { date: dateStr },
      { 
        $inc: { counter: 1 },
        $set: { updatedAt: new Date() }
      },
      { 
        new: true, 
        upsert: true, // 如果不存在则创建
        runValidators: true
      }
    );

    // 检查是否超过每日限制
    if (result.counter > 999) {
      throw new Error('今日问卷编号已达上限（999个），请联系管理员');
    }

    // 生成完整编号
    const sequence = String(result.counter).padStart(3, '0');
    const surveyNumber = `${dateStr}${sequence}`;

    return {
      surveyNumber,
      date: dateStr,
      sequence: result.counter
    };

  } catch (error) {
    console.error('生成问卷编号失败:', error);
    throw error;
  }
};

// 静态方法：获取今日统计
SurveyNumberSchema.statics.getTodayStats = async function() {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}${month}${day}`;

    const record = await this.findOne({ date: dateStr });
    
    return {
      date: dateStr,
      count: record ? record.counter : 0,
      remaining: record ? Math.max(0, 999 - record.counter) : 999
    };
  } catch (error) {
    console.error('获取今日统计失败:', error);
    throw error;
  }
};

// 静态方法：验证编号格式
SurveyNumberSchema.statics.validateNumber = function(surveyNumber) {
  if (!surveyNumber || typeof surveyNumber !== 'string') {
    return false;
  }

  // 检查格式：YYYYMMDD + 3位数字
  const pattern = /^(\d{4})(\d{2})(\d{2})(\d{3})$/;
  const match = surveyNumber.match(pattern);
  
  if (!match) {
    return false;
  }

  const [, year, month, day, sequence] = match;
  
  // 验证日期有效性
  const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  const isValidDate = date.getFullYear() == year && 
                     (date.getMonth() + 1) == month && 
                     date.getDate() == day;
  
  // 验证序号范围
  const seq = parseInt(sequence);
  const isValidSequence = seq >= 1 && seq <= 999;
  
  return isValidDate && isValidSequence;
};

module.exports = mongoose.model('SurveyNumber', SurveyNumberSchema);
