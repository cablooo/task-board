import { AppError } from './errors';
import { byPosition, nextPosition, planMove } from './ordering';
import type {
  BoardDetail,
  BoardInput,
  BoardSummary,
  Card,
  CardPatch,
  Column,
  ColumnInput,
  Label,
  Member,
} from './types';

export type Board = BoardDetail['board'];

/** Persistence the board rules need. SQLite (server) and localStorage (demo) both implement it. */
export interface BoardStore {
  transaction<T>(fn: () => T): T;
  listBoards(): Board[];
  findBoard(id: number): Board | undefined;
  insertBoard(board: Omit<Board, 'id' | 'updatedAt'>): Board;
  updateBoard(id: number, patch: Partial<Omit<Board, 'id'>>): void;
  deleteBoard(id: number): void;

  listColumns(boardId: number): Column[];
  findColumn(id: number): Column | undefined;
  insertColumn(column: Omit<Column, 'id'>): Column;
  updateColumn(id: number, patch: Partial<Omit<Column, 'id' | 'boardId'>>): void;
  deleteColumn(id: number): void;

  listCards(boardId: number): Card[];
  findCard(id: number): Card | undefined;
  insertCard(card: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>): Card;
  updateCard(id: number, patch: Partial<Omit<Card, 'id' | 'boardId' | 'createdAt'>>): void;
  deleteCard(id: number): void;

  listMembers(): Member[];
  listLabels(): Label[];
}

export const DEFAULT_COLUMNS: ColumnInput[] = [
  { title: 'Backlog' },
  { title: 'To do' },
  { title: 'In progress', wipLimit: 3 },
  { title: 'Done', isDone: true },
];

