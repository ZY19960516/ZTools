import { writeFileSync, readFileSync } from 'fs';
export function registerAppCommonHandlers(ipcMain) {
    // 将 dataURL（如 data:image/png;base64,xxx）写入指定文件
    ipcMain.handle('app:save-dataurl', function (_event, dataUrl, filePath) {
        try {
            var base64 = dataUrl.replace(/^data:[^;]+;base64,/, '');
            writeFileSync(filePath, Buffer.from(base64, 'base64'));
            return { success: true, filePath: filePath };
        }
        catch (error) {
            return { success: false, error: error.message };
        }
    });
    // 将本地图片读为 dataURL（二维码中心 Logo 用）
    ipcMain.handle('app:read-image-dataurl', function (_event, filePath) {
        var _a;
        try {
            var ext = ((_a = filePath.split('.').pop()) === null || _a === void 0 ? void 0 : _a.toLowerCase()) || 'png';
            var mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : "image/".concat(ext);
            var buf = readFileSync(filePath);
            return { success: true, dataUrl: "data:".concat(mime, ";base64,").concat(buf.toString('base64')) };
        }
        catch (error) {
            return { success: false, error: error.message };
        }
    });
}
