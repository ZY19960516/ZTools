<template>
  <div class="page-container">
    <div class="page-header">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h2>JSON 工具</h2>
      <span class="header-tip">超大 JSON 虚拟滚动渲染，不卡死</span>
    </div>

    <div class="json-body">
      <!-- 左侧：原始输入 -->
      <div class="pane pane-input">
        <div class="toolbar">
          <el-button type="primary" size="small" @click="format()">格式化</el-button>
          <el-button size="small" @click="minify">压缩</el-button>
          <el-button size="small" @click="escape">转义</el-button>
          <el-button size="small" @click="unescape">去除转义</el-button>
          <el-button size="small" @click="clearAll">清空</el-button>
          <el-button size="small" @click="copyInput">复制</el-button>
          <span class="stat" v-if="rawText">{{ byteLabel }}</span>
        </div>
        <textarea
          ref="inputEl"
          v-model="rawText"
          class="raw-input"
          spellcheck="false"
          placeholder="在此粘贴 JSON，然后点击「格式化」"
          @input="onInput"
        ></textarea>
        <el-alert
          v-if="errorInfo"
          class="err"
          type="error"
          :closable="false"
          show-icon
          :title="errorInfo.title"
          :description="errorInfo.desc"
        />
      </div>

      <!-- 右侧：格式化视图 -->
      <div class="pane pane-view">
        <div class="toolbar view-toolbar">
          <span class="view-title">格式化视图</span>
          <template v-if="flatRows.length">
            <el-button size="small" text @click="expandAll">展开全部</el-button>
            <el-button size="small" text @click="collapseTop">折叠一级</el-button>
            <el-button size="small" text @click="copyPretty">复制结果</el-button>
            <span class="stat">{{ totalLines }} 行</span>
          </template>
        </div>

        <!-- 搜索框：Ctrl+F 呼出，可搜索被折叠/未滚动到的内容 -->
        <div v-if="searchVisible" class="search-bar">
          <el-input
            ref="searchInputEl"
            v-model="searchKeyword"
            size="small"
            placeholder="搜索键名或值"
            clearable
            @input="onSearchInput"
            @keydown.enter.prevent="nextMatch"
            @keydown.esc.prevent="closeSearch"
          >
            <template #suffix>
              <span class="search-count">
                {{ matchNodes.length ? `${currentMatch + 1}/${matchNodes.length}` : '0/0' }}
              </span>
            </template>
          </el-input>
          <el-button size="small" :disabled="!matchNodes.length" @click="prevMatch">▲</el-button>
          <el-button size="small" :disabled="!matchNodes.length" @click="nextMatch">▼</el-button>
          <el-button size="small" text @click="closeSearch">✕</el-button>
        </div>

        <div
          v-if="flatRows.length"
          ref="viewportEl"
          class="tree-viewport"
          @scroll.passive="onScroll"
        >
          <div class="tree-spacer" :style="{ height: totalHeight + 'px' }">
            <div class="tree-rows" :style="{ transform: `translateY(${offsetY}px)` }">
              <div
                v-for="(row, i) in windowRows"
                :key="row.id"
                class="tree-row"
                :class="{ 'row-current': startIndex + i === currentRowIndex }"
                :style="{ height: rowHeight + 'px', lineHeight: rowHeight + 'px' }"
              >
                <span class="ln">{{ startIndex + i + 1 }}</span>
                <span class="content" :style="{ paddingLeft: row.depth * 16 + 8 + 'px' }">
                  <span
                    v-if="row.kind === 'open' && row.collapsible"
                    class="toggle"
                    @click="toggleNode(row.node)"
                  >{{ row.collapsed ? '▶' : '▼' }}</span>
                  <span v-else class="toggle-spacer"></span>

                  <template v-if="row.keyStr">
                    <span class="t-key" v-html="highlight(row.keyStr)"></span><span class="t-punc">: </span>
                  </template>

                  <template v-if="row.kind === 'open'">
                    <span class="t-punc">{{ row.bracket }}</span>
                    <template v-if="row.collapsed">
                      <span
                        v-if="row.count > 0"
                        class="ellipsis"
                        @click="toggleNode(row.node)"
                      >···</span>
                      <span class="t-punc">{{ row.closeBracket }}</span>
                      <span v-if="row.count > 0" class="t-meta">&nbsp;// {{ row.count }} 项</span>
                    </template>
                  </template>

                  <template v-else-if="row.kind === 'leaf'">
                    <span :class="'t-' + row.type" v-html="highlight(row.valueStr)"></span>
                  </template>

                  <template v-else-if="row.kind === 'close'">
                    <span class="t-punc">{{ row.bracket }}</span>
                  </template>

                  <span v-if="row.comma" class="t-punc">,</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="tree-empty">
          <el-icon :size="40"><Document /></el-icon>
          <p>格式化后的 JSON 将显示在这里</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Document } from '@element-plus/icons-vue'
