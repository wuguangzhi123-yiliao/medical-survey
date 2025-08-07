#!/bin/bash

# 医疗问卷调查系统数据备份脚本

set -e

# 配置
BACKUP_DIR="./backups"
DATE=$(date +"%Y%m%d_%H%M%S")
BACKUP_NAME="medical-survey-backup-$DATE"

echo "🗄️ 医疗问卷调查系统数据备份"
echo "================================"

# 创建备份目录
mkdir -p "$BACKUP_DIR"

echo "📅 备份时间: $(date)"
echo "📁 备份目录: $BACKUP_DIR/$BACKUP_NAME"

# 检查服务是否运行
if ! docker-compose ps | grep -q "Up"; then
    echo "❌ Docker 服务未运行，请先启动服务"
    exit 1
fi

# 备份数据库
echo "🗄️ 备份 MongoDB 数据库..."
docker-compose exec -T mongodb mongodump \
    --uri="mongodb://app_user:app_password@localhost:27017/medical-survey" \
    --out="/tmp/backup-$DATE"

# 从容器复制备份文件
echo "📦 导出备份文件..."
docker-compose exec -T mongodb tar -czf "/tmp/$BACKUP_NAME-db.tar.gz" -C "/tmp" "backup-$DATE"
docker cp "$(docker-compose ps -q mongodb):/tmp/$BACKUP_NAME-db.tar.gz" "$BACKUP_DIR/"

# 备份上传文件
echo "📸 备份上传文件..."
if docker-compose exec -T app test -d uploads; then
    docker-compose exec -T app tar -czf "/tmp/$BACKUP_NAME-uploads.tar.gz" -C "/" app/uploads
    docker cp "$(docker-compose ps -q app):/tmp/$BACKUP_NAME-uploads.tar.gz" "$BACKUP_DIR/"
else
    echo "⚠️ 上传目录不存在，跳过文件备份"
fi

# 备份配置文件
echo "⚙️ 备份配置文件..."
tar -czf "$BACKUP_DIR/$BACKUP_NAME-config.tar.gz" \
    docker-compose.yml \
    .env \
    docker/ \
    --exclude="docker/ssl/*.key" 2>/dev/null || true

# 清理容器内临时文件
echo "🧹 清理临时文件..."
docker-compose exec -T mongodb rm -rf "/tmp/backup-$DATE" "/tmp/$BACKUP_NAME-db.tar.gz" 2>/dev/null || true
docker-compose exec -T app rm -f "/tmp/$BACKUP_NAME-uploads.tar.gz" 2>/dev/null || true

# 创建备份信息文件
echo "📋 创建备份信息..."
cat > "$BACKUP_DIR/$BACKUP_NAME-info.txt" << EOF
医疗问卷调查系统备份信息
========================

备份时间: $(date)
备份版本: $BACKUP_NAME

包含文件:
- $BACKUP_NAME-db.tar.gz (数据库备份)
- $BACKUP_NAME-uploads.tar.gz (上传文件备份)
- $BACKUP_NAME-config.tar.gz (配置文件备份)
- $BACKUP_NAME-info.txt (备份信息)

恢复说明:
1. 停止当前服务: docker-compose down
2. 恢复数据库: 解压 db.tar.gz 并使用 mongorestore
3. 恢复文件: 解压 uploads.tar.gz 到 uploads 目录
4. 恢复配置: 解压 config.tar.gz 覆盖配置文件
5. 重启服务: docker-compose up -d

备份大小:
$(ls -lh "$BACKUP_DIR"/$BACKUP_NAME-*.tar.gz 2>/dev/null | awk '{print $5 " " $9}' || echo "无法获取文件大小")
EOF

# 计算总备份大小
TOTAL_SIZE=$(du -sh "$BACKUP_DIR"/$BACKUP_NAME-* 2>/dev/null | awk '{sum+=$1} END {print sum}' || echo "未知")

echo ""
echo "✅ 备份完成！"
echo "================================"
echo "📁 备份位置: $BACKUP_DIR"
echo "📦 备份文件:"
ls -la "$BACKUP_DIR"/$BACKUP_NAME-* 2>/dev/null || echo "  无备份文件"
echo "💾 总大小: $TOTAL_SIZE"
echo ""
echo "📋 恢复命令:"
echo "  bash docker/restore.sh $BACKUP_NAME"
echo ""

# 清理旧备份（保留最近10个）
echo "🧹 清理旧备份..."
cd "$BACKUP_DIR"
ls -t medical-survey-backup-*-info.txt 2>/dev/null | tail -n +11 | while read info_file; do
    backup_prefix=$(basename "$info_file" -info.txt)
    echo "  删除旧备份: $backup_prefix"
    rm -f "$backup_prefix"*
done

echo "🎉 备份流程完成！"
