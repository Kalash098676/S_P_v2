import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173 },
  // Pre-bundle packages that are only imported on demand, so the dev server
  // does not reload the page the first time each one is used.
  optimizeDeps: {
    include: ['gsap', 'gsap/ScrollTrigger', 'lenis', 'three', '@react-three/fiber', '@react-three/postprocessing', 'leaflet', 'react-leaflet', 'recharts', 'canvas-confetti', 'qrcode', 'jsqr', 'socket.io-client', 'lottie-web/build/player/lottie_light'],
  },
  // three.js is only fetched by capable desktop browsers, after first paint.
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Libraries change rarely, so browsers keep them between deploys.
        manualChunks(id) {
          if (/node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/.test(id)) return 'react';
          if (/node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'motion';
          return undefined;
        },
      },
    },
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{js,jsx}'] },
});
