var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
import { app, BrowserWindow } from 'electron';
import { join } from 'path';
import { existsSync, mkdirSync, createWriteStream, unlinkSync } from 'fs';
import { spawn } from 'child_process';
import { get } from 'https';
import { get as httpGet } from 'http';
import { getBinPath } from './bin-path';
var DEPENDENCIES = [
    {
        name: 'ffmpeg',
        label: '视频处理器',
        url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip',
        filename: 'ffmpeg.zip',
        isArchive: true,
        extractTo: ''
    },
    {
        name: 'pdftoppm',
        label: 'PDF 转换引擎',
        url: 'https://github.com/oschwartz10612/poppler-windows/releases/download/v24.08.0-0/Release-24.08.0-0.zip',
        filename: 'poppler.zip',
        isArchive: true,
        extractTo: ''
    },
    {
        name: 'yt-dlp',
        label: '视频下载引擎',
        url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
        filename: 'yt-dlp.exe',
        isArchive: false
    },
    {
        name: 'realesrgan-ncnn-vulkan',
        label: '超分辨率引擎',
        url: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-windows.zip',
        filename: 'realesrgan.zip',
        isArchive: true,
        extractTo: ''
    },
    {
        name: 'rife-ncnn-vulkan',
        label: '补帧引擎',
        url: 'https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-windows.zip',
        filename: 'rife.zip',
        isArchive: true,
        extractTo: ''
    }
];
function getBinDir() {
    var isDev = !app.isPackaged;
    var binDir = isDev
        ? join(app.getAppPath(), 'resources', 'bin')
        : join(process.resourcesPath, 'bin');
    if (!existsSync(binDir)) {
        mkdirSync(binDir, { recursive: true });
    }
    return binDir;
}
function getModelsDir() {
    var isDev = !app.isPackaged;
    var dir = isDev
        ? join(app.getAppPath(), 'resources', 'models')
        : join(process.resourcesPath, 'models');
    if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
    }
    return dir;
}
export function checkMissingDependencies() {
    var missing = [];
    for (var _i = 0, DEPENDENCIES_1 = DEPENDENCIES; _i < DEPENDENCIES_1.length; _i++) {
        var dep = DEPENDENCIES_1[_i];
        var binPath = getBinPath(dep.name);
        if (!existsSync(binPath)) {
            missing.push(dep);
        }
    }
    return missing;
}
export function registerDependencyHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('deps:check', function () { return __awaiter(_this, void 0, void 0, function () {
        var missing;
        return __generator(this, function (_a) {
            missing = checkMissingDependencies();
            return [2 /*return*/, {
                    allReady: missing.length === 0,
                    missing: missing.map(function (d) { return ({ name: d.name, label: d.label }); }),
                    installed: DEPENDENCIES.filter(function (d) { return existsSync(getBinPath(d.name)); }).map(function (d) { return ({ name: d.name, label: d.label }); })
                }];
        });
    }); });
    ipcMain.handle('deps:download-all', function (event) { return __awaiter(_this, void 0, void 0, function () {
        var sender, missing, binDir, totalDeps, completedDeps, _loop_1, _i, missing_1, dep, state_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    missing = checkMissingDependencies();
                    if (missing.length === 0) {
                        return [2 /*return*/, { success: true, message: '所有依赖已就绪' }];
                    }
                    binDir = getBinDir();
                    totalDeps = missing.length;
                    completedDeps = 0;
                    _loop_1 = function (dep) {
                        var downloadPath, error_1;
                        return __generator(this, function (_b) {
                            switch (_b.label) {
                                case 0:
                                    _b.trys.push([0, 4, , 5]);
                                    sender.webContents.send('deps:progress', {
                                        name: dep.name,
                                        label: dep.label,
                                        progress: 0,
                                        stage: '正在下载...',
                                        total: totalDeps,
                                        current: completedDeps + 1
                                    });
                                    downloadPath = join(binDir, dep.filename);
                                    // 下载文件
                                    return [4 /*yield*/, downloadFile(dep.url, downloadPath, function (progress) {
                                            sender.webContents.send('deps:progress', {
                                                name: dep.name,
                                                label: dep.label,
                                                progress: progress,
                                                stage: '正在下载...',
                                                total: totalDeps,
                                                current: completedDeps + 1
                                            });
                                        })
                                        // 解压（如果是压缩包）
                                    ];
                                case 1:
                                    // 下载文件
                                    _b.sent();
                                    if (!dep.isArchive) return [3 /*break*/, 3];
                                    sender.webContents.send('deps:progress', {
                                        name: dep.name,
                                        label: dep.label,
                                        progress: 100,
                                        stage: '正在解压...',
                                        total: totalDeps,
                                        current: completedDeps + 1
                                    });
                                    return [4 /*yield*/, extractZip(downloadPath, binDir)];
                                case 2:
                                    _b.sent();
                                    unlinkSync(downloadPath);
                                    _b.label = 3;
                                case 3:
                                    completedDeps++;
                                    return [3 /*break*/, 5];
                                case 4:
                                    error_1 = _b.sent();
                                    return [2 /*return*/, { value: { success: false, error: "\u4E0B\u8F7D ".concat(dep.label, " \u5931\u8D25: ").concat(error_1.message) } }];
                                case 5: return [2 /*return*/];
                            }
                        });
                    };
                    _i = 0, missing_1 = missing;
                    _a.label = 1;
                case 1:
                    if (!(_i < missing_1.length)) return [3 /*break*/, 4];
                    dep = missing_1[_i];
                    return [5 /*yield**/, _loop_1(dep)];
                case 2:
                    state_1 = _a.sent();
                    if (typeof state_1 === "object")
                        return [2 /*return*/, state_1.value];
                    _a.label = 3;
                case 3:
                    _i++;
                    return [3 /*break*/, 1];
                case 4: return [2 /*return*/, { success: true, message: '所有依赖下载完成' }];
            }
        });
    }); });
    ipcMain.handle('deps:download-single', function (event, name) { return __awaiter(_this, void 0, void 0, function () {
        var sender, dep, binDir, downloadPath, error_2;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    dep = DEPENDENCIES.find(function (d) { return d.name === name; });
                    if (!dep)
                        return [2 /*return*/, { success: false, error: "\u672A\u77E5\u4F9D\u8D56: ".concat(name) }];
                    binDir = getBinDir();
                    downloadPath = join(binDir, dep.filename);
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 5, , 6]);
                    return [4 /*yield*/, downloadFile(dep.url, downloadPath, function (progress) {
                            sender.webContents.send('deps:progress', {
                                name: dep.name,
                                label: dep.label,
                                progress: progress,
                                stage: '正在下载...',
                                total: 1,
                                current: 1
                            });
                        })];
                case 2:
                    _a.sent();
                    if (!dep.isArchive) return [3 /*break*/, 4];
                    sender.webContents.send('deps:progress', {
                        name: dep.name,
                        label: dep.label,
                        progress: 100,
                        stage: '正在解压...',
                        total: 1,
                        current: 1
                    });
                    return [4 /*yield*/, extractZip(downloadPath, binDir)];
                case 3:
                    _a.sent();
                    unlinkSync(downloadPath);
                    _a.label = 4;
                case 4: return [2 /*return*/, { success: true }];
                case 5:
                    error_2 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_2.message }];
                case 6: return [2 /*return*/];
            }
        });
    }); });
}
function downloadFile(url, dest, onProgress) {
    return new Promise(function (resolve, reject) {
        var doRequest = function (targetUrl, redirectCount) {
            if (redirectCount > 10) {
                reject(new Error('重定向次数过多'));
                return;
            }
            var requester = targetUrl.startsWith('https') ? get : httpGet;
            var req = requester(targetUrl, function (response) {
                // 处理重定向
                if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
                    doRequest(response.headers.location, redirectCount + 1);
                    return;
                }
                if (response.statusCode !== 200) {
                    reject(new Error("\u4E0B\u8F7D\u5931\u8D25\uFF0C\u72B6\u6001\u7801: ".concat(response.statusCode)));
                    return;
                }
                var totalBytes = parseInt(response.headers['content-length'] || '0', 10);
                var downloadedBytes = 0;
                var file = createWriteStream(dest);
                response.pipe(file);
                response.on('data', function (chunk) {
                    downloadedBytes += chunk.length;
                    if (totalBytes > 0) {
                        onProgress(Math.round((downloadedBytes / totalBytes) * 100));
                    }
                });
                file.on('finish', function () {
                    file.close();
                    resolve();
                });
                file.on('error', function (err) {
                    unlinkSync(dest);
                    reject(err);
                });
            });
            req.on('error', function (err) {
                reject(err);
            });
            req.setTimeout(30000, function () {
                req.destroy();
                reject(new Error('下载超时'));
            });
        };
        doRequest(url, 0);
    });
}
function extractZip(zipPath, destDir) {
    return new Promise(function (resolve, reject) {
        // 使用 PowerShell 解压
        var ps = spawn('powershell', [
            '-NoProfile',
            '-Command',
            "Expand-Archive -Path '".concat(zipPath.replace(/'/g, "''"), "' -DestinationPath '").concat(destDir.replace(/'/g, "''"), "' -Force")
        ]);
        var stderr = '';
        ps.stderr.on('data', function (data) { stderr += data.toString(); });
        ps.on('close', function (code) {
            if (code === 0) {
                // 解压后把嵌套目录中的 exe 文件移动到 binDir 根目录
                flattenExtractedFiles(destDir);
                resolve();
            }
            else {
                reject(new Error("\u89E3\u538B\u5931\u8D25: ".concat(stderr)));
            }
        });
        ps.on('error', reject);
    });
}
function flattenExtractedFiles(binDir) {
    var _a = require('fs'), readdirSync = _a.readdirSync, statSync = _a.statSync, renameSync = _a.renameSync;
    function findExecutables(dir) {
        var results = [];
        try {
            var entries = readdirSync(dir);
            for (var _i = 0, entries_1 = entries; _i < entries_1.length; _i++) {
                var entry = entries_1[_i];
                var fullPath = join(dir, entry);
                var stat = statSync(fullPath);
                if (stat.isDirectory()) {
                    results.push.apply(results, findExecutables(fullPath));
                }
                else if (entry.endsWith('.exe') || entry.endsWith('.dll') || entry.endsWith('.param') || entry.endsWith('.bin') || entry.endsWith('.traineddata')) {
                    results.push(fullPath);
                }
            }
        }
        catch (_a) { }
        return results;
    }
    var files = findExecutables(binDir);
    for (var _i = 0, files_1 = files; _i < files_1.length; _i++) {
        var file = files_1[_i];
        var filename = file.split(/[/\\]/).pop();
        var destPath = join(binDir, filename);
        if (file !== destPath && !existsSync(destPath)) {
            try {
                renameSync(file, destPath);
            }
            catch (_b) { }
        }
    }
}
