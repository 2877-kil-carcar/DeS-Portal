/* 画面なしの Chrome で冒険 2 を開き、写真を 1 枚とる（見た目を作る人・直す人が、自分の目で確かめるための道具）。
   外への通信は全部止めるので、本番の部屋（Firebase）にはさわらない。
   使い方：node tools/adv2/shot.mjs 出力.png [--id 31] [--at 0,-6] [--look 3.14,0.5] [--night] [--size 844x390] [--level 0〜2] [--do "a.quest.list[31].v=[1,0,0]"] [--wait 1500]
   --id 謎の番号（そのまん中から --at だけずらして立つ。+x は西、+z は北）／--look 向き（0 で南、3.14 で北を見る）と見下ろす角（1.22 で真上近く）
   --do 写真の前に動かす式（a = window.__adv2。--do は何回でも書ける。式のあいだに 0.3 秒おく）
   出る物：画面の誤り・描く命令の数・三角形の数・1 コマの時間 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import os from 'node:os';
const { chromium } = createRequire(import.meta.url)(process.env.WOS_PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../apps'), arg = process.argv.slice(2), out = arg[0], opt = k => { const i = arg.indexOf('--' + k); return i < 0 ? null : arg[i + 1]; }, all = k => arg.flatMap((v, i) => v === '--' + k ? [arg[i + 1]] : []);
if (!out || out.startsWith('--')) { console.error('出力の名前を書いてください（例：node tools/adv2/shot.mjs a.png --id 31）'); process.exit(2); }
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}/`;
const [w, h] = (opt('size') || '844x390').split('x').map(Number), browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let code = 0;
try {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(), bad = [];
  await page.route('**/*', t => t.request().url().startsWith(base) || /^(data|blob):/.test(t.request().url()) ? t.continue() : t.abort());
  page.on('pageerror', e => bad.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text())) bad.push(m.text()); });
  await page.goto(base + 'gallery/adventure2.html?preview=1'); await page.waitForFunction(() => window.__adv2, null, { timeout: 60000 }).catch(() => { throw new Error('始まらない：' + bad.join(' / ')); });
  const run = s => page.evaluate(s => { const a = window.__adv2; return (0, eval)(`(a => (${s}))`)(a); }, s);
  await run(`(a.auto = false, a.setLevel(${opt('level') ?? 1}), document.querySelectorAll('.panel').forEach(p => { p.hidden = true; }))`);
  if (arg.includes('--night')) await run('(a.shift = 700000, 0)');
  if (opt('id') != null) { const [dx, dz] = (opt('at') || '0,-6').split(',').map(Number); await run(`((p => a.go(p.x + ${dx}, p.z + ${dz}))((a.quest.site ? a.quest.site(${+opt('id')}) : a.quest.list[${+opt('id')}])))`); }
  if (opt('look')) await run(`a.look(${opt('look')})`);
  await page.waitForTimeout(700); for (const s of all('do')) { const r = await run(s); if (r !== undefined && r !== null && typeof r !== 'object') console.log('→', r); await page.waitForTimeout(300); }
  await page.waitForTimeout(+(opt('wait') || 1200));
  const info = await run(`(async () => { const t = performance.now(); for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame); return { calls: a.view.info?.calls, triangles: a.view.info?.triangles, ms: Math.round((performance.now() - t) / 2) / 10, me: [a.me.x, a.me.y, a.me.z].map(v => +v.toFixed(1)) }; })()`);
  await page.screenshot({ path: out }); console.log(JSON.stringify({ out, ...info, errors: bad })); if (bad.length) code = 1;
} catch (e) { console.error(e.message); code = 1; } finally { await browser.close(); server.close(); }
process.exit(code);
