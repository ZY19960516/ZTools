# 三个新工具实现计划：二维码生成、人声分离、颜色工具

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 media-toolbox 中新增二维码生成、ffmpeg 人声分离、颜色工具三个功能，沿用现有「每工具」架构模式。

**Architecture:** 每个工具 = Vue 视图 + 路由 + Home 卡片，需要主进程能力的通过 electron service + IPC handler + preload 暴露。颜色转换逻辑抽为纯函数并用 Vitest 单元测试；二维码与人声分离用手动验证。

**Tech Stack:** Electron 28 + Vue 3 + Element Plus + TypeScript + Vite。新增 `qrcode` 库；复用已有 `sharp` 和打包的 `ffmpeg`；新增 `vitest` 作测试运行器。

设计文档：`docs/superpowers/specs/2026-06-15-three-tools-design.md`

---

## 文件结构总览

**新建：**
- `src/utils/color.ts` —— 颜色转换与和谐配色纯函数
- `src/utils/color.test.ts` —— 纯函数单元测试
- `src/views/QrCode.vue` —— 二维码视图
- `src/views/AudioSeparation.vue` —— 人声分离视图
- `src/views/ColorTool.vue` —— 颜色工具视图
- `electron/services/audio-separation.ts` —— ffmpeg 人声分离服务
- `electron/services/color-extract.ts` —— sharp 提取图片主色服务
- `electron/services/app-common.ts` —— 通用 `app:save-dataurl` handler
- `vitest.config.ts` —— 测试配置

**修改：**
- `package.json` —— 新增 qrcode 依赖、vitest devDep、test 脚本
- `src/router/index.ts` —— 新增 3 条路由
- `src/views/Home.vue` —— 新增 3 张工具卡片
- `electron/preload.ts` —— 暴露 qrcode 保存、audio、color、app-common 的 API
- `electron/main.ts` —— 注册新 handler

---

## Task 1: 搭建 Vitest 测试运行器

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`

- [ ] **Step 1: 安装 vitest**

由用户执行（避免交互式进程）：
```bash
pnpm add -D vitest
```

- [ ] **Step 2: 创建 vitest 配置**

Create `vitest.config.ts`：
```ts
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  }
})
```

- [ ] **Step 3: 添加 test 脚本**

Modify `package.json` 的 `scripts`，新增：
```json
    "test": "vitest run",
    "test:watch": "vitest"
```

- [ ] **Step 4: 验证运行器可用**

Run: `pnpm test`
Expected: 提示 "No test files found"（因为还没写测试），命令退出码 0 或正常结束，说明 vitest 已就绪。

- [ ] **Step 5: Commit**

```bash
git add package.json vitest.config.ts pnpm-lock.yaml
git commit -m "chore: 引入 vitest 测试运行器"
```

---

## Task 2: 颜色转换纯函数（TDD）

**Files:**
- Test: `src/utils/color.test.ts`
- Create: `src/utils/color.ts`

- [ ] **Step 1: 写失败的测试**

Create `src/utils/color.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, parseColor } from './color'

describe('hexToRgb', () => {
  it('解析 6 位 HEX', () => {
    expect(hexToRgb('#ff0000')).toEqual({ r: 255, g: 0, b: 0 })
  })
  it('解析无 # 前缀', () => {
    expect(hexToRgb('00ff00')).toEqual({ r: 0, g: 255, b: 0 })
  })
  it('解析 3 位简写', () => {
    expect(hexToRgb('#0f0')).toEqual({ r: 0, g: 255, b: 0 })
  })
})

describe('rgbToHex', () => {
  it('转为 6 位 HEX 大写', () => {
    expect(rgbToHex({ r: 255, g: 0, b: 0 })).toBe('#FF0000')
  })
})

describe('rgbToHsl / hslToRgb 往返', () => {
  it('红色往返', () => {
    const hsl = rgbToHsl({ r: 255, g: 0, b: 0 })
    expect(hsl.h).toBe(0)
    expect(hsl.s).toBe(100)
    expect(hsl.l).toBe(50)
    const rgb = hslToRgb(hsl)
    expect(rgb).toEqual({ r: 255, g: 0, b: 0 })
  })
  it('灰色 h=0 s=0', () => {
    const hsl = rgbToHsl({ r: 128, g: 128, b: 128 })
    expect(hsl.s).toBe(0)
  })
})

