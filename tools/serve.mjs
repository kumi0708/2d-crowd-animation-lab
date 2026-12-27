// 開発用の静的サーバー: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = normalize(fileURLToPath(new URL('..', import.meta.url)));
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.gif': 'image/gif', '.md': 'text/plain' };
const port = +(process.argv[2] || 8791);
createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
    if (!f.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0;
    const body = await readFile(f);
    r.writeHead(200, { 'content-type': (TYPE[extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(body);
  } catch { r.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
