@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo ================================
echo 🏥 医疗问卷系统 Docker 部署脚本
echo ================================
echo.

REM 解析命令行参数
set ENVIRONMENT=dev
set ENABLE_SSL=false
set ENABLE_NGROK=false
set SHOW_HELP=false

:parse_args
if "%~1"=="" goto :args_done
if /i "%~1"=="dev" (
    set ENVIRONMENT=dev
    shift
    goto :parse_args
)
if /i "%~1"=="prod" (
    set ENVIRONMENT=prod
    shift
    goto :parse_args
)
if /i "%~1"=="--ssl" (
    set ENABLE_SSL=true
    shift
    goto :parse_args
)
if /i "%~1"=="--ngrok" (
    set ENABLE_NGROK=true
    shift
    goto :parse_args
)
if /i "%~1"=="--help" (
    set SHOW_HELP=true
    goto :show_help
)
if /i "%~1"=="-h" (
    set SHOW_HELP=true
    goto :show_help
)
echo ❌ 未知参数: %~1
goto :show_help

:args_done

REM 检查 SSL 参数
if "%ENABLE_SSL%"=="true" if not "%ENVIRONMENT%"=="prod" (
    echo ❌ --ssl 参数只能在生产环境使用
    pause
    exit /b 1
)

echo 🚀 部署 %ENVIRONMENT% 环境...
echo.

REM 检查依赖
echo [信息] 检查 Docker...
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker 未安装，请先安装 Docker Desktop
    pause
    exit /b 1
)
echo ✅ Docker 已安装

echo [信息] 检查 Docker Compose...
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose 未安装，请先安装 Docker Compose
    pause
    exit /b 1
)
echo ✅ Docker Compose 已安装

REM 检查环境变量文件
echo [信息] 检查环境配置...
if not exist ".env" (
    if exist ".env.example" (
        echo ⚠️ .env 文件不存在，正在从 .env.example 创建...
        copy ".env.example" ".env" >nul
        echo ⚠️ 请编辑 .env 文件并设置正确的配置值
        pause
    ) else (
        echo ❌ .env 和 .env.example 文件都不存在
        pause
        exit /b 1
    )
)
echo ✅ 环境配置文件存在

REM 创建必要的目录
echo [信息] 创建必要的目录...
if not exist "docker\ssl" mkdir "docker\ssl"
if not exist "docker\backup" mkdir "docker\backup"
if not exist "docker\certbot-webroot" mkdir "docker\certbot-webroot"
if not exist "uploads" mkdir "uploads"
echo ✅ 目录创建完成

REM 根据环境部署
if "%ENVIRONMENT%"=="prod" (
    goto :deploy_prod
) else (
    goto :deploy_dev
)

:deploy_dev
echo [信息] 部署开发环境...

REM 生成自签名证书
if not exist "docker\ssl\nginx-selfsigned.crt" (
    echo [信息] 生成自签名 SSL 证书...
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout docker\ssl\nginx-selfsigned.key -out docker\ssl\nginx-selfsigned.crt -subj "/C=CN/ST=State/L=City/O=Organization/CN=localhost" >nul 2>&1
    if errorlevel 0 (
        echo ✅ 自签名证书生成完成
    ) else (
        echo ⚠️ 证书生成失败，将使用默认配置
    )
)

REM 停止现有容器
echo [信息] 停止现有容器...
docker-compose down >nul 2>&1

REM 启动服务
echo [信息] 启动服务...
if "%ENABLE_NGROK%"=="true" (
    docker-compose --profile ngrok up -d --build
) else (
    docker-compose up -d --build
)

if errorlevel 0 (
    echo ✅ 开发环境部署成功！
    echo.
    echo ================================
    echo 🌐 服务访问信息:
    echo ================================
    echo   HTTP:     http://localhost
    echo   HTTPS:    https://localhost (自签名证书)
    echo   MongoDB:  localhost:27017
    if "%ENABLE_NGROK%"=="true" (
        echo   Ngrok:    http://localhost:4040
    )
    echo.
    goto :end_success
) else (
    echo ❌ 服务启动失败
    goto :end_error
)

:deploy_prod
echo [信息] 部署生产环境...

REM 加载环境变量
call :load_env

REM 检查必要的环境变量
if "!DOMAIN_NAME!"=="" (
    echo ❌ 生产环境需要设置 DOMAIN_NAME 环境变量
    goto :end_error
)
if "!SSL_EMAIL!"=="" (
    echo ❌ 生产环境需要设置 SSL_EMAIL 环境变量
    goto :end_error
)

REM 配置 SSL
if "%ENABLE_SSL%"=="true" (
    echo [信息] 配置 SSL...
    copy "docker\nginx-ssl.conf" "docker\nginx.conf" >nul
    
    echo [信息] 设置 SSL 证书...
    docker-compose -f docker-compose.prod.yml --profile ssl-setup run --rm certbot
) else (
    echo [信息] 使用标准配置...
)

REM 停止现有容器
echo [信息] 停止现有容器...
docker-compose -f docker-compose.prod.yml down >nul 2>&1

REM 启动服务
echo [信息] 启动生产服务...
docker-compose -f docker-compose.prod.yml up -d --build

if errorlevel 0 (
    echo ✅ 生产环境部署成功！
    echo.
    echo ================================
    echo 🌐 服务访问信息:
    echo ================================
    if "%ENABLE_SSL%"=="true" (
        echo   应用地址: https://!DOMAIN_NAME!
    ) else (
        echo   应用地址: http://!DOMAIN_NAME!
    )
    echo.
    goto :end_success
) else (
    echo ❌ 生产服务启动失败
    goto :end_error
)

:load_env
for /f "usebackq tokens=1,2 delims==" %%a in (".env") do (
    if not "%%b"=="" set "%%a=%%b"
)
goto :eof

:show_help
echo 医疗问卷系统 Docker 部署脚本
echo.
echo 使用方法:
echo   %~nx0 [dev^|prod] [--ssl] [--ngrok]
echo.
echo 参数:
echo   dev     开发环境部署 (默认)
echo   prod    生产环境部署
echo   --ssl   启用 SSL 配置 (仅生产环境)
echo   --ngrok 启用 Ngrok 内网穿透
echo.
echo 示例:
echo   %~nx0 dev --ngrok          # 开发环境 + Ngrok
echo   %~nx0 prod --ssl           # 生产环境 + SSL
echo.
if "%SHOW_HELP%"=="true" (
    pause
    exit /b 0
) else (
    pause
    exit /b 1
)

:end_success
echo 📋 常用命令:
if "%ENVIRONMENT%"=="prod" (
    echo   查看日志: docker-compose -f docker-compose.prod.yml logs -f
    echo   停止服务: docker-compose -f docker-compose.prod.yml down
    echo   重启服务: docker-compose -f docker-compose.prod.yml restart
    echo   查看状态: docker-compose -f docker-compose.prod.yml ps
) else (
    echo   查看日志: docker-compose logs -f
    echo   停止服务: docker-compose down
    echo   重启服务: docker-compose restart
    echo   查看状态: docker-compose ps
)
echo.
echo 按任意键查看日志或 Ctrl+C 退出...
pause >nul
if "%ENVIRONMENT%"=="prod" (
    docker-compose -f docker-compose.prod.yml logs -f
) else (
    docker-compose logs -f
)
goto :eof

:end_error
echo.
echo 部署失败，请检查上面的错误信息。
pause
exit /b 1
