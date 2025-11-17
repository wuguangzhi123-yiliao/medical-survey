#!/bin/bash

# GitLab 仓库设置脚本
# 使用方法: ./setup-gitlab.sh <gitlab-repo-url>

set -e

GITLAB_URL=$1

if [ -z "$GITLAB_URL" ]; then
    echo "错误: 请提供 GitLab 仓库 URL"
    echo "使用方法: ./setup-gitlab.sh <gitlab-repo-url>"
    echo "示例: ./setup-gitlab.sh https://gitlab.com/username/survey-camera-app.git"
    exit 1
fi

echo "正在设置 GitLab 远程仓库..."
echo "GitLab URL: $GITLAB_URL"

# 检查是否已经存在 gitlab 远程仓库
if git remote | grep -q "^gitlab$"; then
    echo "警告: gitlab 远程仓库已存在"
    read -p "是否要更新 URL? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        git remote set-url gitlab "$GITLAB_URL"
        echo "已更新 gitlab 远程仓库 URL"
    else
        echo "跳过更新"
        exit 0
    fi
else
    # 添加 GitLab 远程仓库
    git remote add gitlab "$GITLAB_URL"
    echo "已添加 gitlab 远程仓库"
fi

# 显示所有远程仓库
echo ""
echo "当前远程仓库:"
git remote -v

# 询问是否立即推送
read -p "是否立即推送到 GitLab? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "正在推送到 GitLab..."
    git push -u gitlab master
    echo "推送完成!"
else
    echo "您可以稍后使用以下命令推送:"
    echo "  git push -u gitlab master"
fi

echo ""
echo "设置完成!"

