<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>股票自选</h2>
    </div>
    <div class="page-content">
      <el-card>
        <template #header>
          <div class="card-header-flex">
            <span>自选股 ({{ watchlist.length }})</span>
            <el-space>
              <el-input
                v-model="newCode"
                placeholder="输入股票代码，如 600519"
                style="width: 200px"
                @keyup.enter="addStock"
              />
              <el-button type="primary" @click="addStock">添加</el-button>
              <el-button @click="openFloat">
                <el-icon><Monitor /></el-icon> 桌面悬浮窗
              </el-button>
            </el-space>
          </div>
        </template>

        <el-table :data="quotes" v-loading="loading" empty-text="还没有自选股，在上方输入代码添加">
          <el-table-column label="代码" prop="code" width="100" />
          <el-table-column label="名称" prop="name" min-width="120" />
          <el-table-column label="现价" width="100">
            <template #default="{ row }">
              <span :class="changeClass(row.changePercent)">{{ row.price.toFixed(2) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="涨跌额" width="100">
            <template #default="{ row }">
              <span :class="changeClass(row.changePercent)">{{ fmtSigned(row.changeAmount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="涨跌幅" width="100">
            <template #default="{ row }">
              <span :class="changeClass(row.changePercent)">{{ fmtSigned(row.changePercent) }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80">
            <template #default="{ row }">
              <el-button text type="danger" size="small" @click="removeStock(row.code)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="refresh-bar">
          <el-text type="info" size="small">每 10 秒自动刷新 · 数据来源：东方财富</el-text>
          <el-button text size="small" @click="refresh">立即刷新</el-button>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

// 把 reactive 数组转为纯数组，避免 Proxy 无法被 IPC 结构化克隆
function plain(arr: string[]): string[] {
  return arr.map(String)
}

const router = useRouter()
const watchlist = ref<string[]>([])
const quotes = ref<Array<{ code: string; name: string; price: number; changePercent: number; changeAmount: number }>>([])
const newCode = ref('')
const loading = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

function changeClass(percent: number) {
  if (percent > 0) return 'up'
  if (percent < 0) return 'down'
  return 'flat'
}

function fmtSigned(n: number) {
  return n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2)
}

async function refresh() {
  if (watchlist.value.length === 0) {
    quotes.value = []
    return
  }
  loading.value = true
  try {
    const result = await window.electronAPI.stock.quote(plain(watchlist.value))
    if (result.success && result.quotes) {
      // 按自选顺序排列
      quotes.value = watchlist.value
        .map(code => result.quotes!.find(q => q.code === code))
        .filter(Boolean) as typeof quotes.value
    }
  } finally {
    loading.value = false
  }
}

async function addStock() {
  const code = newCode.value.trim().replace(/^(sh|sz)/i, '')
  if (!/^\d{6}$/.test(code)) {
    ElMessage.warning('请输入 6 位股票代码')
    return
  }
  if (watchlist.value.includes(code)) {
    ElMessage.info('已在自选股中')
    return
  }
  watchlist.value.push(code)
  newCode.value = ''
  await window.electronAPI.stock.saveWatchlist(plain(watchlist.value))
  await refresh()
}

async function removeStock(code: string) {
  watchlist.value = watchlist.value.filter(c => c !== code)
  await window.electronAPI.stock.saveWatchlist(plain(watchlist.value))
  await refresh()
}

async function openFloat() {
  await window.electronAPI.stock.openFloat()
}

onMounted(async () => {
  const result = await window.electronAPI.stock.getWatchlist()
  watchlist.value = result.codes || []
  await refresh()
  timer = setInterval(refresh, 10000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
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
  .page-content { flex: 1; padding: 24px; overflow-y: auto; }
}
.card-header-flex {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.up { color: #f56c6c; font-weight: 600; }
.down { color: #67c23a; font-weight: 600; }
.flat { color: #909399; }
.refresh-bar {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
