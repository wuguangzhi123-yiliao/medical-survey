# GitLab 仓库设置指南

本指南将帮助您将项目推送到 GitLab。

## 方法一：使用 GitLab MCP（推荐）

如果您已经配置了 GitLab MCP，可以按照以下步骤操作：

### 1. 创建 GitLab 仓库

在 GitLab 网页界面创建新仓库，或使用以下信息：
- 项目名称：`survey-camera-app` 或 `medical-survey-camera-app`
- 可见性：Private（私有）或 Public（公开）
- 初始化：不勾选 README（因为我们已经有了）

### 2. 获取项目路径

创建后，获取项目的完整路径，格式如：
- `username/survey-camera-app`
- `group/survey-camera-app`

### 3. 添加 GitLab 远程仓库

```bash
# 添加 GitLab 远程仓库（替换为您的实际路径）
git remote add gitlab https://gitlab.com/your-username/survey-camera-app.git

# 或者使用 SSH
git remote add gitlab git@gitlab.com:your-username/survey-camera-app.git
```

### 4. 推送代码到 GitLab

```bash
# 推送 master 分支
git push gitlab master

# 或者推送所有分支
git push gitlab --all

# 推送标签
git push gitlab --tags
```

## 方法二：使用 GitLab MCP 工具推送文件

如果您知道 GitLab 项目 ID 或路径，可以使用 MCP 工具直接推送文件。

## 方法三：手动设置

### 1. 在 GitLab 创建新项目

访问 GitLab 并创建新项目：
- 项目名称：`survey-camera-app`
- 可见性：根据需要选择
- 不要初始化 README

### 2. 添加远程仓库并推送

```bash
# 添加 GitLab 远程仓库
git remote add gitlab <your-gitlab-repo-url>

# 查看所有远程仓库
git remote -v

# 推送代码
git push -u gitlab master
```

### 3. 设置默认推送远程（可选）

```bash
# 设置 GitLab 为默认推送远程
git push -u gitlab master

# 或者修改 .git/config 文件
```

## 注意事项

1. **认证**：确保您已经配置了 GitLab 的访问令牌或 SSH 密钥
2. **大文件**：如果项目中有大文件，考虑使用 Git LFS
3. **敏感信息**：确保 `.env` 等敏感文件已添加到 `.gitignore`
4. **分支保护**：建议在 GitLab 中设置分支保护规则

## 当前远程仓库

项目当前已连接到：
- `origin`: Gitee (https://gitee.com/liuzhao521/survey-camera-app.git)

添加 GitLab 后，您将有两个远程仓库，可以分别推送到不同的平台。