import {
  type TreeNode,
  type Row,
  buildTree,
  flattenTree,
  setCollapsedAll as setCollapsedAllUtil,
  searchTree,
  expandAncestors,
  locateError as locateErrorUtil
} from '@/utils/json-tree'

const router = useRouter()

/* ---------- 状态 ---------- */
const rawText = ref('')
const inputEl = ref<HTMLTextAreaElement | null>(null)
const viewportEl = ref<HTMLElement | null>(null)
const errorInfo = ref<{ title: string; desc: string } | null>(null)

// 非响应式的树根与最近一次解析结果
let treeRoot: TreeNode | null = null
let parsedValue: unknown = undefined

// 扁平行用 shallowRef：整块替换才触发渲染，不做深度追踪
const flatRows = shallowRef<Row[]>([])

/* ---------- 虚拟滚动 ---------- */
const rowHeight = 22
// 缓冲区放大：快速甩动时原生滚动（合成线程）会跑在 Vue 主线程重渲染之前，
// 上下多渲染一批行可覆盖这段追赶间隙，避免出现空白行。
const buffer = 25
const scrollTop = ref(0)
const viewportHeight = ref(600)

const totalHeight = computed(() => flatRows.value.length * rowHeight)
const totalLines = computed(() => flatRows.value.length)
const startIndex = computed(() =>
  Math.max(0, Math.floor(scrollTop.value / rowHeight) - buffer)
)
const visibleCount = computed(() =>
  Math.ceil(viewportHeight.value / rowHeight) + buffer * 2
)
const windowRows = computed(() =>
  flatRows.value.slice(startIndex.value, startIndex.value + visibleCount.value)
)
const offsetY = computed(() => startIndex.value * rowHeight)

let scrollScheduled = false
function onScroll() {
  // 每帧只更新一次，但在 rAF 里读“实时”滚动位置——
  // 这样一次甩动的最终位置总能生效，不会因丢弃末次事件而停在空白处。
  if (scrollScheduled) return
  scrollScheduled = true
  requestAnimationFrame(() => {
    scrollScheduled = false
    if (viewportEl.value) scrollTop.value = viewportEl.value.scrollTop
  })
}

let ro: ResizeObserver | null = null
onMounted(() => {
  if (viewportEl.value) viewportHeight.value = viewportEl.value.clientHeight
  ro = new ResizeObserver(() => {
    if (viewportEl.value) viewportHeight.value = viewportEl.value.clientHeight
  })
  window.addEventListener('keydown', onGlobalKeydown)
})
onBeforeUnmount(() => {
  ro?.disconnect()
  if (autoTimer) clearTimeout(autoTimer)
  window.removeEventListener('keydown', onGlobalKeydown)
})

/* ---------- 解析与建树 ---------- */
// 根据折叠状态把树拍平成可视行数组
function rebuildFlat() {
  flatRows.value = flattenTree(treeRoot)
}

function toggleNode(node?: TreeNode) {
  if (!node) return
  node.collapsed = !node.collapsed
  rebuildFlat()
}

function expandAll() {
  setCollapsedAllUtil(treeRoot, false)
  rebuildFlat()
}
function collapseTop() {
  // 折叠根下的第一级容器，根本身保持展开
  setCollapsedAllUtil(treeRoot, true, true)
  rebuildFlat()
}

/* ---------- 工具栏动作 ---------- */
function resetView() {
  scrollTop.value = 0
  if (viewportEl.value) viewportEl.value.scrollTop = 0
}

// silent=true 时（自动格式化边输入边解析）解析失败不显示错误框，
// 避免 JSON 还没输入完整就闪红报错。
function parseOrError(text: string, silent = false): unknown | typeof PARSE_FAIL {
  try {
    const v = JSON.parse(text)
    errorInfo.value = null
    return v
  } catch (e) {
    if (!silent) errorInfo.value = locateErrorUtil((e as Error).message || String(e), text)
    return PARSE_FAIL
  }
}
const PARSE_FAIL = Symbol('parse-fail')

function format(silent = false) {
  const text = rawText.value.trim()
  if (!text) {
    treeRoot = null
    parsedValue = undefined
    errorInfo.value = null
    rebuildFlat()
    return
  }
  const v = parseOrError(text, silent)
  if (v === PARSE_FAIL) return
  parsedValue = v
  treeRoot = buildTree(v, null, 0, true)
  rebuildFlat()
  resetView()
  // 树已重建，之前的命中节点失效：若搜索框开着则按新树重新搜索
  if (searchVisible.value && searchKeyword.value.trim()) runSearch()
  nextTick(() => {
    if (viewportEl.value) {
      viewportHeight.value = viewportEl.value.clientHeight
      ro?.observe(viewportEl.value) // 视口此时才由 v-if 创建，补上尺寸监听
    }
  })
}

