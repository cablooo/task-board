import { ApiError, type BoardApi } from './types';

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Can’t reach the server. Is the API running?');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'server_error', data.message);
  return data as T;
}

export const httpApi: BoardApi = {
  listBoards: () => request('GET', '/boards'),
  getBoard: (id) => request('GET', `/boards/${id}`),
  createBoard: (input) => request('POST', '/boards', input),
  updateBoard: (id, patch) => request('PATCH', `/boards/${id}`, patch),
  deleteBoard: (id) => request('DELETE', `/boards/${id}`),

  addColumn: (boardId, input) => request('POST', `/boards/${boardId}/columns`, input),
  updateColumn: (id, patch) => request('PATCH', `/columns/${id}`, patch),
  moveColumn: (id, index) => request('POST', `/columns/${id}/move`, { index }),
  deleteColumn: (id) => request('DELETE', `/columns/${id}`),

  addCard: (columnId, input) => request('POST', `/columns/${columnId}/cards`, input),
  updateCard: (id, patch) => request('PATCH', `/cards/${id}`, patch),
  moveCard: (id, columnId, index) => request('POST', `/cards/${id}/move`, { columnId, index }),
  deleteCard: (id) => request('DELETE', `/cards/${id}`),
};
