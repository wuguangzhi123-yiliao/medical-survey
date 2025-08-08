@echo off
REM 医疗问卷拍照系统 - Windows服务器部署脚本
REM 端口范围: 4103-4195

setlocal enabledelayedexpansion

echo ========================================
echo 医疗问卷拍照系统 - 服务器部署
echo 端口范围: 4103-4195
echo ========================================
echo.

REM 检查Docker和Docker Compose
echo [INFO] 检查系统依赖...
docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker 未安装，请先安装 Docker Desktop
    pause
    exit /b 1
)

docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Compose 未安装，请先安装 Docker Compose
    pause
    exit /b 1
)
echo [SUCCESS] 系统依赖检查通过
echo.

REM 检查是否在项目根目录
if not exist "docker-compose.server.yml" (
    echo [ERROR] 请在项目根目录运行此脚本
    pause
    exit /b 1
)

REM 检查端口占用
echo [INFO] 检查端口占用情况...
set "occupied_ports="
for %%p in (4103 4104 4105 4106 4107 4108 4109) do (
    netstat -an | findstr ":%%p " >nul 2>&1
    if not errorlevel 1 (
        set "occupied_ports=!occupied_ports! %%p"
    )
)

if not "!occupied_ports!"=="" (
    echo [WARNING] 以下端口已被占用:!occupied_ports!
    echo [WARNING] 请确保这些端口可用或修改配置文件中的端口映射
    set /p continue="是否继续部署? (y/N): "
    if /i not "!continue!"=="y" (
        echo [INFO] 部署已取消
        pause
        exit /b 0
    )
) else (
    echo [SUCCESS] 端口检查通过
)
echo.

REM 设置环境变量文件
echo [INFO] 设置环境变量...
if not exist ".env.server" (
    if exist ".env.server.example" (
        copy ".env.server.example" ".env.server" >nul
        echo [WARNING] 已创建 .env.server 文件，请编辑其中的配置
        echo [WARNING] 特别注意修改数据库密码、JWT密钥等安全配置
        set /p edit_env="是否现在编辑环境变量文件? (y/N): "
        if /i "!edit_env!"=="y" (
            notepad .env.server
        )
    ) else (
        echo [ERROR] .env.server.example 文件不存在
        pause
        exit /b 1
    )
) else (
    echo [SUCCESS] 环境变量文件已存在
)
echo.

REM 创建必要的目录
echo [INFO] 创建必要的目录...
if not exist "docker\backup" mkdir "docker\backup"
if not exist "docker\ssl" mkdir "docker\ssl"
if not exist "docker\nginx-templates" mkdir "docker\nginx-templates"
if not exist "uploads" mkdir "uploads"
echo [SUCCESS] 目录创建完成
echo.

REM 生成SSL证书 (需要OpenSSL)
echo [INFO] 检查SSL证书...
if not exist "docker\ssl\nginx-selfsigned.crt" (
    echo [INFO] 生成自签名SSL证书...
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout docker\ssl\nginx-selfsigned.key -out docker\ssl\nginx-selfsigned.crt -subj "/C=CN/ST=State/L=City/O=Organization/CN=localhost" 2>nul
    if errorlevel 1 (
        echo [WARNING] OpenSSL 未安装，跳过SSL证书生成
        echo [WARNING] 请手动生成SSL证书或安装OpenSSL
    ) else (
        echo [SUCCESS] SSL证书生成完成
    )
) else (
    echo [SUCCESS] SSL证书已存在
)
echo.

REM 停止现有服务
echo [INFO] 停止现有服务...
docker-compose -f docker-compose.server.yml --env-file .env.server down 2>nul

REM 构建和启动服务
echo [INFO] 构建Docker镜像...
docker-compose -f docker-compose.server.yml --env-file .env.server build --no-cache
if errorlevel 1 (
    echo [ERROR] 镜像构建失败
    pause
    exit /b 1
)

echo [INFO] 启动基础服务...
docker-compose -f docker-compose.server.yml --env-file .env.server up -d
if errorlevel 1 (
    echo [ERROR] 服务启动失败
    pause
    exit /b 1
)
echo [SUCCESS] 基础服务部署完成
echo.

REM 部署可选服务
echo [INFO] 部署可选服务...
set /p deploy_redis="是否部署Redis缓存服务? (y/N): "
if /i "!deploy_redis!"=="y" (
    docker-compose -f docker-compose.server.yml --env-file .env.server --profile redis up -d
    echo [SUCCESS] Redis服务部署完成
)

set /p deploy_monitoring="是否部署监控服务 (Prometheus + Grafana)? (y/N): "
if /i "!deploy_monitoring!"=="y" (
    docker-compose -f docker-compose.server.yml --env-file .env.server --profile monitoring up -d
    echo [SUCCESS] 监控服务部署完成
)
echo.

REM 等待服务启动
echo [INFO] 等待服务启动...
set /a attempt=0
set /a max_attempts=30

:wait_loop
curl -f http://localhost:4104/nginx-health >nul 2>&1
if not errorlevel 1 (
    echo [SUCCESS] 服务启动成功
    goto :deployment_complete
)

set /a attempt+=1
if !attempt! geq !max_attempts! (
    echo [ERROR] 服务启动超时
    echo [INFO] 查看服务日志:
    docker-compose -f docker-compose.server.yml --env-file .env.server logs
    pause
    exit /b 1
)

echo [INFO] 等待服务启动... (!attempt!/!max_attempts!)
timeout /t 10 /nobreak >nul
goto :wait_loop

:deployment_complete
echo.
echo ===================================
echo [SUCCESS] 部署完成！
echo ===================================
echo.
echo 服务访问信息:
echo ===================================
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /i "IPv4"') do (
    for /f "tokens=1" %%j in ("%%i") do (
        set "server_ip=%%j"
        goto :ip_found
    )
)
:ip_found
echo HTTP访问: http://!server_ip!:4104
echo HTTPS访问: https://!server_ip!:4105
echo.
echo 管理端口 (仅本地访问):
echo MongoDB: localhost:4103
echo Redis: localhost:4107 (如果启用)
echo Prometheus: localhost:4108 (如果启用)
echo Grafana: localhost:4109 (如果启用)
echo.
echo ===================================
echo 常用命令:
echo ===================================
echo 查看服务状态:
echo docker-compose -f docker-compose.server.yml ps
echo.
echo 查看日志:
echo docker-compose -f docker-compose.server.yml logs -f
echo.
echo 停止服务:
echo docker-compose -f docker-compose.server.yml down
echo.
echo 重启服务:
echo docker-compose -f docker-compose.server.yml restart
echo ===================================
echo.
pause
