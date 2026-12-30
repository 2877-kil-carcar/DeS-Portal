/* 歩く・さわる・押すボットの体。本物の makePlayer と makeQuest を、画面なしで動かす（検査・生成器・文字で遊ぶ道具が使う）。
     const a = bot({ x, z }, { base, dt })        1 人ぶんの端末。a.me 体／a.q 全体／a.log 起きた事の名前／a.t 過ぎた秒
     const r = room({ seed }), a = r.join(at)     つながった端末。だれかが動くと、全員の時間が進む。知らせは遅れて届く
   場所は全部 { x, z }。単位は m と秒 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { openIsland, makePlayer, FIRES, HALF } from '../../apps/gallery/adventure2-world.js';
import { makeQuest, KIND, BOARD, PUZZLES, ITEM } from '../../apps/gallery/adventure2-quest.js';
import { LIST, STONES, LOGS, ITEMS, DECOR } from '../../apps/gallery/adventure2-list.js';
import { near, STEP } from '../../apps/gallery/adventure2-kit.js';

export { makeQuest, KIND, BOARD, PUZZLES, ITEM, near, assert };
export const SITES = [...LIST, ...STONES];                                            // 謎 0〜63 と、地域の石 64〜70
const raw = gunzipSync(fs.readFileSync(new URL('../../apps/gallery/adventure2-island.bin', import.meta.url)));
export const w = openIsland(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
export const mulberry = s => () => {
  s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const R = 0.3;

// ── 道をさがす ──
/* a から goal の stop 以内までの、まがり角の列（通れなければ null）。walls：盤の壁と押せる物／avoid：ふみたくない所 [x, z, 半径]。0.4 m のマスでさがす */
function local(a, goal, stop, walls, avoid) {
  const s = 0.4, pad = 12, x0 = Math.min(a.x, goal.x) - pad, z0 = Math.min(a.z, goal.z) - pad,
    W = Math.ceil((Math.abs(a.x - goal.x) + pad * 2) / s), H = Math.ceil((Math.abs(a.z - goal.z) + pad * 2) / s), known = new Int8Array(W * H);
  const X1 = x0 + W * s, Z1 = z0 + H * s; walls = walls.filter(b => Array.isArray(b) ? b[0] + b[2] > x0 && b[0] - b[2] < X1 && b[1] + b[2] > z0 && b[1] - b[2] < Z1 : b.x1 > x0 && b.x0 < X1 && b.z1 > z0 && b.z0 < Z1);
  const open = (x, z) => {
    for (const [cx, cz, r] of w.hits(x, z)) if (Math.hypot(x - cx, z - cz) < r + R + 0.04) return false;
    for (const b of walls) if (Array.isArray(b) ? Math.hypot(x - b[0], z - b[1]) < b[2] + R + 0.04
      : Math.hypot(x - Math.max(b.x0, Math.min(b.x1, x)), z - Math.max(b.z0, Math.min(b.z1, z))) < R + 0.04) return false;
    for (const [cx, cz, r] of avoid) if (Math.hypot(x - cx, z - cz) < r) return false;
    return w.heightAt(x, z) > 0.4 && w.normalAt(x, z)[1] > 0.74;
  };
  const at = n => ({ x: x0 + (n % W + 0.5) * s, z: z0 + (Math.floor(n / W) + 0.5) * s }), ok = n => {
    if (!known[n]) { const p = at(n); known[n] = open(p.x, p.z) ? 1 : 2; } return known[n] === 1;
  };
  const start = Math.floor((a.z - z0) / s) * W + Math.floor((a.x - x0) / s), cost = new Float32Array(W * H).fill(1e9),
    prev = new Int32Array(W * H).fill(-1), heap = [[0, start]];
  cost[start] = 0; let end = -1;
  const far = n => Math.max(0, near(at(n), goal) - stop), push = v => {
    heap.push(v); let i = heap.length - 1;
    while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = () => {
    const t = heap[0], l = heap.pop();
    if (heap.length) {
      heap[0] = l; let i = 0;
      for (;;) {
        let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c;
      }
    }
    return t;
  };
  while (heap.length) {
    const [f, n] = pop(); if (f > cost[n] + far(n) + 2e-3) continue; if (near(at(n), goal) <= Math.max(stop - 0.12, 0.29)) { end = n; break; }
    const x = n % W, z = Math.floor(n / W);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const X = x + dx, Z = z + dz, m = Z * W + X;
      if (X < 0 || Z < 0 || X >= W || Z >= H || !ok(m) || (dx && dz && !(ok(z * W + X) && ok(Z * W + x)))) continue;
      const c = cost[n] + s * Math.hypot(dx, dz); if (c < cost[m] - 1e-3) { cost[m] = c; prev[m] = n; push([c + far(m), m]); }
    }
  }
  if (end < 0) return null; const path = []; for (let n = end; n !== start; n = prev[n]) path.unshift(at(n));
  if (open(goal.x, goal.z)) path.push({ x: goal.x, z: goal.z });
  const clear = (p, q) => {
    const n = Math.ceil(near(p, q) / 0.15); for (let i = 1; i < n; i++) if (!open(p.x + (q.x - p.x) * i / n, p.z + (q.z - p.z) * i / n)) return false;
    return true;
  }, out = [];
  let from = { x: a.x, z: a.z };
  for (let i = 0; i < path.length;) { let j = i; while (j + 1 < path.length && clear(from, path[j + 1])) j++; out.push(from = path[j]); i = j + 1; }
  return out;
}
// 島の遠い所へ：10 m のマスのうち、はじまりの浜から、急でない所だけを通って行ける所（門の庭は、かべでふさがっているので通らない）
const G = 10, N = 150, pos = v => -HALF + (v + 0.5) * G, cell = p => Math.floor((p.z + HALF) / G) * N + Math.floor((p.x + HALF) / G),
  AROUND = [0, 1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1];
