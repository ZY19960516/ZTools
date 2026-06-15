export interface RGB { r: number; g: number; b: number }
export interface HSL { h: number; s: number; l: number }

export function hexToRgb(hex: string): RGB {
  let h = hex.replace(/^#/, '')
  if (h.length === 3) {
    h = h.split('').map(c => c + c).join('')
  }
  const num = parseInt(h, 16)
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
  return `#${to2(r)}${to2(g)}${to2(b)}`
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255, gn = g / 255, bn = b / 255
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h = Math.round(h * 60)
    if (h < 0) h += 360
  }
  const l = (max + min) / 2
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  return { h, s: Math.round(s * 100), l: Math.round(l * 100) }
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const sn = s / 100, ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = ln - c / 2
  let rp = 0, gp = 0, bp = 0
  if (h < 60) { rp = c; gp = x }
  else if (h < 120) { rp = x; gp = c }
  else if (h < 180) { gp = c; bp = x }
  else if (h < 240) { gp = x; bp = c }
  else if (h < 300) { rp = x; bp = c }
  else { rp = c; bp = x }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255)
  }
}

export function parseColor(input: string): RGB | null {
  const s = input.trim()
  if (/^#?[0-9a-fA-F]{3}$|^#?[0-9a-fA-F]{6}$/.test(s)) {
    return hexToRgb(s)
  }
  const rgbMatch = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (rgbMatch) {
    return { r: +rgbMatch[1], g: +rgbMatch[2], b: +rgbMatch[3] }
  }
  const hslMatch = s.match(/^hsla?\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%/i)
  if (hslMatch) {
    return hslToRgb({ h: +hslMatch[1], s: +hslMatch[2], l: +hslMatch[3] })
  }
  return null
}

export interface Harmonies {
  complementary: HSL[]
  analogous: HSL[]
  triadic: HSL[]
  monochromatic: HSL[]
}

function rotateHue(hsl: HSL, deg: number): HSL {
  return { h: (hsl.h + deg + 360) % 360, s: hsl.s, l: hsl.l }
}

export function harmonies(rgb: RGB): Harmonies {
  const base = rgbToHsl(rgb)
  return {
    complementary: [rotateHue(base, 180)],
    analogous: [rotateHue(base, -30), rotateHue(base, 30)],
    triadic: [rotateHue(base, 120), rotateHue(base, 240)],
    monochromatic: [
      { h: base.h, s: base.s, l: Math.max(0, base.l - 30) },
      { h: base.h, s: base.s, l: Math.min(100, base.l - 15) },
      { h: base.h, s: base.s, l: Math.min(100, base.l + 15) },
      { h: base.h, s: base.s, l: Math.min(100, base.l + 30) }
    ]
  }
}
