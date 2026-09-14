/// <reference types="vite/client" />

declare module 'element-plus/dist/locale/zh-cn.mjs' {
  const locale: any
  export default locale
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

interface Window {
  electronAPI: {
    screenshot: {
      close: () => void
      pin: (imageData: string) => void
      onSetImage: (callback: (data: string) => void) => void
      capture: () => Promise<string | null>
      ocr: (imageData: string) => Promise<{ success: boolean; text?: string; error?: string }>
      translate: (text: string, from: string, to: string) => Promise<{ success: boolean; text?: string; error?: string }>
    }
    superResolution: {
      process: (options: any) => Promise<{ success: boolean; error?: string; outputPath?: string }>
      cancel: () => void
      onProgress: (callback: (progress: number, stage: string) => void) => void
      getModels: () => Promise<Array<{ id: string; name: string; description: string }>>
      checkDependencies: () => Promise<Record<string, boolean | string>>
    }
    videoDownload: {
      getInfo: (url: string) => Promise<{ success: boolean; info?: any; error?: string }>
      download: (url: string, options: any) => Promise<{ success: boolean; error?: string }>
      cancel: () => void
      onProgress: (callback: (progress: number, speed: string) => void) => void
    }
    imageCompress: {
      compress: (files: string[], options: any) => Promise<{ success: boolean; results?: any[]; error?: string }>
      onProgress: (callback: (current: number, total: number) => void) => void
    }
    watermarkRemove: {
      processImage: (filePath: string, regions: any[]) => Promise<{ success: boolean; outputPath?: string; error?: string }>
      processVideo: (filePath: string, regions: any[], options: any) => Promise<{ success: boolean; outputPath?: string; error?: string }>
      cancel: () => void
      onProgress: (callback: (progress: number, stage: string) => void) => void
      preview: (filePath: string, regions: any[], frame?: number) => Promise<{ success: boolean; imageData?: string; error?: string }>
    }
    docConvert: {
      imgToPdf: (images: string[], outputPath: string, options: any) => Promise<{ success: boolean; error?: string; outputPath?: string }>
      pdfToImg: (pdfPath: string, outputDir: string, options: any) => Promise<{ success: boolean; error?: string; pageCount?: number }>
      pdfToWord: (pdfPath: string, outputPath: string) => Promise<{ success: boolean; error?: string; outputPath?: string }>
      onProgress: (callback: (progress: number, stage: string) => void) => void
    }
    audioSeparation: {
      separate: (filePath: string, options: any) => Promise<{ success: boolean; outputs?: string[]; error?: string }>
      cancel: () => void
      onProgress: (callback: (progress: number, stage: string) => void) => void
    }
    colorTool: {
      extractFromImage: (filePath: string, count?: number) => Promise<{ success: boolean; colors?: string[]; error?: string }>
      openPicker: () => Promise<{ success: boolean; hex?: string; canceled?: boolean; error?: string }>
      getPickerImage: () => Promise<string | null>
      pickerResult: (hex: string) => void
      pickerCancel: () => void
    }
    stock: {
      quote: (codes: string[]) => Promise<{ success: boolean; quotes?: Array<{ code: string; name: string; price: number; changePercent: number; changeAmount: number }>; error?: string }>
      getWatchlist: () => Promise<{ success: boolean; codes: string[]; error?: string }>
      saveWatchlist: (codes: string[]) => Promise<{ success: boolean; error?: string }>
      openFloat: () => Promise<{ success: boolean; error?: string }>
      closeFloat: () => void
      onWatchlistChanged: (callback: (codes: string[]) => void) => void
    }
    deps: {
      check: () => Promise<{ allReady: boolean; missing: Array<{ name: string; label: string }>; installed: Array<{ name: string; label: string }> }>
      downloadAll: () => Promise<{ success: boolean; error?: string; message?: string }>
      downloadSingle: (name: string) => Promise<{ success: boolean; error?: string }>
      onProgress: (callback: (data: { name: string; label: string; progress: number; stage: string; total: number; current: number }) => void) => void
    }
    app: {
      getBinPath: (name: string) => Promise<string>
      openExternal: (url: string) => Promise<void>
      selectFile: (options?: any) => Promise<string[] | null>
      selectDirectory: () => Promise<string | null>
      showSaveDialog: (options?: any) => Promise<string | null>
      saveDataUrl: (dataUrl: string, filePath: string) => Promise<{ success: boolean; filePath?: string; error?: string }>
      readImageDataUrl: (filePath: string) => Promise<{ success: boolean; dataUrl?: string; error?: string }>
      getFileSize: (filePath: string) => Promise<number>
    }
  }
}
