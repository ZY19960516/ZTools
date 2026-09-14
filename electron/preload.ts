import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // 截图
  screenshot: {
    close: () => ipcRenderer.send('screenshot:close'),
    pin: (imageData: string) => ipcRenderer.send('screenshot:pin', imageData),
    onSetImage: (callback: (data: string) => void) => {
      ipcRenderer.on('pin:set-image', (_event, data) => callback(data))
    },
    capture: () => ipcRenderer.invoke('screenshot:capture'),
    ocr: (imageData: string) => ipcRenderer.invoke('screenshot:ocr', imageData),
    translate: (text: string, from: string, to: string) => ipcRenderer.invoke('screenshot:translate', text, from, to)
  },

  // 超分辨率
  superResolution: {
    process: (options: any) => ipcRenderer.invoke('sr:process', options),
    cancel: () => ipcRenderer.send('sr:cancel'),
    onProgress: (callback: (progress: number, stage: string) => void) => {
      ipcRenderer.on('sr:progress', (_event, progress, stage) => callback(progress, stage))
    },
    getModels: () => ipcRenderer.invoke('sr:get-models'),
    checkDependencies: () => ipcRenderer.invoke('sr:check-dependencies')
  },

  // 视频下载
  videoDownload: {
    getInfo: (url: string) => ipcRenderer.invoke('vd:get-info', url),
    download: (url: string, options: any) => ipcRenderer.invoke('vd:download', url, options),
    cancel: () => ipcRenderer.send('vd:cancel'),
    onProgress: (callback: (progress: number, speed: string) => void) => {
      ipcRenderer.on('vd:progress', (_event, progress, speed) => callback(progress, speed))
    }
  },

  // 图片压缩
  imageCompress: {
    compress: (files: string[], options: any) => ipcRenderer.invoke('ic:compress', files, options),
    onProgress: (callback: (current: number, total: number) => void) => {
      ipcRenderer.on('ic:progress', (_event, current, total) => callback(current, total))
    }
  },

  // 去水印
  watermarkRemove: {
    processImage: (filePath: string, regions: any[]) => ipcRenderer.invoke('wm:process-image', filePath, regions),
    processVideo: (filePath: string, regions: any[], options: any) => ipcRenderer.invoke('wm:process-video', filePath, regions, options),
    cancel: () => ipcRenderer.send('wm:cancel'),
    onProgress: (callback: (progress: number, stage: string) => void) => {
      ipcRenderer.on('wm:progress', (_event, progress, stage) => callback(progress, stage))
    },
    preview: (filePath: string, regions: any[], frame?: number) => ipcRenderer.invoke('wm:preview', filePath, regions, frame)
  },

  // 文档转换
  docConvert: {
    imgToPdf: (images: string[], outputPath: string, options: any) => ipcRenderer.invoke('doc:img-to-pdf', images, outputPath, options),
    pdfToImg: (pdfPath: string, outputDir: string, options: any) => ipcRenderer.invoke('doc:pdf-to-img', pdfPath, outputDir, options),
    pdfToWord: (pdfPath: string, outputPath: string) => ipcRenderer.invoke('doc:pdf-to-word', pdfPath, outputPath),
    onProgress: (callback: (progress: number, stage: string) => void) => {
      ipcRenderer.on('doc:progress', (_event, progress, stage) => callback(progress, stage))
    }
  },

  // 人声分离
  audioSeparation: {
    separate: (filePath: string, options: any) => ipcRenderer.invoke('audio:separate', filePath, options),
    cancel: () => ipcRenderer.send('audio:cancel'),
    onProgress: (callback: (progress: number, stage: string) => void) => {
      ipcRenderer.on('audio:progress', (_event, progress, stage) => callback(progress, stage))
    }
  },

  // 颜色工具
  colorTool: {
    extractFromImage: (filePath: string, count?: number) => ipcRenderer.invoke('color:extract-from-image', filePath, count),
    openPicker: () => ipcRenderer.invoke('color:open-picker'),
    getPickerImage: () => ipcRenderer.invoke('color:get-picker-image'),
    pickerResult: (hex: string) => ipcRenderer.send('color:picker-result', hex),
    pickerCancel: () => ipcRenderer.send('color:picker-cancel')
  },

  // 股票
  stock: {
    quote: (codes: string[]) => ipcRenderer.invoke('stock:quote', codes),
    getWatchlist: () => ipcRenderer.invoke('stock:get-watchlist'),
    saveWatchlist: (codes: string[]) => ipcRenderer.invoke('stock:save-watchlist', codes),
    openFloat: () => ipcRenderer.invoke('stock:open-float'),
    closeFloat: () => ipcRenderer.send('stock:close-float'),
    onWatchlistChanged: (callback: (codes: string[]) => void) => {
      ipcRenderer.on('stock:watchlist-changed', (_event, codes) => callback(codes))
    }
  },

  // 依赖管理
  deps: {
    check: () => ipcRenderer.invoke('deps:check'),
    downloadAll: () => ipcRenderer.invoke('deps:download-all'),
    downloadSingle: (name: string) => ipcRenderer.invoke('deps:download-single', name),
    onProgress: (callback: (data: any) => void) => {
      ipcRenderer.on('deps:progress', (_event, data) => callback(data))
    }
  },

  // 通用
  app: {
    getBinPath: (name: string) => ipcRenderer.invoke('app:get-bin-path', name),
    openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
    selectFile: (options: any) => ipcRenderer.invoke('app:select-file', options),
    selectDirectory: () => ipcRenderer.invoke('app:select-directory'),
    showSaveDialog: (options: any) => ipcRenderer.invoke('app:show-save-dialog', options),
    saveDataUrl: (dataUrl: string, filePath: string) => ipcRenderer.invoke('app:save-dataurl', dataUrl, filePath),
    readImageDataUrl: (filePath: string) => ipcRenderer.invoke('app:read-image-dataurl', filePath),
    getFileSize: (filePath: string) => ipcRenderer.invoke('app:get-file-size', filePath)
  }
})
