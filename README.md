# 问卷拍照应用

一个现代化的基于Web的问卷调查应用，集成了相机功能，允许用户直接在网页浏览器中拍照。

## 功能特性

### 📋 问卷功能
- **多种问题类型**：文本输入、多选题、评分量表和拍照功能
- **分段式导航**：将问卷组织成逻辑段落，支持进度跟踪
- **表单验证**：全面的客户端验证，实时反馈
- **自动保存**：自动将草稿保存到本地存储，防止数据丢失
- **响应式设计**：在桌面、平板和移动设备上无缝运行

### 📸 相机集成
- **实时相机预览**：实时相机画面，支持设备相机访问
- **照片拍摄**：使用浏览器原生相机API进行高质量照片拍摄
- **多相机支持**：在移动设备上可切换前后摄像头
- **照片管理**：预览、重拍和管理已拍摄的照片
- **文件上传**：支持从设备相册上传照片
- **照片验证**：对上传图片进行文件类型和大小验证

### 🎨 用户体验
- **现代化界面**：使用Tailwind CSS构建的简洁直观界面
- **进度跟踪**：可视化进度指示器和段落导航
- **错误处理**：优雅的错误处理，提供用户友好的消息
- **无障碍访问**：符合WCAG标准，支持ARIA标签和键盘导航
- **性能优化**：针对快速加载和流畅交互进行优化

## 技术栈

- **前端**：React 18 + TypeScript
- **构建工具**：Vite
- **样式**：Tailwind CSS
- **表单管理**：React Hook Form + Zod验证
- **图标**：Lucide React
- **相机API**：MediaDevices.getUserMedia()

## 快速开始

### 环境要求

- Node.js 16+ 和 npm/yarn
- 支持相机的现代网页浏览器
- HTTPS连接（相机访问必需）

### 安装步骤

1. **克隆仓库**
   ```bash
   git clone https://gitee.com/liuzhao521/survey-camera-app.git
   cd survey-camera-app
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **启动开发服务器**
   ```bash
   npm run dev
   ```

4. **在浏览器中打开**
   访问 `http://localhost:3000`（或终端中显示的URL）

### 生产环境构建

```bash
npm run build
npm run preview
```

## 使用说明

### 创建问卷

1. **定义问卷结构**：编辑 `src/data/sampleSurvey.ts` 或创建新的问卷配置
2. **配置问题**：添加适当类型和验证规则的问题
3. **设置拍照要求**：为特定问题启用照片附件功能
4. **测试功能**：使用内置的验证和预览功能

### 问题类型

#### 文本问题
```typescript
{
  type: 'text',
  title: '问题标题',
  required: true,
  allowPhotos: true,
  multiline: false,
  maxLength: 500,
  placeholder: '请输入您的答案...'
}
```

#### 多选题
```typescript
{
  type: 'multiple-choice',
  title: '问题标题',
  required: true,
  allowPhotos: false,
  allowMultiple: true,
  options: [
    { id: 'opt1', label: '选项1', value: 'option1' },
    { id: 'opt2', label: '选项2', value: 'option2' }
  ]
}
```

#### 评分问题
```typescript
{
  type: 'rating',
  title: '问题标题',
  required: true,
  allowPhotos: false,
  scale: {
    min: 1,
    max: 5,
    step: 1,
    labels: { min: '差', max: '优秀' }
  }
}
```

#### 拍照问题
```typescript
{
  type: 'photo',
  title: '问题标题',
  required: true,
  allowPhotos: true,
  maxPhotos: 5,
  instructions: '请拍摄清晰的照片...'
}
```

### 相机权限

应用程序需要相机权限才能正常运行：

1. **首次访问**：浏览器会提示相机访问权限
2. **权限被拒绝**：用户可以在浏览器设置中手动启用
3. **需要HTTPS**：生产环境中相机访问仅在HTTPS下工作

### 数据导出

- **自动保存**：进度自动保存到本地存储
- **导出功能**：将问卷数据下载为JSON文件
- **照片处理**：照片以base64数据URL格式存储

## 浏览器支持

- **Chrome**：53+（推荐）
- **Firefox**：36+
- **Safari**：11+
- **Edge**：12+
- **移动端**：iOS Safari 11+，Chrome Mobile 53+

## 安全与隐私

- **本地存储**：数据在提交前存储在本地
- **无需服务器**：完全客户端应用程序
- **照片隐私**：照片在本地处理，提交前不会上传
- **仅限HTTPS**：相机访问需要安全连接

## 开发说明

### 项目结构

```
src/
├── components/
│   ├── camera/          # 相机和照片组件
│   ├── survey/          # 问卷表单组件
│   └── ui/              # 可复用UI组件
├── hooks/               # 自定义React钩子
├── types/               # TypeScript类型定义
├── utils/               # 工具函数
├── data/                # 示例问卷数据
└── styles/              # 全局样式
```

### 核心组件

- **SurveyForm**：主要问卷协调器
- **CameraCapture**：相机界面和照片拍摄
- **QuestionRenderer**：动态问题类型渲染
- **PhotoGallery**：照片管理和预览

### 自定义钩子

- **useCamera**：相机访问和照片拍摄逻辑
- **表单验证**：使用Zod模式进行实时验证

## 贡献

1. Fork 仓库
2. 创建功能分支
3. 进行更改
4. 如适用，添加测试
5. 提交拉取请求

## 许可证

MIT许可证 - 详见LICENSE文件

## 支持

如有问题和疑问：
- 检查浏览器控制台的错误消息
- 确保启用HTTPS以访问相机
- 验证浏览器兼容性
- 检查浏览器设置中的相机权限