const gardens = LIST.filter(p => p.kind === 'plates'), okay = i => {
  const x = pos(i % N), z = pos(Math.floor(i / N)); if (w.heightAt(x, z) < 0.5 || gardens.some(p => near(p, { x, z }) < p.r + 1)) return false;
  for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) if (w.normalAt(x + a, z + b)[1] < 0.74) return false; return true;
};
let land = null;
const LAND = () => {
  if (land) return land; land = new Uint8Array(N * N); let list = [cell(FIRES[0])]; land[list[0]] = 1;
  while (list.length) {
    const next = []; for (const c of list) for (const d of [1, -1, N, -N]) if (!land[c + d] && okay(c + d)) { land[c + d] = 1; next.push(c + d); }
    list = next;
  }
  return land;
};
export const reached = p => AROUND.some(d => LAND()[cell(p) + d]);
export function route(from, to) {
  const L = LAND(), find = p => AROUND.map(d => cell(p) + d).find(c => L[c]), goal = find(to), start = find(from),
    prev = new Int32Array(N * N).fill(-1);
  assert(goal != null && start != null, '歩いて行けない所'); prev[start] = start; let list = [start];
  while (list.length && prev[goal] < 0) {
    const next = []; for (const c of list) for (const d of [1, -1, N, -N]) if (L[c + d] && prev[c + d] < 0) { prev[c + d] = c; next.push(c + d); }
    list = next;
  }
  const path = []; for (let c = goal; c !== start; c = prev[c]) path.unshift({ x: pos(c % N), z: pos(Math.floor(c / N)) }); return path;
}

