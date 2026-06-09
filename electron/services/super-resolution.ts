import { IpcMain, BrowserWindow } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { getBinPath, getModelPath } from './bin-path'
import { existsSync } from 'fs'
import { join } from 'path'

function getExistingBinPath(names: string[]): string {
  const paths = names.map(name => getBinPath(name))
  return paths.find(path => existsSync(path)) || paths[0]
}

let currentProcess: ChildProcess | null = null

export interface SuperResolutionOptions {
  inputPath: string
  outputPath: string
  scale: number          // 2, 3, 4
  model: string          // realesrgan-x4plus, realesrgan-x4plus-anime, realesr-animevideov3
  denoise: number        // 0-3
  format: string         // mp4, mkv, avi, gif, png
  codec: string          // libx264, libx265, libsvtav1
  interpolation?: {
    enabled: boolean
    multiplier: number   // 2, 4
  }
}

export function registerSuperResolutionHandlers(ipcMain: IpcMain) {
  ipcMain.handle('sr:check-dependencies', async () => {
    const ffmpegPath = getBinPath('ffmpeg')
    const realesrganPath = getBinPath('realesrgan-ncnn-vulkan')
    const rifePath = getExistingBinPath(['rife-ncnn-vulkan', 'rife-ncnn-vulkan-v4.6'])

    return {
      ffmpeg: existsSync(ffmpegPath),
      ffmpegPath,
      realesrgan: existsSync(realesrganPath),
      realesrganPath,
      rife: existsSync(rifePath),
      rifePath
    }
  })

  ipcMain.handle('sr:get-models', async () => {
    return [
      { id: 'realesrgan-x4plus', name: '通用超分模型', description: '适合真实照片、风景、人像等' },
      { id: 'realesrgan-x4plus-anime', name: '动漫超分模型', description: '针对动漫/二次元优化，边缘更锐利' },
      { id: 'realesr-animevideov3', name: '动漫视频模型', description: '针对动漫视频优化，速度更快' }
    ]
  })

  ipcMain.handle('sr:process', async (event, options: SuperResolutionOptions) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    try {
      const realesrganPath = getBinPath('realesrgan-ncnn-vulkan')
      const ffmpegPath = getBinPath('ffmpeg')
      // 模型文件和 exe 在同一目录
      const binDir = require('path').dirname(realesrganPath)

      // 判断输入是图片还是视频
      const isVideo = /\.(mp4|mkv|avi|mov|wmv|flv|webm)$/i.test(options.inputPath)

      if (!isVideo) {
        return await processImage(sender, realesrganPath, binDir, options)
      } else {
        return await processVideo(sender, realesrganPath, ffmpegPath, binDir, options)
      }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.on('sr:cancel', () => {
    if (currentProcess) {
      currentProcess.kill('SIGTERM')
      currentProcess = null
    }
  })
}

async function processImage(
  window: BrowserWindow,
  realesrganPath: string,
  binDir: string,
  options: SuperResolutionOptions
): Promise<{ success: boolean; error?: string; outputPath?: string }> {
  return new Promise((resolve) => {
    const args = [
      '-i', options.inputPath,
      '-o', options.outputPath,
      '-s', options.scale.toString(),
      '-n', options.model
    ]

    currentProcess = spawn(realesrganPath, args, { cwd: binDir })

    let stderr = ''
    currentProcess.stderr?.on('data', (data) => {
      stderr += data.toString()
      const match = data.toString().match(/(\d+\.\d+)%/)
      if (match) {
        const progress = parseFloat(match[1])
        window.webContents.send('sr:progress', progress, '超分辨率处理中')
      }
    })

    currentProcess.on('close', (code) => {
      currentProcess = null
      if (code === 0) {
        resolve({ success: true, outputPath: options.outputPath })
      } else {
        resolve({ success: false, error: stderr || `进程退出码: ${code}` })
      }
    })

    currentProcess.on('error', (error) => {
      currentProcess = null
      resolve({ success: false, error: error.message })
    })
  })
}

async function processVideo(
  window: BrowserWindow,
  realesrganPath: string,
  ffmpegPath: string,
  binDir: string,
  options: SuperResolutionOptions
): Promise<{ success: boolean; error?: string; outputPath?: string }> {
  const { tmpdir } = await import('os')
  const { mkdtempSync, readdirSync, rmSync } = await import('fs')
  const tempDir = mkdtempSync(join(tmpdir(), 'media-toolbox-sr-'))
  const framesDir = join(tempDir, 'frames')
  const outFramesDir = join(tempDir, 'out_frames')
  const { mkdirSync } = await import('fs')
  mkdirSync(framesDir)
  mkdirSync(outFramesDir)

  try {
    // 步骤1: 用 ffmpeg 拆帧
    window.webContents.send('sr:progress', 0, '提取视频帧...')
    await runCommand(ffmpegPath, [
      '-i', options.inputPath,
      '-qscale:v', '1',
      '-qmin', '1',
      '-qmax', '1',
      '-vsync', '0',
      join(framesDir, 'frame_%08d.png')
    ])

    // 步骤2: realesrgan 批量处理帧
    window.webContents.send('sr:progress', 20, '超分辨率处理中...')

    // 统计总帧数用于计算进度
    const totalFrames = readdirSync(framesDir).filter(f => f.endsWith('.png')).length
    let processedFrames = 0

    await new Promise<void>((resolve, reject) => {
      const args = [
        '-i', framesDir,
        '-o', outFramesDir,
        '-s', options.scale.toString(),
        '-n', options.model,
        '-f', 'png'
      ]

      currentProcess = spawn(realesrganPath, args, { cwd: binDir })

      let lastOutput = ''
      currentProcess.stdout?.on('data', (data) => {
        lastOutput += data.toString()
      })

      currentProcess.stderr?.on('data', (data) => {
        const str = data.toString()
        // realesrgan 目录模式下每帧完成会输出文件名或 100%
        // 统计 100.00% 出现次数来确定已完成帧数
        const completes = str.split('100.00%').length - 1
        if (completes > 0) {
          processedFrames += completes
        }
        // 基于已完成帧数计算整体进度（20%-80%区间）
        if (totalFrames > 0) {
          const progress = 20 + (processedFrames / totalFrames) * 60
          window.webContents.send('sr:progress', Math.min(progress, 80), `超分辨率处理中 (${processedFrames}/${totalFrames})`)
        }
      })

      currentProcess.on('close', (code) => {
        currentProcess = null
        code === 0 ? resolve() : reject(new Error(`realesrgan 退出码: ${code}`))
      })

      currentProcess.on('error', reject)
    })

    // 步骤3: 补帧（如果启用）
    if (options.interpolation?.enabled) {
      window.webContents.send('sr:progress', 80, '补帧处理中...')
      const rifePath = getBinPath('rife-ncnn-vulkan')

      if (!existsSync(rifePath)) {
        // rife 不可用时跳过补帧，直接用超分后的帧合成
        window.webContents.send('sr:progress', 85, '补帧引擎不可用，跳过补帧...')
      } else {
        const interpDir = join(tempDir, 'interp_frames')
        mkdirSync(interpDir)

        // rife-ncnn-vulkan 参数：-m 指定模型目录，-n 不是倍率而是模型名
        // 补帧倍率通过重复调用实现，或用 -x 参数（部分版本支持）
        await new Promise<void>((resolve, reject) => {
          const args = [
            '-i', outFramesDir,
            '-o', interpDir,
            '-m', join(binDir, 'rife-v4.6')  // 模型目录
          ]

          const proc = spawn(rifePath, args, { cwd: binDir })
          proc.on('close', (code) => {
            if (code === 0) resolve()
            else {
              // 补帧失败不中断整个流程
              console.error(`补帧失败，退出码: ${code}，将使用原帧合成`)
              resolve()
            }
          })
          proc.on('error', () => resolve()) // 失败也不中断
        })

        // 如果补帧目录有输出文件就用它
        const interpFiles = readdirSync(interpDir).filter(f => f.endsWith('.png'))
        if (interpFiles.length > 0) {
          // 替换源帧目录为补帧输出
          const sourceFramesDir = interpDir
          window.webContents.send('sr:progress', 90, '合成视频...')
          const codecArgs = getCodecArgs(options.codec)
          await runCommand(ffmpegPath, [
            '-framerate', String(30 * (options.interpolation.multiplier || 2)),
            '-i', join(sourceFramesDir, '%08d.png'),
            '-i', options.inputPath,
            '-map', '0:v',
            '-map', '1:a?',
            ...codecArgs,
            '-pix_fmt', 'yuv420p',
            '-y', options.outputPath
          ])
          window.webContents.send('sr:progress', 100, '完成')
          return { success: true, outputPath: options.outputPath }
        }
      }
    }

    // 步骤4: 用 ffmpeg 合成视频（无补帧或补帧失败时）
    window.webContents.send('sr:progress', 90, '合成视频...')
    const codecArgs = getCodecArgs(options.codec)
    await runCommand(ffmpegPath, [
      '-framerate', '30',
      '-i', join(outFramesDir, 'frame_%08d.png'),
      '-i', options.inputPath,
      '-map', '0:v',
      '-map', '1:a?',
      ...codecArgs,
      '-pix_fmt', 'yuv420p',
      '-y', options.outputPath
    ])

    window.webContents.send('sr:progress', 100, '完成')
    return { success: true, outputPath: options.outputPath }
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}

function getCodecArgs(codec: string): string[] {
  switch (codec) {
    case 'libx265': return ['-c:v', 'libx265', '-crf', '23']
    case 'libsvtav1': return ['-c:v', 'libsvtav1', '-crf', '30']
    default: return ['-c:v', 'libx264', '-crf', '20', '-preset', 'slow']
  }
}

function runCommand(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args)
    proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`命令退出码: ${code}`)))
    proc.on('error', reject)
  })
}