describe('parseColor', () => {
  it('识别 HEX', () => {
    expect(parseColor('#ff0000')).toEqual({ r: 255, g: 0, b: 0 })
  })
  it('识别 rgb()', () => {
    expect(parseColor('rgb(0, 255, 0)')).toEqual({ r: 0, g: 255, b: 0 })
  })
  it('识别 hsl()', () => {
    expect(parseColor('hsl(240, 100%, 50%)')).toEqual({ r: 0, g: 0, b: 255 })
  })
  it('非法输入返回 null', () => {
    expect(parseColor('不是颜色')).toBeNull()
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/utils/color.test.ts`
Expected: FAIL，报错 `color.ts` 模块或导出不存在。

- [ ] **Step 3: 实现纯函数**

Create `src/utils/color.ts`：
```ts
export interface RGB { r: number; g: number; b: number }
export interface HSL { h: number; s: number; l: number }

export function hexToRgb(hex: string): RGB {
  let h = hex.replace(/^#/, '')
  if (h.length === 3) {
    h = h.split('').map(c => c + c).join('')
  }
  const num = parseInt(h, 16)
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
  return `#${to2(r)}${to2(g)}${to2(b)}`
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255, gn = g / 255, bn = b / 255
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h = Math.round(h * 60)
    if (h < 0) h += 360
  }
  const l = (max + min) / 2
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  return { h, s: Math.round(s * 100), l: Math.round(l * 100) }
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const sn = s / 100, ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = ln - c / 2
  let rp = 0, gp = 0, bp = 0
  if (h < 60) { rp = c; gp = x }
  else if (h < 120) { rp = x; gp = c }
  else if (h < 180) { gp = c; bp = x }
  else if (h < 240) { gp = x; bp = c }
  else if (h < 300) { rp = x; bp = c }
  else { rp = c; bp = x }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255)
  }
}

export function parseColor(input: string): RGB | null {
  const s = input.trim()
  if (/^#?[0-9a-fA-F]{3}$|^#?[0-9a-fA-F]{6}$/.test(s)) {
    return hexToRgb(s)
  }
  const rgbMatch = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (rgbMatch) {
    return { r: +rgbMatch[1], g: +rgbMatch[2], b: +rgbMatch[3] }
  }
  const hslMatch = s.match(/^hsla?\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%/i)
  if (hslMatch) {
    return hslToRgb({ h: +hslMatch[1], s: +hslMatch[2], l: +hslMatch[3] })
  }
  return null
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `pnpm test src/utils/color.test.ts`
Expected: PASS，全部用例通过。

- [ ] **Step 5: Commit**

```bash
git add src/utils/color.ts src/utils/color.test.ts
git commit -m "feat: 颜色转换纯函数 hex/rgb/hsl 互转与解析"
```

---

## Task 3: 和谐配色纯函数（TDD）

**Files:**
- Modify: `src/utils/color.test.ts`
- Modify: `src/utils/color.ts`

- [ ] **Step 1: 追加失败的测试**

在 `src/utils/color.test.ts` 末尾追加：
```ts
import { harmonies } from './color'

describe('harmonies', () => {
  it('返回互补/类似/三角/单色四组', () => {
    const result = harmonies({ r: 255, g: 0, b: 0 })
    expect(result.complementary.length).toBe(1)
    expect(result.analogous.length).toBe(2)
    expect(result.triadic.length).toBe(2)
    expect(result.monochromatic.length).toBeGreaterThanOrEqual(3)
  })
  it('红色互补色为青色（h=180）', () => {
    const result = harmonies({ r: 255, g: 0, b: 0 })
    const hsl = result.complementary[0]
    expect(hsl.h).toBe(180)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/utils/color.test.ts`
Expected: FAIL，`harmonies` 未定义。

- [ ] **Step 3: 实现 harmonies**

在 `src/utils/color.ts` 末尾追加：
```ts
export interface Harmonies {
  complementary: HSL[]
  analogous: HSL[]
  triadic: HSL[]
  monochromatic: HSL[]
}

function rotateHue(hsl: HSL, deg: number): HSL {
  return { h: (hsl.h + deg + 360) % 360, s: hsl.s, l: hsl.l }
}

export function harmonies(rgb: RGB): Harmonies {
  const base = rgbToHsl(rgb)
  return {
    complementary: [rotateHue(base, 180)],
    analogous: [rotateHue(base, -30), rotateHue(base, 30)],
    triadic: [rotateHue(base, 120), rotateHue(base, 240)],
    monochromatic: [
      { h: base.h, s: base.s, l: Math.max(0, base.l - 30) },
      { h: base.h, s: base.s, l: Math.min(100, base.l - 15) },
      { h: base.h, s: base.s, l: Math.min(100, base.l + 15) },
      { h: base.h, s: base.s, l: Math.min(100, base.l + 30) }
    ]
  }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `pnpm test src/utils/color.test.ts`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/utils/color.ts src/utils/color.test.ts
git commit -m "feat: 和谐配色生成（互补/类似/三角/单色）"
```

---

## Task 4: 通用 app:save-dataurl handler

**Files:**
- Create: `electron/services/app-common.ts`
- Modify: `electron/main.ts`
- Modify: `electron/preload.ts`

- [ ] **Step 1: 创建 handler**

Create `electron/services/app-common.ts`：
```ts
import { IpcMain } from 'electron'
import { writeFileSync } from 'fs'

export function registerAppCommonHandlers(ipcMain: IpcMain) {
  // 将 dataURL（如 data:image/png;base64,xxx）写入指定文件
  ipcMain.handle('app:save-dataurl', (_event, dataUrl: string, filePath: string) => {
    try {
      const base64 = dataUrl.replace(/^data:[^;]+;base64,/, '')
      writeFileSync(filePath, Buffer.from(base64, 'base64'))
      return { success: true, filePath }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
}
```

- [ ] **Step 2: 注册 handler**

Modify `electron/main.ts`：
- 在顶部 import 区加入：
```ts
import { registerAppCommonHandlers } from './services/app-common'
```
- 在 `app.whenReady().then(() => {` 内、其他 `registerXxxHandlers(ipcMain)` 之后加入：
```ts
  registerAppCommonHandlers(ipcMain)
```

- [ ] **Step 3: 暴露 preload API**

Modify `electron/preload.ts`，在 `app:` 对象内（`showSaveDialog` 之后）追加：
```ts
    saveDataUrl: (dataUrl: string, filePath: string) => ipcRenderer.invoke('app:save-dataurl', dataUrl, filePath),
```

- [ ] **Step 4: 构建验证**

Run: `pnpm build`
Expected: vue-tsc 与 vite build 无类型错误、成功输出。

- [ ] **Step 5: Commit**

```bash
git add electron/services/app-common.ts electron/main.ts electron/preload.ts
git commit -m "feat: 新增通用 app:save-dataurl handler"
```

---

## Task 5: 二维码生成视图

**Files:**
- Create: `src/views/QrCode.vue`
- Modify: `package.json`（qrcode 依赖）
- Modify: `src/router/index.ts`
- Modify: `src/views/Home.vue`

- [ ] **Step 1: 安装 qrcode**

由用户执行：
```bash
pnpm add qrcode && pnpm add -D @types/qrcode
```

- [ ] **Step 2: 创建二维码视图**

Create `src/views/QrCode.vue`：
```vue
<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>二维码生成</h2>
    </div>
    <div class="page-content">
      <el-card>
        <template #header>二维码设置</template>
        <el-form label-width="120px">
          <el-form-item label="内容">
            <el-input v-model="text" type="textarea" :rows="3" placeholder="输入网址或文本" style="width: 400px" />
          </el-form-item>
          <el-form-item label="容错级别">
            <el-radio-group v-model="level">
              <el-radio-button value="L">L</el-radio-button>
              <el-radio-button value="M">M</el-radio-button>
              <el-radio-button value="Q">Q</el-radio-button>
              <el-radio-button value="H">H</el-radio-button>
            </el-radio-group>
            <el-text type="info" style="margin-left: 12px">嵌入 Logo 建议选 H</el-text>
          </el-form-item>
          <el-form-item label="尺寸">
            <el-slider v-model="size" :min="128" :max="1024" :step="32" show-input style="width: 400px" />
          </el-form-item>
          <el-form-item label="前景色">
            <el-color-picker v-model="fgColor" />
          </el-form-item>
          <el-form-item label="背景色">
            <el-color-picker v-model="bgColor" />
          </el-form-item>
          <el-form-item label="中心 Logo">
            <el-button @click="selectLogo">选择图片</el-button>
            <el-button v-if="logoData" text type="danger" @click="logoData = ''">清除</el-button>
            <el-text v-if="logoData" type="success" style="margin-left: 8px">已选择</el-text>
          </el-form-item>
          <el-form-item v-if="logoData" label="Logo 占比">
            <el-slider v-model="logoRatio" :min="10" :max="30" :step="1" show-input style="width: 400px" />
            <el-text v-if="logoRatio > 25" type="warning" style="margin-left: 12px">占比过大可能无法扫描</el-text>
          </el-form-item>
        </el-form>
      </el-card>

      <el-card style="margin-top: 20px">
        <template #header>预览</template>
        <div class="preview-area">
          <canvas ref="canvasRef"></canvas>
          <p v-if="!text" class="empty-hint">输入内容后生成二维码</p>
        </div>
        <div class="action-bar">
          <el-button type="primary" :disabled="!text" @click="saveQr">保存为 PNG</el-button>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import QRCode from 'qrcode'

const router = useRouter()
const canvasRef = ref<HTMLCanvasElement>()
const text = ref('')
const level = ref<'L' | 'M' | 'Q' | 'H'>('M')
const size = ref(256)
const fgColor = ref('#000000')
const bgColor = ref('#FFFFFF')
const logoData = ref('')
const logoRatio = ref(20)

async function render() {
  const canvas = canvasRef.value
  if (!canvas || !text.value) return
  await QRCode.toCanvas(canvas, text.value, {
    errorCorrectionLevel: level.value,
    width: size.value,
    color: { dark: fgColor.value, light: bgColor.value }
  })
  if (logoData.value) {
    const ctx = canvas.getContext('2d')!
    const logo = new Image()
    logo.src = logoData.value
    await new Promise(resolve => { logo.onload = resolve })
    const logoSize = Math.round(canvas.width * (logoRatio.value / 100))
    const pos = Math.round((canvas.width - logoSize) / 2)
    ctx.fillStyle = bgColor.value
    ctx.fillRect(pos - 4, pos - 4, logoSize + 8, logoSize + 8)
    ctx.drawImage(logo, pos, pos, logoSize, logoSize)
  }
}

watch([text, level, size, fgColor, bgColor, logoData, logoRatio], () => {
  nextTick(render)
}, { immediate: true })

async function selectLogo() {
  const paths = await window.electronAPI.app.selectFile({
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg'] }]
  })
  if (paths && paths[0]) {
    const result = await window.electronAPI.app.readImageDataUrl(paths[0])
    if (result.success) logoData.value = result.dataUrl
    else ElMessage.error(result.error || '读取图片失败')
  }
}

async function saveQr() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dataUrl = canvas.toDataURL('image/png')
  const filePath = await window.electronAPI.app.showSaveDialog({
    filters: [{ name: 'PNG 图片', extensions: ['png'] }],
    defaultPath: 'qrcode.png'
  })
  if (!filePath) return
  const result = await window.electronAPI.app.saveDataUrl(dataUrl, filePath)
  if (result.success) ElMessage.success('已保存')
  else ElMessage.error(result.error || '保存失败')
}
</script>

<style scoped lang="scss">
.page-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  .page-header {
    display: flex;
    align-items: center;
    padding: 16px 24px;
    border-bottom: 1px solid #ebeef5;
    background: #fff;
    h2 { margin-left: 12px; font-size: 18px; font-weight: 500; }
  }
  .page-content { flex: 1; padding: 24px; overflow-y: auto; }
}
.preview-area {
  text-align: center;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  .empty-hint { color: #909399; }
}
.action-bar { margin-top: 16px; text-align: center; }
</style>
```

- [ ] **Step 3: 新增读取图片为 dataURL 的 handler**

二维码 Logo 需要把本地图片读成 dataURL。Modify `electron/services/app-common.ts`，在 `registerAppCommonHandlers` 内追加：
```ts
  ipcMain.handle('app:read-image-dataurl', (_event, filePath: string) => {
    try {
      const ext = filePath.split('.').pop()?.toLowerCase() || 'png'
      const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`
      const buf = readFileSync(filePath)
      return { success: true, dataUrl: `data:${mime};base64,${buf.toString('base64')}` }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
```
并在该文件顶部把 import 改为：
```ts
import { writeFileSync, readFileSync } from 'fs'
```
Modify `electron/preload.ts` 的 `app:` 对象追加：
```ts
    readImageDataUrl: (filePath: string) => ipcRenderer.invoke('app:read-image-dataurl', filePath),
```

- [ ] **Step 4: 注册路由**

Modify `src/router/index.ts`，在 routes 数组内（`/doc-convert` 之后）加入：
```ts
    {
      path: '/qrcode',
      name: 'qrcode',
      component: () => import('@/views/QrCode.vue')
    },
```

- [ ] **Step 5: 新增 Home 卡片**

Modify `src/views/Home.vue` 的 `tools` 数组，追加：
```ts
  {
    name: '二维码生成',
    description: '输入网址或文本生成二维码，支持 Logo、容错和尺寸调节',
    icon: 'Grid',
    color: '#13c2c2',
    route: '/qrcode',
    shortcut: ''
  },
```

- [ ] **Step 6: 构建验证**

Run: `pnpm build`
Expected: 无类型错误，构建成功。

- [ ] **Step 7: 手动验证**

启动 `pnpm electron:dev`，进入二维码工具：输入网址 → 看到预览 → 手机扫码可打开 → 选 Logo + H 容错仍可扫 → 保存 PNG 成功。

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-lock.yaml src/views/QrCode.vue src/router/index.ts src/views/Home.vue electron/services/app-common.ts electron/preload.ts
git commit -m "feat: 二维码生成工具（容错/尺寸/颜色/中心 Logo）"
```

---

## Task 6: 人声分离服务（ffmpeg）

**Files:**
- Create: `electron/services/audio-separation.ts`
- Modify: `electron/main.ts`
- Modify: `electron/preload.ts`

- [ ] **Step 1: 创建服务**

Create `electron/services/audio-separation.ts`：
```ts
import { IpcMain, BrowserWindow } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { getBinPath } from './bin-path'
import { join, parse } from 'path'

let currentProcess: ChildProcess | null = null

export interface SeparateOptions {
  outputInstrumental: boolean  // 伴奏（去人声）
  outputVocal: boolean         // 人声
  format: 'mp3' | 'wav'        // 输出格式
}

export function registerAudioSeparationHandlers(ipcMain: IpcMain) {
  ipcMain.handle('audio:separate', async (event, filePath: string, options: SeparateOptions) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    const ffmpegPath = getBinPath('ffmpeg')
    const parsed = parse(filePath)
    const outputs: string[] = []

    try {
      // 先取总时长用于进度
      const duration = await getDuration(ffmpegPath, filePath)

      if (options.outputInstrumental) {
        const out = join(parsed.dir, `${parsed.name}_伴奏.${options.format}`)
        // 左右声道相减，消除居中人声
        await runFfmpeg(ffmpegPath, [
          '-i', filePath,
          '-af', 'pan=stereo|c0=c0-c1|c1=c1-c0',
          '-y', out
        ], duration, sender, '生成伴奏')
        outputs.push(out)
      }

      if (options.outputVocal) {
        const out = join(parsed.dir, `${parsed.name}_人声.${options.format}`)
        // 提取中置成分（左右相加，保留居中人声）
        await runFfmpeg(ffmpegPath, [
          '-i', filePath,
          '-af', 'pan=mono|c0=0.5*c0+0.5*c1',
          '-y', out
        ], duration, sender, '提取人声')
        outputs.push(out)
      }

      sender.webContents.send('audio:progress', 100, '完成')
      return { success: true, outputs }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.on('audio:cancel', () => {
    if (currentProcess) {
      currentProcess.kill('SIGTERM')
      currentProcess = null
    }
  })
}

function getDuration(ffmpegPath: string, filePath: string): Promise<number> {
  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath, ['-i', filePath])
    let stderr = ''
    proc.stderr.on('data', d => { stderr += d.toString() })
    proc.on('close', () => {
      const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/)
      if (m) resolve(+m[1] * 3600 + +m[2] * 60 + +m[3])
      else resolve(0)
    })
    proc.on('error', () => resolve(0))
  })
}

function runFfmpeg(
  cmd: string,
  args: string[],
  duration: number,
  sender: BrowserWindow,
  stage: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args)
    currentProcess = proc
    proc.stderr.on('data', (data) => {
      const text = data.toString()
      const m = text.match(/time=(\d+):(\d+):(\d+\.\d+)/)
      if (m && duration > 0) {
        const cur = +m[1] * 3600 + +m[2] * 60 + +m[3]
        const progress = Math.min(99, Math.round((cur / duration) * 100))
        sender.webContents.send('audio:progress', progress, stage)
      }
    })
    proc.on('close', (code) => {
      currentProcess = null
      code === 0 ? resolve() : reject(new Error(`ffmpeg 退出码: ${code}`))
    })
    proc.on('error', (err) => {
      currentProcess = null
      reject(err)
    })
  })
}
```

- [ ] **Step 2: 注册 handler**

Modify `electron/main.ts`：
- 顶部 import：
```ts
import { registerAudioSeparationHandlers } from './services/audio-separation'
```
- `app.whenReady()` 内：
```ts
  registerAudioSeparationHandlers(ipcMain)
```

- [ ] **Step 3: 暴露 preload API**

Modify `electron/preload.ts`，在 `docConvert` 之后、`deps` 之前加入新对象：
```ts
  // 人声分离
  audioSeparation: {
    separate: (filePath: string, options: any) => ipcRenderer.invoke('audio:separate', filePath, options),
    cancel: () => ipcRenderer.send('audio:cancel'),
    onProgress: (callback: (progress: number, stage: string) => void) => {
      ipcRenderer.on('audio:progress', (_event, progress, stage) => callback(progress, stage))
    }
  },
```

- [ ] **Step 4: 构建验证**

Run: `pnpm build`
Expected: 无类型错误，构建成功。

- [ ] **Step 5: Commit**

```bash
git add electron/services/audio-separation.ts electron/main.ts electron/preload.ts
git commit -m "feat: ffmpeg 人声分离服务（karaoke 中置消除）"
```

---

## Task 7: 人声分离视图

**Files:**
- Create: `src/views/AudioSeparation.vue`
- Modify: `src/router/index.ts`
- Modify: `src/views/Home.vue`

- [ ] **Step 1: 创建视图**

Create `src/views/AudioSeparation.vue`：
```vue
<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>人声分离</h2>
    </div>
    <div class="page-content">
      <el-alert
        type="info"
        :closable="false"
        title="这是 karaoke 式中置声道消除，效果取决于源文件混音方式。对单声道或已混音的文件可能无效，并非 AI 级分离。"
        style="margin-bottom: 20px"
      />
      <el-card>
        <template #header>分离设置</template>
        <el-form label-width="120px">
          <el-form-item label="源文件">
            <el-button @click="selectFile">选择文件</el-button>
            <el-text v-if="filePath" style="margin-left: 12px">{{ fileName }}</el-text>
          </el-form-item>
          <el-form-item label="输出内容">
            <el-checkbox v-model="outputInstrumental">伴奏（去人声）</el-checkbox>
            <el-checkbox v-model="outputVocal">人声</el-checkbox>
          </el-form-item>
          <el-form-item label="输出格式">
            <el-radio-group v-model="format">
              <el-radio-button value="mp3">MP3</el-radio-button>
              <el-radio-button value="wav">WAV</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </el-form>
      </el-card>

      <div class="action-bar">
        <el-button
          type="primary"
          size="large"
          :loading="processing"
          :disabled="!filePath || (!outputInstrumental && !outputVocal)"
          @click="start"
        >开始分离</el-button>
        <el-button v-if="processing" size="large" @click="cancel">取消</el-button>
      </div>

      <el-card v-if="processing || done" style="margin-top: 20px">
        <el-progress :percentage="progress" />
        <el-text style="margin-top: 8px; display: block">{{ stage }}</el-text>
        <div v-if="done && outputs.length" style="margin-top: 12px">
          <p v-for="o in outputs" :key="o" class="output-path">{{ o }}</p>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const filePath = ref('')
const outputInstrumental = ref(true)
const outputVocal = ref(false)
const format = ref<'mp3' | 'wav'>('mp3')
const processing = ref(false)
const done = ref(false)
const progress = ref(0)
const stage = ref('')
const outputs = ref<string[]>([])

const fileName = computed(() => filePath.value.split(/[/\\]/).pop() || '')

window.electronAPI.audioSeparation.onProgress((p, s) => {
  progress.value = p
  stage.value = s
})

async function selectFile() {
  const paths = await window.electronAPI.app.selectFile({
    filters: [{ name: '音频/视频', extensions: ['mp3', 'wav', 'm4a', 'flac', 'mp4', 'mkv', 'avi', 'mov'] }]
  })
  if (paths && paths[0]) {
    filePath.value = paths[0]
    done.value = false
  }
}

async function start() {
  processing.value = true
  done.value = false
  progress.value = 0
  outputs.value = []
  const result = await window.electronAPI.audioSeparation.separate(filePath.value, {
    outputInstrumental: outputInstrumental.value,
    outputVocal: outputVocal.value,
    format: format.value
  })
  processing.value = false
  if (result.success) {
    outputs.value = result.outputs
    done.value = true
    ElMessage.success('分离完成')
  } else {
    ElMessage.error(result.error || '分离失败')
  }
}

function cancel() {
  window.electronAPI.audioSeparation.cancel()
  processing.value = false
  ElMessage.info('已取消')
}
</script>

<style scoped lang="scss">
.page-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  .page-header {
    display: flex;
    align-items: center;
    padding: 16px 24px;
    border-bottom: 1px solid #ebeef5;
    background: #fff;
    h2 { margin-left: 12px; font-size: 18px; font-weight: 500; }
  }
  .page-content { flex: 1; padding: 24px; overflow-y: auto; }
}
.action-bar { margin-top: 24px; text-align: center; }
.output-path { font-size: 13px; color: #67c23a; word-break: break-all; }
</style>
```

- [ ] **Step 2: 注册路由**

Modify `src/router/index.ts`，routes 数组追加：
```ts
    {
      path: '/audio-separation',
      name: 'audio-separation',
      component: () => import('@/views/AudioSeparation.vue')
    },
```

- [ ] **Step 3: 新增 Home 卡片**

Modify `src/views/Home.vue` 的 `tools` 数组追加：
```ts
  {
    name: '人声分离',
    description: 'ffmpeg 人声/伴奏分离（karaoke 中置消除），支持音频与视频',
    icon: 'Headset',
    color: '#eb2f96',
    route: '/audio-separation',
    shortcut: ''
  },
```

- [ ] **Step 4: 构建验证**

Run: `pnpm build`
Expected: 无类型错误，构建成功。

- [ ] **Step 5: 手动验证**

`pnpm electron:dev`，进入人声分离：选立体声 mp3 → 勾伴奏 → 开始 → 进度推进 → 输出 `_伴奏.mp3` 可播放且人声减弱；勾人声单独验证；测试取消按钮。

- [ ] **Step 6: Commit**

```bash
git add src/views/AudioSeparation.vue src/router/index.ts src/views/Home.vue
git commit -m "feat: 人声分离视图"
```

---

## Task 8: 图片提取主色服务

**Files:**
- Create: `electron/services/color-extract.ts`
- Modify: `electron/main.ts`
- Modify: `electron/preload.ts`

- [ ] **Step 1: 创建服务**

Create `electron/services/color-extract.ts`：
```ts
import { IpcMain } from 'electron'
import { readFileSync } from 'fs'

export function registerColorExtractHandlers(ipcMain: IpcMain) {
  ipcMain.handle('color:extract-from-image', async (_event, filePath: string, count: number = 6) => {
    try {
      const sharp = require('sharp')
      // 缩到小尺寸加速采样
      const { data, info } = await sharp(readFileSync(filePath))
        .resize(64, 64, { fit: 'inside' })
        .raw()
        .toBuffer({ resolveWithObject: true })

      const channels = info.channels
      const buckets = new Map<string, { r: number; g: number; b: number; count: number }>()

      for (let i = 0; i < data.length; i += channels) {
        const r = data[i], g = data[i + 1], b = data[i + 2]
        // 量化到 32 一档，减少桶数
        const key = `${r >> 5}-${g >> 5}-${b >> 5}`
        const bucket = buckets.get(key)
        if (bucket) {
          bucket.r += r; bucket.g += g; bucket.b += b; bucket.count++
        } else {
          buckets.set(key, { r, g, b, count: 1 })
        }
      }

      const sorted = [...buckets.values()].sort((a, b) => b.count - a.count).slice(0, count)
      const colors = sorted.map(bk => {
        const r = Math.round(bk.r / bk.count)
        const g = Math.round(bk.g / bk.count)
        const b = Math.round(bk.b / bk.count)
        const to2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
        return `#${to2(r)}${to2(g)}${to2(b)}`
      })

      return { success: true, colors }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
}
```

- [ ] **Step 2: 注册 handler**

Modify `electron/main.ts`：
- import：
```ts
import { registerColorExtractHandlers } from './services/color-extract'
```
- `app.whenReady()` 内：
```ts
  registerColorExtractHandlers(ipcMain)
