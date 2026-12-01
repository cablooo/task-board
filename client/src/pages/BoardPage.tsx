import { ArrowLeft, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BoardCanvas } from '../board/BoardCanvas';
import { CardModal } from '../board/CardModal';
import { isFiltering, NO_FILTERS, todayKey, type BoardState, type Filters } from '../board/state';
import { useBoard } from '../board/useBoard';
import { Logo } from '../components/Layout';
import { Avatar, LabelChip, Spinner } from '../components/ui';
import { COLOR_BG } from '../lib/colors';
import { cx } from '../lib/cx';

export default function BoardPage() {
  const boardId = Number(useParams().id);
  const controller = useBoard(boardId);
  const { state, loadError, error, clearError } = controller;
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [openCardId, setOpenCardId] = useState<number | null>(null);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 5000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <p className="font-display text-4xl font-extrabold">Board not found</p>
        <Link to="/" className="mt-6 inline-block font-semibold underline">
          Back to boards
        </Link>
      </div>
    );
  }
  if (!state) return <Spinner />;

  const openCard = openCardId !== null ? state.cards[openCardId] : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 pt-5 pb-4 lg:px-8">
        <Link to="/" aria-label="All boards" className="grid size-9 place-items-center rounded-lg border-2 border-ink bg-paper shadow-brut-sm hover:bg-canvas">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="hidden sm:block">
          <Logo />
        </div>
        <span className="hidden h-8 w-0.5 bg-ink/20 sm:block" />
        <div className="flex min-w-0 items-center gap-3">
          <span className={cx('size-5 shrink-0 rounded-md border-2 border-ink', COLOR_BG[state.board.color])} />
          <BoardTitle name={state.board.name} onSave={(name) => controller.updateBoard({ name })} />
        </div>
        <BoardStats state={state} />
      </header>

      <Toolbar state={state} filters={filters} setFilters={setFilters} />

      <div className="min-h-0 flex-1">
        <BoardCanvas controller={controller} state={state} filters={filters} onOpenCard={setOpenCardId} />
      </div>

      {openCard && <CardModal key={openCard.id} card={openCard} state={state} controller={controller} onClose={() => setOpenCardId(null)} />}

      {error && (
        <div role="alert" className="animate-pop fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border-2 border-ink bg-coral px-4 py-3 font-semibold shadow-brut">
          {error}
          <button onClick={clearError} aria-label="Dismiss">
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function BoardTitle({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const [prev, setPrev] = useState(name);
  if (prev !== name) {
    setPrev(name);
    setValue(name);
  }
  return (
    <input
      value={value}
      maxLength={60}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => (value.trim() && value.trim() !== name ? onSave(value.trim()) : setValue(name))}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      aria-label="Board name"
      style={{ width: `${Math.max(6, value.length + 1)}ch` }}
      className="min-w-0 rounded-md bg-transparent px-1 font-display text-2xl font-extrabold tracking-tight hover:bg-paper/60 focus:bg-paper focus:outline-none sm:text-3xl"
    />
  );
}

function BoardStats({ state }: { state: BoardState }) {
  const today = todayKey();
  const done = new Set(state.columnOrder.filter((id) => state.columns[id].isDone));
  const cards = Object.values(state.cards);
  const doneCount = state.columnOrder.filter((id) => done.has(id)).reduce((n, id) => n + (state.cardOrder[id]?.length ?? 0), 0);
  const overdue = cards.filter((c) => c.dueDate && c.dueDate < today && !done.has(c.columnId)).length;
  const pct = cards.length ? Math.round((doneCount / cards.length) * 100) : 0;
  return (
    <div className="ms-auto flex items-center gap-3 font-mono text-xs font-semibold">
      <span className="rounded-md border-2 border-ink bg-paper px-2 py-1">{cards.length} cards</span>
      <span className="rounded-md border-2 border-ink bg-mint px-2 py-1">{pct}% done</span>
      {overdue > 0 && <span className="rounded-md border-2 border-ink bg-coral px-2 py-1">{overdue} overdue</span>}
    </div>
  );
}

function Toolbar({ state, filters, setFilters }: { state: BoardState; filters: Filters; setFilters: (f: Filters) => void }) {
  const toggle = (key: 'assigneeIds' | 'labelIds', id: number) =>
    setFilters({ ...filters, [key]: filters[key].includes(id) ? filters[key].filter((x) => x !== id) : [...filters[key], id] });
  const active = isFiltering(filters);

  return (
    <div className="flex flex-wrap items-center gap-3 px-5 pb-4 lg:px-8">
      <label className="relative">
        <span className="sr-only">Search cards</span>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
        <input
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          placeholder="Search cards"
          className="h-9 w-52 rounded-lg border-2 border-ink bg-paper ps-9 pe-3 text-sm shadow-brut-sm focus:outline-none"
        />
      </label>
      <div className="flex items-center -space-x-1.5" role="group" aria-label="Filter by assignee">
        {state.members.map((m) => (
          <button
            key={m.id}
            onClick={() => toggle('assigneeIds', m.id)}
            aria-pressed={filters.assigneeIds.includes(m.id)}
            className={cx(
              'relative rounded-full transition hover:z-10 hover:-translate-y-0.5',
              filters.assigneeIds.includes(m.id) ? 'z-10 ring-2 ring-ink ring-offset-2' : filters.assigneeIds.length > 0 && 'opacity-40',
            )}
          >
            <Avatar member={m} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by label">
        {state.labels.map((l) => (
          <LabelChip key={l.id} label={l} active={!filters.labelIds.length || filters.labelIds.includes(l.id)} onClick={() => toggle('labelIds', l.id)} />
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-ink bg-paper px-2.5 py-1 text-sm font-semibold shadow-brut-sm">
        <input type="checkbox" checked={filters.onlyOverdue} onChange={(e) => setFilters({ ...filters, onlyOverdue: e.target.checked })} className="accent-ink" />
        Overdue
      </label>
      {active && (
        <>
          <button onClick={() => setFilters(NO_FILTERS)} className="text-sm font-semibold underline underline-offset-2">
            Clear filters
          </button>
          <span className="rounded-md bg-ink px-2 py-1 font-mono text-[11px] text-paper">Drag & drop is paused while filtering</span>
        </>
      )}
    </div>
  );
}
