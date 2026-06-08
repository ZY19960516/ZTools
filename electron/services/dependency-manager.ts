import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, createWriteStream, unlinkSync } from 'fs'
import { spawn } from 'child_process'
import { get } from 'https'
import { get as httpGet } from 'http'
import { getBinPath, getModelPath } from './bin-path'

export interface DownloadProgress {
  name: string
  progress: number
  stage: string
  total: number
  current: number
}

interface DependencyInfo {
  name: string
  label: string
  url: string
  filename: string
  extractTo?: string
  isArchive?: boolean
}

const DEPENDENCIES: DependencyInfo[] = [
  {
    name: 'ffmpeg',
    label: '视频处理器',
    url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip',
    filename: 'ffmpeg.zip',
    isArchive: true,
    extractTo: ''
  },
  {
    name: 'pdftoppm',
    label: 'PDF 转换引擎',
    url: 'https://github.com/oschwartz10612/poppler-windows/releases/download/v24.08.0-0/Release-24.08.0-0.zip',
    filename: 'poppler.zip',
    isArchive: true,
    extractTo: ''
  },
  {
    name: 'yt-dlp',
    label: '视频下载引擎',
    url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
    filename: 'yt-dlp.exe',
    isArchive: false
  },
  {
    name: 'realesrgan-ncnn-vulkan',
    label: '超分辨率引擎',
    url: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-windows.zip',
    filename: 'realesrgan.zip',
    isArchive: true,
    extractTo: ''
  },
  {
    name: 'rife-ncnn-vulkan',
    label: '补帧引擎',
    url: 'https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-windows.zip',
    filename: 'rife.zip',
    isArchive: true,
    extractTo: ''
  }
]

function getBinDir(): string {
  const isDev = !app.isPackaged
  const binDir = isDev
    ? join(app.getAppPath(), 'resources', 'bin')
    : join(process.resourcesPath, 'bin')
  if (!existsSync(binDir)) {
    mkdirSync(binDir, { recursive: true })
  }
  return binDir
}