```

- [ ] **Step 3: 暴露 preload API**

Modify `electron/preload.ts`，在 `audioSeparation` 之后加入：
```ts
  // 颜色工具
  colorTool: {
    extractFromImage: (filePath: string, count?: number) => ipcRenderer.invoke('color:extract-from-image', filePath, count)
  },
```

- [ ] **Step 4: 构建验证**

Run: `pnpm build`
Expected: 无类型错误，构建成功。

- [ ] **Step 5: Commit**

```bash
git add electron/services/color-extract.ts electron/main.ts electron/preload.ts
git commit -m "feat: sharp 图片主色提取服务"
```

---

## Task 9: 颜色工具视图

**Files:**
- Create: `src/views/ColorTool.vue`
- Modify: `src/router/index.ts`
- Modify: `src/views/Home.vue`

- [ ] **Step 1: 创建视图**

Create `src/views/ColorTool.vue`：
```vue
<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>颜色工具</h2>
    </div>
    <div class="page-content">
      <!-- 拾色器 -->
      <el-card>
        <template #header>拾色器</template>
        <div class="picker-row">
          <div class="color-swatch" :style="{ background: currentHex }"></div>
          <el-button @click="pickFromScreen">
            <el-icon><Pointer /></el-icon> 屏幕取色
          </el-button>
          <el-color-picker v-model="currentHex" />
        </div>
      </el-card>

      <!-- 格式转换 -->
      <el-card style="margin-top: 20px">
        <template #header>格式转换</template>
        <el-form label-width="80px">
          <el-form-item label="HEX">
            <el-input v-model="hexInput" style="width: 240px" @change="onManualInput(hexInput)" />
            <el-button text @click="copy(currentHex)">复制</el-button>
          </el-form-item>
          <el-form-item label="RGB">
            <span class="value-text">{{ rgbText }}</span>
            <el-button text @click="copy(rgbText)">复制</el-button>
          </el-form-item>
          <el-form-item label="HSL">
            <span class="value-text">{{ hslText }}</span>
            <el-button text @click="copy(hslText)">复制</el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 调色板 -->
      <el-card style="margin-top: 20px">
        <template #header>调色板</template>
        <div class="palette-section">
          <h4>和谐配色</h4>
          <div class="palette-group">
            <div class="palette-label">互补</div>
            <div v-for="c in harmonyHexes.complementary" :key="c" class="palette-swatch" :style="{ background: c }" :title="c" @click="setColor(c)"></div>
          </div>
          <div class="palette-group">
            <div class="palette-label">类似</div>
            <div v-for="c in harmonyHexes.analogous" :key="c" class="palette-swatch" :style="{ background: c }" :title="c" @click="setColor(c)"></div>
          </div>
          <div class="palette-group">
            <div class="palette-label">三角</div>
            <div v-for="c in harmonyHexes.triadic" :key="c" class="palette-swatch" :style="{ background: c }" :title="c" @click="setColor(c)"></div>
          </div>
          <div class="palette-group">
            <div class="palette-label">单色</div>
            <div v-for="c in harmonyHexes.monochromatic" :key="c" class="palette-swatch" :style="{ background: c }" :title="c" @click="setColor(c)"></div>
          </div>
        </div>
        <el-divider />
        <div class="palette-section">
          <h4>从图片提取主色</h4>
          <el-button @click="extractFromImage">选择图片</el-button>
          <div class="palette-group" style="margin-top: 12px">
            <div v-for="c in extractedColors" :key="c" class="palette-swatch" :style="{ background: c }" :title="c" @click="setColor(c)"></div>
          </div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { hexToRgb, rgbToHex, rgbToHsl, harmonies, parseColor } from '@/utils/color'

