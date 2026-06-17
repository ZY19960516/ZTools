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
  // 优先使用全屏取色（可取整个桌面任意位置）
  try {
    const result = await window.electronAPI.colorTool.openPicker()
    if (result.success && result.hex) {
      currentHex.value = result.hex.toUpperCase()
      return
    }
    if (result.canceled) return
    // openPicker 失败则降级到窗口内 EyeDropper
  } catch {
    // 忽略，走降级
  }

  // 降级：浏览器原生 EyeDropper（仅限窗口内）
  if (!('EyeDropper' in window)) {
    ElMessage.warning('当前环境不支持屏幕取色')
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
    if (result.success) extractedColors.value = result.colors || []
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
