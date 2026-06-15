import { IpcMain, BrowserWindow } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { getBinPath } from './bin-path'
import { join, parse } from 'path'

let currentProcess: ChildProcess | null = null

export interface SeparateOptions {
  outputInstrumental: boolean  // 伴奏（去人声）
  outputVocal: boolean         // 人声
  format: 'mp3' | 'wav'        // 输出格式
}

export function registerAudioSeparationHandlers(ipcMain: IpcMain) {
  ipcMain.handle('audio:separate', async (event, filePath: string, options: SeparateOptions) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    const ffmpegPath = getBinPath('ffmpeg')
    const parsed = parse(filePath)
    const outputs: string[] = []

    try {
      // 先取总时长用于进度
      const duration = await getDuration(ffmpegPath, filePath)

      if (options.outputInstrumental) {
        const out = join(parsed.dir, `${parsed.name}_伴奏.${options.format}`)
        // 左右声道相减，消除居中人声
        await runFfmpeg(ffmpegPath, [
          '-i', filePath,
          '-af', 'pan=stereo|c0=c0-c1|c1=c1-c0',
          '-y', out
        ], duration, sender, '生成伴奏')
        outputs.push(out)
      }

      if (options.outputVocal) {
        const out = join(parsed.dir, `${parsed.name}_人声.${options.format}`)
        // 提取中置成分（左右相加，保留居中人声）
        await runFfmpeg(ffmpegPath, [
          '-i', filePath,
          '-af', 'pan=mono|c0=0.5*c0+0.5*c1',
          '-y', out
        ], duration, sender, '提取人声')
        outputs.push(out)
      }

      sender.webContents.send('audio:progress', 100, '完成')
      return { success: true, outputs }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.on('audio:cancel', () => {
    if (currentProcess) {
      currentProcess.kill('SIGTERM')
      currentProcess = null
    }
  })
}

function getDuration(ffmpegPath: string, filePath: string): Promise<number> {
  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath, ['-i', filePath])
    let stderr = ''
    proc.stderr.on('data', d => { stderr += d.toString() })
    proc.on('close', () => {
      const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/)
      if (m) resolve(+m[1] * 3600 + +m[2] * 60 + +m[3])
      else resolve(0)
    })
    proc.on('error', () => resolve(0))
  })
}

function runFfmpeg(
  cmd: string,
  args: string[],
  duration: number,
  sender: BrowserWindow,
  stage: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args)
    currentProcess = proc
    proc.stderr.on('data', (data) => {
      const text = data.toString()
      const m = text.match(/time=(\d+):(\d+):(\d+\.\d+)/)
      if (m && duration > 0) {
        const cur = +m[1] * 3600 + +m[2] * 60 + +m[3]
        const progress = Math.min(99, Math.round((cur / duration) * 100))
        sender.webContents.send('audio:progress', progress, stage)
      }
    })
    proc.on('close', (code) => {
      currentProcess = null
      code === 0 ? resolve() : reject(new Error(`ffmpeg 退出码: ${code}`))
    })
    proc.on('error', (err) => {
      currentProcess = null
      reject(err)
    })
  })
}
