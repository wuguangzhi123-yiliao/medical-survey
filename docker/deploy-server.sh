#!/bin/bash

# 医疗问卷拍照系统 - 服务器部署脚本
# 端口范围: 4103-4195

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查Docker和Docker Compose
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose 未安装，请先安装 Docker Compose"
        exit 1
    fi
    
    log_success "系统依赖检查通过"
}

# 检查端口占用
check_ports() {
    log_info "检查端口占用情况..."
    
    ports=(4103 4104 4105 4106 4107 4108 4109)
    occupied_ports=()
    
    for port in "${ports[@]}"; do
        if netstat -tuln | grep -q ":$port "; then
            occupied_ports+=($port)
        fi
    done
    
    if [ ${#occupied_ports[@]} -gt 0 ]; then
        log_warning "以下端口已被占用: ${occupied_ports[*]}"
        log_warning "请确保这些端口可用或修改配置文件中的端口映射"
        read -p "是否继续部署? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            log_info "部署已取消"
            exit 0
        fi
    else
        log_success "端口检查通过"
    fi
}

# 创建环境变量文件
setup_env() {
    log_info "设置环境变量..."
    
    if [ ! -f ".env.server" ]; then
        if [ -f ".env.server.example" ]; then
            cp .env.server.example .env.server
            log_warning "已创建 .env.server 文件，请编辑其中的配置"
            log_warning "特别注意修改数据库密码、JWT密钥等安全配置"
            read -p "是否现在编辑环境变量文件? (y/N): " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                ${EDITOR:-nano} .env.server
            fi
        else
            log_error ".env.server.example 文件不存在"
            exit 1
        fi
    else
        log_success "环境变量文件已存在"
    fi
}

# 创建必要的目录
create_directories() {
    log_info "创建必要的目录..."
    
    directories=(
        "docker/backup"
        "docker/ssl"
        "docker/nginx-templates"
        "uploads"
    )
    
    for dir in "${directories[@]}"; do
        if [ ! -d "$dir" ]; then
            mkdir -p "$dir"
            log_info "创建目录: $dir"
        fi
    done
    
    log_success "目录创建完成"
}

# 生成SSL证书 (自签名)
generate_ssl() {
    log_info "检查SSL证书..."
    
    if [ ! -f "docker/ssl/nginx-selfsigned.crt" ] || [ ! -f "docker/ssl/nginx-selfsigned.key" ]; then
        log_info "生成自签名SSL证书..."
        openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
            -keyout docker/ssl/nginx-selfsigned.key \
            -out docker/ssl/nginx-selfsigned.crt \
            -subj "/C=CN/ST=State/L=City/O=Organization/CN=localhost"
        log_success "SSL证书生成完成"
    else
        log_success "SSL证书已存在"
    fi
}

# 构建和启动服务
deploy_services() {
    log_info "开始部署服务..."
    
    # 停止现有服务
    log_info "停止现有服务..."
    docker-compose -f docker-compose.server.yml --env-file .env.server down 2>/dev/null || true
    
    # 构建镜像
    log_info "构建Docker镜像..."
    docker-compose -f docker-compose.server.yml --env-file .env.server build --no-cache
    
    # 启动基础服务
    log_info "启动基础服务..."
    docker-compose -f docker-compose.server.yml --env-file .env.server up -d
    
    log_success "基础服务部署完成"
}

# 部署可选服务
deploy_optional_services() {
    log_info "部署可选服务..."
    
    read -p "是否部署Redis缓存服务? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker-compose -f docker-compose.server.yml --env-file .env.server --profile redis up -d
        log_success "Redis服务部署完成"
    fi
    
    read -p "是否部署监控服务 (Prometheus + Grafana)? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker-compose -f docker-compose.server.yml --env-file .env.server --profile monitoring up -d
        log_success "监控服务部署完成"
    fi
}

# 等待服务启动
wait_for_services() {
    log_info "等待服务启动..."
    
    max_attempts=30
    attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        if curl -f http://localhost:4104/nginx-health &>/dev/null; then
            log_success "服务启动成功"
            return 0
        fi
        
        attempt=$((attempt + 1))
        log_info "等待服务启动... ($attempt/$max_attempts)"
        sleep 10
    done
    
    log_error "服务启动超时"
    return 1
}

# 显示部署信息
show_deployment_info() {
    log_success "部署完成！"
    echo
    echo "==================================="
    echo "服务访问信息:"
    echo "==================================="
    echo "HTTP访问: http://$(hostname -I | awk '{print $1}'):4104"
    echo "HTTPS访问: https://$(hostname -I | awk '{print $1}'):4105"
    echo
    echo "管理端口 (仅本地访问):"
    echo "MongoDB: localhost:4103"
    echo "Redis: localhost:4107 (如果启用)"
    echo "Prometheus: localhost:4108 (如果启用)"
    echo "Grafana: localhost:4109 (如果启用)"
    echo
    echo "==================================="
    echo "常用命令:"
    echo "==================================="
    echo "查看服务状态:"
    echo "docker-compose -f docker-compose.server.yml ps"
    echo
    echo "查看日志:"
    echo "docker-compose -f docker-compose.server.yml logs -f"
    echo
    echo "停止服务:"
    echo "docker-compose -f docker-compose.server.yml down"
    echo
    echo "重启服务:"
    echo "docker-compose -f docker-compose.server.yml restart"
    echo "==================================="
}

# 主函数
main() {
    log_info "开始部署医疗问卷拍照系统到服务器..."
    
    # 检查是否在项目根目录
    if [ ! -f "docker-compose.server.yml" ]; then
        log_error "请在项目根目录运行此脚本"
        exit 1
    fi
    
    check_dependencies
    check_ports
    setup_env
    create_directories
    generate_ssl
    deploy_services
    deploy_optional_services
    
    if wait_for_services; then
        show_deployment_info
    else
        log_error "部署失败，请检查日志"
        docker-compose -f docker-compose.server.yml --env-file .env.server logs
        exit 1
    fi
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
