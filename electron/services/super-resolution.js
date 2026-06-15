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
import { join } from 'path';
function getExistingBinPath(names) {
    var paths = names.map(function (name) { return getBinPath(name); });
    return paths.find(function (path) { return existsSync(path); }) || paths[0];
}
var currentProcess = null;
export function registerSuperResolutionHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('sr:check-dependencies', function () { return __awaiter(_this, void 0, void 0, function () {
        var ffmpegPath, realesrganPath, rifePath;
        return __generator(this, function (_a) {
            ffmpegPath = getBinPath('ffmpeg');
            realesrganPath = getBinPath('realesrgan-ncnn-vulkan');
            rifePath = getExistingBinPath(['rife-ncnn-vulkan', 'rife-ncnn-vulkan-v4.6']);
            return [2 /*return*/, {
                    ffmpeg: existsSync(ffmpegPath),
                    ffmpegPath: ffmpegPath,
                    realesrgan: existsSync(realesrganPath),
                    realesrganPath: realesrganPath,
                    rife: existsSync(rifePath),
                    rifePath: rifePath
                }];
        });
    }); });
    ipcMain.handle('sr:get-models', function () { return __awaiter(_this, void 0, void 0, function () {
        return __generator(this, function (_a) {
            return [2 /*return*/, [
                    { id: 'realesrgan-x4plus', name: '通用超分模型', description: '适合真实照片、风景、人像等' },
                    { id: 'realesrgan-x4plus-anime', name: '动漫超分模型', description: '针对动漫/二次元优化，边缘更锐利' },
                    { id: 'realesr-animevideov3', name: '动漫视频模型', description: '针对动漫视频优化，速度更快' }
                ]];
        });
    }); });
    ipcMain.handle('sr:process', function (event, options) { return __awaiter(_this, void 0, void 0, function () {
        var sender, realesrganPath, ffmpegPath, binDir, isVideo, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 6, , 7]);
                    realesrganPath = getBinPath('realesrgan-ncnn-vulkan');
                    ffmpegPath = getBinPath('ffmpeg');
                    binDir = require('path').dirname(realesrganPath);
                    isVideo = /\.(mp4|mkv|avi|mov|wmv|flv|webm)$/i.test(options.inputPath);
                    if (!!isVideo) return [3 /*break*/, 3];
                    return [4 /*yield*/, processImage(sender, realesrganPath, binDir, options)];
                case 2: return [2 /*return*/, _a.sent()];
                case 3: return [4 /*yield*/, processVideo(sender, realesrganPath, ffmpegPath, binDir, options)];
                case 4: return [2 /*return*/, _a.sent()];
                case 5: return [3 /*break*/, 7];
                case 6:
                    error_1 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_1.message }];
                case 7: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.on('sr:cancel', function () {
        if (currentProcess) {
            currentProcess.kill('SIGTERM');
            currentProcess = null;
        }
    });
}
function processImage(window, realesrganPath, binDir, options) {
    return __awaiter(this, void 0, void 0, function () {
        return __generator(this, function (_a) {
            return [2 /*return*/, new Promise(function (resolve) {
                    var _a;
                    var args = [
                        '-i', options.inputPath,
                        '-o', options.outputPath,
                        '-s', options.scale.toString(),
                        '-n', options.model
                    ];
                    currentProcess = spawn(realesrganPath, args, { cwd: binDir });
                    var stderr = '';
                    (_a = currentProcess.stderr) === null || _a === void 0 ? void 0 : _a.on('data', function (data) {
                        stderr += data.toString();
                        var match = data.toString().match(/(\d+\.\d+)%/);
                        if (match) {
                            var progress = parseFloat(match[1]);
                            window.webContents.send('sr:progress', progress, '超分辨率处理中');
                        }
                    });
                    currentProcess.on('close', function (code) {
                        currentProcess = null;
                        if (code === 0) {
                            resolve({ success: true, outputPath: options.outputPath });
                        }
                        else {
                            resolve({ success: false, error: stderr || "\u8FDB\u7A0B\u9000\u51FA\u7801: ".concat(code) });
                        }
                    });
                    currentProcess.on('error', function (error) {
                        currentProcess = null;
                        resolve({ success: false, error: error.message });
                    });
                })];
        });
    });
}
function processVideo(window, realesrganPath, ffmpegPath, binDir, options) {
    return __awaiter(this, void 0, void 0, function () {
        var tmpdir, _a, mkdtempSync, readdirSync, rmSync, tempDir, framesDir, outFramesDir, mkdirSync, totalFrames_1, processedFrames_1, rifePath_1, interpDir_1, interpFiles, sourceFramesDir, codecArgs_1, codecArgs;
        var _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0: return [4 /*yield*/, import('os')];
                case 1:
                    tmpdir = (_c.sent()).tmpdir;
                    return [4 /*yield*/, import('fs')];
                case 2:
                    _a = _c.sent(), mkdtempSync = _a.mkdtempSync, readdirSync = _a.readdirSync, rmSync = _a.rmSync;
                    tempDir = mkdtempSync(join(tmpdir(), 'media-toolbox-sr-'));
                    framesDir = join(tempDir, 'frames');
                    outFramesDir = join(tempDir, 'out_frames');
                    return [4 /*yield*/, import('fs')];
                case 3:
                    mkdirSync = (_c.sent()).mkdirSync;
                    mkdirSync(framesDir);
                    mkdirSync(outFramesDir);
                    _c.label = 4;
                case 4:
                    _c.trys.push([4, , 12, 13]);
                    // 步骤1: 用 ffmpeg 拆帧
                    window.webContents.send('sr:progress', 0, '提取视频帧...');
                    return [4 /*yield*/, runCommand(ffmpegPath, [
                            '-i', options.inputPath,
                            '-qscale:v', '1',
                            '-qmin', '1',
                            '-qmax', '1',
                            '-vsync', '0',
                            join(framesDir, 'frame_%08d.png')
                        ])
                        // 步骤2: realesrgan 批量处理帧
                    ];
                case 5:
                    _c.sent();
                    // 步骤2: realesrgan 批量处理帧
                    window.webContents.send('sr:progress', 20, '超分辨率处理中...');
                    totalFrames_1 = readdirSync(framesDir).filter(function (f) { return f.endsWith('.png'); }).length;
                    processedFrames_1 = 0;
                    return [4 /*yield*/, new Promise(function (resolve, reject) {
                            var _a, _b;
                            var args = [
                                '-i', framesDir,
                                '-o', outFramesDir,
                                '-s', options.scale.toString(),
                                '-n', options.model,
                                '-f', 'png'
                            ];
                            currentProcess = spawn(realesrganPath, args, { cwd: binDir });
                            var lastOutput = '';
                            (_a = currentProcess.stdout) === null || _a === void 0 ? void 0 : _a.on('data', function (data) {
                                lastOutput += data.toString();
                            });
                            (_b = currentProcess.stderr) === null || _b === void 0 ? void 0 : _b.on('data', function (data) {
                                var str = data.toString();
                                // realesrgan 目录模式下每帧完成会输出文件名或 100%
                                // 统计 100.00% 出现次数来确定已完成帧数
                                var completes = str.split('100.00%').length - 1;
                                if (completes > 0) {
                                    processedFrames_1 += completes;
                                }
                                // 基于已完成帧数计算整体进度（20%-80%区间）
                                if (totalFrames_1 > 0) {
                                    var progress = 20 + (processedFrames_1 / totalFrames_1) * 60;
                                    window.webContents.send('sr:progress', Math.min(progress, 80), "\u8D85\u5206\u8FA8\u7387\u5904\u7406\u4E2D (".concat(processedFrames_1, "/").concat(totalFrames_1, ")"));
                                }
                            });
                            currentProcess.on('close', function (code) {
                                currentProcess = null;
                                code === 0 ? resolve() : reject(new Error("realesrgan \u9000\u51FA\u7801: ".concat(code)));
                            });
                            currentProcess.on('error', reject);
                        })
                        // 步骤3: 补帧（如果启用）
                    ];
                case 6:
                    _c.sent();
                    if (!((_b = options.interpolation) === null || _b === void 0 ? void 0 : _b.enabled)) return [3 /*break*/, 10];
                    window.webContents.send('sr:progress', 80, '补帧处理中...');
                    rifePath_1 = getBinPath('rife-ncnn-vulkan');
                    if (!!existsSync(rifePath_1)) return [3 /*break*/, 7];
                    // rife 不可用时跳过补帧，直接用超分后的帧合成
                    window.webContents.send('sr:progress', 85, '补帧引擎不可用，跳过补帧...');
                    return [3 /*break*/, 10];
                case 7:
                    interpDir_1 = join(tempDir, 'interp_frames');
                    mkdirSync(interpDir_1);
                    // rife-ncnn-vulkan 参数：-m 指定模型目录，-n 不是倍率而是模型名
                    // 补帧倍率通过重复调用实现，或用 -x 参数（部分版本支持）
                    return [4 /*yield*/, new Promise(function (resolve, reject) {
                            var args = [
                                '-i', outFramesDir,
                                '-o', interpDir_1,
                                '-m', join(binDir, 'rife-v4.6') // 模型目录
                            ];
                            var proc = spawn(rifePath_1, args, { cwd: binDir });
                            proc.on('close', function (code) {
                                if (code === 0)
                                    resolve();
                                else {
                                    // 补帧失败不中断整个流程
                                    console.error("\u8865\u5E27\u5931\u8D25\uFF0C\u9000\u51FA\u7801: ".concat(code, "\uFF0C\u5C06\u4F7F\u7528\u539F\u5E27\u5408\u6210"));
                                    resolve();
                                }
                            });
                            proc.on('error', function () { return resolve(); }); // 失败也不中断
                        })
                        // 如果补帧目录有输出文件就用它
                    ];
                case 8:
                    // rife-ncnn-vulkan 参数：-m 指定模型目录，-n 不是倍率而是模型名
                    // 补帧倍率通过重复调用实现，或用 -x 参数（部分版本支持）
                    _c.sent();
                    interpFiles = readdirSync(interpDir_1).filter(function (f) { return f.endsWith('.png'); });
                    if (!(interpFiles.length > 0)) return [3 /*break*/, 10];
                    sourceFramesDir = interpDir_1;
                    window.webContents.send('sr:progress', 90, '合成视频...');
                    codecArgs_1 = getCodecArgs(options.codec);
                    return [4 /*yield*/, runCommand(ffmpegPath, __spreadArray(__spreadArray([
                            '-framerate', String(30 * (options.interpolation.multiplier || 2)),
                            '-i', join(sourceFramesDir, '%08d.png'),
                            '-i', options.inputPath,
                            '-map', '0:v',
                            '-map', '1:a?'
                        ], codecArgs_1, true), [
                            '-pix_fmt', 'yuv420p',
                            '-y', options.outputPath
                        ], false))];
                case 9:
                    _c.sent();
                    window.webContents.send('sr:progress', 100, '完成');
                    return [2 /*return*/, { success: true, outputPath: options.outputPath }];
                case 10:
                    // 步骤4: 用 ffmpeg 合成视频（无补帧或补帧失败时）
                    window.webContents.send('sr:progress', 90, '合成视频...');
                    codecArgs = getCodecArgs(options.codec);
                    return [4 /*yield*/, runCommand(ffmpegPath, __spreadArray(__spreadArray([
                            '-framerate', '30',
                            '-i', join(outFramesDir, 'frame_%08d.png'),
                            '-i', options.inputPath,
                            '-map', '0:v',
                            '-map', '1:a?'
                        ], codecArgs, true), [
                            '-pix_fmt', 'yuv420p',
                            '-y', options.outputPath
                        ], false))];
                case 11:
                    _c.sent();
                    window.webContents.send('sr:progress', 100, '完成');
                    return [2 /*return*/, { success: true, outputPath: options.outputPath }];
                case 12:
                    rmSync(tempDir, { recursive: true, force: true });
                    return [7 /*endfinally*/];
                case 13: return [2 /*return*/];
            }
        });
    });
}
function getCodecArgs(codec) {
    switch (codec) {
        case 'libx265': return ['-c:v', 'libx265', '-crf', '23'];
        case 'libsvtav1': return ['-c:v', 'libsvtav1', '-crf', '30'];
        default: return ['-c:v', 'libx264', '-crf', '20', '-preset', 'slow'];
    }
}
function runCommand(cmd, args) {
    return new Promise(function (resolve, reject) {
        var proc = spawn(cmd, args);
        proc.on('close', function (code) { return code === 0 ? resolve() : reject(new Error("\u547D\u4EE4\u9000\u51FA\u7801: ".concat(code))); });
        proc.on('error', reject);
    });
}
