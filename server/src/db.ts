import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { LABELS, MEMBERS, seedInto } from '../../shared/seed';

export type DB = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS members (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  initials TEXT NOT NULL,
  color    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS labels (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS boards (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color       TEXT NOT NULL DEFAULT 'lemon',
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS columns (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  board_id  INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  title     TEXT    NOT NULL,
  wip_limit INTEGER,
  is_done   INTEGER NOT NULL DEFAULT 0,
  position  REAL    NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  board_id    INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  column_id   INTEGER NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
  title       TEXT    NOT NULL,
  description TEXT    NOT NULL DEFAULT '',
  priority    TEXT    NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  due_date    TEXT,
  assignee_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  label_ids   TEXT    NOT NULL DEFAULT '[]',   -- JSON number[]
  checklist   TEXT    NOT NULL DEFAULT '[]',   -- JSON ChecklistItem[]
  position    REAL    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS ix_columns_board ON columns (board_id, position);
CREATE INDEX IF NOT EXISTS ix_cards_column ON cards (column_id, position);
CREATE INDEX IF NOT EXISTS ix_cards_board ON cards (board_id);
`;

export function openDatabase(file: string, now = new Date()): DB {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM members').get() as { n: number };
  if (n === 0) seed(db, now);
  return db;
}

function seed(db: DB, now: Date) {
  db.transaction(() => {
    const member = db.prepare('INSERT INTO members (id, name, initials, color) VALUES (@id, @name, @initials, @color)');
    MEMBERS.forEach((m) => member.run(m));
    const label = db.prepare('INSERT INTO labels (id, name, color) VALUES (@id, @name, @color)');
    LABELS.forEach((l) => label.run(l));

    const board = db.prepare('INSERT INTO boards (name, description, color) VALUES (@name, @description, @color)');
    const column = db.prepare(
      'INSERT INTO columns (board_id, title, wip_limit, is_done, position) VALUES (@boardId, @title, @wipLimit, @isDone, @position)',
    );
    const card = db.prepare(
      `INSERT INTO cards (board_id, column_id, title, description, priority, due_date, assignee_id, label_ids, checklist, position)
       VALUES (@boardId, @columnId, @title, @description, @priority, @dueDate, @assigneeId, @labelIds, @checklist, @position)`,
    );
    seedInto(
      {
        board: (b) => Number(board.run(b).lastInsertRowid),
        column: (c) => Number(column.run({ ...c, isDone: c.isDone ? 1 : 0 }).lastInsertRowid),
        card: (c) => card.run({ ...c, labelIds: JSON.stringify(c.labelIds), checklist: JSON.stringify(c.checklist) }),
      },
      now,
    );
  })();
}
