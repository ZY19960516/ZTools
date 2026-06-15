import { app, BrowserWindow, globalShortcut, ipcMain, screen, shell, Menu } from 'electron';
import { join } from 'path';
import { registerScreenshotHandlers } from './screenshot/handler';
import { registerSuperResolutionHandlers } from './services/super-resolution';
import { registerVideoDownloadHandlers } from './services/video-download';
import { registerImageCompressHandlers } from './services/image-compress';
import { registerWatermarkHandlers } from './services/watermark-remove';
import { registerDependencyHandlers } from './services/dependency-manager';
import { registerDocConvertHandlers } from './services/doc-convert';
import { registerAppCommonHandlers } from './services/app-common';
import { registerAudioSeparationHandlers } from './services/audio-separation';
import { registerColorExtractHandlers } from './services/color-extract';
import { getBinPath } from './services/bin-path';
var mainWindow = null;
var screenshotWindow = null;
function createMenu() {
    var template = [
        {
            label: '文件',
            submenu: [
                { label: '退出', accelerator: 'CmdOrCtrl+Q', role: 'quit' }
            ]
        },
        {
            label: '编辑',
            submenu: [
                { label: '撤销', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
                { label: '重做', accelerator: 'CmdOrCtrl+Shift+Z', role: 'redo' },
                { type: 'separator' },
                { label: '剪切', accelerator: 'CmdOrCtrl+X', role: 'cut' },
                { label: '复制', accelerator: 'CmdOrCtrl+C', role: 'copy' },
                { label: '粘贴', accelerator: 'CmdOrCtrl+V', role: 'paste' },
                { label: '全选', accelerator: 'CmdOrCtrl+A', role: 'selectAll' }
            ]
        },
        {
            label: '视图',
            submenu: [
                { label: '重新加载', accelerator: 'CmdOrCtrl+R', role: 'reload' },
                { label: '强制重新加载', accelerator: 'CmdOrCtrl+Shift+R', role: 'forceReload' },
                { label: '开发者工具', accelerator: 'F12', role: 'toggleDevTools' },
                { type: 'separator' },
                { label: '实际大小', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
                { label: '放大', accelerator: 'CmdOrCtrl+=', role: 'zoomIn' },
                { label: '缩小', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
                { type: 'separator' },
                { label: '全屏', accelerator: 'F11', role: 'togglefullscreen' }
            ]
        },
        {
            label: '窗口',
            submenu: [
                { label: '最小化', accelerator: 'CmdOrCtrl+M', role: 'minimize' },
                { label: '关闭窗口', accelerator: 'CmdOrCtrl+W', role: 'close' }
            ]
        },
        {
            label: '帮助',
            submenu: [
                {
                    label: '关于',
                    click: function () {
                        var dialog = require('electron').dialog;
                        dialog.showMessageBox({
                            type: 'info',
                            title: '关于',
                            message: '媒体工具箱',
                            detail: '版本 1.0.0\n私人媒体处理工具集合'
                        });
                    }
                }
            ]
        }
    ];
    var menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}
function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: '媒体工具箱',
        webPreferences: {
            preload: join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });
    if (process.env.VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
        mainWindow.webContents.openDevTools();
    }
    else {
        mainWindow.loadFile(join(__dirname, '../dist/index.html'));
    }
    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}
function createScreenshotWindow() {
    var _a = screen.getPrimaryDisplay().workAreaSize, width = _a.width, height = _a.height;
    screenshotWindow = new BrowserWindow({
        width: width,
        height: height,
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
    });
    if (process.env.VITE_DEV_SERVER_URL) {
        screenshotWindow.loadURL("".concat(process.env.VITE_DEV_SERVER_URL, "#/screenshot-overlay"));
    }
    else {
        screenshotWindow.loadFile(join(__dirname, '../dist/index.html'), { hash: 'screenshot-overlay' });
    }
    screenshotWindow.on('closed', function () {
        screenshotWindow = null;
    });
}
function registerGlobalShortcuts() {
    globalShortcut.register('Ctrl+Shift+A', function () {
        if (!screenshotWindow) {
            createScreenshotWindow();
        }
    });
}
app.whenReady().then(function () {
    createMenu();
    createMainWindow();
    registerGlobalShortcuts();
    registerScreenshotHandlers(ipcMain);
    registerSuperResolutionHandlers(ipcMain);
    registerVideoDownloadHandlers(ipcMain);
    registerImageCompressHandlers(ipcMain);
    registerWatermarkHandlers(ipcMain);
    registerDependencyHandlers(ipcMain);
    registerDocConvertHandlers(ipcMain);
    registerAppCommonHandlers(ipcMain);
    registerAudioSeparationHandlers(ipcMain);
    registerColorExtractHandlers(ipcMain);
    ipcMain.on('screenshot:close', function () {
        if (screenshotWindow) {
            screenshotWindow.close();
            screenshotWindow = null;
        }
    });
    ipcMain.on('screenshot:pin', function (_event, imageData) {
        var pinWindow = new BrowserWindow({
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
        });
        if (process.env.VITE_DEV_SERVER_URL) {
            pinWindow.loadURL("".concat(process.env.VITE_DEV_SERVER_URL, "#/screenshot-pin"));
        }
        else {
            pinWindow.loadFile(join(__dirname, '../dist/index.html'), { hash: 'screenshot-pin' });
        }
        pinWindow.webContents.on('did-finish-load', function () {
            pinWindow.webContents.send('pin:set-image', imageData);
        });
    });
    ipcMain.handle('app:get-bin-path', function (_event, name) {
        return getBinPath(name);
    });
    ipcMain.handle('app:open-external', function (_event, url) {
        return shell.openExternal(url);
    });
});
app.on('window-all-closed', function () {
    globalShortcut.unregisterAll();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
app.on('activate', function () {
    if (mainWindow === null) {
        createMainWindow();
    }
});
