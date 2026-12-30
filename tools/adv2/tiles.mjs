// もふもふ冒険 2：ころがる箱（tiles）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
import { mulberry } from './walk.mjs';
import { STEP, DIRS, gridAt } from '../../apps/gallery/adventure2-kit.js';
import { field, moves, solve as best, wheel, default as k } from '../../apps/gallery/adventure2-k-tiles.js';

/* 段ごとの条件：size [列, 行]／floor 床の数／boxes 箱（光る面の数か '氷'）／marks 印の数／par 最少の手 [少なくとも, 多くても]／touch・part・hide・turn は盤と同じ意味・soft やわらかい雪の数（plain そのうち、印のない物）・lit はじめから光っている床の数・bury うもれた光の数
   old この段より前の考えだけの解き手（下の OLD の名前と、その相手）。どれも、最少の手＋5 手までには解けないこと */
const spec = {
  30: [
    { size: [4, 3], floor: 6, boxes: [6, 0], marks: 3, par: [4, 6], touch: true, old: [['箱 1 つだけ', 0]] },
    { size: [3, 3], floor: 5, boxes: [6, 0], marks: 2, par: [6, 8], touch: true, old: [['黒い箱は、消すだけ']] },
    { size: [3, 3], floor: 5, boxes: [6, 0], marks: 2, par: [6, 8], touch: true, old: [['白い箱は、光らせるだけ']] },
    { size: [3, 3], floor: 5, boxes: [6, 0], marks: 3, par: [6, 8], touch: true, old: [['黒い箱は、消すだけ'], ['白い箱は、光らせるだけ']] },
  ],
  31: [
    { size: [3, 3], floor: 9, boxes: [5], marks: 8, par: [8, 11], old: [['光る面だけを使う']] },
    { size: [3, 3], floor: 6, boxes: [5], marks: 7, par: [7, 10], part: true, old: [['うつすのは', 0], ['かけらに乗らない']] },
    { size: [3, 3], floor: 5, boxes: [5], marks: 4, par: [8, 11], part: true, old: [['うつすのは', 2], ['光る面だけを使う'], ['光った時だけ動かす']] },
    { size: [3, 3], floor: 5, boxes: [5], marks: 4, par: [9, 12], part: true, old: [['うつすのは', 1], ['光る面だけを使う'], ['光った時だけ動かす']] },
  ],
  32: [
    { size: [3, 2], floor: 5, boxes: [1], marks: 1, par: [4, 8], soft: 1, old: [['底を光らせて沈める']] },
    { size: [4, 3], floor: 5, boxes: [1, 1], marks: 2, par: [7, 10], soft: 2, old: [['沈めた所を通らない'], ['光を使わない', 0]] },
    { size: [4, 3], floor: 4, boxes: [1, 1], marks: 2, par: [7, 10], soft: 2, plain: 1, old: [['印のない雪に沈めない'], ['沈めた所を通らない']] },
    { size: [3, 3], floor: 5, boxes: [1, 1], marks: 3, par: [7, 12], soft: 2, old: [['沈めた所を通らない'], ['光を使わない', 0], ['光を使わない', 1]] },
  ],
  33: [
    { size: [3, 3], floor: 8, boxes: [1], marks: 3, par: [9, 12], hide: true, old: [['絵の上を北と読む']] },
    { size: [3, 3], floor: 7, boxes: [1], marks: 1, par: [5, 8], hide: true, turn: true, old: [['輪を回すのは', 0]] },
    { size: [4, 4], floor: 9, boxes: [1], marks: 1, par: [6, 9], hide: true, turn: true, old: [['輪を回すのは', 0], ['光を穴に落とさない']] },
    { size: [4, 4], floor: 9, boxes: [1], marks: 2, par: [9, 13], hide: true, turn: true, old: [['輪を回すのは', 1], ['輪を回すのは、さいごだけ'], ['光を穴に落とさない']] },
  ],
  34: [
    { size: [3, 3], floor: 7, boxes: ['氷'], bury: 1, marks: 1, par: [5, 8], old: [['床は写すだけ']] },
    { size: [4, 3], floor: 9, boxes: ['氷'], bury: 1, marks: 1, par: [9, 13], old: [['印のほかに置かない']] },
    { size: [3, 3], floor: 6, boxes: ['氷'], bury: 2, marks: 2, par: [6, 9], turn: true, old: [['輪を回すのは', 0], ['光を持ったまま回さない']] },
    { size: [5, 3], floor: 9, boxes: ['氷', 1], bury: 1, marks: 3, par: [11, 16], old: [['箱 1 つだけ', 0], ['箱 1 つだけ', 1]] },
  ],
};
const SIDES = ['下', '上', '北', '南', '東', '西'], COLS = 'ABCDE';
const start = st => k.begin({ st: [st] }, 0), within = (n, [a, b]) => n >= a && n <= b, bits = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
const has = (l, [c, r]) => !!l?.some(e => e[0] === c && e[1] === r), pick = (rnd, l) => l[Math.floor(rnd() * l.length)];
// 西にある見る石から見た絵：上が東、右が南。盤のマス [c, r] は、絵のここ
const seen = ([c, r], st) => [r, st.rows[0].length - 1 - c];

