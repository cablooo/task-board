import type { Board } from '@shared/service';
import type { BoardDetail, BoardInput, BoardSummary, Card, CardPatch, Column, ColumnInput } from '@shared/types';

/** The REST surface the UI uses — implemented over HTTP and, for the static demo, in the browser. */
export interface BoardApi {
  listBoards(): Promise<BoardSummary[]>;
  getBoard(id: number): Promise<BoardDetail>;
  createBoard(input: BoardInput): Promise<BoardDetail>;
  updateBoard(id: number, patch: Partial<BoardInput>): Promise<Board>;
  deleteBoard(id: number): Promise<void>;

  addColumn(boardId: number, input: ColumnInput): Promise<Column>;
  updateColumn(id: number, patch: Partial<ColumnInput>): Promise<Column>;
  moveColumn(id: number, index: number): Promise<Column>;
  deleteColumn(id: number): Promise<void>;

  addCard(columnId: number, input: { title: string } & CardPatch): Promise<Card>;
  updateCard(id: number, patch: CardPatch): Promise<Card>;
  moveCard(id: number, columnId: number, index: number): Promise<Card>;
  deleteCard(id: number): Promise<void>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ApiError';
  }
}
