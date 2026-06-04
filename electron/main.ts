import { app, BrowserWindow, globalShortcut, ipcMain, screen, shell } from 'electron'
import { join } from 'path'
import { registerScreenshotHandlers } from './screenshot/handler'
import { registerSuperResolutionHandlers } from './services/super-resolution'
import { registerVideoDownloadHandlers } from './services/video-download'
import { registerImageCompressHandlers } from './services/image-compress'
import { registerWatermarkHandlers } from './services/watermark-remove'
import { getBinPath } from './services/bin-path'

let mainWindow: BrowserWindow | null = null
let screenshotWindow: BrowserWindow | null = null

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Media Toolbox',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function createScreenshotWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  screenshotWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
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
    screenshotWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/screenshot-overlay`)
  } else {
    screenshotWindow.loadFile(join(__dirname, '../dist/index.html'), { hash: 'screenshot-overlay' })
  }

  screenshotWindow.on('closed', () => {
    screenshotWindow = null
  })
}

function registerGlobalShortcuts() {
  globalShortcut.register('Ctrl+Shift+A', () => {
    if (!screenshotWindow) {
      createScreenshotWindow()
    }
  })
}

app.whenReady().then(() => {
  createMainWindow()
  registerGlobalShortcuts()
  registerScreenshotHandlers(ipcMain)
  registerSuperResolutionHandlers(ipcMain)
  registerVideoDownloadHandlers(ipcMain)
  registerImageCompressHandlers(ipcMain)
  registerWatermarkHandlers(ipcMain)

  ipcMain.on('screenshot:close', () => {
    if (screenshotWindow) {
      screenshotWindow.close()
      screenshotWindow = null
    }
  })

  ipcMain.on('screenshot:pin', (_event, imageData: string) => {
    const pinWindow = new BrowserWindow({
      width: 400,
      height: 300,
      alwaysOnTop: true,
      frame: false,
      transparent: true,
      resizable: true,
      webPreferences: {
        preload: join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    if (process.env.VITE_DEV_SERVER_URL) {
      pinWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/screenshot-pin`)
    } else {
      pinWindow.loadFile(join(__dirname, '../dist/index.html'), { hash: 'screenshot-pin' })
    }

    pinWindow.webContents.on('did-finish-load', () => {
      pinWindow.webContents.send('pin:set-image', imageData)
    })
  })

  ipcMain.handle('app:get-bin-path', (_event, name: string) => {
    return getBinPath(name)
  })

  ipcMain.handle('app:open-external', (_event, url: string) => {
    return shell.openExternal(url)
  })
})

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createMainWindow()
  }
})
