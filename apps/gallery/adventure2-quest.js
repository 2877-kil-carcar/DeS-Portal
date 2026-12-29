/* もふもふ冒険 2 の謎：たき火と、12 種類の遊び方。描画も通信も含まない（描くのは adventure2-props.js、部屋でそろえるのは adventure2.html）。
   謎の場所と中身は adventure2-list.js（60 個）。同じ種類は、ここの KIND の 1 つを使い回す。
   部屋でそろえるもの：
   ・しるし（flags）＝増えるだけの札。f0〜 たき火がついた／l謎_番 火皿に火がついた／s謎 解けた。だれが先に立てても同じになる
   ・状態（p.v）＝謎ごとの数の列。さわった人が書き、最後に書いたものに全員が合わせる
   ・雪玉（p.balls）＝最後に押した人の端末が動かし、場所を知らせる
   守り石（guard）のある謎は、だれかがその上に立っている間だけ動く。night は夜の間だけ、needs は部品を台にはめてから（札 k謎）
   持ち運ぶ道具（items）＝手に持てるのは 1 つ。置いた人が場所を知らせる。持っている人は、仲間の load で分かる（ITEM + 番号）
   かざり（toys）＝謎と関係のない仕掛け。この端末の中だけで動き、部屋へは知らせない */
import { R } from './adventure-world.js?v=4.27';
import { FIRES, hash } from './adventure2-world.js?v=4.33';
import { LIST, ITEMS, DECOR } from './adventure2-list.js?v=4.33';

