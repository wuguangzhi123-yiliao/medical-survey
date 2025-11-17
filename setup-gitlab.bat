@echo off
REM GitLab 仓库设置脚本 (Windows)
REM 使用方法: setup-gitlab.bat <gitlab-repo-url>

setlocal enabledelayedexpansion

if "%~1"=="" (
    echo 错误: 请提供 GitLab 仓库 URL
    echo 使用方法: setup-gitlab.bat ^<gitlab-repo-url^>
    echo 示例: setup-gitlab.bat https://gitlab.com/username/survey-camera-app.git
    exit /b 1
)

set GITLAB_URL=%~1

echo 正在设置 GitLab 远程仓库...
echo GitLab URL: %GITLAB_URL%

REM 检查是否已经存在 gitlab 远程仓库
git remote | findstr /C:"gitlab" >nul
if %errorlevel% equ 0 (
    echo 警告: gitlab 远程仓库已存在
    set /p UPDATE="是否要更新 URL? (y/n): "
    if /i "!UPDATE!"=="y" (
        git remote set-url gitlab "%GITLAB_URL%"
        echo 已更新 gitlab 远程仓库 URL
    ) else (
        echo 跳过更新
        exit /b 0
    )
) else (
    REM 添加 GitLab 远程仓库
    git remote add gitlab "%GITLAB_URL%"
    echo 已添加 gitlab 远程仓库
)

REM 显示所有远程仓库
echo.
echo 当前远程仓库:
git remote -v

REM 询问是否立即推送
set /p PUSH="是否立即推送到 GitLab? (y/n): "
if /i "!PUSH!"=="y" (
    echo 正在推送到 GitLab...
    git push -u gitlab master
    echo 推送完成!
) else (
    echo 您可以稍后使用以下命令推送:
    echo   git push -u gitlab master
)

echo.
echo 设置完成!

