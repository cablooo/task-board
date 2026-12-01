import { BOARD_COLORS, type BoardColor } from '@shared/types';
import { AlertCircle, ArrowUpRight, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Logo } from '../components/Layout';
import { Button, Modal, Spinner } from '../components/ui';
import { COLOR_BG } from '../lib/colors';
import { cx } from '../lib/cx';
import { useAsync } from '../lib/useAsync';

export default function Boards() {
  const boards = useAsync(() => api.listBoards(), []);
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 lg:px-8">
        <Logo />
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Plus className="size-4" /> New board
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 lg:px-8">
        <section className="relative mt-6 mb-14 overflow-hidden rounded-3xl border-2 border-ink bg-paper p-8 shadow-brut-lg sm:p-12">
          <p className="font-mono text-xs font-semibold tracking-widest text-muted uppercase">Kanban for small teams</p>
          <h1 className="mt-4 max-w-2xl font-display text-5xl leading-[0.95] font-extrabold tracking-tight sm:text-7xl">
            Pin it. Drag it. <span className="bg-lemon px-2 [box-decoration-break:clone]">Ship it.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink-soft">
            Boards, columns and cards with drag & drop, WIP limits, checklists and due dates — synced to a REST API.
          </p>
          <div aria-hidden className="pointer-events-none absolute -end-6 -bottom-8 hidden rotate-6 gap-3 md:flex">
            {['bg-mint', 'bg-sky', 'bg-coral'].map((c, i) => (
              <div key={c} className={cx('h-40 w-32 rounded-xl border-2 border-ink shadow-brut', c)} style={{ transform: `translateY(${i * 14}px)` }} />
            ))}
          </div>
        </section>

        <h2 className="mb-5 font-display text-2xl font-bold">Your boards</h2>
        {boards.loading ? (
          <Spinner />
        ) : boards.error ? (
          <div className="rounded-xl border-2 border-ink bg-coral p-4 font-semibold shadow-brut-sm">
            Couldn’t load boards. Is the API running? <button onClick={boards.reload} className="underline">Retry</button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {boards.data?.map((b, i) => {
              const progress = b.cardCount ? Math.round((b.doneCount / b.cardCount) * 100) : 0;
              return (
                <Link
                  key={b.id}
                  to={`/board/${b.id}`}
                  style={{ animationDelay: `${i * 60}ms` }}
                  className="press animate-pop group flex flex-col rounded-2xl border-2 border-ink bg-paper shadow-brut"
                >
                  <div className={cx('flex items-start justify-between rounded-t-[14px] border-b-2 border-ink p-5', COLOR_BG[b.color])}>
                    <h3 className="font-display text-2xl leading-tight font-extrabold">{b.name}</h3>
                    <ArrowUpRight className="size-5 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="flex-1 text-sm text-ink-soft">{b.description || 'No description'}</p>
                    <div className="mt-5">
                      <div className="mb-1.5 flex justify-between font-mono text-xs">
                        <span>
                          {b.doneCount}/{b.cardCount} done
                        </span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-canvas">
                        <div className="h-full bg-ink" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                    {b.overdueCount > 0 && (
                      <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#c92a2a]">
                        <AlertCircle className="size-3.5" /> {b.overdueCount} overdue
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
            <button
              onClick={() => setCreating(true)}
              className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/40 font-semibold text-ink-soft transition hover:border-ink hover:bg-paper/60"
            >
              <Plus className="size-6" /> Create a board
            </button>
          </div>
        )}
      </main>
      {creating && <NewBoardDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

function NewBoardDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<BoardColor>('mint');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await api.createBoard({ name, description, color });
      navigate(`/board/${created.board.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the board.');
      setBusy(false);
    }
  }

  return (
    <Modal title={<h2 className="font-display text-2xl font-extrabold">New board</h2>} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="font-mono text-xs font-semibold uppercase">Name</span>
          <input
            autoFocus
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border-2 border-ink px-3 py-2 focus:shadow-brut-sm focus:outline-none"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="font-mono text-xs font-semibold uppercase">Description</span>
          <textarea
            rows={2}
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border-2 border-ink px-3 py-2 focus:shadow-brut-sm focus:outline-none"
          />
        </label>
        <fieldset>
          <legend className="mb-1.5 font-mono text-xs font-semibold uppercase">Colour</legend>
          <div className="flex gap-2">
            {BOARD_COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                aria-label={c}
                aria-pressed={color === c}
                className={cx('size-9 rounded-lg border-2 border-ink', COLOR_BG[c], color === c && 'shadow-brut-sm ring-2 ring-ink ring-offset-2')}
              />
            ))}
          </div>
        </fieldset>
        <p className="text-sm text-muted">Starts with Backlog, To do, In progress (WIP 3) and Done columns.</p>
        {error && <p className="font-semibold text-[#c92a2a]">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>
            Create board
          </Button>
        </div>
      </form>
    </Modal>
  );
}
