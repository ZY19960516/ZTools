import { IpcMain, BrowserWindow } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { getBinPath } from './bin-path'
import { existsSync } from 'fs'

let currentProcess: ChildProcess | null = null

export interface VideoInfo {
  title: string
  duration: number
  thumbnail: string
  formats: Array<{
    formatId: string
    ext: string
    resolution: string
    filesize: number | null
    vcodec: string
    acodec: string
    note: string
  }>
}

function getYtDlpCommonArgs(): string[] {
  return [
    '--user-agent',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    '--add-header',
    'Referer:https://www.bilibili.com/',
    '--add-header',
    'Origin:https://www.bilibili.com'
  ]
}

export function registerVideoDownloadHandlers(ipcMain: IpcMain) {
  ipcMain.handle('vd:get-info', async (_event, url: string) => {
    const ytdlpPath = getBinPath('yt-dlp')
    if (!existsSync(ytdlpPath)) {
      return { success: false, error: 'yt-dlp 未找到，请确认已放置到 resources/bin 目录' }
    }

    return new Promise((resolve) => {
      const proc = spawn(ytdlpPath, ['--dump-json', '--no-playlist', ...getYtDlpCommonArgs(), url])
      let stdout = ''
      let stderr = ''

      proc.stdout.on('data', (data) => { stdout += data.toString() })
      proc.stderr.on('data', (data) => { stderr += data.toString() })

      proc.on('close', (code) => {
        if (code === 0 && stdout) {
          try {
            const info = JSON.parse(stdout)
            const videoInfo: VideoInfo = {
              title: info.title || '未知标题',
              duration: info.duration || 0,
              thumbnail: info.thumbnail || '',
              formats: (info.formats || [])
                .filter((f: any) => f.vcodec !== 'none')
                .map((f: any) => ({
                  formatId: f.format_id,
                  ext: f.ext,
                  resolution: f.resolution || `${f.width || '?'}x${f.height || '?'}`,
                  filesize: f.filesize || f.filesize_approx || null,
                  vcodec: f.vcodec || '未知',
                  acodec: f.acodec || 'none',
                  note: f.format_note || ''
                }))
            }
            resolve({ success: true, info: videoInfo })
          } catch (e: any) {
            resolve({ success: false, error: `解析失败: ${e.message}` })
          }
        } else {
          resolve({ success: false, error: stderr || `yt-dlp 退出码: ${code}` })
        }
      })

      proc.on('error', (error) => {
        resolve({ success: false, error: error.message })
      })
    })
  })

  ipcMain.handle('vd:download', async (event, url: string, options: {
    formatId?: string
    outputDir: string
    filename?: string
  }) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    const ytdlpPath = getBinPath('yt-dlp')
    const ffmpegPath = getBinPath('ffmpeg')

    return new Promise((resolve) => {
      const args = [
        ...getYtDlpCommonArgs(),
        url,
        '-o', `${options.outputDir}/${options.filename || '%(title)s.%(ext)s'}`,
        '--newline'
      ]

      if (options.formatId) {
        args.push('-f', `${options.formatId}+bestaudio/best`)
      } else {
        args.push('-f', 'bestvideo+bestaudio/best')
      }

      if (existsSync(ffmpegPath)) {
        args.push('--ffmpeg-location', ffmpegPath)
      }

      currentProcess = spawn(ytdlpPath, args)

      currentProcess.stdout?.on('data', (data) => {
        const line = data.toString()
        const progressMatch = line.match(/(\d+\.?\d*)%/)
        const speedMatch = line.match(/at\s+(.+?)(?:\s|$)/)
        if (progressMatch) {
          const progress = parseFloat(progressMatch[1])
          const speed = speedMatch ? speedMatch[1] : ''
          sender.webContents.send('vd:progress', progress, speed)
        }
      })

      let stderr = ''
      currentProcess.stderr?.on('data', (data) => { stderr += data.toString() })

      currentProcess.on('close', (code) => {
        currentProcess = null
        if (code === 0) {
          resolve({ success: true })
        } else {
          resolve({ success: false, error: stderr || `下载失败，退出码: ${code}` })
        }
      })

      currentProcess.on('error', (error) => {
        currentProcess = null
        resolve({ success: false, error: error.message })
      })
    })
  })

  ipcMain.on('vd:cancel', () => {
    if (currentProcess) {
      currentProcess.kill('SIGTERM')
      currentProcess = null
    }
  })
}
