import { mkdir, cp, rm } from 'node:fs/promises';
import { build } from 'esbuild';
await import('./pages.mjs');
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
// Keep Three.js and the stage styles on the homepage only.
await build({
  entryPoints: ['src/playroom/scene.js'],
  outfile: 'dist/nomo-scene.js',
  bundle: true,
  minify: true,
  target: 'es2021',
  legalComments: 'linked'
});
await cp('data', 'dist/data', { recursive: true });
await cp('src/caravan', 'dist/games/the-last-caravan', { recursive: true });
// Keep dynamic SSR/XML routes out of dist/ so Vercel rewrites serve /api/sitemap, /api/rss, and /api/blog-index
await Promise.all([
  rm('dist/sitemap.xml', { force: true }),
  rm('dist/rss.xml', { force: true }),
  rm('dist/blog/index.html', { force: true }),
  rm('dist/blog/post.html', { force: true })
]);
console.log('Built NomoLabs website, Blog system, and The Last Caravan product page.');
