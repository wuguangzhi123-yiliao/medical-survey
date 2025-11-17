# Docker 部署指南

## 概述

本指南介绍如何使用 Docker 部署医疗问卷调查系统到服务器。

**服务器信息：**
- 外网 IP: `182.45.244.122`
- 服务端口: `4107`
- 访问地址: `http://182.45.244.122:4107`

## 前置要求

### 1. 安装 Docker

**Linux (Ubuntu/Debian):**
```bash
# 更新包索引
sudo apt-get update

# 安装依赖
sudo apt-get install -y \
    apt-transport-https \
    ca-certificates \
    curl \
    gnupg \
    lsb-release

# 添加 Docker 官方 GPG 密钥
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg

# 设置稳定版仓库
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安装 Docker Engine
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 验证安装
docker --version
docker compose version
```

**Windows:**
1. 下载并安装 [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop)
2. 启动 Docker Desktop
3. 验证安装：打开 PowerShell 运行 `docker --version`

**macOS:**
1. 下载并安装 [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop)
2. 启动 Docker Desktop
3. 验证安装：打开终端运行 `docker --version`

### 2. 添加用户到 Docker 组（Linux）

```bash
# 避免每次都需要 sudo
sudo usermod -aG docker $USER

# 重新登录或运行以下命令使更改生效
newgrp docker
```

## 快速部署

### 方式一：使用部署脚本（推荐）

**Linux/Mac:**
```bash
# 赋予执行权限
chmod +x deploy-docker.sh

# 启动服务
./deploy-docker.sh start

# 查看状态
./deploy-docker.sh status

# 查看日志
./deploy-docker.sh logs

# 停止服务
./deploy-docker.sh stop

# 重启服务
./deploy-docker.sh restart
```

**Windows:**
```cmd
REM 启动服务
deploy-docker.bat start

REM 查看状态
deploy-docker.bat status

REM 查看日志
deploy-docker.bat logs

REM 停止服务
deploy-docker.bat stop

REM 重启服务
deploy-docker.bat restart
```

### 方式二：手动部署

```bash
# 1. 创建必要的目录
mkdir -p server/uploads server/python-segmentation/models

# 2. 启动服务
docker compose up -d

# 3. 查看服务状态
docker compose ps

# 4. 查看日志
docker compose logs -f

# 5. 停止服务
docker compose down
```

## 服务配置

### 环境变量配置

编辑 `docker-compose.yml` 中的环境变量：

```yaml
environment:
  # MongoDB 连接
  - MONGODB_URI=mongodb://mongodb:27017/medical-survey
  
  # 管理员账号（请修改默认密码！）
  - ADMIN_USERNAME=admin
  - ADMIN_PASSWORD=your-secure-password
  
  # Flask 密钥（生产环境必须修改！）
  - FLASK_SECRET_KEY=your-random-secret-key
```

### 端口配置

在 `docker-compose.yml` 中修改端口映射：

```yaml
ports:
  - "4107:5001"  # 外部端口:容器内部端口
```

## 访问服务

部署成功后，可以通过以下地址访问：

- **API 基础地址**: http://182.45.244.122:4107
- **健康检查**: http://182.45.244.122:4107/health
- **管理后台**: http://182.45.244.122:4107/admin

### 默认管理员账号

- **用户名**: `admin`
- **密码**: `admin123`

⚠️ **重要**: 生产环境务必修改默认密码！

## 数据持久化

Docker 卷挂载配置：

```yaml
volumes:
  # 上传的文件
  - ./server/uploads:/app/uploads
  
  # 模型文件
  - ./server/python-segmentation/models:/app/models
  
  # MongoDB 数据
  - mongodb_data:/data/db
```

所有数据将持久化到宿主机，即使容器重启也不会丢失。

## 模型文件

### FARL 人脸分割模型

**自动下载（推荐）：**
首次启动时，系统会自动下载模型文件（约 300MB）。

**手动下载：**
如果网络较慢，可以手动下载并放置：

```bash
# 下载模型
wget https://github.com/FacePerceiver/facer/releases/download/models-v1/face_parsing.farl.celebm.main_ema_181500_jit.pt

# 移动到模型目录
mv face_parsing.farl.celebm.main_ema_181500_jit.pt server/python-segmentation/models/
```

## 监控和维护

### 查看服务状态

```bash
docker compose ps
```

### 查看服务日志

