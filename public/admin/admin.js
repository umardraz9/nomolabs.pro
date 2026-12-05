import { escapeHtml, parseMarkdown } from '/blog/markdown.js';

const AUTHORS = {
  'Uzair Akram': {
    role: 'Production & Management',
    avatar: '/assets/team/portrait-1.webp'
  },
  'M Umar Hassan': {
    role: 'Programming (Engineering)',
    avatar: '/assets/team/portrait-2.webp'
  },
  'Asghar Abbas': {
    role: 'Quality Assurance (QA) & Testing',
    avatar: '/assets/team/portrait-3.webp'
  }
};

const STUDIO_ASSETS = [
  { label: 'Caravan — Chapter II', url: '/games/the-last-caravan/assets/chapter-2.webp' },
  { label: 'Caravan — Hero Sunset', url: '/games/the-last-caravan/assets/hero.png' },
  { label: 'Caravan — Flood Crossing', url: '/games/the-last-caravan/assets/flood.png' },
  { label: 'Alphabet Beach — Discovery', url: '/games/alphabet-beach/assets/letter-discovery.webp' },
  { label: 'Super Tasker — Valley Hero', url: '/super-tasker/assets/adventure-hero.webp' },
  { label: 'Studio — Notebook Sketch', url: '/assets/collection/studio.webp' },
  { label: 'Missile Dodge — Radar', url: '/assets/collection/missile.webp' },
  { label: 'Nomo Runner — Islands', url: '/assets/collection/runner.webp' }
];

const state = {
  authenticated: false,
  editor: 'Uzair Akram',
  storageMode: 'local',
  posts: [],
  activeId: null,
  isNew: false,
  feedFilter: 'all',
  search: '',
  dirty: false,
  slugTouched: false
};

const el = id => document.getElementById(id);

function showToast(msg) {
  const t = el('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    t.hidden = true;
  }, 2600);
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function setDirty(dirty, label) {
  state.dirty = dirty;
  el('sync-dot').classList.toggle('dirty', dirty);
  el('sync-label').textContent = label || (dirty ? 'Unsaved changes' : 'Saved · Synced');
}

function updateUserBadge() {
  const info = AUTHORS[state.editor] || AUTHORS['Uzair Akram'];
  el('active-user-name').textContent = state.editor;
  el('active-user-role').textContent = info.role;
  el('active-user-avatar').src = info.avatar;
}

/* ---------------- Auth Flow ---------------- */
async function checkAuth() {
  const res = await fetch('/api/auth', { cache: 'no-store' });
  const data = await res.json();
  state.storageMode = data.storageMode;

  if (data.isLocalDev) {
    const hint = el('login-hint');
    hint.hidden = false;
    hint.innerHTML = 'Local dev mode active. Default passcode: <code>nomolabs2026</code> (override with <code>ADMIN_PASSWORD</code> in <code>.env.local</code>).';
  }

  if (data.authenticated) {
    state.authenticated = true;
    state.editor = data.editor || 'Uzair Akram';
    await enterStudio();
  } else {
    el('auth-screen').hidden = false;
    el('studio-shell').hidden = true;
  }
}

el('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  el('login-error').textContent = '';
  const password = el('login-password').value;
  const editor = el('login-editor').value;

  const res = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, editor })
  });
  const data = await res.json();
  if (!res.ok) {
    el('login-error').textContent = data.error || 'Sign-in failed.';
    return;
  }
  state.authenticated = true;
  state.editor = data.editor || editor;
  state.storageMode = data.storageMode;
  el('login-password').value = '';
  await enterStudio();
});

el('btn-logout').addEventListener('click', async () => {
  await fetch('/api/auth', { method: 'DELETE' });
  state.authenticated = false;
  el('studio-shell').hidden = true;
  el('auth-screen').hidden = false;
});

async function enterStudio() {
  el('auth-screen').hidden = true;
  el('studio-shell').hidden = false;
  updateUserBadge();
  renderStorageInfo();
  renderMediaGrid();
  await loadPosts();
}

/* ---------------- Posts Data & Feed ---------------- */
async function loadPosts(selectId = null) {
  const res = await fetch('/api/posts?scope=admin', { cache: 'no-store' });
  const data = await res.json();
  state.posts = Array.isArray(data.posts) ? data.posts : [];
  state.storageMode = data.storageMode || state.storageMode;
  renderCounts();
  renderFeed();
  renderCategories();

  const target =
    (selectId && state.posts.find(p => p.id === selectId)) ||
    state.posts.find(p => p.id === state.activeId) ||
    state.posts[0];

  if (target) {
    loadPostIntoEditor(target);
  } else {
    startNewPost();
  }
}

