<template>
  <div class="float-window">
    <div class="float-header">
      <span class="title">自选股</span>
      <div class="header-btns">
        <span class="btn" @click="refresh" title="刷新">⟳</span>
        <span class="btn close" @click="close" title="关闭">×</span>
      </div>
    </div>
    <div class="stock-list">
      <div v-if="quotes.length === 0" class="empty">暂无自选股</div>
      <div v-for="q in quotes" :key="q.code" class="stock-row">
        <div class="stock-name">
          <div class="name">{{ q.name }}</div>
          <div class="code">{{ q.code }}</div>
        </div>
        <div class="stock-data" :class="changeClass(q.changePercent)">
          <div class="price">{{ q.price.toFixed(2) }}</div>
          <div class="percent">{{ fmtSigned(q.changePercent) }}%</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const watchlist = ref<string[]>([])
const quotes = ref<Array<{ code: string; name: string; price: number; changePercent: number; changeAmount: number }>>([])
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
  const result = await window.electronAPI.stock.quote(watchlist.value.map(String))
  if (result.success && result.quotes) {
    quotes.value = watchlist.value
      .map(code => result.quotes!.find(q => q.code === code))
      .filter(Boolean) as typeof quotes.value
  }
}

function close() {
  window.electronAPI.stock.closeFloat()
}

onMounted(async () => {
  const result = await window.electronAPI.stock.getWatchlist()
  watchlist.value = result.codes || []
  await refresh()
  timer = setInterval(refresh, 10000)
  // 主窗口改自选股时同步刷新
  window.electronAPI.stock.onWatchlistChanged(async (codes) => {
    watchlist.value = codes || []
    await refresh()
  })
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped lang="scss">
.float-window {
  width: 100vw;
  height: 100vh;
  background: rgba(30, 30, 36, 0.92);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #e8e8e8;
  font-size: 12px;
}
.float-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  background: rgba(0, 0, 0, 0.25);
  cursor: move;
  -webkit-app-region: drag;
  .title { font-weight: 600; font-size: 12px; }
  .header-btns { -webkit-app-region: no-drag; }
  .btn {
    display: inline-block;
    width: 18px;
    text-align: center;
    cursor: pointer;
    color: #aaa;
    &:hover { color: #fff; }
    &.close:hover { color: #f56c6c; }
  }
}
.stock-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;
  .empty {
    text-align: center;
    color: #888;
    padding: 20px 0;
  }
}
.stock-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  &:hover { background: rgba(255, 255, 255, 0.05); }
  .stock-name {
    .name { font-size: 12px; }
    .code { font-size: 10px; color: #888; }
  }
  .stock-data {
    text-align: right;
    .price { font-size: 13px; font-weight: 600; }
    .percent { font-size: 11px; }
    &.up { color: #ff6b6b; }
    &.down { color: #51cf66; }
    &.flat { color: #aaa; }
  }
}
</style>