const won = (st, v) => v[4] === field(st).goal;

// ── 前の考えだけの解き手 ──
/* 手の列 m1, m2…を、覚え mem といっしょにたどる。step(mem, 前の本体, 手, 盤の形, 相手, 盤) は次の覚えか、その手を思いつかなければ null */
const lamp = (m, f) => m.i != null && m.body[4] >> m.body[m.i * 2] % f.cells.length & 1, sinks = (v, m) => m.i != null && m.body[5] !== v[5];
const OLD = {
  '黒い箱は、消すだけ': { mem: 0, step: (mem, v, m, f) => m.i && lamp(m, f) ? null : 0 },
  '白い箱は、光らせるだけ': { mem: 0, step: (mem, v, m, f) => !m.i && !lamp(m, f) ? null : 0 },
  光る面だけを使う: { mem: 0, step: (mem, v, m, f) => lamp(m, f) ? 0 : null },
  うつすのは: { mem: 0, step: (mem, v, m, f, [n]) => m.to == null ? mem : mem < n ? mem + 1 : null },
  かけらに乗らない: { mem: 0, step: (mem, v, m) => m.i != null && m.body[0] === m.body[5] ? null : 0 },
  光った時だけ動かす: { mem: 0, step: (mem, v, m) => m.to != null && !(v[4] >> v[5] & 1) ? null : 0 },
  底を光らせて沈める: { mem: 0, step: (mem, v, m) => sinks(v, m) && !(m.body[m.i * 2 + 1] & 1) ? null : 0 },
  沈めた所を通らない: { mem: 0, step: (mem, v, m, f) => f.kind[m.body[m.i * 2]] === 2 ? null : 0 },
  印のない雪に沈めない: { mem: 0, step: (mem, v, m, f) => sinks(v, m) && !(f.goal >> m.body[m.i * 2] % f.cells.length & 1) ? null : 0 },
  光を使わない: { mem: 0, step: (mem, v, m, f, [i]) => m.i === i && lamp(m, f) ? null : 0 },
  絵の上を北と読む: { mem: 0, step: (mem, v, m, f, cells, st) => st.marks.every(c => has(st.marks, seen(c, st))) ? 0 : null },
  輪を回すのは: { mem: 0, step: (mem, v, m, f, [n]) => !m.spin ? mem : mem < n ? mem + 1 : null },
  '輪を回すのは、さいごだけ': { mem: 0, step: (mem, v, m) => m.spin ? 1 : mem ? null : 0 },
  光を穴に落とさない: { mem: 0, step: (mem, v, m) => m.spin && bits(m.body[4]) < bits(v[4]) ? null : 0 },
  '箱 1 つだけ': { mem: 0, step: (mem, v, m, f, [i]) => m.i == null || m.i === i ? 0 : null },
  床は写すだけ: { mem: 0, step: (mem, v, m, f) => lamp(m, f) ? null : 0 },
  印のほかに置かない: { mem: 0, step: (mem, v, m, f) => m.body[4] & ~v[4] & ~f.goal ? null : 0 },
  光を持ったまま回さない: { mem: 0, step: (mem, v, m) => m.spin && v[1] ? null : 0 },
};
// 最少の手の数。limit 手までに解けなければ null
function thinks(st, [name, ...more], limit) {
  const f = field(st), { mem, step } = OLD[name], seen = new Set(); let layer = [[start(st), mem]];
  for (let n = 0; layer.length && n <= limit; n++) {
    const next = [];
    for (const [v, mem] of layer) {
      if (won(st, v)) return n;
      for (const m of moves(st, v)) {
        const to = step(mem, v, m, f, more, st); if (to == null) continue; const key = m.body.join() + '|' + to; if (!seen.has(key)) { seen.add(key); next.push([m.body, to]); }
      }
    }
    layer = next;
  }
  return null;
}
const found = new WeakMap();   // 盤 → 前の考えで解けてしまう解き手の名前
const leaks = (st, old) => { if (!found.has(st)) found.set(st, old.filter(o => thinks(st, o, st.par + 5) != null).map(o => o[0])); return found.get(st); };

