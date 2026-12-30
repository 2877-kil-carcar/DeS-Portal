// もふもふ冒険 2 の共通の規則（adventure2-quest.js・adventure2-kit.js）を、試しの種類で検査する：段・もどす・はじめから・押す動き・部品・おさらい・古いセーブ・部屋のそろえ方。
// 本物の盤は使わないので、種類のファイルがまだ空でも動く。使い方：node tools/test-adventure2-base.mjs
import { bot, room, mulberry, near, assert, makeQuest, KIND, BOARD, PUZZLES, w } from './adv2/walk.mjs';
import { gridAt, cellOf, pack, unpack, keepOut } from '../apps/gallery/adventure2-kit.js';
import { TURN } from '../apps/gallery/adventure2-quest.js';

// 試しの種類：box（箱を印へ押す・last）／dots（4 つの点をさわる・max）／dial（数を合わせて決め石・commit）
const g = { w: 4, h: 4, s: 1.6 }, box = {
  kind: 'tiles', undo: true, size: 2, max: (p, s, i) => i ? 999 : 15, begin: (p, s) => [p.st[s].at, 0],
    judge: (p, s, b) => ({ ok: b[0] === p.st[s].to }),
    view: (p, s, b, see) => ({ at: b[0], to: see('a') ? p.st[s].to : null, roll: p.slides?.[0]?.k }), hints: {},
  push: (p, s, b) => ({ g, half: 0.8, cells: [[b[0] % 4, Math.floor(b[0] / 4)]], go: (i, d) => {
    const c = b[0] % 4 + [1, -1, 0, 0][d], r = Math.floor(b[0] / 4) + [0, 0, -1, 1][d];
    return c < 0 || r < 0 || c > 3 || r > 3 ? null : [r * 4 + c, b[1] + 1];
  } }),
};
const spot = (p, i) => ({ x: p.x + [6, 0, -6, 0][i], z: p.z + [0, 6, 0, -6][i] }), dots = {
  kind: 'relay', merge: 'max', undo: false, size: 4, max: () => 5, begin: () => [0, 0, 0, 0],
    judge: (p, s, b) => ({ ok: b.every(n => n >= s + 1) }), view: (p, s, b) => ({ b }), hints: {},
  aim: (p, q, me) => {
    const i = [0, 1, 2, 3].find(i => near(spot(p, i), me) < 1.5), b = p.v.slice(2);
    return i == null || b[i] > 4 ? null : { label: 'つける', at: spot(p, i), run: () => q.write(p, b.map((n, k) => n + (k === i))) };
  },
}, dial = {
  kind: 'star', undo: true, commit: true, size: 1, max: () => 9, begin: () => [0], judge: (p, s, b) => ({ ok: b[0] === p.st[s].n, bad: ['まん中'] }),
    view: (p, s, b) => ({ n: b[0], bad: p.bad }), hints: {},
  aim: (p, q, me) => near(p, me) < 2 ? { label: '進める', at: p, run: () => q.write(p, [(p.v[2] + 1) % 10]) } : null,
    walls: p => [[p.x + 4, p.z, 0.5], { x0: p.x - 5, z0: p.z - 1, x1: p.x - 3, z1: p.z + 1 }],
};
const real = { ...KIND }; Object.assign(KIND, { tiles: box, relay: dots, star: dial });
for (const k in BOARD) BOARD[k] = {};                                                  // ほかの種類の、作りかけの盤にさわらない
BOARD.tiles = { 30: [{ at: 5, to: 7 }, { at: 0, to: 12 }, { at: 1, to: 2 }], 33: [{ at: 5, to: 6 }, { at: 0, to: 12 }], 31: [{ at: 5, to: 6 }, { at: 5, to: 6 }, { at: 5, to: 4, part: 1 }] };
BOARD.relay = { 0: [{}, {}, {}] }; BOARD.star = { 55: [{ n: 2 }, { n: 1 }, { n: 3 }] };
const B = PUZZLES[30], D = PUZZLES[0], C = PUZZLES[55], south = p => ({ x: p.x, z: p.z - 5 }), ok = t => console.log('ok ' + t);

