// Static, loopback-only server for the local production build.
import { createServer } from 'node:http'
import { readdir, readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const dir = new URL('./dist/', import.meta.url)
const names = new Set(
  (await readdir(dir, { withFileTypes: true })).filter((f) => f.isFile()).map((f) => f.name),
)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}
const port = Number(process.env.PORT || 4173)
createServer(async (req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html'
  if (!names.has(name) || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404)
    res.end()
    return
  }
  try {
    const data = await readFile(new URL(name, dir))
    res.writeHead(200, {
      'Content-Type': types[extname(name)] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
    })
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch {
    res.writeHead(500)
    res.end('Could not load the requested file.')
  }
}).listen(port, '127.0.0.1', () =>
  console.log('Postgres Lab is running at http://127.0.0.1:' + port),
)
