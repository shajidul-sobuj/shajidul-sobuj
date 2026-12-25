// Local preview of README.md at GitHub's README width: http://localhost:4173
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const port = Number(process.env.PORT) || 4173;

async function page() {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const light = readme.replace(/<source [^>]*>/g, '');
  const dark = light.replace(/-light\.svg/g, '-dark.svg');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile preview</title>
<style>body{margin:0;display:flex;flex-wrap:wrap;font:16px/1.5 system-ui}section{flex:1 1 896px;box-sizing:border-box;padding:24px}
article{max-width:846px;margin:auto}img{max-width:100%;box-sizing:content-box}.light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#f0f6fc}</style>
<section class="dark"><article><h1>Dark</h1>${dark}</article></section>
<section class="light"><article><h1>Light</h1>${light}</article></section></html>`;
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = pathname.match(/^\/profile\/cards\/([\w-]+\.svg)$/)?.[1];
  try {
    if (pathname === '/') res.setHeader('content-type', 'text/html').end(await page());
    else if (file) {
      const svg = await readFile(new URL(`cards/${file}`, import.meta.url));
      res.setHeader('content-type', 'image/svg+xml').setHeader('cache-control', 'no-store').end(svg);
    } else res.writeHead(404).end('Not found');
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500).end(error.message);
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