function renderCounts() {
  const total = state.posts.length;
  const live = state.posts.filter(p => p.status === 'published').length;
  const drafts = total - live;
  el('kpi-total').textContent = String(total);
  el('kpi-live').textContent = String(live);
  el('kpi-drafts').textContent = String(drafts);
  el('nav-count-all').textContent = String(total);
  el('nav-count-draft').textContent = String(drafts);
}

function renderFeed() {
  const q = state.search.trim().toLowerCase();
  const filtered = state.posts.filter(p => {
    if (state.feedFilter !== 'all' && p.status !== state.feedFilter) return false;
    if (!q) return true;
    return [p.title, p.category, p.authorName, ...(p.tags || [])].join(' ').toLowerCase().includes(q);
  });

  const list = el('posts-list');
  if (!filtered.length) {
    list.innerHTML = '<p style="color:var(--muted);padding:12px">No posts match this filter.</p>';
    return;
  }

  list.innerHTML = filtered
    .map(
      p => `
    <button type="button" class="post-item ${!state.isNew && p.id === state.activeId ? 'active' : ''}" data-id="${escapeHtml(p.id)}">
      <h3>${escapeHtml(p.title)}</h3>
      <div class="post-item-meta">
        <span class="status-pill ${p.status === 'published' ? 'published' : 'draft'}">${
        p.status === 'published' ? 'Published' : 'Draft'
      }</span>
        <span>${escapeHtml(p.category)}</span>
        <span>· ${escapeHtml(p.readTime || '4 min read')}</span>
      </div>
    </button>`
    )
    .join('');
}

el('posts-list').addEventListener('click', e => {
  const btn = e.target.closest('.post-item[data-id]');
  if (!btn) return;
  const post = state.posts.find(p => p.id === btn.dataset.id);
  if (post) {
    switchView('editor');
    loadPostIntoEditor(post);
  }
});

el('feed-search-input').addEventListener('input', e => {
  state.search = e.target.value;
  renderFeed();
});

document.querySelectorAll('[data-feed-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    setFeedFilter(btn.dataset.feedFilter);
  });
});

function setFeedFilter(filter) {
  state.feedFilter = filter;
  document.querySelectorAll('[data-feed-filter]').forEach(b => {
    b.classList.toggle('active', b.dataset.feedFilter === filter);
  });
  renderFeed();
}

/* ---------------- Editor Form & Live Preview ---------------- */
function loadPostIntoEditor(post) {
  state.isNew = false;
  state.activeId = post.id;
  state.slugTouched = true;
  el('field-title').value = post.title || '';
  el('field-subtitle').value = post.subtitle || '';
  el('field-category').value = post.category || 'Devlog';
  el('field-author').value = post.authorName || state.editor;
  el('field-slug').value = post.slug || '';
  el('field-tags').value = Array.isArray(post.tags) ? post.tags.join(', ') : '';
  el('field-cover-url').value = post.coverImage || '/assets/collection/studio.webp';
  el('field-excerpt').value = post.excerpt || '';
  el('field-content').value = post.content || '';
  el('field-featured').checked = Boolean(post.featured);
  el('cover-preview').src = post.coverImage || '/assets/collection/studio.webp';

  const viewLink = el('btn-view-post');
  viewLink.href = post.status === 'published' ? `/blog/${encodeURIComponent(post.slug)}` : `/blog/post.html?slug=${encodeURIComponent(post.slug)}`;
  el('btn-delete-post').disabled = false;

  updateLivePreview();
  setDirty(false, post.status === 'published' ? 'Published · Synced' : 'Draft · Saved');
  renderFeed();
}

function startNewPost() {
  state.isNew = true;
  state.activeId = null;
  state.slugTouched = false;
  el('field-title').value = '';
  el('field-subtitle').value = '';
  el('field-category').value = 'Devlog';
  el('field-author').value = state.editor;
  el('field-slug').value = '';
  el('field-tags').value = '';
  el('field-cover-url').value = '/assets/collection/studio.webp';
  el('field-excerpt').value = '';
  el('field-content').value = '## Opening\n\nStart writing your story here...';
  el('field-featured').checked = false;
  el('cover-preview').src = '/assets/collection/studio.webp';
  el('btn-view-post').href = '/blog/';
  el('btn-delete-post').disabled = true;
  switchView('editor');
  updateLivePreview();
  setDirty(true, 'New draft');
  renderFeed();
  el('field-title').focus();
}

