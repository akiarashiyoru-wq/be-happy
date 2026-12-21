// 极简静态服务器：本地截图/验收用（无依赖）。
// 用法：node static-server.mjs <rootDir> <port> [defaultFile]
// 目录请求自动尝试 index.html；无扩展名路径自动补 /index.html。
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';

const root = process.argv[2] || 'C:\\Users\\14055\\Downloads';
const port = Number(process.argv[3] || 4399);
const defaultFile = process.argv[4] || '';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' };

async function resolveFile(pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\//, '');
  let file = rel ? join(root, rel) : (defaultFile ? join(root, defaultFile) : join(root, 'index.html'));
  try {
    const s = await stat(file);
    if (s.isDirectory()) file = join(file, 'index.html');
    return file;
  } catch {}
  if (!extname(file)) {
    const withIndex = join(file, 'index.html');
    try {
      await stat(withIndex);
      return withIndex;
    } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const file = await resolveFile(url.pathname);
    if (!file || !file.startsWith(root)) throw new Error('not found');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`static server on http://127.0.0.1:${port}/`));
