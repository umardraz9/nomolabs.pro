import { mkdir, cp, rm } from 'node:fs/promises';
await import('./pages.mjs');
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
await cp('data', 'dist/data', { recursive: true });
await cp('src/caravan', 'dist/games/the-last-caravan', { recursive: true });
console.log('Built NomoLabs website, Blog system, and The Last Caravan product page.');
