import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove, horizontalListSortingStrategy, SortableContext, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../components/ui';
import { CardTile } from './CardTile';
import { ColumnView } from './ColumnView';
import { findColumnOf, isFiltering, matches, type BoardState, type Filters } from './state';
import type { BoardController } from './useBoard';

type DragData = { type: 'card'; cardId: number } | { type: 'column'; columnId: number };

const parseId = (id: UniqueIdentifier): DragData =>
  String(id).startsWith('col-')
    ? { type: 'column', columnId: Number(String(id).slice(4)) }
    : { type: 'card', cardId: Number(String(id).slice(5)) };

export function BoardCanvas({
  controller,
  state,
  filters,
  onOpenCard,
}: {
  controller: BoardController;
  state: BoardState;
  filters: Filters;
  onOpenCard: (id: number) => void;
}) {
  const [active, setActive] = useState<DragData | null>(null);
  /** Snapshot taken when a drag starts, so it can be restored on cancel and diffed on drop. */
  const snapshot = useRef<BoardState | null>(null);
  const filtering = isFiltering(filters);
  const { setState } = controller;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /**
   * Columns collide only with columns. Cards prefer whatever is under the pointer;
   * when that's a column with cards, pick the closest card inside it.
   */
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      if (active?.type === 'column') {
        return closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith('col-')),
        });
      }
      const hits = pointerWithin(args);
      const overId = getFirstCollision(hits.length ? hits : rectIntersection(args), 'id');
      if (overId == null) return [];
      if (String(overId).startsWith('col-')) {
        const columnId = Number(String(overId).slice(4));
        const ids = new Set((state.cardOrder[columnId] ?? []).map((id) => `card-${id}`));
        if (ids.size > 0) {
          const inside = closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => ids.has(String(c.id))) });
          if (inside.length) return inside;
        }
      }
      return [{ id: overId }];
    },
    [active, state.cardOrder],
  );

  function onDragStart({ active: a }: DragStartEvent) {
    snapshot.current = state;
    setActive(parseId(a.id));
  }

  /** Cross-column moves happen live while hovering so the target column opens a gap. */
  function onDragOver({ active: a, over }: DragOverEvent) {
    const from = parseId(a.id);
    if (from.type !== 'card' || !over) return;
    const to = parseId(over.id);
    setState((s) => {
      if (!s) return s;
      const sourceCol = findColumnOf(s, from.cardId);
      const targetCol = to.type === 'column' ? to.columnId : findColumnOf(s, to.cardId);
      if (sourceCol === undefined || targetCol === undefined || sourceCol === targetCol) return s;
      const source = s.cardOrder[sourceCol].filter((id) => id !== from.cardId);
      const target = [...s.cardOrder[targetCol]];
      const overIndex = to.type === 'card' ? target.indexOf(to.cardId) : target.length;
      target.splice(overIndex < 0 ? target.length : overIndex, 0, from.cardId);
      return { ...s, cardOrder: { ...s.cardOrder, [sourceCol]: source, [targetCol]: target } };
    });
  }

  function onDragEnd({ active: a, over }: DragEndEvent) {
    const from = parseId(a.id);
    const before = snapshot.current;
    setActive(null);
    snapshot.current = null;
    if (!over || !before) return;
    const to = parseId(over.id);

    if (from.type === 'column') {
      if (to.type !== 'column' || to.columnId === from.columnId) return;
      const oldIndex = state.columnOrder.indexOf(from.columnId);
      const newIndex = state.columnOrder.indexOf(to.columnId);
      setState((s) => s && { ...s, columnOrder: arrayMove(s.columnOrder, oldIndex, newIndex) });
      void controller.persistColumnMove(from.columnId, newIndex);
      return;
    }

    // Card: finish any same-column reorder, then persist if anything changed.
    const columnId = findColumnOf(state, from.cardId);
    if (columnId === undefined) return;
    let order = state.cardOrder[columnId];
    if (to.type === 'card' && to.cardId !== from.cardId && order.includes(to.cardId)) {
      order = arrayMove(order, order.indexOf(from.cardId), order.indexOf(to.cardId));
      setState((s) => s && { ...s, cardOrder: { ...s.cardOrder, [columnId]: order } });
    }
    const index = order.indexOf(from.cardId);
    const originalColumn = findColumnOf(before, from.cardId);
    const originalIndex = originalColumn !== undefined ? before.cardOrder[originalColumn].indexOf(from.cardId) : -1;
    if (originalColumn !== columnId || originalIndex !== index) {
      void controller.persistCardMove(from.cardId, columnId, index);
    }
  }

  function onDragCancel() {
    if (snapshot.current) setState(snapshot.current);
    snapshot.current = null;
    setActive(null);
  }

  const visibleCards = (columnId: number) =>
    (state.cardOrder[columnId] ?? [])
      .map((id) => state.cards[id])
      .filter((c) => c && matches(c, filters, state.columns[columnId].isDone));

  const activeCard = active?.type === 'card' ? state.cards[active.cardId] : null;
  const activeColumn = active?.type === 'column' ? state.columns[active.columnId] : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{
        screenReaderInstructions: {
          draggable: 'Press space to pick up. Use arrow keys to move, space to drop, escape to cancel.',
        },
      }}
    >
      <div className="board-scroll flex h-full items-start gap-5 overflow-x-auto px-5 pt-1 pb-8 lg:px-8">
        <SortableContext items={state.columnOrder.map((id) => `col-${id}`)} strategy={horizontalListSortingStrategy}>
          {state.columnOrder.map((id) => (
            <ColumnView
              key={id}
              column={state.columns[id]}
              cards={visibleCards(id)}
              total={state.cardOrder[id]?.length ?? 0}
              state={state}
              dragDisabled={filtering}
              onOpenCard={onOpenCard}
              onAddCard={(title) => controller.addCard(id, title)}
              onUpdate={(patch) => controller.updateColumn(id, patch)}
              onDelete={() => {
                const count = state.cardOrder[id]?.length ?? 0;
                if (count === 0 || confirm(`Delete “${state.columns[id].title}” and its ${count} card${count === 1 ? '' : 's'}?`)) {
                  void controller.deleteColumn(id);
                }
              }}
            />
          ))}
        </SortableContext>
        <AddColumn onAdd={(title) => controller.addColumn({ title })} />
      </div>

      {createPortal(
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,1,.4,1)' }}>
          {activeCard && (
            <div className="w-[17.5rem]">
              <CardTile
                card={activeCard}
                labels={state.labels}
                member={state.members.find((m) => m.id === activeCard.assigneeId)}
                done={!!state.columns[activeCard.columnId]?.isDone}
                overlay
              />
            </div>
          )}
          {activeColumn && (
            <ColumnView
              column={activeColumn}
              cards={visibleCards(activeColumn.id)}
              total={state.cardOrder[activeColumn.id]?.length ?? 0}
              state={state}
              dragDisabled
              overlay
              onOpenCard={() => {}}
              onAddCard={async () => {}}
              onUpdate={() => {}}
              onDelete={() => {}}
            />
          )}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
}

function AddColumn({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onAdd(title.trim());
    setTitle('');
    setOpen(false);
  }

  return open ? (
    <form onSubmit={submit} className="w-[19rem] shrink-0 space-y-2 rounded-2xl border-2 border-ink bg-paper p-3 shadow-brut">
      <input
        autoFocus
        value={title}
        maxLength={40}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        placeholder="Column name"
        aria-label="Column name"
        className="w-full rounded-lg border-2 border-ink px-3 py-2 font-display font-bold focus:outline-none"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={!title.trim()}>
          Add column
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  ) : (
    <button
      onClick={() => setOpen(true)}
      className="flex h-14 w-[19rem] shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/40 font-semibold text-ink-soft transition hover:border-ink hover:bg-paper/60"
    >
      <Plus className="size-4" /> Add column
    </button>
  );
}