const router = useRouter()
const currentHex = ref('#409EFF')
const hexInput = ref('#409EFF')
const extractedColors = ref<string[]>([])

watch(currentHex, (v) => { hexInput.value = v })

const rgbText = computed(() => {
  const { r, g, b } = hexToRgb(currentHex.value)
  return `rgb(${r}, ${g}, ${b})`
})
const hslText = computed(() => {
  const { h, s, l } = rgbToHsl(hexToRgb(currentHex.value))
  return `hsl(${h}, ${s}%, ${l}%)`
})
const harmonyHexes = computed(() => {
  const h = harmonies(hexToRgb(currentHex.value))
  const toHex = (hsl: any) => rgbToHex(parseColor(`hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`)!)
  return {
    complementary: h.complementary.map(toHex),
    analogous: h.analogous.map(toHex),
    triadic: h.triadic.map(toHex),
    monochromatic: h.monochromatic.map(toHex)
  }
})

function setColor(hex: string) {
  currentHex.value = hex
}

function onManualInput(value: string) {
  const rgb = parseColor(value)
  if (rgb) currentHex.value = rgbToHex(rgb)
  else ElMessage.warning('无法识别的颜色格式')
}

async function pickFromScreen() {
  if (!('EyeDropper' in window)) {
    ElMessage.warning('当前环境不支持屏幕取色，请使用控件取色')
    return
  }
  try {
    const eyeDropper = new (window as any).EyeDropper()
    const result = await eyeDropper.open()
    currentHex.value = result.sRGBHex.toUpperCase()
  } catch {
    // 用户取消，忽略
  }
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  ElMessage.success('已复制')
}

