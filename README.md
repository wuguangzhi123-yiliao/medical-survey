# 医疗问卷调查系统

一个功能完整的医疗问卷调查应用，支持拍照、移动端、OCR识别等功能。

## 功能特性

- 📱 **移动端支持** - 基于 Capacitor 的 iOS/Android 原生应用
- 📸 **拍照功能** - 支持人脸识别、舌诊拍照等
- 🔍 **OCR 识别** - 集成 CnOCR 进行文字识别
- 📊 **问卷管理** - 完整的问卷创建、编辑、查看功能
- 🎨 **现代化 UI** - 基于 React + TypeScript + Tailwind CSS
- 🐳 **Docker 部署** - 支持一键 Docker 部署

## 技术栈

### 前端
- React 18
- TypeScript
- Vite
- Tailwind CSS
- Capacitor (移动端)
- React Hook Form
- Zod (表单验证)

### 后端服务
- Python Flask (OCR 服务)
- MongoDB (数据存储)
- CnOCR (文字识别)
- YOLOv8 (图像分割)

## 快速开始

### 开发环境

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
```

### 移动端开发

```bash
# 同步到移动端
npm run cap:sync

# 打开 iOS 项目
npm run cap:open:ios

# 打开 Android 项目
npm run cap:open:android
```

### Docker 部署

详细部署说明请参考 [README-部署.md](./README-部署.md)

```bash
# Linux/Mac
./deploy-docker.sh start

# Windows
deploy-docker.bat start
```

## 项目结构

```
.
├── src/                    # 前端源代码
│   ├── components/         # React 组件
│   ├── pages/             # 页面组件
│   ├── services/          # API 服务
│   ├── utils/             # 工具函数
│   └── types/             # TypeScript 类型定义
├── server/                # 后端服务
│   ├── python-segmentation/  # Python 图像处理服务
│   └── CnOCR-master/      # OCR 识别服务
├── android/               # Android 原生项目
├── ios/                   # iOS 原生项目
└── docs/                  # 项目文档
```

## 文档

- [前端开发指南](./docs/前端开发指南.md)
- [后端开发指南](./docs/后端开发指南.md)
- [移动端开发指南](./docs/移动端开发指南.md)
- [Docker 部署指南](./README-部署.md)
- [系统架构设计](./docs/系统架构设计文档.md)

## 许可证

Private

## 联系方式

如有问题，请提交 Issue 或联系项目维护者。

