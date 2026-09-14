import { describe, it, expect } from 'vitest'
import {
  getType,
  buildTree,
  flattenTree,
  setCollapsedAll,
  searchTree,
  expandAncestors,
  locateError,
  type TreeNode
} from './json-tree'

describe('getType', () => {
  it('区分 null / array / object / 原始类型', () => {
    expect(getType(null)).toBe('null')
    expect(getType([1, 2])).toBe('array')
    expect(getType({ a: 1 })).toBe('object')
    expect(getType('s')).toBe('string')
    expect(getType(1)).toBe('number')
    expect(getType(true)).toBe('boolean')
  })
})

describe('buildTree', () => {
  it('对象的键名带引号', () => {
    const t = buildTree({ name: 'x' }, null, 0, true)
    expect(t.type).toBe('object')
    expect(t.children![0].key).toBe('"name"')
    expect(t.children![0].display).toBe('"x"')
  })

  it('数组元素 key 为 null，并标记最后一项', () => {
    const t = buildTree([1, 2], null, 0, true)
    expect(t.type).toBe('array')
    expect(t.children![0].key).toBeNull()
    expect(t.children![0].isLast).toBe(false)
    expect(t.children![1].isLast).toBe(true)
  })

  it('数字/布尔/null 的显示文本正确', () => {
    expect(buildTree(42, null, 0, true).display).toBe('42')
    expect(buildTree(true, null, 0, true).display).toBe('true')
    expect(buildTree(null, null, 0, true).display).toBe('null')
  })
})

