// もふもふ冒険 2 の謎・セーブ・部屋のそろえ方を、描画も通信もなしで検査する。60 個を、自動操縦が歩いて・さわって・押して解く。
// 使い方：node tools/test-adventure2-quest.mjs          … 全部
//         node tools/test-adventure2-quest.mjs 12 snow   … 番号か種類をしぼる（部屋とセーブの検査は、しぼらないときだけ）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { openIsland, makePlayer, nightAt, CYCLE, FIRES, HALF } from '../apps/gallery/adventure2-world.js';
import { makeQuest, sequence, song, beam, cellAt, PUZZLES, ITEM } from '../apps/gallery/adventure2-quest.js';
import { SLOTS, KEY, load, write, keep, fresh, toCode, fromCode } from '../apps/gallery/adventure2-save.js';

const raw = gunzipSync(fs.readFileSync(new URL('../apps/gallery/adventure2-island.bin', import.meta.url))), w = openIsland(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NEW = { solved: [], fires: [0], last: 0 }, only = process.argv.slice(2);
// 1 人ぶんの端末。friends は、同じ謎にいる仲間 [{ x, z, load }]
function player(at, base = NEW, out = {}, dt = 1 / 60) {
  const me = makePlayer(w, at.x, at.z), q = makeQuest(w, base, out), log = []; let t = 0;
  const a = { me, q, log, friends: [], get t() { return t; }, tick(mx = 0, mz = 0) { me.step(dt, mx, mz); q.step(dt, me, a.friends); log.push(...q.events.map(e => e.key)); q.events.length = 0; t += dt; if (Math.round(t / dt) % 12 === 0) q.flush(); }, wait(s) { for (const e = t + s; t < e;) a.tick(); },
    walk(p, stop = 1.2, max = 90) {                                                   // まっすぐ歩き、木や石に当たったら、よけて回りこむ
      const s = t; let turn = 0, stuck = 0, hold = 0;
      while (near(p, me) > stop) { const d = near(p, me), ox = me.x, oz = me.z, c = Math.cos(turn), n = Math.sin(turn), mx = (p.x - me.x) / d, mz = (p.z - me.z) / d, k = d < 0.8 && !turn ? 0.45 : 1; a.tick((mx * c + mz * n) * k, (mz * c - mx * n) * k); hold -= dt; stuck = near(me, { x: ox, z: oz }) < 0.35 * dt ? stuck + dt : 0; if (stuck > 0.25) { turn = turn ? -Math.sign(turn) * Math.min(2.4, Math.abs(turn) * 1.35) : 1; hold = 0.7; stuck = 0; } else if (turn && hold < 0) turn = 0; if (t - s > max) return false; }
      return true; },
    act(label) { const k = q.aim(me); assert.equal(k?.label, label, `「${label}」のはずが「${k?.label}」(${me.x.toFixed(1)}, ${me.z.toFixed(1)})`); k.run(); a.tick(); },
    use(p, stop, label) { assert(a.walk(p, stop), `(${p.x}, ${p.z}) へ着けない：いま (${me.x.toFixed(1)}, ${me.z.toFixed(1)})`); a.act(label); } };
  return a;
}
// 雪玉 b を、玉の後ろへ回りこんで目あてまで押す
function push(a, b, path) {
  for (const [n, p] of path.entries()) { const s = a.t; let back = true;
    while (near(p, b) > (n === path.length - 1 ? 0.5 : 2.5)) {
      const d = near(p, b), ux = (p.x - b.x) / d, uz = (p.z - b.z) / d, ox = a.me.x - b.x, oz = a.me.z - b.z, along = ox * ux + oz * uz, off = ox * -uz + oz * ux, e = b.r + 0.9;
      if (back) { const side = off >= 0 ? 1 : -1, tx = along > -0.3 ? b.x - uz * e * side * 1.2 - ux * 0.8 : b.x - ux * e, tz = along > -0.3 ? b.z + ux * e * side * 1.2 - uz * 0.8 : b.z - uz * e, m = Math.hypot(tx - a.me.x, tz - a.me.z); if (m < 0.35 && along < -0.3) back = false; else a.tick((tx - a.me.x) / m, (tz - a.me.z) / m); }
      else { a.tick(ux - -uz * off * 0.6, uz - ux * off * 0.6); if (along > -0.1 || Math.abs(off) > b.r + 0.5) back = true; }
      assert(a.t - s < 120, `雪玉を (${p.x}, ${p.z}) へ運べない（いま ${b.x.toFixed(1)}, ${b.z.toFixed(1)} 半径 ${b.r.toFixed(2)}）`);
    } }
  a.wait(1.2);
}
const watch = (a, p, sec) => { const seen = []; let was = -1; for (const e = a.t + sec; a.t < e;) { a.tick(); if (p.show >= 0 && p.show !== was) seen.push(p.show); was = p.show; } return seen; };
// 種類ごとの解き方。人が見て分かること（光った記号・歌・足あと・絵）だけを使う
const SOLVE = {
  relay(a, p) { a.use(p.source || FIRES[0], 2, '火をもらう'); for (const b of p.bowls) { assert(a.walk(b, 1.7)); assert(a.q.torch > 1, `火皿へ着く前に消えそう：のこり ${a.q.torch.toFixed(1)} 秒`); a.act('火をうつす'); } },
  snow(a, p) { const order = p.dishes.map((_, i) => i).sort((i, k) => p.dishes[i].min - p.dishes[k].min); for (const k of order) { push(a, p.balls[k], p.id === 1 && k === 1 ? [{ x: 14, z: -155 }, { x: 60, z: -135 }, p.dishes[k]] : [p.dishes[k]]); assert(p.seat[k] >= 0, `皿 ${k} におさまらない：半径 ${p.balls[k].r.toFixed(2)}（合うのは ${p.dishes[k].min}〜${p.dishes[k].max}）`); } },
  ring(a, p) { assert(a.walk({ x: p.tell.px, z: p.tell.pz }, 0.8)); const seen = watch(a, p, 1.6 * p.len + 1.2); assert.equal(new Set(seen).size, p.len); const in_ = s => { const d = near(s, p); return { x: s.x + (p.x - s.x) / d * 1.5, z: s.z + (p.z - s.z) / d * 1.5 }; }; assert(a.walk(p, 2)); for (const i of seen) a.use(in_(p.stones[i]), 0.6, '石にさわる'); },
  plates(a, p) { if (p.co) { a.friends.push({ ...p.plates[1] }); assert(a.walk(p.plates[0], 0.8)); return; } let best = null, d = 1e9; const go = (at, left, sum, path) => { if (sum >= d) return; if (!left.length) { d = sum; best = path; } for (const i of left) go(i, left.filter(k => k !== i), sum + (at < 0 ? 0 : near(p.plates[at], p.plates[i])), [...path, i]); }; go(-1, p.plates.map((_, i) => i), 0, []); for (const i of best) assert(a.walk(p.plates[i], 1.1)); },
  echo(a, p) { for (const len of p.rounds) { if (len === p.rounds[0]) a.use(p, 1.7, '歌をきく'); a.wait(0.5); const seen = []; let on = false; for (const e = a.t + 0.6 + len * 0.7; a.t < e;) { a.tick(); if (p.show >= 0 && !on) seen.push(p.show); on = p.show >= 0; } assert.deepEqual(seen, song(p.seed + p.rounds.indexOf(len), p.stones.length, len)); for (const i of seen) a.use({ x: p.x + (p.stones[i].x - p.x) * 0.72, z: p.z + (p.stones[i].z - p.z) * 0.72 }, 0.55, '石をならす'); } },
  mirror(a, p) { let best = null; for (let b = 0; b < 1 << p.at.length; b++) { const v = p.at.map((_, i) => b >> i & 1), diff = v.map((x, i) => x !== p.v[i] ? i : -1).filter(i => i >= 0); if (beam(p, v)[1] && (!best || diff.length < best.length)) best = diff; } for (const i of best) { const c = cellAt(p, p.at[i]); let n = 0; while (true) { const s = { x: c.x + [0, 0.95, 0, -0.95][n % 4], z: c.z + [-0.95, 0, 0.95, 0][n % 4] }; if (a.walk(s, 0.25, 12) && near(a.q.aim(a.me)?.at || { x: 1e9, z: 0 }, c) < 0.1) break; assert(++n < 8, '鏡へ着けない'); } a.act('鏡をまわす'); } },
  tiles(a, p) { for (const i of p.answer) a.use(cellAt(p, i), 0.4, '床をふむ'); },
  stroke(a, p) { const s = p.answer[0], c = cellAt(p, s), x = s % p.w, z = Math.floor(s / p.w), o = x === 0 ? [-1, 0] : x === p.w - 1 ? [1, 0] : z === 0 ? [0, -1] : [0, 1], out = { x: c.x + o[0] * 1.9, z: c.z + o[1] * 1.9 }; for (const q of [{ x: p.x + o[0] * 11, z: p.z + o[1] * 11 }, out]) assert(a.walk(q, 0.25)); for (const i of p.answer) assert(a.walk(cellAt(p, i), 0.22), '床の上で止まった'); },
  trail(a, p) { const l = p.trails[p.real]; for (const q of l) assert(a.walk(q, 1.2), '足あとを追えない'); const u = l.at(-2), e = l.at(-1), d = near(u, e), to = { x: e.x + (e.x - u.x) / d * 3.6, z: e.z + (e.z - u.z) / d * 3.6 }; assert(near(to, p.ends[p.real]) < 1.2, '足あとの向きの先に、宝がない'); assert(a.walk(to, 0.4)); a.act('ここを掘る'); },
  count(a, p) { assert.deepEqual(p.groups.map(g => g.length), p.answer); p.answer.forEach((n, i) => { const c = { x: p.dials[i].x - Math.sin(p.ry) * 1, z: p.dials[i].z - Math.cos(p.ry) * 1 }; assert(a.walk(c, 0.35)); for (let k = 0; k < n; k++) a.act('数字を進める'); }); },
  scale(a, p) { for (const i of p.answer) { a.use(p.stones[i], 1.2, '石を持つ'); a.use(p, 2.1, '石をのせる'); } },
  star(a, p) { for (const k of p.key) { const s = p.stones[p.map[k]]; let ok = false; for (const [x, z] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) if (a.walk({ x: s.x + x * 0.8, z: s.z + z * 0.8 }, 0.15, 10)) { ok = true; break; } assert(ok, '石へ着けない'); a.act('光らせる'); } },
};

// 歩いて行ける所：はじまりの浜から、急でない 10m のマスをたどる
const G = 10, W = 150, pos = v => -HALF + (v + 0.5) * G, cell = p => Math.floor((p.z + HALF) / G) * W + Math.floor((p.x + HALF) / G), okay = i => { const x = pos(i % W), z = pos(Math.floor(i / W)); if (w.heightAt(x, z) < 0.5) return false; for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) if (w.normalAt(x + a, z + b)[1] < 0.74) return false; return true; };
const land = new Uint8Array(W * W); { let list = [cell(FIRES[0])]; land[list[0]] = 1; while (list.length) { const next = []; for (const c of list) for (const d of [1, -1, W, -W]) if (!land[c + d] && okay(c + d)) { land[c + d] = 1; next.push(c + d); } list = next; } }
const route = (from, to) => { const goal = [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].map(d => cell(to) + d).find(c => land[c]), start = [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].map(d => cell(from) + d).find(c => land[c]), prev = new Int32Array(W * W).fill(-1); prev[start] = start; let list = [start]; while (list.length && prev[goal] < 0) { const next = []; for (const c of list) for (const d of [1, -1, W, -W]) if (land[c + d] && prev[c + d] < 0) { prev[c + d] = c; next.push(c + d); } list = next; } const path = []; for (let c = goal; c !== start; c = prev[c]) path.unshift({ x: pos(c % W), z: pos(Math.floor(c / W)) }); return path; };
const travel = (a, to, stop) => { for (const p of route(a.me, to)) if (near(p, to) > 9) assert(a.walk(p, 4, 60), `運ぶ途中で止まった (${a.me.x.toFixed(0)}, ${a.me.z.toFixed(0)})`); assert(a.walk(to, stop, 60), `(${to.x}, ${to.z}) へ着けない`); };
const reached = p => [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].some(d => land[cell(p) + d]);

