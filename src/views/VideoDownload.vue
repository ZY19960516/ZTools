<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>视频下载</h2>
    </div>
    <div class="page-content">
      <el-card>
        <template #header>输入URL</template>
        <el-input
          v-model="urlInput"
          type="textarea"
          :rows="4"
          placeholder="输入视频网址，每行一个（支持优酷、B站、抖音等上千个网站）"
        />
        <div style="margin-top: 12px; display: flex; gap: 12px; align-items: center;">
          <el-button type="primary" @click="fetchInfo" :loading="fetching" :disabled="!urlInput.trim()">
            获取视频信息
          </el-button>
          <el-input v-model="outputDir" placeholder="下载目录" style="flex: 1" readonly>
            <template #append>
              <el-button @click="selectOutputDir">选择目录</el-button>
            </template>
          </el-input>
        </div>
      </el-card>

      <!-- 视频信息 -->
      <el-card v-if="videoInfo" style="margin-top: 20px">
        <template #header>
          <div class="card-header-flex">
            <span>{{ videoInfo.title }}</span>
            <el-tag>{{ formatDuration(videoInfo.duration) }}</el-tag>
          </div>
        </template>

        <div class="video-info-content">
          <img v-if="videoInfo.thumbnail" :src="videoInfo.thumbnail" class="thumbnail" />
          <div class="formats-list">
            <el-table :data="videoInfo.formats" size="small" max-height="300" highlight-current-row @current-change="selectFormat">
              <el-table-column label="清晰度" prop="resolution" width="120" />
              <el-table-column label="格式" prop="ext" width="80" />
              <el-table-column label="编码" prop="vcodec" width="120" />
              <el-table-column label="大小" width="100">
                <template #default="{ row }">
                  {{ row.filesize ? formatSize(row.filesize) : '未知' }}
                </template>
              </el-table-column>
              <el-table-column label="说明" prop="note" />
            </el-table>
          </div>
        </div>

        <div style="margin-top: 16px; text-align: center;">
          <el-button type="primary" size="large" @click="startDownload" :loading="downloading" :disabled="!outputDir">
            {{ downloading ? '下载中...' : '开始下载' }}
          </el-button>
          <el-button v-if="downloading" size="large" @click="cancelDownload">取消</el-button>
        </div>
      </el-card>

      <!-- 下载进度 -->
      <el-card v-if="downloading || downloadDone" style="margin-top: 20px">
        <template #header>下载进度</template>
        <el-progress :percentage="downloadProgress" :status="downloadDone ? 'success' : ''" />
        <el-text v-if="downloadSpeed" style="margin-top: 8px; display: block">
          速度: {{ downloadSpeed }}
        </el-text>
      </el-card>

      <!-- 使用说明 -->
      <el-card style="margin-top: 20px">
        <template #header>使用说明</template>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="支持网站">优酷、B站、抖音、快手、西瓜视频、推特等上千个网站</el-descriptions-item>
          <el-descriptions-item label="工作原理">基于 yt-dlp 开源工具，自动解析页面获取视频流地址</el-descriptions-item>
          <el-descriptions-item label="清晰度选择">获取信息后可选择不同清晰度，不选则默认最高画质</el-descriptions-item>
          <el-descriptions-item label="批量下载">输入框中每行一个URL即可批量下载</el-descriptions-item>
          <el-descriptions-item label="需要音视频处理器">部分网站的音视频流是分离的，需要合并处理</el-descriptions-item>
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
const urlInput = ref('')
const outputDir = ref('')
const fetching = ref(false)
const videoInfo = ref<any>(null)
const selectedFormat = ref<any>(null)
const downloading = ref(false)
const downloadProgress = ref(0)
const downloadSpeed = ref('')
const downloadDone = ref(false)

window.electronAPI.videoDownload.onProgress((progress, speed) => {
  downloadProgress.value = Math.round(progress)
  downloadSpeed.value = speed
})

async function selectOutputDir() {
  const dir = await window.electronAPI.app.selectDirectory()
  if (dir) outputDir.value = dir
}

async function fetchInfo() {
  const url = urlInput.value.trim().split('\n')[0]
  if (!url) return

  fetching.value = true
  videoInfo.value = null
  try {
    const result = await window.electronAPI.videoDownload.getInfo(url)
    if (result.success) {
      videoInfo.value = result.info
    } else {
      ElMessage.error(result.error || '获取信息失败')
    }
  } finally {
    fetching.value = false
  }
}

function selectFormat(row: any) {
  selectedFormat.value = row
}

async function startDownload() {
  if (!outputDir.value) {
    ElMessage.warning('请先选择下载目录')
    return
  }

  const urls = urlInput.value.trim().split('\n').filter(u => u.trim())
  downloading.value = true
  downloadDone.value = false
  downloadProgress.value = 0

  for (const url of urls) {
    const result = await window.electronAPI.videoDownload.download(url.trim(), {
      formatId: selectedFormat.value?.formatId,
      outputDir: outputDir.value
    })

    if (!result.success) {
      ElMessage.error(`下载失败: ${result.error}`)
      downloading.value = false
      return
    }
  }

  downloading.value = false
  downloadDone.value = true
  ElMessage.success('下载完成！')
}

function cancelDownload() {
  window.electronAPI.videoDownload.cancel()
  downloading.value = false
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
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

.video-info-content {
  display: flex;
  gap: 16px;

  .thumbnail {
    width: 200px;
    height: 120px;
    object-fit: cover;
    border-radius: 8px;
    flex-shrink: 0;
  }

  .formats-list {
    flex: 1;
    min-width: 0;
  }
}
</style>
