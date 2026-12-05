import { getPostBySlug, listPosts } from './_lib/store.js';
import { renderBlogPostHtml } from './_lib/render-blog.js';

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
      return res.end(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Article Not Found — NomoLabs Journal</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/refined.css"><link rel="stylesheet" href="/blog/blog.css"></head><body class="inner-page blog-reader-page"><main style="padding:80px 5%;text-align:center"><h1>Article not found</h1><p>This story may have been moved or unpublished.</p><p><a class="button dark" href="/blog/">Back to NomoLabs Journal →</a></p></main></body></html>`
      );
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
