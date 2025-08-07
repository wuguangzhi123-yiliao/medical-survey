@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo 🏥 医疗问卷调查系统 Docker 部署脚本
echo ==================================

REM 检查 Docker 是否安装
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker 未安装，请先安装 Docker Desktop
    pause
    exit /b 1
)

REM 检查 Docker Compose 是否安装
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose 未安装，请先安装 Docker Compose
    pause
    exit /b 1
)

REM 创建环境变量文件
if not exist .env (
    echo 📝 创建环境变量文件...
    copy .env.docker .env >nul
    echo ✅ 已创建 .env 文件，请根据需要修改配置
)

REM 创建必要的目录
echo 📁 创建必要的目录...
if not exist docker\ssl mkdir docker\ssl
if not exist uploads mkdir uploads

REM 构建和启动服务
echo 🔨 构建 Docker 镜像...
docker-compose build --no-cache

echo 🚀 启动服务...
docker-compose up -d

REM 等待服务启动
echo ⏳ 等待服务启动...
timeout /t 30 /nobreak >nul

REM 检查服务状态
echo 🔍 检查服务状态...
docker-compose ps

REM 检查应用健康状态
echo 🏥 检查应用健康状态...
curl -f http://localhost:5000/api/health >nul 2>&1
if errorlevel 1 (
    echo ❌ 应用服务可能未正常启动，请检查日志
    docker-compose logs app
) else (
    echo ✅ 应用服务运行正常
)

echo.
echo 🎉 部署完成！
echo ==================================
echo 📱 应用地址: http://localhost:5000
echo 🏥 健康检查: http://localhost:5000/api/health
echo 🗄️ MongoDB: localhost:27017
echo.
echo 📋 常用命令:
echo   查看日志: docker-compose logs -f
echo   停止服务: docker-compose down
echo   重启服务: docker-compose restart
echo   查看状态: docker-compose ps
echo.
pause
