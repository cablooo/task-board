import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');

try {
  process.loadEnvFile(path.join(SERVER_ROOT, '.env'));
} catch {
  // No .env file: the defaults below are fine for local development.
}

export const config = {
  port: Number(process.env.PORT) || 4200,
  dbPath: path.resolve(SERVER_ROOT, process.env.DB_PATH || './data/board.db'),
  clientDist: path.resolve(SERVER_ROOT, '../client/dist'),
};
