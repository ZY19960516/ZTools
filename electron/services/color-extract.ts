import { IpcMain } from 'electron'
import { readFileSync } from 'fs'

export function registerColorExtractHandlers(ipcMain: IpcMain) {
  ipcMain.handle('color:extract-from-image', async (_event, filePath: string, count: number = 6) => {
    try {
      const sharp = require('sharp')
      // 缩到小尺寸加速采样
      const { data, info } = await sharp(readFileSync(filePath))
        .resize(64, 64, { fit: 'inside' })
        .raw()
        .toBuffer({ resolveWithObject: true })

      const channels = info.channels
      const buckets = new Map<string, { r: number; g: number; b: number; count: number }>()

      for (let i = 0; i < data.length; i += channels) {
        const r = data[i], g = data[i + 1], b = data[i + 2]
        // 量化到 32 一档，减少桶数
        const key = `${r >> 5}-${g >> 5}-${b >> 5}`
        const bucket = buckets.get(key)
        if (bucket) {
          bucket.r += r; bucket.g += g; bucket.b += b; bucket.count++
        } else {
          buckets.set(key, { r, g, b, count: 1 })
        }
      }

      const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count).slice(0, count)
      const colors = sorted.map(bk => {
        const r = Math.round(bk.r / bk.count)
        const g = Math.round(bk.g / bk.count)
        const b = Math.round(bk.b / bk.count)
        const to2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
        return `#${to2(r)}${to2(g)}${to2(b)}`
      })

      return { success: true, colors }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
}