assert.equal(PUZZLES.length, 60); assert(PUZZLES.every((p, i) => p.id === i)); assert.equal(new Set(PUZZLES.map(p => p.name)).size, 60); assert.equal(new Set(PUZZLES.map(p => p.kind)).size, 12);
let bad = 0; const rows = {};
for (const d of PUZZLES) {
  if (only.length && !only.includes(String(d.id)) && !only.includes(d.kind)) continue;
  try {
    assert(reached(d) && (!d.guard || reached(d.guard)), '浜から歩いて行けない'); let time = 0;
    for (const dt of [1 / 60, 1 / 20]) {
      const edge = d.kind === 'stroke' ? d.r : 5, a = player({ x: d.x, z: d.z }, { ...NEW, placed: d.needs ? [d.id] : [] }, {}, dt), p = a.q.list[d.id]; a.me.warp(d.x + (d.guard ? (d.x - d.guard.x) / near(d, d.guard) : 1) * edge, d.z + (d.guard ? (d.z - d.guard.z) / near(d, d.guard) : 0) * edge); a.wait(0.3);
      if (d.night) { assert.equal(p.why, 'night'); assert.equal(p.power, false); a.q.night = 1; a.tick(); assert.notEqual(p.why, 'night'); }
      if (d.kind === 'trail') a.q.hold = a.q.items.findIndex(t => t.kind === 'shovel');
      if (d.guard) {                                                                  // 守り石にだれもいなければ、動かない（火をもらう・石を持つ・雪玉を押すのはできる）
        assert.equal(p.power, false); if (!['relay', 'snow', 'trail', 'scale'].includes(d.kind)) for (const s of [d, ...(d.stones || []), ...(d.dials || [])]) assert.equal(p.k.aim?.(p, a.q, { x: s.x + 0.8, z: s.z, y: 0, ry: 0 }, false) ?? null, null, '守り石なしで動いてしまう');
        a.friends.push({ ...d.guard }); a.tick(); assert(p.power);
      }
      const s = a.t; SOLVE[d.kind](a, p); a.wait(0.3); assert(a.q.solved(d.id), `最後まで進めたのに解けない ${JSON.stringify(p.v)}`); assert(a.log.includes('s' + d.id)); time = a.t - s;
      const b = player(d, { solved: [d.id], fires: [0], last: 0 }); b.tick(); assert.equal(b.q.list[d.id].k.now(b.q.list[d.id], b.q), b.q.list[d.id].k.need(b.q.list[d.id]), 'セーブから始めると、解けた形になっていない');   // セーブから
    }
    (rows[d.kind] ||= []).push(`${d.name}${d.co ? '(2人)' : ''} ${time.toFixed(0)}秒`);
  } catch (e) { bad++; console.log(`× ${d.id} ${d.kind}「${d.name}」：${e.message.split('\n')[0]}`); if (only.length) console.log(e.stack.split('\n').slice(1, 4).join('\n')); }
}
for (const [k, l] of Object.entries(rows)) console.log(`${k}：${l.join('・')}`);
assert.equal(bad, 0, `${bad} 個が解けない`);
if (only.length) process.exit();

