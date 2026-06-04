<template>
  <div class="screenshot-overlay" @mousedown="startSelection" @mousemove="updateSelection" @mouseup="endSelection">
    <canvas ref="canvasRef" class="capture-canvas"></canvas>
    <div
      v-if="selecting || selected"
      class="selection-box"
      :style="selectionStyle"
    >
      <div v-if="selected" class="toolbar">
        <el-button-group>
          <el-tooltip content="添加文字" placement="top" :show-after="300">
            <el-button size="small" @click="addText"><el-icon><EditPen /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="画矩形" placement="top" :show-after="300">
            <el-button size="small" @click="addRect"><el-icon><FullScreen /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="画箭头" placement="top" :show-after="300">
            <el-button size="small" @click="addArrow"><el-icon><Right /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="马赛克" placement="top" :show-after="300">
            <el-button size="small" @click="addMosaic"><el-icon><Grid /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="文字识别" placement="top" :show-after="300">
            <el-button size="small" @click="performOcr" :loading="ocrLoading"><el-icon><Document /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="固定到桌面" placement="top" :show-after="300">
            <el-button size="small" type="success" @click="pinToDesktop"><el-icon><Paperclip /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="复制到剪贴板" placement="top" :show-after="300">
            <el-button size="small" type="primary" @click="saveScreenshot"><el-icon><Check /></el-icon></el-button>
          </el-tooltip>
          <el-tooltip content="取消" placement="top" :show-after="300">
            <el-button size="small" @click="cancelScreenshot"><el-icon><Close /></el-icon></el-button>
          </el-tooltip>
        </el-button-group>
      </div>
    </div>

    <!-- OCR结果浮窗 -->
    <div v-if="ocrText" class="ocr-popup" :style="ocrPopupStyle">
      <div class="ocr-content">{{ ocrText }}</div>
      <div class="ocr-actions">
        <el-button size="small" @click="copyOcr">复制</el-button>
        <el-button size="small" @click="translateOcr" :loading="translating">翻译</el-button>
        <el-button size="small" @click="ocrText = ''">关闭</el-button>
      </div>
      <div v-if="translatedText" class="ocr-translated">{{ translatedText }}</div>
    </div>

    <!-- 文字输入框 -->
    <input
      v-if="textInputVisible"
      ref="textInputRef"
      v-model="textContent"
      class="text-input"
      :style="textInputStyle"
      @keydown.enter="confirmText"
      @keydown.escape="cancelText"
      placeholder="输入文字，回车确认"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'

const canvasRef = ref<HTMLCanvasElement>()
const selecting = ref(false)
const selected = ref(false)
const startX = ref(0)
const startY = ref(0)
const endX = ref(0)
const endY = ref(0)
const ocrLoading = ref(false)
const ocrText = ref('')
const translatedText = ref('')
const translating = ref(false)
const textInputVisible = ref(false)
const textContent = ref('')
const textInputRef = ref<HTMLInputElement>()
const textX = ref(0)
const textY = ref(0)
let originalImage: HTMLImageElement | null = null

const annotations: Array<{ type: string; data: any }> = []

const selectionStyle = computed(() => {
  const x = Math.min(startX.value, endX.value)
  const y = Math.min(startY.value, endY.value)
  const w = Math.abs(endX.value - startX.value)
  const h = Math.abs(endY.value - startY.value)
  return {
    left: `${x}px`,
    top: `${y}px`,
    width: `${w}px`,
    height: `${h}px`
  }
})

const ocrPopupStyle = computed(() => {
  const x = Math.min(startX.value, endX.value)
  const y = Math.max(startY.value, endY.value) + 10
  return { left: `${x}px`, top: `${y}px` }
})

const textInputStyle = computed(() => ({
  left: `${textX.value}px`,
  top: `${textY.value}px`
}))

onMounted(async () => {
  const imageData = await window.electronAPI.screenshot.capture()
  if (imageData && canvasRef.value) {
    const img = new Image()
    img.onload = () => {
      originalImage = img
      const canvas = canvasRef.value!
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      const ctx = canvas.getContext('2d')!
      // 先绘制原图
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      // 在整个画面上叠加半透明黑色遮罩
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    img.src = imageData
  }
})

function startSelection(e: MouseEvent) {
  if (selected.value) return
  selecting.value = true
  startX.value = e.clientX
  startY.value = e.clientY
  endX.value = e.clientX
  endY.value = e.clientY
}

function updateSelection(e: MouseEvent) {
  if (!selecting.value) return
  endX.value = e.clientX
  endY.value = e.clientY
}

function endSelection() {
  if (!selecting.value) return
  selecting.value = false
  const w = Math.abs(endX.value - startX.value)
  const h = Math.abs(endY.value - startY.value)
  if (w > 10 && h > 10) {
    selected.value = true
    // 选区确定后，清除选区内的遮罩，显示原始画面
    clearSelectionMask()
  }
}

function clearSelectionMask() {
  const canvas = canvasRef.value!
  const ctx = canvas.getContext('2d')!
  if (!originalImage) return

  // 重绘：原图 + 遮罩，选区内保持原图清晰
  ctx.drawImage(originalImage, 0, 0, canvas.width, canvas.height)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // 选区内恢复原图（无遮罩）
  const x = Math.min(startX.value, endX.value)
  const y = Math.min(startY.value, endY.value)
  const w = Math.abs(endX.value - startX.value)
  const h = Math.abs(endY.value - startY.value)
  ctx.drawImage(originalImage, x, y, w, h, x, y, w, h)
}

function getSelectionImageData(): string {
  const canvas = canvasRef.value!
  const ctx = canvas.getContext('2d')!
  const x = Math.min(startX.value, endX.value)
  const y = Math.min(startY.value, endY.value)
  const w = Math.abs(endX.value - startX.value)
  const h = Math.abs(endY.value - startY.value)
  const imageData = ctx.getImageData(x, y, w, h)
  const tempCanvas = document.createElement('canvas')
  tempCanvas.width = w
  tempCanvas.height = h
  tempCanvas.getContext('2d')!.putImageData(imageData, 0, 0)
  return tempCanvas.toDataURL('image/png')
}

async function performOcr() {
  ocrLoading.value = true
  try {
    const imgData = getSelectionImageData()
    const result = await window.electronAPI.screenshot.ocr(imgData)
    if (result.success) {
      ocrText.value = result.text || ''
    }
  } finally {
    ocrLoading.value = false
  }
}

async function translateOcr() {
  if (!ocrText.value) return
  translating.value = true
  try {
    const result = await window.electronAPI.screenshot.translate(ocrText.value, 'auto', 'zh')
    if (result.success) {
      translatedText.value = result.text || ''
    }
  } finally {
    translating.value = false
  }
}

function copyOcr() {
  navigator.clipboard.writeText(ocrText.value)
}

function pinToDesktop() {
  const imgData = getSelectionImageData()
  window.electronAPI.screenshot.pin(imgData)
  window.electronAPI.screenshot.close()
}

function saveScreenshot() {
  const imgData = getSelectionImageData()
  // 写入剪贴板
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    canvas.getContext('2d')!.drawImage(img, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      }
    })
  }
  img.src = imgData
  window.electronAPI.screenshot.close()
}

