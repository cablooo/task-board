import { createApp } from './app';
import { config } from './config';
import { openDatabase } from './db';

createApp(openDatabase(config.dbPath)).listen(config.port, () => {
  console.log(`Tack API listening on http://localhost:${config.port}`);
  console.log(`SQLite database: ${config.dbPath}`);
});
