/** Resets the database to fresh demo data: `npm run seed`. */
import fs from 'node:fs';
import { config } from './config';
import { openDatabase } from './db';

for (const suffix of ['', '-wal', '-shm']) fs.rmSync(config.dbPath + suffix, { force: true });
const db = openDatabase(config.dbPath);
const count = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
console.log(`Seeded ${config.dbPath}: ${count('boards')} boards, ${count('columns')} columns, ${count('cards')} cards.`);
db.close();