function cancelScreenshot() {
  window.electronAPI.screenshot.close()
}

function addText() {
  textX.value = Math.min(startX.value, endX.value) + 10
  textY.value = Math.min(startY.value, endY.value) + 10
  textInputVisible.value = true
  nextTick(() => textInputRef.value?.focus())
}

function confirmText() {
  if (textContent.value) {
    const canvas = canvasRef.value!
    const ctx = canvas.getContext('2d')!
    ctx.font = '16px Microsoft YaHei'
    ctx.fillStyle = '#ff0000'
    ctx.fillText(textContent.value, textX.value, textY.value + 16)
    annotations.push({ type: 'text', data: { x: textX.value, y: textY.value, text: textContent.value } })
  }
  textInputVisible.value = false
  textContent.value = ''
}

function cancelText() {
  textInputVisible.value = false
  textContent.value = ''
}

function addRect() {
  const canvas = canvasRef.value!
  const ctx = canvas.getContext('2d')!
  const x = Math.min(startX.value, endX.value)
  const y = Math.min(startY.value, endY.value)
  const w = Math.abs(endX.value - startX.value)
  const h = Math.abs(endY.value - startY.value)
  ctx.strokeStyle = '#ff0000'
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w, h)
}

function addArrow() {
  const canvas = canvasRef.value!
  const ctx = canvas.getContext('2d')!
  const x = Math.min(startX.value, endX.value)
  const y = Math.min(startY.value, endY.value) + Math.abs(endY.value - startY.value) / 2
  const ex = Math.max(startX.value, endX.value)
  ctx.strokeStyle = '#ff0000'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(ex, y)
  const headLen = 10
  ctx.lineTo(ex - headLen, y - headLen)
  ctx.moveTo(ex, y)
  ctx.lineTo(ex - headLen, y + headLen)
  ctx.stroke()
}

function addMosaic() {
  const canvas = canvasRef.value!
  const ctx = canvas.getContext('2d')!
  const x = Math.min(startX.value, endX.value)
  const y = Math.min(startY.value, endY.value)
  const w = Math.abs(endX.value - startX.value)
  const h = Math.abs(endY.value - startY.value)
  const imageData = ctx.getImageData(x, y, w, h)
  const blockSize = 10
  for (let by = 0; by < h; by += blockSize) {
    for (let bx = 0; bx < w; bx += blockSize) {
      const i = (by * w + bx) * 4
      const r = imageData.data[i]
      const g = imageData.data[i + 1]
      const b = imageData.data[i + 2]
      ctx.fillStyle = `rgb(${r},${g},${b})`
      ctx.fillRect(x + bx, y + by, blockSize, blockSize)
    }
  }
}
</script>

<style scoped lang="scss">
.screenshot-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  cursor: crosshair;
  z-index: 99999;
}

.capture-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.selection-box {
  position: absolute;
  border: 2px solid #409eff;
  background: transparent;
  z-index: 10;

  .toolbar {
    position: absolute;
    bottom: -40px;
    left: 0;
    display: flex;
    background: #fff;
    border-radius: 4px;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
    padding: 4px;
  }
}

.ocr-popup {
  position: absolute;
  z-index: 100;
  background: #fff;
  border-radius: 8px;
  padding: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  max-width: 500px;
  max-height: 300px;

  .ocr-content {
    max-height: 150px;
    overflow-y: auto;
    margin-bottom: 8px;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
  }

  .ocr-actions {
    display: flex;
    gap: 8px;
  }

  .ocr-translated {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #eee;
    font-size: 13px;
    color: #409eff;
  }
}

.text-input {
  position: absolute;
  z-index: 100;
  border: 1px solid #409eff;
  outline: none;
  padding: 4px 8px;
  font-size: 14px;
  border-radius: 4px;
  min-width: 200px;
}
</style>
