<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>去水印</h2>
    </div>
    <div class="page-content">
      <!-- 文件选择 -->
      <el-card>
        <template #header>文件选择</template>
        <el-form label-width="100px">
          <el-form-item label="文件类型">
            <el-radio-group v-model="fileType">
              <el-radio-button value="image">图片</el-radio-button>
              <el-radio-button value="video">视频</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="选择文件">
            <el-input v-model="filePath" placeholder="选择图片或视频文件" readonly>
              <template #append>
                <el-button @click="selectFile">选择文件</el-button>
              </template>
            </el-input>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 水印区域选择 -->
      <el-card v-if="filePath" style="margin-top: 20px">
        <template #header>
          <div class="card-header-flex">
            <span>标记水印区域（在图片上拖拽框选）</span>
            <el-space>
              <el-button size="small" @click="clearRegions">清除所有区域</el-button>
              <el-button size="small" type="primary" @click="previewResult" :loading="previewing">预览效果</el-button>
            </el-space>
          </div>
        </template>

        <div class="canvas-wrapper">
          <canvas
            ref="canvasRef"
            class="edit-canvas"
            @mousedown="startDraw"
          />
          <div
            v-for="(region, idx) in regions"
            :key="idx"
            class="region-overlay"
            :style="getRegionStyle(region)"
          >
            <span class="region-label">区域 {{ idx + 1 }}</span>
            <el-button
              class="region-close"
              :icon="Close"
              size="small"
              circle
              @click="removeRegion(idx)"
            />
          </div>
        </div>

        <div v-if="regions.length > 0" style="margin-top: 12px">
          <el-tag v-for="(region, idx) in regions" :key="idx" closable @close="removeRegion(idx)" style="margin-right: 8px">
            区域{{ idx + 1 }}: {{ region.width }}x{{ region.height }}
          </el-tag>
        </div>
      </el-card>

      <!-- 预览对比 -->
      <el-card v-if="previewImage" style="margin-top: 20px">
        <template #header>处理预览</template>
        <div class="preview-compare">
          <div class="preview-item">
            <h4>原图</h4>
            <img :src="originalPreview" />
          </div>
          <div class="preview-item">
            <h4>处理后</h4>
            <img :src="previewImage" />
          </div>
        </div>
      </el-card>

      <!-- 操作 -->
      <div class="action-bar" v-if="filePath && regions.length > 0">
        <el-button
          type="primary"
          size="large"
          @click="startProcess"
          :loading="processing"
        >
          开始去水印
        </el-button>
        <el-button v-if="processing" size="large" @click="cancelProcess">取消</el-button>
      </div>

      <!-- 进度 -->
      <el-card v-if="processing" style="margin-top: 20px">
        <el-progress :percentage="progress" />
        <el-text style="margin-top: 8px; display: block">{{ progressStage }}</el-text>
      </el-card>

      <!-- 使用说明 -->
      <el-card style="margin-top: 20px">
        <template #header>使用说明</template>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="操作步骤">
            1. 选择图片或视频文件 → 2. 在画布上拖拽框选水印区域 → 3. 预览效果 → 4. 开始处理
          </el-descriptions-item>
          <el-descriptions-item label="算法说明">
            使用图像修复算法，通过分析周边像素对水印区域进行填充修复
          </el-descriptions-item>
          <el-descriptions-item label="图片处理">直接对选定区域进行修复，速度快</el-descriptions-item>
          <el-descriptions-item label="视频处理">逐帧提取 → 逐帧修复 → 重新合成，耗时较长</el-descriptions-item>
          <el-descriptions-item label="效果说明">
            对纯色/简单背景上的水印效果最好；复杂纹理区域可能有模糊痕迹
          </el-descriptions-item>
          <el-descriptions-item label="建议">
            框选区域尽量贴合水印边缘，避免选择过大区域影响画面
          </el-descriptions-item>
        </el-descriptions>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, watch, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Close } from '@element-plus/icons-vue'

