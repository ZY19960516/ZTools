<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>文档转换工具</h2>
    </div>
    <div class="page-content">
      <!-- 功能选择 -->
      <el-card>
        <template #header>选择转换类型</template>
        <el-radio-group v-model="convertType" size="large">
          <el-radio-button value="img2pdf">图片转PDF</el-radio-button>
          <el-radio-button value="pdf2img">PDF转图片</el-radio-button>
          <el-radio-button value="pdf2word">PDF转Word</el-radio-button>
        </el-radio-group>
      </el-card>

      <!-- 图片转PDF -->
      <el-card v-if="convertType === 'img2pdf'" style="margin-top: 20px">
        <template #header>
          <div class="card-header-flex">
            <span>图片转PDF</span>
            <el-button type="primary" size="small" @click="selectImages">添加图片</el-button>
          </div>
        </template>
        <el-table v-if="imageFiles.length > 0" :data="imageFiles" size="small" max-height="300">
          <el-table-column label="序号" type="index" width="60" />
          <el-table-column label="文件名" prop="name" show-overflow-tooltip />
          <el-table-column label="操作" width="120">
            <template #default="{ $index }">
              <el-button text size="small" @click="moveImage($index, -1)" :disabled="$index === 0">上移</el-button>
              <el-button text size="small" type="danger" @click="imageFiles.splice($index, 1)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div v-else class="empty-tip">请添加要合并为PDF的图片文件（支持拖拽排序）</div>

        <el-form style="margin-top: 16px" label-width="100px">
          <el-form-item label="页面大小">
            <el-select v-model="pdfPageSize" style="width: 150px">
              <el-option label="自适应图片" value="auto" />
              <el-option label="A4" value="a4" />
              <el-option label="A3" value="a3" />
              <el-option label="Letter" value="letter" />
            </el-select>
          </el-form-item>
        </el-form>

        <div class="action-bar">
          <el-button type="primary" @click="convertImgToPdf" :loading="converting" :disabled="imageFiles.length === 0">
            开始转换
          </el-button>
        </div>
      </el-card>

      <!-- PDF转图片 -->
      <el-card v-if="convertType === 'pdf2img'" style="margin-top: 20px">
        <template #header>PDF转图片</template>
        <el-form label-width="100px">
          <el-form-item label="选择PDF">
            <el-input v-model="pdfFilePath" placeholder="选择PDF文件" readonly>
              <template #append>
                <el-button @click="selectPdf">选择文件</el-button>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item label="输出格式">
            <el-radio-group v-model="imgFormat">
              <el-radio-button value="png">PNG</el-radio-button>
              <el-radio-button value="jpg">JPG</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="DPI">
            <el-select v-model="imgDpi" style="width: 120px">
              <el-option label="72" :value="72" />
              <el-option label="150" :value="150" />
              <el-option label="300" :value="300" />
            </el-select>
            <el-text type="info" style="margin-left: 12px">数值越大图片越清晰，文件也越大</el-text>
          </el-form-item>
          <el-form-item label="输出目录">
            <el-input v-model="outputDir" placeholder="选择输出目录" readonly>
              <template #append>
                <el-button @click="selectOutputDir">选择</el-button>
              </template>
            </el-input>
          </el-form-item>
        </el-form>

        <div class="action-bar">
          <el-button type="primary" @click="convertPdfToImg" :loading="converting" :disabled="!pdfFilePath || !outputDir">
            开始转换
          </el-button>
        </div>
      </el-card>

      <!-- PDF转Word -->
      <el-card v-if="convertType === 'pdf2word'" style="margin-top: 20px">
        <template #header>PDF转Word</template>
        <el-form label-width="100px">
          <el-form-item label="选择PDF">
            <el-input v-model="pdfFilePath" placeholder="选择PDF文件" readonly>
              <template #append>
                <el-button @click="selectPdf">选择文件</el-button>
              </template>
            </el-input>
          </el-form-item>
        </el-form>
        <el-alert type="info" :closable="false" style="margin-top: 12px">
          <template #title>
            PDF转Word使用文字识别方式提取内容，复杂排版可能无法完美还原。
            纯文本PDF效果最好，扫描件PDF会先进行OCR识别再转换。
          </template>
        </el-alert>

        <div class="action-bar">
          <el-button type="primary" @click="convertPdfToWord" :loading="converting" :disabled="!pdfFilePath">
            开始转换
          </el-button>
        </div>
      </el-card>

      <!-- 进度 -->
      <el-card v-if="converting" style="margin-top: 20px">
        <el-progress :percentage="convertProgress" />
        <el-text style="margin-top: 8px; display: block">{{ convertStage }}</el-text>
      </el-card>

      <!-- 使用说明 -->
      <el-card style="margin-top: 20px">
        <template #header>使用说明</template>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="图片转PDF">将多张图片按顺序合并为一个PDF文件，可调整页面大小</el-descriptions-item>
          <el-descriptions-item label="PDF转图片">将PDF每页导出为独立图片，支持PNG/JPG格式和DPI设置</el-descriptions-item>
          <el-descriptions-item label="PDF转Word">提取PDF中的文本内容，生成Word文档(.docx)</el-descriptions-item>
        </el-descriptions>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const convertType = ref('img2pdf')
