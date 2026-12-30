import { getPostBySlug, listPosts } from './_lib/store.js';
import { renderBlogPostHtml, renderMissingPostHtml } from './_lib/render-blog.js';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathParts = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    const slug = url.searchParams.get('slug') || (pathParts[0] === 'blog' ? pathParts[1] : '');

    if (!slug) {
      res.statusCode = 302;
      res.setHeader('Location', '/blog/');
      return res.end();
    }

    const allPosts = await listPosts({ includeDrafts: false });
    const post = allPosts.find(p => p.slug === slug) || (await getPostBySlug(slug, { includeDrafts: false }));

    if (!post) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex');
      return res.end(await renderMissingPostHtml());
    }

    const html = await renderBlogPostHtml(post, allPosts);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.end(html);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(err.message || 'Could not load article');
  }
}
