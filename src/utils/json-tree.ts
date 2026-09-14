// JSON 树构建与扁平化：JSON 工具的性能核心。
// 树节点是普通对象，不进入 Vue 响应式；渲染时只把当前折叠状态下的
// 可视行拍平成数组，配合虚拟滚动只渲染视口内的几十行 DOM，
// 从而避免超大 JSON 一次性生成海量 DOM 节点导致浏览器卡死。

export type JsonType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'

export interface TreeNode {
  key: string | null // 已带引号的键名，如 "name"；数组元素为 null
  type: JsonType
  depth: number
  isLast: boolean
  collapsed: boolean
  children?: TreeNode[]
  display?: string // 叶子节点的显示文本
  parent?: TreeNode | null // 父节点，用于命中搜索时向上展开祖先
}

export interface Row {
  id: number
  depth: number
  kind: 'open' | 'leaf' | 'close'
  keyStr: string | null
  type?: JsonType
  bracket?: string
  closeBracket?: string
  valueStr?: string
  comma: boolean
  collapsible?: boolean
  collapsed?: boolean
  count: number
  node?: TreeNode
}

export function getType(v: unknown): JsonType {
  if (v === null) return 'null'
  if (Array.isArray(v)) return 'array'
  const t = typeof v
  if (t === 'object') return 'object'
  return t as JsonType
}

export function buildTree(
  value: unknown,
  key: string | null,
  depth: number,
  isLast: boolean,
  parent: TreeNode | null = null
): TreeNode {
  const type = getType(value)
  const node: TreeNode = { key, type, depth, isLast, collapsed: false, parent }
  if (type === 'object') {
    const keys = Object.keys(value as Record<string, unknown>)
    node.children = keys.map((k, i) =>
      buildTree(
        (value as Record<string, unknown>)[k],
        JSON.stringify(k),
        depth + 1,
        i === keys.length - 1,
        node
      )
    )
  } else if (type === 'array') {
    const arr = value as unknown[]
    node.children = arr.map((v, i) => buildTree(v, null, depth + 1, i === arr.length - 1, node))
  } else if (type === 'string') {
    node.display = JSON.stringify(value)
  } else {
    node.display = String(value)
  }
  return node
}

// 根据当前折叠状态把树拍平成可视行数组
export function flattenTree(root: TreeNode | null): Row[] {
  if (!root) return []
  const rows: Row[] = []
  let id = 0
  const walk = (node: TreeNode) => {
    if (node.type === 'object' || node.type === 'array') {
      const open = node.type === 'object' ? '{' : '['
      const close = node.type === 'object' ? '}' : ']'
      const childCount = node.children ? node.children.length : 0
      if (childCount === 0) {
        // 空对象/数组：单行 {} 或 []
        rows.push({
          id: id++, depth: node.depth, kind: 'open', keyStr: node.key,
          type: node.type, bracket: open, closeBracket: close,
          collapsible: false, collapsed: true, count: 0, comma: !node.isLast, node
        })
      } else if (node.collapsed) {
        rows.push({
          id: id++, depth: node.depth, kind: 'open', keyStr: node.key,
          type: node.type, bracket: open, closeBracket: close,
          collapsible: true, collapsed: true, count: childCount, comma: !node.isLast, node
        })
      } else {
        rows.push({
          id: id++, depth: node.depth, kind: 'open', keyStr: node.key,
          type: node.type, bracket: open, collapsible: true, collapsed: false,
          comma: false, count: childCount, node
        })
        for (const c of node.children!) walk(c)
        rows.push({
          id: id++, depth: node.depth, kind: 'close', keyStr: null,
          bracket: close, comma: !node.isLast, count: 0
        })
      }
    } else {
      rows.push({
        id: id++, depth: node.depth, kind: 'leaf', keyStr: node.key,
        type: node.type, valueStr: node.display, comma: !node.isLast, count: 0, node
      })
    }
  }
  walk(root)
  return rows
}

// 批量设置折叠状态。exceptRoot=true 时保持根节点展开（用于「折叠一级」）
export function setCollapsedAll(root: TreeNode | null, collapsed: boolean, exceptRoot = false): void {
  const walk = (node: TreeNode, isRoot: boolean) => {
    if (node.children && node.children.length) {
      node.collapsed = exceptRoot && isRoot ? false : collapsed
      node.children.forEach((c) => walk(c, false))
    }
  }
  if (root) walk(root, true)
}

// 搜索整棵树（含被折叠/未渲染的节点），返回按文档顺序命中的节点列表。
// 键名（去掉外层引号）与叶子值文本都参与匹配，大小写不敏感。
export function searchTree(root: TreeNode | null, keyword: string): TreeNode[] {
  const hits: TreeNode[] = []
  if (!root || !keyword) return hits
  const kw = keyword.toLowerCase()
  const walk = (node: TreeNode) => {
    // 键名匹配（node.key 形如 "name"，去掉外层引号再比）
    const keyText = node.key ? node.key.slice(1, -1) : ''
    let matched = keyText.toLowerCase().includes(kw)
    // 叶子值匹配
    if (!matched && node.display != null) {
      matched = node.display.toLowerCase().includes(kw)
    }
    if (matched) hits.push(node)
    if (node.children) node.children.forEach(walk)
  }
  walk(root)
  return hits
}

// 展开某节点的所有祖先，使其在扁平化后可见。返回是否有折叠状态被改动。
export function expandAncestors(node: TreeNode): boolean {
  let changed = false
  let p = node.parent
  while (p) {
    if (p.collapsed) { p.collapsed = false; changed = true }
    p = p.parent
  }
  return changed
}

// 从 JSON.parse 抛出的错误中定位行列号
export function locateError(message: string, text: string): { title: string; desc: string } {
  const m = message.match(/position (\d+)/i)
  if (m) {
    const pos = Number(m[1])
    let line = 1
    let col = 1
    for (let i = 0; i < pos && i < text.length; i++) {
      if (text[i] === '\n') { line++; col = 1 } else { col++ }
    }
    return { title: `解析失败：第 ${line} 行，第 ${col} 列`, desc: message }
  }
  return { title: '解析失败', desc: message }
}
