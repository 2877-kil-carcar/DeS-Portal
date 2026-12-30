/* もふもふ冒険 2：歌をかえる石（echo）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
   段ごとの条件：board(l) ばらばらの高さの列から盤を作る（n 列の長さ・top いちばん高い段）／par 最少の手／ways 息のなかで解ける、手の列の数の上限
     old 前の段までの考えだけの解き方か（手の名前の列, 盤 → true・false）。息のなかで、これに合う解き方が 1 つもない事を、全部の手の列で確かめる */
import { unpackList, trace, again, solve, solved, codes, pillarAt, stonesOf, NAME, ROW } from '../../apps/gallery/adventure2-k-echo.js';
import { mulberry, assert, room, BOARD, SITES } from './walk.mjs';

const up = (h, k) => (h - 1 + k) % 5 + 1, raise = (l, by) => l.map((h, i) => up(h, by[i] || 0));
const count = (l, w) => l.filter(e => e === w).length;
const PIN = ['柱1', '柱2', '柱3', '柱4', '柱5'], sleepers = l => new Set(l.filter(e => e[0] === '柱')).size;

const spec = {
  20: [
    // 柱の列を、氷と同じ形にすれば、玉も同じ歌を歌う（わざと、そう思いこめる盤）
    { par: 4, ways: 1, old: () => false, board: () => song([5, 3, 2, 4], [5, 3, 2, 1], ['山', '波']) },
    // 柱が 1 本あまる。前の考え：列の頭を、氷と同じ形にする
    { par: 5, ways: 1, old: (l, st) => String(ride(l, st).at(-1).row.slice(0, 3)) === String(st.to[0]), board: () => song([4, 5, 5, 1], [4, 2, 1], ['山', '波', '渦']) },
    // はじめから同じ形なのに、玉は下にしか転がらない。前の考え：玉ののっていない柱だけを変える
    { par: 5, ways: 1, old: (l, st) => !ride(l, st).some(e => e.lift), board: () => song([1, 2, 3], [1, 2, 3], ['山', '波', '渦']) },
    // 柱は 2 本、歌は 7 つ（メリーさんのひつじ）。前の考え：柱 1 本に、音は 1 つ
    { par: 11, ways: 1, old: (l, st) => { const { who } = ride(l, st).at(-1); return new Set(who).size === who.length; },
      board: () => song([3, 2], [3, 2, 1, 2, 3, 3, 3], ['山', '波']) },
  ],
  21: [
    { n: 4, top: 4, par: 4, ways: 2, old: l => !l.includes('続く'), board: l => ({ from: [l], to: [raise(l, [1, 1, 1, 1])], stones: ['山', '渦', '続く'], breath: 4 }) },
    // 前の考え：組を作って、あとは、こだまだけ
    { n: 4, par: 4, ways: 2, old: l => l.at(-1) === '続く' || !l.includes('続く'), board: l => ({ from: [l], to: [raise(l, [2, 0, 0, 1])], stones: ['山', '魚',
      '続く'], breath: 4 }),
        fit: ({ from: [[a, , , d]] }) => a < 4 && d < 5 },
    // 前の考え：こだまは 1 回だけか、続けてさわる
    { n: 4, par: 5, ways: 2, old: l => !/続く.*[山渦].*続く/.test(l.join('')), board: l => ({ from: [l], to: [raise(l, [2, 1, 2, 1])], stones: ['山', '渦', '続く'],
      breath: 5 }),
        fit: st => Math.max(st.from[0][0], st.from[0][2]) < 4 && Math.max(...st.from[0]) < 5 },
    // 5 本。前の考え：回すだけの半分を 2 度（5 本は、2 度で 1 周できない）
    { n: 5, par: 5, ways: 1, old: l => !l.includes('波'), board: l => ({ from: [l], to: [raise(l, [1, 1, 0, 0, 1])], stones: ['山', '渦', '波', '続く'], breath: 5 }),
        fit: ({ from: [[a, b, , , e]] }) => a < 5 && b < 5 && e < 5 },
  ],
  22: [
    { n: 4, par: 4, ways: 8, old: l => !sleepers(l), board: ([a, b, c, d]) => ({ from: [[a, b, c, d]], to: [[b, a, c, d]], stones: ['渦'], part: true, breath: 4 }) },
    { n: 4, par: 4, ways: 2, old: l => sleepers(l) < 2, board: l => ({ from: [l], to: [[...l].reverse()], stones: ['渦'], part: true, breath: 4 }) },
    // 前の考え：上げるのは、起きている 1 本めだけ
    { n: 5, par: 6, ways: 2, old: l => { let on = ''; return l.every(w => { if (w[0] === '柱') on = on === w ? '' : w; return w !== '山' || on !== '柱1'; }); },
        board: l => ({ from: [l], to: [raise(l, [0, 0, 1])], stones: ['波', '山'], part: true, breath: 6 }), fit: st => st.from[0][2] < 5 },
    // 前の考え：眠らせて運び、眠らせてとばす（こだまなし）。1 手たりない
    { n: 5, par: 5, ways: 1, old: l => !l.includes('続く'), board: l => ({ from: [l], to: [raise(l, [0, 1, 0, 1])], stones: ['波', '山', '続く'], part: true, breath: 5 }),
        fit: st => st.from[0][1] < 5 && st.from[0][3] < 5 },
  ],
  23: [
    { n: 5, par: 4, ways: 5, old: l => !l.includes('A続く'), board: l => ({ from: [raise(l, [0, 0, 1]), l], stones: ['続く', '渦', '山'], stand: [0, 1, 1],
      own: true, breath: 4 }),
        fit: st => st.from[1][2] < 5 },
    { n: 5, par: 7, ways: 1, old: l => count(l, 'A続く') < 2, board: l => ({ ...apart(l), stones: ['続く', '渦', '山'], stand: [0, 1, 1], own: true,
      breath: 7 }), fit: calm },
    // ②と同じ 2 つの歌。息は 2 つ少なく、b にも、こだまがある
    { n: 5, par: 5, ways: 1, old: l => !l.includes('B続く'), board: () => ({ from: BOARD.echo[23][1].from, stones: ['続く', '渦', '山', '続く'], stand: [0, 1, 1, 1],
        own: true, breath: 5 }) },
    { n: 5, par: 5, ways: 1, old: l => !l.includes('A木'), board: ([a, b, c, d, e]) => ({ from: [[e, d, up(c, 1), b, a], [a, b, c, d, e]],
        stones: ['木', '続く', '渦', '山'], stand: [0, 0, 1, 1],
        own: true, breath: 5 }), fit: st => st.from[1][2] < 5 },
  ],
  24: [
    // 前の考え：どちらかの歌の番が来たら、すぐ上げる
    { n: 5, par: 6, ways: 1, old: l => l.indexOf('山') < 4, board: l => sung({ from: [[2, 4, 1], l.slice(0, 4)], stones: ['渦', '山', '魚', '波'],
        stand: [0, 1, 1, 1], breath: 6 }, '渦渦渦渦山渦'),
        fit: ({ from: [, b] }) => b[3] === b[0] + 1 },
    { n: 5, par: 4, ways: 1, old: l => !(l.includes('波') && l.includes('魚')),
        board: l => sung({ from: [[2, 5, 3], l.slice(0, 4)], stones: ['波', '魚', '渦'], stand: [0, 0, 1], cross: true, breath: 4 }, '波渦魚渦') },
    // ここから、2 つの石がいっしょに鳴る。2 人の歌も、持っている石も、同じ。前の考え：どの石も、2 人に同じに効く（同じ石を、2 人でさわる）
    { par: 4, ways: 1, old: l => l.every((w, i) => i % 2 || w.slice(1) === l[i + 1].slice(1)), board: () => ({ from: [[2, 4, 1, 3], [2, 4, 1, 3]], to: [[4,
      4, 1, 3], [2, 4, 1, 5]],
        stones: ['山', '波', '山', '波'], stand: [0, 0, 1, 1], duet: true, cross: true, breath: 4 }) },
    // 持っている石がちがうので、前の考え（役を入れかえて帰る）はできない。同じ組で行って、同じ組で帰る
    { n: 5, par: 8, ways: 1, old: l => l.slice(0, 2).join() !== l.slice(6).join(), board: l => ({ from: [l, l], to: [raise(l, [1, 1]), raise(l, [0, 0, 0, 1, 1])],
        stones: ['渦', '魚', '山', '波'], stand: [0, 0, 1, 1], duet: true, cross: true, breath: 8 }), fit: ({ from: [[a, b, , d, e]] }) => Math.max(a, b, d, e) < 5 },
  ],
};
function song(from, to, stones) { return { from: [from], to: [to], ball: true, stones }; }
function apart([a, b, c, d, e]) { const l = [a, b, c, d, e, 1]; return { from: [raise(l, [0, 1, 0, 1]), l] }; }       // 2 本めと 4 本めだけ、a が 1 つ高い
function calm({ from: [, b] }) { return b[1] < 5 && b[3] < 5 && b[0] !== 1 && b[4] !== 1; }
function sung(st, path) { return { ...st, to: st.from.map(l => [...path].reduce((s, w) => SAY[w](s), l)) }; }   // 手の列をかけた形を、目あてにする

