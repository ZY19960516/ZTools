# Media Toolbox

私人媒体工具箱桌面应用，集成 JSON 工具、股票自选、截图、图片压缩、去水印、文档转换、二维码、颜色工具、超分辨率、人声分离、视频下载等功能。

## 技术栈

- **框架**: Electron 28 + Vue 3 + Vite + TypeScript
- **UI**: Element Plus
- **状态管理**: Pinia
- **路由**: Vue Router

## 功能模块

> 首页工具顺序与下列一致。

### 1. JSON 工具
- 格式化、校验、压缩、转义/去转义互转
- 虚拟滚动渲染超大 JSON 不卡死，边输入边自动格式化（防抖）
- 树视图折叠/展开、语法着色、行号
- `Ctrl+F` 全树搜索：可搜索被折叠、未滚动到的内容，命中自动展开祖先并跳转高亮

### 2. 股票自选
- 自选股实时行情
- 桌面悬浮窗显示价格和涨跌幅

### 3. 截图工具
- 全局快捷键 `Ctrl+Shift+A` 触发截图
- 拖拽框选截图区域
- 标注工具：文字、箭头、矩形、马赛克
- OCR 文字提取（Tesseract.js，支持中英文）
- 离线翻译
- 固定到桌面（悬浮窗口）

### 4. 图片压缩
- 基于 sharp 库
- 支持 JPEG / PNG / WebP 格式
- 压缩质量滑块 1-100
- 批量拖拽或选择导入，显示原始大小
- 压缩前后大小对比与压缩率
- 可选移除 EXIF 数据

### 5. 去水印
- 基于 OpenCV Inpaint 算法（sharp 实现）
- 支持图片和视频
- 操作流程：导入文件 → 框选水印区域 → 预览效果 → 处理
- 视频逐帧处理（FFmpeg 拆帧 → 处理 → 合帧）

### 6. 文档转换
- 图片转 PDF、PDF 转图片、PDF 转 Word
- 依赖 pdftoppm 等工具

### 7. 二维码生成
- 输入网址或文本生成二维码
- 支持中心 Logo、容错等级和尺寸调节

### 8. 颜色工具
- 屏幕拾色器
- HEX / RGB / HSL 格式互转
- 调色板生成、图片取色

### 9. 超分辨率工具
- 基于 Real-ESRGAN (ncnn-vulkan) 实现超分辨率放大
- 支持 2x / 3x / 4x 倍率
- 模型选择：realesrgan-x4plus / x4plus-anime / animevideov3
- 补帧：RIFE 模型，支持 2x / 4x 补帧
- 输出格式：MP4 / MKV / AVI / GIF / PNG序列
- 编码器：H.264 / H.265 / AV1
- 降噪等级：0-3
- 依赖 FFmpeg 进行视频拆帧/合帧/编码

### 10. 人声分离
- 基于 FFmpeg 的人声/伴奏分离（karaoke 中置消除）
- 支持音频与视频文件

### 11. 视频下载（URL 抓取）
- 基于 yt-dlp，支持上千个网站
- 输入 URL 自动获取视频信息（标题、时长、清晰度列表）
- 可选清晰度下载
- 批量 URL 支持（每行一个）
- 下载进度和速度显示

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
│       ├── app-common.ts     # 通用能力（文件读写/大小等）
│       ├── bin-path.ts       # 二进制路径管理
│       ├── dependency-manager.ts  # 外部依赖检查/下载
│       ├── super-resolution.ts
│       ├── video-download.ts
│       ├── image-compress.ts
│       ├── watermark-remove.ts
│       ├── doc-convert.ts
│       ├── audio-separation.ts
│       ├── color-extract.ts
│       ├── color-picker.ts
│       └── stock.ts
├── src/                      # 渲染进程（Vue）
│   ├── main.ts             # Vue入口
│   ├── App.vue
│   ├── env.d.ts            # 类型声明
│   ├── router/index.ts     # 路由配置
│   ├── styles/global.scss  # 全局样式
│   ├── views/              # 页面组件
│   │   ├── Home.vue        # 首页（工具列表）
│   │   ├── JsonTool.vue          # JSON 工具
│   │   ├── StockWatch.vue        # 股票自选
│   │   ├── StockFloat.vue        # 股票桌面悬浮窗
│   │   ├── Screenshot.vue        # 截图工具页面
│   │   ├── ScreenshotOverlay.vue # 截图覆盖层
│   │   ├── ScreenshotPin.vue     # 固定截图窗口
│   │   ├── ImageCompress.vue     # 图片压缩
│   │   ├── WatermarkRemove.vue   # 去水印
│   │   ├── DocConvert.vue        # 文档转换
│   │   ├── QrCode.vue            # 二维码生成
│   │   ├── ColorTool.vue         # 颜色工具
│   │   ├── ColorPickOverlay.vue  # 屏幕拾色覆盖层
│   │   ├── SuperResolution.vue   # 超分辨率
│   │   ├── AudioSeparation.vue   # 人声分离
│   │   └── VideoDownload.vue     # 视频下载
│   ├── components/          # 共享组件
│   └── utils/              # 纯逻辑工具（json-tree、color，含单元测试）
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

### 测试

纯逻辑（`src/utils/`）用 Vitest 覆盖单元测试：

```bash
pnpm test        # 运行一次
pnpm test:watch  # 监听模式
```

## License

MIT
