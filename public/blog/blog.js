import { escapeHtml, parseMarkdown } from '/blog/markdown.js';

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

async function fetchPublishedPosts() {
  try {
    const res = await fetch('/api/posts', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.posts)) return data.posts;
    }
  } catch {
    // fallback below
  }
  const fallback = await fetch('/data/blogs.json');
  const all = await fallback.json();
  return Array.isArray(all) ? all.filter(p => p.status === 'published') : [];
}

async function fetchSinglePost(slug) {
  try {
    const res = await fetch(`/api/posts?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.post) return data.post;
    }
  } catch {
    // fallback below
  }
  const all = await fetchPublishedPosts();
  return all.find(p => p.slug === slug) || null;
}

function renderCard(post) {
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

/* ---------------- Blog Index Page ---------------- */
async function initIndex() {
  const filtersEl = document.getElementById('blog-filters');
  const searchEl = document.getElementById('blog-search-input');
  const featuredEl = document.getElementById('blog-featured');
  const gridEl = document.getElementById('blog-grid');
  const statusEl = document.getElementById('blog-status');
  if (!gridEl) return;

  const posts = await fetchPublishedPosts();
  const categories = ['All', ...new Set(posts.map(p => p.category).filter(Boolean))];
  const initialCat = new URLSearchParams(location.search).get('category') || 'All';
  let activeCategory = categories.find(c => c.toLowerCase() === initialCat.toLowerCase()) || 'All';
  let query = '';

  filtersEl.innerHTML = categories
    .map(
      cat =>
        `<button type="button" class="${cat === activeCategory ? 'selected' : ''}" data-cat="${escapeHtml(cat)}" aria-pressed="${
          cat === activeCategory
        }">${escapeHtml(cat)}</button>`
    )
    .join('');

  const render = () => {
    const q = query.trim().toLowerCase();
    const filtered = posts.filter(p => {
      const catOk = activeCategory === 'All' || p.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      const hay = [p.title, p.subtitle, p.excerpt, p.category, p.authorName, ...(p.tags || [])]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    statusEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'story' : 'stories'}`;

    if (!filtered.length) {
      featuredEl.innerHTML = '';
      gridEl.innerHTML = `<div class="blog-empty" style="grid-column:1/-1">No stories matched your filter. Try clearing the search or choosing <strong>All</strong>.</div>`;
      return;
    }

    const showFeatured = activeCategory === 'All' && !q;
    const featured = showFeatured ? filtered.find(p => p.featured) || filtered[0] : null;
    const rest = featured ? filtered.filter(p => p.id !== featured.id) : filtered;

    if (featured) {
      const href = `/blog/${encodeURIComponent(featured.slug)}`;
      const date = formatDate(featured.publishedAt || featured.createdAt);
      featuredEl.innerHTML = `
        <a href="${href}" class="blog-featured-card">
          <div class="blog-featured-media">
            <img src="${escapeHtml(featured.coverImage)}" alt="${escapeHtml(featured.title)}">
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
    } else {
      featuredEl.innerHTML = '';
    }

    gridEl.innerHTML = rest.map(renderCard).join('');
  };

  filtersEl.addEventListener('click', e => {
    const btn = e.target.closest('button[data-cat]');
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    filtersEl.querySelectorAll('button').forEach(b => {
      const selected = b === btn;
      b.classList.toggle('selected', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    render();
  });

  searchEl.addEventListener('input', () => {
    query = searchEl.value;
    render();
  });

  render();
}

function bindReaderInteractions(tocEl) {
  const copyBtn = document.getElementById('copy-article-link');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      copyBtn.textContent = 'Link copied ✓';
      setTimeout(() => (copyBtn.textContent = 'Copy link ⧉'), 2000);
    } catch {
      copyBtn.textContent = 'Copy URL from bar';
    }
  });

  const progressBar = document.getElementById('read-progress-bar');
  const tocLinks = [...(tocEl?.querySelectorAll('a') || [])];
  const headingEls = tocLinks
    .map(a => document.getElementById(a.getAttribute('href')?.slice(1) || ''))
    .filter(Boolean);

  const onScroll = () => {
    const doc = document.documentElement;
    const total = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / total) * 100));
    if (progressBar) progressBar.style.width = `${pct.toFixed(1)}%`;

    let activeId = headingEls[0]?.id;
    for (const el of headingEls) {
      if (el.getBoundingClientRect().top <= 140) activeId = el.id;
    }
    tocLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${activeId}`));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------------- Full-Width Article Reader Page ---------------- */
async function initReader() {
  const root = document.getElementById('article-root');
  if (!root) return;

  const tocEl = document.getElementById('article-toc');
  const titleEl = document.getElementById('article-title');
  if (titleEl && titleEl.textContent.trim() !== 'Loading story...') {
    if (!tocEl?.children.length) tocEl?.closest('.rail-block')?.setAttribute('hidden', '');
    const tagsEl = document.getElementById('article-tags');
    if (!tagsEl?.children.length) tagsEl?.closest('.rail-block')?.setAttribute('hidden', '');
    bindReaderInteractions(tocEl);
    return;
  }

  const params = new URLSearchParams(location.search);
  const pathParts = location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  const slug = params.get('slug') || (pathParts[0] === 'blog' && pathParts[1] !== 'post' ? pathParts[1] : '');

  if (!slug) {
    location.replace('/blog/');
    return;
  }

  const [post, allPosts] = await Promise.all([fetchSinglePost(slug), fetchPublishedPosts()]);

  if (!post) {
    document.title = 'Article not found — NomoLabs Journal';
    root.innerHTML = `
      <div class="blog-empty" style="margin:64px 0">
        <h2>Article not found</h2>
        <p>This story may have been moved or unpublished.</p>
        <p><a class="button dark" href="/blog/">Back to NomoLabs Journal →</a></p>
      </div>`;
    return;
  }

  document.title = `${post.title} — NomoLabs Journal`;
  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) descMeta.setAttribute('content', post.excerpt || post.subtitle || post.title);

  const { html, headings } = parseMarkdown(post.content);
  const date = formatDate(post.publishedAt || post.createdAt);

  document.getElementById('article-category').textContent = post.category || 'Journal';
  document.getElementById('article-meta').textContent = `${post.readTime || '4 min read'}${date ? ` · ${date}` : ''}`;
  titleEl.textContent = post.title;
  document.getElementById('article-subtitle').textContent = post.subtitle || post.excerpt || '';
  document.getElementById('article-author-name').textContent = post.authorName;
  document.getElementById('article-author-role').textContent = post.authorRole || 'NomoLabs Studio';
  document.getElementById('article-author-avatar').src = post.authorAvatar || '/assets/team/portrait-1.webp';

  const coverImg = document.getElementById('article-cover');
  coverImg.src = post.coverImage || '/assets/collection/studio.webp';
  coverImg.alt = post.title;

  document.getElementById('article-body').innerHTML = html;

  if (headings.length) {
    tocEl.innerHTML = headings
      .map(
        (h, idx) =>
          `<li><a href="#${escapeHtml(h.id)}" class="${h.level === 3 ? 'sub' : ''}${
            idx === 0 ? ' active' : ''
          }">${escapeHtml(h.text)}</a></li>`
      )
      .join('');
  } else {
    tocEl.closest('.rail-block').hidden = true;
  }

  const tagsEl = document.getElementById('article-tags');
  const tags = Array.isArray(post.tags) ? post.tags : [];
  if (tags.length) {
    tagsEl.innerHTML = tags.map(t => `<span class="topic-tag">${escapeHtml(t)}</span>`).join('');
  } else {
    tagsEl.closest('.rail-block').hidden = true;
  }

  const related = allPosts.filter(p => p.slug !== post.slug).slice(0, 3);
  const relatedWrap = document.getElementById('related-section');
  if (related.length) {
    document.getElementById('related-grid').innerHTML = related.map(renderCard).join('');
    relatedWrap.hidden = false;
  }

  bindReaderInteractions(tocEl);

  if (!document.querySelector('script[type="application/ld+json"]')) {
    const ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt || post.subtitle,
      image: post.coverImage,
      datePublished: post.publishedAt || post.createdAt,
      dateModified: post.updatedAt || post.publishedAt,
      author: { '@type': 'Person', name: post.authorName },
      publisher: { '@type': 'Organization', name: 'NomoLabs', url: 'https://nomolabs.pro/' }
    });
    document.head.appendChild(ld);
  }
}

initIndex();
initReader();