// ── 1 人ぶんの端末 ──
export function bot(at, { base = {}, out = {}, dt = 1 / 60, now = 0 } = {}) {
  const me = makePlayer(w, at.x, at.z), q = makeQuest(w, base, out), log = []; let errands = [], leg = null, since = 0;
  const a = {
    me, q, log, friends: [], t: 0, dt, pace: 1, p: id => q.site(id), around: null,   // pace：歩く速さの倍率（0.8 なら、指で動かす人）
    // 1 コマ：(mx, mz) へ歩く。ほかの端末とつながっていれば、全員の時間が進む
    tick(mx = 0, mz = 0) { a.step(mx, mz); a.around?.(); },
    step(mx = 0, mz = 0) {
      me.step(dt, mx * a.pace, mz * a.pace); a.t += dt; q.step(dt, me, a.friends, now + a.t * 1000); log.push(...q.events.map(e => e.key));
      a.last = q.events.splice(0);
    },
    wait(sec) { for (const e = a.t + sec; a.t < e;) a.tick(); },
    // p へまっすぐ歩く。木や石に当たったら、よけて回りこむ。着けば true
    walk(p, stop = 1.2, max = 90) {
      const s = a.t; let turn = 0, stuck = 0, hold = 0;
      while (near(p, me) > stop) {
        const d = near(p, me), ox = me.x, oz = me.z, c = Math.cos(turn), n = Math.sin(turn), mx = (p.x - me.x) / d, mz = (p.z - me.z) / d,
          k = d < 0.8 && !turn ? 0.45 : 1;
        a.tick((mx * c + mz * n) * k, (mz * c - mx * n) * k);
        hold -= dt; stuck = near(me, { x: ox, z: oz }) < 0.35 * dt ? stuck + dt : 0;
        if (stuck > 0.25) {
          turn = turn ? -Math.sign(turn) * Math.min(2.4, Math.abs(turn) * 1.35) : 1; hold = 0.7; stuck = 0;
        } else if (turn && hold < 0) turn = 0;
        if (a.t - s > max) return false;
      } return true;
    },
    walls: () => q.list.filter(p => q.up(p) && q.dist(p, me) < 80).flatMap(p => [...(p.k.walls?.(p, q) || []), ...(p.slides || []).filter(Boolean).map(m => {
      const { half: h, round } = p.k.push(p, p.v[0], p.v.slice(2), q);
      return round ? [m.x, m.z, h] : { x0: m.x - h, z0: m.z - h, x1: m.x + h, z1: m.z + h };
    })]),
    plan: (p, stop = 0.5, avoid = []) => local(me, p, stop, a.walls(), avoid),
    // 壁・木・盤の物をよけて、p の stop 以内まで歩く。着けなければ、誤りにする
    go(p, stop = 0.5, { avoid = [] } = {}) {
      const hop = c => a.walk(c, 4, 12) || ((a.plan(c, 2) || []).every(e => a.walk(e, 0.4, 12)) && near(c, me) <= 4);   // 正面に広い壁があれば、道をさがす
      if (near(p, me) > 70) for (const c of route(me, p)) if (near(c, p) > 40 && !hop(c)) {   // 木や岩にはさまったら、少し動いて、道をさがし直す
        for (let n = 0; n < 24 && !a.plan(c, 4); n++) a.tick(Math.sin(n), Math.cos(n)); const l = a.plan(c, 4); assert(l, `とちゅうで止まった (${me.x.toFixed(0)}, ${me.z.toFixed(0)})`); for (const d of l) a.walk(d, 0.3, 12);
      }
      for (let n = 0; n < 5; n++) {
        if (near(p, me) <= stop) return; const l = a.plan(p, stop, avoid); if (!l) break;
        if (!l.length && a.walk(p, stop, 2)) return;                                  // もう、すぐそば：あと 1 歩だけ寄る
        for (const [i, c] of l.entries()) if (!a.walk(c, i === l.length - 1 ? 0.1 : 0.3, 3 + near(c, me))) break;
        else if (near(p, me) <= stop) return;
      }
      assert(near(p, me) <= stop, `(${p.x}, ${p.z}) へ着けない：いま (${me.x.toFixed(1)}, ${me.z.toFixed(1)})`);
    },
    // 遠い所 o へ：火のついたたき火へ飛んだほうが近ければ、飛ぶ（画面の地図と同じ。火や、持ち上げた物を持っている間は、飛べない）
    fly(o) {
      const f = FIRES.filter((_, i) => q.flags.has('f' + i)).reduce((b, f) => !b || near(f, o) < near(b, o) ? f : b, null);
      if (f && near(f, o) + 12 < near(me, o) && !q.load && !(q.torch > 0)) { me.warp(f.x + 1.5, f.z - 3); a.tick(); }
    },
    // さわる（label は、出ているはずのボタンの名前か、正規表現）／「おく」「もどす」を押す
    act(label) {
      const k = q.aim(me);
      assert(
        k && (label instanceof RegExp ? label.test(k.label) : !label || k.label === label),
        `「${label}」のはずが「${k?.label}」(${me.x.toFixed(1)}, ${me.z.toFixed(1)})`
      );
      k.run(); a.tick();
    },
    back(label) { const k = q.back(me); assert.equal(k?.label, label); k.run(); a.tick(); },
    use(p, label, stop = 1.2) { a.go(p, stop); a.act(label); },
    // p の i 番めの物を、向き d（0 東・1 西・2 北・3 南）へ 1 マス押す。動いたら true
    push(p, i, d) {
      if (!p.slides) a.tick(); while (p.slides.some(m => m && m.k < 1)) a.tick();
      const m = p.slides[i], half = p.k.push(p, p.v[0], p.v.slice(2), q).half, ux = -STEP[d][0], uz = -STEP[d][1], was = p.v, e = half + R + 0.25;
      a.go({ x: m.x - ux * e, z: m.z - uz * e }, 0.2); for (const end = a.t + 1.6; a.t < end && p.v === was;) a.tick(ux, uz);
      const moved = p.v !== was; a.wait(0.4); return moved;
    },
    // 見る石 key に立って、2 秒見る。見えた物を返す
    eye(p, key) { const e = q.eyes(p).find(e => e.key === key); a.go(e, 0.8); a.wait(2.2); return q.view(p); },
    // 段が変わる動きがおわるまで待つ
    settle(p) { while (!q.ready(p)) a.tick(); a.tick(); },
    /* 用事の列 [{ to, stop, label }]。だれか（room）の時間が進む間に、自分で順に歩いて、さわる（label がなければ、行くだけ） */
    send(list) { errands = [...list]; leg = null; }, get idle() { return !errands.length; },
    drift() {
      const e = errands[0]; if (!e) { a.step(); return; } if (!leg) { leg = a.plan(e.to, e.stop ?? 0.8) || []; since = a.t; } if (!leg.length) leg.push(e.to);
      assert(a.t - since < 120, `仲間が、用事の所へ着けない：いま (${me.x.toFixed(1)}, ${me.z.toFixed(1)})`);   // 待つ側が、いつまでも回りつづけないように
      while (leg.length > 1 && near(leg[0], me) < 0.35) leg.shift();
      const d = near(leg[0], me) || 1; a.step((leg[0].x - me.x) / d, (leg[0].z - me.z) / d);
      if (near(e.to, me) <= (e.stop ?? 0.8)) {
        if (e.label) { const k = q.aim(me); assert.equal(k?.label, e.label); k.run(); } errands.shift(); leg = null;
      }
    },
  };
  a.tick(); log.length = 0; return a;
}

