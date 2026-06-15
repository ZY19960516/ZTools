import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import electron from 'vite-plugin-electron';
import renderer from 'vite-plugin-electron-renderer';
import { resolve } from 'path';
export default defineConfig({
    plugins: [
        vue(),
        electron([
            {
                entry: 'electron/main.ts',
                vite: {
                    build: {
                        outDir: 'dist-electron',
                        rollupOptions: {
                            external: ['sharp', 'opencv-wasm', 'tesseract.js', 'pdfkit', 'adm-zip']
                        }
                    }
                }
            },
            {
                entry: 'electron/preload.ts',
                onstart: function (options) {
                    options.reload();
                }
            }
        ]),
        renderer({
            nodeIntegration: false
        })
    ],
    resolve: {
        alias: {
            '@': resolve(__dirname, 'src')
        }
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true
    }
});
