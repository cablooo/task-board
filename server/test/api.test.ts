import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { planMove } from '../../shared/ordering';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db';

const db = openDatabase(':memory:');
const app = createApp(db);
let base = '';
let server: ReturnType<typeof app.listen>;

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
after(() => server.close());

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: res.status === 204 ? null : ((await res.json()) as any) };
}

const titlesIn = async (boardId: number, columnId: number) => {
  const { body } = await call('GET', `/boards/${boardId}`);
  return body.cards.filter((c: { columnId: number }) => c.columnId === columnId).map((c: { title: string }) => c.title);
};

describe('ordering', () => {
  it('places items between neighbours', () => {
    const siblings = [
      { id: 1, position: 1024 },
      { id: 2, position: 2048 },
    ];
    assert.equal(planMove(siblings, 0).position, 0);
    assert.equal(planMove(siblings, 1).position, 1536);
    assert.equal(planMove(siblings, 2).position, 3072);
    assert.equal(planMove([], 0).position, 1024);
  });

  it('rebalances when the gap is exhausted', () => {
    const plan = planMove(
      [
        { id: 1, position: 1 },
        { id: 2, position: 1 + 1e-7 },
      ],
      1,
    );
    assert.deepEqual(plan.rebalanced, [
      { id: 1, position: 1024 },
      { id: 2, position: 3072 },
    ]);
    assert.equal(plan.position, 2048);
  });
});

describe('boards', () => {
  it('lists seeded boards with progress counts', async () => {
    const { body } = await call('GET', '/boards');
    assert.equal(body.length, 2);
    const site = body.find((b: { name: string }) => b.name === 'Website relaunch');
    assert.ok(site.cardCount > 10);
    assert.equal(site.doneCount, 3);
    assert.ok(site.overdueCount >= 1);
  });

  it('creates a board with default columns', async () => {
    const { status, body } = await call('POST', '/boards', { name: 'Q3 Planning', color: 'mint' });
    assert.equal(status, 201);
    assert.deepEqual(
      body.columns.map((c: { title: string }) => c.title),
      ['Backlog', 'To do', 'In progress', 'Done'],
    );
  });

  it('validates input', async () => {
    const { status } = await call('POST', '/boards', { name: '' });
    assert.equal(status, 400);
  });
});

describe('cards', () => {
  it('adds, moves within a column and across columns', async () => {
    const board = (await call('POST', '/boards', { name: 'Move test' })).body;
    const [backlog, todo] = board.columns;
    for (const t of ['A', 'B', 'C']) await call('POST', `/columns/${backlog.id}/cards`, { title: t });
    const { body: detail } = await call('GET', `/boards/${board.board.id}`);
    const c = detail.cards.find((x: { title: string }) => x.title === 'C');

    await call('POST', `/cards/${c.id}/move`, { index: 0 });
    assert.deepEqual(await titlesIn(board.board.id, backlog.id), ['C', 'A', 'B']);

    await call('POST', `/cards/${c.id}/move`, { columnId: todo.id, index: 0 });
    assert.deepEqual(await titlesIn(board.board.id, backlog.id), ['A', 'B']);
    assert.deepEqual(await titlesIn(board.board.id, todo.id), ['C']);
  });

  it('updates fields and rejects unknown members and fields', async () => {
    const board = (await call('POST', '/boards', { name: 'Patch test' })).body;
    const card = (await call('POST', `/columns/${board.columns[0].id}/cards`, { title: 'Write tests' })).body;
    const ok = await call('PATCH', `/cards/${card.id}`, {
      priority: 'urgent',
      dueDate: '2030-01-31',
      assigneeId: 1,
      labelIds: [2, 4],
      checklist: [{ id: 'a', text: 'Unit', done: true }],
    });
    assert.equal(ok.body.priority, 'urgent');
    assert.deepEqual(ok.body.labelIds, [2, 4]);
    assert.equal((await call('PATCH', `/cards/${card.id}`, { assigneeId: 999 })).body.error, 'unknown_member');
    assert.equal((await call('PATCH', `/cards/${card.id}`, { boardId: 5 })).status, 400);
  });

  it('deleting a column removes its cards', async () => {
    const board = (await call('POST', '/boards', { name: 'Delete test' })).body;
    const col = board.columns[0];
    const card = (await call('POST', `/columns/${col.id}/cards`, { title: 'Doomed' })).body;
    assert.equal((await call('DELETE', `/columns/${col.id}`)).status, 204);
    assert.equal((await call('PATCH', `/cards/${card.id}`, { title: 'x' })).status, 404);
  });
});
