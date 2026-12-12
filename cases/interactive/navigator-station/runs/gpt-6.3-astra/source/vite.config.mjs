import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
export default defineConfig({base:'./',cacheDir:'.cache/vite',plugins:[viteSingleFile()],build:{outDir:'dist-wall',chunkSizeWarningLimit:2000,assetsInlineLimit:1e8,target:'es2022'}});