// ── 作る ──
/* 床を 1 つえらび、箱とほかの物をでたらめに置いて、行ける形を全部たどる。条件に合う光り方を 1 つ、印にする。段の発見が要るか（前の考えで解けないか）は、このあと check が調べる。
   いまの盤は、これと同じやり方で出した物から、答えを見ずに解いて選んだ */
function make(rnd, { size: [w, h], floor, boxes, marks, par, touch, lit = 0, part, hide, turn, bury, soft = 0, plain = 0 }) {
  const all = Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]), mix = l => [...l].sort(() => rnd() - 0.5), on = [pick(rnd, all)];
  if (part) on.splice(0, 1, ...mix(all).slice(0, floor)); if (turn) on.push(...mix(all.filter(c => !has(on, c))).slice(0, 1));   // かけらか輪のある盤は、床がはなれていてもよい
  while (on.length < floor + soft) { const [c, r] = pick(rnd, on), [a, b] = pick(rnd, STEP), to = [c + a, r + b]; if (has(all, to) && !has(on, to)) on.push(to); }
  const deep = mix(on).slice(0, soft), dry = on.filter(c => !has(deep, c)), spot = mix(dry);
  const rows = Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => has(deep, [c, r]) ? 'o' : has(on, [c, r]) ? '.' : '#').join(''));
  const faces = b => b === '氷' || !b ? [] : b === 1 ? [1 + Math.floor(rnd() * 5)] : mix([0, 1, 2, 3, 4, 5]).slice(0, b).sort();
  const st = { rows, boxes: boxes.map((b, i) => ({ at: spot[i], glow: faces(b), ...(b === '氷' && { ice: true }) })), marks: [] };
  if (touch) st.touch = true; if (lit) st.lit = mix(on.filter(c => !has(spot.slice(0, boxes.length), c))).slice(0, lit); if (hide) st.hide = true; if (turn) st.turn = true; if (bury) st.bury = mix(on.filter(c => c !== spot[0])).slice(0, bury); if (part) st.part = pick(rnd, all.filter(c => !has(on, c)));
  const list = [[start(st), 0]], been = new Set([list[0][0].join()]), good = new Map(), f = field(st);
  for (const [v, n] of list) {
    if (n >= par[0] && bits(v[4]) === marks && !good.has(v[4]) && (!soft || deep.filter(c => v[4] >> f.find(...c) & 1).length === soft - plain)) good.set(v[4], n);
    if (n >= par[1] || list.length > 6e4) continue;
    for (const m of moves(st, v)) { const key = m.body.join(); if (!been.has(key)) { been.add(key); list.push([m.body, n + 1]); } }
  }
  if (!good.size) return null; const [goal, n] = pick(rnd, [...good]); return { ...st, marks: f.cells.filter((_, i) => goal >> i & 1), par: n };
}

