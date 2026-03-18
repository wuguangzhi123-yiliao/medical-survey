# Docker 部署指南

## 概述

�?指南介绍如何使用 Docker 部署医疗�?卷调查系统到服务器�?

**服务器信�?�?**
- 外网 IP: `182.45.244.122`
- 服务�?�?: 85807`
- 访问地址: `http://182.45.244.122:8580`

## 前置要求

### 1. 安�?? Docker

**Linux (Ubuntu/Debian):**
```bash
# 更新包索�?
sudo apt-get update

# 安�?�依�?
sudo apt-get install -y \
    apt-transport-https \
    ca-certificates \
    curl \
    gnupg \
    lsb-release

# 添加 Docker 官方 GPG 密钥
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg

# 设置稳定版仓�?
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安�?? Docker Engine
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 验证安�??
docker --version
docker compose version
```

**Windows:**
1. 下载并安�? [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop)
2. �?�? Docker Desktop
3. 验证安�?�：打开 PowerShell 运�?? `docker --version`

**macOS:**
1. 下载并安�? [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop)
2. �?�? Docker Desktop
3. 验证安�?�：打开终�??运�?? `docker --version`

### 2. 添加用户�? Docker 组（Linux�?

```bash
# 避免每�?�都需�? sudo
sudo usermod -aG docker $USER

# 重新登录或运行以下命令使更改生效
newgrp docker
```

## �?速部�?

### 方式一：使用部署脚�?（推荐）

**Linux/Mac:**
```bash
# 赋予执�?�权�?
chmod +x deploy-docker.sh

# �?动服�?
./deploy-docker.sh start

# 查看状�?
./deploy-docker.sh status

# 查看日志
./deploy-docker.sh logs

# 停�?�服�?
./deploy-docker.sh stop

# 重启服务
./deploy-docker.sh restart
```

**Windows:**
```cmd
REM �?动服�?
deploy-docker.bat start

REM 查看状�?
deploy-docker.bat status

REM 查看日志
deploy-docker.bat logs

REM 停�?�服�?
deploy-docker.bat stop

REM 重启服务
deploy-docker.bat restart
```

### 方式二：手动部署

```bash
# 1. 创建必�?�的�?�?
mkdir -p server/uploads server/python-segmentation/models

# 2. �?动服�?
docker compose up -d

# 3. 查看服务状�?
docker compose ps

# 4. 查看日志
docker compose logs -f

# 5. 停�?�服�?
docker compose down
```

## 服务配置

### �?境变量配�?

编辑 `docker-compose.yml` �?的环境变量：

```yaml
environment:
  # MongoDB 连接
  - MONGODB_URI=mongodb://mongodb:27017/medical-survey
  
  # 管理员账号（请修改默认密码！�?
  - ADMIN_USERNAME=admin
  - ADMIN_PASSWORD=your-secure-password
  
  # Flask 密钥（生产环境必须修改！�?
  - FLASK_SECRET_KEY=your-random-secret-key
```

### �?口配�?

�? `docker-compose.yml` �?�?改�??口映射：

```yaml
ports:
  - "8580:5001"  # 外部�?�?:容器内部�?�?
```

## 访问服务

部署成功后，�?以通过以下地址访问�?

- **API 基�?�地址**: http://182.45.244.12285807
- **健康检�?**: http://182.45.244.122:8580/health
- **管理后台**: http://182.45.244.122:8580/admin

### 默�?��?�理员账�?

- **用户�?**: `admin`
- **密码**: `admin123`

⚠️ **重�??**: 生产�?境务必修改默认密码！

## 数据持久�?

Docker 卷挂载配�?�?

```yaml
volumes:
  # 上传的文�?
  - ./server/uploads:/app/uploads
  
  # 模型文件
  - ./server/python-segmentation/models:/app/models
  
  # MongoDB 数据
  - mongodb_data:/data/db
```

所有数�?将持久化到�?�主机，即使容器重启也不会丢失�?

## 模型文件

### FARL 人脸分割模型

**�?动下载（推荐）：**
首�?�启动时，系统会�?动下载模型文件（�? 300MB）�?

**手动下载�?**
如果网络较慢，可以手动下载并放置�?

```bash
# 下载模型
wget https://github.com/FacePerceiver/facer/releases/download/models-v1/face_parsing.farl.celebm.main_ema_181500_jit.pt

# 移动到模型目�?
mv face_parsing.farl.celebm.main_ema_181500_jit.pt server/python-segmentation/models/
```