export const PUZZLES = LIST, ITEM = 2000, TORCH = 19;                                              // TORCH：ふつうのたき火でもらった火がもつ秒数
const BALL = { start: 0.35, min: 0.3, max: 1, grow: 0.011 };                          // 雪玉の半径（m）と、1m 転がして太る長さ
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, zeros = n => new Array(n).fill(0), all = a => a.every(Boolean), nextSeed = s => s * 48271 % 2147483647;
// 合図：n 種類の記号から、ちがうものを len 個。同じ seed なら、どの端末でも同じ
export function sequence(seed, n = 9, len = 4) { const a = Array.from({ length: n }, (_, i) => i); for (let i = 0; i < len; i++) { const j = i + Math.floor(hash(seed, i, 150) * (n - i)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, len); }
// 歌：n 個の石から len 音。同じ石は続かない
export function song(seed, n, len) { const a = []; for (let i = 0; i < len; i++) { let k = Math.floor(hash(seed, i, 151) * (i ? n - 1 : n)); if (i && k >= a[i - 1]) k++; a.push(k); } return a; }
// 鏡の光の通り道：左から src の行へ入り、鏡（0 は「／」、1 は「＼」）ではね返る。[通ったマスの点の列, 届いたか]
export function beam(p, v) {
  const path = [[-1, p.src]]; let x = 0, z = p.src, dx = 1, dz = 0;
  for (let k = 0; k < 200; k++) {
    if (x < 0 || x >= p.w || z < 0 || z >= p.w) { path.push([x, z]); return [path, false]; }
    const i = z * p.w + x; if (i === p.goal) { path.push([x, z]); return [path, true]; }
    const n = p.at.indexOf(i); if (n >= 0) { path.push([x, z]); [dx, dz] = v[n] ? [dz, dx] : [-dz, -dx]; } x += dx; z += dz;
  } return [path, false];
}
// 板の並び（w 列、間かく s）の i 番めのまん中と、体がのっている番号（なければ -1）
export const cellAt = (p, i, h = p.h || p.w) => ({ x: p.x + (i % p.w - (p.w - 1) / 2) * p.s, z: p.z + (Math.floor(i / p.w) - (h - 1) / 2) * p.s });
const cellOf = (p, b, h = p.h || p.w) => { const u = (b.x - p.x) / p.s + p.w / 2, v = (b.z - p.z) / p.s + h / 2, i = Math.floor(u), k = Math.floor(v); return i < 0 || i >= p.w || k < 0 || k >= h || Math.abs(u - i - 0.5) > 0.46 || Math.abs(v - k - 0.5) > 0.46 ? -1 : k * p.w + i; };
const spinDial = n => (n + 1) % 10, nearest = (list, me, max) => { let b = -1, d = max; list.forEach((p, i) => { const e = near(p, me); if (e < d) { d = e; b = i; } }); return b; };

/* 種類ごとの決まり（q：全体／p：その謎。p.v はそろえる数の列／c：いまのコマ { dt, me, bodies, on }。on は守り石が効いているか）
   v：はじめの状態／max：数の上限／aim：「さわる」でできること／step：毎コマ／need・now：進み具合／done：解けた形にする */
const KIND = {
  // 火をもらい、消える前に火皿へうつす。ついた火皿でも、火を足せる
  relay: {
    v: () => [], need: p => p.bowls.length, now: (p, q) => p.bowls.filter((_, i) => q.flags.has(`l${p.id}_${i}`)).length,
    aim: (p, q, me, on) => { if (!on || !(q.torch > 0)) return null; const i = p.bowls.findIndex((b, i) => !q.flags.has(`l${p.id}_${i}`) && near(b, me) < 2.2); return i < 0 ? null : { label: '火をうつす', at: p.bowls[i], run: () => { q.raise(`l${p.id}_${i}`); q.torch = q.full = Math.max(q.full, p.time); } }; },
    step: (p, q) => { if (KIND.relay.now(p, q) === p.bowls.length) q.solve(p); }, done: (p, q) => p.bowls.forEach((_, i) => q.flags.add(`l${p.id}_${i}`)),
  },
  // 雪玉を転がし、皿ごとに合う大きさにしてのせる
  snow: {
    v: () => [], need: p => p.dishes.length, now: p => p.seat.filter(i => i >= 0).length, init: p => { p.balls = p.dishes.map((_, i) => ballAt(p, i)); p.seat = p.dishes.map(() => -1); },
    aim: (p, q, me) => near(p, me) < 3 && p.balls.some((b, i) => !p.seat.includes(i) && near(b, p) > 4) ? { label: '雪玉を作る', run: () => { p.balls.forEach((b, i) => { if (!p.seat.includes(i)) Object.assign(b, ballAt(p, i), { mine: true, moved: true }); }); q.tell('remake'); } } : null,
    step: (p, q, c) => {
      p.push = -1; p.balls.forEach((b, i) => { shove(q, p, b, i, c.me, c.dt); if (!q.solved(p.id)) roll(q, p, b, i, c.dt); });
      if (!q.solved(p.id)) { p.seat = p.dishes.map((d, k) => p.balls.findIndex(b => near(d, b) < 0.45 && fits(d, b))); if (c.on && p.seat.every(i => i >= 0)) q.solve(p); }
    },
    done: p => { if (p.seat.some(i => i < 0)) { p.seat = p.dishes.map((_, i) => i); p.dishes.forEach((d, i) => Object.assign(p.balls[i], { x: d.x, z: d.z, r: d.show })); } for (const b of p.balls) Object.assign(b, { vx: 0, vz: 0, net: null }); p.seat.forEach((i, k) => Object.assign(p.balls[i], { x: p.dishes[k].x, z: p.dishes[k].z })); },
  },
  // 離れた石板に出る記号を、順番どおりにさわる。まちがえると合図が変わる。v = [seed, 合っている数]
  ring: {
    v: p => [p.seed, 0], max: (p, i) => i ? p.len : 2147483647, need: p => p.len, now: p => p.v[1], done: p => { p.v[1] = p.len; },
    aim: (p, q, me, on) => { const a = on && !q.solved(p.id) ? nearest(p.stones, me, 2.6) : -1; return a < 0 ? null : { label: '石にさわる', at: p.stones[a], run: () => { const s = sequence(p.v[0], p.stones.length, p.len), n = p.v[1]; if (s.slice(0, n).includes(a)) return; if (s[n] === a) { p.v[1]++; q.tell('good', p); } else { p.v = [nextSeed(p.v[0]), 0]; q.tell('bad'); } q.share(p); if (p.v[1] === p.len) q.solve(p); } }; },
    step: (p, q, c) => { p.t = !q.solved(p.id) && c.on && c.bodies.some(b => Math.hypot(b.x - p.tell.px, b.z - p.tell.pz) < 1.5) ? p.t + c.dt : 0; const u = p.t % (p.len * 1.6 + 1.4) - 1, i = Math.floor(u / 1.6); p.show = p.t && u > 0 && i < p.len && u % 1.6 < 1.25 ? sequence(p.v[0], p.stones.length, p.len)[i] : -1; },
  },
  // 全部の石が光っている間にそろえる。ふんだ石は hold 秒だけ光る（0 なら、のっている間だけ：2 人で同時に）
  plates: {
    v: () => [], need: p => p.plates.length, now: p => p.left.filter(t => t > 0).length, init: p => { p.left = zeros(p.plates.length); }, done: p => p.left.fill(1),
    step: (p, q, c) => { if (q.solved(p.id)) return; p.plates.forEach((s, i) => { p.left[i] = c.bodies.some(b => near(s, b) < 1.3) ? p.hold + 1e-3 : Math.max(0, p.left[i] - c.dt); }); if (p.left.every(t => t > 0)) q.solve(p); },
  },
  // まん中の石が歌う順に、まわりの石をさわる。だんだん長くなる。v = [何回め, 合っている数, 歌った回数]
  echo: {
    v: () => [0, 0, 0], max: (p, i) => [p.rounds.length, 20, 1e9][i], need: p => p.rounds.length, now: p => p.v[0], init: p => { p.t = 99; p.heard = 0; }, done: p => { p.v[0] = p.rounds.length; },
    aim: (p, q, me, on) => {
      if (!on || q.solved(p.id)) return null; const len = p.rounds[p.v[0]], sing = () => { p.v = [p.v[0], 0, p.v[2] + 1]; q.share(p); }; if (near(p, me) < 1.9) return { label: '歌をきく', run: sing };
      const a = nearest(p.stones, me, 2); if (a < 0 || p.v[2] === 0 || p.t < len * 0.7 - 0.1) return null;
      return { label: '石をならす', at: p.stones[a], run: () => { p.hit = a; p.hitT = 0.4; if (song(p.seed + p.v[0], p.stones.length, len)[p.v[1]] !== a) { p.v[1] = 0; q.tell('miss'); q.share(p); return; } p.v[1]++; if (p.v[1] === len) { p.v[0]++; if (p.v[0] === p.rounds.length) { q.share(p); q.solve(p); return; } q.tell('next', p); sing(); } else q.share(p); } };
    },
    step: (p, q, c) => { if (p.heard !== p.v[2]) { p.heard = p.v[2]; p.t = -1; } p.t += c.dt; p.hitT = Math.max(0, (p.hitT || 0) - c.dt); const s = p.v[2] && !q.solved(p.id) ? song(p.seed + p.v[0], p.stones.length, p.rounds[p.v[0]]) : [], i = Math.floor(p.t / 0.7); p.show = c.on && p.t >= 0 && i < s.length && p.t % 0.7 < 0.5 ? s[i] : p.hitT > 0 ? p.hit : -1; },
  },
  // 鏡の向きを変えて、光を丸い石まで届かせる
  mirror: {
    v: p => [...p.start], max: () => 1, need: () => 1, now: (p, q) => +q.solved(p.id), done: () => {},
    aim: (p, q, me, on) => { const n = on && !q.solved(p.id) ? nearest(p.at.map(i => cellAt(p, i)), me, 1.6) : -1; return n < 0 ? null : { label: '鏡をまわす', at: cellAt(p, p.at[n]), run: () => { p.v[n] ^= 1; q.share(p); if (beam(p, p.v)[1]) q.solve(p); } }; },
  },
  // 床と、その上下左右がいっしょに裏返る。全部を光らせる
  tiles: {
    v: p => [...p.start], max: () => 1, need: p => p.w * p.w, now: p => p.v.reduce((a, b) => a + b, 0), done: p => p.v.fill(1),
    aim: (p, q, me, on) => { const i = on && !q.solved(p.id) ? cellOf(p, me) : -1; return i < 0 ? null : { label: '床をふむ', at: cellAt(p, i), run: () => { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i % p.w + a, z = Math.floor(i / p.w) + b; if (x >= 0 && x < p.w && z >= 0 && z < p.w) p.v[z * p.w + x] ^= 1; } q.share(p); if (all(p.v)) q.solve(p); } }; },
  },
  // 全部の床を 1 度ずつふむ。同じ床を 2 度ふむか、とちゅうで外へ出ると、初めから
  stroke: {
    v: p => zeros(p.on.length), max: () => 1, need: p => p.on.filter(Boolean).length, now: p => p.v.reduce((a, b) => a + b, 0), init: p => { p.cell = -1; p.mine = false; }, done: p => { p.v = [...p.on]; },
    step: (p, q, c) => {
      if (q.solved(p.id)) return; const reset = () => { if (p.v.some(Boolean)) { p.v.fill(0); q.share(p); if (p.mine) q.tell('again'); } p.mine = false; };
      if (!c.on) { if (p.mine) reset(); p.cell = -1; return; } if (!c.me.grounded) return;
      let i = cellOf(p, c.me); if (i >= 0 && !p.on[i]) i = -2; const out = Math.abs(c.me.x - p.x) > (p.w / 2 + 0.25) * p.s || Math.abs(c.me.z - p.z) > (p.h / 2 + 0.25) * p.s;
      if (p.mine && (i === -2 || out)) { reset(); p.cell = -1; return; } if (i < 0 || i === p.cell) return; p.cell = i;
      if (p.v[i]) { reset(); p.cell = i; return; } p.v[i] = 1; p.mine = true; q.share(p); if (p.v.every((b, k) => b === p.on[k])) q.solve(p);
    },
  },
  // 足あとをたどり、とぎれた先を掘る
  trail: {
    v: () => [], need: () => 1, now: (p, q) => +q.solved(p.id), done: () => {},
    aim: (p, q, me, on) => { if (!on || q.solved(p.id) || !p.ends.some(e => near(e, me) < 9)) return null; if (q.items[q.hold]?.kind !== 'shovel') return { label: 'スコップがいる', run: () => q.tell('noshovel') }; return { label: 'ここを掘る', run: () => { p.dug = [...(p.dug || []), { x: me.x + Math.sin(me.ry) * 0.6, z: me.z + Math.cos(me.ry) * 0.6 }].slice(-6); if (near(p.ends[p.real], me) < 1.9) q.solve(p); else q.tell(p.ends.some((e, i) => i !== p.real && near(e, me) < 1.9) ? 'fake' : 'empty'); } }; },
  },
  // まわりの物を数えて、3 つの石の数字を合わせる
  count: {
    v: () => [0, 0, 0], max: () => 9, need: () => 1, now: (p, q) => +q.solved(p.id), done: p => { p.v = [...p.answer]; },
    aim: (p, q, me, on) => { const i = on && !q.solved(p.id) ? nearest(p.dials, me, 1.7) : -1; return i < 0 ? null : { label: '数字を進める', at: p.dials[i], run: () => { p.v[i] = spinDial(p.v[i]); q.share(p); if (p.v.every((n, k) => n === p.answer[k])) q.solve(p); } }; },
  },
  // 石を台へ運び、重さの合計を数字にぴったり合わせる。v：その石が台にのっているか
  scale: {
    v: p => zeros(p.stones.length), max: () => 1, need: p => p.target, now: p => p.stones.reduce((n, s, i) => n + (p.v[i] ? s.w : 0), 0), done: p => { p.v = p.stones.map((_, i) => +p.answer.includes(i)); },
    aim: (p, q, me, on) => {
      if (q.solved(p.id)) return null; const held = q.load?.id === p.id ? q.load.i : -1;
      if (near(p, me) < 2.4) { if (held >= 0) return on ? { label: '石をのせる', run: () => { p.v[held] = 1; q.load = null; q.share(p); if (KIND.scale.now(p) === p.target) q.solve(p); else if (KIND.scale.now(p) > p.target) q.tell('heavy'); } } : null; const i = p.v.lastIndexOf(1); return i < 0 || q.load ? null : { label: '石をおろす', run: () => { p.v[i] = 0; q.load = { id: p.id, i }; q.share(p); } }; }
      if (held >= 0) return { label: '石をもどす', run: () => { q.load = null; } }; const i = nearest(p.stones.map((s, i) => p.v[i] || q.taken(p.id, i) ? { x: 1e9, z: 0 } : s), me, 1.7); return i < 0 || q.load || q.hold >= 0 || q.torch > 0 ? null : { label: '石を持つ', at: p.stones[i], run: () => { q.load = { id: p.id, i }; } };
    },
    step: (p, q, c) => { if (q.load?.id === p.id && near(p, c.me) > 16) { q.load = null; q.tell('back'); } },
  },
  // 石板の絵と同じになるように、石を光らせる。地面の並びは、絵から回してある
  star: {
    v: p => zeros(p.stones.length), max: () => 1, need: p => p.key.length, now: p => p.v.reduce((a, b) => a + b, 0), done: p => { p.v = zeros(p.stones.length); p.key.forEach(k => { p.v[p.map[k]] = 1; }); },
    aim: (p, q, me, on) => { const i = on && !q.solved(p.id) ? nearest(p.stones, me, 1.5) : -1; return i < 0 ? null : { label: p.v[i] ? '光を消す' : '光らせる', at: p.stones[i], run: () => { p.v[i] ^= 1; q.share(p); const want = new Set(p.key.map(k => p.map[k])); if (p.v.every((b, k) => b === +want.has(k))) q.solve(p); } }; },
  },
};
const ballAt = (p, i) => { const a = i / p.dishes.length * Math.PI * 2 + 0.9; return { x: p.mound.x + Math.sin(a) * 2, z: p.mound.z + Math.cos(a) * 2, r: BALL.start, vx: 0, vz: 0, mine: false, net: null, idle: 9, moved: false }; }, fits = (d, b) => b.r >= d.min && b.r <= d.max;

