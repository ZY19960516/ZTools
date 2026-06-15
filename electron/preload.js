import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('electronAPI', {
    // 截图
    screenshot: {
        close: function () { return ipcRenderer.send('screenshot:close'); },
        pin: function (imageData) { return ipcRenderer.send('screenshot:pin', imageData); },
        onSetImage: function (callback) {
            ipcRenderer.on('pin:set-image', function (_event, data) { return callback(data); });
        },
        capture: function () { return ipcRenderer.invoke('screenshot:capture'); },
        ocr: function (imageData) { return ipcRenderer.invoke('screenshot:ocr', imageData); },
        translate: function (text, from, to) { return ipcRenderer.invoke('screenshot:translate', text, from, to); }
    },
    // 超分辨率
    superResolution: {
        process: function (options) { return ipcRenderer.invoke('sr:process', options); },
        cancel: function () { return ipcRenderer.send('sr:cancel'); },
        onProgress: function (callback) {
            ipcRenderer.on('sr:progress', function (_event, progress, stage) { return callback(progress, stage); });
        },
        getModels: function () { return ipcRenderer.invoke('sr:get-models'); },
        checkDependencies: function () { return ipcRenderer.invoke('sr:check-dependencies'); }
    },
    // 视频下载
    videoDownload: {
        getInfo: function (url) { return ipcRenderer.invoke('vd:get-info', url); },
        download: function (url, options) { return ipcRenderer.invoke('vd:download', url, options); },
        cancel: function () { return ipcRenderer.send('vd:cancel'); },
        onProgress: function (callback) {
            ipcRenderer.on('vd:progress', function (_event, progress, speed) { return callback(progress, speed); });
        }
    },
    // 图片压缩
    imageCompress: {
        compress: function (files, options) { return ipcRenderer.invoke('ic:compress', files, options); },
        onProgress: function (callback) {
            ipcRenderer.on('ic:progress', function (_event, current, total) { return callback(current, total); });
        }
    },
    // 去水印
    watermarkRemove: {
        processImage: function (filePath, regions) { return ipcRenderer.invoke('wm:process-image', filePath, regions); },
        processVideo: function (filePath, regions, options) { return ipcRenderer.invoke('wm:process-video', filePath, regions, options); },
        cancel: function () { return ipcRenderer.send('wm:cancel'); },
        onProgress: function (callback) {
            ipcRenderer.on('wm:progress', function (_event, progress, stage) { return callback(progress, stage); });
        },
        preview: function (filePath, regions, frame) { return ipcRenderer.invoke('wm:preview', filePath, regions, frame); }
    },
    // 文档转换
    docConvert: {
        imgToPdf: function (images, outputPath, options) { return ipcRenderer.invoke('doc:img-to-pdf', images, outputPath, options); },
        pdfToImg: function (pdfPath, outputDir, options) { return ipcRenderer.invoke('doc:pdf-to-img', pdfPath, outputDir, options); },
        pdfToWord: function (pdfPath, outputPath) { return ipcRenderer.invoke('doc:pdf-to-word', pdfPath, outputPath); },
        onProgress: function (callback) {
            ipcRenderer.on('doc:progress', function (_event, progress, stage) { return callback(progress, stage); });
        }
    },
    // 人声分离
    audioSeparation: {
        separate: function (filePath, options) { return ipcRenderer.invoke('audio:separate', filePath, options); },
        cancel: function () { return ipcRenderer.send('audio:cancel'); },
        onProgress: function (callback) {
            ipcRenderer.on('audio:progress', function (_event, progress, stage) { return callback(progress, stage); });
        }
    },
    // 颜色工具
    colorTool: {
        extractFromImage: function (filePath, count) { return ipcRenderer.invoke('color:extract-from-image', filePath, count); }
    },
    // 依赖管理
    deps: {
        check: function () { return ipcRenderer.invoke('deps:check'); },
        downloadAll: function () { return ipcRenderer.invoke('deps:download-all'); },
        downloadSingle: function (name) { return ipcRenderer.invoke('deps:download-single', name); },
        onProgress: function (callback) {
            ipcRenderer.on('deps:progress', function (_event, data) { return callback(data); });
        }
    },
    // 通用
    app: {
        getBinPath: function (name) { return ipcRenderer.invoke('app:get-bin-path', name); },
        openExternal: function (url) { return ipcRenderer.invoke('app:open-external', url); },
        selectFile: function (options) { return ipcRenderer.invoke('app:select-file', options); },
        selectDirectory: function () { return ipcRenderer.invoke('app:select-directory'); },
        showSaveDialog: function (options) { return ipcRenderer.invoke('app:show-save-dialog', options); },
        saveDataUrl: function (dataUrl, filePath) { return ipcRenderer.invoke('app:save-dataurl', dataUrl, filePath); },
        readImageDataUrl: function (filePath) { return ipcRenderer.invoke('app:read-image-dataurl', filePath); }
    }
});
