<template>
  <div class="pick-overlay" @mousemove="onMove" @click="onPick" @contextmenu.prevent="onCancel">
    <canvas ref="canvasRef" class="screen-canvas" />
    <!-- 放大镜 -->
    <div v-if="ready" class="magnifier" :style="magStyle">
      <canvas ref="magRef" class="mag-canvas" :width="magSize" :height="magSize" />
      <div class="mag-crosshair" />
      <div class="mag-info">
        <span class="mag-swatch" :style="{ background: hoverHex }" />
        {{ hoverHex }}
      </div>
    </div>
    <div class="hint">单击取色 · 右键或 ESC 取消</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'

const canvasRef = ref<HTMLCanvasElement>()
const magRef = ref<HTMLCanvasElement>()
const ready = ref(false)
const hoverHex = ref('#000000')
const mouseX = ref(0)
const mouseY = ref(0)

const magSize = 120          // 放大镜显示尺寸
const sampleRadius = 8       // 采样半径（放大镜覆盖的源像素范围）
let ctx: CanvasRenderingContext2D | null = null
let scaleX = 1               // 截图像素 / CSS 像素
let scaleY = 1

// 放大镜跟随光标，靠近边缘时翻到另一侧避免超出屏幕
const magStyle = computed(() => {
  const offset = 20
  const flipX = mouseX.value + offset + magSize > window.innerWidth
  const flipY = mouseY.value + offset + magSize > window.innerHeight
  const left = flipX ? mouseX.value - offset - magSize : mouseX.value + offset
  const top = flipY ? mouseY.value - offset - magSize : mouseY.value + offset
  return { left: `${left}px`, top: `${top}px` }
})

function toHex(r: number, g: number, b: number) {
  const h = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
  return `#${h(r)}${h(g)}${h(b)}`
}

// CSS 坐标 → 截图像素坐标
function srcPos(clientX: number, clientY: number) {
  return { x: Math.round(clientX * scaleX), y: Math.round(clientY * scaleY) }
}

function readHexAt(clientX: number, clientY: number): string {
  if (!ctx) return '#000000'
  const { x, y } = srcPos(clientX, clientY)
  const p = ctx.getImageData(x, y, 1, 1).data
  return toHex(p[0], p[1], p[2])
}

function drawMagnifier(clientX: number, clientY: number) {
  const magCtx = magRef.value?.getContext('2d')
  if (!magCtx || !canvasRef.value) return
  const { x, y } = srcPos(clientX, clientY)
  const srcSize = sampleRadius * 2 + 1

  magCtx.imageSmoothingEnabled = false
  magCtx.clearRect(0, 0, magSize, magSize)
  // 从源截图 canvas 截取光标周围一小块，放大绘制到放大镜
  magCtx.drawImage(
    canvasRef.value,
    x - sampleRadius, y - sampleRadius, srcSize, srcSize,
    0, 0, magSize, magSize
  )
}

function onMove(e: MouseEvent) {
  mouseX.value = e.clientX
  mouseY.value = e.clientY
  if (!ready.value) return
  hoverHex.value = readHexAt(e.clientX, e.clientY)
  drawMagnifier(e.clientX, e.clientY)
}

function onPick(e: MouseEvent) {
  if (!ready.value) return
  const hex = readHexAt(e.clientX, e.clientY)
  window.electronAPI.colorTool.pickerResult(hex)
}

function onCancel() {
  window.electronAPI.colorTool.pickerCancel()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') onCancel()
}

function loadImage(dataUrl: string) {
  const img = new Image()
  img.onload = () => {
    const canvas = canvasRef.value!
    canvas.width = img.width
    canvas.height = img.height
    ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx!.drawImage(img, 0, 0)
    // 截图像素与 CSS 像素的比例（高 DPI 屏幕下 > 1）
    scaleX = img.width / window.innerWidth
    scaleY = img.height / window.innerHeight
    ready.value = true
  }
  img.src = dataUrl
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  // 渲染进程就绪后主动拉取桌面截图（重试若干次，避免早于主进程暂存）
  for (let i = 0; i < 20; i++) {
    const dataUrl = await window.electronAPI.colorTool.getPickerImage()
    if (dataUrl) {
      loadImage(dataUrl)
      return
    }
    await new Promise(r => setTimeout(r, 50))
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped lang="scss">
.pick-overlay {
  width: 100vw;
  height: 100vh;
  margin: 0;
  overflow: hidden;
  cursor: crosshair;
  position: relative;
}
.screen-canvas {
  width: 100vw;
  height: 100vh;
  display: block;
}
.magnifier {
  position: fixed;
  width: 120px;
  height: 120px;
  pointer-events: none;
  border: 2px solid #fff;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
  z-index: 10;
}
.mag-canvas {
  width: 120px;
  height: 120px;
  display: block;
}
.mag-crosshair {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 12px;
  height: 12px;
  transform: translate(-50%, -50%);
  border: 1px solid rgba(255, 0, 0, 0.9);
  box-sizing: border-box;
}
.mag-info {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 11px;
  font-family: monospace;
  text-align: center;
  padding: 2px 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.mag-swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 1px solid #fff;
}
.hint {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 13px;
  padding: 6px 16px;
  border-radius: 16px;
  pointer-events: none;
  z-index: 10;
}
</style>
