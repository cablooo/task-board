export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const BOARD_COLORS = ['lemon', 'mint', 'sky', 'coral', 'lilac'] as const;
export type BoardColor = (typeof BOARD_COLORS)[number];

export interface Member {
  id: number;
  name: string;
  initials: string;
  color: string;
}

export interface Label {
  id: number;
  name: string;
  color: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface BoardSummary {
  id: number;
  name: string;
  description: string;
  color: BoardColor;
  cardCount: number;
  doneCount: number;
  overdueCount: number;
  updatedAt: string;
}

export interface Column {
  id: number;
  boardId: number;
  title: string;
  /** Max cards before the column is flagged as over its work-in-progress limit. */
  wipLimit: number | null;
  /** Columns marked as "done" count towards board completion. */
  isDone: boolean;
  position: number;
}

export interface Card {
  id: number;
  boardId: number;
  columnId: number;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
  assigneeId: number | null;
  labelIds: number[];
  checklist: ChecklistItem[];
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface BoardDetail {
  board: Omit<BoardSummary, 'cardCount' | 'doneCount' | 'overdueCount'>;
  columns: Column[];
  cards: Card[];
  members: Member[];
  labels: Label[];
}

export type CardPatch = Partial<
  Pick<Card, 'title' | 'description' | 'priority' | 'dueDate' | 'assigneeId' | 'labelIds' | 'checklist'>
>;

export interface BoardInput {
  name: string;
  description?: string;
  color?: BoardColor;
}

export interface ColumnInput {
  title: string;
  wipLimit?: number | null;
  isDone?: boolean;
}