// ── 確かめる ──
/* 別の解き手：光る面を、本物の向き（東 x・上 y・北 z の矢印）で持って転がし、1 手ずつ広げる。最少の手（解けなければ -1） */
const ARROW = [[0, -1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]], FACE = [4, 5, 2, 3];
const SPIN = [([x, y, z]) => [y, -x, z], ([x, y, z]) => [-y, x, z], ([x, y, z]) => [x, -z, y], ([x, y, z]) => [x, z, -y]];
function least(st) {
  const name = l => l.map(e => e.join('')).sort().join(), looks = (f, i) => f.some(v => v + '' === ARROW[i] + ''), known = new Set(), set = (l, at, on) => [...l.filter(e => e + '' !== at + ''), ...(on ? [at] : [])];
  const add = (l, boxes, lit, part, deep) => { const id = boxes.map(b => b.at.join('') + name(b.f)).join('/') + '|' + name(lit) + '|' + part + '|' + name(deep); if (!known.has(id)) { known.add(id); l.push({ boxes, lit, part, deep }); } };
  // 転がって at に着いた箱 b が、となりの箱 o の、こちらを向いた面へ写す（白い石と黒い石の箱だけ）
  const touch = (o, at, f) => { const d = !st.touch ? -1 : STEP.findIndex(([x, y]) => [at[0] + x, at[1] + y] + '' === o.at + ''); return d < 0 ? o : { ...o, f: set(o.f, ARROW[FACE[d]].map(n => -n), looks(f, FACE[d])) }; };
  const boxes = st.boxes.map(b => ({ at: b.at, ice: b.ice, f: b.glow.map(i => ARROW[i]) })); let lit = [...(st.lit || []), ...(st.bury || [])], layer = [], best = Infinity;
  for (const b of boxes) if (!b.ice) lit = set(lit, b.at, looks(b.f, 0)); add(layer, boxes, lit, st.part, st.rows.flatMap((l, r) => [...l].flatMap((t, c) => t === 'o' ? [[c, r]] : [])));
  for (let n = 0; layer.length && n < best; n++) {
    const next = [];
    for (const { boxes, lit, part, deep } of layer) {
      if (name(lit) === name(st.marks)) best = n;
      const solid = at => '.o'.includes(st.rows[at[1]]?.[at[0]] ?? '#'), free = at => !boxes.some(b => b.at + '' === at + '');
      if (st.turn) add(next, boxes, lit.map(([c, r]) => [st.rows.length - 1 - r, c]).filter(solid), part, deep);   // 輪を回す：床の光だけが、右へ 90° 回る
      boxes.forEach((b, i) => b.at.length && STEP.forEach(([x, y], d) => {
        const at = [b.at[0] + x, b.at[1] + y], back = [b.at[0] - x, b.at[1] - y]; if (!(solid(at) || at + '' === part + '') || !free(at) || !free(back)) return;   // 後ろに箱があると、押せない
        let f = b.f.map(SPIN[d]); const move = o => boxes.map((e, k) => k === i ? { ...b, ...o } : o.at.length ? touch(e, o.at, o.f) : e);
        if (has(deep, at)) { add(next, move({ at: [], f: [] }), set(lit, at, looks(f, 1)), part, set(deep, at)); return; }
        const falls = looks(f, 0); if (b.ice) { f = f.filter(v => v[1] !== -1); if (has(lit, at)) f.push([0, -1, 0]); } add(next, move({ at, f }), set(lit, at, falls), part, deep);
      }));
      if (part && free(part)) st.rows.forEach((l, r) => [...l].forEach((t, c) => {
        if (t === '#' && [c, r] + '' !== part + '') add(next, boxes, set(set(lit, part), [c, r], has(lit, part)), [c, r], deep);
      }));
    }
    layer = next;
  }
  return best < Infinity ? best : -1;
}
/* 先読みボット：n 手先まで見て、合う床が多く、来た回数の少ない形へ進む。250 手のうちに解ければ true（めやす。基準にはしない） */
function ahead(st, n, rnd) {
  const { goal } = field(st), been = new Map(), times = v => been.get(v.join()) || 0; let now = start(st);
  for (let t = 0; t < 250; t++) {
    const known = new Set([now.join()]); let top = -1e9, first = [], layer = [[now, null]];
    for (let deep = 1; deep <= n; deep++) {
      const next = [];
      for (const [v, from] of layer) for (const { body: to } of moves(st, v)) {
        if (known.has(to.join())) continue; known.add(to.join()); if (won(st, to)) return true;
        const by = from || to, score = -bits(to[4] ^ goal) - times(by) * 1.5 - deep * 0.01; next.push([to, by]);
        if (score > top + 1e-9) { top = score; first = [by]; } else if (score > top - 1e-9) first.push(by);
      }
      layer = next;
    }
    if (!first.length) return false; now = pick(rnd, first); been.set(now.join(), times(now) + 1);
  }
  return false;
}
const fails = (st, n) => { const rnd = mulberry(5); let c = 0; for (let i = 0; i < 40; i++) c += !ahead(st, n, rnd); return `${Math.round(c / 0.4)}%`; };
function check(id, s, st) {
  const want = spec[id][s], { cells, find, kind } = field(st), n = least(st), leak = leaks(st, want.old), kinds = st.boxes.map(b => b.ice ? '氷' : b.glow.length), same = k => !st[k] === !want[k];
  const ok = n === st.par && within(n, want.par) && !leak.length && kind.filter(k => k === 1).length === want.floor && kind.filter(k => k === 2).length === (want.soft || 0) && cells.filter((c, i) => kind[i] === 2 && !has(st.marks, c)).length === (want.plain || 0) && kinds.join() === want.boxes.join() && st.marks.length === want.marks
    && [st.boxes.map(b => b.at), st.marks, st.lit || [], st.bury || []].every(l => l.every(c => find(...c) >= 0)) && ['touch', 'part', 'hide', 'turn'].every(same)
    && ['bury', 'lit'].every(k => (st[k]?.length || 0) === (want[k] || 0)) && cells.length <= 24;
  return { ok, values: { 最少: n,
    '前の考えで解けるか': leak.length ? leak.join('と') + 'で解ける' : want.old.length ? '解けない' : '—', '先読み 1・3 手の失敗': fails(st, 1) + '・' + fails(st, 3) } };
}
// 片方だけを見た人に残る候補。盤だけの人には、印（33）か、うもれた光（34）の場所が分からない。絵だけの人には、箱の場所と、34 では印も分からない（33 は箱の場所 × 光る面の向き）
function half(st, key) {
  if (key !== 'a') return null; const n = field(st).cells.length, choose = (n, m) => m ? choose(n - 1, m - 1) * n / m : 1;
  return Math.min(choose(n, (st.bury || st.marks).length), st.bury ? choose(n, st.marks.length) * n : n * 6);
}

