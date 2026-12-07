import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    proxy: { '/api': { target: process.env.SPLITINVOICE_API || 'http://127.0.0.1:4317' } },
  },
});