const todayKey = (now: Date) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export function createBoardService(store: BoardStore, now: () => Date = () => new Date()) {
  const touch = (boardId: number) => store.updateBoard(boardId, { updatedAt: new Date().toISOString() });

  function requireBoard(id: number) {
    const board = store.findBoard(id);
    if (!board) throw new AppError(404, 'board_not_found', 'Board not found.');
    return board;
  }
  function requireColumn(id: number) {
    const column = store.findColumn(id);
    if (!column) throw new AppError(404, 'column_not_found', 'Column not found.');
    return column;
  }
  function requireCard(id: number) {
    const card = store.findCard(id);
    if (!card) throw new AppError(404, 'card_not_found', 'Card not found.');
    return card;
  }

  function validateRefs(patch: CardPatch) {
    if (patch.assigneeId != null && !store.listMembers().some((m) => m.id === patch.assigneeId)) {
      throw new AppError(400, 'unknown_member', 'That team member doesn’t exist.');
    }
    if (patch.labelIds) {
      const known = new Set(store.listLabels().map((l) => l.id));
      if (patch.labelIds.some((id) => !known.has(id))) throw new AppError(400, 'unknown_label', 'Unknown label.');
    }
  }

  const service = {
    listBoards(): BoardSummary[] {
      const today = todayKey(now());
      return store
        .listBoards()
        .map((b) => {
          const doneColumns = new Set(store.listColumns(b.id).filter((c) => c.isDone).map((c) => c.id));
          const cards = store.listCards(b.id);
          return {
            ...b,
            cardCount: cards.length,
            doneCount: cards.filter((c) => doneColumns.has(c.columnId)).length,
            overdueCount: cards.filter((c) => c.dueDate && c.dueDate < today && !doneColumns.has(c.columnId)).length,
          };
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    getBoard(id: number): BoardDetail {
      return {
        board: requireBoard(id),
        columns: store.listColumns(id).sort(byPosition),
        cards: store.listCards(id).sort(byPosition),
        members: store.listMembers(),
        labels: store.listLabels(),
      };
    },

    createBoard(input: BoardInput): BoardDetail {
      const board = store.transaction(() => {
        const created = store.insertBoard({
          name: input.name.trim(),
          description: input.description?.trim() ?? '',
          color: input.color ?? 'lemon',
        });
        DEFAULT_COLUMNS.forEach((c, i) =>
          store.insertColumn({
            boardId: created.id,
            title: c.title,
            wipLimit: c.wipLimit ?? null,
            isDone: c.isDone ?? false,
            position: (i + 1) * 1024,
          }),
        );
        return created;
      });
      return service.getBoard(board.id);
    },

    updateBoard(id: number, patch: Partial<BoardInput>) {
      requireBoard(id);
      store.updateBoard(id, { ...patch, updatedAt: new Date().toISOString() });
      return requireBoard(id);
    },

    deleteBoard(id: number) {
      requireBoard(id);
      store.deleteBoard(id);
    },

    addColumn(boardId: number, input: ColumnInput): Column {
      requireBoard(boardId);
      const column = store.insertColumn({
        boardId,
        title: input.title.trim(),
        wipLimit: input.wipLimit ?? null,
        isDone: input.isDone ?? false,
        position: nextPosition(store.listColumns(boardId)),
      });
      touch(boardId);
      return column;
    },

    updateColumn(id: number, patch: Partial<ColumnInput>): Column {
      const column = requireColumn(id);
      store.updateColumn(id, { ...patch, ...(patch.title !== undefined ? { title: patch.title.trim() } : {}) });
      touch(column.boardId);
      return requireColumn(id);
    },

    moveColumn(id: number, index: number): Column {
      const column = requireColumn(id);
      return store.transaction(() => {
        const siblings = store.listColumns(column.boardId).filter((c) => c.id !== id).sort(byPosition);
        const plan = planMove(siblings, index);
        plan.rebalanced.forEach((r) => store.updateColumn(r.id, { position: r.position }));
        store.updateColumn(id, { position: plan.position });
        touch(column.boardId);
        return requireColumn(id);
      });
    },

    /** Deleting a column deletes its cards too (the UI asks for confirmation). */
    deleteColumn(id: number) {
      const column = requireColumn(id);
      store.transaction(() => {
        store.listCards(column.boardId).filter((c) => c.columnId === id).forEach((c) => store.deleteCard(c.id));
        store.deleteColumn(id);
        touch(column.boardId);
      });
    },

    addCard(columnId: number, input: { title: string } & CardPatch): Card {
      const column = requireColumn(columnId);
      validateRefs(input);
      const siblings = store.listCards(column.boardId).filter((c) => c.columnId === columnId);
      const card = store.insertCard({
        boardId: column.boardId,
        columnId,
        title: input.title.trim(),
        description: input.description ?? '',
        priority: input.priority ?? 'medium',
        dueDate: input.dueDate ?? null,
        assigneeId: input.assigneeId ?? null,
        labelIds: input.labelIds ?? [],
        checklist: input.checklist ?? [],
        position: nextPosition(siblings),
      });
      touch(column.boardId);
      return card;
    },

    updateCard(id: number, patch: CardPatch): Card {
      const card = requireCard(id);
      validateRefs(patch);
      store.updateCard(id, {
        ...patch,
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        updatedAt: new Date().toISOString(),
      });
      touch(card.boardId);
      return requireCard(id);
    },

    /** Moves a card to `index` within `columnId` (which may be its current column). */
    moveCard(id: number, columnId: number, index: number): Card {
      const card = requireCard(id);
      const column = requireColumn(columnId);
      if (column.boardId !== card.boardId) throw new AppError(400, 'wrong_board', 'Cards can only move within their board.');
      return store.transaction(() => {
        const siblings = store
          .listCards(card.boardId)
          .filter((c) => c.columnId === columnId && c.id !== id)
          .sort(byPosition);
        const plan = planMove(siblings, index);
        plan.rebalanced.forEach((r) => store.updateCard(r.id, { position: r.position }));
        store.updateCard(id, { columnId, position: plan.position, updatedAt: new Date().toISOString() });
        touch(card.boardId);
        return requireCard(id);
      });
    },

    getCardColumn(id: number): number {
      return requireCard(id).columnId;
    },

    deleteCard(id: number) {
      const card = requireCard(id);
      store.deleteCard(id);
      touch(card.boardId);
    },
  };
  return service;
}

export type BoardService = ReturnType<typeof createBoardService>;
