import { listPosts } from './_lib/store.js';
import { renderBlogIndexHtml } from './_lib/render-blog.js';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');
    const category = url.searchParams.get('category') || 'All';
    const posts = await listPosts({ includeDrafts: false });
    const html = await renderBlogIndexHtml(posts, category);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.end(html);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(err.message || 'Could not load blog');
  }
}