/* 部屋：上書きだけのデータベース（Firebase と同じく、1 つの端末から見た順は守られる）。知らせは min〜max 秒おくれる。
   だれかの tick で全員が 1 コマ進む。r.db に、いまの値／r.puts に、書きこみの数 */
export function room({ seed = 1, min = 0.05, max = 0.25, base = {}, dt = 1 / 60 } = {}) {
  const rnd = mulberry(seed), ends = [], r = { t: 0, puts: 0, db: new Map(), ends, lag: () => min + rnd() * (max - min) };
  const apply = (e, key, v) => {
    const q = e.a.q, n = +key.slice(1); if (key[0] === 'p') q.setState(n, v); else if (key[0] === 'i') q.setItem(n, v);
    else if (key === 'd') q.setRest(v); else q.raise(key, false, e.fresh);
  };
  const send = (from, key, v) => { r.puts++; from.out.push([Math.max(r.t + r.lag(), from.out.at(-1)?.[0] ?? 0), key, structuredClone(v)]); };
  r.pump = () => {
    r.t += dt;
    for (const e of ends) while (e.out[0]?.[0] <= r.t) {
      const [, key, v] = e.out.shift(); r.db.set(key, v);
      for (const o of ends) if (o !== e) o.in.push([Math.max(r.t + r.lag(), o.in.at(-1)?.[0] ?? 0), key, v]);
    }
    for (const e of ends) while (e.in[0]?.[0] <= r.t) { const [, key, v] = e.in.shift(); apply(e, key, structuredClone(v)); }
  };
  const load = q => q.hold >= 0 ? ITEM + q.hold : q.load ? q.load.id * 16 + q.load.i + 1 : 0;
  r.join = (at, more = {}) => {
    const e = { in: [], out: [], fresh: true };
    e.a = bot(
      at,
      {
        base: { ...base, ...more }, dt, now: r.t * 1000,
        out: { flag: k => send(e, k, 1), state: (id, v) => send(e, 'p' + id, v), item: (i, at) => send(e, 'i' + i, at), rest: s => send(e, 'd', s) }
      }
    );
    // 札を先に：解けた謎を、もう一度お祝いしない
    for (const [key, v] of [...r.db].sort(([a], [b]) => (a[0] === 'p') - (b[0] === 'p'))) apply(e, key, structuredClone(v)); e.a.q.events.length = 0;
    e.fresh = false; ends.push(e);
    e.a.around = () => {
      const all = ends.map(o => ({ x: o.a.me.x, z: o.a.me.z, ry: o.a.me.ry, load: load(o.a.q), torch: o.a.q.torch > 0 ? 1 + o.a.q.give : 0 }));
      ends.forEach((o, i) => { o.a.friends = all.filter((_, k) => k !== i).map((f, k) => ({ ...f, first: k < i })); if (o !== e) o.a.drift(); });
      r.pump();
    };
    if (ends.length > 1) { e.a.around(); e.a.tick(); }                                // 仲間がそばにいる事を、はじめの 1 コマから、どの端末も知っている
    return e.a;
  };
  r.wait = sec => { for (const e = r.t + sec; r.t < e;) ends[0].a.tick(); }; return r;
}

/* 生成器が場所を決める時に：半径 r の物を (x, z) に置けるか。own 以外の謎の盤と石・かざり・道具・たき火・木・岩・急な坂をよける（relay の皿など、あとから決める物に使う） */
const fixed = [...[...LIST, ...STONES].flatMap(p => [...(p.open || p.id === 61 || p.id === 62 ? [] : [[p.x, p.z, p.r, p.id]]), ...p.solid.map(([x, z, r]) => [x, z, r + 0.8, -1]), ...(p.eyes || []).map(e => [e.x, e.z, 3, p.id]), ...(p.drop ? [[p.drop.x, p.drop.z, 0.8, -1]] : [])]),
  ...FIRES.map(f => [f.x, f.z, 4, -1]), ...[...LOGS, ...ITEMS].map(p => [p.x, p.z, 1, -1]), ...DECOR.flatMap(d => (d.path || [d]).map(q => [q.x, q.z, 3, -1]))];
export const vacant = (x, z, r, own = -1) => fixed.every(([a, b, c, id]) => (own >= 0 && id === own) || Math.hypot(a - x, b - z) > c + r)
  && w.hits(x, z).every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r) && w.heightAt(x, z) > 1.5 && w.normalAt(x, z, 1.5)[1] > 0.93;
