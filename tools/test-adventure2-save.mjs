// もふもふ冒険 2 のセーブ（adventure2-save.js）の検査：古い形・こわれた形・入りきらない時・2 つの画面で同時に書いた時・引き継ぎコード。
// ヒントの時計・◎★ の数え・手帳の絵の作り直し（adventure2-notes.js の画面を使わない所）も、試しの種類で見る。
// 使い方：node tools/test-adventure2-save.mjs
import assert from 'node:assert/strict';
import { SLOTS, KEY, OLD, load, write, keep, fresh, toCode, fromCode } from '../apps/gallery/adventure2-save.js';
import { makeTrack, recall, WAIT } from '../apps/gallery/adventure2-notes.js';
import { bot, KIND, BOARD, PUZZLES } from './adv2/walk.mjs';

const ok = t => console.log('ok ' + t), same = assert.deepEqual;
// にせの localStorage。room：入る文字の数
const box = (room = Infinity) => {
  const m = new Map(); return { m, room, getItem: k => m.get(k) ?? null, setItem(k, v) {
    let n = String(v).length; for (const [a, b] of m) if (a !== k) n += b.length; if (n > this.room) throw new Error('QuotaExceededError'); m.set(k, String(v));
  } };
};
const FULL = {
  id: 'x1', name: 'ためし', ed: 5, solved: [0, 3, 30], fires: [0, 2], last: 2, placed: [27, 31], items: { 0: [10.5, -560], 18: [1, 2] }, words: [0, 3],
    tuned: [6, 14],
  mid: { 7: [1, 4, 12, 9, 0, 0], 33: [2, 0, 16777215], 65: [0, 3, 1, 2, 3, 4, 5] }, day: 612345, self: [0, 3], best: [30], run: { 7: [250, 1, 1, 2] },
  near: [0, 7, 63, 104], seen: ['33.1.a+:5,0,3', '11.0.2'], signs: ['波.20!', '木.23'], at: 1700000000000
};
// ── 書いて、読む ──
{
  const s = box(); same(load(s), new Array(SLOTS).fill(null)); assert(write(4, FULL, s)); same(load(s)[4], FULL);
  assert.equal(load(s).filter(Boolean).length, 1);
  assert(write(4, null, s)); assert.equal(load(s)[4], null); const f = fresh('<b>とても長い名前のセーブです'); assert.equal(f.name, 'bとても長い名前のセーブ');
  assert.equal(f.ed, 5); same(f.fires, [0]);
  for (let i = 0; i < SLOTS; i++) assert(write(i, fresh('島' + i), s));
  same(load(s).map(v => v.name), Array.from({ length: SLOTS }, (_, i) => '島' + i)); assert.equal(new Set(load(s).map(v => v.id)).size, SLOTS);
  ok('書いて、読む（10 個）');
}
// ── 古いセーブ（v4.33 が書いた物そのまま）：進みは全部残る。ed が 0 なので、知らせを 1 度だけ出せる ──
{
  const old = '[null,null,{"id":"old1","name":"ふるい島","solved":[0,3,30],"fires":[0,2],"last":2,"placed":[27],"items":{"0":[10.5,-560],"9":[-47.2,-610.5]},"at":1700000000000},null,null,null,null,null,null,null]';
  const s = box(); s.setItem(OLD, old); const v = load(s)[2]; assert.equal(v.ed, 0);
  same(
    [v.id, v.name, v.solved, v.fires, v.last, v.placed, v.items, v.at],
    ['old1', 'ふるい島', [0, 3, 30], [0, 2], 2, [27], { 0: [10.5, -560], 9: [-47.2, -610.5] }, 1700000000000]
  );
  same([v.words, v.tuned, v.mid, v.day, v.self, v.best, v.run, v.near, v.seen, v.signs], [[], [], {}, 0, [], [], {}, [], [], []]);
  assert.equal(keep(2, { ...v, ed: 5 }, s), true); assert.equal(load(s)[2].ed, 5); assert.equal(keep(2, v, s), true);
  assert.equal(load(s)[2].ed, 5, '知らせが、もう一度出てしまう'); same(load(s)[2].solved, [0, 3, 30]);
  assert.equal(s.getItem(OLD), old, 'v4 の入れ物を書きかえた'); s.setItem(OLD, '[]'); assert.equal(load(s)[2].ed, 5, 'v4 の画面が書くと、消える'); ok('古いセーブ');
}
// ── こわれた形 ──
{
  for (const raw of ['{', '', 'null', '5', '"x"', '{"0":{"id":"a"}}', '[1,"x",[],true]', '[{"solved":"x","mid":[1],"items":[],"run":7,"seen":{},"near":null,"name":{}}]']) {
    const s = box(); s.setItem(KEY, raw); const l = load(s); assert.equal(l.length, SLOTS);
    for (const v of l) if (v) { same([v.solved, v.fires, v.last, v.mid, v.items, v.run, v.seen, v.near], [[], [0], 0, {}, {}, {}, [], []]); }
    if (raw && !raw.startsWith('[')) assert.equal(s.getItem(KEY + ':broken'), raw, '読めない中身を残していない：' + raw); assert(write(0, FULL, s)); same(load(s)[0], FULL);
  }
  const bad = {
    ...FULL, solved: [0, 3, 30, 3, 64, -1, 1.5, '7', null], fires: [2, 9], last: 5, words: [0, 3, 7], tuned: [6, 14, 1e9], day: -5, self: [0, 3, 9],
      best: [30, 31],
    mid: {
      7: [1, 4, 12, 9, 0, 0], 33: [2, 0, 16777215], 65: [0, 3, 1, 2, 3, 4, 5], 30: [0, 1, 2], 64: [0, 1, 2], 8: [1, 2], 9: [0, 1, -1],
      10: [0, 1, 2 ** 24], 12: [0, 1, 1.5], 13: new Array(11).fill(0), 71: [0, 1, 2], x: [0, 1, 2], 14: 'x'
    },
    run: { 7: [250, 1, 1, 2], 0: [1, 1, 1, 1], 8: [1, 2, 3], 9: [1, 16, 0, 0], 65: [1, 1, 1, 1] }, near: [0, 7, 63, 104, 200],
      items: { 0: [10.5, -560], 18: [1, 2], 1: ['a', 2], 2: [1], 3: [NaN, 1] },
    seen: ['33.1.a', '33.1.a+:5,0,3', '11.0.2', '99.0.a', '1.4.a', '1.0.<b>', 7, null, '1.0.a:1,2,3,4,5,6,7,8,9'],
      signs: ['波.20!', '木.23', '木.23', '星.1', '波.<b>', 3], extra: 1
  };
  const s = box(); write(1, bad, s); same(load(s)[1], { ...FULL, last: 0, day: 0 });
  const many = Array.from({ length: 300 }, (_, i) => `${i % 71}.${Math.floor(i / 71) % 4}.${i > 283 ? 'b' : 'a'}`);
  write(1, { ...FULL, seen: many }, s); const l = load(s)[1].seen; assert.equal(l.length, 160); assert.equal(l.at(-1), many.at(-1)); ok('こわれた形');
}
// ── でたらめな物を入れても、止まらない・形がくずれない ──
{
  let a = 7;
  const rnd = () => (a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (a >>> 0) / 2 ** 32),
    JUNK = [
      null, undefined, NaN, -1, 1e99, 'x', '', [], {}, [[]], [null], { 1: 2 }, true, [1, 2, 3], { 3: [1, 2, 3] }, '33.1.a', ['33.1.a'], () => 1
    ];
  for (let n = 0; n < 4000; n++) {
    const s = box(), v = { ...FULL }; for (const k in v) if (rnd() < 0.4) v[k] = JUNK[Math.floor(rnd() * JUNK.length)]; write(3, v, s);
    const one = load(s)[3]; write(3, one, s); same(load(s)[3], one, '読み書きで変わる');
    for (const k of ['solved', 'fires', 'placed', 'words', 'tuned', 'self', 'best', 'near', 'seen', 'signs']) assert(Array.isArray(one[k]));
    assert(one.fires.includes(one.last) && Number.isFinite(one.day) && Number.isFinite(one.at)); assert.notEqual(fromCode(toCode(one)), null);
  } ok('でたらめな中身 4000 回');
}
// ── 入りきらない時：前の中身は残る。空けば、また書ける。消されたのとは区別する ──
{
  const s = box(3000); assert(write(0, FULL, s));
  const was = s.getItem(KEY),
    big = { ...FULL, solved: [0, 3, 30, 40], seen: Array.from({ length: 160 }, (_, i) => `${i % 71}.${Math.floor(i / 71)}.a:16777215,16777215`) };
  assert.equal(write(0, big, s), false); assert.equal(keep(0, big, s), null); assert.equal(s.getItem(KEY), was); s.room = 1e6;
  assert.equal(keep(0, big, s), true); same(load(s)[0].solved, [0, 3, 30, 40]);
  s.room = 0; assert.equal(keep(0, { ...big, id: 'y' }, s), false); assert.equal(keep(5, big, s), false);
  const none = { getItem() { throw new Error('使えない'); }, setItem() { throw new Error('使えない'); } }; same(load(none), new Array(SLOTS).fill(null));
  assert.equal(write(0, FULL, none), false); assert.equal(keep(0, FULL, none), false);
  // 10 個とも、いっぱいまで遊んでも、入れ物（ふつう 500 万字）に、じゅうぶん入る
  const all = box(),
    top = {
      ...big, mid: Object.fromEntries(Array.from({ length: 71 }, (_, i) => [i, new Array(10).fill(16777215)])), solved: [], words: [],
      near: Array.from({ length: 200 }, (_, i) => i), signs: [...'月魚山波渦木'].flatMap(c => Array.from({ length: 71 }, (_, i) => `${c}.${i}!`))
    };
  for (let i = 0; i < SLOTS; i++) write(i, { ...top, id: 'i' + i }, all); const n = all.getItem(KEY).length;
  assert.equal(Object.keys(load(all)[9].mid).length, 71); assert(n < 400000, `大きすぎる ${n}`); ok(`入りきらない時（いっぱいの 10 個で ${Math.round(n / 1000)} 千字）`);
}
// ── 2 つの画面で同時に書く：どちらの進みも残る。盤は、先に進んだほう ──
{
  const s = box(), base = { ...fresh('島'), mid: { 7: [0, 3, 1], 8: [1, 9, 1] } }; write(5, base, s); const a = load(s)[5], b = load(s)[5];
  Object.assign(
    a,
    {
      solved: [1], fires: [0, 2], last: 2, mid: { 7: [1, 0, 5], 8: [1, 9, 1], 20: [0, 1, 1] }, run: { 7: [100, 1, 0, 0] }, seen: ['33.0.a', '34.0.a'],
      words: [1], near: [1], day: 5
    }
  );
  Object.assign(
    b,
    {
      solved: [2, 20], last: 0, mid: { 7: [0, 8, 2], 8: [1, 10, 4], 9: [0, 2, 2] }, run: { 7: [40, 0, 1, 2] }, seen: ['33.0.a:4'], tuned: [6],
      near: [2], day: 9
    }
  );
  assert.equal(keep(5, a, s), true); assert.equal(keep(5, b, s), true); assert.equal(keep(5, a, s), true); assert.equal(keep(5, b, s), true);
  const v = load(s)[5];
  same([v.solved, v.fires, v.words, v.tuned, v.near], [[1, 2, 20], [0, 2], [1], [6], [1, 2]]);
  same(v.mid, { 7: [1, 0, 5], 8: [1, 10, 4], 9: [0, 2, 2] }, '盤'); same(v.run, { 7: [100, 1, 1, 2] });
  same([...v.seen].sort(), ['33.0.a:4', '34.0.a']); assert.equal(v.day, 9);
  write(5, { ...v, name: '新しい名前' }, s); keep(5, a, s); assert.equal(load(s)[5].name, '新しい名前', '名前がもどる');
  write(5, fresh('別の島'), s); assert.equal(keep(5, a, s), false); assert.equal(load(s)[5].name, '別の島'); write(5, null, s);
  assert.equal(keep(5, a, s), false); assert.equal(load(s)[5], null, '消したセーブが、生きかえった');
  // でたらめな順で 2 つの画面が書いても、解いた謎と段は、へらない
  let r = 3; const rnd = n => (r = Math.imul(r, 48271) % 2147483647, Math.abs(r) % n); write(6, fresh('競'), s);
  const tabs = [load(s)[6], load(s)[6]], did = new Set(), top = {};
  for (let n = 0; n < 600; n++) {
    const t = tabs[rnd(2)], id = rnd(64), o = t.mid[id] || [0, 0, 0];
    if (rnd(5)) {
      t.mid[id] = [o[0], o[1] + 1, rnd(99)]; if (!rnd(6) && o[0] < 3) t.mid[id] = [o[0] + 1, 0, 0];
      if (!top[id] || t.mid[id][0] > top[id]) top[id] = t.mid[id][0];
    } else { t.solved.push(id); did.add(id); }
    assert.equal(keep(6, t, s), true); const now = load(s)[6]; for (const d of did) assert(now.solved.includes(d));
    for (const k in top) if (!did.has(+k)) assert(now.mid[k][0] >= top[k]);
  }
  ok('2 つの画面で同時に書く');
}
// ── 引き継ぎコード：版 2 は 20 文字。版 1（v4.33 が出した物そのまま）も読める ──
{
  same(fromCode('CSKSLA-ACAAAA-AAAJC6'), { ed: 0, solved: [0, 2, 17, 59], fires: [0, 1, 4], last: 4, words: [] });
  same(fromCode('CAASAA-AAAAAA-AAAAW2').solved, []);
  same(fromCode('c39999 999999 992r9s'), { ed: 0, solved: Array.from({ length: 60 }, (_, i) => i), fires: [0, 1, 2, 3, 4, 5, 6], last: 6, words: [] });
  for (let n = 0; n < 1000; n++) {
    const some = (k, p) => Array.from({ length: k }, (_, i) => i).filter(() => Math.random() < p),
      v = { ed: 5, solved: some(64, n / 1000), fires: [0, ...some(7, 0.5).filter(Boolean)], words: some(7, 0.5) };
    v.last = v.fires.at(-1); const c = toCode(v);
    assert.match(c, /^([A-HJ-NP-Z2-9]{5}-){3}[A-HJ-NP-Z2-9]{5}$/); same(fromCode(c), { ...v, words: v.words });
    same(fromCode('　' + c.toLowerCase().replaceAll('-', ' ')), v);
    same(fromCode(c.replace(/[A-Z2-9]/g, t => String.fromCharCode(t.charCodeAt(0) + 0xfee0))), v);
  }
  let miss = 0, all = 0;
  for (const c of [toCode(FULL).replaceAll('-', ''), 'CSKSLAACAAAAAAAJC6']) for (let i = 0; i < c.length; i++) for (const ch of 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') if (ch !== c[i]) { all++; miss += fromCode(c.slice(0, i) + ch + c.slice(i + 1)) !== null; }
  assert(miss / all < 0.02, `1 文字まちがえたコードが通りすぎる ${miss}/${all}`);
  for (const t of ['ABC', '', null, 'A'.repeat(18), 'A'.repeat(20), '0'.repeat(20), 'A'.repeat(19)]) assert.equal(fromCode(t), null);
  const s = box(); write(0, { ...fresh('引き継ぎ'), ...fromCode(toCode(FULL)) }, s); const v = load(s)[0];
  same([v.name, v.ed, v.solved, v.fires, v.last, v.words, v.placed, v.self], ['引き継ぎ', 5, FULL.solved, FULL.fires, 2, FULL.words, [], []]);
  ok(`引き継ぎコード（1 文字まちがいが通るのは ${miss}/${all}）`);
}
// ── ヒントの時計と ◎★。試しの種類：0 から始めて、1 か 2 ずつ足して（引いて）、決まった数にする。見る石 a からだけ、目あてが見える ──
{
  const line = {
    kind: 'tiles', undo: true, size: 1, max: () => 99, begin: () => [10], judge: (p, s, [n]) => ({ ok: n === p.st[s].to }),
    par: (p, s) => p.st[s].par, view: (p, s, [n], see) => ({ n, to: see('a') ? p.st[s].to : null, dark: !see('lit') }), hints: {}
  };
  const real = { ...KIND }, boards = { ...BOARD }; KIND.tiles = line; for (const k in BOARD) BOARD[k] = {};
  BOARD.tiles = { 30: [{ to: 12, par: 1 }, { to: 14, par: 2 }], 33: [{ to: 12, par: 1 }], 31: [{ to: 12, par: 1 }, { to: 14, par: 2 }] };
  const at = i => ({ x: PUZZLES[i].x, z: PUZZLES[i].z - 4 }), begin = (i, base = {}, run = {}) => {
    const a = bot(at(i), { base }), track = makeTrack(a.q, run), done = [], tick = (n = 1) => {
      while (n--) { a.tick(); done.push(...track.step(a.dt, a.me).map(d => [d.p.id, d.self, d.best])); }
    };
    return { a, q: a.q, p: a.p(i), run, track, done, tick, go(...l) {
      for (const d of l) { a.q.write(a.p(i), [a.p(i).v[2] + d]); tick(); }
    }, turn() { while (!a.q.ready(a.p(i))) tick(); } };
  };
  // いちばん少ない手で解く → ◎ と ★
  { const e = begin(30); e.tick(); e.go(2); e.turn(); e.go(2, 2); same(e.done, [[30, true, true]]); assert.equal(e.run[30], undefined); }
  // もどした分・まわって戻った分は、数えない。遠回りしたら ★ なし
  { const e = begin(30); e.tick(); e.go(1); e.q.undo(e.p); e.tick(); e.go(-1, 1, 2); e.turn(); e.go(1); e.q.restart(e.p); e.tick(); e.go(2, 2); same(e.done, [[30, true, true]]); }
  { const e = begin(30); e.tick(); e.go(1, 1); e.turn(); e.go(2, 2); same(e.done, [[30, true, false]]); }
  // ヒント 3：◎ も ★ もなし。おさらいで取れる
  {
    const e = begin(30); e.tick(); e.track.used(e.p); e.go(2); e.turn(); e.go(2, 2); same(e.done, [[30, false, false]]); e.q.again(e.p); e.tick();
    same(e.run[30].slice(1), [0, 0, 0]); e.turn(); e.go(2); e.turn(); e.go(2, 2); same(e.done[1], [30, true, true]);
    e.q.again(e.p); e.tick(); e.turn(); e.go(2); e.q.quit(e.p); e.tick(); assert.equal(e.run[30], undefined); same(e.done.length, 2);
  }
  // とちゅうで閉じて、続きから：前の段の ◎ は残る。使ったヒントも忘れない。続きの段の手は、多めに数える（まちがって ★ を付けない）
  {
    const e = begin(30); e.tick(); e.go(2); e.turn(); e.go(1); const s = box(); write(0, { ...fresh('続き'), mid: e.q.mid(), run: e.run }, s);
    const v = load(s)[0]; same(v.run[30].slice(1), [1, 1, 0]);
    const f = begin(30, v, v.run); f.tick(); f.go(1, 2); same(f.done, [[30, true, false]]); const g = begin(30, v, load(s)[0].run); g.tick();
    g.track.used(g.p); write(0, { ...v, run: g.run }, s); const h = begin(30, v, load(s)[0].run); h.tick(); h.go(1, 2);
    same(h.done, [[30, false, false]], '読み直すと、使ったヒントを忘れる');
  }
  // 仲間が解いた：そばにいれば自分も。遠くにいた段は、数えない。段をいくつもとばして届いた時も
  { const e = begin(30); e.tick(); e.q.setState(30, [1, 0, 10]); e.tick(); same(e.run[30].slice(1, 2), [1]); e.a.me.warp(0, -590); e.tick(); e.q.raise('s30', false); e.tick(); same(e.done, [[30, false, false]]); }
  // 時計：いちばん近い、解いていない謎だけ。25 m より遠ければ進まない
  {
    const e = begin(30); e.tick(600); assert(Math.abs(e.run[30][0] - 10) < 0.1 && Object.keys(e.run).length === 1); e.a.me.warp(0, -590); e.tick(120);
    assert(e.run[30][0] < 10.1);
    const left = () => e.track.left(e.p); assert(left().two > 220 && left().three > 460); e.run[30][0] = WAIT.two; assert.equal(left().two, 0);
    e.run[30][0] = WAIT.three + 5; assert.equal(left().three, 0); e.track.used(e.p); assert.equal(left().three, WAIT.again);
    e.run[30][0] += WAIT.again; assert.equal(left().three, 0); assert(left().skip > 600); e.run[30][0] = WAIT.skip; assert.equal(left().skip, 0);
  }
  // 手帳の絵：名前から、写した時の形にもどる。見えない物は、出ない。おかしい名前は使わない
  {
    const { q } = begin(33); same(recall(q, '33.0.a').view, { n: 10, to: 12, dark: true });
    same(recall(q, '33.0.b+:11').view, { n: 11, to: null, dark: false }); same(recall(q, '33.0.a:500').view.n, 10);
    same(recall(q, '33.0.a:1,2').view.n, 10); for (const t of ['33.3.a', '45.0.a', '99.0.a', 'x', '']) assert.equal(recall(q, t), null);
  }
  Object.assign(KIND, real); Object.assign(BOARD, boards); ok('ヒントの時計・◎★・手帳の絵');
}
console.log('セーブ：全部 ok');
