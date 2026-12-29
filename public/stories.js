import { escapeHtml } from './blog/markdown.js';

export function storyCards(posts) {
  return posts
    .filter((post) => post.status === 'published' && post.slug)
    .sort(
      (a, b) => Date.parse(b.publishedAt || b.createdAt) - Date.parse(a.publishedAt || a.createdAt)
    )
    .slice(0, 3)
    .map((post) => {
      const cover = /^(https?:\/\/|\/[^/])/i.test(post.coverImage)
        ? post.coverImage
        : '/assets/collection/studio.webp';
      return `
      <a href="/blog/${encodeURIComponent(post.slug)}">
        <img src="${escapeHtml(cover)}" alt="" loading="lazy">
        <span class="story-meta">${escapeHtml(post.category)} · ${escapeHtml(post.readTime)}</span>
        <h3>${escapeHtml(post.title)}</h3>
      </a>`;
    })
    .join('');
}