// ── 部品を運ぶ：もらえる謎を解くと出てくる → 持って歩く → 台にはめる → 動くようになって、解ける
{
  const said = [];
  for (const t of (await import('../apps/gallery/adventure2-list.js')).ITEMS.filter(t => t.kind === 'part')) {
    const from = PUZZLES[t.from], to = PUZZLES[t.to], sent = [], none = player(t); none.tick(); assert(!none.q.lies(none.q.items.find(k => k.to === t.to)), '解く前から部品がある');
    const a = player(from, { ...NEW, solved: [t.from] }, { flag: k => sent.push(k) }), p = a.q.list[t.to], it = a.q.items.find(k => k.to === t.to); a.me.warp(t.x + 4, t.z); a.tick(); assert(a.q.lies(it)); assert.equal(a.q.why(p, []), 'needs');
    a.use(it, 1.4, `${t.name}を持つ`); assert.equal(a.q.hold, it.i); assert(!a.q.lies(it)); const s = a.t; travel(a, to.slot, 1.9); said.push(`${from.name}→${to.name} ${((a.t - s) / 60).toFixed(1)}分`); a.act('はめこむ'); assert(sent.includes('k' + t.to) && a.q.hold === -1);
    if (to.night) a.q.night = 1; if (to.guard) a.friends.push({ ...to.guard }); a.tick(); assert(p.power, p.why); a.me.warp(to.x + to.r * 0.5, to.z); SOLVE[to.kind](a, p); a.wait(0.3); assert(a.q.solved(t.to));
  }
  console.log('運ぶ：' + said.join('・'));
}
// ── スコップ：いちばん近いスコップを持って、足あとの謎まで歩く。素手では掘れない
for (const d of PUZZLES.filter(p => p.kind === 'trail')) {
  const a = player(d), e = d.ends[d.real]; a.me.warp(e.x, e.z); a.tick(); a.act('スコップがいる'); assert(!a.q.solved(d.id));
  const s = a.q.items.filter(t => t.kind === 'shovel').sort((p, q) => near(p, d) - near(q, d))[0]; a.me.warp(s.x + 3, s.z); a.tick(); a.use(s, 1.4, 'スコップを持つ'); travel(a, d, 2.5); SOLVE.trail(a, a.q.list[d.id]); assert(a.q.solved(d.id));
}
// ── ランタン：持つ・置く・置いた場所がセーブに残る。手には 1 つだけ。海には置けない
{
  const sent = [], a = player(FIRES[0], NEW, { item: (i, at) => sent.push([i, at]) }), t = a.q.items[0]; a.use(t, 1.4, 'ランタンを持つ'); assert.notEqual(a.q.aim(a.me)?.label, '火をもらう'); travel(a, PUZZLES[7], 6); a.q.putDown(a.me); a.tick(); assert.equal(a.q.hold, -1); assert(a.q.lies(t) && near(t, a.me) < 1.2); assert.equal(sent[0][0], 0);
  const b = player(FIRES[0], { ...NEW, items: { 0: sent[0][1] } }); assert(near(b.q.items[0], t) < 0.2); b.q.setItem(0, [9999, 9999]); b.q.setItem(0, ['x', 1]); b.q.setItem(99, [0, 0]); assert(near(b.q.items[0], t) < 0.2);
}
// ── 昼と夜／かざり：謎は解けない・知らせも出ない
assert.equal(nightAt(0), 0); assert.equal(nightAt(599e3), 0); assert.equal(nightAt(800e3), 1); assert(nightAt(637e3) > 0.3 && nightAt(637e3) < 0.7); assert.equal(nightAt(CYCLE * 1000 + 5), 0); for (let t = 0; t < CYCLE * 2; t++) assert(Math.abs(nightAt(t * 1000) - nightAt(t * 1000 + 1000)) < 0.04);
{ const sent = [], out = { flag: k => sent.push(k), state: i => sent.push(i), item: i => sent.push(i) }, a = player(FIRES[0], NEW, out), seen = new Set(); for (const t of a.q.toys) { assert(reached(t), 'かざりへ歩いて行けない'); a.me.warp(t.x + 1.6, t.z); a.tick(); const k = a.q.aim(a.me); if (t.kind === 'bell' || t.kind === 'lamp') { assert(k); k.run(); a.tick(); } else assert.equal(k, null); if (t.kind === 'totem') assert(t.see); if (t.kind === 'plate') { a.me.warp(t.x, t.z); a.tick(); assert(t.on); } seen.add(t.kind); } assert.equal(seen.size, 6); assert.deepEqual(sent, []); }

