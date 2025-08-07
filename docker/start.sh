#!/bin/bash

# 医疗问卷调查系统 Docker 启动脚本

set -e

echo "🏥 医疗问卷调查系统 Docker 部署脚本"
echo "=================================="

# 检查 Docker 是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker 未安装，请先安装 Docker"
    exit 1
fi

# 检查 Docker Compose 是否安装
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose 未安装，请先安装 Docker Compose"
    exit 1
fi

# 创建环境变量文件
if [ ! -f .env ]; then
    echo "📝 创建环境变量文件..."
    cp .env.docker .env
    echo "✅ 已创建 .env 文件，请根据需要修改配置"
fi

# 创建必要的目录
echo "📁 创建必要的目录..."
mkdir -p docker/ssl
mkdir -p uploads

# 构建和启动服务
echo "🔨 构建 Docker 镜像..."
docker-compose build --no-cache

echo "🚀 启动服务..."
docker-compose up -d

# 等待服务启动
echo "⏳ 等待服务启动..."
sleep 30

# 检查服务状态
echo "🔍 检查服务状态..."
docker-compose ps

# 检查应用健康状态
echo "🏥 检查应用健康状态..."
if curl -f http://localhost:5000/api/health > /dev/null 2>&1; then
    echo "✅ 应用服务运行正常"
else
    echo "❌ 应用服务可能未正常启动，请检查日志"
    docker-compose logs app
fi

# 检查数据库连接
echo "🗄️ 检查数据库连接..."
if docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
    echo "✅ 数据库连接正常"
else
    echo "❌ 数据库连接失败，请检查日志"
    docker-compose logs mongodb
fi

echo ""
echo "🎉 部署完成！"
echo "=================================="
echo "📱 应用地址: http://localhost:5000"
echo "🏥 健康检查: http://localhost:5000/api/health"
echo "🗄️ MongoDB: localhost:27017"
echo ""
echo "📋 常用命令:"
echo "  查看日志: docker-compose logs -f"
echo "  停止服务: docker-compose down"
echo "  重启服务: docker-compose restart"
echo "  查看状态: docker-compose ps"
echo ""
