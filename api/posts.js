import { readJsonBody, sendJson, verifySession } from './_lib/auth.js';
import {
  createPost,
  deletePost,
  detectStorageMode,
  getPostBySlug,
  listPosts,
  updatePost
} from './_lib/store.js';

function getQuery(req) {
  try {
    return new URL(req.url, 'http://localhost').searchParams;
  } catch {
    return new URLSearchParams();
  }
}

export default async function handler(req, res) {
  try {
    const query = getQuery(req);
    const session = verifySession(req);

    if (req.method === 'GET') {
      const slug = query.get('slug');
      const scope = query.get('scope');
      const includeDrafts = Boolean(session && scope === 'admin');

      if (slug) {
        const post = await getPostBySlug(slug, { includeDrafts: Boolean(session) });
        if (!post) return sendJson(res, 404, { error: 'Article not found' });
        return sendJson(res, 200, { post, storageMode: detectStorageMode() });
      }

      const posts = await listPosts({ includeDrafts });
      return sendJson(res, 200, { posts, storageMode: detectStorageMode() });
    }

    if (!session) {
      return sendJson(res, 401, { error: 'Please sign in to NomoLabs Blog Studio.' });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!String(body.title || '').trim()) {
        return sendJson(res, 400, { error: 'Post title is required.' });
      }
      const post = await createPost(body);
      return sendJson(res, 201, { post });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = body.id || query.get('id');
      if (!id) {
        return sendJson(res, 400, { error: 'Post ID is required.' });
      }
      const post = await updatePost(id, body);
      return sendJson(res, 200, { post });
    }

    if (req.method === 'DELETE') {
      let id = query.get('id');
      if (!id) {
        const body = await readJsonBody(req).catch(() => ({}));
        id = body.id;
      }
      if (!id) {
        return sendJson(res, 400, { error: 'Post ID is required.' });
      }
      await deletePost(id);
      return sendJson(res, 200, { deleted: true, id });
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message || 'Server error' });
  }
}
