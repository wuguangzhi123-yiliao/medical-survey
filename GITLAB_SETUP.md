# GitLab 推送配置指南

## 当前状态

✅ GitLab 远程仓库已添加：`http://120.55.248.25:8011/root/project_yliao.git`

## 认证配置

推送代码到 GitLab 需要配置认证。有以下几种方式：

### 方式一：使用 Personal Access Token（推荐）

1. **生成 Personal Access Token**
   - 访问：`http://120.55.248.25:8011/-/user_settings/personal_access_tokens`
   - 创建新 token，权限选择：`api`, `read_repository`, `write_repository`
   - 复制生成的 token

2. **配置 Git 使用 Token**
   ```bash
   # 使用 HTTPS URL（推荐）
   git remote set-url gitlab https://oauth2:YOUR_TOKEN@120.55.248.25:8011/root/project_yliao.git
   
   # 或者使用用户名和 token
   git remote set-url gitlab https://YOUR_USERNAME:YOUR_TOKEN@120.55.248.25:8011/root/project_yliao.git
   ```

3. **推送代码**
   ```bash
   git push -u gitlab master
   ```

### 方式二：使用 SSH（推荐用于生产环境）

1. **生成 SSH 密钥**（如果还没有）
   ```bash
   ssh-keygen -t ed25519 -C "your_email@example.com"
   ```

2. **添加 SSH 公钥到 GitLab**
   - 复制 `~/.ssh/id_ed25519.pub` 的内容
   - 访问：`http://120.55.248.25:8011/-/user_settings/ssh_keys`
   - 添加 SSH 公钥

3. **修改远程仓库 URL 为 SSH**
   ```bash
   git remote set-url gitlab git@120.55.248.25:root/project_yliao.git
   ```

4. **推送代码**
   ```bash
   git push -u gitlab master
   ```

### 方式三：使用 Git Credential Manager

Windows 系统可以使用 Git Credential Manager：

```bash
# 推送时会提示输入用户名和密码/token
git push -u gitlab master
```

## 快速推送命令

配置好认证后，使用以下命令推送：

```bash
# 推送当前分支
git push -u gitlab master

# 推送所有分支
git push gitlab --all

# 推送所有标签
git push gitlab --tags
```

## 当前远程仓库

```bash
# 查看所有远程仓库
git remote -v

# 输出：
# gitlab  http://120.55.248.25:8011/root/project_yliao.git (fetch)
# gitlab  http://120.55.248.25:8011/root/project_yliao.git (push)
# origin  https://gitee.com/liuzhao521/survey-camera-app.git (fetch)
# origin  https://gitee.com/liuzhao521/survey-camera-app.git (push)
```

## 故障排查

### 问题：HTTP Basic: Access denied

**解决方案**：
1. 确保使用 Personal Access Token 而不是密码
2. 检查 token 权限是否包含 `write_repository`
3. 尝试使用 HTTPS URL 并在 URL 中包含 token

### 问题：Unencrypted HTTP is not recommended

**解决方案**：
1. 使用 HTTPS URL（如果 GitLab 支持）
2. 或配置 Git 允许不安全远程：
   ```bash
   git config --global http.sslVerify false
   ```
   ⚠️ 注意：这降低了安全性，仅用于内网环境

### 问题：无法连接到 GitLab

**解决方案**：
1. 检查网络连接
2. 确认 GitLab 服务器地址和端口正确
3. 检查防火墙设置

## 下一步

1. 选择一种认证方式（推荐使用 Personal Access Token）
2. 配置认证信息
3. 执行推送命令

配置完成后，代码将成功推送到 GitLab！

