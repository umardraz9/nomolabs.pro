import { listPosts } from './_lib/store.js';

function escapeXml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildRssXml(posts) {
  const items = posts
    .filter(p => p.status === 'published')
    .map(p => {
      const link = `https://nomolabs.pro/blog/${encodeURIComponent(p.slug)}`;
      const pubDate = new Date(p.publishedAt || p.createdAt || Date.now()).toUTCString();
      const desc = p.excerpt || p.subtitle || p.title;
      return `<item><title>${escapeXml(p.title)}</title><link>${escapeXml(link)}</link><guid isPermaLink="true">${escapeXml(link)}</guid><pubDate>${escapeXml(pubDate)}</pubDate><category>${escapeXml(p.category || 'Studio')}</category><description>${escapeXml(desc)}</description></item>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>NomoLabs Journal</title><link>https://nomolabs.pro/blog/</link><description>Devlogs, design notes, and behind-the-scenes stories from NomoLabs.</description><language>en-us</language><atom:link href="https://nomolabs.pro/rss.xml" rel="self" type="application/rss+xml"/>${items}</channel></rss>\n`;
}

export default async function handler(req, res) {
  try {
    const posts = await listPosts({ includeDrafts: false });
    const xml = buildRssXml(posts);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    res.end(xml);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(err.message || 'Could not generate RSS feed');
  }
}
