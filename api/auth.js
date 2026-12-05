import {
  clearSessionCookie,
  createSessionToken,
  getConfiguredAdminPassword,
  readJsonBody,
  sendJson,
  setSessionCookie,
  verifyPassword,
  verifySession
} from './_lib/auth.js';
import { detectStorageMode } from './_lib/store.js';

export default async function handler(req, res) {
  try {
    const storageMode = detectStorageMode();

    if (req.method === 'GET') {
      const session = verifySession(req);
      return sendJson(res, 200, {
        authenticated: Boolean(session),
        editor: session?.sub || null,
        storageMode,
        passwordConfigured: Boolean(getConfiguredAdminPassword()),
        isLocalDev: process.env.VERCEL !== '1'
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = verifyPassword(body.password);
      if (result.misconfigured) {
        return sendJson(res, 503, {
          error: 'ADMIN_PASSWORD is not configured in Vercel Environment Variables.'
        });
      }
      if (!result.ok) {
        return sendJson(res, 401, { error: 'Incorrect studio passcode.' });
      }
      const editor = String(body.editor || 'Uzair Akram').trim() || 'Studio Admin';
      const token = createSessionToken(editor);
      setSessionCookie(res, token, req);
      return sendJson(res, 200, {
        authenticated: true,
        editor,
        storageMode
      });
    }

    if (req.method === 'DELETE') {
      clearSessionCookie(res);
      return sendJson(res, 200, { authenticated: false });
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message || 'Authentication error' });
  }
}