describe('flattenTree', () => {
  it('root 为 null 返回空数组', () => {
    expect(flattenTree(null)).toEqual([])
  })

  it('展开时对象产生 open + 子行 + close', () => {
    const t = buildTree({ a: 1 }, null, 0, true)
    const rows = flattenTree(t)
    expect(rows.map((r) => r.kind)).toEqual(['open', 'leaf', 'close'])
    expect(rows[1].keyStr).toBe('"a"')
    expect(rows[1].valueStr).toBe('1')
  })

  it('折叠时只有一行 open，携带子项数量', () => {
    const t = buildTree({ a: 1, b: 2 }, null, 0, true)
    t.collapsed = true
    const rows = flattenTree(t)
    expect(rows).toHaveLength(1)
    expect(rows[0].kind).toBe('open')
    expect(rows[0].collapsed).toBe(true)
    expect(rows[0].count).toBe(2)
  })

  it('空对象/数组渲染为单行且不可折叠', () => {
    const rows = flattenTree(buildTree({}, null, 0, true))
    expect(rows).toHaveLength(1)
    expect(rows[0].collapsible).toBe(false)
    expect(rows[0].count).toBe(0)
  })

  it('非最后一项的行需要逗号', () => {
    const t = buildTree({ a: 1, b: 2 }, null, 0, true)
    const rows = flattenTree(t)
    const a = rows.find((r) => r.keyStr === '"a"')!
    const b = rows.find((r) => r.keyStr === '"b"')!
    expect(a.comma).toBe(true)
    expect(b.comma).toBe(false)
  })

  it('每行 id 唯一', () => {
    const t = buildTree({ a: [1, 2], b: { c: 3 } }, null, 0, true)
    const rows = flattenTree(t)
    const ids = rows.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('setCollapsedAll', () => {
  it('全部折叠 / 全部展开', () => {
    const t = buildTree({ a: { b: 1 } }, null, 0, true)
    setCollapsedAll(t, true)
    expect(flattenTree(t)).toHaveLength(1) // 根折叠

    setCollapsedAll(t, false)
    expect(flattenTree(t).length).toBeGreaterThan(1)
  })

  it('exceptRoot 保持根展开，只折叠下级', () => {
    const t = buildTree({ a: { b: 1 } }, null, 0, true)
    setCollapsedAll(t, true, true)
    const rows = flattenTree(t)
    // 根展开：open(root) + open(a,折叠) + close(root)
    expect(rows[0].collapsed).toBe(false)
    const aRow = rows.find((r) => r.keyStr === '"a"')!
    expect(aRow.collapsed).toBe(true)
  })
})

describe('searchTree', () => {
  it('root 为 null 或空关键词返回空', () => {
    expect(searchTree(null, 'x')).toEqual([])
    expect(searchTree(buildTree({ a: 1 }, null, 0, true), '')).toEqual([])
  })

  it('匹配键名（不含外层引号）', () => {
    const t = buildTree({ userName: 'bob', age: 3 }, null, 0, true)
    const hits = searchTree(t, 'name')
    expect(hits).toHaveLength(1)
    expect(hits[0].key).toBe('"userName"')
  })

  it('匹配叶子值', () => {
    const t = buildTree({ a: 'hello world', b: 2 }, null, 0, true)
    const hits = searchTree(t, 'world')
    expect(hits).toHaveLength(1)
    expect(hits[0].display).toBe('"hello world"')
  })

  it('大小写不敏感', () => {
    const t = buildTree({ Name: 'Bob' }, null, 0, true)
    expect(searchTree(t, 'bOb')).toHaveLength(1)
  })

  it('命中被折叠节点内部的深层内容', () => {
    const t = buildTree({ outer: { inner: { target: 42 } } }, null, 0, true)
    setCollapsedAll(t, true) // 全部折叠，target 行不会出现在扁平结果里
    const hits = searchTree(t, 'target')
    expect(hits).toHaveLength(1)
    expect(hits[0].key).toBe('"target"')
  })

  it('按文档顺序返回多个命中', () => {
    const t = buildTree({ id1: 1, nested: { id2: 2 }, id3: 3 }, null, 0, true)
    const hits = searchTree(t, 'id')
    expect(hits.map((h) => h.key)).toEqual(['"id1"', '"id2"', '"id3"'])
  })
})

describe('expandAncestors', () => {
  it('展开命中节点的所有折叠祖先，命中行随后可见', () => {
    const t = buildTree({ outer: { inner: { target: 42 } } }, null, 0, true)
    setCollapsedAll(t, true)
    const hit = searchTree(t, 'target')[0]
    const changed = expandAncestors(hit)
    expect(changed).toBe(true)
    const rows = flattenTree(t)
    expect(rows.some((r) => r.keyStr === '"target"')).toBe(true)
  })

  it('祖先已全部展开时返回 false', () => {
    const t = buildTree({ a: { b: 1 } }, null, 0, true)
    const hit = searchTree(t, 'b')[0]
    expect(expandAncestors(hit)).toBe(false)
  })
})

describe('locateError', () => {
  it('从 position 计算行列号', () => {
    const text = '{\n  "a": 1\n  "b": 2\n}'
    const pos = text.indexOf('"b"')
    const info = locateError(`Unexpected string in JSON at position ${pos}`, text)
    expect(info.title).toContain('第 3 行')
  })

  it('无 position 时给出通用标题', () => {
    const info = locateError('Unexpected end of JSON input', 'xxx')
    expect(info.title).toBe('解析失败')
  })
})

describe('性能：超大 JSON 建树与扁平化', () => {
  it('1 万个元素的数组可在合理时间内建树+扁平', () => {
    const big = Array.from({ length: 10000 }, (_, i) => ({ id: i, name: 'item' + i }))
    const start = Date.now()
    const t = buildTree(big, null, 0, true)
    const rows = flattenTree(t)
    const elapsed = Date.now() - start
    // 1 万对象数组：open + 每项(open+2 leaf+close) + close
    expect(rows.length).toBeGreaterThan(40000)
    expect(elapsed).toBeLessThan(2000)
  })

  it('折叠根后可视行数骤降为 1（虚拟滚动的前提）', () => {
    const big = Array.from({ length: 10000 }, (_, i) => i)
    const t = buildTree(big, null, 0, true) as TreeNode
    t.collapsed = true
    expect(flattenTree(t)).toHaveLength(1)
  })
})
