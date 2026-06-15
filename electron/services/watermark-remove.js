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
import { BrowserWindow } from 'electron';
import { spawn } from 'child_process';
import { getBinPath } from './bin-path';
import { join } from 'path';
import { mkdtempSync, mkdirSync, rmSync, readdirSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
var currentProcess = null;
export function registerWatermarkHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('wm:preview', function (_event, filePath, regions, frame) { return __awaiter(_this, void 0, void 0, function () {
        var sharp, isVideo, imageBuffer, ffmpegPath, tempFile, seekTime, base64, ext, mime, image, metadata, maskBuffer, result, error_1;
        var _a;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    _b.trys.push([0, 7, , 8]);
                    sharp = require('sharp');
                    isVideo = /\.(mp4|mkv|avi|mov|wmv|flv|webm)$/i.test(filePath);
                    imageBuffer = void 0;
                    if (!isVideo) return [3 /*break*/, 2];
                    ffmpegPath = getBinPath('ffmpeg');
                    tempFile = join(tmpdir(), "preview_".concat(Date.now(), ".png"));
                    seekTime = frame ? (frame / 30).toFixed(2) : '0';
                    return [4 /*yield*/, runCommand(ffmpegPath, [
                            '-ss', seekTime,
                            '-i', filePath,
                            '-vframes', '1',
                            '-y', tempFile
                        ])];
                case 1:
                    _b.sent();
                    imageBuffer = readFileSync(tempFile);
                    rmSync(tempFile, { force: true });
                    return [3 /*break*/, 3];
                case 2:
                    imageBuffer = readFileSync(filePath);
                    _b.label = 3;
                case 3:
                    // 如果没有区域，直接返回原图预览
                    if (!regions || regions.length === 0) {
                        base64 = imageBuffer.toString('base64');
                        ext = isVideo ? 'png' : ((_a = filePath.split('.').pop()) === null || _a === void 0 ? void 0 : _a.toLowerCase()) || 'png';
                        mime = ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
                        return [2 /*return*/, { success: true, imageData: "data:".concat(mime, ";base64,").concat(base64) }];
                    }
                    image = sharp(imageBuffer);
                    return [4 /*yield*/, image.metadata()];
                case 4:
                    metadata = _b.sent();
                    return [4 /*yield*/, createMask(metadata.width, metadata.height, regions)];
                case 5:
                    maskBuffer = _b.sent();
                    return [4 /*yield*/, inpaintWithSharp(imageBuffer, maskBuffer, regions, metadata.width, metadata.height)];
                case 6:
                    result = _b.sent();
                    return [2 /*return*/, { success: true, imageData: "data:image/png;base64,".concat(result.toString('base64')) }];
                case 7:
                    error_1 = _b.sent();
                    return [2 /*return*/, { success: false, error: error_1.message }];
                case 8: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.handle('wm:process-image', function (_event, filePath, regions) { return __awaiter(_this, void 0, void 0, function () {
        var sharp, imageBuffer, metadata, maskBuffer, result, parse, parsed, outputPath, error_2;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    _a.trys.push([0, 5, , 6]);
                    sharp = require('sharp');
                    imageBuffer = readFileSync(filePath);
                    return [4 /*yield*/, sharp(imageBuffer).metadata()];
                case 1:
                    metadata = _a.sent();
                    return [4 /*yield*/, createMask(metadata.width, metadata.height, regions)];
                case 2:
                    maskBuffer = _a.sent();
                    return [4 /*yield*/, inpaintWithSharp(imageBuffer, maskBuffer, regions, metadata.width, metadata.height)];
                case 3:
                    result = _a.sent();
                    parse = require('path').parse;
                    parsed = parse(filePath);
                    outputPath = join(parsed.dir, "".concat(parsed.name, "_no_watermark").concat(parsed.ext));
                    return [4 /*yield*/, sharp(result).toFile(outputPath)];
                case 4:
                    _a.sent();
                    return [2 /*return*/, { success: true, outputPath: outputPath }];
                case 5:
                    error_2 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_2.message }];
                case 6: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.handle('wm:process-video', function (event, filePath, regions, options) { return __awaiter(_this, void 0, void 0, function () {
        var sender, sharp, ffmpegPath, tempDir, framesDir, outFramesDir, frames_1, totalFrames, i, framePath, imageBuffer, metadata, maskBuffer, result, progress, parsePath, parsed, outputPath, error_3;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    sharp = require('sharp');
                    ffmpegPath = getBinPath('ffmpeg');
                    tempDir = mkdtempSync(join(tmpdir(), 'media-toolbox-wm-'));
                    framesDir = join(tempDir, 'frames');
                    outFramesDir = join(tempDir, 'out_frames');
                    mkdirSync(framesDir);
                    mkdirSync(outFramesDir);
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 11, 12, 13]);
                    // 拆帧
                    sender.webContents.send('wm:progress', 0, '提取视频帧...');
                    return [4 /*yield*/, runCommand(ffmpegPath, [
                            '-i', filePath,
                            '-qscale:v', '1', '-qmin', '1', '-qmax', '1', '-vsync', '0',
                            join(framesDir, 'frame_%08d.png')
                        ])
                        // 逐帧处理
                    ];
                case 2:
                    _a.sent();
                    frames_1 = readdirSync(framesDir).filter(function (f) { return f.endsWith('.png'); }).sort();
                    totalFrames = frames_1.length;
                    i = 0;
                    _a.label = 3;
                case 3:
                    if (!(i < totalFrames)) return [3 /*break*/, 9];
                    framePath = join(framesDir, frames_1[i]);
                    imageBuffer = readFileSync(framePath);
                    return [4 /*yield*/, sharp(imageBuffer).metadata()];
                case 4:
                    metadata = _a.sent();
                    return [4 /*yield*/, createMask(metadata.width, metadata.height, regions)];
                case 5:
                    maskBuffer = _a.sent();
                    return [4 /*yield*/, inpaintWithSharp(imageBuffer, maskBuffer, regions, metadata.width, metadata.height)];
                case 6:
                    result = _a.sent();
                    return [4 /*yield*/, sharp(result).toFile(join(outFramesDir, frames_1[i]))];
                case 7:
                    _a.sent();
                    progress = Math.round(((i + 1) / totalFrames) * 80) + 10;
                    sender.webContents.send('wm:progress', progress, "\u5904\u7406\u5E27 ".concat(i + 1, "/").concat(totalFrames));
                    _a.label = 8;
                case 8:
                    i++;
                    return [3 /*break*/, 3];
                case 9:
                    // 合成视频
                    sender.webContents.send('wm:progress', 90, '合成视频...');
                    parsePath = require('path').parse;
                    parsed = parsePath(filePath);
                    outputPath = (options === null || options === void 0 ? void 0 : options.outputPath) || join(parsed.dir, "".concat(parsed.name, "_no_watermark").concat(parsed.ext));
                    return [4 /*yield*/, runCommand(ffmpegPath, [
                            '-framerate', '30',
                            '-i', join(outFramesDir, 'frame_%08d.png'),
                            '-i', filePath,
                            '-map', '0:v', '-map', '1:a?',
                            '-c:v', 'libx264', '-crf', '18', '-preset', 'slow',
                            '-pix_fmt', 'yuv420p',
                            '-y', outputPath
                        ])];
                case 10:
                    _a.sent();
                    sender.webContents.send('wm:progress', 100, '完成');
                    return [2 /*return*/, { success: true, outputPath: outputPath }];
                case 11:
                    error_3 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_3.message }];
                case 12:
                    rmSync(tempDir, { recursive: true, force: true });
                    return [7 /*endfinally*/];
                case 13: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.on('wm:cancel', function () {
        if (currentProcess) {
            currentProcess.kill('SIGTERM');
            currentProcess = null;
        }
    });
}
function createMask(width, height, regions) {
    return __awaiter(this, void 0, void 0, function () {
        var sharp, svgRects, svgBuffer, result;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sharp = require('sharp');
                    svgRects = regions.map(function (r) {
                        return "<rect x=\"".concat(r.x, "\" y=\"").concat(r.y, "\" width=\"").concat(r.width, "\" height=\"").concat(r.height, "\" fill=\"white\"/>");
                    }).join('');
                    svgBuffer = Buffer.from("<svg width=\"".concat(width, "\" height=\"").concat(height, "\">\n      <rect width=\"").concat(width, "\" height=\"").concat(height, "\" fill=\"black\"/>\n      ").concat(svgRects, "\n    </svg>"));
                    return [4 /*yield*/, sharp(svgBuffer)
                            .png()
                            .toBuffer()];
                case 1:
                    result = _a.sent();
                    return [2 /*return*/, result];
            }
        });
    });
}
function inpaintWithSharp(imageBuffer, maskBuffer, regions, width, height) {
    return __awaiter(this, void 0, void 0, function () {
        var sharp, composites, _i, regions_1, region, expand, expandedX, expandedY, expandedRight, expandedBottom, expandedW, expandedH, expandedRegion, relX, relY, heavyBlur, lightBlur, cx, cy, rx, ry, gradientSvg, patchBuffer, feather, featherSvg, featheredPatch, _a, _b, output;
        var _c;
        return __generator(this, function (_d) {
            switch (_d.label) {
                case 0:
                    sharp = require('sharp');
                    composites = [];
                    _i = 0, regions_1 = regions;
                    _d.label = 1;
                case 1:
                    if (!(_i < regions_1.length)) return [3 /*break*/, 8];
                    region = regions_1[_i];
                    expand = Math.max(15, Math.round(Math.max(region.width, region.height) * 0.2));
                    expandedX = Math.max(0, region.x - expand);
                    expandedY = Math.max(0, region.y - expand);
                    expandedRight = Math.min(width, region.x + region.width + expand);
                    expandedBottom = Math.min(height, region.y + region.height + expand);
                    expandedW = expandedRight - expandedX;
                    expandedH = expandedBottom - expandedY;
                    return [4 /*yield*/, sharp(imageBuffer)
                            .extract({ left: expandedX, top: expandedY, width: expandedW, height: expandedH })
                            .toBuffer()
                        // 将水印区域在扩展图中的相对坐标算出
                    ];
                case 2:
                    expandedRegion = _d.sent();
                    relX = region.x - expandedX;
                    relY = region.y - expandedY;
                    return [4 /*yield*/, sharp(expandedRegion)
                            .blur(Math.max(region.width, region.height) * 0.3 + 1)
                            .extract({ left: relX, top: relY, width: region.width, height: region.height })
                            .toBuffer()
                        // 第二层：轻模糊，保留更多纹理
                    ];
                case 3:
                    heavyBlur = _d.sent();
                    return [4 /*yield*/, sharp(expandedRegion)
                            .blur(Math.min(10, Math.max(region.width, region.height) * 0.1 + 1))
                            .extract({ left: relX, top: relY, width: region.width, height: region.height })
                            .toBuffer()
                        // 混合两层：中心用强模糊，边缘用轻模糊
                        // 创建径向渐变遮罩（中心白 = 强模糊，边缘黑 = 轻模糊）
                    ];
                case 4:
                    lightBlur = _d.sent();
                    cx = Math.round(region.width / 2);
                    cy = Math.round(region.height / 2);
                    rx = Math.round(region.width * 0.4);
                    ry = Math.round(region.height * 0.4);
                    gradientSvg = Buffer.from("<svg width=\"".concat(region.width, "\" height=\"").concat(region.height, "\">\n        <defs>\n          <radialGradient id=\"g\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n            <stop offset=\"0%\" stop-color=\"white\"/>\n            <stop offset=\"100%\" stop-color=\"black\"/>\n          </radialGradient>\n        </defs>\n        <rect width=\"").concat(region.width, "\" height=\"").concat(region.height, "\" fill=\"url(#g)\"/>\n      </svg>"));
                    patchBuffer = lightBlur;
                    feather = Math.min(8, Math.round(Math.min(region.width, region.height) * 0.15));
                    featherSvg = Buffer.from("<svg width=\"".concat(region.width, "\" height=\"").concat(region.height, "\">\n        <rect x=\"").concat(feather, "\" y=\"").concat(feather, "\"\n              width=\"").concat(region.width - feather * 2, "\" height=\"").concat(region.height - feather * 2, "\"\n              fill=\"white\" rx=\"").concat(feather, "\" ry=\"").concat(feather, "\"/>\n      </svg>"));
                    _b = (_a = sharp(patchBuffer)
                        .ensureAlpha())
                        .composite;
                    _c = {};
                    return [4 /*yield*/, sharp(featherSvg).resize(region.width, region.height).ensureAlpha().toBuffer()];
                case 5: return [4 /*yield*/, _b.apply(_a, [[(_c.input = _d.sent(),
                                _c.blend = 'dest-in',
                                _c)]])
                        .toBuffer()];
                case 6:
                    featheredPatch = _d.sent();
                    composites.push({
                        input: featheredPatch,
                        top: region.y,
                        left: region.x
                    });
                    _d.label = 7;
                case 7:
                    _i++;
                    return [3 /*break*/, 1];
                case 8: return [4 /*yield*/, sharp(imageBuffer)
                        .ensureAlpha()
                        .composite(composites)
                        .png()
                        .toBuffer()];
                case 9:
                    output = _d.sent();
                    return [2 /*return*/, output];
            }
        });
    });
}
function runCommand(cmd, args) {
    return new Promise(function (resolve, reject) {
        var proc = spawn(cmd, args);
        currentProcess = proc;
        proc.on('close', function (code) {
            currentProcess = null;
            code === 0 ? resolve() : reject(new Error("\u547D\u4EE4\u9000\u51FA\u7801: ".concat(code)));
        });
        proc.on('error', function (err) {
            currentProcess = null;
            reject(err);
        });
    });
}
