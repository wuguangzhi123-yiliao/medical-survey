# APP�?服务器地址配置说明

## 📱 当前配置

**服务器地址**: `http://182.45.244.122:8580`

### 已更新的配置

�? **1. 平台工具�?** (`src/utils/platform.ts`)
- 原生�?（Android/iOS�?: `http://182.45.244.122:8580/api`
- Web�?: `http://182.45.244.122:8580/api`

�? **2. 生产�?境配�?** (`.env.production`)
- `VITE_API_URL=http://182.45.244.122:8580/api`

## 🔧 重新构建APP

�?改服务器地址后，需要重新构建和安�?�APP�?

### Android 构建步�??

```bash
# 1. 构建Web资源
npm run build

# 2. 同�?�到Capacitor
npx cap sync android

# 3. 打开Android Studio
npx cap open android

# 4. 在Android Studio�?构建APK
# Build > Build Bundle(s) / APK(s) > Build APK(s)
```

### �?速构建脚�?（Windows�?

```cmd
@echo off
echo 正在构建Android应用...
echo.

echo [1/3] 构建Web资源...
call npm run build

echo [2/3] 同�?�到Capacitor...
call npx cap sync android

echo [3/3] 打开Android Studio...
call npx cap open android

echo.
echo 完成！�?�在Android Studio�?构建APK
pause
```

将上述内容保存为 `build-android.bat` 并运行�?

### �?速构建脚�?（Linux/Mac�?

```bash
#!/bin/bash
echo "正在构建Android应用..."
echo ""

echo "[1/3] 构建Web资源..."
npm run build

echo "[2/3] 同�?�到Capacitor..."
npx cap sync android

echo "[3/3] 打开Android Studio..."
npx cap open android

echo ""
echo "完成！�?�在Android Studio�?构建APK"
```

将上述内容保存为 `build-android.sh`，添加执行权限并运�?�：
```bash
chmod +x build-android.sh
./build-android.sh
```

## 📋 配置验证

### 1. 检查配�?�?否生�?

在APP�?查看网络请求地址�?

```typescript
// 在浏览器控制台或APP调试�?运�??
import { PlatformUtil } from './src/utils/platform';
console.log('API Base URL:', PlatformUtil.getApiBaseUrl());
// 应�?�输�?: http://182.45.244.12285807/api
```

### 2. 测试连接

在APP�?提交一�?测试�?卷，观察�?
- 网络请求�?否发送到正确的服务器
- �?否能正常提交和接收响�?

### 3. 查看网络日志

**Android调试**:
```bash
# 查看网络请求日志
adb logcat | grep -i "http"
```

**Chrome DevTools**:
1. 打开 `chrome://inspect`
2. 连接Android设�??
3. 打开APP的DevTools
4. 查看 Network 标�??

## 🌐 不同�?境配�?

### 开发环境（�?地测试）

�?�? `src/utils/platform.ts`:
```typescript
static getApiBaseUrl(): string {
  if (this.isNative()) {
    // 开发环境：使用�?地服务器
    return 'http://192.168.1.100:5001/api'; // 替换为你的本地IP
  }
  return 'http://localhost:5001/api';
}
```

### 生产�?境（服务器部署）

```typescript
static getApiBaseUrl(): string {
  if (this.isNative()) {
    // 生产�?境：使用服务器地址
    return 'http://182.45.244.122:8580/api';
  }
  return 'http://182.45.244.122:8580/api';
}
```

## ⚠️ 注意事项

### 1. HTTP vs HTTPS

当前使用 HTTP 协�??。�?�果将来升级�? HTTPS�?

**Android** - 需要在 `android/app/src/main/AndroidManifest.xml` �?配置网络安全�?

```xml
<application
    android:usesCleartextTraffic="true"  <!-- HTTP需要�?�项 -->
    ...>
```

使用 HTTPS 时可以移除�?�配�?�?

### 2. 网络权限

�?�? `android/app/src/main/AndroidManifest.xml` 包含网络权限�?

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
```

### 3. CORS配置

�?保后�?服务器允许APP的跨域�?�求。在 `server/python-segmentation/app.py` �?已配�?�?

```python
from flask_cors import CORS
CORS(app)  # 允�?�所有来�?
```

## 🔍 调试技�?

### 查看实际请求地址

�? `src/services/api.ts` �?添加日志�?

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

### 测试服务器连�?

```typescript
// 在APP�?动时测试连接
import { healthApi } from './services/api';

async function testConnection() {
  try {
    const result = await healthApi.check();
    console.log('�? 服务器连接成�?:', result);
  } catch (error) {
    console.error('�? 服务器连接失�?:', error);
  }
}

testConnection();
```

## 📊 配置总结

| 配置�? | 位置 | 当前�? |
|--------|------|--------|
| API基�?�地址 | `src/utils/platform.ts` | `http://182.45.244.12285807/api` |
| �?境变�? | `.env.production` | `VITE_API_URL=http://182.45.244.12285807/api` |
| 服务器�??�? | `docker-compose.yml` | 85807` |
| MongoDB�?�? | `docker-compose.yml` | `27018` |

## 🚀 部署清单

构建和发布新版本APP时的检查清单：

- [ ] �?认服务器地址正确
- [ ] �?认服务器已启动并�?访问
- [ ] 运�?? `npm run build` 构建Web资源
- [ ] 运�?? `npx cap sync android` 同�?�到Capacitor
- [ ] 在Android Studio�?构建APK
- [ ] 测试APK�?否能正常连接服务�?
- [ ] 测试核心功能（拍照、提交、查看）
- [ ] 更新版本号（如需要）

## 💡 常�?�问�?

**Q: APP无法连接服务�?�?**

A: 检查以下几点：
1. 服务器是否�?�在运�?�：访问 `http://182.45.244.12285807/health`
2. 手机网络�?否�?�常
3. 防火墙是否开放了�?�?85807
4. APP配置�?的IP地址�?否�?�确

**Q: 需要修改服务器地址怎么办？**

A: 
1. �?�? `src/utils/platform.ts` �?的地址
2. 重新构建：`npm run build`
3. 同�?�：`npx cap sync android`
4. 重新打包APK

**Q: 如何切换开�?/生产�?境？**

A: �?以使用环境变量：

```typescript
static getApiBaseUrl(): string {
  // 优先使用�?境变�?
  const envApi = import.meta.env.VITE_API_URL;
  if (envApi) return envApi;
  
  // 默�?�地址
  return 'http://182.45.244.122:8580/api';
}
```

然后创建 `.env.development` �? `.env.production` 文件�?

---

**最后更�?**: 2025-10-21

