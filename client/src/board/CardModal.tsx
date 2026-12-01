import { PRIORITIES, type Card, type ChecklistItem } from '@shared/types';
import { CalendarDays, CheckSquare, Columns3, Flag, Tag, Trash2, UserRound, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Avatar, Button, LabelChip, Modal } from '../components/ui';
import { cx } from '../lib/cx';
import { PRIORITY_META } from '../lib/priority';
import type { BoardState } from './state';
import type { BoardController } from './useBoard';

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="space-y-2 py-3">
      <span className="flex items-center gap-2 font-mono text-xs font-medium tracking-wide text-muted uppercase">
        {icon}
        {label}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const newId = () => Math.random().toString(36).slice(2, 10);

export function CardModal({ card, state, controller, onClose }: { card: Card; state: BoardState; controller: BoardController; onClose: () => void }) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);
  const [newItem, setNewItem] = useState('');
  const columnId = Object.entries(state.cardOrder).find(([, ids]) => ids.includes(card.id))?.[0];
  const update = (patch: Parameters<BoardController['updateCard']>[1]) => controller.updateCard(card.id, patch);

  const doneCount = card.checklist.filter((c) => c.done).length;
  const setChecklist = (checklist: ChecklistItem[]) => update({ checklist });

  return (
    <Modal
      wide
      onClose={onClose}
      title={
        <textarea
          value={title}
          rows={1}
          maxLength={140}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title.trim() !== card.title && update({ title: title.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())}
          aria-label="Card title"
          className="field-sizing-content w-full resize-none rounded-md bg-transparent font-display text-2xl leading-tight font-extrabold focus:bg-canvas focus:outline-none"
        />
      }
    >
      <div className="grid gap-8 md:grid-cols-[1fr_17rem]">
        <div className="space-y-6">
          <section>
            <h3 className="mb-2 font-display text-lg font-bold">Description</h3>
            <textarea
              value={description}
              rows={5}
              maxLength={4000}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => description !== card.description && update({ description })}
              placeholder="Add more detail, links or acceptance criteria…"
              className="w-full rounded-xl border-2 border-ink bg-paper p-3 text-[15px] leading-relaxed focus:shadow-brut-sm focus:outline-none"
            />
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold">
                <CheckSquare className="size-4" /> Checklist
              </h3>
              {card.checklist.length > 0 && (
                <span className="font-mono text-xs text-muted">
                  {doneCount}/{card.checklist.length}
                </span>
              )}
            </div>
            {card.checklist.length > 0 && (
              <div className="mb-3 h-2.5 overflow-hidden rounded-full border-2 border-ink bg-paper">
                <div className="h-full bg-mint transition-all" style={{ width: `${(doneCount / card.checklist.length) * 100}%` }} />
              </div>
            )}
            <ul className="space-y-1">
              {card.checklist.map((item) => (
                <li key={item.id} className="group flex items-center gap-2.5 rounded-lg px-1 py-1 hover:bg-canvas">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => setChecklist(card.checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
                    className="size-4 accent-ink"
                    aria-label={item.text}
                  />
                  <span className={cx('flex-1 text-[15px]', item.done && 'text-muted line-through')}>{item.text}</span>
                  <button
                    onClick={() => setChecklist(card.checklist.filter((c) => c.id !== item.id))}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Remove ${item.text}`}
                  >
                    <X className="size-4 text-muted hover:text-ink" />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newItem.trim()) return;
                setChecklist([...card.checklist, { id: newId(), text: newItem.trim(), done: false }]);
                setNewItem('');
              }}
            >
              <input
                value={newItem}
                maxLength={200}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="Add an item"
                aria-label="New checklist item"
                className="flex-1 rounded-lg border-2 border-ink px-3 py-1.5 text-sm focus:outline-none"
              />
              <Button size="sm" type="submit" disabled={!newItem.trim()}>
                Add
              </Button>
            </form>
          </section>
        </div>

        <aside className="divide-y-2 divide-ink/10 md:border-s-2 md:border-ink/10 md:ps-6">
          <Row icon={<Columns3 className="size-3.5" />} label="Column">
            <select
              value={columnId}
              onChange={(e) => {
                const target = Number(e.target.value);
                const index = (state.cardOrder[target] ?? []).filter((id) => id !== card.id).length;
                void controller.moveCardTo(card.id, target, index);
              }}
              className="w-full rounded-lg border-2 border-ink bg-paper px-2 py-1 text-sm font-semibold"
            >
              {state.columnOrder.map((id) => (
                <option key={id} value={id}>
                  {state.columns[id].title}
                </option>
              ))}
            </select>
          </Row>
          <Row icon={<Flag className="size-3.5" />} label="Priority">
            <div className="flex flex-wrap gap-1">
              {PRIORITIES.map((p) => {
                const { icon: Icon, label, className } = PRIORITY_META[p];
                return (
                  <button
                    key={p}
                    onClick={() => update({ priority: p })}
                    aria-pressed={card.priority === p}
                    title={label}
                    className={cx(
                      'grid size-8 place-items-center rounded-md border-2',
                      card.priority === p ? 'border-ink bg-lemon' : 'border-transparent hover:border-ink/30',
                    )}
                  >
                    <Icon className={cx('size-4', className)} strokeWidth={2.5} />
                  </button>
                );
              })}
            </div>
          </Row>
          <Row icon={<CalendarDays className="size-3.5" />} label="Due">
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={card.dueDate ?? ''}
                onChange={(e) => update({ dueDate: e.target.value || null })}
                className="w-full rounded-lg border-2 border-ink bg-paper px-2 py-1 font-mono text-sm"
              />
              {card.dueDate && (
                <button onClick={() => update({ dueDate: null })} aria-label="Clear due date" className="p-1 text-muted hover:text-ink">
                  <X className="size-4" />
                </button>
              )}
            </div>
          </Row>
          <Row icon={<UserRound className="size-3.5" />} label="Assignee">
            <div className="flex flex-wrap gap-1.5">
              {state.members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => update({ assigneeId: card.assigneeId === m.id ? null : m.id })}
                  aria-pressed={card.assigneeId === m.id}
                  title={m.name}
                  className={cx('rounded-full transition', card.assigneeId === m.id ? 'ring-2 ring-ink ring-offset-2' : 'opacity-40 hover:opacity-100')}
                >
                  <Avatar member={m} />
                </button>
              ))}
            </div>
          </Row>
          <Row icon={<Tag className="size-3.5" />} label="Labels">
            <div className="flex flex-wrap gap-1.5">
              {state.labels.map((l) => {
                const on = card.labelIds.includes(l.id);
                return (
                  <LabelChip
                    key={l.id}
                    label={l}
                    active={on}
                    onClick={() => update({ labelIds: on ? card.labelIds.filter((id) => id !== l.id) : [...card.labelIds, l.id] })}
                  />
                );
              })}
            </div>
          </Row>
          <div className="pt-5">
            <Button
              variant="danger"
              size="sm"
              className="w-full"
              onClick={() => {
                if (confirm('Delete this card? This can’t be undone.')) {
                  void controller.deleteCard(card.id);
                  onClose();
                }
              }}
            >
              <Trash2 className="size-4" /> Delete card
            </Button>
            <p className="mt-4 font-mono text-[11px] leading-relaxed text-muted">
              Created {new Date(card.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              <br />
              Updated {new Date(card.updatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </aside>
      </div>
    </Modal>
  );
}
