import { join } from 'path';
import { app } from 'electron';
export function getBinPath(name) {
    var isDev = !app.isPackaged;
    var basePath = isDev
        ? join(app.getAppPath(), 'resources', 'bin')
        : join(process.resourcesPath, 'bin');
    var ext = process.platform === 'win32' ? '.exe' : '';
    return join(basePath, "".concat(name).concat(ext));
}
export function getModelPath(modelName) {
    var isDev = !app.isPackaged;
    var basePath = isDev
        ? join(app.getAppPath(), 'resources', 'models')
        : join(process.resourcesPath, 'models');
    return join(basePath, modelName);
}
