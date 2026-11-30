import http from 'node:http';
import {open} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {resolve, extname, sep} from 'node:path';
const port = Number(process.argv[2] || 3000);
const root = resolve('public');
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.wasm':'application/wasm','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
http.createServer(async (req,res) => {
  let handle;
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep)) throw Error();
    handle = await open(file);
    const info = await handle.stat();
    if (!info.isFile()) throw Error();
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size, 'Cache-Control':'no-cache',
      'Content-Security-Policy': "connect-src 'self'"
    });
    if (req.method === 'HEAD') res.end();
    else await pipeline(handle.createReadStream({autoClose:false}), res);
  } catch {
    if (!res.headersSent) { res.writeHead(404); res.end('Not found'); }
    else res.destroy();
  } finally { await handle?.close(); }
}).listen(port,'127.0.0.1',()=>console.log('Dukaan Hisaab at http://localhost:'+port));
