<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>人声分离</h2>
    </div>
    <div class="page-content">
      <el-alert
        type="info"
        :closable="false"
        title="这是 karaoke 式中置声道消除，效果取决于源文件混音方式。对单声道或已混音的文件可能无效，并非 AI 级分离。"
        style="margin-bottom: 20px"
      />
      <el-card>
        <template #header>分离设置</template>
        <el-form label-width="120px">
          <el-form-item label="源文件">
            <el-button @click="selectFile">选择文件</el-button>
            <el-text v-if="filePath" style="margin-left: 12px">{{ fileName }}</el-text>
          </el-form-item>
          <el-form-item label="输出内容">
            <el-checkbox v-model="outputInstrumental">伴奏（去人声）</el-checkbox>
            <el-checkbox v-model="outputVocal">人声</el-checkbox>
          </el-form-item>
          <el-form-item label="输出格式">
            <el-radio-group v-model="format">
              <el-radio-button value="mp3">MP3</el-radio-button>
              <el-radio-button value="wav">WAV</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </el-form>
      </el-card>

      <div class="action-bar">
        <el-button
          type="primary"
          size="large"
          :loading="processing"
          :disabled="!filePath || (!outputInstrumental && !outputVocal)"
          @click="start"
        >开始分离</el-button>
        <el-button v-if="processing" size="large" @click="cancel">取消</el-button>
      </div>

      <el-card v-if="processing || done" style="margin-top: 20px">
        <el-progress :percentage="progress" />
        <el-text style="margin-top: 8px; display: block">{{ stage }}</el-text>
        <div v-if="done && outputs.length" style="margin-top: 12px">
          <p v-for="o in outputs" :key="o" class="output-path">{{ o }}</p>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const filePath = ref('')
const outputInstrumental = ref(true)
const outputVocal = ref(false)
const format = ref<'mp3' | 'wav'>('mp3')
const processing = ref(false)
const done = ref(false)
const progress = ref(0)
const stage = ref('')
const outputs = ref<string[]>([])

const fileName = computed(() => filePath.value.split(/[/\\]/).pop() || '')

window.electronAPI.audioSeparation.onProgress((p, s) => {
  progress.value = p
  stage.value = s
})

async function selectFile() {
  const paths = await window.electronAPI.app.selectFile({
    filters: [{ name: '音频/视频', extensions: ['mp3', 'wav', 'm4a', 'flac', 'mp4', 'mkv', 'avi', 'mov'] }]
  })
  if (paths && paths[0]) {
    filePath.value = paths[0]
    done.value = false
  }
}

async function start() {
  processing.value = true
  done.value = false
  progress.value = 0
  outputs.value = []
  const result = await window.electronAPI.audioSeparation.separate(filePath.value, {
    outputInstrumental: outputInstrumental.value,
    outputVocal: outputVocal.value,
    format: format.value
  })
  processing.value = false
  if (result.success) {
    outputs.value = result.outputs || []
    done.value = true
    ElMessage.success('分离完成')
  } else {
    ElMessage.error(result.error || '分离失败')
  }
}

function cancel() {
  window.electronAPI.audioSeparation.cancel()
  processing.value = false
  ElMessage.info('已取消')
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
.action-bar { margin-top: 24px; text-align: center; }
.output-path { font-size: 13px; color: #67c23a; word-break: break-all; }
</style>