## 监控和维�?

### 查看服务状�?

```bash
docker compose ps
```

### 查看服务日志

```bash
# 实时查看所有服务日�?
docker compose logs -f

# 查看特定服务日志
docker compose logs -f backend

# 查看最�? 100 行日�?
docker compose logs --tail=100 backend
```

### 查看资源使用

```bash
# 查看容器资源使用情况
docker stats
```

### 进入容器调试

```bash
# 进入后�??容器
docker compose exec backend bash

# 进入 MongoDB 容器
docker compose exec mongodb mongosh
```

### 重启服务

```bash
# 重启所有服�?
docker compose restart

# 重启特定服务
docker compose restart backend
```

### 更新服务

```bash
# 1. 停�?�服�?
docker compose down

# 2. 拉取最新代�?
git pull

# 3. 重新构建镜像
docker compose build --no-cache

# 4. �?动服�?
docker compose up -d
```

## 防火墙配�?

### Linux (UFW)

```bash
# 允�?��??�858007
sudo ufw allow 8580/tcp

# 查看规则
sudo ufw status
```

### Linux (iptables)

```bash
# 允�?��??�858007
sudo iptables -A INPUT -p tcp --dport 8580 -j ACCEPT

# 保存规则（Ubuntu/Debian�?
sudo netfilter-persistent save
```

### 云服务器安全�?

如果使用云服务器（阿里云、腾�?云等），需要在控制台的安全组中开放�??�858007�?

## 性能优化

### 1. 限制容器资源

编辑 `docker-compose.yml` 添加资源限制�?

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

## 备份和恢�?

### 备份数据

```bash
# 备份 MongoDB
docker compose exec mongodb mongodump --out /tmp/backup
docker compose cp mongodb:/tmp/backup ./backup-$(date +%Y%m%d)

# 备份上传文件
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz server/uploads/
```

### 恢�?�数�?

```bash
# 恢�?? MongoDB
docker compose cp ./backup mongodb:/tmp/
docker compose exec mongodb mongorestore /tmp/backup

# 恢�?�上传文�?
tar -xzf uploads-backup-YYYYMMDD.tar.gz
```

## 故障排查

### 1. 服务无法�?�?

```bash
# 查看详细日志
docker compose logs backend

# 检查�??口占�?
netstat -tulpn | grep 8580

# 检�? MongoDB 连接
docker compose exec backend python -c "import pymongo; pymongo.MongoClient('mongodb://mongodb:27017/').admin.command('ping')"
```

### 2. 无法访问服务

```bash
# 检查�?�器�?否运�?
docker compose ps

# 检查�?�器网络
docker network inspect medical-survey_medical-network

# 测试�?地�?�问
curl http://localhost:8580/health
```

### 3. 模型加载失败

```bash
# 检查模型文件是否存�?
ls -lh server/python-segmentation/models/

# 查看详细错�??日志
docker compose logs backend | grep -i "farl\|model"
```

### 4. MongoDB 连接失败

```bash
# 检�? MongoDB 状�?
docker compose exec mongodb mongosh --eval "db.adminCommand('ping')"

# 检查连接字符串
docker compose exec backend env | grep MONGODB_URI
```

## 生产�?境�?�查清�?

- [ ] �?改默认�?�理员密�?
- [ ] 设置 FLASK_SECRET_KEY 为随机字符串
- [ ] 配置防火墙�?�则
- [ ] 配置 HTTPS（推荐使�? Nginx + Let's Encrypt�?
- [ ] 设置定期备份任务
- [ ] 配置日志�?�?
- [ ] 监控容器资源使用
- [ ] 配置容器�?动重�?策略

## 常用命令速查

```bash
# �?动服�?
docker compose up -d

# 停�?�服�?
docker compose down

# 重启服务
docker compose restart

# 查看状�?
docker compose ps

# 查看日志
docker compose logs -f

# 进入容器
docker compose exec backend bash

# 查看资源使用
docker stats

# 清理�?使用的镜�?
docker image prune -a

# 清理所有数�?（危险！�?
docker compose down -v
```

## 技�?�?�?

如遇�?题，请查看：
- 项目 GitHub Issues
- 查看日志文件
- 联系技�?�?持团�?

---

**最后更�?**: 2025-10-21