function minify() {
  const v = parseOrError(rawText.value.trim())
  if (v === PARSE_FAIL) return
  rawText.value = JSON.stringify(v)
  ElMessage.success('已压缩为单行')
}

// 转义：把当前文本转成可嵌入字符串的转义形式（不含外层引号）
function escape() {
  if (!rawText.value) return
  rawText.value = JSON.stringify(rawText.value).slice(1, -1)
  ElMessage.success('已转义')
}

// 去除转义：还原被转义的文本
function unescape() {
  const text = rawText.value
  if (!text) return
  // 情况一：整体就是一个带引号的 JSON 字符串
  try {
    const v = JSON.parse(text)
    if (typeof v === 'string') {
      rawText.value = v
      ElMessage.success('已去除转义')
      return
    }
  } catch { /* 继续尝试 */ }
  // 情况二：文本本身包含转义序列（如 \" \n \\），补上外层引号后解析
  try {
    rawText.value = JSON.parse('"' + text.replace(/\\?"/g, '\\"') + '"')
    ElMessage.success('已去除转义')
    return
  } catch { /* 继续兜底 */ }
  // 兜底：手动替换常见转义
  rawText.value = text.replace(/\\(["\\/bfnrt])/g, (_, c) => {
    const map: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }
    return map[c] ?? c
  })
  ElMessage.success('已去除转义')
}

function clearAll() {
  rawText.value = ''
  treeRoot = null
  parsedValue = undefined
  errorInfo.value = null
  rebuildFlat()
  resetView()
  matchNodes.value = []
  currentMatch.value = -1
  currentRowIndex.value = -1
}

// 输入后自动格式化（防抖）。粘贴超大 JSON 时若每次按键都解析会卡，
// 因此停止输入一小段时间后再解析；体积越大延迟越长。
let autoTimer: ReturnType<typeof setTimeout> | null = null
function onInput() {
  if (autoTimer) clearTimeout(autoTimer)
  const len = rawText.value.length
  const delay = len > 500_000 ? 500 : len > 50_000 ? 250 : 120
  autoTimer = setTimeout(() => {
    autoTimer = null
    format(true)
  }, delay)
}

async function copyInput() {
  if (!rawText.value) return
  await navigator.clipboard.writeText(rawText.value)
  ElMessage.success('已复制原文')
}

async function copyPretty() {
  if (parsedValue === undefined) return
  await navigator.clipboard.writeText(JSON.stringify(parsedValue, null, 2))
  ElMessage.success('已复制格式化结果')
}

/* ---------- 搜索 ---------- */
const searchVisible = ref(false)
const searchKeyword = ref('')
const searchInputEl = ref<{ focus: () => void; select?: () => void } | null>(null)
// 命中的树节点（含被折叠/未渲染的），按文档顺序
const matchNodes = shallowRef<TreeNode[]>([])
const currentMatch = ref(-1)
// 当前命中项在扁平行中的下标，用于高亮当前行；-1 表示无
const currentRowIndex = ref(-1)

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    // 只在有格式化结果时接管 Ctrl+F（否则让浏览器/原生默认行为处理）
    if (!flatRows.value.length) return
    e.preventDefault()
    openSearch()
  }
}

function openSearch() {
  searchVisible.value = true
  nextTick(() => {
    searchInputEl.value?.focus()
    searchInputEl.value?.select?.()
    if (searchKeyword.value) runSearch()
  })
}

function closeSearch() {
  searchVisible.value = false
  matchNodes.value = []
  currentMatch.value = -1
  currentRowIndex.value = -1
}

// 输入防抖：大 JSON 上每次按键都全树扫描会卡
let searchTimer: ReturnType<typeof setTimeout> | null = null
function onSearchInput() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(runSearch, 150)
}

function runSearch() {
  const kw = searchKeyword.value.trim()
  if (!kw) {
    matchNodes.value = []
    currentMatch.value = -1
    currentRowIndex.value = -1
    return
  }
  matchNodes.value = searchTree(treeRoot, kw)
  currentMatch.value = matchNodes.value.length ? 0 : -1
  if (currentMatch.value >= 0) jumpToMatch()
  else currentRowIndex.value = -1
}

function nextMatch() {
  if (!matchNodes.value.length) return
  currentMatch.value = (currentMatch.value + 1) % matchNodes.value.length
  jumpToMatch()
}
function prevMatch() {
  if (!matchNodes.value.length) return
  currentMatch.value = (currentMatch.value - 1 + matchNodes.value.length) % matchNodes.value.length
  jumpToMatch()
}