// ── 別に書いた解き手：高さだけの列で、息のなかの全部の手をためす ──
const SAY = {
  波: l => l.map((_, i) => l[l.length - 1 - i]), 山: l => l.map((h, i) => i ? h : h === 5 ? 1 : h + 1), 渦: l => l.map((_, i) => l[(i + 1) % l.length]),
  魚: l => l.map((h, i) => i === 0 ? l[l.length - 1] : i === l.length - 1 ? l[0] : h),
    木: l => l.map((_, i) => { const odd = Math.ceil(l.length / 2); return l[i < odd ? i * 2 : (i - odd) * 2 + 1]; }),
};
// 雪玉：柱 { h 高さ, id もとの番 } の列の、b 番め（-1 は西の台）から、東へ。乗り移った柱が鳴る。手ごとに { row 高さの列, sung 鳴った音, who 鳴った柱, lift 玉ののった柱を上げたか }
const RIDE = { 山: b => b, 波: (b, n) => n - 1 - b, 渦: (b, n) => (b + n - 1) % n };
const MOVE = { 山: ([a, ...r]) => [{ ...a, h: SAY.山([a.h])[0] }, ...r], 波: SAY.波, 渦: SAY.渦 };
const rolled = ({ l, b, sung, who }, lift) => { let i = b; while (l[i + 1] && l[i + 1].h <= (l[i]?.h ?? 5)) i++; const on = l.slice(b + 1, i + 1);
  return { l, b: i, row: l.map(e => e.h), sung: [...sung, ...on.map(e => e.h)], who: [...who, ...on.map(e => e.id)], lift }; };
