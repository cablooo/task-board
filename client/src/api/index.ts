import { demoApi } from './demo';
import { httpApi } from './http';
import type { BoardApi } from './types';

/** `__DEMO__` is a build-time constant, so the unused implementation is tree-shaken away. */
export const api: BoardApi = __DEMO__ ? demoApi : httpApi;
export { ApiError } from './types';
