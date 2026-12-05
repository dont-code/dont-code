/**
 * Angular dev-server proxy used by the `offline` configuration.
 *
 * It answers requests sent to `/offline-api/project` with a hard-coded list of
 * apps instead of forwarding them to the remote project API. This lets the
 * dashboard list page be tested without internet access.
 *
 * Start it with: `npm run start:offline`
 */

const offlineApps = [
  {
    name: 'Offline demo app',
    description: 'Sample app served by the offline proxy.',
    imgUrl: 'https://dont-code.net/assets/images/apps/desktop-background-cooking.jpg',
  },
  {
    name: 'Offline agenda',
    description: 'Another sample app, without a custom image.',
  },
  {
    name: 'Offline budget',
    description: 'A third sample app to check the grid layout.',
  },
];

const PROJECT_API_PATH = '/offline-api/project';

function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

export default {
  [`^${PROJECT_API_PATH}(?:/.*)?$`]: {
    // Never reached: `bypass` always writes the response itself.
    target: 'http://127.0.0.1:9',
    bypass(req, res) {
      const path = (req.url ?? '').split('?')[0].replace(/\/+$/, '');
      const method = req.method ?? 'GET';

      if (method !== 'GET') {
        sendJson(res, 405, { error: 'The offline proxy is read-only.' });
      } else if (path === PROJECT_API_PATH) {
        sendJson(res, 200, offlineApps);
      } else {
        sendJson(res, 404, { error: `Unknown offline project: ${path}` });
      }

      // The response has already been written; returning a string stops Vite
      // from forwarding the request to the (unused) target above.
      return '';
    },
  },
};
