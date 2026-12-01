import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './createApp.js';

/** Raíz del repo (sirve con `tsx server/index.ts` y con `node server/dist/index.js`). */
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot =
  path.basename(serverDir) === 'dist' ? path.resolve(serverDir, '..', '..') : path.resolve(serverDir, '..');

dotenv.config({ path: path.join(projectRoot, '.env') });

const PORT = Number(process.env.PORT) || 3001;
const isProduction = process.env.NODE_ENV === 'production';

const contactRateLimit = Number(process.env.CONTACT_RATE_LIMIT) || 8;
const contactRateWindowMs = Number(process.env.CONTACT_RATE_WINDOW_MS) || 15 * 60 * 1000;

const app = createApp({ isProduction });

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] API running on port ${PORT} (0.0.0.0), NODE_ENV=${process.env.NODE_ENV ?? 'undefined'}`);
  console.log(
    `[server] Contact rate limit: ${contactRateLimit} req / ${Math.round(contactRateWindowMs / 60000)} min (in-memory, single instance)`,
  );
});