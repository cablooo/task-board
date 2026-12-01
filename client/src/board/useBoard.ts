import type { BoardInput, CardPatch, ColumnInput } from '@shared/types';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '../api';
import { fromDetail, withCard, withColumn, withoutCard, withoutColumn, type BoardState } from './state';

/**
 * Loads a board and exposes optimistic mutations. The UI updates immediately; if the
 * server rejects a change, the board is reloaded from the source of truth and the
 * error is surfaced through `error`.
 */
export function useBoard(boardId: number) {
  const [state, setState] = useState<BoardState | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    return api.getBoard(boardId).then(
      (detail) => {
        setState(fromDetail(detail));
        setLoadError(null);
      },
      (err: unknown) => setLoadError(err),
    );
  }, [boardId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Runs a server call; on failure reports it and resyncs with the server. */
  const sync = useCallback(
    async <T,>(call: () => Promise<T>): Promise<T | undefined> => {
      try {
        return await call();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Something went wrong — changes were reverted.');
        await reload();
        return undefined;
      }
    },
    [reload],
  );

  const actions = {
    setState,

    async updateBoard(patch: Partial<BoardInput>) {
      setState((s) => s && { ...s, board: { ...s.board, ...patch } });
      await sync(() => api.updateBoard(boardId, patch));
    },

    async addColumn(input: ColumnInput) {
      const column = await sync(() => api.addColumn(boardId, input));
      if (column) setState((s) => s && withColumn(s, column));
    },

    async updateColumn(id: number, patch: Partial<ColumnInput>) {
      setState((s) => s && withColumn(s, { ...s.columns[id], ...patch }));
      await sync(() => api.updateColumn(id, patch));
    },

    async deleteColumn(id: number) {
      setState((s) => s && withoutColumn(s, id));
      await sync(() => api.deleteColumn(id));
    },

    /** Column order has already been updated locally by drag & drop. */
    async persistColumnMove(id: number, index: number) {
      await sync(() => api.moveColumn(id, index));
    },

    async addCard(columnId: number, title: string) {
      const card = await sync(() => api.addCard(columnId, { title }));
      if (card) setState((s) => s && withCard(s, card));
    },

    async updateCard(id: number, patch: CardPatch) {
      setState((s) => s && withCard(s, { ...s.cards[id], ...patch }));
      const saved = await sync(() => api.updateCard(id, patch));
      if (saved) setState((s) => s && withCard(s, saved));
    },

    async deleteCard(id: number) {
      setState((s) => s && withoutCard(s, id));
      await sync(() => api.deleteCard(id));
    },

    /** Card order has already been updated locally by drag & drop. */
    async persistCardMove(id: number, columnId: number, index: number) {
      setState((s) => s && { ...s, cards: { ...s.cards, [id]: { ...s.cards[id], columnId } } });
      await sync(() => api.moveCard(id, columnId, index));
    },

    /** Moves a card via the card dialog (no drag involved): `index` is its slot at the end of `columnId`. */
    async moveCardTo(id: number, columnId: number, index: number) {
      setState((prev) => {
        if (!prev) return prev;
        const order = Object.fromEntries(Object.entries(prev.cardOrder).map(([k, ids]) => [k, ids.filter((c) => c !== id)]));
        order[columnId] = [...(order[columnId] ?? []), id];
        return { ...prev, cardOrder: order, cards: { ...prev.cards, [id]: { ...prev.cards[id], columnId } } };
      });
      await sync(() => api.moveCard(id, columnId, index));
    },
  };

  return { state, loadError, error, clearError: () => setError(null), reload, ...actions };
}

export type BoardController = ReturnType<typeof useBoard>;