el('btn-new-post').addEventListener('click', startNewPost);

function updateLivePreview() {
  const { html } = parseMarkdown(el('field-content').value);
  el('live-preview').innerHTML = html || '<p style="color:var(--muted)">Preview will appear as you write...</p>';
}

el('field-title').addEventListener('input', () => {
  if (!state.slugTouched) {
    el('field-slug').value = slugify(el('field-title').value);
  }
  setDirty(true);
});

el('field-slug').addEventListener('input', () => {
  state.slugTouched = Boolean(el('field-slug').value.trim());
  setDirty(true);
});

el('field-cover-url').addEventListener('input', () => {
  const url = el('field-cover-url').value.trim();
  if (url) el('cover-preview').src = url;
  setDirty(true);
});

['field-subtitle', 'field-category', 'field-author', 'field-tags', 'field-excerpt', 'field-featured'].forEach(id => {
  el(id).addEventListener('input', () => setDirty(true));
});

el('field-content').addEventListener('input', () => {
  updateLivePreview();
  setDirty(true);
});

el('toggle-split-preview').addEventListener('change', e => {
  const show = e.target.checked;
  el('live-preview').hidden = !show;
  el('editor-panes').classList.toggle('split', show);
});

/* Markdown Formatting Toolbar */
el('format-buttons').addEventListener('click', e => {
  const btn = e.target.closest('button[data-md]');
  if (!btn) return;
  const textarea = el('field-content');
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end);

  const snippets = {
    h2: `\n## ${selected || 'Section Heading'}\n`,
    h3: `\n### ${selected || 'Subheading'}\n`,
    bold: `**${selected || 'bold text'}**`,
    italic: `*${selected || 'italic text'}*`,
    quote: `\n> ${selected || 'Pull quote from the team.'}\n`,
    list: `\n- ${selected || 'List item'}\n`,
    link: `[${selected || 'link text'}](https://nomolabs.pro/)`,
    image: `\n![${selected || 'Image caption'}](/assets/collection/studio.webp)\n`,
    code: `\n\`\`\`\n${selected || 'code snippet'}\n\`\`\`\n`
  };

  const insert = snippets[btn.dataset.md] || '';
  textarea.setRangeText(insert, start, end, 'end');
  textarea.focus();
  updateLivePreview();
  setDirty(true);
});

/* Save / Publish / Delete */
function collectPayload(status) {
  const authorName = el('field-author').value;
  const authorInfo = AUTHORS[authorName] || AUTHORS['Uzair Akram'];
  return {
    id: state.isNew ? undefined : state.activeId,
    title: el('field-title').value.trim(),
    subtitle: el('field-subtitle').value.trim(),
    excerpt: el('field-excerpt').value.trim() || el('field-subtitle').value.trim(),
    category: el('field-category').value.trim() || 'Studio',
    authorName,
    authorRole: authorInfo.role,
    authorAvatar: authorInfo.avatar,
    slug: el('field-slug').value.trim() || slugify(el('field-title').value),
    tags: el('field-tags').value
      .split(',')
      .map(t => t.trim())
      .filter(Boolean),
    coverImage: el('field-cover-url').value.trim() || '/assets/collection/studio.webp',
    content: el('field-content').value,
    featured: el('field-featured').checked,
    status
  };
}

async function savePost(status) {
  const payload = collectPayload(status);
  if (!payload.title) {
    showToast('Please enter a post title first.');
    el('field-title').focus();
    return;
  }

  setDirty(true, status === 'published' ? 'Publishing...' : 'Saving draft...');
  const method = state.isNew ? 'POST' : 'PUT';
  const res = await fetch('/api/posts', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    setDirty(true, 'Save failed');
    showToast(data.error || 'Could not save post.');
    return;
  }

  showToast(status === 'published' ? 'Post published live!' : 'Draft saved.');
  await loadPosts(data.post.id);
}

el('btn-save-draft').addEventListener('click', () => savePost('draft'));
el('btn-publish-post').addEventListener('click', () => savePost('published'));