function getModelsDir(): string {
  const isDev = !app.isPackaged
  const dir = isDev
    ? join(app.getAppPath(), 'resources', 'models')
    : join(process.resourcesPath, 'models')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function checkMissingDependencies(): DependencyInfo[] {
  const missing: DependencyInfo[] = []
  for (const dep of DEPENDENCIES) {
    const binPath = getBinPath(dep.name)
    if (!existsSync(binPath)) {
      missing.push(dep)
    }
  }
  return missing
}

export function registerDependencyHandlers(ipcMain: Electron.IpcMain) {
  ipcMain.handle('deps:check', async () => {
    const missing = checkMissingDependencies()
    return {
      allReady: missing.length === 0,
      missing: missing.map(d => ({ name: d.name, label: d.label })),
      installed: DEPENDENCIES.filter(d => existsSync(getBinPath(d.name))).map(d => ({ name: d.name, label: d.label }))
    }
  })

  ipcMain.handle('deps:download-all', async (event) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    const missing = checkMissingDependencies()
    if (missing.length === 0) {
      return { success: true, message: '所有依赖已就绪' }
    }

    const binDir = getBinDir()
    const totalDeps = missing.length
    let completedDeps = 0

    for (const dep of missing) {
      try {
        sender.webContents.send('deps:progress', {
          name: dep.name,
          label: dep.label,
          progress: 0,
          stage: '正在下载...',
          total: totalDeps,
          current: completedDeps + 1
        })

        const downloadPath = join(binDir, dep.filename)

        // 下载文件
        await downloadFile(dep.url, downloadPath, (progress) => {
          sender.webContents.send('deps:progress', {
            name: dep.name,
            label: dep.label,
            progress,
            stage: '正在下载...',
            total: totalDeps,
            current: completedDeps + 1
          })
        })

        // 解压（如果是压缩包）
        if (dep.isArchive) {
          sender.webContents.send('deps:progress', {
            name: dep.name,
            label: dep.label,
            progress: 100,
            stage: '正在解压...',
            total: totalDeps,
            current: completedDeps + 1
          })

          await extractZip(downloadPath, binDir)
          unlinkSync(downloadPath)
        }

        completedDeps++
      } catch (error: any) {
        return { success: false, error: `下载 ${dep.label} 失败: ${error.message}` }
      }
    }

    return { success: true, message: '所有依赖下载完成' }
  })

  ipcMain.handle('deps:download-single', async (event, name: string) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    const dep = DEPENDENCIES.find(d => d.name === name)
    if (!dep) return { success: false, error: `未知依赖: ${name}` }

    const binDir = getBinDir()
    const downloadPath = join(binDir, dep.filename)

    try {
      await downloadFile(dep.url, downloadPath, (progress) => {
        sender.webContents.send('deps:progress', {
          name: dep.name,
          label: dep.label,
          progress,
          stage: '正在下载...',
          total: 1,
          current: 1
        })
      })

      if (dep.isArchive) {
        sender.webContents.send('deps:progress', {
          name: dep.name,
          label: dep.label,
          progress: 100,
          stage: '正在解压...',
          total: 1,
          current: 1
        })
        await extractZip(downloadPath, binDir)
        unlinkSync(downloadPath)
      }

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
}

function downloadFile(url: string, dest: string, onProgress: (progress: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const doRequest = (targetUrl: string, redirectCount: number) => {
      if (redirectCount > 10) {
        reject(new Error('重定向次数过多'))
        return
      }

      const requester = targetUrl.startsWith('https') ? get : httpGet
      const req = requester(targetUrl, (response) => {
        // 处理重定向
        if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          doRequest(response.headers.location, redirectCount + 1)
          return
        }

        if (response.statusCode !== 200) {
          reject(new Error(`下载失败，状态码: ${response.statusCode}`))
          return
        }

        const totalBytes = parseInt(response.headers['content-length'] || '0', 10)
        let downloadedBytes = 0

        const file = createWriteStream(dest)
        response.pipe(file)

        response.on('data', (chunk: Buffer) => {
          downloadedBytes += chunk.length
          if (totalBytes > 0) {
            onProgress(Math.round((downloadedBytes / totalBytes) * 100))
          }
        })

        file.on('finish', () => {
          file.close()
          resolve()
        })

        file.on('error', (err) => {
          unlinkSync(dest)
          reject(err)
        })
      })

      req.on('error', (err) => {
        reject(err)
      })

      req.setTimeout(30000, () => {
        req.destroy()
        reject(new Error('下载超时'))
      })
    }

    doRequest(url, 0)
  })
}

function extractZip(zipPath: string, destDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // 使用 PowerShell 解压
    const ps = spawn('powershell', [
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`
    ])

    let stderr = ''
    ps.stderr.on('data', (data) => { stderr += data.toString() })

    ps.on('close', (code) => {
      if (code === 0) {
        // 解压后把嵌套目录中的 exe 文件移动到 binDir 根目录
        flattenExtractedFiles(destDir)
        resolve()
      } else {
        reject(new Error(`解压失败: ${stderr}`))
      }
    })

    ps.on('error', reject)
  })
}

function flattenExtractedFiles(binDir: string) {
  const { readdirSync, statSync, renameSync } = require('fs')

  function findExecutables(dir: string): string[] {
    const results: string[] = []
    try {
      const entries = readdirSync(dir)
      for (const entry of entries) {
        const fullPath = join(dir, entry)
        const stat = statSync(fullPath)
        if (stat.isDirectory()) {
          results.push(...findExecutables(fullPath))
        } else if (entry.endsWith('.exe') || entry.endsWith('.dll') || entry.endsWith('.param') || entry.endsWith('.bin') || entry.endsWith('.traineddata')) {
          results.push(fullPath)
        }
      }
    } catch {}
    return results
  }

  const files = findExecutables(binDir)
  for (const file of files) {
    const filename = file.split(/[/\\]/).pop()!
    const destPath = join(binDir, filename)
    if (file !== destPath && !existsSync(destPath)) {
      try {
        renameSync(file, destPath)
      } catch {}
    }
  }
}
