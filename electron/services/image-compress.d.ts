import { IpcMain } from 'electron';
export interface CompressOptions {
    quality: number;
    format?: string;
    outputDir?: string;
    suffix?: string;
    stripExif?: boolean;
}
export declare function registerImageCompressHandlers(ipcMain: IpcMain): void;
