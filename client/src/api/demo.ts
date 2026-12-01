/**
 * In-browser implementation of the board API for the static GitHub Pages build.
 * It runs the same shared BoardService as the server, over a localStorage-backed store.
 */
import { AppError } from '@shared/errors';
import { LABELS, MEMBERS, seedInto } from '@shared/seed';
import { createBoardService, type Board, type BoardStore } from '@shared/service';
import type { Card, Column } from '@shared/types';
import { ApiError, type BoardApi } from './types';

const STORE_KEY = 'tack.demo.v1';

interface DemoState {
  boards: Board[];
  columns: Column[];
  cards: Card[];
  nextId: number;
}

function initialState(): DemoState {
  const state: DemoState = { boards: [], columns: [], cards: [], nextId: 1 };
  const now = new Date().toISOString();
  seedInto({
    board: (b) => {
      const id = state.nextId++;
      state.boards.push({ ...b, id, updatedAt: now });
      return id;
    },
    column: (c) => {
      const id = state.nextId++;
      state.columns.push({ ...c, id });
      return id;
    },
    card: (c) => {
      state.cards.push({ ...c, id: state.nextId++, createdAt: now, updatedAt: now });
    },
  });
  return state;
}

let cache: DemoState | undefined;
function db(): DemoState {
  if (!cache) {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) cache = JSON.parse(raw) as DemoState;
    } catch {
      /* fall through to reseed */
    }
    cache ??= initialState();
    save();
  }
  return cache;
}
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(cache));

const store: BoardStore = {
  transaction(fn) {
    const snapshot = structuredClone(db());
    try {
      return fn();
    } catch (err) {
      cache = snapshot;
      throw err;
    }
  },
  listBoards: () => db().boards,
  findBoard: (id) => db().boards.find((b) => b.id === id),
  insertBoard(b) {
    const board = { ...b, id: db().nextId++, updatedAt: new Date().toISOString() };
    db().boards.push(board);
    return board;
  },
  updateBoard: (id, patch) => void Object.assign(db().boards.find((b) => b.id === id) ?? {}, patch),
  deleteBoard(id) {
    const s = db();
    s.boards = s.boards.filter((b) => b.id !== id);
    s.columns = s.columns.filter((c) => c.boardId !== id);
    s.cards = s.cards.filter((c) => c.boardId !== id);
  },
  listColumns: (boardId) => db().columns.filter((c) => c.boardId === boardId),
  findColumn: (id) => db().columns.find((c) => c.id === id),
  insertColumn(c) {
    const column = { ...c, id: db().nextId++ };
    db().columns.push(column);
    return column;
  },
  updateColumn: (id, patch) => void Object.assign(db().columns.find((c) => c.id === id) ?? {}, patch),
  deleteColumn(id) {
    db().columns = db().columns.filter((c) => c.id !== id);
  },
  listCards: (boardId) => db().cards.filter((c) => c.boardId === boardId),
  findCard: (id) => db().cards.find((c) => c.id === id),
  insertCard(c) {
    const now = new Date().toISOString();
    const card = { ...c, id: db().nextId++, createdAt: now, updatedAt: now };
    db().cards.push(card);
    return card;
  },
  updateCard: (id, patch) => void Object.assign(db().cards.find((c) => c.id === id) ?? {}, patch),
  deleteCard(id) {
    db().cards = db().cards.filter((c) => c.id !== id);
  },
  listMembers: () => MEMBERS,
  listLabels: () => LABELS,
};

const service = createBoardService(store);

async function run<T>(fn: () => T): Promise<T> {
  await new Promise((r) => setTimeout(r, 80 + Math.random() * 120));
  try {
    const result = fn();
    save();
    return structuredClone(result);
  } catch (err) {
    if (err instanceof AppError) throw new ApiError(err.status, err.code, err.message);
    throw err;
  }
}

export const demoApi: BoardApi = {
  listBoards: () => run(() => service.listBoards()),
  getBoard: (id) => run(() => service.getBoard(id)),
  createBoard: (input) => run(() => service.createBoard(input)),
  updateBoard: (id, patch) => run(() => service.updateBoard(id, patch)),
  deleteBoard: (id) => run(() => service.deleteBoard(id)),
  addColumn: (boardId, input) => run(() => service.addColumn(boardId, input)),
  updateColumn: (id, patch) => run(() => service.updateColumn(id, patch)),
  moveColumn: (id, index) => run(() => service.moveColumn(id, index)),
  deleteColumn: (id) => run(() => service.deleteColumn(id)),
  addCard: (columnId, input) => run(() => service.addCard(columnId, input)),
  updateCard: (id, patch) => run(() => service.updateCard(id, patch)),
  moveCard: (id, columnId, index) => run(() => service.moveCard(id, columnId, index)),
  deleteCard: (id) => run(() => service.deleteCard(id)),
};

export function resetDemoData() {
  localStorage.removeItem(STORE_KEY);
  location.reload();
}
