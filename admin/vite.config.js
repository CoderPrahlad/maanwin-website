import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/coder/' : '/',
  build: { cssCodeSplit: false },
  plugins: [react()],
  server: { fs:{allow:['.','../shared']}, port: 5174, proxy: { '/api': 'http://localhost:5000' } },
}));