const router = useRouter()
const filePath = ref('')
const fileType = ref('image')
const canvasRef = ref<HTMLCanvasElement>()
const regions = ref<Array<{ x: number; y: number; width: number; height: number }>>([])
const drawing = ref(false)
const drawStart = ref({ x: 0, y: 0 })
const previewImage = ref('')
const originalPreview = ref('')
const previewing = ref(false)
const processing = ref(false)
const progress = ref(0)
const progressStage = ref('')

let imageEl: HTMLImageElement | null = null
let canvasScale = 1

window.electronAPI.watermarkRemove.onProgress((p, stage) => {
  progress.value = Math.round(p)
  progressStage.value = stage
})

watch(filePath, async (newPath) => {
  if (newPath) {
    await nextTick()
    loadImage(newPath)
  }
})

async function selectFile() {
  const extensions = fileType.value === 'image'
    ? ['jpg', 'jpeg', 'png', 'webp', 'bmp']
    : ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm']

  const files = await window.electronAPI.app.selectFile({
    filters: [{ name: fileType.value === 'image' ? '图片' : '视频', extensions }]
  })
  if (files && files.length > 0) {
    filePath.value = files[0]
    regions.value = []
    previewImage.value = ''
  }
}

function loadImage(path: string) {
  const canvas = canvasRef.value
  if (!canvas) return

  if (fileType.value === 'video') {
    // 视频用预览帧
    window.electronAPI.watermarkRemove.preview(path, [], 0).then(result => {
      if (result.success && result.imageData) {
        drawImageOnCanvas(result.imageData)
        originalPreview.value = result.imageData
      }
    })
  } else {
    // 图片通过主进程读取为 base64，避免 file:// 协议被拦截
    window.electronAPI.watermarkRemove.preview(path, [], 0).then(result => {
      if (result.success && result.imageData) {
        drawImageOnCanvas(result.imageData)
        originalPreview.value = result.imageData
      }
    })
  }
}

function drawImageOnCanvas(dataUrl: string) {
  const canvas = canvasRef.value
  if (!canvas) return

  const img = new Image()
  img.onload = () => {
    imageEl = img
    const maxWidth = canvas.parentElement!.clientWidth - 40
    const maxHeight = 500
    canvasScale = Math.min(maxWidth / img.width, maxHeight / img.height, 1)
    canvas.width = img.width * canvasScale
    canvas.height = img.height * canvasScale
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  }
  img.src = dataUrl
}

// 计算鼠标相对画布的坐标，并限制在画布范围内（避免在画布外释放时坐标越界）
function getCanvasPos(e: MouseEvent) {
  const canvas = canvasRef.value!
  const rect = canvas.getBoundingClientRect()
  const x = Math.max(0, Math.min(e.clientX - rect.left, canvas.width))
  const y = Math.max(0, Math.min(e.clientY - rect.top, canvas.height))
  return { x, y }
}

function startDraw(e: MouseEvent) {
  if (!canvasRef.value) return
  drawing.value = true
  drawStart.value = getCanvasPos(e)
  // 在 window 上监听移动与释放：即使鼠标移出画布、在画布外松手也能正常结束框选
  window.addEventListener('mousemove', onDraw)
  window.addEventListener('mouseup', endDraw)
}

function onDraw(e: MouseEvent) {
  if (!drawing.value || !canvasRef.value) return
  const canvas = canvasRef.value
  const ctx = canvas.getContext('2d')!
  const { x: currentX, y: currentY } = getCanvasPos(e)

  // 重绘画布
  if (imageEl) {
    ctx.drawImage(imageEl, 0, 0, canvas.width, canvas.height)
  }

  // 画现有区域
  regions.value.forEach(r => {
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 5])
    ctx.strokeRect(r.x * canvasScale, r.y * canvasScale, r.width * canvasScale, r.height * canvasScale)
  })

  // 画当前选择
  const w = currentX - drawStart.value.x
  const h = currentY - drawStart.value.y
  ctx.strokeStyle = 'rgba(64, 158, 255, 0.8)'
  ctx.lineWidth = 2
  ctx.setLineDash([5, 5])
  ctx.strokeRect(drawStart.value.x, drawStart.value.y, w, h)
  ctx.setLineDash([])
}

