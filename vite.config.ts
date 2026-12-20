import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // Values already in process.env win over the .env file, so forget the ones we put there last time.
  // Otherwise editing .env while the server runs changes nothing.
  const ours: Record<string, string> = ((globalThis as any).__envFromFile ??= {});
  for (const key in ours) {
    if (process.env[key] === ours[key]) delete process.env[key];
    delete ours[key];
  }
  const outside = { ...process.env };
  const env = loadEnv(mode, process.cwd(), '');
  for (const key in env) if (!(key in outside)) ours[key] = env[key];
  // Ensure process.env is populated for the imported handler
  Object.assign(process.env, env);

  const isCapacitor = process.env.CAPACITOR_BUILD === 'true';

  return {
    base: isCapacitor ? '' : '/',  // Absolute paths for web (fixes MIME errors on nested routes), relative for Capacitor
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        // Optional: keep proxy if needed, though we are doing manual middleware
      }
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['logo.png', 'firebase-messaging-sw.js'],
        workbox: {
          // Include the self-hosted font so the app looks right offline
          globPatterns: ['**/*.{js,css,html,woff2}'],
          // Force the new SW to activate immediately (fixes stale cache on iPhone)
          skipWaiting: true,
          clientsClaim: true,
          // Import Firebase messaging into the PWA service worker
          importScripts: ['https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js'],
        },
        manifest: {
          name: 'Food-Hunt',
          short_name: 'FoodHunt',
          description: 'Campus food discovery and meal-splitting app',
          start_url: '/',
          theme_color: '#f97316',
          background_color: '#f97316',
          display: 'standalone',
          icons: [
            {
              src: 'icon-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'icon-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        }
      }),
      {
        name: 'api-middleware',
        configureServer(server) {
          // FoodieBot, push notifications and the menu scanner run the same code as the live
          // Cloudflare functions (server/*.js), so local and live can't drift apart
          const toRequest = async (req: any) => {
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(chunk);
            return new Request('http://localhost' + req.originalUrl, {
              method: req.method,
              headers: { Authorization: req.headers.authorization || '', 'Content-Type': 'application/json' },
              body: chunks.length ? Buffer.concat(chunks) : undefined,
            });
          };
          const send = async (res: any, answer: Response) => {
            res.statusCode = answer.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(await answer.text());
          };
          const routes: Record<string, () => Promise<(request: Request, env: any) => Promise<Response>>> = {
            '/api/chat': async () => (await import('./server/chat.js')).handleChat,
            '/api/send-push': async () => (await import('./server/sendPush.js')).handleSendPush,
            '/api/scan-menu': async () => (await import('./server/scanMenu.js')).handleScanMenu,
          };
          for (const [path, load] of Object.entries(routes)) {
            server.middlewares.use(path, async (req, res) => {
              try {
                await send(res, await (await load())(await toRequest(req), process.env));
              } catch (error) {
                console.error(`${path} failed:`, error);
                res.statusCode = 500;
                res.end(JSON.stringify({ error: 'Internal Server Error' }));
              }
            });
          }

          // /api/college-email/send and /verify run the same code as the live Cloudflare functions.
          // Without GMAIL_USER and GMAIL_APP_PASSWORD, the code is printed in this terminal instead of emailed.
          server.middlewares.use('/api/college-email', async (req, res) => {
            const { handleCollegeEmail } = await import('./server/collegeEmail.js');
            const { sendCode } = await import('./server/gmail.js');
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(chunk);
            const request = new Request('http://localhost' + req.url, {
              method: req.method,
              headers: { Authorization: req.headers.authorization || '' },
              body: chunks.length ? Buffer.concat(chunks) : undefined,
            });
            const answer = await handleCollegeEmail((req.url || '').slice(1), request, { ...process.env, SHOW_CODES: 'true' }, { mail: sendCode });
            res.statusCode = answer.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(await answer.text());
          });
        }
      }
    ],

    build: {
      // Explicitly target older Safari/iOS for iPhone compatibility
      target: ['es2020', 'safari13'],
      cssTarget: ['safari13'],
    },

    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
