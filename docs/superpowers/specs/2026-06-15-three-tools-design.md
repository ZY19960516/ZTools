# 三个新工具设计文档

日期：2026-06-15
范围：在 media-toolbox（Electron + Vue 3 + Element Plus）中新增三个工具：二维码生成、人声分离、颜色工具。

## 背景与约束

现有架构遵循统一的「每工具」模式：

- `src/views/<Tool>.vue` —— 页面组件，复用 `.page-container` / `.page-header` 结构
- `src/router/index.ts` —— 注册路由
- `src/views/Home.vue` —— 新增工具卡片（图标、颜色、描述、路由）
- 需要主进程能力的工具 → `electron/services/<tool>.ts`，通过 `registerXxxHandlers(ipcMain)` 注册 IPC handler，在 `electron/main.ts` 的 `app.whenReady()` 中调用，并在 `electron/preload.ts` 中通过 `contextBridge` 暴露 API
- 主进程已用 `getBinPath('ffmpeg')` + `spawn` 调用 ffmpeg；已有 `sharp` 依赖；通用对话框 handler（`app:select-file` / `app:select-directory` / `app:show-save-dialog`）注册在 `electron/screenshot/handler.ts`

设计目标：三个工具各自边界清晰、可独立理解和测试，尽量复用既有能力，最小化新依赖。

## 已确认的关键决策

| 主题 | 决策 |
|------|------|
| 二维码 | 增强版：容错级别 + 尺寸 + 前景/背景色 + 中心 Logo |
| 人声分离 | 纯 ffmpeg（karaoke 中置声道消除），不引入 AI 模型 |
| 拾色器 | 全屏吸管（浏览器原生 EyeDropper API）+ 控件取色 |
| 调色板 | 和谐配色（算法）+ 从图片提取主色（sharp） |
| 二维码保存 | 前端生成 dataURL → 新增 `app:save-dataurl` handler 写盘 |
| 范围 | 三个工具一起做 |

## 新增依赖小结

- `qrcode`（纯 JS，二维码生成）
- 取色 / 颜色格式转换 / 和谐配色：零新依赖
- 图片提主色：复用已有 `sharp`

## 新增主进程能力

- `app:save-dataurl` —— 将 dataURL 写入用户选择的文件路径（二维码 PNG、颜色导出复用）
- `audio:separate`（+ `audio:progress` / `audio:cancel`）—— ffmpeg 人声分离
- `color:extract-from-image` —— sharp 缩略图采样提取主色

---

## 工具一：二维码生成（增强版）

### 组成

- 视图：`src/views/QrCode.vue`
- 路由：`/qrcode`
- Home 卡片：图标 `Grid` 或 `Postcard`，描述「输入网址或文本生成二维码，支持 Logo、容错和尺寸调节」
- 主进程：仅新增通用 `app:save-dataurl` handler（放在 `screenshot/handler.ts` 的通用 app handler 区，或新建 `electron/services/app-common.ts`）

### 渲染流程

1. 用户输入 URL / 文本
2. 前端用 `qrcode` 库 `toCanvas` / `toDataURL` 渲染到 `<canvas>`
3. 若设置了中心 Logo：在 canvas 上居中叠加 Logo 图片（建议配合 H 容错级别，避免遮挡导致无法扫描）
4. 实时预览
5. 「保存为 PNG」：取 canvas 的 dataURL → `app:show-save-dialog` 选路径 → `app:save-dataurl` 写盘

### UI 控件

- 文本 / URL 多行输入框
- 容错级别单选：L / M / Q / H（默认 M；选 Logo 时建议提示切到 H）
- 尺寸滑块：128–1024px（默认 256）
- 前景色 / 背景色取色控件
- 中心 Logo：选图片按钮 + 清除；Logo 占比滑块（默认二维码尺寸的 20%）
- 预览区 + 保存按钮

### 错误处理

- 输入为空时禁用生成 / 保存
- Logo 占比过大时提示可能无法扫描
- 保存失败（用户取消 / 写盘错误）返回错误并 ElMessage 提示

---

## 工具二：人声分离（ffmpeg karaoke）

### 组成

