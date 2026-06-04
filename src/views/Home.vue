<template>
  <div class="home">
    <!-- 依赖检测提示 -->
    <div v-if="!depsReady && depsChecked" class="deps-banner">
      <el-alert type="warning" :closable="false">
        <template #title>
          <div class="deps-alert-content">
            <span>检测到缺少 {{ missingDeps.length }} 个运行组件，部分功能不可用</span>
            <el-button type="primary" size="small" @click="downloadDeps" :loading="downloading">
              一键下载全部组件
            </el-button>
          </div>
        </template>
      </el-alert>
      <el-progress
        v-if="downloading"
        :percentage="downloadProgress"
        :format="() => downloadStage"
        style="margin-top: 8px"
      />
    </div>

    <div class="home-header">
      <h1>媒体工具箱</h1>
      <p>私人媒体工具箱 - 视频与图片处理</p>
    </div>
    <div class="tool-grid">
      <div
        v-for="tool in tools"
        :key="tool.route"
        class="tool-card"
        @click="router.push(tool.route)"
      >
        <el-icon :size="48" :color="tool.color">
          <component :is="tool.icon" />
        </el-icon>
        <h3>{{ tool.name }}</h3>
        <p>{{ tool.description }}</p>
        <div class="tool-shortcut" v-if="tool.shortcut">
          <el-tag size="small" type="info">{{ tool.shortcut }}</el-tag>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const depsChecked = ref(false)
const depsReady = ref(false)
const missingDeps = ref<Array<{ name: string; label: string }>>([])
const downloading = ref(false)
const downloadProgress = ref(0)
const downloadStage = ref('')

const tools = [
  {
    name: '截图工具',
    description: '快捷键截图，支持标注、文字提取、翻译、固定到桌面',
    icon: 'Camera',
    color: '#409eff',
    route: '/screenshot',
    shortcut: 'Ctrl+Shift+A'
  },
  {
    name: '超分辨率',
    description: '视频/图片超分辨率放大、补帧，支持多种人工智能模型和编码器',
    icon: 'PictureFilled',
    color: '#67c23a',
    route: '/super-resolution',
    shortcut: ''
  },
  {
    name: '视频下载',
    description: '输入网址抓取视频，支持多种网站和清晰度选择',
    icon: 'Download',
    color: '#e6a23c',
    route: '/video-download',
    shortcut: ''
  },
  {
    name: '图片压缩',
    description: '批量压缩图片，支持多种格式和质量调节',
    icon: 'Compress',
    color: '#f56c6c',
    route: '/image-compress',
    shortcut: ''
  },
  {
    name: '去水印',
    description: '图片/视频去水印，框选区域自动填充修复',
    icon: 'MagicStick',
    color: '#909399',
    route: '/watermark-remove',
    shortcut: ''
  },
  {
    name: '文档转换',
    description: '图片转PDF、PDF转图片、PDF转Word',
    icon: 'Document',
    color: '#8e44ad',
    route: '/doc-convert',
    shortcut: ''
  }
]

onMounted(async () => {
  try {
    const result = await window.electronAPI.deps.check()
    depsChecked.value = true
    depsReady.value = result.allReady
    missingDeps.value = result.missing
  } catch {
    depsChecked.value = true
  }

  window.electronAPI.deps.onProgress((data) => {
    downloadProgress.value = Math.round(((data.current - 1) / data.total) * 100 + (data.progress / data.total))
    downloadStage.value = `${data.label} - ${data.stage} (${data.current}/${data.total})`
  })
})

async function downloadDeps() {
  downloading.value = true
  downloadProgress.value = 0
  downloadStage.value = '准备下载...'

  const result = await window.electronAPI.deps.downloadAll()
  downloading.value = false

  if (result.success) {
    depsReady.value = true
    missingDeps.value = []
    ElMessage.success('所有组件下载完成！')
  } else {
    ElMessage.error(result.error || '下载失败')
  }
}
</script>

<style scoped lang="scss">
.home {
  height: 100%;
  padding: 40px;
  overflow-y: auto;

  .deps-banner {
    margin-bottom: 24px;

    .deps-alert-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
    }
  }

  .home-header {
    text-align: center;
    margin-bottom: 48px;

    h1 {
      font-size: 32px;
      font-weight: 600;
      color: #303133;
      margin-bottom: 8px;
    }

    p {
      font-size: 14px;
      color: #909399;
    }
  }

  .tool-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 24px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .tool-card {
    background: #fff;
    border-radius: 12px;
    padding: 32px 24px;
    text-align: center;
    cursor: pointer;
    transition: all 0.3s ease;
    border: 1px solid #ebeef5;

    &:hover {
      transform: translateY(-4px);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
      border-color: #409eff;
    }

    h3 {
      margin: 16px 0 8px;
      font-size: 18px;
      font-weight: 500;
    }

    p {
      font-size: 13px;
      color: #909399;
      line-height: 1.5;
    }

    .tool-shortcut {
      margin-top: 12px;
    }
  }
}
</style>
