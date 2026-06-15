import { IpcMain } from 'electron';
export interface SeparateOptions {
    outputInstrumental: boolean;
    outputVocal: boolean;
    format: 'mp3' | 'wav';
}
export declare function registerAudioSeparationHandlers(ipcMain: IpcMain): void;
