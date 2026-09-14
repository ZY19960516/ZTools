import { IpcMain, BrowserWindow } from 'electron'
import { join, parse } from 'path'

export interface CompressOptions {
  quality: number        // 1-100
  format?: string        // jpeg, png, webp, 保持原格式
  outputDir?: string     // 输出目录，默认原目录
  suffix?: string        // 输出文件名后缀，默认 _compressed
  stripExif?: boolean    // 是否移除 EXIF
}

export function registerImageCompressHandlers(ipcMain: IpcMain) {
  ipcMain.handle('ic:compress', async (event, files: string[], options: CompressOptions) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    // 动态导入 sharp：放在 try 内，加载失败时返回明确错误而不是让整个调用 reject（否则前端会一直转圈）
    let sharp: any
    try {
      sharp = require('sharp')
    } catch (error: any) {
      return {
        success: false,
        error: `图片处理组件（sharp）加载失败：${error.message}。请重新安装或重新打包应用。`
      }
    }

    const results: Array<{
      input: string
      output: string
      inputSize: number
      outputSize: number
      success: boolean
      error?: string
    }> = []

    for (let i = 0; i < files.length; i++) {
      sender.webContents.send('ic:progress', i + 1, files.length)
      const file = files[i]

      try {
        const { statSync } = require('fs')
        const inputStat = statSync(file)
        const parsed = parse(file)
        const outputExt = options.format || parsed.ext.replace('.', '')
        const outputDir = options.outputDir || parsed.dir
        const suffix = options.suffix || '_compressed'
        const outputPath = join(outputDir, `${parsed.name}${suffix}.${outputExt}`)

        let pipeline = sharp(file)

        if (options.stripExif) {
          pipeline = pipeline.rotate() // 先应用 EXIF 旋转再去掉 metadata
        }

        switch (outputExt.toLowerCase()) {
          case 'jpeg':
          case 'jpg':
            pipeline = pipeline.jpeg({ quality: options.quality, mozjpeg: true })
            break
          case 'png':
            pipeline = pipeline.png({ quality: options.quality, compressionLevel: Math.floor((100 - options.quality) / 10) })
            break
          case 'webp':
            pipeline = pipeline.webp({ quality: options.quality })
            break
          default:
            pipeline = pipeline.jpeg({ quality: options.quality })
        }

        await pipeline.toFile(outputPath)
        const outputStat = statSync(outputPath)

        results.push({
          input: file,
          output: outputPath,
          inputSize: inputStat.size,
          outputSize: outputStat.size,
          success: true
        })
      } catch (error: any) {
        results.push({
          input: file,
          output: '',
          inputSize: 0,
          outputSize: 0,
          success: false,
          error: error.message
        })
      }
    }

    return { success: true, results }
  })
}
