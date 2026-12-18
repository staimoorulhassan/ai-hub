// Quantum AI Hub — minimal API Gateway (no external deps)
// Routes: GET /health, GET /v1/models (requires scoped qh_live_ key)
import http from 'node:http';

const PORT = Number(process.env.PORT || 4000);

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(data),
    'x-content-type-options': 'nosniff',
  });
  res.end(data);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/health') {
    return json(res, 200, { status: 'ok', service: 'quantum-gateway' });
  }

  if (url.pathname.startsWith('/v1/')) {
    const auth = req.headers.authorization || '';
    const key = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!key.startsWith('qh_live_')) {
      return json(res, 401, { error: { message: 'Missing or invalid qh_live_ API key', type: 'authentication_error' } });
    }
    if (req.method === 'GET' && url.pathname === '/v1/models') {
      return json(res, 200, { object: 'list', data: [] });
    }
    return json(res, 404, { error: { message: 'Endpoint not implemented in this build', type: 'not_found_error' } });
  }

  return json(res, 404, { error: { message: 'Not Found', type: 'not_found_error' } });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`quantum-gateway listening on :${PORT}`);
});
