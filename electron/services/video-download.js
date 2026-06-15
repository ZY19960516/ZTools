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
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
import { BrowserWindow } from 'electron';
import { spawn } from 'child_process';
import { getBinPath } from './bin-path';
import { existsSync } from 'fs';
var currentProcess = null;
function getYtDlpCommonArgs() {
    return [
        '--user-agent',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        '--add-header',
        'Referer:https://www.bilibili.com/',
        '--add-header',
        'Origin:https://www.bilibili.com'
    ];
}
export function registerVideoDownloadHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('vd:get-info', function (_event, url) { return __awaiter(_this, void 0, void 0, function () {
        var ytdlpPath;
        return __generator(this, function (_a) {
            ytdlpPath = getBinPath('yt-dlp');
            if (!existsSync(ytdlpPath)) {
                return [2 /*return*/, { success: false, error: 'yt-dlp 未找到，请确认已放置到 resources/bin 目录' }];
            }
            return [2 /*return*/, new Promise(function (resolve) {
                    var proc = spawn(ytdlpPath, __spreadArray(__spreadArray(['--dump-json', '--no-playlist'], getYtDlpCommonArgs(), true), [url], false));
                    var stdout = '';
                    var stderr = '';
                    proc.stdout.on('data', function (data) { stdout += data.toString(); });
                    proc.stderr.on('data', function (data) { stderr += data.toString(); });
                    proc.on('close', function (code) {
                        if (code === 0 && stdout) {
                            try {
                                var info = JSON.parse(stdout);
                                var videoInfo = {
                                    title: info.title || '未知标题',
                                    duration: info.duration || 0,
                                    thumbnail: info.thumbnail || '',
                                    formats: (info.formats || [])
                                        .filter(function (f) { return f.vcodec !== 'none'; })
                                        .map(function (f) { return ({
                                        formatId: f.format_id,
                                        ext: f.ext,
                                        resolution: f.resolution || "".concat(f.width || '?', "x").concat(f.height || '?'),
                                        filesize: f.filesize || f.filesize_approx || null,
                                        vcodec: f.vcodec || '未知',
                                        acodec: f.acodec || 'none',
                                        note: f.format_note || ''
                                    }); })
                                };
                                resolve({ success: true, info: videoInfo });
                            }
                            catch (e) {
                                resolve({ success: false, error: "\u89E3\u6790\u5931\u8D25: ".concat(e.message) });
                            }
                        }
                        else {
                            resolve({ success: false, error: stderr || "yt-dlp \u9000\u51FA\u7801: ".concat(code) });
                        }
                    });
                    proc.on('error', function (error) {
                        resolve({ success: false, error: error.message });
                    });
                })];
        });
    }); });
    ipcMain.handle('vd:download', function (event, url, options) { return __awaiter(_this, void 0, void 0, function () {
        var sender, ytdlpPath, ffmpegPath;
        return __generator(this, function (_a) {
            sender = BrowserWindow.fromWebContents(event.sender);
            if (!sender)
                return [2 /*return*/, { success: false, error: '窗口已关闭' }];
            ytdlpPath = getBinPath('yt-dlp');
            ffmpegPath = getBinPath('ffmpeg');
            return [2 /*return*/, new Promise(function (resolve) {
                    var _a, _b;
                    var args = __spreadArray(__spreadArray([], getYtDlpCommonArgs(), true), [
                        url,
                        '-o',
                        "".concat(options.outputDir, "/").concat(options.filename || '%(title)s.%(ext)s'),
                        '--newline'
                    ], false);
                    if (options.formatId) {
                        args.push('-f', "".concat(options.formatId, "+bestaudio/best"));
                    }
                    else {
                        args.push('-f', 'bestvideo+bestaudio/best');
                    }
                    if (existsSync(ffmpegPath)) {
                        args.push('--ffmpeg-location', ffmpegPath);
                    }
                    currentProcess = spawn(ytdlpPath, args);
                    (_a = currentProcess.stdout) === null || _a === void 0 ? void 0 : _a.on('data', function (data) {
                        var line = data.toString();
                        var progressMatch = line.match(/(\d+\.?\d*)%/);
                        var speedMatch = line.match(/at\s+(.+?)(?:\s|$)/);
                        if (progressMatch) {
                            var progress = parseFloat(progressMatch[1]);
                            var speed = speedMatch ? speedMatch[1] : '';
                            sender.webContents.send('vd:progress', progress, speed);
                        }
                    });
                    var stderr = '';
                    (_b = currentProcess.stderr) === null || _b === void 0 ? void 0 : _b.on('data', function (data) { stderr += data.toString(); });
                    currentProcess.on('close', function (code) {
                        currentProcess = null;
                        if (code === 0) {
                            resolve({ success: true });
                        }
                        else {
                            resolve({ success: false, error: stderr || "\u4E0B\u8F7D\u5931\u8D25\uFF0C\u9000\u51FA\u7801: ".concat(code) });
                        }
                    });
                    currentProcess.on('error', function (error) {
                        currentProcess = null;
                        resolve({ success: false, error: error.message });
                    });
                })];
        });
    }); });
    ipcMain.on('vd:cancel', function () {
        if (currentProcess) {
            currentProcess.kill('SIGTERM');
            currentProcess = null;
        }
    });
}
