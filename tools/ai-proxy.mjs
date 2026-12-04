// 本地 AI 代理：让浏览器里的游戏通过本机转发调用 Claude，API Key 留在本机环境变量里，不进浏览器。
// 用法：
//   ANTHROPIC_API_KEY=sk-... node tools/ai-proxy.mjs
//   （或使用网关：ANTHROPIC_BASE_URL=https://你的网关 ANTHROPIC_AUTH_TOKEN=... node tools/ai-proxy.mjs）
// 然后在游戏"设置"里把 API 地址填成 http://127.0.0.1:8787，Key 留空即可。
import { createServer } from 'node:http';

const PORT = +(process.env.BZ_PORT || 8787);
const UPSTREAM = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');
const API_KEY = process.env.ANTHROPIC_API_KEY;
const TOKEN = process.env.ANTHROPIC_AUTH_TOKEN;
if (!API_KEY && !TOKEN) {
  console.error('请先设置 ANTHROPIC_API_KEY（或 ANTHROPIC_AUTH_TOKEN）环境变量。');
  process.exit(1);
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': '*',
};

createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (req.method !== 'POST' || !req.url.startsWith('/v1/messages')) {
    res.writeHead(404, CORS); return res.end('not found');
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = { 'content-type': 'application/json', 'anthropic-version': '2023-06-01' };
  if (API_KEY) headers['x-api-key'] = API_KEY; else headers['authorization'] = 'Bearer ' + TOKEN;
  if (req.headers['anthropic-beta']) headers['anthropic-beta'] = req.headers['anthropic-beta'];
  try {
    const up = await fetch(UPSTREAM + '/v1/messages', { method: 'POST', headers, body: Buffer.concat(chunks) });
    const body = await up.text();
    res.writeHead(up.status, { ...CORS, 'content-type': 'application/json' });
    res.end(body);
    console.log(new Date().toLocaleTimeString(), up.status);
  } catch (e) {
    res.writeHead(502, CORS);
    res.end(JSON.stringify({ error: { message: '代理转发失败：' + e.message } }));
    console.error('转发失败', e.message);
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`白泽图 AI 代理已启动：http://127.0.0.1:${PORT}  →  ${UPSTREAM}`);
  console.log('在游戏设置里，把 API 地址填成上面这个地址，Key 留空。');
});
