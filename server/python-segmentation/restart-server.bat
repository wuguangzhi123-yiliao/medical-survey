@echo off
echo ==========================================
echo    重启 Python 分割服务器
echo ==========================================
echo.

echo [1/3] 停止现有服务...
taskkill /F /IM python.exe /FI "WINDOWTITLE eq *app.py*" 2>nul
timeout /t 2 /nobreak >nul

echo [2/3] 激活虚拟环境...
call venv\Scripts\activate

echo [3/3] 启动服务器...
echo.
echo 服务器启动中...
echo 访问地址: http://localhost:7504/admin/login
echo.
python app.py

pause

