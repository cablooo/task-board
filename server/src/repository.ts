import type { Board, BoardStore } from '../../shared/service';
import type { Card, Column, Label, Member } from '../../shared/types';
import type { DB } from './db';

interface BoardRow {
  id: number;
  name: string;
  description: string;
  color: Board['color'];
  updated_at: string;
}
interface ColumnRow {
  id: number;
  board_id: number;
  title: string;
  wip_limit: number | null;
  is_done: number;
  position: number;
}
interface CardRow {
  id: number;
  board_id: number;
  column_id: number;
  title: string;
  description: string;
  priority: Card['priority'];
  due_date: string | null;
  assignee_id: number | null;
  label_ids: string;
  checklist: string;
  position: number;
  created_at: string;
  updated_at: string;
}

const toBoard = (r: BoardRow): Board => ({ id: r.id, name: r.name, description: r.description, color: r.color, updatedAt: r.updated_at });
const toColumn = (r: ColumnRow): Column => ({
  id: r.id,
  boardId: r.board_id,
  title: r.title,
  wipLimit: r.wip_limit,
  isDone: r.is_done === 1,
  position: r.position,
});
const toCard = (r: CardRow): Card => ({
  id: r.id,
  boardId: r.board_id,
  columnId: r.column_id,
  title: r.title,
  description: r.description,
  priority: r.priority,
  dueDate: r.due_date,
  assigneeId: r.assignee_id,
  labelIds: JSON.parse(r.label_ids),
  checklist: JSON.parse(r.checklist),
  position: r.position,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Builds `SET a = @a, b = @b` from a camelCase patch, mapping to snake_case columns. */
function setClause(patch: Record<string, unknown>, columns: Record<string, string>) {
  const keys = Object.keys(patch).filter((k) => k in columns && patch[k] !== undefined);
  return { sql: keys.map((k) => `${columns[k]} = @${k}`).join(', '), keys };
}

const BOARD_COLUMNS = { name: 'name', description: 'description', color: 'color', updatedAt: 'updated_at' };
const COLUMN_COLUMNS = { title: 'title', wipLimit: 'wip_limit', isDone: 'is_done', position: 'position' };
const CARD_COLUMNS = {
  columnId: 'column_id',
  title: 'title',
  description: 'description',
  priority: 'priority',
  dueDate: 'due_date',
  assigneeId: 'assignee_id',
  labelIds: 'label_ids',
  checklist: 'checklist',
  position: 'position',
  updatedAt: 'updated_at',
};

function update(db: DB, table: string, id: number, patch: Record<string, unknown>, columns: Record<string, string>) {
  const { sql } = setClause(patch, columns);
  if (!sql) return;
  db.prepare(`UPDATE ${table} SET ${sql} WHERE id = @id`).run({ ...patch, id });
}

/** SQLite implementation of the shared BoardStore interface. */
export function createStore(db: DB): BoardStore {
  return {
    transaction: (fn) => db.transaction(fn)(),

    listBoards: () => (db.prepare('SELECT * FROM boards').all() as BoardRow[]).map(toBoard),
    findBoard(id) {
      const r = db.prepare('SELECT * FROM boards WHERE id = ?').get(id) as BoardRow | undefined;
      return r && toBoard(r);
    },
    insertBoard(b) {
      const id = Number(db.prepare('INSERT INTO boards (name, description, color) VALUES (@name, @description, @color)').run(b).lastInsertRowid);
      return this.findBoard(id)!;
    },
    updateBoard: (id, patch) => update(db, 'boards', id, patch, BOARD_COLUMNS),
    deleteBoard: (id) => void db.prepare('DELETE FROM boards WHERE id = ?').run(id),

    listColumns: (boardId) =>
      (db.prepare('SELECT * FROM columns WHERE board_id = ? ORDER BY position').all(boardId) as ColumnRow[]).map(toColumn),
    findColumn(id) {
      const r = db.prepare('SELECT * FROM columns WHERE id = ?').get(id) as ColumnRow | undefined;
      return r && toColumn(r);
    },
    insertColumn(c) {
      const id = Number(
        db
          .prepare('INSERT INTO columns (board_id, title, wip_limit, is_done, position) VALUES (@boardId, @title, @wipLimit, @isDone, @position)')
          .run({ ...c, isDone: c.isDone ? 1 : 0 }).lastInsertRowid,
      );
      return this.findColumn(id)!;
    },
    updateColumn: (id, patch) =>
      update(db, 'columns', id, { ...patch, ...(patch.isDone !== undefined ? { isDone: patch.isDone ? 1 : 0 } : {}) }, COLUMN_COLUMNS),
    deleteColumn: (id) => void db.prepare('DELETE FROM columns WHERE id = ?').run(id),

    listCards: (boardId) =>
      (db.prepare('SELECT * FROM cards WHERE board_id = ? ORDER BY position').all(boardId) as CardRow[]).map(toCard),
    findCard(id) {
      const r = db.prepare('SELECT * FROM cards WHERE id = ?').get(id) as CardRow | undefined;
      return r && toCard(r);
    },
    insertCard(c) {
      const id = Number(
        db
          .prepare(
            `INSERT INTO cards (board_id, column_id, title, description, priority, due_date, assignee_id, label_ids, checklist, position)
             VALUES (@boardId, @columnId, @title, @description, @priority, @dueDate, @assigneeId, @labelIds, @checklist, @position)`,
          )
          .run({ ...c, labelIds: JSON.stringify(c.labelIds), checklist: JSON.stringify(c.checklist) }).lastInsertRowid,
      );
      return this.findCard(id)!;
    },
    updateCard: (id, patch) =>
      update(
        db,
        'cards',
        id,
        {
          ...patch,
          ...(patch.labelIds ? { labelIds: JSON.stringify(patch.labelIds) } : {}),
          ...(patch.checklist ? { checklist: JSON.stringify(patch.checklist) } : {}),
        },
        CARD_COLUMNS,
      ),
    deleteCard: (id) => void db.prepare('DELETE FROM cards WHERE id = ?').run(id),

    listMembers: () => db.prepare('SELECT * FROM members ORDER BY id').all() as Member[],
    listLabels: () => db.prepare('SELECT * FROM labels ORDER BY id').all() as Label[],
  };
}