// ── 解く ──
/* いまの段を、見える物だけで解く。かくれた物（33 の印・34 のうもれた光）は、peek が見て来る。spin は、輪を 1 回回す */
function drive(a, p, peek, spin) {
  const v = a.q.view(p), far = v.hide ? peek() : v, { rows, boxes, soft, slab, snow } = v, glow = l => l.reduce((n, i) => n | 1 << i, 0);
  const st = {
    rows, boxes: boxes.map(b => ({ at: b.at, glow: b.glow, ice: b.kind === '氷' })), marks: far.marks, touch: boxes[0].kind === '白', ...(slab && { part: slab }), ...(snow && { bury: far.buried }), ...(v.turn && { turn: true })
  };
  const { find, mask, cells, kind } = field(st), box = i => boxes[i] ? [find(...boxes[i].at) + (boxes[i].sunk ? cells.length : 0), glow(boxes[i].glow)] : [0, 0];
  const lit = mask(v.lit) | mask(far.buried || []);
  for (const m of best(st, [...box(0), ...box(1), lit, slab ? find(...slab) : snow ? mask(cells.filter(c => !has(snow, c))) : soft ? mask(cells.filter((c, i) => kind[i] === 2 && !has(soft, c))) : 0]))
    if (m.spin) spin(); else if (m.to != null) a.use(gridAt(p, field(st).g, ...cells[m.to]), '床をうつす', 0.5); else if (!a.push(p, m.i, m.d)) throw new Error(`${DIRS[m.d]}へ押せない`);
}
// 考えないボット：choose が、次の形をえらぶ（なければ、あきらめる）。1 手 1.2 秒
function play(st, choose) {
  let v = start(st), n = 0;
  while (!won(st, v) && n < 4000) { const to = choose(moves(st, v).map(m => m.body), v); if (!to) break; v = to; n++; }
  return { win: won(st, v), ops: n, sec: n * 1.2 };
}

