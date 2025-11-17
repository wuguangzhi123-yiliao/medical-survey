# APP端服务器地址配置说明

## 📱 当前配置

**服务器地址**: `http://182.45.244.122:4107`

### 已更新的配置

✅ **1. 平台工具类** (`src/utils/platform.ts`)
- 原生端（Android/iOS）: `http://182.45.244.122:4107/api`
- Web端: `http://182.45.244.122:4107/api`

✅ **2. 生产环境配置** (`.env.production`)
- `VITE_API_URL=http://182.45.244.122:4107/api`

## 🔧 重新构建APP

修改服务器地址后，需要重新构建和安装APP：

### Android 构建步骤

```bash
# 1. 构建Web资源
npm run build

# 2. 同步到Capacitor
npx cap sync android

# 3. 打开Android Studio
npx cap open android

# 4. 在Android Studio中构建APK
# Build > Build Bundle(s) / APK(s) > Build APK(s)
```

### 快速构建脚本（Windows）

```cmd
@echo off
echo 正在构建Android应用...
echo.

echo [1/3] 构建Web资源...
call npm run build

echo [2/3] 同步到Capacitor...
call npx cap sync android

echo [3/3] 打开Android Studio...
call npx cap open android

echo.
echo 完成！请在Android Studio中构建APK
pause
```

将上述内容保存为 `build-android.bat` 并运行。

### 快速构建脚本（Linux/Mac）

```bash
#!/bin/bash
echo "正在构建Android应用..."
echo ""

echo "[1/3] 构建Web资源..."
npm run build

echo "[2/3] 同步到Capacitor..."
npx cap sync android

echo "[3/3] 打开Android Studio..."
npx cap open android

echo ""
echo "完成！请在Android Studio中构建APK"
```

将上述内容保存为 `build-android.sh`，添加执行权限并运行：
```bash
chmod +x build-android.sh
./build-android.sh
```

## 📋 配置验证

### 1. 检查配置是否生效

在APP中查看网络请求地址：

```typescript
// 在浏览器控制台或APP调试中运行
import { PlatformUtil } from './src/utils/platform';
console.log('API Base URL:', PlatformUtil.getApiBaseUrl());
// 应该输出: http://182.45.244.122:4107/api
```

### 2. 测试连接

在APP中提交一个测试问卷，观察：
- 网络请求是否发送到正确的服务器
- 是否能正常提交和接收响应

### 3. 查看网络日志

**Android调试**:
```bash
# 查看网络请求日志
adb logcat | grep -i "http"
```

**Chrome DevTools**:
1. 打开 `chrome://inspect`
2. 连接Android设备
3. 打开APP的DevTools
4. 查看 Network 标签

## 🌐 不同环境配置

### 开发环境（本地测试）

修改 `src/utils/platform.ts`:
```typescript
static getApiBaseUrl(): string {
  if (this.isNative()) {
    // 开发环境：使用本地服务器
    return 'http://192.168.1.100:5001/api'; // 替换为你的本地IP
  }
  return 'http://localhost:5001/api';
}
```

### 生产环境（服务器部署）

```typescript
static getApiBaseUrl(): string {
  if (this.isNative()) {
    // 生产环境：使用服务器地址
    return 'http://182.45.244.122:4107/api';
  }
  return 'http://182.45.244.122:4107/api';
}
```

## ⚠️ 注意事项

### 1. HTTP vs HTTPS

当前使用 HTTP 协议。如果将来升级到 HTTPS：

**Android** - 需要在 `android/app/src/main/AndroidManifest.xml` 中配置网络安全：

```xml
<application
    android:usesCleartextTraffic="true"  <!-- HTTP需要此项 -->
    ...>
```

使用 HTTPS 时可以移除此配置。

### 2. 网络权限

确保 `android/app/src/main/AndroidManifest.xml` 包含网络权限：

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
```

### 3. CORS配置

确保后端服务器允许APP的跨域请求。在 `server/python-segmentation/app.py` 中已配置：

```python
from flask_cors import CORS
CORS(app)  # 允许所有来源
```

## 🔍 调试技巧

### 查看实际请求地址

在 `src/services/api.ts` 中添加日志：

```typescript
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  // 添加日志
  console.log('🌐 API Request:', url);
  console.log('📦 Options:', options);
  
  // ... 其余代码
}
```

### 测试服务器连接

```typescript
// 在APP启动时测试连接
import { healthApi } from './services/api';

async function testConnection() {
  try {
    const result = await healthApi.check();
    console.log('✅ 服务器连接成功:', result);
  } catch (error) {
    console.error('❌ 服务器连接失败:', error);
  }
}

testConnection();
```

## 📊 配置总结

| 配置项 | 位置 | 当前值 |
|--------|------|--------|
| API基础地址 | `src/utils/platform.ts` | `http://182.45.244.122:4107/api` |
| 环境变量 | `.env.production` | `VITE_API_URL=http://182.45.244.122:4107/api` |
| 服务器端口 | `docker-compose.yml` | `4107` |
| MongoDB端口 | `docker-compose.yml` | `27018` |

## 🚀 部署清单

构建和发布新版本APP时的检查清单：

- [ ] 确认服务器地址正确
- [ ] 确认服务器已启动并可访问
- [ ] 运行 `npm run build` 构建Web资源
- [ ] 运行 `npx cap sync android` 同步到Capacitor
- [ ] 在Android Studio中构建APK
- [ ] 测试APK是否能正常连接服务器
- [ ] 测试核心功能（拍照、提交、查看）
- [ ] 更新版本号（如需要）

## 💡 常见问题

**Q: APP无法连接服务器？**

A: 检查以下几点：
1. 服务器是否正在运行：访问 `http://182.45.244.122:4107/health`
2. 手机网络是否正常
3. 防火墙是否开放了端口 4107
4. APP配置中的IP地址是否正确

**Q: 需要修改服务器地址怎么办？**

A: 
1. 修改 `src/utils/platform.ts` 中的地址
2. 重新构建：`npm run build`
3. 同步：`npx cap sync android`
4. 重新打包APK

**Q: 如何切换开发/生产环境？**

A: 可以使用环境变量：

```typescript
static getApiBaseUrl(): string {
  // 优先使用环境变量
  const envApi = import.meta.env.VITE_API_URL;
  if (envApi) return envApi;
  
  // 默认地址
  return 'http://182.45.244.122:4107/api';
}
```

然后创建 `.env.development` 和 `.env.production` 文件。

---

**最后更新**: 2025-10-21

