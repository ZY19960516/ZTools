import { IpcMain, BrowserWindow, desktopCapturer, screen } from 'electron'
import { join } from 'path'

let pickerWindow: BrowserWindow | null = null
let pendingResolve: ((value: any) => void) | null = null
let capturedImage: string | null = null  // 暂存桌面截图，等渲染进程就绪后主动来取

export function registerColorPickerHandlers(ipcMain: IpcMain) {
  // 打开全屏取色：捕获整个桌面，在覆盖窗中让用户点击取色
  ipcMain.handle('color:open-picker', async () => {
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.focus()
      return { success: false, error: '取色器已打开' }
    }

    const primary = screen.getPrimaryDisplay()
    const { width, height } = primary.size
    const scaleFactor = primary.scaleFactor

    // 按物理分辨率截屏，保证取色准确（高 DPI 屏幕下逻辑尺寸 < 物理像素）
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: Math.round(width * scaleFactor),
        height: Math.round(height * scaleFactor)
      }
    })
    if (sources.length === 0) {
      return { success: false, error: '无法捕获屏幕' }
    }
    capturedImage = sources[0].thumbnail.toDataURL()

    pickerWindow = new BrowserWindow({
      width,
      height,
      x: 0,
      y: 0,
      frame: false,
      fullscreen: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      webPreferences: {
        preload: join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    if (process.env.VITE_DEV_SERVER_URL) {
      pickerWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/color-pick-overlay`)
    } else {
      pickerWindow.loadFile(join(__dirname, '../dist/index.html'), { hash: 'color-pick-overlay' })
    }

    return new Promise((resolve) => {
      pendingResolve = resolve
      pickerWindow!.on('closed', () => {
        pickerWindow = null
        capturedImage = null
        // 窗口被关闭但没有取色结果 → 视为取消
        if (pendingResolve) {
          pendingResolve({ success: false, canceled: true })
          pendingResolve = null
        }
      })
    })
  })

  // 渲染进程就绪后主动拉取桌面截图（避免主进程推送早于监听器注册的竞态）
  ipcMain.handle('color:get-picker-image', () => {
    return capturedImage
  })

  // 覆盖窗回传选中的颜色
  ipcMain.on('color:picker-result', (_event, hex: string) => {
    if (pendingResolve) {
      pendingResolve({ success: true, hex })
      pendingResolve = null
    }
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.close()
      pickerWindow = null
    }
  })

  // 覆盖窗取消（ESC）
  ipcMain.on('color:picker-cancel', () => {
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.close() // 触发 closed → 以取消结果 resolve
    }
  })
}
