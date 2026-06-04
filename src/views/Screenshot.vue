<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>截图工具</h2>
    </div>
    <div class="page-content">
      <el-card>
        <template #header>
          <span>使用说明</span>
        </template>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="全局快捷键">
            <el-tag>Ctrl + Shift + A</el-tag> 触发截图
          </el-descriptions-item>
          <el-descriptions-item label="区域选择">鼠标拖拽选择截图区域</el-descriptions-item>
          <el-descriptions-item label="标注工具">截图后可添加文字、箭头、矩形、马赛克</el-descriptions-item>
          <el-descriptions-item label="文字识别">选中区域后点击「提取文字」按钮，支持中英文识别</el-descriptions-item>
          <el-descriptions-item label="翻译">OCR识别后可直接翻译文字内容</el-descriptions-item>
          <el-descriptions-item label="固定到桌面">点击「固定」按钮将截图固定为桌面悬浮窗口</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card style="margin-top: 20px">
        <template #header>
          <span>快捷操作</span>
        </template>
        <el-space>
          <el-button type="primary" @click="triggerScreenshot">
            <el-icon><Camera /></el-icon> 立即截图
          </el-button>
          <el-button @click="pasteAndOcr">
            <el-icon><DocumentCopy /></el-icon> 从剪贴板识别文字
          </el-button>
        </el-space>
      </el-card>

      <el-card style="margin-top: 20px" v-if="ocrResult">
        <template #header>
          <div class="card-header-flex">
            <span>文字识别结果</span>
            <el-button text type="primary" @click="copyText(ocrResult)">复制</el-button>
          </div>
        </template>
        <el-input
          v-model="ocrResult"
          type="textarea"
          :rows="6"
          placeholder="识别结果将显示在这里"
        />
        <div style="margin-top: 12px">
          <el-button type="primary" @click="translateText" :loading="translating">
            翻译为{{ targetLang === 'en' ? '英文' : '中文' }}
          </el-button>
          <el-radio-group v-model="targetLang" style="margin-left: 12px">
            <el-radio-button value="zh">中文</el-radio-button>
            <el-radio-button value="en">英文</el-radio-button>
          </el-radio-group>
        </div>
        <el-input
          v-if="translateResult"
          v-model="translateResult"
          type="textarea"
          :rows="4"
          style="margin-top: 12px"
          placeholder="翻译结果"
        />
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const ocrResult = ref('')
const translateResult = ref('')
const translating = ref(false)
const targetLang = ref('en')

function triggerScreenshot() {
  // 通过快捷键触发同样的截图逻辑
  window.electronAPI.screenshot.capture().then((data) => {
    if (data) {
      performOcr(data)
    }
  })
}

async function pasteAndOcr() {
  try {
    const clipboardItems = await navigator.clipboard.read()
    for (const item of clipboardItems) {
      if (item.types.includes('image/png')) {
        const blob = await item.getType('image/png')
        const reader = new FileReader()
        reader.onload = () => {
          const dataUrl = reader.result as string
          performOcr(dataUrl)
        }
        reader.readAsDataURL(blob)
        return
      }
    }
    ElMessage.warning('剪贴板中没有图片')
  } catch {
    ElMessage.error('无法读取剪贴板')
  }
}

async function performOcr(imageData: string) {
  const result = await window.electronAPI.screenshot.ocr(imageData)
  if (result.success) {
    ocrResult.value = result.text || ''
    ElMessage.success('识别完成')
  } else {
    ElMessage.error(result.error || '识别失败')
  }
}

async function translateText() {
  if (!ocrResult.value) return
  translating.value = true
  try {
    const from = targetLang.value === 'en' ? 'zh' : 'en'
    const result = await window.electronAPI.screenshot.translate(ocrResult.value, from, targetLang.value)
    if (result.success) {
      translateResult.value = result.text || ''
    } else {
      ElMessage.error(result.error || '翻译失败')
    }
  } finally {
    translating.value = false
  }
}

function copyText(text: string) {
  navigator.clipboard.writeText(text)
  ElMessage.success('已复制')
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

    h2 {
      margin-left: 12px;
      font-size: 18px;
      font-weight: 500;
    }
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
</style>
