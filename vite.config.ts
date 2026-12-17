import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In production /api/geocode is a Vercel Function (api/geocode.ts). Locally the same path is proxied to Photon,
// so `npm run dev` and `npm run preview` behave like the deployed site.
const geocodeProxy = {
  '/api/geocode': {
    target: 'https://photon.komoot.io',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/geocode/, '/api/'),
    configure: (proxy: { on: (event: 'proxyReq', handler: (req: { removeHeader: (name: string) => void; setHeader: (name: string, value: string) => void }) => void) => void }) => {
      proxy.on('proxyReq', (req) => {
        req.removeHeader('origin');
        req.removeHeader('referer');
        req.setHeader('user-agent', 'autohelp-kg-dev/1.0 (+https://github.com/aaliimran/autohelp-kg)');
      });
    },
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: geocodeProxy },
  preview: { proxy: geocodeProxy },
});