- 视图：`src/views/AudioSeparation.vue`
- 路由：`/audio-separation`
- Home 卡片：图标 `Microphone` 或 `Headset`，描述「ffmpeg 人声/伴奏分离（karaoke 中置消除），支持音频与视频」
- 主进程：`electron/services/audio-separation.ts`，沿用 `runCommand` + `currentProcess` 取消模式

### 处理流程

1. 用户选文件（音频 mp3/wav/m4a/flac 或视频 mp4/mkv/... —— 视频先抽音轨）
2. 根据勾选的输出项分别跑 ffmpeg：
   - **伴奏（去人声）**：`pan=stereo|c0=c0-c1|c1=c1-c0` 思路（左右相减，消除居中人声）
   - **人声（提取）**：提取中置成分（左右相加取中置 / 减去边声）
3. 进度：解析 ffmpeg stderr 的 `time=` 与总时长比值上报 `audio:progress`
4. 完成返回各输出文件路径

### UI 控件

- 选文件按钮 + 文件信息显示
- 输出选项复选：☑ 伴奏（去人声）  ☐ 人声
- 输出格式：mp3 / wav
- 进度条 + 取消按钮
- 完成后显示输出路径列表
- **明确提示**：这是 karaoke 式中置消除，效果取决于源文件混音方式；对单声道 / 已混音文件可能无效，并非 AI 级分离

### 错误处理

- 未选文件 / 未勾选任何输出项时禁用开始
- 单声道文件给出警告提示
- ffmpeg 非零退出码 → 返回错误信息
- 取消时 kill 当前进程，清理临时文件（视频抽轨的临时音频）

---

## 工具三：颜色工具

### 组成

- 视图：`src/views/ColorTool.vue`（三个区块在一个页面）
- 路由：`/color-tool`
- Home 卡片：图标 `Brush` 或 `MagicStick`，描述「拾色器、HEX/RGB/HSL 格式转换、调色板生成」
- 主进程：`electron/services/color-extract.ts`，仅用于从图片提取主色

### 区块 1：拾色器

- 全屏吸管按钮：`new EyeDropper().open()`（Electron Chromium 原生支持），返回选中的 sRGBHex
- Element Plus `el-color-picker` 控件取色
- 选中色作为「当前色」，驱动下面两个区块

### 区块 2：格式转换

- 当前色实时显示：HEX / RGB / RGBA / HSL
- 每个值可点击复制
- 任一格式手动输入可反解为当前色（纯算法转换）

### 区块 3：调色板生成

- **和谐配色**（基于当前色，HSL 色相旋转 + 明度调整）：
  - 互补色（+180°）
  - 类似色（±30°）
  - 三角配色（±120°）
  - 单色渐变（同色相不同明度/饱和度）
- **从图片提取主色**：上传图片 → `color:extract-from-image` 用 sharp 缩小到小尺寸缩略图、采样像素 + 简单聚类（如按量化分桶取 top-N），返回主色数组
- 每个调色板色块可点击复制 HEX / 设为当前色

### 错误处理

- EyeDropper 在不支持环境降级为仅控件取色（捕获异常提示）
- 手动输入格式非法时不更新当前色并轻提示
- 图片提取失败返回错误信息

---

## 颜色转换与算法（纯函数，便于单元测试）

放在 `src/utils/color.ts`，导出纯函数，独立测试：

- `hexToRgb` / `rgbToHex`
- `rgbToHsl` / `hslToRgb`
- `parseColor`（智能识别 HEX / rgb() / hsl() 字符串）
- `harmonies(baseHsl)` → 返回各和谐配色数组

二维码与人声分离的核心逻辑在主进程，通过手动运行验证；颜色纯函数用单元测试覆盖。

## 测试策略

- `src/utils/color.ts` 纯函数：单元测试（往返转换、边界值、解析非法输入）
- 二维码：手动验证生成 + 扫码可用 + Logo 叠加 + 保存
- 人声分离：手动验证音频 / 视频输入、两种输出、取消、进度
- 颜色工具：手动验证吸管、格式联动、和谐配色、图片提主色

## 实现顺序建议

1. 通用 `app:save-dataurl` handler（二维码依赖）
2. 颜色工具（纯函数 + 视图，依赖最少，可先 TDD 颜色工具的 util）
3. 二维码（依赖 qrcode + save-dataurl）
4. 人声分离（ffmpeg 服务，最复杂）
5. Home 卡片 + 路由统一接入
