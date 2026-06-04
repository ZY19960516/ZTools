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
        // 从视频中提取指定帧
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

      // 使用 sharp 进行 inpaint（基于区域填充）
      const image = sharp(imageBuffer)
      const metadata = await image.metadata()

      // 创建遮罩：水印区域为白色，其他为黑色
      const maskBuffer = await createMask(metadata.width!, metadata.height!, regions)

      // 对水印区域进行模糊填充（简化的 inpaint）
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

  // 简化 inpaint：对水印区域进行高斯模糊+周边像素采样填充
  // 1. 获取原图
  let result = sharp(imageBuffer)

  // 2. 对每个区域，用周边像素的模糊值填充
  const composites = []
  for (const region of regions) {
    // 扩展采样区域
    const expandedX = Math.max(0, region.x - 10)
    const expandedY = Math.max(0, region.y - 10)
    const expandedW = Math.min(width - expandedX, region.width + 20)
    const expandedH = Math.min(height - expandedY, region.height + 20)

    // 提取扩展区域并模糊
    const blurredRegion = await sharp(imageBuffer)
      .extract({ left: expandedX, top: expandedY, width: expandedW, height: expandedH })
      .blur(10)
      .toBuffer()

    // 裁剪到精确水印区域
    const offsetX = region.x - expandedX
    const offsetY = region.y - expandedY
    const patchBuffer = await sharp(blurredRegion)
      .extract({ left: offsetX, top: offsetY, width: region.width, height: region.height })
      .toBuffer()

    composites.push({
      input: patchBuffer,
      top: region.y,
      left: region.x
    })
  }

  const output = await sharp(imageBuffer)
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
