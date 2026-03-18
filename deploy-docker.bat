@echo off
REM ==================== Windows Docker 部署脚本 ====================
REM 用途：一�?部署医疗�?卷调查系统到 Docker (Windows)
REM 使用方法：deploy-docker.bat [start|stop|restart|logs|status]

setlocal enabledelayedexpansion

REM 项目名称
set PROJECT_NAME=medical-survey

REM 检�? Docker �?否安�?
docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker �?安�?�，请先安�?? Docker Desktop
    exit /b 1
)

docker-compose --version >nul 2>&1
if errorlevel 1 (
    docker compose version >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Docker Compose �?安�??
        exit /b 1
    )
    set COMPOSE_CMD=docker compose
) else (
    set COMPOSE_CMD=docker-compose
)

echo [INFO] Docker �?境�?�查通过

REM 创建必�?�的�?�?
if not exist "server\uploads" mkdir "server\uploads"
if not exist "server\python-segmentation\models" mkdir "server\python-segmentation\models"

REM 检查模型文�?
set MODEL_FILE=server\python-segmentation\models\face_parsing.farl.celebm.main_ema_181500_jit.pt
if not exist "%MODEL_FILE%" (
    echo [WARNING] FARL 模型文件�?找到
    echo [WARNING] 系统将在首�?�启动时�?动下载模型文件（�? 300MB�?
)

REM 解析命令
set COMMAND=%1
if "%COMMAND%"=="" set COMMAND=start

if "%COMMAND%"=="start" goto START
if "%COMMAND%"=="stop" goto STOP
if "%COMMAND%"=="restart" goto RESTART
if "%COMMAND%"=="logs" goto LOGS
if "%COMMAND%"=="status" goto STATUS
if "%COMMAND%"=="clean" goto CLEAN

echo 用法: %0 {start^|stop^|restart^|logs^|status^|clean}
echo.
echo 命令说明�?
echo   start   - �?动服�?
echo   stop    - 停�?�服�?
echo   restart - 重启服务
echo   logs    - 查看日志
echo   status  - 查看状�?
echo   clean   - 清理数据（危险操作）
exit /b 1

:START
echo [INFO] 正在�?动服�?...
%COMPOSE_CMD% up -d
if errorlevel 1 (
    echo [ERROR] 服务�?动失�?
    exit /b 1
)
echo [INFO] 服务�?动完�?
echo [INFO] 等待服务就绪...
timeout /t 10 /nobreak >nul
%COMPOSE_CMD% ps
echo.
echo ====================================
echo 服务访问地址�?
echo   - 后�?? API: http://182.45.244.12285807
echo   - 健康检�?: http://182.45.244.122:8580/health
echo   - 管理后台: http://182.45.244.122:8580/admin
echo.
echo 默�?��?�理员账号：
echo   - 用户�?: admin
echo   - 密码: admin123
echo ====================================
goto END

:STOP
echo [INFO] 正在停�?�服�?...
%COMPOSE_CMD% down
echo [INFO] 服务已停�?
goto END

:RESTART
echo [INFO] 正在重启服务...
%COMPOSE_CMD% down
timeout /t 2 /nobreak >nul
%COMPOSE_CMD% up -d
echo [INFO] 服务重启完成
goto END

:LOGS
echo [INFO] 查看服务日志（Ctrl+C 退出）...
%COMPOSE_CMD% logs -f
goto END

:STATUS
echo [INFO] 服务状态：
%COMPOSE_CMD% ps
echo.
echo [INFO] 服务健康检查：
curl -s http://localhost:8580/health >nul 2>&1
if errorlevel 1 (
    echo [WARNING] 后�??服务�?能未就绪
) else (
    echo [INFO] 后�??服务运�?��?�常
)
goto END

:CLEAN
echo [WARNING] 此操作将删除所�? Docker 容器、卷和数�?�?
set /p CONFIRM=�?认继�?�?(yes/no): 
if not "%CONFIRM%"=="yes" (
    echo [INFO] 操作已取�?
    exit /b 0
)
echo [INFO] 正在清理...
%COMPOSE_CMD% down -v
echo [INFO] 清理完成
goto END

:END
endlocal

