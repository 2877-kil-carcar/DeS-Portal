/* 種類の道具の入口。
     node tools/adv2/run.mjs make  <種類> [id] [段] [--sec 300] [--seed 1]   まだない段の盤を作って adventure2-b-<種類>.js に書く（id と段を書けば、作り直す）。見つかるたびに書くので、途中で止めてもよい
     node tools/adv2/run.mjs check <種類> [id]                              できた盤を、別の解き手と共通の基準で確かめる
     node tools/adv2/run.mjs bots  <種類> [id]                              本物の体で歩いて解く・考えないボットに解かせる */
import fs from 'node:fs';
import os from 'node:os';
import { mulberry, BOARD, KIND, SITES } from './walk.mjs';
import * as gate from './gate.mjs';

os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);                          // 持ち主がパソコンを使っていても、じゃまをしない
const arg = process.argv.slice(2), opt = (k, v) => {
  const i = arg.indexOf('--' + k); return i < 0 ? v : +arg.splice(i, 2)[1];
}, sec = opt('sec', 300), seed = opt('seed', Date.now() % 1e6), [todo, kind, one, stage] = arg;
if (!['make', 'check', 'bots'].includes(todo) || !KIND[kind]) {
  console.error('使い方：node tools/adv2/run.mjs make|check|bots <種類> [id]　種類：' + Object.keys(KIND).join(' ')); process.exit(2);
}
const kit = (await import(`./${kind}.mjs`)).default, ids = (one != null ? [+one] : Object.keys(kit.spec).map(Number)); let bad = 0;
if (!ids.length) { console.error(`tools/adv2/${kind}.mjs の spec が空`); process.exit(1); }

function save() {
  const row = s => s ? JSON.stringify(s) : 'null', all = BOARD[kind];
  fs.writeFileSync(
    new URL(`../../apps/gallery/adventure2-b-${kind}.js`, import.meta.url),
    `// もふもふ冒険 2：${kind} の盤 { 謎の番号: [段の盤…] }。node tools/adv2/run.mjs make ${kind} が書く（手で直さない）\nexport default {\n${Object.keys(all).map(id => `  ${id}: [\n${all[id].map(s => `    ${row(s)},`).join('\n')}\n  ],`).join('\n')}\n};\n`
  );
}
if (todo === 'make') {
  const end = Date.now() + sec * 1000, rnd = mulberry(seed),
    left = ids.flatMap(id => kit.spec[id].map((spec, s) => ({ id, s, spec, n: 0 }))).filter(t => stage != null ? t.s === stage - 1 : one != null
      || !BOARD[kind][t.id]?.[t.s]);
  console.log(`作る段 ${left.length}（種 ${seed}・${sec} 秒まで）`);
  while (left.length && Date.now() < end) {
    const t = left.shift(), until = Math.min(end, Date.now() + 5000); let got = null;   // 5 秒ずつ、順番に回す
    while (!got && Date.now() < until) { t.n++; const st = kit.make(rnd, t.spec, SITES[t.id], t.s); if (st && kit.check(t.id, t.s, st).ok) got = st; }
    if (!got) { left.push(t); continue; } const l = BOARD[kind][t.id] ||= []; l[t.s] = got; for (let i = 0; i < l.length; i++) l[i] ??= null; save();
    console.log(`${t.id} ${SITES[t.id].name} 段 ${t.s + 1}：${t.n} 回め`);
  }
  for (const t of left) { console.log(`見つからない：${t.id} 段 ${t.s + 1}（${t.n} 回）`); bad++; }
} else for (const id of ids) { const r = gate[todo](kit, kind, id); console.log(`${r.bad.length ? '×' : '○'} ${id} ${SITES[id].name}`);
r.said.forEach(t => console.log(t)); r.bad.forEach(t => console.log('  × ' + t)); bad += r.bad.length > 0; }
process.exit(bad ? 1 : 0);
