import { IpcMain } from 'electron'
import { writeFileSync, readFileSync, statSync } from 'fs'

export function registerAppCommonHandlers(ipcMain: IpcMain) {
  // 获取文件大小（字节）。通过“选择文件”添加时拿不到 File 对象，只能靠主进程 stat
  ipcMain.handle('app:get-file-size', (_event, filePath: string) => {
    try {
      return statSync(filePath).size
    } catch {
      return 0
    }
  })

  // 将 dataURL（如 data:image/png;base64,xxx）写入指定文件
  ipcMain.handle('app:save-dataurl', (_event, dataUrl: string, filePath: string) => {
    try {
      const base64 = dataUrl.replace(/^data:[^;]+;base64,/, '')
      writeFileSync(filePath, Buffer.from(base64, 'base64'))
      return { success: true, filePath }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  // 将本地图片读为 dataURL（二维码中心 Logo 用）
  ipcMain.handle('app:read-image-dataurl', (_event, filePath: string) => {
    try {
      const ext = filePath.split('.').pop()?.toLowerCase() || 'png'
      const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`
      const buf = readFileSync(filePath)
      return { success: true, dataUrl: `data:${mime};base64,${buf.toString('base64')}` }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
}
