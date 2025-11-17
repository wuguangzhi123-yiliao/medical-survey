#!/bin/bash
# ==================== Docker 部署脚本 ====================
# 用途：一键部署医疗问卷调查系统到 Docker
# 使用方法：bash deploy-docker.sh [start|stop|restart|logs|status]

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 项目名称
PROJECT_NAME="medical-survey"

# 打印带颜色的消息
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# 检查 Docker 是否安装
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        print_error "Docker Compose 未安装，请先安装 Docker Compose"
        exit 1
    fi
    
    print_info "Docker 环境检查通过"
}

# 创建必要的目录
setup_directories() {
    print_info "创建必要的目录..."
    
    mkdir -p server/uploads
    mkdir -p server/python-segmentation/models
    
    # 设置权限（Linux/Mac）
    if [[ "$OSTYPE" != "msys" && "$OSTYPE" != "win32" ]]; then
        chmod -R 755 server/uploads
        chmod -R 755 server/python-segmentation/models
    fi
    
    print_info "目录创建完成"
}

# 检查模型文件
check_models() {
    MODEL_FILE="server/python-segmentation/models/face_parsing.farl.celebm.main_ema_181500_jit.pt"
    
    if [ ! -f "$MODEL_FILE" ]; then
        print_warning "FARL 模型文件未找到: $MODEL_FILE"
        print_warning "系统将在首次启动时自动下载模型文件（约 300MB）"
        print_warning "如果您已有模型文件，请将其放置在上述路径"
    else
        print_info "FARL 模型文件已存在"
    fi
}

# 启动服务
start_services() {
    print_info "正在启动服务..."
    
    # 使用 docker compose 或 docker-compose
    if docker compose version &> /dev/null; then
        docker compose up -d
    else
        docker-compose up -d
    fi
    
    print_info "服务启动完成"
    print_info "等待服务就绪..."
    
    sleep 10
    
    # 检查服务状态
    if docker compose version &> /dev/null; then
        docker compose ps
    else
        docker-compose ps
    fi
    
    echo ""
    print_info "===================================="
    print_info "服务访问地址："
    print_info "  - 后端 API: http://182.45.244.122:4107"
    print_info "  - 健康检查: http://182.45.244.122:4107/health"
    print_info "  - API 文档: http://182.45.244.122:4107/api/health"
    print_info "  - 管理后台: http://182.45.244.122:4107/admin"
    print_info ""
    print_info "默认管理员账号："
    print_info "  - 用户名: admin"
    print_info "  - 密码: admin123"
    print_info "===================================="
}

# 停止服务
stop_services() {
    print_info "正在停止服务..."
    
    if docker compose version &> /dev/null; then
        docker compose down
    else
        docker-compose down
    fi
    
    print_info "服务已停止"
}

# 重启服务
restart_services() {
    print_info "正在重启服务..."
    
    stop_services
    sleep 2
    start_services
}

# 查看日志
view_logs() {
    print_info "查看服务日志（Ctrl+C 退出）..."
    
    if docker compose version &> /dev/null; then
        docker compose logs -f
    else
        docker-compose logs -f
    fi
}

# 查看服务状态
check_status() {
    print_info "服务状态："
    
    if docker compose version &> /dev/null; then
        docker compose ps
    else
        docker-compose ps
    fi
    
    echo ""
    print_info "服务健康检查："
    
    # 检查后端服务
    if curl -s http://localhost:4107/health > /dev/null 2>&1; then
        print_info "✅ 后端服务运行正常"
    else
        print_warning "⚠️  后端服务可能未就绪"
    fi
}

# 清理数据
clean_data() {
    print_warning "此操作将删除所有 Docker 容器、卷和数据！"
    read -p "确认继续？(yes/no): " confirm
    
    if [ "$confirm" != "yes" ]; then
        print_info "操作已取消"
        exit 0
    fi
    
    print_info "正在清理..."
    
    if docker compose version &> /dev/null; then
        docker compose down -v
    else
        docker-compose down -v
    fi
    
    print_info "清理完成"
}

# 主函数
main() {
    check_docker
    
    case "${1:-start}" in
        start)
            setup_directories
            check_models
            start_services
            ;;
        stop)
            stop_services
            ;;
        restart)
            restart_services
            ;;
        logs)
            view_logs
            ;;
        status)
            check_status
            ;;
        clean)
            clean_data
            ;;
        *)
            echo "用法: $0 {start|stop|restart|logs|status|clean}"
            echo ""
            echo "命令说明："
            echo "  start   - 启动服务"
            echo "  stop    - 停止服务"
            echo "  restart - 重启服务"
            echo "  logs    - 查看日志"
            echo "  status  - 查看状态"
            echo "  clean   - 清理数据（危险操作）"
            exit 1
            ;;
    esac
}

main "$@"

