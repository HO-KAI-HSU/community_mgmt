import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Served by the backend's public-web nginx (same origin as /api/v1/public), so API calls
// use relative paths. In dev, /api goes to the APP API on 5229.
// Build output: set PUBLIC_WEB_DIST in the backend .env to this project's dist folder.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      // Shared with the back office (SignageDisplay).
      '@admin': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    fs: { allow: ['..'] },
    proxy: {
      '/api': { target: 'http://localhost:5229', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