// 雪玉を押す：玉の向こうがわへ転がす。少し横にずれて押しても、体のほうを玉の真後ろへ寄せて、押しつづけられるようにする
function shove(q, p, b, i, me, dt) {
  const ox = b.x - me.x, oz = b.z - me.z, d = Math.hypot(ox, oz) || 1e-6, e = b.r * 0.92 + R; if (d >= e || Math.abs(me.y - q.w.heightAt(b.x, b.z)) > b.r * 2) return;
  const nx = ox / d, nz = oz / d, sp = Math.hypot(me.hvx, me.hvz), into = me.hvx * nx + me.hvz * nz; me.x = b.x - nx * e; me.z = b.z - nz * e;
  if (q.solved(p.id) || into <= 0.05) return;
  const ux = me.hvx / sp, uz = me.hvz / sp, k = 1 - Math.exp(-dt * 2.5); let gx = nx + ux * 1.5, gz = nz + uz * 1.5; const g = Math.hypot(gx, gz) || 1, v = Math.min(into, 3.2 - b.r * 1.1); gx /= g; gz /= g;
  b.vx = gx * v * 1.03; b.vz = gz * v * 1.03; me.x += (b.x - ux * e - me.x) * k; me.z += (b.z - uz * e - me.z) * k; me.hvx *= 1 - 0.1 * b.r; me.hvz *= 1 - 0.1 * b.r;
  if (!b.mine) { b.mine = true; b.net = null; } b.idle = 0; p.push = i; q.push = { p, i };
}
function roll(q, p, b, i, dt) {
  const w = q.w; b.idle += dt;
  if (b.net) { const k = 1 - Math.exp(-dt * 9), f = Math.exp(-dt * 1.5); b.net.x += b.vx * dt; b.net.z += b.vz * dt; b.vx *= f; b.vz *= f; b.x += (b.net.x - b.x) * k; b.z += (b.net.z - b.z) * k; b.r += (b.net.r - b.r) * k; return; }
  const ice = w.iceAt(b.x, b.z), n = w.normalAt(b.x, b.z), ox = b.x, oz = b.z, was = b.r;
  if (Math.hypot(n[0], n[2]) > 0.24) { b.vx += n[0] * 5 * dt; b.vz += n[2] * 5 * dt; }   // ゆるい坂では止まっていられる
  const f = Math.exp(-dt * (ice ? 0.45 : 2.2)); b.vx *= f; b.vz *= f; if (Math.hypot(b.vx, b.vz) < 0.05) b.vx = b.vz = 0;
  b.x += b.vx * dt; b.z += b.vz * dt;
  for (const [cx, cz, r] of w.hits(b.x, b.z)) { const dx = b.x - cx, dz = b.z - cz, d = Math.hypot(dx, dz) || 1e-6, e = r + b.r * 0.9; if (d < e) { b.x = cx + dx / d * e; b.z = cz + dz / d * e; const v = b.vx * dx / d + b.vz * dz / d; if (v < 0) { b.vx -= dx / d * v * 1.2; b.vz -= dz / d * v * 1.2; } } }
  if (!ice) b.r = Math.min(BALL.max, b.r + Math.hypot(b.x - ox, b.z - oz) * BALL.grow);
  if (q.flames.some(a => near(a, b) < 3.4)) b.r = Math.max(BALL.min, b.r - 0.07 * dt);
  // 皿の上で、押されていなくて、大きさが合っていれば、まん中へおさまる
  const t = p.dishes.find(d => near(d, b) < 0.9 && fits(d, b)); if (t && b.idle > 0.15) { const s = 1 - Math.exp(-dt * 6); b.x += (t.x - b.x) * s; b.z += (t.z - b.z) * s; b.vx = b.vz = 0; }
  if (w.heightAt(b.x, b.z) < 0.5 || near(b, p) > 150) Object.assign(b, ballAt(p, i), { mine: true });   // 海へ落ちた・遠くへ行きすぎた：元の場所へ
  if (Math.hypot(b.x - ox, b.z - oz) > 1e-4 || Math.abs(b.r - was) > 1e-5) b.moved = true;
}