const board = l => rolled({ l: l.map((h, id) => ({ h, id })), b: -1, sung: [], who: [] }, false);
const press = (e, w) => rolled({ ...e, l: MOVE[w](e.l), b: RIDE[w](e.b, e.l.length) }, w === '山' && e.b === 0);
const ride = (list, st) => { let e = board(st.from[0]); return list.map(w => (e = press(e, w))); };
function every(st, depth, each, step = () => {}) {
  if (st.ball) {                                                                      // ちがう音が鳴ったら、その先は見ない
    const to = String(st.to[0]); (function go(e, path) {
      for (const w of st.stones) { const next = press(e, w), list = [...path, w], now = String(next.sung); if (now === to) each(list); else if (to.startsWith(now) && list.length < depth) go(next, list); }
    })(board(st.from[0]), []); return;
  }
  const goal = next => st.to ? String(next) === String(st.to) : String(next[0]) === String(next[1]);
  if (st.duet) {                                                                      // 2 つずつ。自分の石のことばが先
    const [A, B] = [0, 1].map(k => st.stones.filter((_, i) => st.stand[i] === k));
    (function go([a, b], path) {
      for (const x of A) for (const y of B) {
        const next = [SAY[y](SAY[x](a)), SAY[x](SAY[y](b))], list = [...path, 'A' + x, 'B' + y]; step(next); if (goal(next)) each(list);
          else if (list.length < depth) go(next, list);
      }
    })(st.from, []); return;
  }
  const names = [...st.stones.map((w, i) => st.own ? 'AB'[st.stand[i]] + w : w),
      ...(st.part ? PIN.slice(0, st.from[0].length) : [])];
  const go = (songs, sleep, said, path) => {
    for (const w of names) {
      let next = songs, on = sleep, words = said;
      if (w[0] === '柱') { const i = PIN.indexOf(w); on = sleep.has(i) ? new Set() : new Set([i]); }
      else {
        const side = 'AB'.indexOf(w[0]), word = side < 0 ? w : w.slice(1), list = word === '続く' ? said : [word];
          words = [...said, ...list];
        next = songs.map((l, k) => side >= 0 && side !== k ? l : list.reduce((s, v) => { const free = s.flatMap((_, i) => sleep.has(i) ? [] : [i]),
            out = SAY[v](free.map(i => s[i])), r = [...s]; free.forEach((i, j) => { r[i] = out[j]; });
              return r; }, l));
      }
      const list = [...path, w]; step(next); if (goal(next)) each(list);
      else if (list.length < depth) go(next, on, words, list);
    }
  };
  go(st.from, new Set(), [], []);
}
function look(id, s, st) {
  const c = spec[id][s], sols = []; let old = 0; every(st, st.breath, l => { sols.push(l); if (c.old(l, st)) old++; });
    const par = Math.min(99, ...sols.map(l => l.length));
  return { ok: par === c.par && par === st.par && old === 0 && sols.length <= c.ways, values: { 最少: par, 息: st.breath, 解き方: sols.length, 前の考えの解: old }, sols };
}

