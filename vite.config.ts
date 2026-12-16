import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const host = process.env.TAURI_DEV_HOST;

function phdLocalSyncPlugin(): Plugin {
  const dataDir = path.resolve(process.cwd(), 'my-phd');
  const dataFile = path.join(dataDir, 'positions.json');

  return {
    name: 'phd-local-sync',
    configureServer(server) {
      server.middlewares.use('/api/sync/positions', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (!fs.existsSync(dataFile)) {
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({ exists: false, mtimeMs: 0, positions: [] })
              );
              return;
            }
            const stat = fs.statSync(dataFile);
            const raw = fs.readFileSync(dataFile, 'utf-8');
            const parsed = JSON.parse(raw);
            const positions = Array.isArray(parsed)
              ? parsed
              : Array.isArray(parsed?.positions)
                ? parsed.positions
                : [];
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                exists: true,
                mtimeMs: stat.mtimeMs,
                positions,
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: String(err) }));
          }
          return;
        }

        if (req.method === 'PUT') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const positions = Array.isArray(parsed)
                ? parsed
                : Array.isArray(parsed?.positions)
                  ? parsed.positions
                  : [];
              fs.mkdirSync(dataDir, { recursive: true });
              fs.writeFileSync(
                dataFile,
                JSON.stringify(positions, null, 2),
                'utf-8'
              );
              const stat = fs.statSync(dataFile);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, mtimeMs: stat.mtimeMs }));
            } catch (err) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), phdLocalSyncPlugin()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ['**/src-tauri/**', '**/my-phd/**'],
    },
  },
});