// ── 部屋：2 台の端末を、0.2 秒おくれの疑似の通信でつなぐ。片方が解く間、もう片方でも同じ形になる
{
  const team = (base, spot) => {                                                     // a が解く人、b は spot に立っている仲間
    const queue = []; let n = 0; const ends = [], link = i => ({ flag: k => queue.push([n + 12, 1 - i, 'raise', k, false]), state: (id, v) => queue.push([n + 12, 1 - i, 'setState', id, [...v]]), ball: (id, k, d) => queue.push([n + 12, 1 - i, 'setBall', id, k, d]), item: (k, at) => queue.push([n + 12, 1 - i, 'setItem', k, at]) });
    const a = player(spot, base, link(0)), b = player(spot, base, link(1)); ends.push(a, b); const step = a.tick, code = q => q.hold >= 0 ? ITEM + q.hold : q.load ? q.load.id * 16 + q.load.i + 1 : 0;
    a.tick = (x, z) => { a.friends = [{ x: b.me.x, z: b.me.z, load: code(b.q) }]; b.friends = [{ x: a.me.x, z: a.me.z, load: code(a.q) }]; step(x, z); b.tick(); while (queue[0]?.[0] <= n) { const [, to, call, ...v] = queue.shift(); ends[to].q[call](...v); } n++; }; return [a, b];
  };
  for (const id of [3, 6, 7, 10, 11, 14, 16, 21, 24, 27, 29, 33, 38, 44, 48, 53, 58]) {
    const d = PUZZLES[id], [a, b] = team({ ...NEW, placed: d.needs ? [id] : [] }, d.guard || { x: d.x + d.r * 0.4, z: d.z }), p = a.q.list[id], q = b.q.list[id]; a.q.night = b.q.night = d.night ? 1 : 0; a.me.warp(d.x + (d.kind === 'stroke' ? d.r : 5), d.z); if (d.kind === 'trail') a.q.hold = 4; if (!d.guard) b.me.warp(d.x + d.r + 4, d.z); a.wait(0.4);
    a.wait = sec => { for (const e = a.t + sec; a.t < e;) a.tick(); }; SOLVE[d.kind](a, p); a.wait(0.6); assert(b.q.solved(id) && b.log.includes('s' + id), `${id} ${d.name}：仲間の端末で解けたことにならない`); assert.deepEqual(q.v, p.v, `${d.name}：形がそろわない`); if (p.balls) p.balls.forEach((c, i) => assert(near(c, q.balls[i]) < 0.3, '雪玉がそろわない'));
  }
  // 2 人で同時にふむ／同じ道具は 1 人しか持てない／持っている道具は、仲間の地面から消え、置くと現れる
  for (const id of [18, 19]) { const d = PUZZLES[id], [a, b] = team(NEW, d.plates[0]); a.me.warp(d.plates[1].x, d.plates[1].z + 5); a.wait(0.5); assert(!a.q.solved(id)); a.walk(d.plates[1], 0.8); a.tick(); assert(a.q.solved(id) && b.q.solved(id)); }
  const [a, b] = team(NEW, FIRES[0]), t = a.q.items[0]; a.me.warp(t.x + 1, t.z); b.me.warp(t.x - 1, t.z); a.tick(); a.act('ランタンを持つ'); a.tick(); assert(!b.q.lies(b.q.items[0]) && b.q.aim(b.me)?.label !== 'ランタンを持つ'); a.me.warp(t.x + 12, t.z); a.tick(); a.q.putDown(a.me); for (let i = 0; i < 30; i++) a.tick(); assert(b.q.lies(b.q.items[0]) && near(b.q.items[0], a.q.items[0]) < 0.1);
}
// おかしな知らせは、使わない
{ const a = player(PUZZLES[30]), v = [...a.q.list[30].v]; for (const bad of [null, 'x', [], [1], v.map(() => 'a'), v.map(() => NaN), v.map(() => 1.5)]) a.q.setState(30, bad); assert.deepEqual(a.q.list[30].v, v); a.q.setState(99, [1]); a.q.setBall(1, 9, {}); a.q.setBall(1, 0, { p: [NaN, 0, 0] }); a.q.raise('s99', false); a.q.setState(45, [99, -5, 3]); assert.deepEqual(a.q.list[45].v, [9, 0, 3]); a.tick(); }