// ── 見えた物から盤を組み立てて、解く ──
function rebuild(views) {
  const v = views[0], duo = v.songs.length > 1, seen = v.songs.map((_, k) => views.find(e => e.songs[k].now).songs[k]),
    cross = v.duet || (v.ball == null && seen.some((e, k) => e.goal && e.goal.length !== v.songs[k].n)), goals = v.songs.map((_, k) => seen[cross ? 1 - k : k].goal);
  const st = { from: seen.map(e => e.past.at(-1)?.now || e.now), stones: v.stones.map(e => e.w.replace('丸', '')), breath: v.breath, own: v.lit != null,
    duet: v.duet, ball: v.ball != null };
  if (goals[0]) st.to = goals; if (duo) st.stand = v.stones.map(e => e.stand); if (v.shard) st.part = true;
  return { st, list: v.touched.map(w => w.c) };
}
const plan = views => {
  const { st, list } = rebuild(views), path = solve(st, trace(st, list).at(-1), st.breath - list.length);
    if (!st.duet || !path || list.length % 2) return { st, path };
  return { st, path: path.map((_, i) => path[i - i % 2 + (i % 2 + (i >> 1)) % 2]) };   // 1 人の時に歩く数がへるように、1 組ごとに、先にさわる側をかえる
};
// さわりに行く所。見る石のまわりの石は、見る石からはなれずに、手をのばす
const reach = (p, e) => { const eye = p.co && p.eyes.find(o => o.key === e.key);
  return eye ? { x: eye.x + (e.x - eye.x) * 0.42, z: eye.z + (e.z - eye.z) * 0.42 } : e; };
// 柱は、すぐ南から（となりの柱に、手がとどかないように）
const spot = (p, st, c) => c > 8 ? { at: pillarAt(p, st.from[0].length, c - 9, ROW.now - 0.95), stop: 0.3 } : { at: reach(p, stonesOf(p, st).find(e => e.c === c)),
    stop: p.co ? 0.3 : 0.6 };
