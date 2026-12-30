import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { escapeHtml, parseMarkdown } from '../../public/blog/markdown.js';

const BASE_URL = 'https://nomolabs.pro';

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function absoluteUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return `${BASE_URL}/social-preview.png`;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${BASE_URL}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

async function readTemplate(filename) {
  for (const dir of ['public/blog', 'dist/blog']) {
    try {
      return await readFile(path.resolve(process.cwd(), dir, filename), 'utf8');
    } catch {
      // try next location
    }
  }
  throw new Error(`Missing blog template: ${filename}`);
}

export function renderPostCardHtml(post) {
  const href = `/blog/${encodeURIComponent(post.slug)}`;
  const date = formatDate(post.publishedAt || post.createdAt);
  return `
    <article class="blog-card">
      <a href="${href}" class="blog-card-media">
        <img src="${escapeHtml(post.coverImage)}" alt="${escapeHtml(post.title)}" width="1200" height="750" loading="lazy" decoding="async">
      </a>
      <div class="blog-card-body">
        <span class="blog-pill">${escapeHtml(post.category)}</span>
        <h3><a href="${href}">${escapeHtml(post.title)}</a></h3>
        <p>${escapeHtml(post.excerpt || post.subtitle)}</p>
        <div class="blog-card-foot">
          <span class="blog-author-mini">
            <img src="${escapeHtml(post.authorAvatar || '/assets/team/portrait-1.webp')}" alt="" width="26" height="26">
            ${escapeHtml(post.authorName)}
          </span>
          <span>${escapeHtml(post.readTime)}${date ? ` · ${escapeHtml(date)}` : ''}</span>
        </div>
      </div>
    </article>`;
}

/** Inject server-rendered posts into public/blog/index.html for Googlebot & fast first paint. */
export async function renderBlogIndexHtml(posts, activeCategory = 'All') {
  let html = await readTemplate('index.html');
  const categories = ['All', ...new Set(posts.map(p => p.category).filter(Boolean))];
  const selectedCat = categories.find(c => c.toLowerCase() === String(activeCategory || 'All').toLowerCase()) || 'All';

  const filtersHtml = categories
    .map(
      cat =>
        `<button type="button" class="${cat === selectedCat ? 'selected' : ''}" data-cat="${escapeHtml(cat)}" aria-pressed="${
          cat === selectedCat
        }">${escapeHtml(cat)}</button>`
    )
    .join('');

  const filtered = selectedCat === 'All' ? posts : posts.filter(p => p.category === selectedCat);
  const featured = selectedCat === 'All' ? filtered.find(p => p.featured) || filtered[0] || null : null;
  const rest = featured ? filtered.filter(p => p.id !== featured.id) : filtered;

  let featuredHtml = '';
  if (featured) {
    const href = `/blog/${encodeURIComponent(featured.slug)}`;
    const date = formatDate(featured.publishedAt || featured.createdAt);
    featuredHtml = `
      <a href="${href}" class="blog-featured-card">
        <div class="blog-featured-media">
          <img src="${escapeHtml(featured.coverImage)}" alt="${escapeHtml(featured.title)}" width="1280" height="720">
        </div>
        <div class="blog-featured-body">
          <span class="blog-pill">Featured · ${escapeHtml(featured.category)}</span>
          <h2>${escapeHtml(featured.title)}</h2>
          <p>${escapeHtml(featured.excerpt || featured.subtitle)}</p>
          <div class="blog-meta-row">
            <span class="blog-author-mini">
              <img src="${escapeHtml(featured.authorAvatar || '/assets/team/portrait-1.webp')}" alt="" width="26" height="26">
              ${escapeHtml(featured.authorName)}
            </span>
            <span>${escapeHtml(featured.readTime)}${date ? ` · ${escapeHtml(date)}` : ''}</span>
          </div>
          <span class="blog-read-link">Read article <span aria-hidden="true">→</span></span>
        </div>
      </a>`;
  }

  const gridHtml = rest.length
    ? rest.map(renderPostCardHtml).join('')
    : '<div class="blog-empty" style="grid-column:1/-1">No published articles in this category yet.</div>';

  html = html
    .replace('<div class="blog-filters" id="blog-filters" role="group" aria-label="Filter blog categories"></div>', `<div class="blog-filters" id="blog-filters" role="group" aria-label="Filter blog categories">${filtersHtml}</div>`)
    .replace('<p class="sr-only" id="blog-status" aria-live="polite">Loading stories</p>', `<p class="sr-only" id="blog-status" aria-live="polite">Showing ${filtered.length} ${filtered.length === 1 ? 'story' : 'stories'}</p>`)
    .replace('<section class="blog-featured-wrap" id="blog-featured" aria-label="Featured article"></section>', `<section class="blog-featured-wrap" id="blog-featured" aria-label="Featured article">${featuredHtml}</section>`)
    .replace('<div class="blog-grid" id="blog-grid"></div>', `<div class="blog-grid" id="blog-grid">${gridHtml}</div>`);

  return html;
}

