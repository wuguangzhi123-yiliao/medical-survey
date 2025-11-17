#!/bin/bash
# ==================== Android APP 构建脚本 ====================
# 用途：一键构建Android应用
# 服务器地址：http://192.168.1.27:5001

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

print_step() {
    echo -e "${BLUE}$1${NC}"
}

echo "========================================"
echo "  医疗问卷调查 - Android APP 构建"
echo "========================================"
echo ""
echo "服务器地址: http://192.168.1.27:5001"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    print_error "Node.js 未安装，请先安装 Node.js"
    exit 1
fi

# 检查 npm
if ! command -v npm &> /dev/null; then
    print_error "npm 未安装"
    exit 1
fi

print_info "环境检查通过"
echo ""

# 1. 安装依赖（如果需要）
if [ ! -d "node_modules" ]; then
    print_step "[1/4] 安装依赖..."
    npm install
else
    print_step "[1/4] 依赖已安装，跳过"
fi

echo ""

# 2. 构建Web资源
print_step "[2/4] 构建Web资源..."
npm run build

echo ""

# 3. 同步到Capacitor
print_step "[3/4] 同步到Capacitor..."
npx cap sync android

echo ""

# 4. 打开Android Studio
print_step "[4/4] 打开Android Studio..."
npx cap open android

echo ""
echo "========================================"
print_info "构建完成！"
echo ""
echo "后续步骤（在Android Studio中）："
echo "  1. 等待Gradle同步完成"
echo "  2. 点击 Build > Build Bundle(s) / APK(s) > Build APK(s)"
echo "  3. APK位置: android/app/build/outputs/apk/release/"
echo ""
echo "提示："
echo "  - 首次构建可能需要较长时间"
echo "  - 确保已安装Android SDK"
echo "  - 如需签名，配置签名密钥"
echo "========================================"
echo ""