const both = (a, p) => p.co ? [a.eye(p, 'a'), a.eye(p, 'b')] : [a.q.view(p)];

export default {
  spec,
  make: (rnd, c, p, s) => {
    const l = [1, 2, 3, 4, 5].slice(0, c.top || 5); for (let i = l.length - 1; i; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    const st = { breath: c.par, ...c.board(l.slice(0, c.n)), par: c.par }; return (!c.fit || c.fit(st)) && look(p.id, s, st).ok ? st : null;
  },
  check: (id, s, st) => { const { ok, values } = look(id, s, st), both = id === 23 && s === 0 ? together(23, 0, [1,
    2]) : id === 24 && s === 2 ? together(24, 2, [1, 4]) : true;
      return { ok: ok && both, values: both ? values : { ...values, 同時: '手が消えた' } }; },
  solve: (a, p) => {
    const { st, path } = plan(both(a, p)); assert(path, '見えた物からは、解けない');
    for (const c of path) { const { at, stop } = spot(p, st, c); a.go(at, stop); a.act(); }
  },
  // 2 人で：a は見る石 a、b は見る石 b に立って、自分の石をさわる
  duo: (a, b, p) => {
    const wait = () => { while (!b.idle) a.tick(); }, [ea, eb] = p.eyes; b.send([{ to: eb, stop: 0.8 }]); a.go(ea, 0.8); wait(); a.wait(0.5);
    const { st, path } = plan([a.q.view(p), b.q.view(p)]), all = stonesOf(p, st); assert(path, '2 人で見ても、解けない');
    for (const c of path) {
      const e = all.find(e => e.c === c), at = reach(p, e);
      if (e.key === 'a') { a.go(at, 0.3); a.act(); } else { b.send([{ to: at, stop: 0.3, label: NAME[e.w] + 'にさわる' }]); wait(); } a.wait(0.6);
    }
  },
  /* 片方だけ見た時の候補。目あてのない盤：灯りの数と合う、かくれた歌の数。ほかの盤：自分の歌を合わせる手の列が、相手の歌を何通りに変えるか
     （目あてが入れかわっている盤は、自分の目あても分からないので、どの手の列も数える） */
  half: (st, key) => {
    const k = 'ab'.indexOf(key), to = st.from[k], ends = new Set();
    if (st.to) { every(st, st.breath, () => {}, songs => { if (st.cross || String(songs[k]) === String(st.to[k])) ends.add(String(songs[1 - k])); });
      return ends.size; }
    const lit = to.filter((h, i) => h === st.from[1 - k][i]).length; let n = 0;
    (function go(i, same) { if (i === to.length) { n += same === lit; return; } for (let h = 1; h <= 5; h++) go(i + 1, same + (h === to[i])); })(0, 0); return n;
  },
  dumb: {
    でたらめ: (st, rnd) => tries(st, rnd, () => true, 4000),
    近道: (st, rnd, id, s) => tries(st, rnd, l => spec[id][s].old(l, st), 150),
  },
  text, acts,
};
// 2 人が同じコマにさわっても、どちらの手も残るか（遅い知らせで、片方が消えない事）
function together(id, s, codes) {
  const { x, z } = SITES[id], r = room({ seed: 3, dt: 1 / 30, base: { mid: { [id]: [s, 0, 0, 0] } } }), a = r.join({ x, z: z - 8 }), b = r.join({ x: x + 2,
    z: z - 8 }), p = a.p(id), all = stonesOf(p, p.st[s]);
  [a, b].forEach((u, i) => { const e = all.find(e => e.c === codes[i]); u.me.warp(e.x, e.z); }); a.tick(); a.act(); b.q.aim(b.me).run(); r.wait(2);
  return [a, b].every(u => unpackList(u.p(id).v.slice(2)).sort().join() === codes.join());
}
const pairs = l => l.flatMap((w, i) => i % 2 ? [] : l.slice(i, i + 2).sort());          // 1 組の中は、A が先の形にそろえる
// 息を使いきっては、はじめから、をくり返す
function tries(st, rnd, may, max) {
  const all = codes(st), name = c => c > 8 ? '柱' + (c - 8) : (st.own || st.duet ? 'AB'[st.stand[c - 1]] : '') + st.stones[c - 1]; let ops = 0;
  for (let t = 0; t < max; t++) {
    const list = []; while (list.length < st.breath) {
      const c = all[Math.floor(rnd() * all.length)]; if (st.duet && again(st, trace(st, list).at(-1), c)) list.pop(); list.push(c);
        const l = trace(st, list); if (l.length <= list.length) { list.pop(); continue; }
      ops++; if (solved(st, l.at(-1)) && may(st.duet ? pairs(list.map(name)) : list.map(name))) return { win: true, ops, sec: ops * 1.2 };
    } ops++;
  }
  return { win: false, ops, sec: ops * 1.2 };
}

// ── 文字での見え方 ──
const row = (name, l) => `　${name}　${l.join(' ')}`;
// 石の名前。同じ名前の石が、2 つの見る石に 1 つずつある時だけ、どちらの石かを足す（自分が立っている側の石には、足さない）
const thing = (v, c, own) => {
  if (c > 8) return `${c - 8} 本めの柱の雪`; const { name, stand } = v.stones[c - 1];
  return name + (v.stones.filter(e => e.name === name).length > 1 && !(own && 'ab'[stand] === v.at) ? `（見る石 ${stand + 1}）` : '');
};
// その形にした手：さわった物と、こだまで続けて光った石
const how = (v, by) => by.map(t => thing(v, t.c) + (t.rang ? `（続けて光った石：${t.rang.map(w => NAME[w]).join('・') || 'なし'}）` : '')).join(' と ');
// 雪玉のいる所と、その時に鳴った音
const ball = o => o.ball == null ? '' : o.rode === o.ball ? `　雪玉は ${o.ball} 本めの上（何も鳴らなかった）`
  : `　雪玉は${o.rode ? ` ${o.rode} 本め` : '西の台'}から ${o.ball} 本めへ転がった（鳴った音 ${o.now.slice(o.rode, o.ball).join(' ')}）`;
function text(v, key) {
  // 石板と見る石の板：この段の歌を、はじめから全部
  if (key != null) {
    const e = v.songs[key === 'b' ? 1 : 0], eye = key !== '0'; if (!e.now) return ''; const rows = [...[...e.past].reverse(), e];
    return [...(eye ? ['柱（左が西。数は高さ、1〜5）'] : ['柱の列と、さわった石（上が古い）']), ...(eye && e.goal ? [row('氷の柱', e.goal)] : []), row(eye ? '石の柱　はじめ' : 'はじめ', rows[0].now) + ball(rows[0]),
        ...rows.slice(1).map(r => `　${r.now.join(' ')}　← ${how(v, r.by)}${ball(r)}`)].join('\n');
  }
  const out = [], duo = v.songs.length > 1;
  v.songs.forEach((e, k) => {
    if (!e.now) return; out.push(duo ? `見る石 ${k + 1} から見える柱（左が西。数は高さ、1〜5）` : `まん中の柱の列（左が西。数は高さ、1〜5）`);
    if (e.goal && !v.sung) out.push(row('氷の柱', e.goal)); out.push(row('石の柱', e.now));
    e.past.slice(0, 2).forEach((o, i) => out.push(row(`${i + 1} つ前`, o.now) + `${ball(o)}　（このあと ${how(v, (i ? e.past[0] : e).by)}）`));
    if (e.via.length > 1 && e.past.length) out.push(`　いまの手で、柱が動いた順　${[e.past[0], ...e.via].map(o => o.now.join(' ')).join(' → ')}`);
  });
  if (v.sung) {
    const [e] = v.songs, off = v.sung.flatMap((h, i) => h === e.goal[i] ? [] : [e.goal[i] ? `${i + 1} つめの玉は、氷の柱の頭より${h > e.goal[i] ? '高い' : '低い'}` : `${i + 1} つめの玉には、氷の柱がない`]);
    out.push(`雪玉：${e.ball} 本めの柱の上。${e.ball < e.n ? `${e.ball + 1} 本めの柱` : '東の止め石'}に当たって止まっている`, ball(e),
      '列の西に、高さ 5 の台。東に、もっと高い止め石', `うしろの台に、氷の柱が ${e.goal.length} 本（左が西。数は高さ、1〜5）`, row('氷の柱', e.goal),
      row('光る玉', [...v.sung, ...e.goal.slice(v.sung.length).map(() => '・')]) + '　（石の柱が鳴るたびに、氷の柱の前に、西から 1 つずつ、鳴った高さでともる）', ...(off.length ? [`赤くともっている玉：${off.join('・')}`] : []));
    if (!v.touched.length) out.push('はじめに、氷の柱が、西から順に光って鳴った（低い柱から、ド・レ・ミ・ソ・ラの音）。つぎに、雪玉が西の台から転がりだし、乗った石の柱が、光って鳴った');
    if (v.done && v.last) out.push('さいごの音が鳴ると、氷の柱が、西から順に、もう 1 度、通して鳴った');
  } else if (!duo && !v.touched.length) out.push('手を止めると、柱が西から順に光って鳴る（高い柱ほど、高い音）');
  if (duo && !v.done) out.push(`まん中：雪にうもれた柱が 2 列（${v.songs.map(e => e.n).join(' 本と ')} 本）。高さは分からない`);
  if (v.lit != null) out.push(`2 つの列の、向かいあう柱どうしは、雪のみぞでつながっている。列の北に灯りの台：${'●'.repeat(v.lit)}${'○'.repeat(v.songs[0].n - v.lit)}`);
  if (duo) out.push([0, 1].map(k => `見る石 ${k + 1} のまわり：${v.stones.filter(e => e.stand === k).map(e => e.name).join('・')}`).join('　') + (v.duet ? '。どの石にも、2 人の人の形が、ならべてほってある' : ''));
  if (v.hum) out.push(`${thing(v, v.hum)}が、光って鳴りつづけている。柱は、動いていない`);
  if (duo && v.touched.length) out.push(`さわった石（古い順）：${v.touched.map(t => thing(v, t.c)).join('・')}`);
  if (v.snow.length) out.push(`雪をかぶった柱：${v.snow[0] + 1} 本め（かけらが、のっている）`); else if (v.shard) out.push('かけらは、柱の前に浮いている');
  out.push(`足もとの灯り：${'●'.repeat(v.left)}${'○'.repeat(v.breath - v.left)}${v.left || v.done ? '' : '（全部消えて、石も暗い。もどすか、はじめからで、また灯る）'}`);
  if (v.bad.length) out.push(`ゆれている：${v.bad.map(([k, i]) => `${v.sung ? i < v.songs[0].goal.length ? '氷の柱の ' : '光る玉の ' : duo ? `見る石 ${k + 1} の` : ''}${i + 1} ${v.sung && i >= v.songs[0].goal.length ? 'つ' : '本'}め`).join('・')}`); return out.join('\n');
}
// できる事
function acts(v) {
  const go = (name, c, label) => ({ name, act: (a, p) => { const { at, stop } = spot(p, p.st[p.v[0]], c); a.go(at, stop); a.act(label);
    if (p.co) a.wait(0.3); } }), l = [];   // 0.3：仲間の画面に、とどくまで
  if (v.left) {
    // 見る石に立っている時は、手のとどく石だけ（向こうの石は、向こうへ歩いてから）
    v.stones.forEach((e, i) => v.at && 'ab'[e.stand] !== v.at || l.push(go(thing(v, i + 1, true) + 'にさわる', i + 1, e.name + 'にさわる')));
    if (v.shard) for (let i = 0; i < v.songs[0].n; i++) l.push(v.snow.includes(i) ? go(`${i + 1} 本めの柱の雪をはらう`, i + 9, '雪をはらう') : go(`${i + 1} 本めの柱に雪をかぶせる`,
      i + 9, '雪をかぶせる'));
  }
  return l;
}
