import { IpcMain } from 'electron';
export interface SuperResolutionOptions {
    inputPath: string;
    outputPath: string;
    scale: number;
    model: string;
    denoise: number;
    format: string;
    codec: string;
    interpolation?: {
        enabled: boolean;
        multiplier: number;
    };
}
export declare function registerSuperResolutionHandlers(ipcMain: IpcMain): void;
