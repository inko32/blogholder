// Node.js entry (optional) — `node node.js`. Reuses bun.js's config and app.
import { createServer } from 'node:http';
import server from './bun.js';

createServer(async (req, res) => {
  const r = await server.fetch(
    new Request(new URL(req.url, `http://${req.headers.host}`), { method: req.method }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(server.port, () => console.log(`http://localhost:${server.port}`));
