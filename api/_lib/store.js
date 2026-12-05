import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_GITHUB_REPO = 'umardraz9/nomolabs.pro';
const DEFAULT_GITHUB_BRANCH = 'main';
const LOCAL_DATA_PATH = path.resolve(process.cwd(), 'data', 'blogs.json');
const DIST_DATA_PATH = path.resolve(process.cwd(), 'dist', 'data', 'blogs.json');
const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const DIST_UPLOADS_DIR = path.resolve(process.cwd(), 'dist', 'uploads');

export function detectStorageMode() {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return 'supabase';
  }
  if (process.env.GITHUB_TOKEN) {
    return 'github';
  }
  if (process.env.VERCEL === '1') {
    return 'readonly';
  }
  return 'local';
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || `post-${Date.now()}`;
}

export function estimateReadTime(content) {
  const words = String(content || '')
    .replace(/[#>*`_\[\]()!-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
}

export function sanitizeUrl(url, fallback = '') {
  const raw = String(url || '').trim();
  if (!raw) return fallback;
  if (raw.startsWith('/') || raw.startsWith('https://') || raw.startsWith('http://')) {
    return raw;
  }
  return fallback;
}

export function normalizePostInput(input, existing = null) {
  const now = new Date().toISOString();
  const title = String(input.title || existing?.title || 'Untitled Story').trim();
  const content = String(input.content ?? existing?.content ?? '').trim();
  const status = input.status === 'published' ? 'published' : 'draft';
  const tags = Array.isArray(input.tags)
    ? input.tags.map(t => String(t).trim()).filter(Boolean)
    : String(input.tags ?? existing?.tags?.join(',') ?? '')
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);

  const rawSlug = input.slug ? slugify(input.slug) : existing?.slug || slugify(title);
  const readTime = String(input.readTime || '').trim() || estimateReadTime(content);

  return {
    id: existing?.id || input.id || `post-${crypto.randomUUID().slice(0, 8)}`,
    slug: rawSlug,
    title,
    subtitle: String(input.subtitle ?? existing?.subtitle ?? '').trim(),
    excerpt: String(input.excerpt ?? existing?.excerpt ?? '').trim(),
    category: String(input.category || existing?.category || 'Studio').trim(),
    tags: tags.slice(0, 12),
    authorName: String(input.authorName || existing?.authorName || 'Uzair Akram').trim(),
    authorRole: String(input.authorRole || existing?.authorRole || 'Production & Management').trim(),
    authorAvatar: sanitizeUrl(input.authorAvatar || existing?.authorAvatar, '/assets/team/portrait-1.webp'),
    coverImage: sanitizeUrl(input.coverImage ?? existing?.coverImage, '/assets/collection/studio.webp'),
    status,
    featured: Boolean(input.featured ?? existing?.featured ?? false),
    readTime,
    content,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    publishedAt:
      status === 'published'
        ? existing?.publishedAt || input.publishedAt || now
        : existing?.publishedAt || null
  };
}

function sortPosts(posts) {
  return [...posts].sort((a, b) => {
    const da = Date.parse(a.publishedAt || a.updatedAt || a.createdAt || 0);
    const db = Date.parse(b.publishedAt || b.updatedAt || b.createdAt || 0);
    return db - da;
  });
}

async function readLocalSeedFile() {
  for (const filePath of [LOCAL_DATA_PATH, DIST_DATA_PATH]) {
    try {
      const raw = await readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return sortPosts(parsed);
    } catch {
      // try next path
    }
  }
  return [];
}

async function writeLocalDataFile(posts) {
  const sorted = sortPosts(posts);
  await mkdir(path.dirname(LOCAL_DATA_PATH), { recursive: true });
  await writeFile(LOCAL_DATA_PATH, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
  try {
    await mkdir(path.dirname(DIST_DATA_PATH), { recursive: true });
    await writeFile(DIST_DATA_PATH, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
  } catch {
    // dist may not exist before first build
  }
  return sorted;
}

/* ---------------- GitHub Contents API backend ---------------- */

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN.trim();
  const repo = (process.env.GITHUB_REPO || DEFAULT_GITHUB_REPO).trim();
  const branch = (process.env.GITHUB_BRANCH || DEFAULT_GITHUB_BRANCH).trim();
  return { token, repo, branch };
}

async function githubFetch(repoPath, options = {}) {
  const { token, repo } = getGitHubConfig();
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${repoPath}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'nomolabs-blog-cms',
      ...(options.headers || {})
    }
  });
  return res;
}

async function readGitHubPosts() {
  const { branch } = getGitHubConfig();
  const res = await githubFetch(`data/blogs.json?ref=${encodeURIComponent(branch)}`);
  if (res.status === 404) {
    return { posts: await readLocalSeedFile(), sha: null };
  }
  if (!res.ok) {
    throw new Error(`GitHub read failed (${res.status})`);
  }
  const file = await res.json();
  const content = Buffer.from(file.content || '', 'base64').toString('utf8');
  return { posts: sortPosts(JSON.parse(content)), sha: file.sha };
}

