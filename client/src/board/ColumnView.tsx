import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card, Column } from '@shared/types';
import { CheckCircle2, GripVertical, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/ui';
import { cx } from '../lib/cx';
import { SortableCard } from './CardTile';
import type { BoardState } from './state';

interface ColumnViewProps {
  column: Column;
  cards: Card[];
  /** Total cards in the column, ignoring filters (for WIP limits). */
  total: number;
  state: BoardState;
  dragDisabled: boolean;
  onOpenCard: (id: number) => void;
  onAddCard: (title: string) => Promise<void>;
  onUpdate: (patch: Partial<Pick<Column, 'title' | 'wipLimit' | 'isDone'>>) => void;
  onDelete: () => void;
  overlay?: boolean;
}

export function ColumnView(props: ColumnViewProps) {
  const { column, cards, total, state, dragDisabled, overlay } = props;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `col-${column.id}`,
    data: { type: 'column', columnId: column.id },
    disabled: dragDisabled || overlay,
  });
  const [editingTitle, setEditingTitle] = useState(false);
  const overLimit = column.wipLimit !== null && total > column.wipLimit;

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx(
        'flex max-h-full w-[19rem] shrink-0 flex-col rounded-2xl border-2 border-ink bg-canvas/90 backdrop-blur-sm',
        overlay ? 'rotate-1 shadow-brut-lg' : 'shadow-brut',
        isDragging && 'opacity-30',
        overLimit && 'bg-coral/15',
      )}
      aria-label={`${column.title} column`}
    >
      <header className="flex items-center gap-1.5 border-b-2 border-ink px-2 py-2">
        <button
          {...attributes}
          {...listeners}
          disabled={dragDisabled}
          aria-label={`Reorder ${column.title} column`}
          className="grid size-7 cursor-grab place-items-center rounded-md text-muted hover:bg-ink/5 hover:text-ink disabled:cursor-default disabled:opacity-30"
        >
          <GripVertical className="size-4" />
        </button>
        {editingTitle ? (
          <TitleInput
            initial={column.title}
            onDone={(title) => {
              setEditingTitle(false);
              if (title && title !== column.title) props.onUpdate({ title });
            }}
          />
        ) : (
          <h2
            className="min-w-0 flex-1 cursor-text truncate font-display text-lg font-bold"
            onDoubleClick={() => setEditingTitle(true)}
            title="Double-click to rename"
          >
            {column.isDone && <CheckCircle2 className="me-1 inline size-4 -translate-y-px text-[#2b8a3e]" />}
            {column.title}
          </h2>
        )}
        <span
          className={cx(
            'rounded-md border-2 border-ink px-1.5 font-mono text-xs font-semibold',
            overLimit ? 'bg-coral' : 'bg-paper',
          )}
          title={column.wipLimit ? `Work-in-progress limit: ${column.wipLimit}` : undefined}
        >
          {total}
          {column.wipLimit !== null && `/${column.wipLimit}`}
        </span>
        <ColumnMenu column={column} onRename={() => setEditingTitle(true)} onUpdate={props.onUpdate} onDelete={props.onDelete} />
      </header>

      <SortableContext items={cards.map((c) => `card-${c.id}`)} strategy={verticalListSortingStrategy}>
        <ol className="flex min-h-24 flex-1 flex-col gap-2.5 overflow-y-auto p-2.5">
          {cards.map((card) => (
            <SortableCard
              key={card.id}
              card={card}
              labels={state.labels}
              member={state.members.find((m) => m.id === card.assigneeId)}
              done={column.isDone}
              disabled={dragDisabled}
              onOpen={() => props.onOpenCard(card.id)}
            />
          ))}
          {cards.length === 0 && (
            <li className="grid flex-1 place-items-center rounded-xl border-2 border-dashed border-ink/25 py-6 font-mono text-xs text-muted">
              {dragDisabled ? 'No matching cards' : 'Drop cards here'}
            </li>
          )}
        </ol>
      </SortableContext>

      {!overlay && <QuickAdd onAdd={props.onAddCard} />}
    </section>
  );
}

function TitleInput({ initial, onDone }: { initial: string; onDone: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <input
      autoFocus
      value={value}
      maxLength={40}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onDone(value.trim());
        if (e.key === 'Escape') onDone(initial);
      }}
      className="min-w-0 flex-1 rounded-md border-2 border-ink bg-paper px-2 py-0.5 font-display text-lg font-bold focus:outline-none"
      aria-label="Column title"
    />
  );
}

function QuickAdd({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    await onAdd(title.trim());
    setBusy(false);
    setTitle('');
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="m-2.5 mt-0 flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-ink-soft hover:bg-ink/5"
      >
        <Plus className="size-4" /> Add card
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-2 p-2.5 pt-0">
      <textarea
        autoFocus
        rows={2}
        value={title}
        maxLength={140}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder="What needs doing?"
        className="w-full resize-none rounded-xl border-2 border-ink bg-paper p-2.5 text-[15px] shadow-brut-sm focus:outline-none"
        aria-label="New card title"
      />
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" variant="primary" loading={busy} disabled={!title.trim()}>
          Add card
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ColumnMenu({
  column,
  onRename,
  onUpdate,
  onDelete,
}: {
  column: Column;
  onRename: () => void;
  onUpdate: ColumnViewProps['onUpdate'];
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const item = 'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-start text-sm hover:bg-canvas';

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`${column.title} column options`}
        aria-expanded={open}
        className="grid size-7 place-items-center rounded-md hover:bg-ink/5"
      >
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div className="animate-pop absolute end-0 top-9 z-30 w-56 rounded-xl border-2 border-ink bg-paper p-1.5 shadow-brut">
          <button
            className={item}
            onClick={() => {
              setOpen(false);
              onRename();
            }}
          >
            Rename
          </button>
          <label className={cx(item, 'justify-between')}>
            WIP limit
            <input
              type="number"
              min={1}
              max={99}
              placeholder="—"
              defaultValue={column.wipLimit ?? ''}
              onBlur={(e) => onUpdate({ wipLimit: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
              className="w-14 rounded-md border-2 border-ink px-1.5 py-0.5 font-mono text-sm"
            />
          </label>
          <label className={item}>
            <input type="checkbox" checked={column.isDone} onChange={(e) => onUpdate({ isDone: e.target.checked })} className="size-4 accent-ink" />
            Counts as done
          </label>
          <hr className="my-1 border-ink/15" />
          <button
            className={cx(item, 'text-[#c92a2a]')}
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            <Trash2 className="size-4" /> Delete column
          </button>
        </div>
      )}
    </div>
  );
}
