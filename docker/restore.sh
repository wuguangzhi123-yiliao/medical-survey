#!/bin/bash

# 医疗问卷调查系统数据恢复脚本

set -e

# 检查参数
if [ $# -eq 0 ]; then
    echo "❌ 请提供备份名称"
    echo "用法: $0 <backup-name>"
    echo ""
    echo "可用备份:"
    ls -1 ./backups/medical-survey-backup-*-info.txt 2>/dev/null | sed 's/.*medical-survey-backup-\(.*\)-info.txt/  \1/' || echo "  无可用备份"
    exit 1
fi

BACKUP_NAME="medical-survey-backup-$1"
BACKUP_DIR="./backups"

echo "🔄 医疗问卷调查系统数据恢复"
echo "================================"
echo "📅 恢复时间: $(date)"
echo "📦 备份名称: $BACKUP_NAME"

# 检查备份文件是否存在
if [ ! -f "$BACKUP_DIR/$BACKUP_NAME-info.txt" ]; then
    echo "❌ 备份文件不存在: $BACKUP_DIR/$BACKUP_NAME-info.txt"
    exit 1
fi

# 显示备份信息
echo "📋 备份信息:"
cat "$BACKUP_DIR/$BACKUP_NAME-info.txt"
echo ""

# 确认恢复
read -p "⚠️ 这将覆盖当前数据，是否继续？(y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ 恢复已取消"
    exit 1
fi

# 停止服务
echo "🛑 停止当前服务..."
docker-compose down

# 恢复配置文件
if [ -f "$BACKUP_DIR/$BACKUP_NAME-config.tar.gz" ]; then
    echo "⚙️ 恢复配置文件..."
    tar -xzf "$BACKUP_DIR/$BACKUP_NAME-config.tar.gz"
    echo "✅ 配置文件恢复完成"
else
    echo "⚠️ 配置文件备份不存在，跳过"
fi

# 启动数据库服务
echo "🗄️ 启动数据库服务..."
docker-compose up -d mongodb

# 等待数据库启动
echo "⏳ 等待数据库启动..."
sleep 30

# 检查数据库是否就绪
for i in {1..30}; do
    if docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
        echo "✅ 数据库已就绪"
        break
    fi
    if [ $i -eq 30 ]; then
        echo "❌ 数据库启动超时"
        exit 1
    fi
    echo "  等待数据库启动... ($i/30)"
    sleep 2
done

# 恢复数据库
if [ -f "$BACKUP_DIR/$BACKUP_NAME-db.tar.gz" ]; then
    echo "🗄️ 恢复数据库..."
    
    # 复制备份文件到容器
    docker cp "$BACKUP_DIR/$BACKUP_NAME-db.tar.gz" "$(docker-compose ps -q mongodb):/tmp/"
    
    # 解压备份文件
    docker-compose exec -T mongodb tar -xzf "/tmp/$BACKUP_NAME-db.tar.gz" -C "/tmp"
    
    # 删除现有数据库
    docker-compose exec -T mongodb mongosh --eval "
        db = db.getSiblingDB('medical-survey');
        db.dropDatabase();
    " > /dev/null 2>&1 || true
    
    # 恢复数据库
    docker-compose exec -T mongodb mongorestore \
        --uri="mongodb://app_user:app_password@localhost:27017/medical-survey" \
        "/tmp/backup-$(echo $1 | cut -d'_' -f1-2)/medical-survey"
    
    # 清理临时文件
    docker-compose exec -T mongodb rm -rf "/tmp/$BACKUP_NAME-db.tar.gz" "/tmp/backup-"*
    
    echo "✅ 数据库恢复完成"
else
    echo "⚠️ 数据库备份不存在，跳过"
fi

# 启动应用服务
echo "🚀 启动应用服务..."
docker-compose up -d app

# 等待应用启动
echo "⏳ 等待应用启动..."
sleep 20

# 恢复上传文件
if [ -f "$BACKUP_DIR/$BACKUP_NAME-uploads.tar.gz" ]; then
    echo "📸 恢复上传文件..."
    
    # 复制备份文件到容器
    docker cp "$BACKUP_DIR/$BACKUP_NAME-uploads.tar.gz" "$(docker-compose ps -q app):/tmp/"
    
    # 解压上传文件
    docker-compose exec -T app tar -xzf "/tmp/$BACKUP_NAME-uploads.tar.gz" -C "/"
    
    # 设置权限
    docker-compose exec -T app chown -R nodejs:nodejs /app/uploads
    
    # 清理临时文件
    docker-compose exec -T app rm -f "/tmp/$BACKUP_NAME-uploads.tar.gz"
    
    echo "✅ 上传文件恢复完成"
else
    echo "⚠️ 上传文件备份不存在，跳过"
fi

# 启动所有服务
echo "🚀 启动所有服务..."
docker-compose up -d

# 等待服务完全启动
echo "⏳ 等待服务完全启动..."
sleep 30

# 验证恢复
echo "🔍 验证恢复结果..."

# 检查应用健康状态
if curl -f http://localhost:5000/api/health > /dev/null 2>&1; then
    echo "✅ 应用服务运行正常"
else
    echo "❌ 应用服务可能未正常启动"
    docker-compose logs app
fi

# 检查数据库连接
if docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
    echo "✅ 数据库连接正常"
else
    echo "❌ 数据库连接失败"
    docker-compose logs mongodb
fi

# 显示服务状态
echo ""
echo "📊 服务状态:"
docker-compose ps

echo ""
echo "🎉 恢复完成！"
echo "================================"
echo "📱 应用地址: http://localhost:5000"
echo "🏥 健康检查: http://localhost:5000/api/health"
echo ""
echo "如果遇到问题，请检查日志:"
echo "  docker-compose logs -f"
echo ""
