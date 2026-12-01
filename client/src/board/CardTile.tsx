import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card, Label, Member } from '@shared/types';
import { AlignLeft, CalendarDays, CheckSquare } from 'lucide-react';
import { memo } from 'react';
import { Avatar, LabelChip, PriorityIcon } from '../components/ui';
import { cx } from '../lib/cx';
import { todayKey } from './state';

function dueTone(due: string, done: boolean) {
  if (done) return { className: 'bg-paper text-muted line-through', text: '' };
  const today = todayKey();
  const days = Math.round((new Date(`${due}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000);
  if (days < 0) return { className: 'bg-coral', text: days === -1 ? 'Yesterday' : `${-days}d overdue` };
  if (days === 0) return { className: 'bg-lemon', text: 'Today' };
  if (days === 1) return { className: 'bg-peach', text: 'Tomorrow' };
  if (days <= 3) return { className: 'bg-peach/60', text: '' };
  return { className: 'bg-paper', text: '' };
}

const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

interface CardTileProps {
  card: Card;
  labels: Label[];
  member?: Member;
  done: boolean;
  onOpen?: () => void;
  overlay?: boolean;
}

/** Presentational card — used both in columns and as the drag overlay. */
export const CardTile = memo(function CardTile({ card, labels, member, done, onOpen, overlay }: CardTileProps) {
  const checklistDone = card.checklist.filter((c) => c.done).length;
  const due = card.dueDate ? dueTone(card.dueDate, done) : null;
  const cardLabels = card.labelIds.map((id) => labels.find((l) => l.id === id)).filter((l): l is Label => !!l);

  return (
    <div
      className={cx(
        'group rounded-xl border-2 border-ink bg-paper p-3 text-start',
        overlay ? 'rotate-[2.5deg] cursor-grabbing shadow-brut-lg' : 'shadow-brut-sm transition hover:-translate-y-px hover:shadow-brut',
        done && !overlay && 'bg-paper/80',
      )}
    >
      {cardLabels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {cardLabels.map((l) => (
            <LabelChip key={l.id} label={l} />
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={onOpen}
        className={cx('block w-full text-start text-[15px] leading-snug font-medium', done && 'text-ink-soft')}
      >
        {card.title}
      </button>
      <div className="mt-3 flex items-center gap-2">
        <PriorityIcon priority={card.priority} />
        {due && (
          <span
            className={cx('inline-flex items-center gap-1 rounded-md border-2 border-ink px-1.5 py-px font-mono text-[11px] font-medium', due.className)}
            title={`Due ${card.dueDate}`}
          >
            <CalendarDays className="size-3" />
            {due.text || fmtDate(card.dueDate!)}
          </span>
        )}
        {card.checklist.length > 0 && (
          <span
            className={cx(
              'inline-flex items-center gap-1 font-mono text-[11px] font-medium',
              checklistDone === card.checklist.length ? 'text-[#2b8a3e]' : 'text-muted',
            )}
            title="Checklist"
          >
            <CheckSquare className="size-3.5" />
            {checklistDone}/{card.checklist.length}
          </span>
        )}
        {card.description && <AlignLeft className="size-3.5 text-muted" aria-label="Has description" />}
        <span className="ms-auto">{member && <Avatar member={member} size="sm" />}</span>
      </div>
    </div>
  );
});

/** Sortable wrapper: the whole tile is the drag handle; clicking the title opens it. */
export function SortableCard(props: CardTileProps & { disabled?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `card-${props.card.id}`,
    data: { type: 'card', cardId: props.card.id },
    disabled: props.disabled,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx('list-none touch-manipulation', !props.disabled && 'cursor-grab')}
      {...attributes}
      {...listeners}
      aria-roledescription="Draggable card"
    >
      <div className={cx(isDragging && 'rounded-xl opacity-25 grayscale')}>
        <CardTile {...props} />
      </div>
    </li>
  );
}
