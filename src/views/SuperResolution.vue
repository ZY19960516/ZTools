<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>超分辨率工具</h2>
    </div>
    <div class="page-content">
      <!-- 依赖检测 -->
      <el-card v-if="!depsChecked" v-loading="checkingDeps">
        <template #header>依赖检测</template>
        <p>正在检测所需组件...</p>
      </el-card>

      <el-card v-if="depsChecked">
        <template #header>
          <div class="card-header-flex">
            <span>环境状态</span>
            <el-button text type="primary" @click="checkDeps">重新检测</el-button>
          </div>
        </template>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="视频处理器">
            <el-tag :type="deps.ffmpeg ? 'success' : 'danger'">
              {{ deps.ffmpeg ? '已就绪' : '未找到' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="超分辨率引擎">
            <el-tag :type="deps.realesrgan ? 'success' : 'danger'">
              {{ deps.realesrgan ? '已就绪' : '未找到' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="RIFE（补帧）">
            <el-tag :type="deps.rife ? 'success' : 'danger'">
              {{ deps.rife ? '已就绪' : '未找到' }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>
        <el-alert
          v-if="!deps.ffmpeg || !deps.realesrgan"
          type="warning"
          style="margin-top: 12px"
          :closable="false"
        >
          <template #title>
            缺少必要组件，请将以下文件放入 resources/bin 目录：
            <ul style="margin-top: 8px; padding-left: 20px;">
              <li v-if="!deps.ffmpeg">视频处理器（ffmpeg.exe / ffprobe.exe）— <a href="#" @click.prevent="openUrl('https://www.gyan.dev/ffmpeg/builds/')">下载地址</a></li>
              <li v-if="!deps.realesrgan">超分辨率引擎（realesrgan-ncnn-vulkan.exe）— <a href="#" @click.prevent="openUrl('https://github.com/xinntao/Real-ESRGAN/releases')">下载地址</a></li>
              <li v-if="!deps.rife">补帧引擎（rife-ncnn-vulkan.exe，可选）— <a href="#" @click.prevent="openUrl('https://github.com/nihui/rife-ncnn-vulkan/releases')">下载地址</a></li>
            </ul>
          </template>
        </el-alert>
      </el-card>

      <!-- 参数配置 -->
      <el-card style="margin-top: 20px">
        <template #header>处理配置</template>
        <el-form label-width="120px" :model="form">
          <el-form-item label="输入文件">
            <el-input v-model="form.inputPath" placeholder="选择图片或视频文件" readonly>
              <template #append>
                <el-button @click="selectInput">选择文件</el-button>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item label="输出路径">
            <el-input v-model="form.outputPath" placeholder="输出文件路径" readonly>
              <template #append>
                <el-button @click="selectOutput">选择</el-button>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item label="放大倍率">
            <el-radio-group v-model="form.scale">
              <el-radio-button :value="2">2倍</el-radio-button>
              <el-radio-button :value="3">3倍</el-radio-button>
              <el-radio-button :value="4">4倍</el-radio-button>
            </el-radio-group>
            <el-text type="info" style="margin-left: 12px">倍率越大处理时间越长，显存占用越高</el-text>
          </el-form-item>

          <el-form-item label="智能模型">
            <el-select v-model="form.model" style="width: 300px">
              <el-option
                v-for="m in models"
                :key="m.id"
                :label="m.name"
                :value="m.id"
              >
                <div>
                  <span>{{ m.name }}</span>
                  <el-text type="info" size="small" style="margin-left: 8px">{{ m.description }}</el-text>
                </div>
              </el-option>
            </el-select>
          </el-form-item>

          <el-form-item label="降噪等级">
            <el-slider v-model="form.denoise" :min="0" :max="3" :step="1" :marks="denoiseMarks" style="width: 300px" />
          </el-form-item>

          <el-form-item label="输出格式">
            <el-select v-model="form.format" style="width: 150px">
              <el-option label="MP4" value="mp4" />
              <el-option label="MKV" value="mkv" />
              <el-option label="AVI" value="avi" />
              <el-option label="GIF" value="gif" />
              <el-option label="图片序列" value="png" />
            </el-select>
          </el-form-item>

          <el-form-item label="编码器">
            <el-select v-model="form.codec" style="width: 200px">
              <el-option label="H.264 — 兼容性最好" value="libx264" />
              <el-option label="H.265 — 更好压缩比" value="libx265" />
              <el-option label="AV1 — 最新编码" value="libsvtav1" />
            </el-select>
          </el-form-item>

          <el-divider>补帧设置（可选）</el-divider>

          <el-form-item label="启用补帧">
            <el-switch v-model="form.interpolation.enabled" />
            <el-text type="info" style="margin-left: 12px">
              使用补帧模型在帧之间插入新帧，使视频更流畅
            </el-text>
          </el-form-item>

          <el-form-item v-if="form.interpolation.enabled" label="补帧倍率">
            <el-radio-group v-model="form.interpolation.multiplier">
              <el-radio-button :value="2">2倍（30帧→60帧）</el-radio-button>
              <el-radio-button :value="4">4倍（30帧→120帧）</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 使用说明 -->
      <el-card style="margin-top: 20px">
        <template #header>使用说明</template>
        <el-collapse>
          <el-collapse-item title="模型选择指南">
            <ul class="help-list">
              <li><strong>通用超分模型</strong>：适合真实照片、风景、人像等</li>
              <li><strong>动漫超分模型</strong>：针对动漫/插画优化，边缘更锐利</li>
              <li><strong>动漫视频模型</strong>：动漫视频专用，速度比上面两个快约40%</li>
            </ul>
          </el-collapse-item>
          <el-collapse-item title="编码器说明">
            <ul class="help-list">
              <li><strong>H.264</strong>：兼容性最好，几乎所有播放器都支持。推荐一般场景使用</li>
              <li><strong>H.265</strong>：相同画质下文件更小约30-50%，但编码速度较慢</li>
              <li><strong>AV1</strong>：最新一代编码，压缩效率最高，但编码最慢，部分旧设备不支持播放</li>
            </ul>
          </el-collapse-item>
          <el-collapse-item title="视频处理器相关">
            <ul class="help-list">
              <li>本工具依赖视频处理器进行视频拆帧、合帧和编码转换</li>
              <li>版本需要 5.0 以上，推荐使用完整版本</li>
              <li>如使用最新编码，需要编译时包含相应支持</li>
              <li>显卡加速：超分辨率引擎使用显卡加速，支持主流显卡</li>
            </ul>
          </el-collapse-item>
          <el-collapse-item title="补帧说明">
            <ul class="help-list">
              <li>补帧使用实时中间流估计模型</li>
              <li>2倍补帧：24帧→48帧 或 30帧→60帧</li>
              <li>4倍补帧：24帧→96帧 或 30帧→120帧</li>
              <li>补帧对显存要求较高，1080p 视频建议至少 4GB 显存</li>
            </ul>
          </el-collapse-item>
        </el-collapse>
      </el-card>

      <!-- 处理进度 -->
      <el-card v-if="processing" style="margin-top: 20px">
        <template #header>处理进度</template>
        <el-progress :percentage="progress" :status="progressStatus" />
        <el-text style="margin-top: 8px; display: block">{{ progressStage }}</el-text>
      </el-card>

      <!-- 操作按钮 -->
      <div class="action-bar">
        <el-button
          type="primary"
          size="large"
          @click="startProcess"
          :loading="processing"
          :disabled="!form.inputPath || !form.outputPath || !deps.realesrgan"
        >
          开始处理
        </el-button>
        <el-button v-if="processing" size="large" @click="cancelProcess">取消</el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()

const deps = reactive({ ffmpeg: false, realesrgan: false, rife: false })
const depsChecked = ref(false)
const checkingDeps = ref(true)
const models = ref<Array<{ id: string; name: string; description: string }>>([])
const processing = ref(false)
const progress = ref(0)
const progressStage = ref('')
const progressStatus = ref<'' | 'success' | 'exception'>('')

const denoiseMarks = { 0: '无', 1: '轻', 2: '中', 3: '强' }

const form = reactive({
  inputPath: '',
  outputPath: '',
  scale: 4,
  model: 'realesrgan-x4plus',
  denoise: 0,
  format: 'mp4',
  codec: 'libx264',
  interpolation: {
    enabled: false,
    multiplier: 2
  }
})

onMounted(async () => {
  await checkDeps()
  models.value = await window.electronAPI.superResolution.getModels()
  window.electronAPI.superResolution.onProgress((p, stage) => {
    progress.value = Math.round(p)
    progressStage.value = stage
  })
})

async function checkDeps() {
  checkingDeps.value = true
  const result = await window.electronAPI.superResolution.checkDependencies()
  deps.ffmpeg = result.ffmpeg as boolean
  deps.realesrgan = result.realesrgan as boolean
  deps.rife = result.rife as boolean
  depsChecked.value = true
  checkingDeps.value = false
}

async function selectInput() {
  const files = await window.electronAPI.app.selectFile({
    filters: [
      { name: '图片/视频', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm'] }
    ]
  })
  if (files && files.length > 0) {
    form.inputPath = files[0]
    if (!form.outputPath) {
      const ext = form.format === 'png' ? 'png' : form.format
      form.outputPath = files[0].replace(/\.[^.]+$/, `_${form.scale}x.${ext}`)
    }
  }
}

async function selectOutput() {
  const path = await window.electronAPI.app.showSaveDialog({
    filters: [
      { name: '视频文件', extensions: ['mp4', 'mkv', 'avi'] },
      { name: '图片文件', extensions: ['png', 'jpg', 'webp'] }
    ]
  })
  if (path) form.outputPath = path
}

async function startProcess() {
  processing.value = true
  progress.value = 0
  progressStage.value = '准备中...'
  progressStatus.value = ''

  const result = await window.electronAPI.superResolution.process({
    inputPath: form.inputPath,
    outputPath: form.outputPath,
    scale: form.scale,
    model: form.model,
    denoise: form.denoise,
    format: form.format,
    codec: form.codec,
    interpolation: form.interpolation
  })

  processing.value = false
  if (result.success) {
    progressStatus.value = 'success'
    ElMessage.success('处理完成！')
  } else {
    progressStatus.value = 'exception'
    ElMessage.error(result.error || '处理失败')
  }
}

function cancelProcess() {
  window.electronAPI.superResolution.cancel()
  processing.value = false
  progressStage.value = '已取消'
}

function openUrl(url: string) {
  window.electronAPI.app.openExternal(url)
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

.action-bar {
  margin-top: 24px;
  text-align: center;
}

.help-list {
  padding-left: 20px;
  li {
    margin-bottom: 8px;
    line-height: 1.6;
  }
}
</style>
