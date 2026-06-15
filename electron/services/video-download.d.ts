import { IpcMain } from 'electron';
export interface VideoInfo {
    title: string;
    duration: number;
    thumbnail: string;
    formats: Array<{
        formatId: string;
        ext: string;
        resolution: string;
        filesize: number | null;
        vcodec: string;
        acodec: string;
        note: string;
    }>;
}
export declare function registerVideoDownloadHandlers(ipcMain: IpcMain): void;
