import { IpcMain, BrowserWindow } from 'electron'
import { app } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync } from 'fs'

let floatWindow: BrowserWindow | null = null

// 自选股持久化文件
function watchlistPath(): string {
  return join(app.getPath('userData'), 'stock-watchlist.json')
}

// 把用户输入的代码归一化为东方财富 secid：沪市(6开头)=1，深市(0/3开头)=0
function toSecid(raw: string): string | null {
  const code = raw.trim().replace(/^(sh|sz)/i, '')
  if (!/^\d{6}$/.test(code)) return null
  const market = code.startsWith('6') ? '1' : '0'
  return `${market}.${code}`
}

export interface StockQuote {
  code: string
  name: string
  price: number
  changePercent: number
  changeAmount: number
}

async function fetchQuotes(codes: string[]): Promise<StockQuote[]> {
  const secids = codes.map(toSecid).filter(Boolean) as string[]
  if (secids.length === 0) return []

  const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?secids=${secids.join(',')}&fields=f2,f3,f4,f12,f13,f14&fltt=2&invt=2`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://quote.eastmoney.com/' }
  })
  const json: any = await resp.json()
  const diff = json?.data?.diff
  if (!diff) return []

  const list = Array.isArray(diff) ? diff : Object.values(diff)
  return list.map((item: any) => ({
    code: String(item.f12),
    name: String(item.f14),
    price: typeof item.f2 === 'number' ? item.f2 : 0,
    changePercent: typeof item.f3 === 'number' ? item.f3 : 0,
    changeAmount: typeof item.f4 === 'number' ? item.f4 : 0
  }))
}

export function registerStockHandlers(ipcMain: IpcMain) {
  ipcMain.handle('stock:quote', async (_event, codes: string[]) => {
    try {
      const quotes = await fetchQuotes(codes)
      return { success: true, quotes }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('stock:get-watchlist', () => {
    try {
      const p = watchlistPath()
      if (!existsSync(p)) return { success: true, codes: [] }
      const codes = JSON.parse(readFileSync(p, 'utf-8'))
      return { success: true, codes: Array.isArray(codes) ? codes : [] }
    } catch (error: any) {
      return { success: false, error: error.message, codes: [] }
    }
  })

  ipcMain.handle('stock:save-watchlist', (_event, codes: string[]) => {
    try {
      writeFileSync(watchlistPath(), JSON.stringify(codes), 'utf-8')
      // 通知悬浮窗刷新自选股
      if (floatWindow && !floatWindow.isDestroyed()) {
        floatWindow.webContents.send('stock:watchlist-changed', codes)
      }
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('stock:open-float', () => {
    if (floatWindow && !floatWindow.isDestroyed()) {
      floatWindow.focus()
      return { success: true }
    }
    floatWindow = new BrowserWindow({
      width: 240,
      height: 320,
      alwaysOnTop: true,
      frame: false,
      transparent: true,
      resizable: true,
      skipTaskbar: true,
      webPreferences: {
        preload: join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    if (process.env.VITE_DEV_SERVER_URL) {
      floatWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/stock-float`)
    } else {
      floatWindow.loadFile(join(__dirname, '../dist/index.html'), { hash: 'stock-float' })
    }

    floatWindow.on('closed', () => {
      floatWindow = null
    })
    return { success: true }
  })

  ipcMain.on('stock:close-float', () => {
    if (floatWindow && !floatWindow.isDestroyed()) {
      floatWindow.close()
      floatWindow = null
    }
  })
}
