@echo off
REM ==================== Android APP 构建脚本 ====================
REM 用途：一键构建Android应用
REM 服务器地址：http://192.168.1.27:5001

setlocal enabledelayedexpansion

echo ========================================
echo   医疗问卷调查 - Android APP 构建
echo ========================================
echo.
echo 服务器地址: http://192.168.1.27:5001
echo.

REM 检查 Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js 未安装，请先安装 Node.js
    pause
    exit /b 1
)

REM 检查 npm
npm --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm 未安装
    pause
    exit /b 1
)

echo [INFO] 环境检查通过
echo.

REM 1. 安装依赖（如果需要）
if not exist "node_modules\" (
    echo [1/4] 安装依赖...
    call npm install
    if errorlevel 1 (
        echo [ERROR] 依赖安装失败
        pause
        exit /b 1
    )
) else (
    echo [1/4] 依赖已安装，跳过
)

echo.

REM 2. 构建Web资源
echo [2/4] 构建Web资源...
call npm run build
if errorlevel 1 (
    echo [ERROR] Web资源构建失败
    pause
    exit /b 1
)

echo.

REM 3. 同步到Capacitor
echo [3/4] 同步到Capacitor...
call npx cap sync android
if errorlevel 1 (
    echo [ERROR] Capacitor同步失败
    pause
    exit /b 1
)

echo.

REM 4. 打开Android Studio
echo [4/4] 打开Android Studio...
call npx cap open android

echo.
echo ========================================
echo 构建完成！
echo.
echo 后续步骤（在Android Studio中）：
echo   1. 等待Gradle同步完成
echo   2. 点击 Build ^> Build Bundle(s) / APK(s) ^> Build APK(s)
echo   3. APK位置: android\app\build\outputs\apk\release\
echo.
echo 提示：
echo   - 首次构建可能需要较长时间
echo   - 确保已安装Android SDK
echo   - 如需签名，配置签名密钥
echo ========================================
echo.

pause

