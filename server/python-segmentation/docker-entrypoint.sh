#!/bin/bash
# Docker 容器启动脚本

set -e

echo "=========================================="
echo "医疗问卷调查系统 - 后端服务"
echo "=========================================="

# 等待 MongoDB 就绪
echo "⏳ 等待 MongoDB 服务就绪..."
timeout=60
elapsed=0
while ! python -c "import pymongo; pymongo.MongoClient('${MONGODB_URI}', serverSelectionTimeoutMS=2000).admin.command('ping')" 2>/dev/null; do
    if [ $elapsed -ge $timeout ]; then
        echo "❌ MongoDB 连接超时"
        exit 1
    fi
    echo "   等待 MongoDB... ($elapsed/$timeout 秒)"
    sleep 2
    elapsed=$((elapsed + 2))
done
echo "✅ MongoDB 连接成功"

# 检查模型文件
MODEL_FILE="/app/models/face_parsing.farl.celebm.main_ema_181500_jit.pt"
if [ ! -f "$MODEL_FILE" ]; then
    echo "⚠️  FARL 模型文件未找到，系统将在首次请求时自动下载"
else
    MODEL_SIZE=$(du -h "$MODEL_FILE" | cut -f1)
    echo "✅ FARL 模型文件已就绪 (大小: $MODEL_SIZE)"
fi

# 创建必要的目录
mkdir -p /app/uploads /app/static /app/templates

# 显示配置信息
echo "=========================================="
echo "环境配置："
echo "  - MongoDB URI: ${MONGODB_URI}"
echo "  - 管理员用户: ${ADMIN_USERNAME}"
echo "  - Flask 环境: ${FLASK_ENV}"
echo "=========================================="

# 启动 Flask 应用
echo "🚀 启动 Flask 应用..."
exec python app.py