```bash
# 实时查看所有服务日志
docker compose logs -f

# 查看特定服务日志
docker compose logs -f backend

# 查看最近 100 行日志
docker compose logs --tail=100 backend
```

### 查看资源使用

```bash
# 查看容器资源使用情况
docker stats
```

### 进入容器调试

```bash
# 进入后端容器
docker compose exec backend bash

# 进入 MongoDB 容器
docker compose exec mongodb mongosh
```

### 重启服务

```bash
# 重启所有服务
docker compose restart

# 重启特定服务
docker compose restart backend
```

### 更新服务

```bash
# 1. 停止服务
docker compose down

# 2. 拉取最新代码
git pull

# 3. 重新构建镜像
docker compose build --no-cache

# 4. 启动服务
docker compose up -d
```

## 防火墙配置

### Linux (UFW)

```bash
# 允许端口 4107
sudo ufw allow 4107/tcp

# 查看规则
sudo ufw status
```

### Linux (iptables)

```bash
# 允许端口 4107
sudo iptables -A INPUT -p tcp --dport 4107 -j ACCEPT

# 保存规则（Ubuntu/Debian）
sudo netfilter-persistent save
```

### 云服务器安全组

如果使用云服务器（阿里云、腾讯云等），需要在控制台的安全组中开放端口 4107。

## 性能优化

### 1. 限制容器资源

编辑 `docker-compose.yml` 添加资源限制：

```yaml
backend:
  deploy:
    resources:
      limits:
        cpus: '2.0'
        memory: 4G
      reservations:
        cpus: '1.0'
        memory: 2G
```

### 2. 配置 MongoDB 索引

```javascript
// 进入 MongoDB 容器
docker compose exec mongodb mongosh medical-survey

// 创建索引
db.surveyresponses.createIndex({ "submissionId": 1 })
db.surveyresponses.createIndex({ "createdAt": -1 })
db.photos.createIndex({ "surveySubmissionId": 1 })
```

## 备份和恢复

### 备份数据

```bash
# 备份 MongoDB
docker compose exec mongodb mongodump --out /tmp/backup
docker compose cp mongodb:/tmp/backup ./backup-$(date +%Y%m%d)

# 备份上传文件
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz server/uploads/
```

### 恢复数据

```bash
# 恢复 MongoDB
docker compose cp ./backup mongodb:/tmp/
docker compose exec mongodb mongorestore /tmp/backup

# 恢复上传文件
tar -xzf uploads-backup-YYYYMMDD.tar.gz
```

## 故障排查

### 1. 服务无法启动

```bash
# 查看详细日志
docker compose logs backend

# 检查端口占用
netstat -tulpn | grep 4107

# 检查 MongoDB 连接
docker compose exec backend python -c "import pymongo; pymongo.MongoClient('mongodb://mongodb:27017/').admin.command('ping')"
```

### 2. 无法访问服务

```bash
# 检查容器是否运行
docker compose ps

# 检查容器网络
docker network inspect medical-survey_medical-network

# 测试本地访问
curl http://localhost:4107/health
```

### 3. 模型加载失败

```bash
# 检查模型文件是否存在
ls -lh server/python-segmentation/models/

# 查看详细错误日志
docker compose logs backend | grep -i "farl\|model"
```

### 4. MongoDB 连接失败

```bash
# 检查 MongoDB 状态
docker compose exec mongodb mongosh --eval "db.adminCommand('ping')"

# 检查连接字符串
docker compose exec backend env | grep MONGODB_URI
```

## 生产环境检查清单

- [ ] 修改默认管理员密码
- [ ] 设置 FLASK_SECRET_KEY 为随机字符串
- [ ] 配置防火墙规则
- [ ] 配置 HTTPS（推荐使用 Nginx + Let's Encrypt）
- [ ] 设置定期备份任务
- [ ] 配置日志轮转
- [ ] 监控容器资源使用
- [ ] 配置容器自动重启策略

## 常用命令速查

```bash
# 启动服务
docker compose up -d

# 停止服务
docker compose down

# 重启服务
docker compose restart

# 查看状态
docker compose ps

# 查看日志
docker compose logs -f

# 进入容器
docker compose exec backend bash

# 查看资源使用
docker stats

# 清理未使用的镜像
docker image prune -a

# 清理所有数据（危险！）
docker compose down -v
```

## 技术支持

如遇问题，请查看：
- 项目 GitHub Issues
- 查看日志文件
- 联系技术支持团队

---

**最后更新**: 2025-10-21