async function extractFromImage() {
  const paths = await window.electronAPI.app.selectFile({
    filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp'] }]
  })
  if (paths && paths[0]) {
    const result = await window.electronAPI.colorTool.extractFromImage(paths[0], 6)
    if (result.success) extractedColors.value = result.colors
    else ElMessage.error(result.error || '提取失败')
  }
}
</script>

<style scoped lang="scss">
.page-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  .page-header {
    display: flex;
    align-items: center;
    padding: 16px 24px;
    border-bottom: 1px solid #ebeef5;
    background: #fff;
    h2 { margin-left: 12px; font-size: 18px; font-weight: 500; }
  }
  .page-content { flex: 1; padding: 24px; overflow-y: auto; }
}
.picker-row {
  display: flex;
  align-items: center;
  gap: 16px;
  .color-swatch {
    width: 60px;
    height: 60px;
    border-radius: 8px;
    border: 1px solid #dcdfe6;
  }
}
.value-text { font-family: monospace; font-size: 14px; }
.palette-section h4 { margin: 0 0 12px; font-weight: 500; }
.palette-group {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  .palette-label { width: 48px; font-size: 13px; color: #909399; }
  .palette-swatch {
    width: 48px;
    height: 48px;
    border-radius: 6px;
    border: 1px solid #dcdfe6;
    cursor: pointer;
    transition: transform 0.2s;
    &:hover { transform: scale(1.1); }
  }
}
</style>
```

- [ ] **Step 2: 注册路由**

Modify `src/router/index.ts`，routes 数组追加：
```ts
    {
      path: '/color-tool',
      name: 'color-tool',
      component: () => import('@/views/ColorTool.vue')
    },
```

- [ ] **Step 3: 新增 Home 卡片**

Modify `src/views/Home.vue` 的 `tools` 数组追加：
```ts
  {
    name: '颜色工具',
    description: '拾色器、HEX/RGB/HSL 格式转换、调色板生成',
    icon: 'Brush',
    color: '#722ed1',
    route: '/color-tool',
    shortcut: ''
  },
```

- [ ] **Step 4: 构建验证**

Run: `pnpm build`
Expected: 无类型错误，构建成功。

- [ ] **Step 5: 手动验证**

`pnpm electron:dev`，进入颜色工具：屏幕取色按钮可吸取任意位置颜色 → HEX/RGB/HSL 实时联动 → 手动输入 `rgb(255,0,0)` 正确反解 → 和谐配色色块点击可设为当前色 → 选图片提取主色显示色块。

- [ ] **Step 6: Commit**

```bash
git add src/views/ColorTool.vue src/router/index.ts src/views/Home.vue
git commit -m "feat: 颜色工具（拾色器/格式转换/调色板）"
```

---

## Task 10: 全量回归验证

**Files:** 无（仅验证）

- [ ] **Step 1: 跑单元测试**

Run: `pnpm test`
Expected: color.test.ts 全部 PASS。

- [ ] **Step 2: 全量构建**

Run: `pnpm build`
Expected: vue-tsc 无类型错误，vite 构建成功。

- [ ] **Step 3: 启动应用回归**

`pnpm electron:dev`，从 Home 页确认 9 张卡片（原 6 + 新 3）均可进入，原有工具未被破坏。

- [ ] **Step 4: 最终提交（如有清理）**

```bash
git add -A
git commit -m "chore: 三个新工具集成回归验证"
```

---

## Self-Review 结论

- **Spec 覆盖**：二维码（增强版，Task 5）、人声分离（ffmpeg karaoke，Task 6-7）、颜色工具（拾色器+格式转换+调色板，Task 8-9）、`app:save-dataurl`（Task 4）、`color:extract-from-image`（Task 8）、和谐配色+图片提主色（Task 3+8）均有对应任务。
- **类型一致性**：`harmonies` 返回的 HSL 在视图中经 `parseColor('hsl(...)')` 转回 RGB 再 `rgbToHex`，签名一致；preload 暴露的 `saveDataUrl`/`readImageDataUrl`/`audioSeparation`/`colorTool` 与视图调用一致。
- **额外发现并补齐**：二维码 Logo 需要把本地图片读为 dataURL，已在 Task 5 Step 3 补 `app:read-image-dataurl` handler。
- **无占位符**：所有代码步骤均为完整可用代码。