// ── 小道具：向き・まとめた数・ぶつかり ──
{
  assert(gridAt(B, g, 3, 0).x < gridAt(B, g, 0, 0).x && gridAt(B, g, 0, 0).z > gridAt(B, g, 0, 3).z, '東が右（−x）、北が上（+z）でない');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) assert.deepEqual(cellOf(B, g, gridAt(B, g, c, r)), [c, r]);
  assert.equal(cellOf(B, g, gridAt(B, g, 4, 0)), null);
  const rnd = mulberry(5);
  for (const bits of [1, 2, 3]) for (const n of [1, 22, 25, 64, 81]) {
    const l = Array.from({ length: n }, () => Math.floor(rnd() * 2 ** bits)), v = pack(l, bits); assert(v.every(x => x >= 0 && x < 2 ** 24));
    assert.deepEqual(unpack(v, bits, n), l);
  }
  for (let i = 0; i < 2000; i++) {
    const me = { x: rnd() * 4 - 2, z: rnd() * 4 - 2 }; keepOut(me, [[0.3, 0, 0.7], { x0: -1.6, z0: -1, x1: -1.2, z1: 1 }]);
    assert(Math.hypot(me.x - 0.3, me.z) > 0.98 && !(me.x > -1.88 && me.x < -0.92 && Math.abs(me.z) < 0.98), '壁の中に残った');
  }
  ok('小道具');
}
// ── 1 人：0.28 秒で 1 マス。転がる間は押せない。段が変わる間は遊べない。もどす・はじめから ──
for (const dt of [1 / 60, 1 / 20]) {
  const a = bot(south(B), { dt }), p = a.p(30); a.go({ x: gridAt(B, g, 0, 1).x + 0.4, z: B.z + 0.8 }, 0.25); const t0 = a.t; let first = 0, second = 0;
  while (p.v[0] === 0 && a.t - t0 < 6) {
    const n = p.v[3]; a.tick(-1, 0); if (p.v[0] === 0 && p.v[3] > n) { if (!first) first = a.t; } else if (p.v[0] === 1) second = a.t;
  }
  assert(first && second, '押せない'); assert(second - first >= 0.35 + 0.28 - dt * 2 && second - first < 1.6, `2 マス目までの秒 ${(second - first).toFixed(2)}`);
  assert.deepEqual(a.log.filter(k => k === 'stage'), ['stage']); assert(!a.q.live(p)); assert.equal(a.q.view(p).at, 7, '解けた形が、しばらく見えていない');
  assert.equal(a.q.write(p, [1, 1]), false); const t1 = a.t; a.settle(p); assert(Math.abs(a.t - t1 - TURN[2]) < 0.15);
  assert.equal(a.q.view(p).at, 0);
  assert(a.push(p, 0, 3)); assert(a.push(p, 0, 0)); assert.deepEqual(p.v, [1, 2, 5, 2]); a.go(gridAt(B, g, 2, 2), 0.3); a.back('もどす');
  assert.deepEqual(p.v, [1, 3, 4, 1]); assert.equal(a.q.view(p).at, 4);
  assert(!a.push(p, 0, 1), 'ふちの外へ押せてしまう'); a.use(p.reset, 'はじめから'); assert.deepEqual(p.v, [1, 4, 0, 0]); a.go(gridAt(B, g, 2, 2), 0.3); a.back('もどす');
  assert.equal(p.v[2], 4, 'はじめからを、もどせない'); for (let i = 0; i < 2; i++) assert(a.push(p, 0, 3)); assert.equal(p.v[0], 2); a.settle(p);
  assert(a.push(p, 0, 0));
  assert(a.q.solved(30) && a.log.includes('s30')); assert.equal(a.q.view(p).at, 2); const v = [...p.v]; a.q.write(p, [0, 0]); a.q.restart(p);
  a.q.undo(p); a.q.win(p); assert.deepEqual(p.v, v, '解けたあとに動く');
}
ok('段・押す動き・もどす・はじめから（60 コマと 20 コマ）');
// ── 見る石のそばでも、もどせる。見はらしの盤は、ふちから 5 m まで ──
{
  const a = bot(south(PUZZLES[33])), p = a.p(33), e = p.eyes[0]; assert(a.push(p, 0, 2)); a.go(e, 0.5); assert.equal(a.q.field, null); a.back('もどす'); assert.equal(p.v[2], 5); assert.equal(a.q.back(a.me), null);
  a.me.warp(p.x, p.z - p.r - 4); a.tick(); assert.equal(a.q.field, p); a.me.warp(p.x, p.z - p.r - 6); a.tick(); assert.equal(a.q.field, null); ok('見る石のそばの「もどす」・見はらしの盤');
}
// ── 部品のいる段：はめるまで、さわれない ──
{
  const a = bot(south(PUZZLES[31])), p = a.p(31); a.q.win(p); a.settle(p); a.q.win(p); a.settle(p); assert(a.q.needs(p) && !a.q.live(p));
  assert.equal(a.q.write(p, [4, 1]), false); assert.equal(a.q.here(a.me).needs, '床のかけら');
  a.q.hold = 7; a.use(p.slot, 'はめこむ', 2); assert(a.q.live(p)); assert(a.push(p, 0, 1)); assert(a.q.solved(31)); ok('部品');
}
// ── 決め石：だめならゆれる。壁に当たる ──
{
  const a = bot(south(C)), p = a.p(55); a.use(p.commit, '決める'); assert.deepEqual(p.bad, ['まん中']); a.wait(2.6); assert.deepEqual(p.bad, []);
  a.go({ x: C.x, z: C.z - 1 }, 0.5); a.act('進める'); a.act('進める'); a.use(p.commit, '決める'); assert.equal(p.v[0], 1);
  a.settle(p);
  for (const s of [1, -1]) {
    a.go({ x: C.x + s * 6.5, z: C.z }, 0.4); assert(!a.walk(C, 1, 0.9)); assert(Math.abs(a.me.x - C.x) > 4.7, '壁を抜けた'); a.go(C, 1.5);
  }
  ok('決め石・壁');
}
// ── 段が変わる時：せり上がる物に、はじき飛ばされない。見る石に立ったままなら、新しい段の絵も写す ──
for (const dt of [1 / 60, 1 / 20]) {
  const a = bot(gridAt(B, g, 0, 0), { dt }), p = a.p(30); a.q.win(p); let far = 0;
  while (!a.q.ready(p)) { const x = a.me.x, z = a.me.z; a.tick(); far = Math.max(far, near(a.me, { x, z })); }
  const m = p.slides[0]; assert(far < 3 * dt, `1 コマで ${far.toFixed(2)} m とばされた`); assert(Math.max(Math.abs(m.x - a.me.x), Math.abs(m.z - a.me.z)) > 1.09, '箱の中に残った');
  const e = PUZZLES[33].eyes[0], b = bot(e, { dt }), o = b.p(33), seen = [];
  const look = sec => { for (const end = b.t + sec; b.t < end;) { b.tick(); seen.push(...b.last.filter(v => v.key === 'copy').map(v => [v.s, v.view.to].join())); } };
  look(3); b.q.win(o); look(5); assert.deepEqual(seen, ['0,6', '1,12'], '手帳に写した絵');
}
ok('段が変わる時の体・見る石の絵');
// ── 知らせの順：解けた札だけが先に届いたら、盤はしまう。同じ形の盤でも、番が 2 つ以上進んでいたら（とちゅうを見ていないだけなので）ゆれない ──
{
  const a = bot(south(B)), p = a.p(30), o = a.p(55); a.q.raise('s30', false); assert(!a.q.up(p)); a.q.setState(30, [2, 5, 2, 3]); assert(!a.q.up(p) && !a.log.includes('stage'));
  a.q.setState(55, [0, 2, 0]); assert.deepEqual(o.bad, []); a.q.setState(55, [0, 3, 0]); assert.deepEqual(o.bad, ['まん中']);
  // 入ってすぐ（まだ 1 コマも進んでいない時）に届いた盤も、いまの時刻で調べる：もう消えた火皿で、段を進めない
  const { judge } = dots; dots.judge = (p, s, b, q) => ({ ok: b.every(n => n * 1000 > q.clock) }); const q = makeQuest(w, {}, { now: () => 350000 });
  q.setState(0, [0, 0, 1, 1, 2, 3]); assert.equal(q.site(0).v[0], 0); q.setState(0, [0, 0, 5, 4, 4, 4]); assert.equal(q.site(0).v[0], 1); dots.judge = judge; ok('知らせの順・時刻');
}
// ── 古いセーブ { solved, fires, last, placed, items } で始める。解けた謎は解けたまま。おさらいは、外へ知らせない ──
{
  const sent = [], out = { flag: k => sent.push(k), state: (id, v) => sent.push([id, v]) },
    a = bot(
      south(B), { base: { solved: [30, 55, 3, 99, -1, 'x'], fires: [0, 2], last: 2, placed: [31, 5], items: { 0: [10, -560], 1: ['x', 2] } }, out }
    ),
    p = a.p(30);
  assert(a.q.solved(30) && a.q.solved(3) && !a.q.solved(31) && a.q.count() === 3); assert(a.q.flags.has('k31') && !a.q.flags.has('k5'));
  assert.equal(a.q.last, 2); assert.equal(a.q.items[0].x, 10); assert.deepEqual(a.log, []); assert(!a.q.up(p)); assert.equal(sent.length, 0);
  a.use(p.post, 'もう一度あそぶ', 1.5); assert(p.local && !a.q.over(p)); a.settle(p); a.push(p, 0, 0); a.q.setState(30, [0, 50, 3, 9]);
  assert.equal(p.v[2], 6, 'おさらい中に、部屋の知らせを採った'); a.push(p, 0, 0); assert.equal(p.v[0], 1); a.settle(p); a.q.win(p); a.settle(p); a.q.win(p); a.tick();
  assert(p.finished && a.log.includes('again') && a.q.solved(30));
  a.use(p.post, 'もう一度あそぶ', 1.5); a.use(p.post, 'おさらいをやめる', 1.5); assert(!p.local && !a.q.up(p));
  assert.deepEqual(sent.filter(k => Array.isArray(k) || k[0] === 's'), []);
  const mid = bot(south(B), { base: { mid: { 30: [1, 7, 6, 3], 55: [9, 0, 0], 0: 'x', 77: [1] } } }); assert.deepEqual(mid.p(30).v, [1, 7, 6, 3]);
  assert.deepEqual(mid.q.mid(), { 30: [1, 7, 6, 3] }); const none = bot(south(B), { base: { solved: [0, 2], fires: [0, 1], last: 1 } });
  assert(none.q.solved(2)); ok('古いセーブ・とちゅうの盤・おさらい');
}
// ── でたらめな知らせは、使わない ──
{
  const a = bot(south(B)), q = a.q, p = a.p(30), v = p.v, rnd = mulberry(9),
    junk = [
      null, undefined, 0, 'x', NaN, [], {}, [1], [0, 1, 2], [0, 1, 2, 3, 4], ['0', 1, 2, 3], [0, 1, -1, 0], [0, 1, 1.5, 0], [0, 1, 16, 0],
      [3, 0, 0, 0], [0, 2 ** 25, 1, 1], [0, NaN, 1, 1], [0, 1, null, 0], [0, Infinity, 1, 1]
    ];
  for (const j of junk) for (const id of [30, 0, 55, 99, -1, 'x', 64]) q.setState(id, j); assert.equal(p.v, v); const n = q.flags.size;
  for (const k of ['s99', 's64', 's-1', 's1.5', 's', '', 'x1', 'k30', 'k99', 't0', 't7', 'w7', 'f7', 'p30', 's030', 'constructor', '__proto__']) q.raise(k, false);
  assert.equal(q.flags.size, n);
  for (const at of [null, [1], ['a', 1], [NaN, 0], [9999, 9999]]) q.setItem(0, at); q.setItem(99, [0, 0]);
  for (const s of [NaN, -5, 'x', Infinity, null]) q.setRest(s); assert.equal(q.rested, 0); assert(near(q.items[0], q.items[0].home) < 0.01);
  for (let i = 0; i < 3000; i++) q.setState(
    30, Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => rnd() < 0.7 ? Math.floor(rnd() * 20) : rnd() < 0.5 ? -rnd() * 9 : rnd() * 1e9)
  );
  assert(p.v.length === 4 && p.v[0] < 3 && p.v[2] <= 15); a.wait(3); ok('でたらめな知らせ');
}
// ── 知らせの順番が、どう入れかわっても、同じ形になる ──
{
  const rnd = mulberry(3); for (const [id, top] of [[30, [2, 4, 15, 9]], [0, [2, 2, 5, 5, 5, 5]]]) for (let n = 0; n < 300; n++) {
    const l = Array.from({ length: 7 }, () => top.map(m => Math.floor(rnd() * (m + 1)))), mix = () => {
      const c = [...l]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c;
    };
    const ends = [0, 1, 2].map(() => {
      const q = makeQuest(w, {}); KIND.tiles.judge = KIND.relay.judge = () => ({ ok: false }); for (const v of mix()) q.setState(id, v);
      return q.site(id).v;
    });
    assert.deepEqual(ends[0], ends[1]); assert.deepEqual(ends[0], ends[2]);
  }
  KIND.tiles.judge = (p, s, b) => ({ ok: b[0] === p.st[s].to }); KIND.relay.judge = (p, s, b) => ({ ok: b.every(n => n >= s + 1) }); ok('順番の入れかわり');
}
// ── 部屋：3 台が、同時に・でたらめに書く。知らせはおくれる。最後に、全員とデータベースが同じ形になる ──
{
  let puts = 0, most = 0; const rnd = mulberry(77), N = 40;
  for (let n = 0; n < N; n++) {
    const r = room({ seed: n + 1, max: 0.6, dt: 1 / 20 }), ends = [0, 1, 2].map(i => r.join({ x: B.x + 6 + i, z: B.z - 6 })), far = [0, 1, 2].map(i => ends[i]);
    for (let k = 0; k < 40; k++) {
      const a = far[Math.floor(rnd() * 3)], q = a.q, p = q.site(30), o = q.site(0), u = rnd();
      if (u < 0.55) q.write(p, [Math.floor(rnd() * 16), p.v[3] + 1]); else if (u < 0.62) q.undo(p); else if (u < 0.68) q.restart(p);
      else if (u < 0.95) {
        const b = o.v.slice(2), i = Math.floor(rnd() * 4); if (b[i] < 5) q.write(o, b.map((v, k) => v + (k === i)));
      } else q.restart(o);
      if (rnd() < 0.7) r.wait(rnd() * 0.5);
    }
    const before = r.puts; r.wait(8); most = Math.max(most, r.puts - before); puts += r.puts; const now = r.puts; r.wait(3);
    assert.equal(r.puts, now, '書きこみが止まらない');
    for (const id of [30, 0]) {
      const [x, y, z] = ends.map(a => a.p(id)), db = r.db.get('p' + id);
      assert.equal(ends.map(a => a.q.solved(id)).filter(Boolean).length % 3, 0, `解けたかが、そろわない（種 ${n}）`); if (ends[0].q.solved(id)) continue;
      assert.deepEqual(x.v, y.v); assert.deepEqual(x.v, z.v, `そろわない（種 ${n}・謎 ${id}）`); if (db) assert.deepEqual(db, x.v);
    }
  }
  ok(`3 台で同時に書く：${N} 回とも、そろった（書きこみ 平均 ${(puts / N).toFixed(0)}、落ち着くまでの書き直し 最大 ${most}）`);
}
// ── 部屋：2 人の体で。a が箱を押し、b の画面でも同じに転がる。あとから入った人にも見える。だめだった決め石は、両方でゆれる ──
{
  const r = room({ seed: 4 }), a = r.join(south(B)), b = r.join({ x: B.x + 9, z: B.z }), p = a.p(30), o = b.p(30); assert(a.push(p, 0, 0));
  a.wait(0.5); assert.deepEqual(o.v, p.v); assert(near(o.slides[0], p.slides[0]) < 0.01);
  const c = r.join({ x: B.x - 9, z: B.z }); assert.deepEqual(c.p(30).v, p.v); assert(a.push(p, 0, 0)); a.wait(0.5); assert.equal(o.v[0], 1);
  assert.equal(c.p(30).v[0], 1); assert(b.log.includes('stage')); a.settle(p); r.wait(0.5); a.q.win(p); a.settle(p); r.wait(0.5); a.push(p, 0, 0);
  a.wait(0.6); for (const e of [a, b, c]) assert(e.q.solved(30) && e.log.includes('s30')); const d = r.join(south(B));
  assert(d.q.solved(30) && !d.log.includes('s30') && !d.q.up(d.p(30)));
  const s = room({ seed: 6 }), e = s.join({ x: C.x, z: C.z - 1 }), f = s.join({ x: C.x + 7, z: C.z - 7 }); e.act('進める'); e.use(e.p(55).commit, '決める');
  e.wait(0.6); assert.deepEqual(f.p(55).bad, ['まん中']); assert(f.log.includes('bad')); f.wait(2.6); assert.deepEqual(f.p(55).bad, []);
  // 2 人で別の点を同時につける（max）：どちらの分も残る
  const t = room({ seed: 8 }), x = t.join(spot(D, 0)), y = t.join(spot(D, 2)); y.q.aim(y.me).run(); x.act('つける'); x.wait(1.5);
  assert.deepEqual(x.p(0).v, [0, 0, 1, 0, 1, 0]); assert.deepEqual(y.p(0).v, x.p(0).v); assert.equal(x.p(0).v[1], 0);
  y.send([{ to: spot(D, 1), stop: 1, label: 'つける' }, { to: spot(D, 0), stop: 1 }]); x.go(spot(D, 3), 1); x.act('つける'); while (!y.idle) x.tick();
  x.wait(1); assert.equal(x.p(0).v[0], 1); assert.equal(y.p(0).v[0], 1);
  // 同じ道具は 1 人しか持てない。休むと、全員の夜になる
  const l = x.q.items[0]; x.me.warp(l.x + 1, l.z); y.me.warp(l.x - 1, l.z); y.q.free(); x.tick(); x.act('ランタンを持つ'); x.tick();
  assert(!y.q.lies(y.q.items[0])); x.me.warp(l.x + 9, l.z); x.tick(); assert(y.q.lit(l.x + 9, l.z)); x.back('おく'); x.wait(0.6);
  assert(y.q.lies(y.q.items[0]) && near(y.q.items[0], x.q.items[0]) < 0.1);
  const k = x.q.clock; x.q.rest(1); x.wait(0.5); assert(y.q.night > 0.98 && x.q.night > 0.98 && x.q.clock - k < 10); ok('2 人の体・あとから入る・決め石・点をつける・道具・休む');
}
Object.assign(KIND, real); console.log('共通の規則：全部 ok');
