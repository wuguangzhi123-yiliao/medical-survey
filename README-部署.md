# 医疗问卷调查系统 - Docker 部署指南

## 🚀 快速开始

### 服务器信息
- **外网地址**: `http://182.45.244.122:4107`
- **MongoDB 端口**: `27018`（外部访问）
- **默认管理员**: `admin` / `admin123`

### 一键部署（Linux/Mac）

```bash
# 1. 赋予执行权限
chmod +x deploy-docker.sh

# 2. 启动服务
./deploy-docker.sh start
```

### 一键部署（Windows）

```cmd
deploy-docker.bat start
```

## 📋 详细部署步骤

### 1. 准备环境

**确保已安装 Docker 和 Docker Compose：**

```bash
# 检查 Docker
docker --version

# 检查 Docker Compose
docker compose version
```

如未安装，请参考：https://docs.docker.com/get-docker/

### 2. 上传项目到服务器

```bash
# 使用 scp 上传（示例）
scp -r ./网页拍照 user@182.45.244.122:/opt/

# 或使用 Git
ssh user@182.45.244.122
cd /opt
git clone <your-repo-url>
```

### 3. 配置环境变量（可选）

编辑 `docker-compose.yml` 修改配置：

```yaml
environment:
  # 修改管理员密码（生产环境必须修改！）
  - ADMIN_USERNAME=admin
  - ADMIN_PASSWORD=your-secure-password
```

### 4. 启动服务

```bash
# 进入项目目录
cd /opt/网页拍照

# 启动服务
docker compose up -d

# 查看服务状态
docker compose ps

# 查看日志
docker compose logs -f
```

### 5. 验证部署

访问以下地址验证：

- ✅ 健康检查: http://182.45.244.122:4107/health
- ✅ 管理后台: http://182.45.244.122:4107/admin
- ✅ API 文档: http://182.45.244.122:4107/api/health

## 🔧 端口配置说明

| 服务 | 容器内端口 | 外部端口 | 说明 |
|------|-----------|---------|------|
| 后端服务 | 5001 | 4107 | Flask API 服务 |
| MongoDB | 27017 | 27018 | 数据库服务 |

## 📦 服务架构

```
┌─────────────────────────────────────────┐
│  外部访问: http://182.45.244.122:4107  │
└─────────────────┬───────────────────────┘
                  │
         ┌────────▼────────┐
         │  Backend:4107   │
         │  (Flask API)    │
         └────────┬────────┘
                  │
         ┌────────▼────────┐
         │  MongoDB:27018  │
         │  (Database)     │
         └─────────────────┘
```

## 🛠️ 常用命令

### 查看服务状态
```bash
docker compose ps
```

### 查看日志
```bash
# 查看所有服务日志
docker compose logs -f

# 只查看后端日志
docker compose logs -f backend

# 查看最近100行
docker compose logs --tail=100 backend
```

### 重启服务
```bash
# 重启所有服务
docker compose restart

# 只重启后端
docker compose restart backend
```

### 停止服务
```bash
docker compose down
```

### 更新服务
```bash
# 1. 停止服务
docker compose down

# 2. 拉取最新代码
git pull

# 3. 重新构建
docker compose build --no-cache

# 4. 启动
docker compose up -d
```

## 📊 数据管理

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

### 连接数据库

```bash
# 方式1：使用 docker exec
docker compose exec mongodb mongosh medical-survey

# 方式2：从宿主机连接（使用外部端口）
mongosh mongodb://localhost:27018/medical-survey
```

## 🔒 安全配置

### 1. 修改默认密码

⚠️ **生产环境必须修改！**

编辑 `docker-compose.yml`:

```yaml
environment:
  - ADMIN_USERNAME=your_username
  - ADMIN_PASSWORD=your_strong_password
```

### 2. 配置防火墙

```bash
# Ubuntu/Debian (UFW)
sudo ufw allow 4107/tcp
sudo ufw reload

# CentOS/RHEL (firewalld)
sudo firewall-cmd --permanent --add-port=4107/tcp
sudo firewall-cmd --reload
```

### 3. 配置 HTTPS（推荐）

使用 Nginx 反向代理 + Let's Encrypt SSL 证书：

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:4107;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 🐛 故障排查

### 问题1：服务无法启动

```bash
# 查看详细日志
docker compose logs backend

# 检查端口占用
netstat -tulpn | grep 4107
```

### 问题2：MongoDB 连接失败

```bash
# 检查 MongoDB 状态
docker compose exec mongodb mongosh --eval "db.adminCommand('ping')"

# 查看网络连接
docker network inspect medical-survey_medical-network
```

### 问题3：无法访问服务

```bash
# 检查容器状态
docker compose ps

# 测试本地访问
curl http://localhost:4107/health

# 检查防火墙
sudo ufw status
```

### 问题4：磁盘空间不足

```bash
# 清理未使用的镜像
docker image prune -a

# 清理未使用的卷
docker volume prune

# 查看磁盘使用
docker system df
```

## 📈 性能优化

### 1. 资源限制

编辑 `docker-compose.yml` 添加：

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

### 2. MongoDB 索引

```javascript
// 连接 MongoDB
docker compose exec mongodb mongosh medical-survey

// 创建索引
db.surveyresponses.createIndex({ "submissionId": 1 })
db.surveyresponses.createIndex({ "createdAt": -1 })
db.surveyresponses.createIndex({ "surveyNumber": 1 })
db.photos.createIndex({ "surveySubmissionId": 1 })
```

## 📞 技术支持

如遇问题，请：
1. 查看日志：`docker compose logs -f`
2. 检查文档：`docs/Docker部署指南.md`
3. 提交 Issue 或联系技术支持

## 📝 检查清单

部署前检查：

- [ ] Docker 已安装并运行
- [ ] 端口 4107 未被占用
- [ ] 端口 27018 未被占用
- [ ] 有足够的磁盘空间（建议 > 20GB）
- [ ] 已修改默认管理员密码
- [ ] 防火墙已开放必要端口

---

**最后更新**: 2025-10-21
**版本**: 1.0.0

