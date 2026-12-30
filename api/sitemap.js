import { listPosts } from './_lib/store.js';
import { releases } from '../src/games.mjs';

const STATIC_ROUTES = [
  { path: '', changefreq: 'weekly', priority: '1.0' },
  { path: 'about/', changefreq: 'monthly', priority: '0.8' },
  { path: 'team/', changefreq: 'monthly', priority: '0.7' },
  { path: 'blog/', changefreq: 'daily', priority: '0.9' },
  { path: 'contact/', changefreq: 'monthly', priority: '0.7' },
  { path: 'super-tasker/', changefreq: 'monthly', priority: '0.8' },
  ...releases.map(({slug}) => ({path: `games/${slug}/`, changefreq: 'monthly', priority:'0.8'})),
  { path: 'games/alphabet-beach/', changefreq: 'monthly', priority: '0.8' },
  { path: 'games/alphabet-beach/privacy/', changefreq: 'yearly', priority: '0.4' },
  { path: 'games/the-last-caravan/', changefreq: 'monthly', priority: '0.8' },
  { path: 'games/the-last-caravan/support', changefreq: 'monthly', priority: '0.5' },
  { path: 'games/the-last-caravan/privacy', changefreq: 'yearly', priority: '0.4' },
  { path: 'games/the-last-caravan/terms', changefreq: 'yearly', priority: '0.4' }
];

function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export default async function handler(req, res) {
  try {
    const posts = await listPosts({ includeDrafts: false });
    const staticXml = STATIC_ROUTES.map(
      r =>
        `<url><loc>https://nomolabs.pro/${r.path}</loc><changefreq>${r.changefreq}</changefreq><priority>${r.priority}</priority></url>`
    ).join('');

    const blogXml = posts
      .map(p => {
        const lastmod = (p.updatedAt || p.publishedAt || p.createdAt || '').slice(0, 10);
        return `<url><loc>https://nomolabs.pro/blog/${escapeXml(encodeURIComponent(p.slug))}</loc>${
          lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''
        }<changefreq>weekly</changefreq><priority>0.7</priority></url>`;
      })
      .join('');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${staticXml}${blogXml}</urlset>\n`;

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    res.end(xml);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(err.message || 'Could not generate sitemap');
  }
}
