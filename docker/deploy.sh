#!/bin/bash

# 医疗问卷系统 Docker 部署脚本
# 使用方法: ./deploy.sh [dev|prod] [--ssl]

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

# 显示帮助信息
show_help() {
    echo "医疗问卷系统 Docker 部署脚本"
    echo ""
    echo "使用方法:"
    echo "  $0 [dev|prod] [--ssl] [--ngrok]"
    echo ""
    echo "参数:"
    echo "  dev     开发环境部署 (默认)"
    echo "  prod    生产环境部署"
    echo "  --ssl   启用 SSL 配置 (仅生产环境)"
    echo "  --ngrok 启用 Ngrok 内网穿透"
    echo ""
    echo "示例:"
    echo "  $0 dev --ngrok          # 开发环境 + Ngrok"
    echo "  $0 prod --ssl           # 生产环境 + SSL"
    echo ""
}

# 检查 Docker 和 Docker Compose
check_dependencies() {
    log_info "检查依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose 未安装，请先安装 Docker Compose"
        exit 1
    fi
    
    log_success "依赖检查通过"
}

# 检查环境变量文件
check_env_file() {
    if [ ! -f ".env" ]; then
        if [ -f ".env.example" ]; then
            log_warning ".env 文件不存在，正在从 .env.example 创建..."
            cp .env.example .env
            log_warning "请编辑 .env 文件并设置正确的配置值"
            read -p "按 Enter 继续..."
        else
            log_error ".env 和 .env.example 文件都不存在"
            exit 1
        fi
    fi
}

# 创建必要的目录
create_directories() {
    log_info "创建必要的目录..."
    
    mkdir -p docker/ssl
    mkdir -p docker/backup
    mkdir -p docker/certbot-webroot
    mkdir -p uploads
    
    log_success "目录创建完成"
}

# 生成自签名证书 (开发环境)
generate_self_signed_cert() {
    if [ ! -f "docker/ssl/nginx-selfsigned.crt" ]; then
        log_info "生成自签名 SSL 证书..."
        
        openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
            -keyout docker/ssl/nginx-selfsigned.key \
            -out docker/ssl/nginx-selfsigned.crt \
            -subj "/C=CN/ST=State/L=City/O=Organization/CN=localhost"
        
        log_success "自签名证书生成完成"
    fi
}

# 部署开发环境
deploy_dev() {
    log_info "部署开发环境..."
    
    generate_self_signed_cert
    
    # 构建 Docker Compose 命令
    COMPOSE_CMD="docker-compose"
    
    if [ "$ENABLE_NGROK" = true ]; then
        COMPOSE_CMD="$COMPOSE_CMD --profile ngrok"
    fi
    
    # 停止现有容器
    $COMPOSE_CMD down
    
    # 启动服务
    $COMPOSE_CMD up -d --build
    
    log_success "开发环境部署完成"
    
    # 显示访问信息
    echo ""
    log_info "服务访问信息:"
    echo "  应用地址: http://localhost"
    echo "  HTTPS地址: https://localhost (自签名证书)"
    echo "  MongoDB: localhost:27017"
    
    if [ "$ENABLE_NGROK" = true ]; then
        echo "  Ngrok 管理: http://localhost:4040"
    fi
}

# 部署生产环境
deploy_prod() {
    log_info "部署生产环境..."
    
    # 检查必要的环境变量
    if [ -z "$DOMAIN_NAME" ] || [ -z "$SSL_EMAIL" ]; then
        log_error "生产环境需要设置 DOMAIN_NAME 和 SSL_EMAIL 环境变量"
        exit 1
    fi
    
    # 选择 Nginx 配置
    if [ "$ENABLE_SSL" = true ]; then
        log_info "使用 SSL 配置..."
        cp docker/nginx-ssl.conf docker/nginx.conf
        
        # 设置 SSL 证书
        log_info "设置 SSL 证书..."
        docker-compose -f docker-compose.prod.yml --profile ssl-setup run --rm certbot
    else
        log_info "使用标准配置..."
    fi
    
    # 停止现有容器
    docker-compose -f docker-compose.prod.yml down
    
    # 启动服务
    docker-compose -f docker-compose.prod.yml up -d --build
    
    log_success "生产环境部署完成"
    
    # 显示访问信息
    echo ""
    log_info "服务访问信息:"
    if [ "$ENABLE_SSL" = true ]; then
        echo "  应用地址: https://$DOMAIN_NAME"
    else
        echo "  应用地址: http://$DOMAIN_NAME"
    fi
}

# 主函数
main() {
    # 解析参数
    ENVIRONMENT="dev"
    ENABLE_SSL=false
    ENABLE_NGROK=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            dev|prod)
                ENVIRONMENT="$1"
                shift
                ;;
            --ssl)
                ENABLE_SSL=true
                shift
                ;;
            --ngrok)
                ENABLE_NGROK=true
                shift
                ;;
            -h|--help)
                show_help
                exit 0
                ;;
            *)
                log_error "未知参数: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 检查 SSL 参数
    if [ "$ENABLE_SSL" = true ] && [ "$ENVIRONMENT" != "prod" ]; then
        log_error "--ssl 参数只能在生产环境使用"
        exit 1
    fi
    
    log_info "开始部署 $ENVIRONMENT 环境..."
    
    # 执行部署步骤
    check_dependencies
    check_env_file
    create_directories
    
    # 加载环境变量
    source .env
    
    if [ "$ENVIRONMENT" = "prod" ]; then
        deploy_prod
    else
        deploy_dev
    fi
    
    log_success "部署完成！"
}

# 执行主函数
main "$@"