// base：始めるときのセーブ { solved, fires, last }。out：部屋へ知らせる口 { flag(名前), state(謎, 数の列), ball(謎, 番, 中身) }（1 人なら空）
export function makeQuest(w, base, out = {}) {
  const q = { w, flags: new Set(), torch: 0, full: TORCH, last: base.last ?? 0, events: [], push: null, load: null, flames: [], others: [], night: 0, hold: -1 };
  q.items = ITEMS.map((d, i) => { const at = base.items?.[i]; return { ...d, home: { x: d.x, z: d.z }, i, ...(Array.isArray(at) && Number.isFinite(at[0]) && w.heightAt(at[0], at[1]) > 0.3 ? { x: at[0], z: at[1] } : {}) }; }); q.toys = DECOR.map(d => ({ ...d, t: 9, on: false }));
  // いま地面にある道具か（部品は、もらえる謎を解いてから、はめるまで。だれかが持っていれば、地面にはない）
  q.lies = it => (it.from == null || (q.solved(it.from) && !q.flags.has('k' + it.to) && !q.solved(it.to))) && q.hold !== it.i && !q.others.some(o => o.load === ITEM + it.i);
  // 動かないわけ：'needs' 部品が足りない／'night' 夜ではない／'guard' 守り石にだれもいない／'' 動く
  q.why = (p, bodies) => q.solved(p.id) ? '' : p.needs && !q.flags.has('k' + p.id) ? 'needs' : p.night && q.night < 0.6 ? 'night' : p.guard && !bodies.some(b => near(p.guard, b) < 1.3) ? 'guard' : '';
  q.list = PUZZLES.map(d => { const p = { ...d, k: KIND[d.kind], t: 0, show: -1, push: -1, on: d.on, power: !d.guard }; p.v = p.k.v(p); p.k.init?.(p); return p; });
  q.solved = i => q.flags.has('s' + i); q.tell = (key, p) => q.events.push({ key, p }); q.solve = p => q.raise('s' + p.id); q.share = p => out.state?.(p.id, p.v);
  q.count = () => q.list.filter(p => q.solved(p.id)).length;
  q.taken = (id, i) => q.others.some(o => o.load === id * 16 + i + 1);                // 仲間が持っている石
  // 札を立てる。mine：この端末で起きた（部屋へ知らせる）／quiet：始めるときに、もとから立っていた（お祝いをしない）
  q.raise = (key, mine = true, quiet = false) => {
    const n = +key.slice(1), p = key[0] === 's' ? q.list[n] : null; if (q.flags.has(key) || (key[0] === 's' && !p)) return; q.flags.add(key); if (p) { p.k.done(p, q); if (q.load?.id === n) q.load = null; }
    if (quiet) return; q.events.push({ key, mine, p }); if (mine) out.flag?.(key);
  };
  for (const i of base.fires || [0]) q.raise('f' + i, false, true); for (const i of base.placed || []) q.raise('k' + i, false, true); for (const i of base.solved || []) q.raise('s' + i, false, true);
  // 部屋から届いた知らせ。形のおかしいものは使わない
  q.setState = (id, v) => { const p = q.list[id]; if (!p || q.solved(id) || !Array.isArray(v) || v.length !== p.v.length || !v.every(Number.isInteger)) return; p.v = v.map((n, i) => clamp(n, 0, p.k.max(p, i))); if (p.kind === 'stroke' && !p.v.some(Boolean)) p.mine = false; };
  q.setBall = (id, i, d) => {
    const p = q.list[id], b = p?.balls?.[i]; if (!b || q.solved(id) || !Array.isArray(d?.p) || d.p.length !== 3 || !d.p.every(Number.isFinite) || (b.mine && b.idle < 0.4)) return;   // いま自分が押している玉は、自分の手元を優先
    b.mine = false; b.net = { x: d.p[0], z: d.p[1], r: clamp(d.p[2], BALL.min, BALL.max) }; [b.vx, b.vz] = Array.isArray(d.v) ? [0, 1].map(k => clamp(+d.v[k] || 0, -9, 9)) : [0, 0];
  };
  const active = me => q.list.filter(p => near(p, me) < p.r + 12);

  // いま「さわる」ボタンでできること：{ label, run }。なければ null
  q.aim = me => {
    const it = q.items[q.hold]; if (it?.to != null && near(q.list[it.to].slot, me) < 2.4) return { label: 'はめこむ', at: q.list[it.to].slot, run: () => { q.hold = -1; q.raise('k' + it.to); } };
    for (const p of active(me)) { const a = p.k.aim?.(p, q, me, p.power); if (a) return a; }
    const free = !q.load && q.hold < 0 && !(q.torch > 0), g = free && q.items.find(it => q.lies(it) && near(it, me) < 1.9); if (g) return { label: `${g.name}を持つ`, at: g, run: () => { q.hold = g.i; q.tell('take', g); } };
    const t = q.toys.find(t => (t.kind === 'bell' || t.kind === 'lamp') && near(t, me) < 2.2); if (t) return { label: t.kind === 'bell' ? '鐘をならす' : '石にさわる', at: t, run: () => { t.t = 0; t.on = !t.on; q.tell(t.kind); } };
    const f = free && q.flames.find(f => near(f, me) < 2.4); return f ? { label: '火をもらう', run: () => { q.torch = q.full = f.time; q.tell('torch'); } } : null;
  };
  // 手に持っている道具を、足もとの少し前に置く
  q.putDown = me => { const it = q.items[q.hold]; if (!it) return; q.hold = -1; const x = me.x + Math.sin(me.ry) * 0.7, z = me.z + Math.cos(me.ry) * 0.7, dry = w.heightAt(x, z) > 0.3; Object.assign(it, dry ? { x, z } : it.home); out.item?.(it.i, [it.x, it.z].map(v => Math.round(v * 10) / 10)); q.tell('put', it); };
  q.setItem = (i, at) => { const it = q.items[i]; if (it && q.hold !== i && Array.isArray(at) && Number.isFinite(at[0]) && Number.isFinite(at[1]) && w.heightAt(at[0], at[1]) > 0.2) Object.assign(it, { x: at[0], z: at[1] }); };
  /* 1 コマ進める。me：自分（makePlayer の体。歩いたあとで渡す）／others：仲間 [{ x, z, load }]。load は、持っている石の番号（なければ 0） */
  q.step = (dt, me, others = []) => {
    q.others = others; const bodies = [me, ...others], list = active(me);
    FIRES.forEach((f, i) => { if (near(f, me) < 4.2) { q.raise('f' + i); if (q.last !== i) { q.last = i; q.tell('rest'); } } });
    q.flames = FIRES.filter((_, i) => q.flags.has('f' + i)).map(f => ({ ...f, time: TORCH }));
    for (const p of list) { if (p.source) q.flames.push({ ...p.source, time: p.time || TORCH }); if (p.bowls) p.bowls.forEach((b, i) => { if (q.flags.has(`l${p.id}_${i}`)) q.flames.push({ x: b.x, z: b.z, time: p.time }); }); }
    if (q.torch > 0) { const f = q.flames.find(f => near(f, me) < 1.9); if (f) q.full = Math.max(q.full, f.time); q.torch = f ? q.full : q.torch - dt; if (me.y < -0.25) q.torch = 0; if (q.torch <= 0) { q.torch = 0; q.tell('out'); } }
    if (q.hold >= 0 && q.others.some(o => o.load === ITEM + q.hold && o.first)) q.hold = -1;   // 同じ道具を同時に持った：first（id が先の人）のものになる
    for (const t of q.toys) { t.t += dt; const d = near(t, me); if (t.kind === 'plate') { const on = d < 1.1; if (on && !t.on) t.t = 0; t.on = on; } t.see = d < 26 && t.kind === 'totem'; }
    q.push = null; for (const p of list) { p.why = q.why(p, bodies); p.power = !p.why; p.k.step?.(p, q, { dt, me, bodies, on: p.power }); }
    for (const p of q.list) if (p.balls && !list.includes(p)) for (const b of p.balls) if (b.net) { Object.assign(b, b.net); b.net = null; }   // 遠くの雪玉：知らされた場所へ、そのまま置く
  };
  // 部屋へ知らせる雪玉（自分が動かした分だけ。呼ぶのは 1 秒に 5 回まで）
  q.flush = () => { for (const p of q.list) p.balls?.forEach((b, i) => { if (b.mine && b.moved) { b.moved = false; out.ball?.(p.id, i, { p: [b.x, b.z, b.r].map(v => Math.round(v * 100) / 100), v: [b.vx, b.vz].map(v => Math.round(v * 10) / 10) }); } }); };
  // あとから来る人のために、いまの途中の形を全部知らせる（部屋を作ったとき）
  q.shareAll = () => { for (const p of q.list) if (!q.solved(p.id) && p.v.length && p.v.some((n, i) => n !== p.k.v(p)[i])) q.share(p); };
  // いま近くにある謎と、進み具合
  const spots = q.list.map(p => [p, p.guard, p.slot, p.tell, p.source, ...['bowls', 'dishes', 'stones', 'plates', 'dials'].flatMap(k => p[k] || []), ...(p.trails || []).flat()].filter(Boolean));
  q.here = me => { let b = null, d = 20; for (const p of q.list) if (near(p, me) < p.r + 20) for (const s of spots[p.id]) { const e = near(s, me); if (e < d) { d = e; b = p; } } return b && { p: b, now: b.k.now(b, q), need: b.k.need(b) }; };
  return q;
}