/** Server-render full article HTML + SEO metadata + BlogPosting JSON-LD for Googlebot & social sharing. */
export async function renderBlogPostHtml(post, allPosts = []) {
  let html = await readTemplate('post.html');
  const canonical = `${BASE_URL}/blog/${encodeURIComponent(post.slug)}`;
  const title = `${post.title} — NomoLabs Journal`;
  const description = post.excerpt || post.subtitle || post.title;
  const coverAbs = absoluteUrl(post.coverImage);
  const date = formatDate(post.publishedAt || post.createdAt);
  const { html: bodyHtml, headings } = parseMarkdown(post.content);

  const tocHtml = headings
    .map(
      (h, idx) =>
        `<li><a href="#${escapeHtml(h.id)}" class="${h.level === 3 ? 'sub' : ''}${idx === 0 ? ' active' : ''}">${escapeHtml(h.text)}</a></li>`
    )
    .join('');
  const tagsHtml = (post.tags || []).map(t => `<span class="topic-tag">${escapeHtml(t)}</span>`).join('');
  const related = allPosts.filter(p => p.slug !== post.slug).slice(0, 3);
  const relatedHtml = related.map(renderPostCardHtml).join('');

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    headline: post.title,
    description,
    image: [coverAbs],
    datePublished: post.publishedAt || post.createdAt,
    dateModified: post.updatedAt || post.publishedAt || post.createdAt,
    articleSection: post.category || 'Journal',
    keywords: Array.isArray(post.tags) ? post.tags.join(', ') : '',
    author: { '@type': 'Person', name: post.authorName },
    publisher: {
      '@type': 'Organization',
      name: 'NomoLabs',
      url: `${BASE_URL}/`,
      logo: { '@type': 'ImageObject', url: `${BASE_URL}/favicon.svg` }
    }
  };

  const seoTags = `
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="NomoLabs">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(coverAbs)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(coverAbs)}">
  <script type="application/ld+json">${JSON.stringify(ld)}</script>`;

  html = html
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(description)}">`)
    .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="index,follow,max-image-preview:large">')
    .replace('</head>', `${seoTags}\n</head>`)
    .replace('<span class="blog-pill" id="article-category">Journal</span>', `<span class="blog-pill" id="article-category">${escapeHtml(post.category || 'Journal')}</span>`)
    .replace('<span id="article-meta"></span>', `<span id="article-meta">${escapeHtml(post.readTime || '4 min read')}${date ? ` · ${escapeHtml(date)}` : ''}</span>`)
    .replace('<h1 id="article-title">Loading story...</h1>', `<h1 id="article-title">${escapeHtml(post.title)}</h1>`)
    .replace('<p class="article-subtitle" id="article-subtitle"></p>', `<p class="article-subtitle" id="article-subtitle">${escapeHtml(post.subtitle || post.excerpt || '')}</p>`)
    .replace('src="/assets/team/portrait-1.webp" alt=""', `src="${escapeHtml(post.authorAvatar || '/assets/team/portrait-1.webp')}" alt="${escapeHtml(post.authorName)}"`)
    .replace('<strong id="article-author-name">NomoLabs</strong>', `<strong id="article-author-name">${escapeHtml(post.authorName)}</strong>`)
    .replace('<span id="article-author-role">Studio</span>', `<span id="article-author-role">${escapeHtml(post.authorRole || 'NomoLabs Studio')}</span>`)
    .replace('<img id="article-cover" src="/assets/collection/studio.webp" alt="" width="1536" height="864">', `<img id="article-cover" src="${escapeHtml(post.coverImage || '/assets/collection/studio.webp')}" alt="${escapeHtml(post.title)}" width="1536" height="864">`)
    .replace('<ul class="toc-list" id="article-toc"></ul>', `<ul class="toc-list" id="article-toc">${tocHtml}</ul>`)
    .replace('<div class="topic-tags" id="article-tags"></div>', `<div class="topic-tags" id="article-tags">${tagsHtml}</div>`)
    .replace('<div class="article-content" id="article-body"></div>', `<div class="article-content" id="article-body">${bodyHtml}</div>`)
    .replace('data-ssr="placeholder"', '');

  if (related.length) {
    html = html
      .replace('<section class="related-section" id="related-section" hidden>', '<section class="related-section" id="related-section">')
      .replace('<div class="related-grid" id="related-grid"></div>', `<div class="related-grid" id="related-grid">${relatedHtml}</div>`);
  }

  return html;
}

export async function renderMissingPostHtml() {
  const template = await readTemplate('post.html');
  return template
    .replace(/<title>.*?<\/title>/, '<title>Article not found — NomoLabs</title>')
    .replace(/<main id="main">[\s\S]*?<\/main>/, "<main id=\"main\"><section class=\"sky\"><div class=\"sky-layout container\"><div class=\"sky-copy\"><h1>Story not found.</h1><p>This article may have moved or been unpublished.</p><a class=\"button\" href=\"/blog/\">All studio stories ↗</a></div><div class=\"sky-art\"><img class=\"sky-mascot\" src=\"/assets/playroom/reader.webp\" alt=\"\"></div></div><div class=\"edge\"></div></section></main>");
}
