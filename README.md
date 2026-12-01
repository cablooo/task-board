# Tack: kanban boards with drag & drop

A Trello-style project board for small teams. You can drag cards between columns, reorder columns, set work-in-progress limits, and track checklists, due dates, labels and assignees. Everything is persisted through an Express REST API backed by SQLite.

**Live demo:** https://cablooo.github.io/task-board/

> The live demo is a static build. Its API runs in the browser on `localStorage` and uses the **same board service** as the server, so you can drag, edit and create boards and your changes survive a reload.

![Board view](docs/screenshots/board.png)

| Dragging a card | Card details |
| --- | --- |
| ![Dragging a card across columns](docs/screenshots/dragging.png) | ![Card dialog](docs/screenshots/card-dialog.png) |

## Features

- **Drag & drop** with [dnd-kit](https://dndkit.com): sort cards within a column, move them across columns (the target opens a gap as you hover), and reorder whole columns. Works with mouse, touch and **keyboard** (space to pick up, arrows to move).
- **Optimistic UI.** Moves and edits appear instantly. If the server rejects a change, the board resyncs from the API and shows a toast.
- **Cards** have a title, description, priority, due date (overdue, today and soon states), assignee, coloured labels and a checklist with a progress bar.
- **Columns**: rename by double-clicking, quick-add cards, optional **WIP limits** (the column turns red when exceeded), a "counts as done" flag for progress tracking, and delete (with its cards, after confirmation).
- **Boards overview** shows the completion percentage and overdue count per board, and you can create boards with default columns.
- **Filters** by text, assignee, label or overdue status. Drag & drop pauses while filtering so hidden cards can't be reordered by accident.

## How ordering works

Each column and card stores a fractional `position`. Dropping a card between two others gives it the **midpoint** of their positions, so a move is a **single-row update** instead of renumbering the whole column:

```
A(1024)  B(2048)  C(3072)      →  drop X between B and C  →  X.position = 2560
```

After many moves into the same gap the numbers would eventually run out of precision. When the gap drops below a threshold, `planMove` renumbers that one list and returns the rewritten rows. The client only sends `{ columnId, index }`, and the server computes positions inside a transaction. This logic lives in [`shared/ordering.ts`](shared/ordering.ts) and has unit tests.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, dnd-kit, React Router, lucide-react |
| Backend | Node.js, Express 5, better-sqlite3, Zod |
| Tooling | npm workspaces, tsx, ESLint, node:test, gh-pages |

## Getting started

Requires **Node.js 20.19+ or 22.12+**.

```bash
git clone https://github.com/cablooo/task-board.git
cd task-board
npm install
npm run dev
```

- App: http://localhost:5175
- API: http://localhost:4200

The SQLite database (`server/data/board.db`) is created and seeded with two sample boards on first run. `npm run seed` resets it. Configuration is optional; see `server/.env.example`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (watch mode) + Vite dev server |
| `npm run build` && `npm start` | Production build. Express serves the API and the app on port 4200. |
| `npm test` | Ordering maths, rebalancing, board/card CRUD, cross-column moves, validation, cascade deletes |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run deploy` | Build the static demo and publish to GitHub Pages |

## REST API

| Method | Endpoint | Body |
| --- | --- | --- |
| GET | `/api/boards` | List with card, done and overdue counts |
| POST | `/api/boards` | `{ name, description?, color? }`, created with default columns |
| GET / PATCH / DELETE | `/api/boards/:id` | Full board: columns, cards, members, labels |
| POST | `/api/boards/:id/columns` | `{ title, wipLimit?, isDone? }` |
| PATCH / DELETE | `/api/columns/:id` | |
| POST | `/api/columns/:id/move` | `{ index }` |
| POST | `/api/columns/:id/cards` | `{ title, ...fields }` |
| PATCH / DELETE | `/api/cards/:id` | Any of `title, description, priority, dueDate, assigneeId, labelIds, checklist` |
| POST | `/api/cards/:id/move` | `{ columnId?, index }` |

All request bodies are validated with Zod. Unknown fields are rejected, and so are references to members or labels that don't exist.

## Project structure

```
task-board/
├── shared/          # Types, ordering maths, BoardService (business rules), seed data
├── server/src/      # Express routes, SQLite schema + repository implementing BoardStore
└── client/src/
    ├── api/         # BoardApi interface: HTTP + in-browser demo implementations
    ├── board/       # Normalised state, useBoard (optimistic mutations), BoardCanvas (dnd-kit),
    │                #   ColumnView, CardTile, CardModal
    └── pages/       # Boards overview, BoardPage (header, filters)
```

## What I learned

- **Multi-container drag & drop is mostly state design.** Normalising the board into `cards` plus per-column `cardOrder` arrays made the dnd-kit handlers simple. `onDragOver` moves ids between arrays (so the gap appears live), `onDragEnd` finishes the reorder, and a snapshot taken at drag start makes cancel trivial.
- **Collision detection needs custom rules.** The default algorithms often pick the column instead of the card under the pointer. Columns now only collide with columns, and a card hovering over a populated column snaps to the closest card inside it.
- **Fractional indexing keeps writes small.** A move touches one row, and the rare rebalance is a pure, testable function.
- **Optimistic updates need a recovery path.** Rather than hand-writing an undo for every action, any failed request triggers a reload from the server, which is simple and always correct.
- **Filtering and reordering don't mix.** Reordering a filtered list leads to ambiguous indexes, so dragging is paused while filters are active and the UI says so.

## License

MIT. The team members, boards and tasks are fictional.
