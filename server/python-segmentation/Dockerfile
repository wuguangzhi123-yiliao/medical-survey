# ==================== Python Flask 后端服务 Dockerfile ====================
# 医疗问卷调查系统 - 后端服务容器

FROM python:3.11-slim

# 设置工作目录
WORKDIR /app

# 安装系统依赖（精简版 - 仅管理后台所需）
# - curl: 健康检查和下载工具
# - dumb-init: 进程管理工具，优雅处理信号
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    dumb-init \
    && rm -rf /var/lib/apt/lists/*

# 复制依赖文件
COPY requirements.txt .

# 安装 Python 依赖
# 使用清华镜像源加速下载
RUN pip install --no-cache-dir -i https://pypi.tuna.tsinghua.edu.cn/simple \
    --upgrade pip setuptools wheel && \
    pip install --no-cache-dir -i https://pypi.tuna.tsinghua.edu.cn/simple \
    -r requirements.txt

# 复制应用代码
COPY app.py .
COPY docker-entrypoint.sh .

# 创建必要的目录
RUN mkdir -p /app/uploads /app/models /app/static /app/templates

# 复制管理后台模板文件
COPY templates/ ./templates/

# 复制管理后台静态文件
COPY static/ ./static/

# 设置执行权限
RUN chmod +x docker-entrypoint.sh

# 暴露端口
EXPOSE 5001

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=60s \
    CMD python -c "import requests; requests.get('http://localhost:5001/health', timeout=5)"

# 使用 dumb-init 作为 PID 1，优雅处理信号
ENTRYPOINT ["dumb-init", "--"]

# 启动应用
CMD ["bash", "docker-entrypoint.sh"]
