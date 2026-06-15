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
import { dialog, desktopCapturer } from 'electron';
import { createWorker } from 'tesseract.js';
function isChinese(text) {
    var chineseChars = text.match(/[一-鿿]/g);
    return ((chineseChars === null || chineseChars === void 0 ? void 0 : chineseChars.length) || 0) > text.length * 0.3;
}
export function registerScreenshotHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('screenshot:capture', function () { return __awaiter(_this, void 0, void 0, function () {
        var sources;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, desktopCapturer.getSources({
                        types: ['screen'],
                        thumbnailSize: { width: 1920, height: 1080 }
                    })];
                case 1:
                    sources = _a.sent();
                    if (sources.length > 0) {
                        return [2 /*return*/, sources[0].thumbnail.toDataURL()];
                    }
                    return [2 /*return*/, null];
            }
        });
    }); });
    ipcMain.handle('screenshot:ocr', function (_event, imageData) { return __awaiter(_this, void 0, void 0, function () {
        var base64, buffer, worker, text, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    _a.trys.push([0, 4, , 5]);
                    base64 = imageData.replace(/^data:image\/\w+;base64,/, '');
                    buffer = Buffer.from(base64, 'base64');
                    return [4 /*yield*/, createWorker('chi_sim+eng')];
                case 1:
                    worker = _a.sent();
                    return [4 /*yield*/, worker.recognize(buffer)];
                case 2:
                    text = (_a.sent()).data.text;
                    return [4 /*yield*/, worker.terminate()];
                case 3:
                    _a.sent();
                    return [2 /*return*/, { success: true, text: text }];
                case 4:
                    error_1 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_1.message }];
                case 5: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.handle('screenshot:translate', function (_event, text, from, to) { return __awaiter(_this, void 0, void 0, function () {
        var net_1, sourceLang, targetLang, encodedText, url_1;
        return __generator(this, function (_a) {
            // 使用简单的本地翻译方案：调用系统内置的翻译能力
            // 由于完全离线翻译需要大模型（~500MB+），这里提供一个轻量级方案：
            // 通过 Electron net 模块调用免费翻译接口作为过渡
            try {
                net_1 = require('electron').net;
                sourceLang = from === 'auto' ? (isChinese(text) ? 'zh' : 'en') : from;
                targetLang = to;
                encodedText = encodeURIComponent(text);
                url_1 = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=".concat(sourceLang, "&tl=").concat(targetLang, "&dt=t&q=").concat(encodedText);
                return [2 /*return*/, new Promise(function (resolve) {
                        var request = net_1.request({
                            method: 'GET',
                            url: url_1,
                            useSessionCookies: false
                        });
                        request.setHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36');
                        var responseData = '';
                        request.on('response', function (response) {
                            response.on('data', function (chunk) {
                                responseData += chunk.toString();
                            });
                            response.on('end', function () {
                                try {
                                    var result = JSON.parse(responseData);
                                    var translated = result[0].map(function (item) { return item[0]; }).join('');
                                    resolve({ success: true, text: translated });
                                }
                                catch (_a) {
                                    resolve({ success: false, error: '翻译结果解析失败' });
                                }
                            });
                        });
                        request.on('error', function (error) {
                            resolve({ success: false, error: "\u7FFB\u8BD1\u8BF7\u6C42\u5931\u8D25: ".concat(error.message) });
                        });
                        request.end();
                    })];
            }
            catch (error) {
                return [2 /*return*/, { success: false, error: error.message }];
            }
            return [2 /*return*/];
        });
    }); });
    ipcMain.handle('app:select-file', function (_event, options) { return __awaiter(_this, void 0, void 0, function () {
        var result;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, dialog.showOpenDialog({
                        properties: __spreadArray(['openFile'], ((options === null || options === void 0 ? void 0 : options.multiple) ? ['multiSelections'] : []), true),
                        filters: (options === null || options === void 0 ? void 0 : options.filters) || []
                    })];
                case 1:
                    result = _a.sent();
                    return [2 /*return*/, result.canceled ? null : result.filePaths];
            }
        });
    }); });
    ipcMain.handle('app:select-directory', function () { return __awaiter(_this, void 0, void 0, function () {
        var result;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, dialog.showOpenDialog({
                        properties: ['openDirectory']
                    })];
                case 1:
                    result = _a.sent();
                    return [2 /*return*/, result.canceled ? null : result.filePaths[0]];
            }
        });
    }); });
    ipcMain.handle('app:show-save-dialog', function (_event, options) { return __awaiter(_this, void 0, void 0, function () {
        var result;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, dialog.showSaveDialog({
                        filters: (options === null || options === void 0 ? void 0 : options.filters) || [],
                        defaultPath: options === null || options === void 0 ? void 0 : options.defaultPath
                    })];
                case 1:
                    result = _a.sent();
                    return [2 /*return*/, result.canceled ? null : result.filePath];
            }
        });
    }); });
}
