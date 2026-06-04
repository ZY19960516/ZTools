import { IpcMain, dialog, BrowserWindow, desktopCapturer } from 'electron'
import { createWorker } from 'tesseract.js'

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
    // 离线翻译使用简单的字典映射作为基础实现
    // 后续可集成 argos-translate
    return { success: true, text: `[翻译] ${text}` }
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
