import { IpcMain, BrowserWindow } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { getBinPath } from './bin-path'
import { join } from 'path'
import { mkdtempSync, mkdirSync, rmSync, readdirSync, readFileSync } from 'fs'
import { tmpdir } from 'os'

let currentProcess: ChildProcess | null = null

export interface WatermarkRegion {
  x: number
  y: number
  width: number
  height: number
}

export function registerWatermarkHandlers(ipcMain: IpcMain) {
  ipcMain.handle('wm:preview', async (_event, filePath: string, regions: WatermarkRegion[], frame?: number) => {
    try {
      const sharp = require('sharp')
      const isVideo = /\.(mp4|mkv|avi|mov|wmv|flv|webm)$/i.test(filePath)

      let imageBuffer: Buffer

      if (isVideo) {
        const ffmpegPath = getBinPath('ffmpeg')
        const tempFile = join(tmpdir(), `preview_${Date.now()}.png`)
        const seekTime = frame ? (frame / 30).toFixed(2) : '0'

        await runCommand(ffmpegPath, [
          '-ss', seekTime,
          '-i', filePath,
          '-vframes', '1',
          '-y', tempFile
        ])
        imageBuffer = readFileSync(tempFile)
        rmSync(tempFile, { force: true })
      } else {
        imageBuffer = readFileSync(filePath)
      }

      // 如果没有区域，直接返回原图预览
      if (!regions || regions.length === 0) {
        const base64 = imageBuffer.toString('base64')
        const ext = isVideo ? 'png' : filePath.split('.').pop()?.toLowerCase() || 'png'
        const mime = ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png'
        return { success: true, imageData: `data:${mime};base64,${base64}` }
      }

      const image = sharp(imageBuffer)
      const metadata = await image.metadata()
      const maskBuffer = await createMask(metadata.width!, metadata.height!, regions)
      const result = await inpaintWithSharp(imageBuffer, maskBuffer, regions, metadata.width!, metadata.height!)

      return { success: true, imageData: `data:image/png;base64,${result.toString('base64')}` }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('wm:process-image', async (_event, filePath: string, regions: WatermarkRegion[]) => {
    try {
      const sharp = require('sharp')
      const imageBuffer = readFileSync(filePath)
      const metadata = await sharp(imageBuffer).metadata()
      const maskBuffer = await createMask(metadata.width!, metadata.height!, regions)
      const result = await inpaintWithSharp(imageBuffer, maskBuffer, regions, metadata.width!, metadata.height!)

      const { parse } = require('path')
      const parsed = parse(filePath)
      const outputPath = join(parsed.dir, `${parsed.name}_no_watermark${parsed.ext}`)
      await sharp(result).toFile(outputPath)

      return { success: true, outputPath }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('wm:process-video', async (event, filePath: string, regions: WatermarkRegion[], options: {
    outputPath?: string
  }) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    const sharp = require('sharp')
    const ffmpegPath = getBinPath('ffmpeg')
    const tempDir = mkdtempSync(join(tmpdir(), 'media-toolbox-wm-'))
    const framesDir = join(tempDir, 'frames')
    const outFramesDir = join(tempDir, 'out_frames')
    mkdirSync(framesDir)
    mkdirSync(outFramesDir)

    try {
      // 拆帧
      sender.webContents.send('wm:progress', 0, '提取视频帧...')
      await runCommand(ffmpegPath, [
        '-i', filePath,
        '-qscale:v', '1', '-qmin', '1', '-qmax', '1', '-vsync', '0',
        join(framesDir, 'frame_%08d.png')
      ])

      // 逐帧处理
      const frames = readdirSync(framesDir).filter(f => f.endsWith('.png')).sort()
      const totalFrames = frames.length

      for (let i = 0; i < totalFrames; i++) {
        const framePath = join(framesDir, frames[i])
        const imageBuffer = readFileSync(framePath)
        const metadata = await sharp(imageBuffer).metadata()
        const maskBuffer = await createMask(metadata.width!, metadata.height!, regions)
        const result = await inpaintWithSharp(imageBuffer, maskBuffer, regions, metadata.width!, metadata.height!)
        await sharp(result).toFile(join(outFramesDir, frames[i]))

        const progress = Math.round(((i + 1) / totalFrames) * 80) + 10
        sender.webContents.send('wm:progress', progress, `处理帧 ${i + 1}/${totalFrames}`)
      }

      // 合成视频
      sender.webContents.send('wm:progress', 90, '合成视频...')
      const { parse: parsePath } = require('path')
      const parsed = parsePath(filePath)
      const outputPath = options?.outputPath || join(parsed.dir, `${parsed.name}_no_watermark${parsed.ext}`)

      await runCommand(ffmpegPath, [
        '-framerate', '30',
        '-i', join(outFramesDir, 'frame_%08d.png'),
        '-i', filePath,
        '-map', '0:v', '-map', '1:a?',
        '-c:v', 'libx264', '-crf', '18', '-preset', 'slow',
        '-pix_fmt', 'yuv420p',
        '-y', outputPath
      ])

      sender.webContents.send('wm:progress', 100, '完成')
      return { success: true, outputPath }
    } catch (error: any) {
      return { success: false, error: error.message }
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  ipcMain.on('wm:cancel', () => {
    if (currentProcess) {
      currentProcess.kill('SIGTERM')
      currentProcess = null
    }
  })
}

async function createMask(width: number, height: number, regions: WatermarkRegion[]): Promise<Buffer> {
  const sharp = require('sharp')
  // 创建黑色底图
  let mask = sharp({
    create: { width, height, channels: 1, background: { r: 0 } }
  }).png()

  // 在水印区域画白色矩形
  const overlays = regions.map(r => ({
    input: Buffer.from(
      `<svg width="${width}" height="${height}">
        <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="white"/>
      </svg>`
    ),
    top: 0,
    left: 0
  }))

  const result = await sharp({
    create: { width, height, channels: 1, background: { r: 0 } }
  })
    .composite(overlays.map(o => ({ ...o, blend: 'over' as const })))
    .png()
    .toBuffer()

  return result
}

async function inpaintWithSharp(
  imageBuffer: Buffer,
  maskBuffer: Buffer,
  regions: WatermarkRegion[],
  width: number,
  height: number
): Promise<Buffer> {
  const sharp = require('sharp')

  // 改进的 inpaint 算法：多层模糊 + 边缘羽化
  // 对每个水印区域：
  // 1. 取更大范围的周边区域
  // 2. 用多次递进模糊生成填充内容
  // 3. 对边缘做渐变混合，避免明显边界
  const composites = []

  for (const region of regions) {
    // 扩展采样范围（水印区域外扩 20%，最少 15px）
    const expand = Math.max(15, Math.round(Math.max(region.width, region.height) * 0.2))
    const expandedX = Math.max(0, region.x - expand)
    const expandedY = Math.max(0, region.y - expand)
    const expandedRight = Math.min(width, region.x + region.width + expand)
    const expandedBottom = Math.min(height, region.y + region.height + expand)
    const expandedW = expandedRight - expandedX
    const expandedH = expandedBottom - expandedY

    // 提取扩展区域
    const expandedRegion = await sharp(imageBuffer)
      .extract({ left: expandedX, top: expandedY, width: expandedW, height: expandedH })
      .toBuffer()

    // 将水印区域在扩展图中的相对坐标算出
    const relX = region.x - expandedX
    const relY = region.y - expandedY

    // 第一层：强模糊（sigma 较大），生成基础填充色调
    const heavyBlur = await sharp(expandedRegion)
      .blur(Math.max(region.width, region.height) * 0.3 + 1)
      .extract({ left: relX, top: relY, width: region.width, height: region.height })
      .toBuffer()

    // 第二层：轻模糊，保留更多纹理
    const lightBlur = await sharp(expandedRegion)
      .blur(Math.min(10, Math.max(region.width, region.height) * 0.1 + 1))
      .extract({ left: relX, top: relY, width: region.width, height: region.height })
      .toBuffer()

    // 混合两层：中心用强模糊，边缘用轻模糊
    // 创建径向渐变遮罩（中心白 = 强模糊，边缘黑 = 轻模糊）
    const cx = Math.round(region.width / 2)
    const cy = Math.round(region.height / 2)
    const rx = Math.round(region.width * 0.4)
    const ry = Math.round(region.height * 0.4)
    const gradientSvg = Buffer.from(
      `<svg width="${region.width}" height="${region.height}">
        <defs>
          <radialGradient id="g" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="white"/>
            <stop offset="100%" stop-color="black"/>
          </radialGradient>
        </defs>
        <rect width="${region.width}" height="${region.height}" fill="url(#g)"/>
      </svg>`
    )

    // 用轻模糊作为基础（效果更自然），覆盖到原图
    const patchBuffer = lightBlur

    // 创建边缘羽化遮罩：让填充区域边缘与原图平滑过渡
    const feather = Math.min(8, Math.round(Math.min(region.width, region.height) * 0.15))
    const featherSvg = Buffer.from(
      `<svg width="${region.width}" height="${region.height}">
        <rect x="${feather}" y="${feather}"
              width="${region.width - feather * 2}" height="${region.height - feather * 2}"
              fill="white" rx="${feather}" ry="${feather}"/>
      </svg>`
    )

    // 将羽化遮罩应用到修复块
    const featheredPatch = await sharp(patchBuffer)
      .ensureAlpha()
      .composite([{
        input: await sharp(featherSvg).resize(region.width, region.height).ensureAlpha().toBuffer(),
        blend: 'dest-in' as const
      }])
      .toBuffer()

    composites.push({
      input: featheredPatch,
      top: region.y,
      left: region.x
    })
  }

  const output = await sharp(imageBuffer)
    .ensureAlpha()
    .composite(composites)
    .png()
    .toBuffer()

  return output
}

function runCommand(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args)
    currentProcess = proc
    proc.on('close', (code) => {
      currentProcess = null
      code === 0 ? resolve() : reject(new Error(`命令退出码: ${code}`))
    })
    proc.on('error', (err) => {
      currentProcess = null
      reject(err)
    })
  })
}