const converting = ref(false)
const convertProgress = ref(0)
const convertStage = ref('')

// 图片转PDF
const imageFiles = ref<Array<{ path: string; name: string }>>([])
const pdfPageSize = ref('auto')

// PDF转图片 / PDF转Word
const pdfFilePath = ref('')
const imgFormat = ref('png')
const imgDpi = ref(150)
const outputDir = ref('')

window.electronAPI.docConvert.onProgress((progress: number, stage: string) => {
  convertProgress.value = Math.round(progress)
  convertStage.value = stage
})

async function selectImages() {
  const files = await window.electronAPI.app.selectFile({
    multiple: true,
    filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff'] }]
  })
  if (files) {
    for (const f of files) {
      const name = f.split(/[/\\]/).pop() || f
      imageFiles.value.push({ path: f, name })
    }
  }
}

function moveImage(index: number, direction: number) {
  const newIndex = index + direction
  if (newIndex < 0 || newIndex >= imageFiles.value.length) return
  const temp = imageFiles.value[index]
  imageFiles.value[index] = imageFiles.value[newIndex]
  imageFiles.value[newIndex] = temp
}

async function selectPdf() {
  const files = await window.electronAPI.app.selectFile({
    filters: [{ name: 'PDF文件', extensions: ['pdf'] }]
  })
  if (files && files.length > 0) {
    pdfFilePath.value = files[0]
  }
}

async function selectOutputDir() {
  const dir = await window.electronAPI.app.selectDirectory()
  if (dir) outputDir.value = dir
}

async function convertImgToPdf() {
  converting.value = true
  convertProgress.value = 0
  convertStage.value = '准备转换...'

  const outputPath = await window.electronAPI.app.showSaveDialog({
    filters: [{ name: 'PDF文件', extensions: ['pdf'] }],
    defaultPath: '输出.pdf'
  })
  if (!outputPath) { converting.value = false; return }

  const result = await window.electronAPI.docConvert.imgToPdf(
    imageFiles.value.map(f => f.path),
    outputPath,
    { pageSize: pdfPageSize.value }
  )

  converting.value = false
  if (result.success) {
    ElMessage.success('转换完成！')
  } else {
    ElMessage.error(result.error || '转换失败')
  }
}

async function convertPdfToImg() {
  converting.value = true
  convertProgress.value = 0
  convertStage.value = '准备转换...'

  const result = await window.electronAPI.docConvert.pdfToImg(pdfFilePath.value, outputDir.value, {
    format: imgFormat.value,
    dpi: imgDpi.value
  })

  converting.value = false
  if (result.success) {
    ElMessage.success(`转换完成！共导出 ${result.pageCount} 页`)
  } else {
    ElMessage.error(result.error || '转换失败')
  }
}

async function convertPdfToWord() {
  converting.value = true
  convertProgress.value = 0
  convertStage.value = '准备转换...'

  const outputPath = await window.electronAPI.app.showSaveDialog({
    filters: [{ name: 'Word文档', extensions: ['docx'] }],
    defaultPath: pdfFilePath.value.replace(/\.pdf$/i, '.docx')
  })
  if (!outputPath) { converting.value = false; return }

  const result = await window.electronAPI.docConvert.pdfToWord(pdfFilePath.value, outputPath)

  converting.value = false
  if (result.success) {
    ElMessage.success('转换完成！')
  } else {
    ElMessage.error(result.error || '转换失败')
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

.empty-tip {
  text-align: center;
  padding: 24px;
  color: #909399;
}

.action-bar {
  margin-top: 16px;
  text-align: center;
}
</style>
