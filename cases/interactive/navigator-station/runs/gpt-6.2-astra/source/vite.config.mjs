import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
export default defineConfig({base:'./',cacheDir:'.vite-cache',plugins:[viteSingleFile()],build:{outDir:'dist-wall',chunkSizeWarningLimit:2500}});
