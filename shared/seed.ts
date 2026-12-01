import type { BoardColor, ChecklistItem, Label, Member, Priority } from './types';

/** Fictional team and boards used to seed both SQLite and the in-browser demo. */

export const MEMBERS: Member[] = [
  { id: 1, name: 'Noor Al-Saud', initials: 'NS', color: '#7cc4ff' },
  { id: 2, name: 'Omar Haddad', initials: 'OH', color: '#ffe14d' },
  { id: 3, name: 'Lina Park', initials: 'LP', color: '#7ce0b5' },
  { id: 4, name: 'Sam Rivera', initials: 'SR', color: '#ff9b8a' },
  { id: 5, name: 'Yara Nasser', initials: 'YN', color: '#c9a7ff' },
];

export const LABELS: Label[] = [
  { id: 1, name: 'Frontend', color: '#7cc4ff' },
  { id: 2, name: 'Backend', color: '#7ce0b5' },
  { id: 3, name: 'Design', color: '#c9a7ff' },
  { id: 4, name: 'Bug', color: '#ff7a6b' },
  { id: 5, name: 'Research', color: '#ffe14d' },
  { id: 6, name: 'DevOps', color: '#ffb86b' },
];

interface SeedCard {
  title: string;
  description?: string;
  priority?: Priority;
  /** Days from today; negative = overdue. */
  due?: number;
  assignee?: number;
  labels?: number[];
  checklist?: [string, boolean][];
}

export interface SeedBoard {
  name: string;
  description: string;
  color: BoardColor;
  columns: { title: string; wipLimit?: number; isDone?: boolean; cards: SeedCard[] }[];
}

export const SEED_BOARDS: SeedBoard[] = [
  {
    name: 'Website relaunch',
    description: 'New marketing site: content, design system and launch checklist.',
    color: 'lemon',
    columns: [
      {
        title: 'Backlog',
        cards: [
          { title: 'Write case study for the Riyadh Metro project', labels: [5], priority: 'low', assignee: 5 },
          { title: 'Add Arabic version of the pricing page', labels: [1, 3], priority: 'medium', due: 14 },
          { title: 'Evaluate headless CMS options', description: 'Compare Sanity, Strapi and Payload on cost, editor UX and i18n support.', labels: [5, 2], assignee: 2, checklist: [['Sanity trial', true], ['Strapi trial', false], ['Payload trial', false]] },
        ],
      },
      {
        title: 'To do',
        cards: [
          { title: 'Hero section copy — final version', priority: 'high', due: 2, assignee: 5, labels: [3] },
          { title: 'Set up preview deployments for PRs', labels: [6], assignee: 4, priority: 'medium', due: 5 },
          { title: 'Cookie consent banner', labels: [1], priority: 'low', due: 9 },
          { title: 'Fix: contact form accepts empty email', labels: [4, 2], priority: 'urgent', due: -1, assignee: 2 },
        ],
      },
      {
        title: 'In progress',
        wipLimit: 3,
        cards: [
          {
            title: 'Build component library in Storybook',
            description: 'Buttons, inputs, cards and navigation — documented with usage notes.',
            labels: [1, 3],
            assignee: 1,
            priority: 'high',
            due: 3,
            checklist: [['Buttons', true], ['Inputs', true], ['Cards', false], ['Navigation', false]],
          },
          { title: 'Migrate blog posts from WordPress', labels: [2], assignee: 2, priority: 'medium', due: -2, checklist: [['Export XML', true], ['Map fields', true], ['Import 120 posts', false]] },
          { title: 'Lighthouse performance pass', labels: [1, 6], assignee: 4, priority: 'medium', due: 6 },
        ],
      },
      {
        title: 'Review',
        cards: [{ title: 'New logo usage guidelines', labels: [3], assignee: 5, priority: 'medium', due: 1 }],
      },
      {
        title: 'Done',
        isDone: true,
        cards: [
          { title: 'Kick-off workshop with marketing', labels: [5], assignee: 3, priority: 'low' },
          { title: 'Domain and DNS moved to Cloudflare', labels: [6], assignee: 4, priority: 'high' },
          { title: 'Sitemap and page inventory', labels: [5, 3], assignee: 3, priority: 'medium' },
        ],
      },
    ],
  },
  {
    name: 'Mobile app v2',
    description: 'Offline mode, push notifications and the new onboarding flow.',
    color: 'sky',
    columns: [
      {
        title: 'To do',
        cards: [
          { title: 'Design onboarding screens (3 steps)', labels: [3], assignee: 5, priority: 'high', due: 4 },
          { title: 'Push notification permissions flow', labels: [1], assignee: 1, priority: 'medium', due: 8 },
          { title: 'Crash on Android 12 when rotating camera view', labels: [4], priority: 'urgent', due: 0, assignee: 3 },
        ],
      },
      {
        title: 'In progress',
        wipLimit: 2,
        cards: [
          { title: 'Offline sync queue', description: 'Queue writes while offline and replay them with conflict detection.', labels: [2], assignee: 2, priority: 'high', due: 10, checklist: [['Queue storage', true], ['Retry with backoff', false], ['Conflict UI', false]] },
          { title: 'Upgrade to React Native 0.80', labels: [6, 1], assignee: 4, priority: 'medium', due: -3 },
        ],
      },
      { title: 'QA', cards: [{ title: 'Dark mode colour audit', labels: [3, 1], assignee: 5, priority: 'low', due: 2 }] },
      {
        title: 'Shipped',
        isDone: true,
        cards: [
          { title: 'Biometric login', labels: [1, 2], assignee: 1, priority: 'high' },
          { title: 'Analytics events v2', labels: [2], assignee: 3, priority: 'medium' },
        ],
      },
    ],
  },
];

export function seedChecklist(items: [string, boolean][] = []): ChecklistItem[] {
  return items.map(([text, done], i) => ({ id: `c${i + 1}`, text, done }));
}

export function dueDateFromOffset(days: number | undefined, now = new Date()): string | null {
  if (days === undefined) return null;
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Writes the seed boards through any BoardStore-like inserter. */
export function seedInto(
  insert: {
    board: (b: { name: string; description: string; color: BoardColor }) => number;
    column: (c: { boardId: number; title: string; wipLimit: number | null; isDone: boolean; position: number }) => number;
    card: (c: {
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
    }) => void;
  },
  now = new Date(),
) {
  for (const b of SEED_BOARDS) {
    const boardId = insert.board({ name: b.name, description: b.description, color: b.color });
    b.columns.forEach((col, ci) => {
      const columnId = insert.column({
        boardId,
        title: col.title,
        wipLimit: col.wipLimit ?? null,
        isDone: col.isDone ?? false,
        position: (ci + 1) * 1024,
      });
      col.cards.forEach((card, i) =>
        insert.card({
          boardId,
          columnId,
          title: card.title,
          description: card.description ?? '',
          priority: card.priority ?? 'medium',
          dueDate: dueDateFromOffset(card.due, now),
          assigneeId: card.assignee ?? null,
          labelIds: card.labels ?? [],
          checklist: seedChecklist(card.checklist),
          position: (i + 1) * 1024,
        }),
      );
    });
  }
}
