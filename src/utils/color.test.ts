import { describe, it, expect } from 'vitest'
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, parseColor, harmonies } from './color'

describe('hexToRgb', () => {
  it('解析 6 位 HEX', () => {
    expect(hexToRgb('#ff0000')).toEqual({ r: 255, g: 0, b: 0 })
  })
  it('解析无 # 前缀', () => {
    expect(hexToRgb('00ff00')).toEqual({ r: 0, g: 255, b: 0 })
  })
  it('解析 3 位简写', () => {
    expect(hexToRgb('#0f0')).toEqual({ r: 0, g: 255, b: 0 })
  })
})

describe('rgbToHex', () => {
  it('转为 6 位 HEX 大写', () => {
    expect(rgbToHex({ r: 255, g: 0, b: 0 })).toBe('#FF0000')
  })
})

describe('rgbToHsl / hslToRgb 往返', () => {
  it('红色往返', () => {
    const hsl = rgbToHsl({ r: 255, g: 0, b: 0 })
    expect(hsl.h).toBe(0)
    expect(hsl.s).toBe(100)
    expect(hsl.l).toBe(50)
    const rgb = hslToRgb(hsl)
    expect(rgb).toEqual({ r: 255, g: 0, b: 0 })
  })
  it('灰色 h=0 s=0', () => {
    const hsl = rgbToHsl({ r: 128, g: 128, b: 128 })
    expect(hsl.s).toBe(0)
  })
})

describe('parseColor', () => {
  it('识别 HEX', () => {
    expect(parseColor('#ff0000')).toEqual({ r: 255, g: 0, b: 0 })
  })
  it('识别 rgb()', () => {
    expect(parseColor('rgb(0, 255, 0)')).toEqual({ r: 0, g: 255, b: 0 })
  })
  it('识别 hsl()', () => {
    expect(parseColor('hsl(240, 100%, 50%)')).toEqual({ r: 0, g: 0, b: 255 })
  })
  it('非法输入返回 null', () => {
    expect(parseColor('不是颜色')).toBeNull()
  })
})

describe('harmonies', () => {
  it('返回互补/类似/三角/单色四组', () => {
    const result = harmonies({ r: 255, g: 0, b: 0 })
    expect(result.complementary.length).toBe(1)
    expect(result.analogous.length).toBe(2)
    expect(result.triadic.length).toBe(2)
    expect(result.monochromatic.length).toBeGreaterThanOrEqual(3)
  })
  it('红色互补色为青色（h=180）', () => {
    const result = harmonies({ r: 255, g: 0, b: 0 })
    const hsl = result.complementary[0]
    expect(hsl.h).toBe(180)
  })
})
