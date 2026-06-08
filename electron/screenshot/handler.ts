import { IpcMain, dialog, BrowserWindow, desktopCapturer } from 'electron'
import { createWorker } from 'tesseract.js'

function isChinese(text: string): boolean {
  const chineseChars = text.match(/[一-鿿]/g)
  return (chineseChars?.length || 0) > text.length * 0.3
}

export function registerScreenshotHandlers(ipcMain: IpcMain) {
  ipcMain.handle('screenshot:capture', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 }
    })
    if (sources.length > 0) {
      return sources[0].thumbnail.toDataURL()
    }
    return null
  })

  ipcMain.handle('screenshot:ocr', async (_event, imageData: string) => {
    try {
      const base64 = imageData.replace(/^data:image\/\w+;base64,/, '')
      const buffer = Buffer.from(base64, 'base64')
      const worker = await createWorker('chi_sim+eng')
      const { data: { text } } = await worker.recognize(buffer)
      await worker.terminate()
      return { success: true, text }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('screenshot:translate', async (_event, text: string, from: string, to: string) => {
    // 使用简单的本地翻译方案：调用系统内置的翻译能力
    // 由于完全离线翻译需要大模型（~500MB+），这里提供一个轻量级方案：
    // 通过 Electron net 模块调用免费翻译接口作为过渡
    try {
      const { net } = require('electron')
      const sourceLang = from === 'auto' ? (isChinese(text) ? 'zh' : 'en') : from
      const targetLang = to

      // 使用 Google Translate 免费接口（无需 API Key）
      const encodedText = encodeURIComponent(text)
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodedText}`

      return new Promise((resolve) => {
        const request = net.request({
          method: 'GET',
          url,
          useSessionCookies: false
        })
        request.setHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36')
        let responseData = ''

        request.on('response', (response) => {
          response.on('data', (chunk: Buffer) => {
            responseData += chunk.toString()
          })
          response.on('end', () => {
            try {
              const result = JSON.parse(responseData)
              const translated = result[0].map((item: any) => item[0]).join('')
              resolve({ success: true, text: translated })
            } catch {
              resolve({ success: false, error: '翻译结果解析失败' })
            }
          })
        })

        request.on('error', (error: Error) => {
          resolve({ success: false, error: `翻译请求失败: ${error.message}` })
        })

        request.end()
      })
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('app:select-file', async (_event, options: any) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', ...(options?.multiple ? ['multiSelections' as const] : [])],
      filters: options?.filters || []
    })
    return result.canceled ? null : result.filePaths
  })

  ipcMain.handle('app:select-directory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('app:show-save-dialog', async (_event, options: any) => {
    const result = await dialog.showSaveDialog({
      filters: options?.filters || [],
      defaultPath: options?.defaultPath
    })
    return result.canceled ? null : result.filePath
  })
}