async function writeGitHubPosts(posts, sha, message) {
  const { branch } = getGitHubConfig();
  const sorted = sortPosts(posts);
  const body = {
    message,
    branch,
    content: Buffer.from(JSON.stringify(sorted, null, 2) + '\n', 'utf8').toString('base64')
  };
  if (sha) body.sha = sha;
  const res = await githubFetch('data/blogs.json', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub write failed (${res.status}): ${errText}`);
  }
  return sorted;
}

/* ---------------- Supabase PostgREST backend ---------------- */

function getSupabaseConfig() {
  return {
    url: process.env.SUPABASE_URL.replace(/\/+$/, ''),
    key: process.env.SUPABASE_SERVICE_ROLE_KEY.trim(),
    table: (process.env.SUPABASE_BLOG_TABLE || 'blog_posts').trim(),
    bucket: (process.env.SUPABASE_MEDIA_BUCKET || 'blog-media').trim()
  };
}

function mapSupabaseRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle || '',
    excerpt: row.excerpt || '',
    category: row.category || 'Studio',
    tags: Array.isArray(row.tags) ? row.tags : [],
    authorName: row.author_name || 'Uzair Akram',
    authorRole: row.author_role || 'Production & Management',
    authorAvatar: row.author_avatar || '/assets/team/portrait-1.webp',
    coverImage: row.cover_image || '/assets/collection/studio.webp',
    status: row.status === 'published' ? 'published' : 'draft',
    featured: Boolean(row.featured),
    readTime: row.read_time || '4 min read',
    content: row.content || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at
  };
}

function toSupabaseRow(post) {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle,
    excerpt: post.excerpt,
    category: post.category,
    tags: post.tags,
    author_name: post.authorName,
    author_role: post.authorRole,
    author_avatar: post.authorAvatar,
    cover_image: post.coverImage,
    status: post.status,
    featured: post.featured,
    read_time: post.readTime,
    content: post.content,
    created_at: post.createdAt,
    updated_at: post.updatedAt,
    published_at: post.publishedAt
  };
}

async function supabaseFetch(endpoint, options = {}) {
  const { url, key } = getSupabaseConfig();
  return fetch(`${url}${endpoint}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
}

/* ---------------- Unified CRUD API ---------------- */

export async function listPosts({ includeDrafts = false } = {}) {
  const mode = detectStorageMode();
  let posts = [];

  if (mode === 'supabase') {
    const { table } = getSupabaseConfig();
    const filter = includeDrafts ? '' : '&status=eq.published';
    const res = await supabaseFetch(`/rest/v1/${table}?select=*${filter}&order=published_at.desc.nullslast,updated_at.desc`);
    if (!res.ok) {
      throw new Error(`Supabase query failed (${res.status}): ${await res.text()}`);
    }
    const rows = await res.json();
    posts = rows.map(mapSupabaseRow);
  } else if (mode === 'github') {
    const res = await readGitHubPosts();
    posts = res.posts;
  } else {
    posts = await readLocalSeedFile();
  }

  return includeDrafts ? posts : posts.filter(p => p.status === 'published');
}

export async function getPostBySlug(slug, { includeDrafts = false } = {}) {
  const posts = await listPosts({ includeDrafts });
  return posts.find(p => p.slug === slug) || null;
}

export async function createPost(input) {
  const mode = detectStorageMode();
  if (mode === 'readonly') {
    throw Object.assign(
      new Error('Cloud storage is not configured on Vercel yet. Add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or GITHUB_TOKEN in Vercel Environment Variables.'),
      { status: 503 }
    );
  }

  const all = await listPosts({ includeDrafts: true });
  const candidate = normalizePostInput(input);
  let uniqueSlug = candidate.slug;
  let counter = 2;
  while (all.some(p => p.slug === uniqueSlug)) {
    uniqueSlug = `${candidate.slug}-${counter++}`;
  }
  candidate.slug = uniqueSlug;

  if (mode === 'supabase') {
    const { table } = getSupabaseConfig();
    if (candidate.featured) {
      await supabaseFetch(`/rest/v1/${table}?featured=eq.true`, {
        method: 'PATCH',
        body: JSON.stringify({ featured: false })
      });
    }
    const res = await supabaseFetch(`/rest/v1/${table}`, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(toSupabaseRow(candidate))
    });
    if (!res.ok) throw new Error(`Supabase insert failed (${res.status}): ${await res.text()}`);
    const [created] = await res.json();
    return mapSupabaseRow(created);
  }

  const updated = candidate.featured
    ? [candidate, ...all.map(p => ({ ...p, featured: false }))]
    : [candidate, ...all];

  if (mode === 'github') {
    const { sha } = await readGitHubPosts();
    await writeGitHubPosts(updated, sha, `blog: publish "${candidate.title}"`);
  } else {
    await writeLocalDataFile(updated);
  }
  return candidate;
}

