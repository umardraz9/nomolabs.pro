import { readJsonBody, sendJson, verifySession } from './_lib/auth.js';
import { saveUploadedImage } from './_lib/store.js';

export default async function handler(req, res) {
  try {
    const session = verifySession(req);
    if (!session) {
      return sendJson(res, 401, { error: 'Please sign in to upload media.' });
    }
    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'Method Not Allowed' });
    }

    const body = await readJsonBody(req);
    const uploaded = await saveUploadedImage({
      filename: body.filename,
      dataUrl: body.dataUrl
    });
    return sendJson(res, 201, uploaded);
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message || 'Upload failed' });
  }
}
