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
    if (result.success && result.dataUrl) logoData.value = result.dataUrl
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
