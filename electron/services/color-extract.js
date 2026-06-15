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
import { readFileSync } from 'fs';
export function registerColorExtractHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('color:extract-from-image', function (_event_1, filePath_1) {
        var args_1 = [];
        for (var _i = 2; _i < arguments.length; _i++) {
            args_1[_i - 2] = arguments[_i];
        }
        return __awaiter(_this, __spreadArray([_event_1, filePath_1], args_1, true), void 0, function (_event, filePath, count) {
            var sharp, _a, data, info, channels, buckets, i, r, g, b, key, bucket, sorted, colors, error_1;
            if (count === void 0) { count = 6; }
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        _b.trys.push([0, 2, , 3]);
                        sharp = require('sharp');
                        return [4 /*yield*/, sharp(readFileSync(filePath))
                                .resize(64, 64, { fit: 'inside' })
                                .raw()
                                .toBuffer({ resolveWithObject: true })];
                    case 1:
                        _a = _b.sent(), data = _a.data, info = _a.info;
                        channels = info.channels;
                        buckets = new Map();
                        for (i = 0; i < data.length; i += channels) {
                            r = data[i], g = data[i + 1], b = data[i + 2];
                            key = "".concat(r >> 5, "-").concat(g >> 5, "-").concat(b >> 5);
                            bucket = buckets.get(key);
                            if (bucket) {
                                bucket.r += r;
                                bucket.g += g;
                                bucket.b += b;
                                bucket.count++;
                            }
                            else {
                                buckets.set(key, { r: r, g: g, b: b, count: 1 });
                            }
                        }
                        sorted = Array.from(buckets.values()).sort(function (a, b) { return b.count - a.count; }).slice(0, count);
                        colors = sorted.map(function (bk) {
                            var r = Math.round(bk.r / bk.count);
                            var g = Math.round(bk.g / bk.count);
                            var b = Math.round(bk.b / bk.count);
                            var to2 = function (n) { return n.toString(16).padStart(2, '0').toUpperCase(); };
                            return "#".concat(to2(r)).concat(to2(g)).concat(to2(b));
                        });
                        return [2 /*return*/, { success: true, colors: colors }];
                    case 2:
                        error_1 = _b.sent();
                        return [2 /*return*/, { success: false, error: error_1.message }];
                    case 3: return [2 /*return*/];
                }
            });
        });
    });
}
