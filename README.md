# Media Toolbox

私人媒体工具箱桌面应用，集成截图、超分辨率、视频下载、图片压缩、去水印等功能。

## 技术栈

- **框架**: Electron 28 + Vue 3 + Vite + TypeScript
- **UI**: Element Plus
- **状态管理**: Pinia
- **路由**: Vue Router

## 功能模块

### 1. 截图工具
- 全局快捷键 `Ctrl+Shift+A` 触发截图
- 拖拽框选截图区域
- 标注工具：文字、箭头、矩形、马赛克
- OCR 文字提取（Tesseract.js，支持中英文）
- 离线翻译
- 固定到桌面（悬浮窗口）

### 2. 超分辨率工具
- 基于 Real-ESRGAN (ncnn-vulkan) 实现超分辨率放大
- 支持 2x / 3x / 4x 倍率
- 模型选择：realesrgan-x4plus / x4plus-anime / animevideov3
- 补帧：RIFE 模型，支持 2x / 4x 补帧
- 输出格式：MP4 / MKV / AVI / GIF / PNG序列
- 编码器：H.264 / H.265 / AV1
- 降噪等级：0-3
- 依赖 FFmpeg 进行视频拆帧/合帧/编码

### 3. URL视频抓取
- 基于 yt-dlp，支持上千个网站
- 输入 URL 自动获取视频信息（标题、时长、清晰度列表）
- 可选清晰度下载
- 批量 URL 支持（每行一个）
- 下载进度和速度显示

### 4. 图片压缩
- 基于 sharp 库
- 支持 JPEG / PNG / WebP 格式
- 压缩质量滑块 1-100
- 批量拖拽导入
- 压缩前后大小对比
- 可选移除 EXIF 数据

### 5. 去水印
- 基于 OpenCV Inpaint 算法（sharp 实现）
- 支持图片和视频
- 操作流程：导入文件 → 框选水印区域 → 预览效果 → 处理
- 视频逐帧处理（FFmpeg 拆帧 → 处理 → 合帧）

## 环境要求

- Node.js >= 18
- pnpm（推荐）或 npm

## 安装与运行

```bash
# 安装依赖
pnpm install

# 开发模式运行
pnpm run dev

# 构建打包（Windows）
pnpm run electron:build:win
```

## 外部依赖（二进制文件）

应用依赖会在安装包构建前下载到 `resources/bin/`，并通过 `electron-builder.yml` 的 `extraResources` 打进安装包。客户安装后即可使用，不需要再单独安装引擎。

`pnpm run electron:build` 和 `pnpm run electron:build:win` 会先自动执行 `node scripts/download-deps.js`，确保打包时内置完整引擎。开发环境如果缺少依赖，也可以手动运行 `pnpm run prepare:deps`。

| 文件 | 用途 | 下载地址 |
|------|------|----------|
| ffmpeg.exe | 视频编解码 | https://www.gyan.dev/ffmpeg/builds/ |
| ffprobe.exe | 视频信息读取 | 同上 |
| realesrgan-ncnn-vulkan.exe | 超分辨率 | https://github.com/xinntao/Real-ESRGAN/releases |
| rife-ncnn-vulkan.exe | 视频补帧 | https://github.com/nihui/rife-ncnn-vulkan/releases |
| yt-dlp.exe | 视频下载 | https://github.com/yt-dlp/yt-dlp/releases |

AI 模型文件放置到 `resources/models/` 目录：
- Real-ESRGAN 模型文件（从 release 包中提取 models 目录内容）
- RIFE v4.6 模型文件

## 打包说明

使用 `electron-builder` 打包，配置见 `electron-builder.yml`。

- 打包输出目录：`release/`
- 打包格式：Windows NSIS 安装包
- `resources/bin/` 和 `resources/models/` 会被打包到 `extraResources` 中
- 打包后安装即可使用，无需额外配置

```bash
# 打包 Windows 安装包
pnpm run electron:build:win
```

## 项目结构

```
media-toolbox/
├── electron/                 # 主进程代码
│   ├── main.ts              # 入口，窗口管理
│   ├── preload.ts           # 预加载脚本，API桥接
│   ├── screenshot/          # 截图功能
│   │   └── handler.ts      # 截图IPC处理
│   └── services/            # 各工具后端服务
│       ├── bin-path.ts      # 二进制路径管理
│       ├── super-resolution.ts
│       ├── video-download.ts
│       ├── image-compress.ts
│       └── watermark-remove.ts
├── src/                      # 渲染进程（Vue）
│   ├── main.ts             # Vue入口
│   ├── App.vue
│   ├── env.d.ts            # 类型声明
│   ├── router/index.ts     # 路由配置
│   ├── styles/global.scss  # 全局样式
│   ├── views/              # 页面组件
│   │   ├── Home.vue        # 首页（工具列表）
│   │   ├── Screenshot.vue  # 截图工具页面
│   │   ├── ScreenshotOverlay.vue  # 截图覆盖层
│   │   ├── ScreenshotPin.vue     # 固定截图窗口
│   │   ├── SuperResolution.vue   # 超分辨率
│   │   ├── VideoDownload.vue     # 视频下载
│   │   ├── ImageCompress.vue     # 图片压缩
│   │   └── WatermarkRemove.vue   # 去水印
│   ├── components/          # 共享组件
│   └── stores/             # Pinia状态管理
├── resources/
│   ├── bin/                # 外部二进制文件
│   └── models/             # AI模型文件
├── build/                  # 打包资源（图标等）
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── electron-builder.yml
└── README.md
```

## 开发说明

### 添加新工具

1. 在 `electron/services/` 添加后端服务
2. 在 `electron/preload.ts` 暴露 API
3. 在 `electron/main.ts` 注册 IPC Handler
4. 在 `src/views/` 添加前端页面
5. 在 `src/router/index.ts` 添加路由
6. 在 `src/views/Home.vue` 的 tools 数组中添加入口

### 调试

开发模式下会自动打开 DevTools。主进程日志输出在终端，渲染进程日志在浏览器开发者工具中。

## License

MIT