export async function updatePost(id, input) {
  const mode = detectStorageMode();
  if (mode === 'readonly') {
    throw Object.assign(
      new Error('Cloud storage is not configured on Vercel yet. Add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or GITHUB_TOKEN in Vercel Environment Variables.'),
      { status: 503 }
    );
  }

  const all = await listPosts({ includeDrafts: true });
  const existing = all.find(p => p.id === id || p.slug === id);
  if (!existing) {
    throw Object.assign(new Error('Blog post not found'), { status: 404 });
  }

  const next = normalizePostInput(input, existing);
  if (next.slug !== existing.slug && all.some(p => p.id !== existing.id && p.slug === next.slug)) {
    next.slug = `${next.slug}-${existing.id.slice(-4)}`;
  }

  if (mode === 'supabase') {
    const { table } = getSupabaseConfig();
    if (next.featured) {
      await supabaseFetch(`/rest/v1/${table}?id=neq.${encodeURIComponent(existing.id)}&featured=eq.true`, {
        method: 'PATCH',
        body: JSON.stringify({ featured: false })
      });
    }
    const res = await supabaseFetch(`/rest/v1/${table}?id=eq.${encodeURIComponent(existing.id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(toSupabaseRow(next))
    });
    if (!res.ok) throw new Error(`Supabase update failed (${res.status}): ${await res.text()}`);
    const [saved] = await res.json();
    return mapSupabaseRow(saved);
  }

  const updated = all.map(p => {
    if (p.id === existing.id) return next;
    return next.featured ? { ...p, featured: false } : p;
  });

  if (mode === 'github') {
    const { sha } = await readGitHubPosts();
    await writeGitHubPosts(updated, sha, `blog: update "${next.title}"`);
  } else {
    await writeLocalDataFile(updated);
  }
  return next;
}

export async function deletePost(id) {
  const mode = detectStorageMode();
  if (mode === 'readonly') {
    throw Object.assign(
      new Error('Cloud storage is not configured on Vercel yet. Add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or GITHUB_TOKEN in Vercel Environment Variables.'),
      { status: 503 }
    );
  }

  if (mode === 'supabase') {
    const { table } = getSupabaseConfig();
    const res = await supabaseFetch(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error(`Supabase delete failed (${res.status}): ${await res.text()}`);
    return { deleted: true };
  }

  const all = await listPosts({ includeDrafts: true });
  const target = all.find(p => p.id === id || p.slug === id);
  if (!target) {
    throw Object.assign(new Error('Blog post not found'), { status: 404 });
  }
  const remaining = all.filter(p => p.id !== target.id);

  if (mode === 'github') {
    const { sha } = await readGitHubPosts();
    await writeGitHubPosts(remaining, sha, `blog: delete "${target.title}"`);
  } else {
    await writeLocalDataFile(remaining);
  }
  return { deleted: true };
}

export async function saveUploadedImage({ filename, dataUrl }) {
  const mode = detectStorageMode();
  if (mode === 'readonly') {
    throw Object.assign(
      new Error('Image uploads require SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or GITHUB_TOKEN on Vercel.'),
      { status: 503 }
    );
  }

  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || ''));
  if (!match) {
    throw Object.assign(new Error('Invalid image format. Use PNG, JPG, WebP, or GIF.'), { status: 400 });
  }

  const mime = match[1].toLowerCase();
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : mime.includes('gif') ? 'gif' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    throw Object.assign(new Error('Image must be under 4 MB.'), { status: 413 });
  }

  const base = slugify(path.basename(filename || 'cover', path.extname(filename || ''))) || 'image';
  const uniqueName = `${Date.now()}-${base}.${ext}`;

  if (mode === 'supabase') {
    const { url, key, bucket } = getSupabaseConfig();
    const res = await fetch(`${url}/storage/v1/object/${bucket}/${uniqueName}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': mime,
        'x-upsert': 'true'
      },
      body: buffer
    });
    if (!res.ok) {
      throw new Error(`Supabase upload failed (${res.status}): ${await res.text()}`);
    }
    return { url: `${url}/storage/v1/object/public/${bucket}/${uniqueName}` };
  }

  if (mode === 'github') {
    const { branch } = getGitHubConfig();
    const repoPath = `public/uploads/${uniqueName}`;
    const res = await githubFetch(repoPath, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `blog: upload image ${uniqueName}`,
        branch,
        content: buffer.toString('base64')
      })
    });
    if (!res.ok) {
      throw new Error(`GitHub upload failed (${res.status}): ${await res.text()}`);
    }
    const { repo } = getGitHubConfig();
    // Raw GitHub URL works immediately even before Vercel rebuild finishes
    return { url: `https://raw.githubusercontent.com/${repo}/${branch}/${repoPath}` };
  }

  await mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_UPLOADS_DIR, uniqueName), buffer);
  try {
    await mkdir(DIST_UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(DIST_UPLOADS_DIR, uniqueName), buffer);
  } catch {
    // ignore if dist doesn't exist yet
  }
  return { url: `/uploads/${uniqueName}` };
}