el('btn-delete-post').addEventListener('click', async () => {
  if (state.isNew || !state.activeId) return;
  if (!confirm('Delete this post permanently?')) return;
  const res = await fetch(`/api/posts?id=${encodeURIComponent(state.activeId)}`, {
    method: 'DELETE'
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Delete failed.');
    return;
  }
  showToast('Post deleted.');
  state.activeId = null;
  await loadPosts();
});

/* ---------------- Image Uploads & Media Library ---------------- */
async function uploadImageFile(file) {
  if (!file) return null;
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, dataUrl })
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Image upload failed.');
    return null;
  }
  return data.url;
}

el('cover-file-input').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  showToast('Uploading cover image...');
  const url = await uploadImageFile(file);
  if (url) {
    el('field-cover-url').value = url;
    el('cover-preview').src = url;
    setDirty(true);
    showToast('Cover image uploaded!');
  }
});

el('media-upload-input').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  showToast('Uploading image...');
  const url = await uploadImageFile(file);
  if (url) {
    STUDIO_ASSETS.unshift({ label: file.name, url });
    renderMediaGrid();
    showToast('Added to Media Library!');
  }
});

el('btn-pick-media').addEventListener('click', () => switchView('media'));

function renderMediaGrid() {
  el('media-grid').innerHTML = STUDIO_ASSETS.map(
    item => `
    <div class="media-tile">
      <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.label)}" loading="lazy">
      <div class="media-tile-foot">
        <strong style="font-size:12px">${escapeHtml(item.label)}</strong>
        <span>${escapeHtml(item.url)}</span>
        <button type="button" class="btn" data-use-cover="${escapeHtml(item.url)}" style="padding:6px 10px;font-size:12px">Use as Cover</button>
      </div>
    </div>`
  ).join('');
}

el('media-grid').addEventListener('click', e => {
  const btn = e.target.closest('button[data-use-cover]');
  if (!btn) return;
  const url = btn.dataset.useCover;
  el('field-cover-url').value = url;
  el('cover-preview').src = url;
  setDirty(true);
  switchView('editor');
  showToast('Cover updated in editor.');
});

/* ---------------- Views & Panels ---------------- */
function switchView(viewName) {
  ['editor', 'categories', 'media', 'settings'].forEach(v => {
    el(`view-${v}`).hidden = v !== viewName;
  });
  document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(btn => {
    const active =
      btn.dataset.view === viewName &&
      (!btn.dataset.filter || btn.dataset.filter === state.feedFilter);
    btn.classList.toggle('active', active);
  });
}

document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.filter) setFeedFilter(btn.dataset.filter);
    switchView(btn.dataset.view);
  });
});

function renderCategories() {
  const counts = {};
  for (const p of state.posts) {
    const c = p.category || 'Studio';
    counts[c] = (counts[c] || 0) + 1;
  }
  el('categories-list').innerHTML = Object.entries(counts)
    .map(
      ([cat, count]) => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border:1px solid var(--line);border-radius:10px">
        <div><strong>${escapeHtml(cat)}</strong> <span style="color:var(--muted);font-size:12px">· ${count} post${count === 1 ? '' : 's'}</span></div>
        <button type="button" class="btn" data-jump-cat="${escapeHtml(cat)}">Filter in Feed →</button>
      </div>`
    )
    .join('');
}

el('categories-list').addEventListener('click', e => {
  const btn = e.target.closest('button[data-jump-cat]');
  if (!btn) return;
  state.search = btn.dataset.jumpCat;
  el('feed-search-input').value = state.search;
  setFeedFilter('all');
  switchView('editor');
});

function renderStorageInfo() {
  const messages = {
    local: 'Active backend: <strong>Local Filesystem</strong> (<code>data/blogs.json</code> &amp; <code>public/uploads/</code>). Ideal for local authoring and testing.',
    supabase: 'Active backend: <strong>Supabase Postgres &amp; Storage</strong>. Posts and images publish live instantly.',
    github: 'Active backend: <strong>GitHub Repo Storage</strong>. Posts and images commit directly to your repository via GitHub API.',
    readonly: 'Active backend: <strong>Read-Only Preview on Vercel</strong>. Add <code>SUPABASE_URL</code> + <code>SUPABASE_SERVICE_ROLE_KEY</code> or <code>GITHUB_TOKEN</code> in Vercel Environment Variables to save live posts in production.'
  };
  el('storage-status-text').innerHTML = messages[state.storageMode] || messages.local;
}

checkAuth();
