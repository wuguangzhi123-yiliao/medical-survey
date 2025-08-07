# 医疗问卷调查系统 Docker 管理 Makefile

.PHONY: help build start stop restart logs status clean backup restore

# 默认目标
help:
	@echo "医疗问卷调查系统 Docker 管理命令"
	@echo "================================"
	@echo "make build    - 构建 Docker 镜像"
	@echo "make start    - 启动所有服务"
	@echo "make stop     - 停止所有服务"
	@echo "make restart  - 重启所有服务"
	@echo "make logs     - 查看所有服务日志"
	@echo "make status   - 查看服务状态"
	@echo "make clean    - 清理 Docker 资源"
	@echo "make backup   - 备份数据"
	@echo "make restore  - 恢复数据 (需要指定备份名)"
	@echo "make health   - 检查服务健康状态"
	@echo ""
	@echo "示例:"
	@echo "  make start"
	@echo "  make logs"
	@echo "  make backup"
	@echo "  make restore BACKUP=20240101_120000"

# 构建镜像
build:
	@echo "🔨 构建 Docker 镜像..."
	docker-compose build --no-cache

# 启动服务
start:
	@echo "🚀 启动服务..."
	@if [ ! -f .env ]; then \
		echo "📝 创建环境变量文件..."; \
		cp .env.docker .env; \
	fi
	docker-compose up -d
	@echo "⏳ 等待服务启动..."
	@sleep 30
	@make health

# 停止服务
stop:
	@echo "🛑 停止服务..."
	docker-compose down

# 重启服务
restart:
	@echo "🔄 重启服务..."
	docker-compose restart
	@sleep 20
	@make health

# 查看日志
logs:
	@echo "📋 查看服务日志..."
	docker-compose logs -f --tail=100

# 查看服务状态
status:
	@echo "📊 服务状态:"
	docker-compose ps

# 清理资源
clean:
	@echo "🧹 清理 Docker 资源..."
	docker-compose down -v
	docker system prune -f
	@echo "✅ 清理完成"

# 备份数据
backup:
	@echo "💾 开始备份..."
	@chmod +x docker/backup.sh
	@bash docker/backup.sh

# 恢复数据
restore:
	@if [ -z "$(BACKUP)" ]; then \
		echo "❌ 请指定备份名称: make restore BACKUP=20240101_120000"; \
		exit 1; \
	fi
	@echo "🔄 恢复数据..."
	@chmod +x docker/restore.sh
	@bash docker/restore.sh $(BACKUP)

# 健康检查
health:
	@echo "🏥 检查服务健康状态..."
	@if curl -f http://localhost:5000/api/health > /dev/null 2>&1; then \
		echo "✅ 应用服务运行正常"; \
	else \
		echo "❌ 应用服务异常"; \
	fi
	@if docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then \
		echo "✅ 数据库连接正常"; \
	else \
		echo "❌ 数据库连接异常"; \
	fi

# 开发模式
dev:
	@echo "🔧 启动开发模式..."
	docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d

# 生产模式
prod:
	@echo "🚀 启动生产模式..."
	docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# 查看应用日志
app-logs:
	@echo "📱 查看应用日志..."
	docker-compose logs -f app

# 查看数据库日志
db-logs:
	@echo "🗄️ 查看数据库日志..."
	docker-compose logs -f mongodb

# 进入应用容器
app-shell:
	@echo "🐚 进入应用容器..."
	docker-compose exec app sh

# 进入数据库容器
db-shell:
	@echo "🗄️ 进入数据库容器..."
	docker-compose exec mongodb mongosh -u admin -p password123

# 更新镜像
update:
	@echo "🔄 更新镜像..."
	docker-compose pull
	docker-compose up -d

# 完整部署
deploy: build start
	@echo "🎉 部署完成！"
	@echo "📱 应用地址: http://localhost:5000"
	@echo "🏥 健康检查: http://localhost:5000/api/health"
