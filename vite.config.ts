import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
   plugins: [react(), tailwindcss()],
   cacheDir: process.env.ELSE_VITE_CACHE ?? 'node_modules/.vite',
   resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
   server: {
      host: '127.0.0.1',
      port: Number(process.env.ELSE_WEB_PORT ?? 5173),
      strictPort: true,
      // Same-origin API in the browser; the API itself only listens on 127.0.0.1.
      proxy: { '/api': { target: `http://127.0.0.1:${process.env.ELSE_API_PORT ?? 5174}`, changeOrigin: false } },
   },
   preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