// ── 文字での見え方 ──
const CALL = { 石: '石の箱', 白: '白い石の箱', 黒: '黒い石の箱', 氷: '氷の箱' }, cellName = ([c, r]) => COLS[c] + (r + 1);
// 同じ種類の箱が 2 つなら、番号を付ける（見た目は同じ）
const called = (v, i) => CALL[v.boxes[i].kind] + (v.boxes.filter(b => b.kind === v.boxes[i].kind).length > 1 ? ` ${i + 1}` : '');
// 図のかっこ：石の箱（2 つなら 1 つめ）と白い石の箱は [ ]、2 つめの石の箱と黒い石の箱は ( )、氷の箱は < >。どの謎でも同じ
const ring = ({ boxes }, i) => { const { kind } = boxes[i]; return kind === '氷' ? '<>' : kind === '黒' || boxes.findIndex(b => b.kind === kind) < i ? '()' : '[]'; };
// 光る面の言い方。4 つか 5 つ光る箱は、暗い面のほうを言う
const sides = l => l.length > 3 ? '暗い面が ' + SIDES.filter((_, i) => !l.includes(i)).join('・') : l.map(i => SIDES[i]).join('・') || 'なし';
function text(v, key) {
  if (key != null) {   // 見る石の絵。上が東・右が南なので、横に北から南、たてに東から西。輪のある段の絵には、いまの床の光も出る
    if (key !== 'a' || !(v.buried || (v.hide && !v.snow && v.marks))) return ''; const w = v.rows[0].length;
    const sign = (c, r) => v.rows[r][c] === '#' ? '＃' : v.buried ? '□■'[+(has(v.buried, [c, r]) || (v.spin && has(v.lit, [c, r])))] : '□■○●'[(v.spin && has(v.lit, [c, r])) + 2 * has(v.marks, [c, r])];
    const line = c => ' ' + v.rows.map((_, r) => sign(c, r)).join(' ');
    return ['見る石から見た床の絵（方角は、書いていない）', '　'.repeat(v.rows.length + 4) + '柱', ...Array.from({ length: w }, (_, y) => line(w - 1 - y)), '　'.repeat(v.rows.length + 4) + '戻',
      `□ ${v.spin ? '消えた床' : '床'}　■ ${v.buried ? (v.spin ? '光（雪の下の物も）' : '雪の下の光') : '光る床'}　○ ${v.spin ? '印のある消えた床' : '印のある床'}　● 印のある光る床　＃ 穴　柱 名前の柱　戻 「はじめから」の石`,
      ...(v.spin ? ['絵のまわりに、右まわりの矢じるしの輪がある。輪は、手で回せる'] : [])].join('\n');
  }
  const sign = at => {
    const mark = has(v.marks, at); if (has(v.gap && [v.gap], at)) return '？'; if (v.rows[at[1]][at[0]] === '#' && !has(v.slab && [v.slab], at)) return mark ? '◎' : '＃';
    if (has(v.soft, at)) return mark ? '▼' : '▽'; return has(v.snow, at) ? (mark ? '◇' : '※') : '□■○●'[has(v.lit, at) + 2 * mark];
  };
  const cells = v.rows.map((l, r) => [...l].map((_, c) => {
    const i = v.boxes.findIndex(b => !b.sunk && b.at + '' === [c, r] + ''), t = sign([c, r]); return i < 0 ? ` ${t} ` : ring(v, i)[0] + t + ring(v, i)[1];
  })), flat = cells.flat().join('');
  const what = { '□': '消えた床', '■': '光る床', '○': '印のある消えた床', '●': '印のある光る床', '＃': '穴', '▽': 'やわらかい雪だまり', '▼': '印のある、やわらかい雪だまり',
    '◎': '印のある穴', '？': '欠けた床', '※': '雪をかぶった床', '◇': '印のある、雪をかぶった床' };
  const [p, q] = v.boxes, d = q && !p.sunk && !q.sunk ? STEP.findIndex(([x, y]) => p.at[0] + x === q.at[0] && p.at[1] + y === q.at[1]) : -1;
  return [
    '    ' + [...v.rows[0]].map((_, c) => COLS[c]).join('   '), ...cells.map((l, r) => `${r + 1} ` + l.join('')),
    Object.entries(what).filter(([t]) => flat.includes(t)).map(([t, name]) => `${t} ${name}`).join('　'),
    ...(v.wheel ? ['盤の西の、床の外に、丸い石がある。上に、右まわりの矢じるしの輪がほってある'] : []),
    ...v.boxes.map((b, i) => b.sunk ? `${called(v, i)}：${cellName(b.at)} で雪に沈んで、上の面が床になっている` : `${ring(v, i)[0]} ${ring(v, i)[1]} ${called(v, i)}：${b.glow.length > 5 ? '6 つの面が、全部光っている' : (b.glow.length > 3 ? b.glow.length + ' つの面が光っていて、' : '光る面は ') + sides(b.glow)}`
      + (v.soon && b.glow.length % 6 && v.soon[i].some(Boolean) ? '（' + v.soon[i].map((l, d) => l && `${DIRS[d]}へ押すと ${sides(l)}`).filter(Boolean).join('、') + '）' : '')),
    ...(d >= 0 ? [`${called(v, 0)}の${DIRS[d]}どなりに、${called(v, 1)}がくっついている（間に、人は入れない）`] : []),
    ...(v.slab ? [`ふちのちがう床（かけら）：${cellName(v.slab)}`] : []),
    ...(v.blink.length ? ['またたいている光：' + v.blink.map(cellName).join('・')] : []),
  ].join('\n');
}

