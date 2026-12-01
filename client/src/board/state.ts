import type { Board } from '@shared/service';
import type { BoardDetail, Card, Column, Label, Member } from '@shared/types';

/** Normalised board state: lookups by id plus explicit ordering arrays that drag & drop rewrites. */
export interface BoardState {
  board: Board;
  columns: Record<number, Column>;
  columnOrder: number[];
  cards: Record<number, Card>;
  /** columnId → ordered card ids */
  cardOrder: Record<number, number[]>;
  members: Member[];
  labels: Label[];
}

export function fromDetail(detail: BoardDetail): BoardState {
  const columns = Object.fromEntries(detail.columns.map((c) => [c.id, c]));
  const cardOrder: Record<number, number[]> = Object.fromEntries(detail.columns.map((c) => [c.id, [] as number[]]));
  for (const card of [...detail.cards].sort((a, b) => a.position - b.position)) {
    (cardOrder[card.columnId] ??= []).push(card.id);
  }
  return {
    board: detail.board,
    columns,
    columnOrder: [...detail.columns].sort((a, b) => a.position - b.position).map((c) => c.id),
    cards: Object.fromEntries(detail.cards.map((c) => [c.id, c])),
    cardOrder,
    members: detail.members,
    labels: detail.labels,
  };
}

export function findColumnOf(state: BoardState, cardId: number): number | undefined {
  for (const [colId, ids] of Object.entries(state.cardOrder)) {
    if (ids.includes(cardId)) return Number(colId);
  }
  return undefined;
}

export function withCard(state: BoardState, card: Card): BoardState {
  const order = { ...state.cardOrder };
  const current = findColumnOf(state, card.id);
  if (current === undefined) order[card.columnId] = [...(order[card.columnId] ?? []), card.id];
  return { ...state, cards: { ...state.cards, [card.id]: card }, cardOrder: order };
}

export function withoutCard(state: BoardState, cardId: number): BoardState {
  const cards = { ...state.cards };
  delete cards[cardId];
  const cardOrder = Object.fromEntries(Object.entries(state.cardOrder).map(([k, ids]) => [k, ids.filter((id) => id !== cardId)]));
  return { ...state, cards, cardOrder };
}

export function withColumn(state: BoardState, column: Column): BoardState {
  const isNew = !state.columns[column.id];
  return {
    ...state,
    columns: { ...state.columns, [column.id]: column },
    columnOrder: isNew ? [...state.columnOrder, column.id] : state.columnOrder,
    cardOrder: isNew ? { ...state.cardOrder, [column.id]: [] } : state.cardOrder,
  };
}

export function withoutColumn(state: BoardState, columnId: number): BoardState {
  const columns = { ...state.columns };
  delete columns[columnId];
  const cardOrder = { ...state.cardOrder };
  const removedCards = cardOrder[columnId] ?? [];
  delete cardOrder[columnId];
  const cards = { ...state.cards };
  removedCards.forEach((id) => delete cards[id]);
  return { ...state, columns, cards, cardOrder, columnOrder: state.columnOrder.filter((id) => id !== columnId) };
}

/* ---------- filters ---------- */

export interface Filters {
  q: string;
  assigneeIds: number[];
  labelIds: number[];
  onlyOverdue: boolean;
}

export const NO_FILTERS: Filters = { q: '', assigneeIds: [], labelIds: [], onlyOverdue: false };

export const isFiltering = (f: Filters) => !!f.q.trim() || f.assigneeIds.length > 0 || f.labelIds.length > 0 || f.onlyOverdue;

export function todayKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function matches(card: Card, f: Filters, isDoneColumn: boolean): boolean {
  const q = f.q.trim().toLowerCase();
  if (q && !card.title.toLowerCase().includes(q) && !card.description.toLowerCase().includes(q)) return false;
  if (f.assigneeIds.length && (card.assigneeId === null || !f.assigneeIds.includes(card.assigneeId))) return false;
  if (f.labelIds.length && !f.labelIds.some((id) => card.labelIds.includes(id))) return false;
  if (f.onlyOverdue && (isDoneColumn || !card.dueDate || card.dueDate >= todayKey())) return false;
  return true;
}