function endDraw(e: MouseEvent) {
  // 无论是否在画布上释放，都要解绑 window 监听，避免框选一直粘着鼠标
  window.removeEventListener('mousemove', onDraw)
  window.removeEventListener('mouseup', endDraw)

  if (!drawing.value || !canvasRef.value) return
  drawing.value = false

  const { x: endX, y: endY } = getCanvasPos(e)

  const x = Math.min(drawStart.value.x, endX) / canvasScale
  const y = Math.min(drawStart.value.y, endY) / canvasScale
  const width = Math.abs(endX - drawStart.value.x) / canvasScale
  const height = Math.abs(endY - drawStart.value.y) / canvasScale

  if (width > 5 && height > 5) {
    regions.value.push({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height)
    })
  }
  // 提交后重绘，把临时蓝色选框换成正式区域描边
  redrawCanvas()
}

function getRegionStyle(region: { x: number; y: number; width: number; height: number }) {
  return {
    left: `${region.x * canvasScale}px`,
    top: `${region.y * canvasScale}px`,
    width: `${region.width * canvasScale}px`,
    height: `${region.height * canvasScale}px`
  }
}

function removeRegion(index: number) {
  regions.value.splice(index, 1)
  redrawCanvas()
}

function clearRegions() {
  regions.value = []
  redrawCanvas()
}

function redrawCanvas() {
  const canvas = canvasRef.value
  if (!canvas || !imageEl) return
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(imageEl, 0, 0, canvas.width, canvas.height)
}

async function previewResult() {
  if (regions.value.length === 0) {
    ElMessage.warning('请先框选水印区域')
    return
  }
  previewing.value = true
  try {
    const result = await window.electronAPI.watermarkRemove.preview(filePath.value, regions.value.map(r => ({ x: r.x, y: r.y, width: r.width, height: r.height })))
    if (result.success && result.imageData) {
      previewImage.value = result.imageData
    } else {
      ElMessage.error(result.error || '预览失败')
    }
  } finally {
    previewing.value = false
  }
}

async function startProcess() {
  processing.value = true
  progress.value = 0

  const regionData = regions.value.map(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))

  let result
  if (fileType.value === 'image') {
    result = await window.electronAPI.watermarkRemove.processImage(filePath.value, regionData)
  } else {
    result = await window.electronAPI.watermarkRemove.processVideo(filePath.value, regionData, {})
  }

  processing.value = false
  if (result.success) {
    ElMessage.success(`处理完成！输出: ${result.outputPath}`)
  } else {
    ElMessage.error(result.error || '处理失败')
  }
}

function cancelProcess() {
  window.electronAPI.watermarkRemove.cancel()
  processing.value = false
}

// 组件卸载时清理可能残留的 window 监听，避免内存泄漏
onUnmounted(() => {
  window.removeEventListener('mousemove', onDraw)
  window.removeEventListener('mouseup', endDraw)
})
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

  .page-content {
    flex: 1;
    padding: 24px;
    overflow-y: auto;
  }
}

.card-header-flex {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.canvas-wrapper {
  position: relative;
  display: inline-block;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  overflow: hidden;

  .edit-canvas {
    display: block;
    cursor: crosshair;
  }

  .region-overlay {
    position: absolute;
    border: 2px dashed rgba(255, 0, 0, 0.7);
    background: rgba(255, 0, 0, 0.1);
    pointer-events: none;

    .region-label {
      position: absolute;
      top: -20px;
      left: 0;
      font-size: 11px;
      color: #f56c6c;
      background: #fff;
      padding: 0 4px;
      border-radius: 2px;
    }

    .region-close {
      position: absolute;
      top: -12px;
      right: -12px;
      pointer-events: all;
    }
  }
}

.preview-compare {
  display: flex;
  gap: 16px;

  .preview-item {
    flex: 1;
    text-align: center;

    h4 {
      margin-bottom: 8px;
      font-weight: 500;
    }

    img {
      max-width: 100%;
      max-height: 300px;
      border-radius: 4px;
      border: 1px solid #ebeef5;
    }
  }
}

.action-bar {
  margin-top: 24px;
  text-align: center;
}
</style>
