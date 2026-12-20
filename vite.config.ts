import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function memoriaDevLifecyclePlugin(): Plugin {
  return {
    name: 'memoria-dev-lifecycle',
    configureServer(server) {
      server.middlewares.use('/__memoria/shutdown', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true }));
        setTimeout(() => {
          const pidFile = path.resolve(process.cwd(), '.memoria.pid');
          if (fs.existsSync(pidFile)) {
            try {
              fs.unlinkSync(pidFile);
            } catch {
              // ignore
            }
          }
          server.close(() => process.exit(0));
          setTimeout(() => process.exit(0), 250);
        }, 100);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), memoriaDevLifecyclePlugin()],
  clearScreen: false,
  build: {
    target: 'es2022',
    cssMinify: true,
  },
  server: {
    port: 5173,
    strictPort: true,
    host: process.env.TAURI_DEV_HOST || false,
  },
});
