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
import { join, parse } from 'path';
export function registerImageCompressHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('ic:compress', function (event, files, options) { return __awaiter(_this, void 0, void 0, function () {
        var sender, sharp, results, i, file, statSync, inputStat, parsed, outputExt, outputDir, suffix, outputPath, pipeline, outputStat, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }
                            // 动态导入 sharp
                        ];
                    sharp = require('sharp');
                    results = [];
                    i = 0;
                    _a.label = 1;
                case 1:
                    if (!(i < files.length)) return [3 /*break*/, 6];
                    sender.webContents.send('ic:progress', i + 1, files.length);
                    file = files[i];
                    _a.label = 2;
                case 2:
                    _a.trys.push([2, 4, , 5]);
                    statSync = require('fs').statSync;
                    inputStat = statSync(file);
                    parsed = parse(file);
                    outputExt = options.format || parsed.ext.replace('.', '');
                    outputDir = options.outputDir || parsed.dir;
                    suffix = options.suffix || '_compressed';
                    outputPath = join(outputDir, "".concat(parsed.name).concat(suffix, ".").concat(outputExt));
                    pipeline = sharp(file);
                    if (options.stripExif) {
                        pipeline = pipeline.rotate(); // 先应用 EXIF 旋转再去掉 metadata
                    }
                    switch (outputExt.toLowerCase()) {
                        case 'jpeg':
                        case 'jpg':
                            pipeline = pipeline.jpeg({ quality: options.quality, mozjpeg: true });
                            break;
                        case 'png':
                            pipeline = pipeline.png({ quality: options.quality, compressionLevel: Math.floor((100 - options.quality) / 10) });
                            break;
                        case 'webp':
                            pipeline = pipeline.webp({ quality: options.quality });
                            break;
                        default:
                            pipeline = pipeline.jpeg({ quality: options.quality });
                    }
                    return [4 /*yield*/, pipeline.toFile(outputPath)];
                case 3:
                    _a.sent();
                    outputStat = statSync(outputPath);
                    results.push({
                        input: file,
                        output: outputPath,
                        inputSize: inputStat.size,
                        outputSize: outputStat.size,
                        success: true
                    });
                    return [3 /*break*/, 5];
                case 4:
                    error_1 = _a.sent();
                    results.push({
                        input: file,
                        output: '',
                        inputSize: 0,
                        outputSize: 0,
                        success: false,
                        error: error_1.message
                    });
                    return [3 /*break*/, 5];
                case 5:
                    i++;
                    return [3 /*break*/, 1];
                case 6: return [2 /*return*/, { success: true, results: results }];
            }
        });
    }); });
}
