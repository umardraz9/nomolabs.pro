import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import authHandler from '../api/auth.js';
import postsHandler from '../api/posts.js';
import uploadHandler from '../api/upload.js';
import blogIndexHandler from '../api/blog-index.js';
import blogPostHandler from '../api/blog-post.js';
import sitemapHandler from '../api/sitemap.js';
import rssHandler from '../api/rss.js';

try {
  const envRaw = await readFile(path.resolve('.env.local'), 'utf8');
  for (const line of envRaw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
} catch {
  // .env.local optional
}

const root = path.resolve('dist');
const port = Number(process.env.PORT || 4174);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith('/admin') || pathname.startsWith('/api/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    if (pathname === '/api/auth') return await authHandler(req, res);
    if (pathname === '/api/posts') return await postsHandler(req, res);
    if (pathname === '/api/upload') return await uploadHandler(req, res);
    if (pathname === '/api/sitemap' || pathname === '/sitemap.xml') return await sitemapHandler(req, res);
    if (pathname === '/api/rss' || pathname === '/rss.xml' || pathname === '/blog/rss.xml') {
      return await rssHandler(req, res);
    }
    if (pathname === '/api/blog-index' || pathname === '/blog' || pathname === '/blog/') {
      return await blogIndexHandler(req, res);
    }
    if (pathname === '/api/blog-post' || /^\/blog\/[^/.]+\/?$/.test(pathname)) {
      return await blogPostHandler(req, res);
    }

    let file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) throw new Error('Forbidden');

    let stats;
    try {
      stats = await stat(file);
    } catch {
      if (!path.extname(file)) {
        file = file + '.html';
        stats = await stat(file);
      } else {
        throw new Error('Not found');
      }
    }

    if (stats.isDirectory()) file = path.join(file, 'index.html');
    const ext = path.extname(file).toLowerCase();
    res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow'
    });
    try {
      res.end(await readFile(path.join(root, '404.html')));
    } catch {
      res.end('Page not found');
    }
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
