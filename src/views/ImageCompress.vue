<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>图片压缩</h2>
    </div>
    <div class="page-content">
      <el-card>
        <template #header>压缩设置</template>
        <el-form label-width="120px" :model="form">
          <el-form-item label="压缩质量">
            <el-slider v-model="form.quality" :min="1" :max="100" :step="1" show-input style="width: 400px" />
            <el-text type="info" style="margin-left: 12px">
              {{ form.quality > 80 ? '高质量，文件较大' : form.quality > 50 ? '均衡压缩' : '高压缩，画质损失明显' }}
            </el-text>
          </el-form-item>

          <el-form-item label="输出格式">
            <el-radio-group v-model="form.format">
              <el-radio-button value="">保持原格式</el-radio-button>
              <el-radio-button value="jpeg">JPEG</el-radio-button>
              <el-radio-button value="png">PNG</el-radio-button>
              <el-radio-button value="webp">WebP</el-radio-button>
            </el-radio-group>
          </el-form-item>

          <el-form-item label="输出目录">
            <el-radio-group v-model="outputMode">
              <el-radio-button value="same">原目录</el-radio-button>
              <el-radio-button value="custom">自定义</el-radio-button>
            </el-radio-group>
            <el-input
              v-if="outputMode === 'custom'"
              v-model="form.outputDir"
              style="width: 300px; margin-left: 12px"
              placeholder="选择输出目录"
              readonly
            >
              <template #append>
                <el-button @click="selectOutputDir">选择</el-button>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item label="文件名后缀">
            <el-input v-model="form.suffix" style="width: 200px" placeholder="_已压缩" />
            <el-text type="info" style="margin-left: 12px">添加到原文件名后面，避免覆盖原文件</el-text>
          </el-form-item>

          <el-form-item label="移除拍摄信息">
            <el-switch v-model="form.stripExif" />
            <el-text type="info" style="margin-left: 12px">移除照片中的拍摄信息、定位等元数据</el-text>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 文件列表 -->
      <el-card style="margin-top: 20px">
        <template #header>
          <div class="card-header-flex">
            <span>文件列表 ({{ files.length }} 个)</span>
            <el-button type="primary" @click="addFiles">
              <el-icon><Plus /></el-icon> 添加图片
            </el-button>
          </div>
        </template>

        <div
          class="drop-zone"
          v-if="files.length === 0"
          @drop.prevent="handleDrop"
          @dragover.prevent
        >
          <el-icon :size="48" color="#c0c4cc"><Upload /></el-icon>
          <p>拖拽图片到此处，或点击上方按钮添加</p>
          <p class="drop-hint">支持多种图片格式</p>
        </div>

        <el-table v-else :data="files" size="small" max-height="400">
          <el-table-column label="文件名" prop="name" show-overflow-tooltip />
          <el-table-column label="原始大小" width="120">
            <template #default="{ row }">{{ formatSize(row.size) }}</template>
          </el-table-column>
          <el-table-column label="压缩后" width="120">
            <template #default="{ row }">
              <span v-if="row.compressedSize">{{ formatSize(row.compressedSize) }}</span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="压缩率" width="100">
            <template #default="{ row }">
              <el-tag v-if="row.compressedSize" :type="getCompressionType(row)" size="small">
                {{ getCompressionRate(row) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="80">
            <template #default="{ row }">
              <el-tag v-if="row.status === 'done'" type="success" size="small">完成</el-tag>
              <el-tag v-else-if="row.status === 'error'" type="danger" size="small">失败</el-tag>
              <el-tag v-else-if="row.status === 'processing'" type="warning" size="small">处理中</el-tag>
              <el-tag v-else type="info" size="small">等待</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80">
            <template #default="{ $index }">
              <el-button text type="danger" size="small" @click="removeFile($index)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <!-- 操作 -->
      <div class="action-bar">
        <el-button
          type="primary"
          size="large"
          @click="startCompress"
          :loading="compressing"
          :disabled="files.length === 0"
        >
          开始压缩 ({{ files.length }} 个文件)
        </el-button>
        <el-button v-if="files.length > 0" size="large" @click="clearFiles">清空列表</el-button>
      </div>

      <!-- 压缩进度 -->
      <el-card v-if="compressing" style="margin-top: 20px">
        <el-progress :percentage="Math.round((processedCount / files.length) * 100)" />
        <el-text style="margin-top: 8px; display: block">
          处理中: {{ processedCount }} / {{ files.length }}
        </el-text>
      </el-card>

      <!-- 统计 -->
      <el-card v-if="compressionDone" style="margin-top: 20px">
        <template #header>压缩完成</template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="总文件数">{{ files.length }}</el-descriptions-item>
          <el-descriptions-item label="原始总大小">{{ formatSize(totalOriginalSize) }}</el-descriptions-item>
          <el-descriptions-item label="压缩后总大小">{{ formatSize(totalCompressedSize) }}</el-descriptions-item>
          <el-descriptions-item label="节省空间">{{ formatSize(totalOriginalSize - totalCompressedSize) }}</el-descriptions-item>
          <el-descriptions-item label="平均压缩率">
            {{ totalOriginalSize > 0 ? Math.round((1 - totalCompressedSize / totalOriginalSize) * 100) : 0 }}%
          </el-descriptions-item>
        </el-descriptions>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()

interface FileItem {
  path: string
  name: string
  size: number
  compressedSize?: number
  status: 'pending' | 'processing' | 'done' | 'error'
}

const files = ref<FileItem[]>([])
const compressing = ref(false)
const compressionDone = ref(false)
const processedCount = ref(0)
const outputMode = ref('same')

const form = reactive({
  quality: 75,
  format: '',
  outputDir: '',
  suffix: '_已压缩',
  stripExif: false
})

const totalOriginalSize = computed(() => files.value.reduce((sum, f) => sum + f.size, 0))
const totalCompressedSize = computed(() => files.value.reduce((sum, f) => sum + (f.compressedSize || f.size), 0))

window.electronAPI.imageCompress.onProgress((current, _total) => {
  processedCount.value = current
})

async function addFiles() {
  const paths = await window.electronAPI.app.selectFile({
    multiple: true,
    filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp'] }]
  })
  if (paths) {
    for (const path of paths) {
      const name = path.split(/[/\\]/).pop() || path
      files.value.push({ path, name, size: 0, status: 'pending' })
      // 异步获取原始大小（选择文件方式拿不到 File 对象，需向主进程查询）
      window.electronAPI.app.getFileSize(path).then((size: number) => {
        const target = files.value.find(f => f.path === path)
        if (target) target.size = size
      })
    }
  }
}

function handleDrop(e: DragEvent) {
  const droppedFiles = e.dataTransfer?.files
  if (!droppedFiles) return
  for (let i = 0; i < droppedFiles.length; i++) {
    const file = droppedFiles[i]
    if (/\.(jpe?g|png|webp|bmp)$/i.test(file.name)) {
      files.value.push({
        path: (file as any).path || file.name,
        name: file.name,
        size: file.size,
        status: 'pending'
      })
    }
  }
}

function removeFile(index: number) {
  files.value.splice(index, 1)
}

function clearFiles() {
  files.value = []
  compressionDone.value = false
}

async function startCompress() {
  compressing.value = true
  compressionDone.value = false
  processedCount.value = 0

  try {
    const filePaths = files.value.map(f => f.path)
    const result = await window.electronAPI.imageCompress.compress(filePaths, {
      quality: form.quality,
      format: form.format || undefined,
      outputDir: outputMode.value === 'custom' ? form.outputDir : undefined,
      suffix: form.suffix,
      stripExif: form.stripExif
    })

    if (result.success && result.results) {
      result.results.forEach((r: any, i: number) => {
        if (i < files.value.length) {
          files.value[i].status = r.success ? 'done' : 'error'
          files.value[i].size = r.inputSize || files.value[i].size
          files.value[i].compressedSize = r.outputSize
        }
      })
      compressionDone.value = true
      ElMessage.success('压缩完成！')
    } else {
      ElMessage.error(result.error || '压缩失败')
    }
  } catch (error: any) {
    ElMessage.error(`压缩失败：${error?.message || error}`)
  } finally {
    // 无论成功、失败还是异常，都要结束 loading，避免一直转圈
    compressing.value = false
  }
}

async function selectOutputDir() {
  const dir = await window.electronAPI.app.selectDirectory()
  if (dir) form.outputDir = dir
}

function formatSize(bytes: number): string {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getCompressionRate(row: FileItem): string {
  if (!row.compressedSize || !row.size) return '-'
  return `${Math.round((1 - row.compressedSize / row.size) * 100)}%`
}

function getCompressionType(row: FileItem): 'success' | 'warning' | 'danger' {
  if (!row.compressedSize || !row.size) return 'warning'
  const rate = 1 - row.compressedSize / row.size
  if (rate > 0.5) return 'success'
  if (rate > 0.2) return 'warning'
  return 'danger'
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

.drop-zone {
  border: 2px dashed #dcdfe6;
  border-radius: 8px;
  padding: 40px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.3s;

  &:hover {
    border-color: #409eff;
  }

  p {
    margin-top: 12px;
    color: #909399;
  }

  .drop-hint {
    font-size: 12px;
    color: #c0c4cc;
  }
}

.action-bar {
  margin-top: 24px;
  text-align: center;
}
</style>
