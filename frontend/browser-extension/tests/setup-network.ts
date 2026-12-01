import { beforeEach, vi } from 'vitest';
// Unit/component tests must explicitly supply their provider. Browser HTTP checks use separate scripts.
beforeEach(() => { vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('Unmocked network is disabled in unit tests'); })); });