// ── セーブ：10 個・名前・自動セーブ・引き継ぎコード
const box = (o = {}) => ({ o, getItem: k => o[k] ?? null, setItem(k, v) { if (this.full) throw new Error('いっぱい'); o[k] = String(v); } });
{
  const s = box(); assert.equal(load(s).length, SLOTS); assert(load(s).every(v => v === null)); const a = fresh('  <b>みんなの島\n'); assert.equal(a.name, 'bみんなの島'.slice(0, 12));
  assert(write(3, a, s)); assert.equal(load(s)[3].name, a.name); assert.equal(load(s).filter(Boolean).length, 1); for (let i = 0; i < SLOTS; i++) write(i, fresh('島' + i), s); assert.equal(load(s).filter(Boolean).length, SLOTS);
  const cur = load(s)[5]; assert(keep(5, { ...cur, solved: [1], fires: [0, 2], last: 2 }, s)); assert(keep(5, { ...cur, solved: [0], last: 0 }, s)); assert.deepEqual([load(s)[5].solved, load(s)[5].fires, load(s)[5].name], [[0, 1], [0, 2], '島5']);   // 別のタブの分も残る
  write(5, fresh('別の島'), s); assert.equal(keep(5, cur, s), false); assert.equal(load(s)[5].name, '別の島'); write(5, null, s); assert.equal(keep(5, cur, s), false); assert.equal(load(s)[5], null);
  s.full = true; assert.equal(write(0, fresh('x'), s), false); const bad = box({ [KEY]: '{こわれた' }); assert(load(bad).every(v => v === null)); assert.equal(bad.o[KEY + ':broken'], '{こわれた');
  for (let n = 0; n < 500; n++) { const solved = Array.from({ length: 64 }, (_, i) => i).filter(() => Math.random() < n / 500), fires = [0, 1, 2, 3, 4, 5, 6].filter(i => !i || Math.random() < 0.5), v = { solved, fires, last: fires.at(-1) }, c = toCode(v); assert.match(c, /^[A-Z2-9]{6}-[A-Z2-9]{6}-[A-Z2-9]{6}$/); assert.deepEqual(fromCode(c), v); assert.deepEqual(fromCode(' ' + c.toLowerCase().replaceAll('-', ' ')), v); }
  let miss = 0; const c = toCode({ solved: [0, 2], fires: [0, 1], last: 1 }).replaceAll('-', ''); for (let i = 0; i < 18; i++) for (const ch of 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') if (ch !== c[i]) miss += fromCode(c.slice(0, i) + ch + c.slice(i + 1)) !== null; console.log(`1 文字まちがえたコードが通る数：${miss}/558`); assert(miss < 12); assert.equal(fromCode('ABC'), null);
}
console.log(`謎 ${PUZZLES.length} 個・部屋・セーブ：ok`);
