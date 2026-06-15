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
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, mkdtempSync, rmSync } from 'fs';
import { join, parse } from 'path';
export function registerDocConvertHandlers(ipcMain) {
    var _this = this;
    ipcMain.handle('doc:img-to-pdf', function (event, imagePaths, outputPath, options) { return __awaiter(_this, void 0, void 0, function () {
        var sender, sharp, PDFDocument, fs, doc, stream_1, total, i, metadata, imgWidth, imgHeight, pageWidth, pageHeight, scale, w, h, x, y, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 7, , 8]);
                    sharp = require('sharp');
                    PDFDocument = require('pdfkit');
                    fs = require('fs');
                    doc = new PDFDocument({ autoFirstPage: false });
                    stream_1 = fs.createWriteStream(outputPath);
                    doc.pipe(stream_1);
                    total = imagePaths.length;
                    i = 0;
                    _a.label = 2;
                case 2:
                    if (!(i < total)) return [3 /*break*/, 5];
                    sender.webContents.send('doc:progress', ((i + 1) / total) * 100, "\u5904\u7406\u7B2C ".concat(i + 1, "/").concat(total, " \u5F20\u56FE\u7247"));
                    return [4 /*yield*/, sharp(imagePaths[i]).metadata()];
                case 3:
                    metadata = _a.sent();
                    imgWidth = metadata.width || 595;
                    imgHeight = metadata.height || 842;
                    pageWidth = void 0, pageHeight = void 0;
                    if (options.pageSize === 'a4') {
                        pageWidth = 595.28;
                        pageHeight = 841.89;
                    }
                    else if (options.pageSize === 'a3') {
                        pageWidth = 841.89;
                        pageHeight = 1190.55;
                    }
                    else if (options.pageSize === 'letter') {
                        pageWidth = 612;
                        pageHeight = 792;
                    }
                    else {
                        pageWidth = imgWidth * 0.75;
                        pageHeight = imgHeight * 0.75;
                    }
                    doc.addPage({ size: [pageWidth, pageHeight] });
                    if (options.pageSize === 'auto') {
                        doc.image(imagePaths[i], 0, 0, { width: pageWidth, height: pageHeight });
                    }
                    else {
                        scale = Math.min(pageWidth / imgWidth, pageHeight / imgHeight);
                        w = imgWidth * scale;
                        h = imgHeight * scale;
                        x = (pageWidth - w) / 2;
                        y = (pageHeight - h) / 2;
                        doc.image(imagePaths[i], x, y, { width: w, height: h });
                    }
                    _a.label = 4;
                case 4:
                    i++;
                    return [3 /*break*/, 2];
                case 5:
                    doc.end();
                    return [4 /*yield*/, new Promise(function (resolve) { return stream_1.on('finish', resolve); })];
                case 6:
                    _a.sent();
                    return [2 /*return*/, { success: true, outputPath: outputPath }];
                case 7:
                    error_1 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_1.message }];
                case 8: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.handle('doc:pdf-to-img', function (event, pdfPath, outputDir, options) { return __awaiter(_this, void 0, void 0, function () {
        var sender, pdftoppmPath_1, parsed_1, ext_1, dpi_1, outputPrefix_1, outputFiles, error_2;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 3, , 4]);
                    if (!existsSync(outputDir)) {
                        mkdirSync(outputDir, { recursive: true });
                    }
                    pdftoppmPath_1 = getBinPath('pdftoppm');
                    parsed_1 = parse(pdfPath);
                    ext_1 = options.format || 'png';
                    dpi_1 = options.dpi || 150;
                    if (!existsSync(pdftoppmPath_1)) {
                        return [2 /*return*/, { success: false, error: '安装包缺少内置 PDF 转换引擎，请使用新版安装包重新安装' }];
                    }
                    outputPrefix_1 = join(outputDir, "".concat(parsed_1.name, "_\u7B2C"));
                    return [4 /*yield*/, new Promise(function (resolve, reject) {
                            var args = ['-r', dpi_1.toString()];
                            args.push(ext_1 === 'jpg' ? '-jpeg' : '-png');
                            args.push(pdfPath, outputPrefix_1);
                            var proc = spawn(pdftoppmPath_1, args);
                            var stderr = '';
                            proc.stderr.on('data', function (data) {
                                stderr += data.toString();
                            });
                            proc.on('close', function (code) {
                                if (code === 0)
                                    resolve();
                                else
                                    reject(new Error("\u8F6C\u6362\u5931\u8D25: ".concat(stderr.slice(-300) || "pdftoppm \u9000\u51FA\u7801: ".concat(code))));
                            });
                            proc.on('error', reject);
                        })
                        // 统计输出了多少页
                    ];
                case 2:
                    _a.sent();
                    outputFiles = readdirSync(outputDir).filter(function (f) { return f.startsWith("".concat(parsed_1.name, "_\u7B2C")) && f.endsWith(".".concat(ext_1)); });
                    sender.webContents.send('doc:progress', 100, '完成');
                    return [2 /*return*/, { success: true, pageCount: outputFiles.length }];
                case 3:
                    error_2 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_2.message }];
                case 4: return [2 /*return*/];
            }
        });
    }); });
    ipcMain.handle('doc:pdf-to-word', function (event, pdfPath, outputPath) { return __awaiter(_this, void 0, void 0, function () {
        var sender, createWorker, pdftoppmPath_2, tmpdir, tempDir_1, pages, pageCount, fullText, i, pageBuffer, worker, text, docxContent, error_3;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    sender = BrowserWindow.fromWebContents(event.sender);
                    if (!sender)
                        return [2 /*return*/, { success: false, error: '窗口已关闭' }];
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 9, , 10]);
                    createWorker = require('tesseract.js').createWorker;
                    pdftoppmPath_2 = getBinPath('pdftoppm');
                    if (!existsSync(pdftoppmPath_2)) {
                        return [2 /*return*/, { success: false, error: '安装包缺少内置 PDF 转换引擎，请使用新版安装包重新安装' }];
                    }
                    sender.webContents.send('doc:progress', 5, '读取PDF...');
                    tmpdir = require('os').tmpdir;
                    tempDir_1 = mkdtempSync(join(tmpdir(), 'media-toolbox-pdf-'));
                    return [4 /*yield*/, new Promise(function (resolve, reject) {
                            var proc = spawn(pdftoppmPath_2, [
                                '-r', '144',
                                '-png',
                                pdfPath,
                                join(tempDir_1, 'page')
                            ]);
                            var stderr = '';
                            proc.stderr.on('data', function (data) { stderr += data.toString(); });
                            proc.on('close', function (code) { return code === 0 ? resolve() : reject(new Error("PDF\u62C6\u9875\u5931\u8D25: ".concat(stderr.slice(-300) || "pdftoppm \u9000\u51FA\u7801: ".concat(code)))); });
                            proc.on('error', reject);
                        })];
                case 2:
                    _a.sent();
                    pages = readdirSync(tempDir_1).filter(function (f) { return f.endsWith('.png'); }).sort();
                    pageCount = pages.length;
                    if (pageCount === 0) {
                        rmSync(tempDir_1, { recursive: true, force: true });
                        return [2 /*return*/, { success: false, error: 'PDF解析失败，未能提取页面' }];
                    }
                    sender.webContents.send('doc:progress', 15, "\u5171 ".concat(pageCount, " \u9875\uFF0C\u5F00\u59CB\u8BC6\u522B..."));
                    fullText = '';
                    i = 0;
                    _a.label = 3;
                case 3:
                    if (!(i < pageCount)) return [3 /*break*/, 8];
                    sender.webContents.send('doc:progress', 15 + ((i + 1) / pageCount) * 75, "\u8BC6\u522B\u7B2C ".concat(i + 1, "/").concat(pageCount, " \u9875\u6587\u5B57"));
                    pageBuffer = readFileSync(join(tempDir_1, pages[i]));
                    return [4 /*yield*/, createWorker('chi_sim+eng')];
                case 4:
                    worker = _a.sent();
                    return [4 /*yield*/, worker.recognize(pageBuffer)];
                case 5:
                    text = (_a.sent()).data.text;
                    return [4 /*yield*/, worker.terminate()];
                case 6:
                    _a.sent();
                    fullText += text + '\n\n--- 第 ' + (i + 1) + ' 页 ---\n\n';
                    _a.label = 7;
                case 7:
                    i++;
                    return [3 /*break*/, 3];
                case 8:
                    rmSync(tempDir_1, { recursive: true, force: true });
                    sender.webContents.send('doc:progress', 95, '生成Word文档...');
                    docxContent = generateDocx(fullText);
                    writeFileSync(outputPath, docxContent);
                    return [2 /*return*/, { success: true, outputPath: outputPath }];
                case 9:
                    error_3 = _a.sent();
                    return [2 /*return*/, { success: false, error: error_3.message }];
                case 10: return [2 /*return*/];
            }
        });
    }); });
}
function generateDocx(text) {
    // 生成最简单的 docx（本质上是 zip 包含 XML）
    // 使用纯文本导出为替代方案（.docx 需要 archiver 库）
    // 这里先输出为带格式的纯文本，后续可集成 docx 库
    var AdmZip = require('adm-zip');
    var zip = new AdmZip();
    var contentTypes = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">\n  <Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>\n  <Default Extension=\"xml\" ContentType=\"application/xml\"/>\n  <Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>\n</Types>";
    var rels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\n  <Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>\n</Relationships>";
    var paragraphs = text.split('\n').map(function (line) {
        var escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return "<w:p><w:r><w:t xml:space=\"preserve\">".concat(escaped, "</w:t></w:r></w:p>");
    }).join('');
    var document = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">\n  <w:body>".concat(paragraphs, "</w:body>\n</w:document>");
    var wordRels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\n</Relationships>";
    zip.addFile('[Content_Types].xml', Buffer.from(contentTypes, 'utf-8'));
    zip.addFile('_rels/.rels', Buffer.from(rels, 'utf-8'));
    zip.addFile('word/document.xml', Buffer.from(document, 'utf-8'));
    zip.addFile('word/_rels/document.xml.rels', Buffer.from(wordRels, 'utf-8'));
    return zip.toBuffer();
}
