const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

// 确保上传目录存在
const ensureUploadDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

// 本地存储配置
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_DIR || 'uploads';
    ensureUploadDir(uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // 生成唯一文件名
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    const filename = `photo-${uniqueSuffix}${extension}`;
    cb(null, filename);
  }
});

// 内存存储配置（用于处理base64数据）
const memoryStorage = multer.memoryStorage();

// 文件过滤器
const fileFilter = (req, file, cb) => {
  // 检查文件类型
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('只允许上传图片文件'), false);
  }
};

// 上传配置
const uploadConfig = {
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760, // 10MB
    files: 5 // 最多5个文件
  },
  fileFilter
};

// 本地文件上传中间件
const uploadLocal = multer({
  storage: localStorage,
  ...uploadConfig
});

// 内存上传中间件（用于base64处理）
const uploadMemory = multer({
  storage: memoryStorage,
  ...uploadConfig
});

// 处理base64图片数据
const processBase64Image = async (base64Data, filename) => {
  try {
    // 解析base64数据
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      throw new Error('无效的base64图片数据');
    }

    const mimeType = matches[1];
    const imageData = matches[2];
    const buffer = Buffer.from(imageData, 'base64');

    // 验证文件大小
    if (buffer.length > (parseInt(process.env.MAX_FILE_SIZE) || 10485760)) {
      throw new Error('文件大小超过限制');
    }

    // 验证图片类型
    if (!mimeType.startsWith('image/')) {
      throw new Error('只允许上传图片文件');
    }

    // 确保上传目录存在
    const uploadDir = process.env.UPLOAD_DIR || 'uploads';
    ensureUploadDir(uploadDir);

    // 生成文件路径
    const extension = mimeType.split('/')[1] || 'jpg';
    const finalFilename = filename || `photo-${Date.now()}-${Math.round(Math.random() * 1E9)}.${extension}`;
    const filePath = path.join(uploadDir, finalFilename);

    // 使用Sharp处理图片（优化质量和大小）
    await sharp(buffer)
      .jpeg({ quality: 85 }) // 压缩为JPEG格式，质量85%
      .toFile(filePath);

    // 生成缩略图
    const thumbnailFilename = finalFilename.replace(/(\.[^.]+)$/, '_thumb$1');
    const thumbnailPath = path.join(uploadDir, thumbnailFilename);
    
    await sharp(buffer)
      .resize(150, 150, { fit: 'cover' })
      .jpeg({ quality: 80 })
      .toFile(thumbnailPath);

    // 获取图片元数据
    const metadata = await sharp(buffer).metadata();

    return {
      filename: finalFilename,
      path: filePath,
      size: fs.statSync(filePath).size,
      mimeType: 'image/jpeg', // 统一转换为JPEG
      thumbnail: thumbnailFilename,
      metadata: {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format
      }
    };

  } catch (error) {
    console.error('处理base64图片失败:', error);
    throw error;
  }
};

// 清理临时文件
const cleanupTempFiles = (files) => {
  if (!files) return;
  
  const fileArray = Array.isArray(files) ? files : [files];
  fileArray.forEach(file => {
    if (file.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch (error) {
        console.error('清理临时文件失败:', error);
      }
    }
  });
};

// 删除文件和缩略图
const deletePhotoFiles = (filename) => {
  const uploadDir = process.env.UPLOAD_DIR || 'uploads';
  
  // 删除主文件
  const mainFilePath = path.join(uploadDir, filename);
  if (fs.existsSync(mainFilePath)) {
    try {
      fs.unlinkSync(mainFilePath);
      console.log('删除文件:', mainFilePath);
    } catch (error) {
      console.error('删除主文件失败:', error);
    }
  }
  
  // 删除缩略图
  const thumbnailFilename = filename.replace(/(\.[^.]+)$/, '_thumb$1');
  const thumbnailPath = path.join(uploadDir, thumbnailFilename);
  if (fs.existsSync(thumbnailPath)) {
    try {
      fs.unlinkSync(thumbnailPath);
      console.log('删除缩略图:', thumbnailPath);
    } catch (error) {
      console.error('删除缩略图失败:', error);
    }
  }
};

// 获取文件URL
const getFileUrl = (filename, req) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/${filename}`;
};

// 获取缩略图URL
const getThumbnailUrl = (filename, req) => {
  const thumbnailFilename = filename.replace(/(\.[^.]+)$/, '_thumb$1');
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/${thumbnailFilename}`;
};

// 验证图片文件
const validateImageFile = (file) => {
  // 检查文件类型
  if (!file.mimetype.startsWith('image/')) {
    throw new Error('只允许上传图片文件');
  }
  
  // 检查文件大小
  const maxSize = parseInt(process.env.MAX_FILE_SIZE) || 10485760; // 10MB
  if (file.size > maxSize) {
    throw new Error(`文件大小不能超过 ${Math.round(maxSize / 1024 / 1024)}MB`);
  }
  
  // 检查文件扩展名
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
  const extension = path.extname(file.originalname).toLowerCase();
  if (!allowedExtensions.includes(extension)) {
    throw new Error('不支持的文件格式');
  }
  
  return true;
};

// 获取存储统计信息
const getStorageStats = () => {
  const uploadDir = process.env.UPLOAD_DIR || 'uploads';
  
  if (!fs.existsSync(uploadDir)) {
    return {
      totalFiles: 0,
      totalSize: 0,
      diskUsage: '0 MB'
    };
  }
  
  const files = fs.readdirSync(uploadDir);
  let totalSize = 0;
  let fileCount = 0;
  
  files.forEach(file => {
    const filePath = path.join(uploadDir, file);
    try {
      const stats = fs.statSync(filePath);
      if (stats.isFile()) {
        totalSize += stats.size;
        fileCount++;
      }
    } catch (error) {
      console.error('读取文件统计失败:', error);
    }
  });
  
  return {
    totalFiles: fileCount,
    totalSize: totalSize,
    diskUsage: `${(totalSize / 1024 / 1024).toFixed(2)} MB`
  };
};

module.exports = {
  uploadLocal,
  uploadMemory,
  processBase64Image,
  cleanupTempFiles,
  deletePhotoFiles,
  getFileUrl,
  getThumbnailUrl,
  validateImageFile,
  getStorageStats,
  ensureUploadDir
};
