import { IpcMain } from 'electron';
export interface WatermarkRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}
export declare function registerWatermarkHandlers(ipcMain: IpcMain): void;
