# 医疗�?卷调查系�? - Docker 部署指南

## 🚀 �?速开�?

### 服务器信�?
- **外网地址**: `http://182.45.244.122:8580`
- **MongoDB �?�?**: `27018`（�?�部访问�?
- **默�?��?�理�?**: `admin` / `admin123`

### 一�?部署（Linux/Mac�?

```bash
# 1. 赋予执�?�权�?
chmod +x deploy-docker.sh

# 2. �?动服�?
./deploy-docker.sh start
```

### 一�?部署（Windows�?

```cmd
deploy-docker.bat start
```

## 📋 详细部署步�??

### 1. 准�?�环�?

**�?保已安�?? Docker �? Docker Compose�?**

```bash
# 检�? Docker
docker --version

# 检�? Docker Compose
docker compose version
```

如未安�?�，请参考：https://docs.docker.com/get-docker/

### 2. 上传项目到服务器

```bash
# 使用 scp 上传（示例）
scp -r ./网页拍照 user@182.45.244.122:/opt/

# 或使�? Git
ssh user@182.45.244.122
cd /opt
git clone <your-repo-url>
```

### 3. 配置�?境变量（�?选）

编辑 `docker-compose.yml` �?改配�?�?

```yaml
environment:
  # �?改�?�理员密码（生产�?境必须修改！�?
  - ADMIN_USERNAME=admin
  - ADMIN_PASSWORD=your-secure-password
```

### 4. �?动服�?

```bash
# 进入项目�?�?
cd /opt/网页拍照

# �?动服�?
docker compose up -d

# 查看服务状�?
docker compose ps

# 查看日志
docker compose logs -f
```

### 5. 验证部署

访问以下地址验证�?

- �? 健康检�?: http://182.45.244.122:8580/health
- �? 管理后台: http://182.45.244.122:8580/admin
- �? API 文档: http://182.45.244.122:8580/api/health

## 🔧 �?口配�?说明

| 服务 | 容器内�??�? | 外部�?�? | 说明 |
|------|-----------|---------|------|
| 后�??服务 | 5001 |85807 | Flask API 服务 |
| MongoDB | 27017 | 27018 | 数据库服�? |

## 📦 服务架构

```
┌─────────────────────────────────────────�?
�?  外部访问: http://182.45.244.122:8580  �?
└─────────────────�?───────────────────────�?
                  �?
         ┌────────▼────────�?
         �?  Backend:8580   �?
         �?  (Flask API)    �?
         └────────�?────────�?
                  �?
         ┌────────▼────────�?
         �?  MongoDB:27018  �?
         �?  (Database)     �?
         └─────────────────�?
```

## 🛠�? 常用命令

### 查看服务状�?
```bash
docker compose ps
```

### 查看日志
```bash
# 查看所有服务日�?
docker compose logs -f

# �?查看后�??日志
docker compose logs -f backend

# 查看最�?100�?
docker compose logs --tail=100 backend
```

### 重启服务
```bash
# 重启所有服�?
docker compose restart

# �?重启后�??
docker compose restart backend
```

### 停�?�服�?
```bash
docker compose down
```

### 更新服务
```bash
# 1. 停�?�服�?
docker compose down

# 2. 拉取最新代�?
git pull

# 3. 重新构建
docker compose build --no-cache

# 4. �?�?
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

### 恢�?�数�?

```bash
# 恢�?? MongoDB
docker compose cp ./backup mongodb:/tmp/
docker compose exec mongodb mongorestore /tmp/backup

# 恢�?�上传文�?
tar -xzf uploads-backup-YYYYMMDD.tar.gz
```

### 连接数据�?

```bash
# 方式1：使�? docker exec
docker compose exec mongodb mongosh medical-survey

# 方式2：从宿主机连接（使用外部�?口）
mongosh mongodb://localhost:27018/medical-survey
```

## 🔒 安全配置

### 1. �?改默认密�?

⚠️ **生产�?境必须修改！**

编辑 `docker-compose.yml`:

```yaml
environment:
  - ADMIN_USERNAME=your_username
  - ADMIN_PASSWORD=your_strong_password
```

### 2. 配置防火�?

```bash
# Ubuntu/Debian (UFW)
sudo ufw allow 8580/tcp
sudo ufw reload

# CentOS/RHEL (firewalld)
sudo firewall-cmd --permanent --add-port=8580/tcp
sudo firewall-cmd --reload
```

### 3. 配置 HTTPS（推荐）

使用 Nginx 反向代理 + Let's Encrypt SSL 证书�?

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:8580;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 🐛 故障排查

### �?�?1：服务无法启�?

```bash
# 查看详细日志
docker compose logs backend

# 检查�??口占�?
netstat -tulpn | grep 8580
```

### �?�?2：MongoDB 连接失败

```bash
# 检�? MongoDB 状�?
docker compose exec mongodb mongosh --eval "db.adminCommand('ping')"

# 查看网络连接
docker network inspect medical-survey_medical-network
```

### �?�?3：无法�?�问服务

```bash
# 检查�?�器状�?
docker compose ps

# 测试�?地�?�问
curl http://localhost:8580/health

# 检查防�?�?
sudo ufw status
```

### �?�?4：�?�盘空间不足

```bash
# 清理�?使用的镜�?
docker image prune -a

# 清理�?使用的卷
docker volume prune

# 查看磁盘使用
docker system df
```

## 📈 性能优化

### 1. 资源限制

编辑 `docker-compose.yml` 添加�?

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

## 📞 技�?�?�?

如遇�?题，请：
1. 查看日志：`docker compose logs -f`
2. 检查文档：`docs/Docker部署指南.md`
3. 提交 Issue 或联系技�?�?�?

## 📝 检查清�?

部署前�?�查：

- [ ] Docker 已安装并运�??
- [ ] �?�?85807 �?�?占用
- [ ] �?�? 27018 �?�?占用
- [ ] 有足够的磁盘空间（建�? > 20GB�?
- [ ] 已修改默认�?�理员密�?
- [ ] 防火墙已开放必要�??�?

---

**最后更�?**: 2025-10-21
**版本**: 1.0.0