export default {
  spec, make, check, half, text, grid: v => ({ w: v.rows[0].length, h: v.rows.length, s: 1.6 }),
  solve: (a, p) => drive(a, p, () => a.eye(p, 'a'), () => a.use(a.q.alone(p) ? wheel(p) : a.q.eyes(p)[0], '輪を回す')),
  // b は見る石に立ったまま、見える物を a に伝える。輪を回すのも b
  duo: (a, b, p) => {
    const send = more => { b.send([{ to: a.q.eyes(p)[0], stop: 0.8, ...more }]); while (!b.idle) a.tick(); a.wait(1); };
    send(); drive(a, p, () => b.q.view(b.p(p.id)), () => send({ label: '輪を回す' }));
  },
  dumb: {
    でたらめ: (st, rnd) => play(st, l => pick(rnd, l)),
    // 前の段までの考えだけで解く。1 段めは、合う床をふやす手だけを選ぶ
    近道: (st, rnd, id, s) => {
      if (s) return { win: leaks(st, spec[id][s].old).length > 0, ops: st.par, sec: st.par * 1.2 };
      const { goal } = field(st), far = v => bits(v[4] ^ goal); return play(st, (l, v) => pick(rnd, l.filter(to => far(to) < far(v))));
    },
  },
  // もう 1 つの箱がじゃまで、押せないと見て分かる向きは、出さない。動かせる箱が 1 つだけになったら、箱の名前がなくても通じる
  acts: v => [
    ...v.boxes.flatMap((b, i) => b.sunk ? [] : STEP.flatMap(([x, y], d) => {
      const at = [b.at[0] + x, b.at[1] + y], back = [b.at[0] - x, b.at[1] - y], other = v.boxes[1 - i], shut = c => other && !other.sunk && other.at + '' === c + '';
      if ((v.rows[at[1]]?.[at[0]] ?? '#') === '#' && !has(v.slab && [v.slab], at) || shut(at) || shut(back)) return [];
      return ['', ...(v.boxes[1] ? [called(v, i) + 'を'] : [])].slice(other && !other.sunk ? 1 : 0).map(name => ({ name: `${name}${DIRS[d]}へ押す`, at: null, act: (a, p) => a.push(p, i, d) }));
    })),
    ...(v.wheel ? [{ name: '輪を回す', at: null, act: (a, p) => a.use(wheel(p), '輪を回す') }] : []),
    ...(v.slab ? v.rows.flatMap((l, r) => [...l].flatMap((t, c) => t !== '#' || has([v.slab], [c, r]) ? [] : [{
      name: `${cellName([c, r])} に床をうつす`, at: null,
      act: (a, p) => { a.go(gridAt(p, field(p.st[p.v[0]]).g, c, r), 0.4); if (a.q.aim(a.me)?.label !== '床をうつす') return false; a.act('床をうつす'); return true; },
    }])) : []),
  ],
};