// 展开命中节点的祖先，重建扁平行，滚动到该行并高亮
function jumpToMatch() {
  const node = matchNodes.value[currentMatch.value]
  if (!node) return
  if (expandAncestors(node)) rebuildFlat() // 有折叠祖先被展开才需要重建
  // 命中节点对应的扁平行：叶子行 node 就是自身；容器行的 open 行也带 node
  const idx = flatRows.value.findIndex((r) => r.node === node)
  currentRowIndex.value = idx
  if (idx < 0) return
  // 滚动到视口中间，避免贴边
  nextTick(() => {
    if (!viewportEl.value) return
    const target = idx * rowHeight - viewportHeight.value / 2 + rowHeight / 2
    viewportEl.value.scrollTop = Math.max(0, target)
    scrollTop.value = viewportEl.value.scrollTop
  })
}

// 在文本中把命中的关键词包成高亮标签。输入已是纯文本，需先转义 HTML 再插入。
function highlight(text?: string | null): string {
  const raw = text ?? ''
  const esc = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const kw = searchVisible.value ? searchKeyword.value.trim() : ''
  if (!kw) return esc
  const kwEsc = kw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const pattern = kwEsc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return esc.replace(new RegExp(pattern, 'gi'), (m) => `<mark class="hl">${m}</mark>`)
}

/* ---------- 体积显示 ---------- */
const byteLabel = computed(() => {
  const bytes = new Blob([rawText.value]).size
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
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
    .header-tip {
      margin-left: 16px;
      font-size: 12px;
      color: #909399;
    }
  }
}

.json-body {
  flex: 1;
  display: flex;
  min-height: 0;
  padding: 16px;
  gap: 16px;
}

.pane {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid #f0f0f0;
  flex-wrap: wrap;

  .stat {
    margin-left: auto;
    font-size: 12px;
    color: #909399;
  }
}

.view-toolbar .view-title {
  font-size: 13px;
  color: #606266;
  font-weight: 500;
}

.raw-input {
  flex: 1;
  width: 100%;
  border: none;
  outline: none;
  resize: none;
  padding: 12px 14px;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  background: #fff;
  white-space: pre;
  overflow: auto;
}

.err {
  margin: 0;
  border-radius: 0;
}

/* ---- 搜索栏 ---- */
.search-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;

  .el-input { width: 240px; }

  .search-count {
    font-size: 12px;
    color: #909399;
    white-space: nowrap;
  }
}

/* ---- 树视图 ---- */
.tree-viewport {
  flex: 1;
  overflow: auto;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 13px;
  background: #fff;
}

.tree-spacer {
  position: relative;
  width: 100%;
}

.tree-rows {
  position: absolute;
  top: 0;
  left: 0;
  width: max-content;
  min-width: 100%;
  will-change: transform;
}

.tree-row {
  display: flex;
  white-space: nowrap;

  &:hover { background: #f5f7fa; }

  .ln {
    position: sticky;
    left: 0;
    z-index: 1;
    flex: 0 0 auto;
    width: 56px;
    padding-right: 12px;
    text-align: right;
    color: #c0c4cc;
    background: #fafafa;
    border-right: 1px solid #f0f0f0;
    user-select: none;
  }

  .content {
    flex: 1 0 auto;
    padding-right: 24px;
  }

  .toggle {
    display: inline-block;
    width: 14px;
    margin-left: -14px;
    color: #909399;
    cursor: pointer;
    font-size: 10px;
    user-select: none;
    &:hover { color: #409eff; }
  }
  .toggle-spacer {
    display: inline-block;
    width: 0;
  }

  .ellipsis {
    color: #c0c4cc;
    cursor: pointer;
    padding: 0 4px;
    &:hover { color: #409eff; }
  }
}

/* 语法着色（贴近 json.cn） */
.t-key { color: #a626a4; }
.t-string { color: #50a14f; }
.t-number { color: #4078f2; }
.t-boolean { color: #c18401; }
.t-null { color: #a0a1a7; }
.t-punc { color: #383a42; }
.t-meta { color: #c0c4cc; font-style: italic; }

/* 搜索命中高亮（通过 v-html 注入，需用 :deep 穿透 scoped）*/
:deep(mark.hl) {
  background: #ffe58f;
  color: inherit;
  border-radius: 2px;
  padding: 0 1px;
}

/* 当前命中行 */
.tree-row.row-current {
  background: #fff3cd;
  &:hover { background: #ffeeba; }
}

.tree-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #c0c4cc;
  gap: 12px;
  p { font-size: 13px; }
}
</style>
