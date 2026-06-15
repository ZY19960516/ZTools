export interface DownloadProgress {
    name: string;
    progress: number;
    stage: string;
    total: number;
    current: number;
}
interface DependencyInfo {
    name: string;
    label: string;
    url: string;
    filename: string;
    extractTo?: string;
    isArchive?: boolean;
}
export declare function checkMissingDependencies(): DependencyInfo[];
export declare function registerDependencyHandlers(ipcMain: Electron.IpcMain): void;
export {};
