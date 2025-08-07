const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const app = express();

// 中间件配置
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      connectSrc: ["'self'", "http://localhost:5000", "https://192.168.80.128", "http://192.168.80.128"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  }
}));
app.use(compression());
app.use(morgan('combined'));

// CORS配置 - 允许多个源
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:3001', // 添加端口3001
    'http://localhost:5000',
    'http://192.168.80.128',
    'https://192.168.80.128',
    'http://192.168.80.128:80',
    'https://192.168.80.128:443'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 200
}));

// 请求限制
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 每个IP最多100个请求
  message: {
    error: '请求过于频繁，请稍后再试'
  }
});
app.use('/api/', limiter);

// 解析JSON和URL编码数据
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件服务（用于照片访问）
app.use('/uploads', express.static('uploads'));

// 在生产环境中服务前端静态文件
if (process.env.NODE_ENV === 'production') {
  app.use(express.static('public'));
}

// 数据库连接
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://app_user:app_password@mongodb:27017/medical-survey';

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ MongoDB 连接成功');
  console.log('🔗 数据库URI:', MONGODB_URI.replace(/\/\/.*@/, '//***:***@'));
})
.catch((error) => {
  console.error('❌ MongoDB 连接失败:', error);
  process.exit(1);
});

// 监听数据库连接事件
mongoose.connection.on('error', (error) => {
  console.error('❌ MongoDB 连接错误:', error);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️ MongoDB 连接断开');
});

mongoose.connection.on('reconnected', () => {
  console.log('🔄 MongoDB 重新连接');
});

// 路由引入
const surveyRoutes = require('./routes/surveys');
const photoRoutes = require('./routes/photos');
const adminRoutes = require('./routes/admin');

// 健康检查端点
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// API路由
app.use('/api/surveys', surveyRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/admin', adminRoutes);

// 根路径
app.get('/', (req, res) => {
  res.json({
    message: '医疗问卷调查系统 API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      surveys: '/api/surveys',
      photos: '/api/photos',
      admin: '/api/admin'
    }
  });
});

// SPA 路由处理（生产环境）
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    // 如果是 API 请求，返回 404
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({
        error: '接口不存在',
        path: req.originalUrl
      });
    }
    // 否则返回前端应用
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });
} else {
  // 开发环境的 404 处理
  app.use('*', (req, res) => {
    res.status(404).json({
      error: '接口不存在',
      path: req.originalUrl
    });
  });
}

// 全局错误处理
app.use((error, req, res, next) => {
  console.error('❌ 服务器错误:', error);
  
  // 如果是 MongoDB 错误
  if (error.name === 'MongoError' || error.name === 'MongooseError') {
    return res.status(500).json({
      error: '数据库操作失败',
      message: process.env.NODE_ENV === 'development' ? error.message : '请稍后重试'
    });
  }
  
  // 如果是验证错误
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: '数据验证失败',
      details: Object.values(error.errors).map(err => err.message)
    });
  }
  
  // 其他错误
  res.status(500).json({
    error: '服务器内部错误',
    message: process.env.NODE_ENV === 'development' ? error.message : '请稍后重试'
  });
});

// 启动服务器
const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 服务器运行在端口 ${PORT}`);
  console.log(`🌐 访问地址: http://localhost:${PORT}`);
  console.log(`📊 健康检查: http://localhost:${PORT}/api/health`);
  console.log(`🔧 环境: ${process.env.NODE_ENV || 'development'}`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('收到 SIGTERM 信号，正在关闭服务器...');
  mongoose.connection.close(() => {
    console.log('MongoDB 连接已关闭');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('收到 SIGINT 信号，正在关闭服务器...');
  mongoose.connection.close(() => {
    console.log('MongoDB 连接已关闭');
    process.exit(0);
  });
});
