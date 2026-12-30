// もふもふ冒険 2：雪玉の庭（snow）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
import { STEP, DIRS, gridAt } from '../../apps/gallery/adventure2-kit.js';
import { solve as best, roll, field, default as k } from '../../apps/gallery/adventure2-k-snow.js';
import { bot, SITES } from './walk.mjs';

/* 段ごとの条件：size [列, 行]／balls はじめの玉の大きさの列／rings 皿の大きさの列／par 最少の押し [少なくとも, 多くても]／tiles 床の字ごとの数 [少なくとも, 多くても]
   on 1 つめの玉が、はじめから皿の上にいる
   bans その段の発見を知らない人の「世界」の列（下の WORLD）。どれでも解けない盤だけを採る。考えないボットの「近道」も、この世界で解いてみる
   traps 思いこみの世界の列。そこでは、本当より短い手で解けてしまう（そのとおりに押すと、かならず失敗する、わながある盤）
   pair 2 人用。手の数も、世界も、仲間が 1 人いる物として調べる
   いまの盤は、この条件で山登りさせた物の中から、解いてみて選んだ（make は、条件に合う盤を出すだけ。作り直したら、解いて選ぶこと） */
const spec = {
  7: [
    { size: [5, 4], balls: [1, 1], rings: [2, 2], par: [9, 12], tiles: { '*': [2, 3], '#': [2, 6] }, bans: ['turns'] },
    { size: [5, 3], balls: [1, 1], rings: [2, 1], par: [6, 10], tiles: { '*': [1, 2], '#': [1, 6] }, bans: ['noshove'] },
    { size: [5, 3], balls: [2, 1], rings: [2, 3], par: [5, 9], tiles: { '*': [2, 4], '#': [2, 8] }, bans: ['meek'] },
    { size: [4, 5], balls: [1, 1, 1], rings: [1, 2, 3], par: [11, 16], tiles: { '*': [3, 6], '#': [3, 7] }, bans: ['two', 'full'] },
  ],
  1: [
    { size: [5, 4], balls: [2, 1], rings: [2, 1], par: [5, 8], tiles: { '~': [4, 11], '#': [0, 3] }, bans: ['lone'], traps: ['firm'] },
    { size: [5, 3], balls: [1, 1], rings: [1, 1], par: [4, 7], tiles: { '~': [3, 9], '#': [0, 4] }, bans: ['still'] },
    { size: [5, 3], balls: [1, 1, 1], rings: [1, 1, 1], par: [6, 10], tiles: { '~': [3, 9], '#': [0, 4] }, bans: ['apart'] },
    { size: [5, 3], balls: [1, 1, 2], rings: [1, 1, 2], par: [7, 11], tiles: { '~': [3, 9], '#': [1, 5] }, bans: ['leash', 'still'] },
  ],
  9: [
    { size: [4, 4], balls: [1, 1], rings: [1, 2], par: [4, 8], tiles: { '~': [3, 8], '*': [1, 2], '#': [0, 5] }, bans: ['fling'] },
    { size: [5, 4], balls: [3, 1], rings: [3, 1], par: [9, 13], tiles: { '~': [2, 6], '*': [2, 4], '#': [2, 6] }, bans: ['lone', 'full'] },
    { size: [5, 4], balls: [2, 1], rings: [3, 2], par: [6, 11], tiles: { '~': [2, 9], '*': [2, 3], '#': [1, 6] }, bans: ['fling', 'noshove', 'stub'] },
    { size: [5, 4], balls: [1, 1, 2], rings: [1, 2, 2], par: [8, 12], tiles: { '~': [2, 6], '*': [1, 4], '#': [3, 8] }, bans: ['dry', 'leash', 'still', 'lone'] },
  ],
  8: [
    { size: [4, 3], balls: [1], rings: [1], par: [5, 8], tiles: { '*': [1, 3], '^': [1, 1], '#': [0, 4] }, bans: ['bland', 'cold'] },
    { size: [4, 4], balls: [1, 1], rings: [3], par: [7, 11], tiles: { '*': [2, 4], '^': [1, 1], '#': [1, 6] }, bans: ['thin'] },
    { size: [4, 4], balls: [1, 1], rings: [1], par: [7, 11], tiles: { '*': [1, 3], '^': [1, 1], '#': [1, 5] }, bans: ['thin', 'melt'] },
    { size: [5, 4], balls: [1, 1, 2], rings: [1, 3], par: [14, 20], tiles: { '*': [2, 4], '^': [1, 1], '#': [4, 7] }, bans: ['thin', 'melt'] },
  ],
  10: [
    { size: [4, 3], balls: [1], rings: [1], par: [3, 6], tiles: { '~': [3, 8], '#': [0, 3] }, bans: ['solo', 'post'], pair: true },
    { size: [5, 4], balls: [3, 1], rings: [3, 1], par: [4, 8], tiles: { '~': [4, 12], '#': [0, 4] }, bans: ['solo', 'slack', 'post'], traps: ['tough'], pair: true },
    { size: [5, 4], balls: [3, 1], rings: [3], par: [5, 10], tiles: { '~': [3, 9], '#': [2, 8], p: [1, 1], g: [1, 1] }, bans: ['solo', 'ajar', 'shut', 'post'], pair: true },
    { size: [5, 4], balls: [3, 1], rings: [3, 1], par: [6, 12], tiles: { '~': [4, 11], '#': [1, 7], p: [1, 1], g: [1, 1] }, bans: ['solo', 'slack', 'bare', 'post'], pair: true },
  ],
};
/* 発見を知らない人の世界：
   turns 1 つずつ、いちばん近い道で皿へ入れる／lone 氷の上の玉を、ほかの玉で止めない
   cold 火に入らない／thin 火ではやせるだけ（とかさない）／melt 火ではとかすだけ（やせさせない）／bland 雪で太ることを使わない／full 大（3）の玉は、もう雪に入れられないと思う
   noshove 大きい玉で小さい玉を押す手を、使わない／two 3 つならんだ玉を、1 度に押す手を、使わない／leash 押された小さい玉だけが、先へすべって行く手を、使わない
   meek はじめに小さかった玉が、大きかった玉を押せるようになるとは思わない
   still 同じ大きさの玉に当てて動かす手を、使わない／apart 当てた力が、間の玉を通りぬけて、その先の玉を動かす手を、使わない
   dry 大きい玉に押させて、小さい玉を雪に入れる手を、使わない／fling 当てて飛ばした玉を、雪に入れない
   slack 仲間が、小さい玉のうしろで踏んばる手を、使わない
   post 仲間は、ずっと同じ 1 か所に立つだけ（玉は重しにも止め役にも使わない）
   solo 仲間も、かかしも使わない（2 人用は、これでは解けない盤にする）
   bare 押す人の足は、重しにならないと思う／ajar 門は、いつも開いている物と思う／shut 門は、かべと思う
   思いこみ（traps）：firm 小さい玉でも、大きい玉を止められると思う／tough 人は、どの玉でも止められると思う
   stub ぶつかり方は、はじめの大きさのままと思う（雪で太っても、変わらない） */
const WORLD = {
  lone: { lone: true }, two: { two: true }, leash: { leash: true },
  cold: { fire: 'none' }, thin: { fire: 'thin' }, melt: { fire: 'melt' }, bland: { bland: true }, full: { full: true },
  noshove: { noshove: true }, meek: { meek: true }, still: { still: true }, apart: { apart: true }, dry: { dry: true }, fling: { fling: true }, stub: { stub: true },
  bare: { bare: true }, slack: { slack: true }, firm: { firm: true }, tough: { tough: true },
  ajar: { gate: true }, shut: { gate: false },
};
const pick = (rnd, l) => l[Math.floor(rnd() * l.length)], within = (n, [a, b]) => n >= a && n <= b;

// ── 解く（規則のファイルとは別に書いた、もう 1 つの解き手）──
const EDGE = 1, SNOW = 2, ICE = 4, FIRE = 8, PLATE = 16, GATE = 32, CODE = { '#': EDGE, '*': SNOW, '~': ICE, '^': FIRE, p: PLATE, g: GATE };
/* 盤を、外まわり 1 マスの付いた 1 列にする。マスの番号 = (行 + 1) × 幅 + 列 + 1。bit はなくなる物の番号。玉は、マス × 4 ＋ 大きさ（ない玉は 0） */
function flat(st) {
  const W = st.rows[0].length + 2, H = st.rows.length + 2, code = new Uint8Array(W * H).fill(EDGE), bit = new Int32Array(W * H), inside = [], plates = []; let n = 0;
  st.rows.forEach((l, r) => [...l].forEach((e, c) => {
    const i = (r + 1) * W + c + 1; code[i] = CODE[e] || 0; inside.push(i); if (code[i] & (SNOW | FIRE)) bit[i] = 1 << n++; if (code[i] === PLATE) plates.push(i);
  }));
  const at = ([c, r, size]) => ((r + 1) * W + c + 1) * 4 + size, out = new Uint8Array(W * H).fill(1); for (const i of inside) out[i] = 0;
  return { W, H, code, bit, out, plates, dishes: st.dishes.map(at), balls: [0, 1, 2].map(i => st.balls[i] ? at(st.balls[i]) : 0), step: STEP.map(([a, b]) => a + b * W),
    spot: b => [(b >> 2) % W - 1, Math.floor((b >> 2) / W) - 1, b & 3] };
}
/* 行ける形を、近い順に全部。pair：仲間が 1 人、好きなマス（重し石でも、玉の通り道でも）に立ってくれる／tidy：仲間が立ったままで、押す人が外から歩いて行ける手だけ（ボット用）
   goal：解けたら止まる。world：発見を知らない人の世界
   返り値 { m, list: [[なくなった物, 玉 1, 玉 2, 玉 3, 人のマス, 手の数, 前の番号, 玉 × 4 ＋ 向き, 仲間のマス か 0, ここまでの最短の道の数]…], end 解けた形の番号（なければ -1）, full 調べきれなかったか } */
export function explore(st, { world = {}, pair = false, tidy = false, goal = true, cap = 250000, from } = {}) {
  const m = flat(st), { W, code, bit, out, plates, dishes, step } = m, areas = new Map(), seen = new Map(), size = code.length, around = [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1];
  const done = v => dishes.every(d => v[1] === d || v[2] === d || v[3] === d), wall = i => code[i] === EDGE && !out[i];
  const empty = v => plates.filter(p => world.light || (v[1] >> 2 !== p && v[2] >> 2 !== p && v[3] >> 2 !== p));   // 玉がのっていない重し石
  // 歩ける所の色分け：同じ番号のマスどうしは、行き来できる（斜めも通れる）
  const area = (a, b, c, open) => {
    const id = (((a >> 2) * 128 + (b >> 2)) * 128 + (c >> 2)) * 2 + (open ? 1 : 0); let l = areas.get(id); if (l) return l; l = new Int8Array(size);
    for (let i = 0; i < size; i++) if (wall(i) || (code[i] === GATE && !open)) l[i] = -1;
    if (a) l[a >> 2] = -1; if (b) l[b >> 2] = -1; if (c) l[c >> 2] = -1; let n = 0;
    for (let s = 0; s < size; s++) if (!l[s]) {
      const todo = [s]; l[s] = ++n;
      while (todo.length) {
        const i = todo.pop(), x = i % W; for (const e of around) { const j = i + e; if (j >= 0 && j < size && !l[j] && Math.abs(j % W - x) < 2) { l[j] = n; todo.push(j); } }
      }
    }
    areas.set(id, l); return l;
  };
  // 1 回押したあとの [なくなった物, 玉 1, 玉 2, 玉 3]。動かないか、その世界の人がしない手なら null。foot・pal：押す人と仲間のマス
  const press = (v, i, dir, foot, pal) => {
    const at = [v[1] >> 2, v[2] >> 2, v[3] >> 2], big = [v[1] & 3, v[2] & 3, v[3] & 3]; let gone = v[0], hot = 1 << i, any = false, nope = false, went = 0, hit = 0, hits = 0, idle = 0;
    const born = m.balls.map(b => b & 3), rank = world.stub ? born : big;
    const ahead = k => [0, 1, 2].find(j => j !== k && big[j] && at[j] === at[k] + dir);
    // k が進む時に、いっしょに動く玉のビット（進めなければ 0）
    const train = (k, led) => {
      const to = at[k] + dir, o = ahead(k); if (to === pal && led && world.slack) nope = true; if (code[to] === EDGE || (to === pal && (big[k] < 3 || world.tough))) return 0;
      if (o == null) return 1 << k; if (!(hot >> o & 1) && (world.firm || rank[o] >= rank[k])) return 0;
      const more = train(o, true); if (more && world.meek && born[k] <= born[o]) nope = true; return more && more | 1 << k;
    };
    const shut = go => [0, 1, 2].some(k => go >> k & 1 && code[at[k] + dir] === GATE) && !(world.gate ?? plates.every(p => (p === foot && !world.bare) || p === pal
      || (!world.light && [0, 1, 2].some(k => big[k] && !((go | hot) >> k & 1) && at[k] === p))));
    while (hot) {
      let go = 0; for (let k = 0; k < 3; k++) if (hot >> k & 1) { const l = train(k); if (l && !shut(l)) go |= l; if (l === 7 && world.two) nope = true; } if (nope) return null;
      if (world.lone && any && [0, 1, 2].some(k => hot >> k & 1 && !(go >> k & 1) && ahead(k) != null)) return null;   // 氷の上で、ほかの玉に止められた
      if ((world.noshove && go & ~hot) || (go & hit && (world.still || (world.apart && idle)))) return null;
      // すべってきた玉どうしの、ぶつかり方（同じ大きさなら、当てられた玉 hit が、つぎに動きだす）
      const next = [0, 1, 2].filter(k => any && hot >> k & 1).flatMap(k => {
        let e = k, o;
        for (; (o = ahead(e)) != null; e = o) if (rank[o] >= rank[e]) break;
        return o != null && rank[o] === rank[e] && !(go >> k & 1) ? [[o, went >> e & 1]] : [];
      });
      const sent = hit; hit = 0; idle = 0; for (const [o, ran] of next) { hit |= 1 << o; if (!ran) idle = 1; }
      any ||= go > 0; hot = hit; hits |= hit; went |= go;
      for (let k = 0; k < 3; k++) if (go >> k & 1) {
        at[k] += dir; const c = code[at[k]], there = !(gone & bit[at[k]]); if (c === ICE) hot |= 1 << k;
        if (c === SNOW && there) { if ((world.full && big[k] === 3) || (world.fling && sent >> k & 1) || (world.dry && k !== i && !(hits >> k & 1))) return null; if (!world.bland) big[k] = Math.min(3, big[k] + 1); gone |= bit[at[k]]; }
        if (c === FIRE && there) {
          if (world.fire === 'none' || (world.fire === 'thin' && big[k] === 1) || (world.fire === 'melt' && big[k] > 1)) return null; if (--big[k] === 0) gone |= bit[at[k]];
        }
      }
    }
    if (world.leash && [0, 1, 2].some(k => k !== i && went >> k & 1 && !(hits >> k & 1) && (at[k] - at[i]) / dir > 1)) return null;
    return any ? [gone, ...big.map((b, k) => b && at[k] * 4 + b)] : null;
  };
  const list = [[...(from ? from.slice(0, 5) : [0, ...m.balls, 0]), 0, -1, -1, 0, 1]];
  for (let q = 0; q < list.length; q++) {
    const v = list[q]; if (goal && done(v)) return { m, list, end: q, full: false }; if (list.length > cap) return { m, list, end: -1, full: true };
    const bare = empty(v), still = world.gate ?? !bare.length, now = area(v[1], v[2], v[3], still), spots = new Set([v[1] >> 2, v[2] >> 2, v[3] >> 2]);
    // 2 人なら、あと 1 つの重し石にどちらかがのれば、もう 1 人は門の中へ入れる
    const wide = pair && bare.length === 1 && now[bare[0]] === now[0] ? area(v[1], v[2], v[3], true) : now;
    for (let i = 0; i < 3; i++) {
      const ball = v[i + 1], here = ball >> 2; if (!ball || (world.only != null && world.only !== i)) continue;
      for (let d = 0; d < 4; d++) {
        const dir = step[d], stand = here - dir; if (wide[stand] < 1) continue;
        if (!pair && now[stand] !== now[v[4]] && !(now[v[4]] < 0 && around.some(e => now[v[4] + e] === now[stand]))) continue;
        const pals = [0]; if (pair) { for (const p of plates) pals.push(p); for (let c = here + dir; code[c] !== EDGE; c += dir) if (code[c] !== PLATE) pals.push(c); }
        for (const pal of world.post != null ? [0, world.post] : pals) {
          if (pal && (spots.has(pal) || pal === stand || wide[pal] !== wide[0])) continue;
          if (pair) { const l = !tidy ? wide : area(v[1], v[2], v[3], bare.every(p => p === pal)); if (l[stand] < 1 || l[stand] !== l[0]) continue;
            if (tidy && pal && now[pal] !== now[0]) continue; }
          const got = press(v, i, dir, stand, pal); if (!got) continue;
          const to = [...got, stand, v[5] + 1, q, i * 4 + d, pal, v[9]];
          const spot = pair ? 0 : area(to[1], to[2], to[3], world.gate ?? !empty(to).length)[stand],
            id = (((to[0] * 512 + to[1]) * 512 + to[2]) * 512 + to[3]) * 64 + spot + 1;
          const was = seen.get(id); if (was == null) { seen.set(id, list.length); list.push(to); } else if (list[was][5] === to[5]) list[was][9] += v[9];
        }
      }
    }
  }
  return { m, list, end: -1, full: false };
}
// 押しの列 [[玉, 向き, 仲間が立つマス [列, 行] か null]…]
export const path = ({ m, list, end }) => {
  const l = []; for (let i = end; i > 0; i = list[i][6]) l.unshift([list[i][7] >> 2, list[i][7] & 3, list[i][8] ? m.spot(list[i][8] * 4).slice(0, 2) : null]); return l;
};
export const least = (st, opt) => { const r = explore(st, opt); return r.end < 0 ? r.full ? -2 : -1 : r.list[r.end][5]; };
// 最短の道の数（解けた形のちがう物も合わせる）
export const roads = (st, opt) => {
  const { m, list, end } = explore(st, opt), on = v => m.dishes.every(d => v.slice(1, 4).includes(d));
  return list.reduce((sum, v) => sum + (v[5] === list[end]?.[5] && on(v) ? v[9] : 0), 0);
};
// 1 つずつ、いちばん近い道で入れていく人が、解けるか（どの玉から・どの皿へ、でも）
function turns(st) {
  if (st.balls.length !== 2) return false;
  return [0, 1].some(a => st.dishes.some((dish, k) => {
    const all = explore({ ...st, dishes: [dish] }, { world: { only: a }, goal: false }), want = all.m.dishes[0], hits = all.list.filter(v => v[a + 1] === want), top = hits[0]?.[5];
    return hits.filter(v => v[5] === top).some(from => least({ ...st, dishes: [st.dishes[1 - k]] }, { world: { only: 1 - a }, from }) >= 0);
  }));
}
// 発見 ban を知らない人が、解けるか（調べきれない時は、解けるとみなす）
// 仲間の仕事が、ずっと同じ 1 か所に立つ事だけで（玉は重しにも止め役にも使わず）、解けるか
const post = st => { const { W, H } = flat(st); return Array.from({ length: W * H }, (_, i) => i).some(i => least(st, { pair: true, world: { post: i, light: true, lone: true } }) !== -1); };
const crew = pair => pair ? { pair: true, tidy: true } : {};                          // 2 人用は、仲間（1 人の時は、かかし）がいる
export const blind = (st, ban, pair = false) => ban === 'turns' ? turns(st) : ban === 'post' ? post(st) : ban === 'solo' ? least(st) !== -1 : least(st, { world: WORLD[ban], ...crew(pair) }) !== -1;
// 思いこみの世界 trap では、本当より短い手で解けてしまうか
const lured = (st, trap, pair) => { const n = least(st, { world: WORLD[trap], ...crew(pair) }); return n > 0 && n < least(st, crew(pair)); };

// ── 作る ──
const SEEN = new Set(['turns', 'post', 'solo']);                   // 皿を決めてから調べる物
const some = (rnd, [a, b]) => a + Math.floor(rnd() * (b - a + 1));
// その段の条件に合えば、最少の押し。発見なしで解けたり、手の数がちがえば 0
export function fits(st, { par, bans, traps = [], pair }) {
  const n = least(st, crew(pair)); return within(n, par) && !bans.some(b => blind(st, b, pair)) && traps.every(b => lured(st, b, pair)) ? n : 0;
}
// でたらめな床で、行ける形を全部しらべると、すべての皿の置き方の最少の手が一度に出る。その中から、発見なしの世界では行けない置き方をえらぶ
export function make(rnd, want) {
  const { size: [w, h], balls, rings, tiles, par, bans, on, pair } = want, all = Array.from({ length: w * h }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const t = new Array(w * h).fill('.'); let n = 0; for (const [e, l] of Object.entries(tiles)) for (let i = some(rnd, l); i > 0; i--) t[all[n++]] = e;
  if (n + balls.length + rings.length > w * h) return null;
  const rows = Array.from({ length: h }, (_, r) => t.slice(r * w, r * w + w).join('')), spot = i => [i % w, Math.floor(i / w)],
    st = { rows, balls: balls.map((b, i) => [...spot(all[n + i]), b]), dishes: [] };
  if (on) st.dishes = [[...spot(all[n]), rings[0]]];
  const keys = v => {
    const l = [1, 2, 3].filter(i => v[i]), id = (...i) => i.map(k => v[k]).sort((a, b) => (a & 3) - (b & 3) || a - b).join();
    return rings.length === 1 ? l.map(i => id(i)) : rings.length === l.length ? [id(...l)] : l.flatMap(i => l.filter(k => k > i).map(k => id(i, k)));
  };
  const full = explore(st, { goal: false, cap: 40000, ...crew(pair) }); if (full.full) return null; const { m } = full, found = new Map(), begin = m.balls.map(b => b >> 2),
    sizes = [...rings].sort().join();
  for (const v of full.list) if (v[5] <= par[1]) for (const id of keys(v)) if (!found.has(id)) found.set(id, v[5]);
  for (const [id, n] of found) {
    const l = id.split(',').map(Number);
    if (n < par[0] || l.map(b => b & 3).join() !== sizes || (on ? id !== String(m.balls[0] - balls[0] + rings[0]) : l.some(b => (m.code[b >> 2] & ~ICE) || begin.includes(b >> 2)))) found.delete(id);
  }
  for (const b of bans) if (!SEEN.has(b) && found.size) for (const v of explore(st, { world: WORLD[b], goal: false, ...crew(pair) }).list) for (const id of keys(v)) found.delete(id);
  const left = [...found.keys()];
  for (let i = 0; i < 6 && left.length; i++) {
    const got = { ...st, dishes: left.splice(Math.floor(rnd() * left.length), 1)[0].split(',').map(b => m.spot(+b)) }; if (fits(got, want)) return got;
  }
  return null;
}
// なくても、条件に合うままの物（余分な岩・雪）を取りのぞく
export function trim(st, want, rnd) {
  let now = st; const list = st.rows.flatMap((l, r) => [...l].flatMap((e, c) => e === '.' ? [] : [[c, r]])).sort(() => rnd() - 0.5);
  for (const [c, r] of list) { const rows = now.rows.map((l, y) => y === r ? l.slice(0, c) + '.' + l.slice(c + 1) : l); if (fits({ ...now, rows }, want)) now = { ...now, rows }; }
  return now;
}
// ★ の手数：最少の押し。2 人用は、1 人で遊ぶ時に、かかしを動かす手もたす
export const stars = (st, pair) => { const way = best(st, k.begin({ st: [st] }, 0), null, pair ? -1 : null); return way.length + way.filter(([, , e], i) => pair && e !== (i ? way[i - 1][2] : -1)).length; };

// ── 確かめる ──
// 東西にならんだ 2 つの岩の間を、体でまっすぐ歩いて、通りぬけられないか（解き手は、通れないと数えている）
function sealed(id, s, st) {
  const { g, rocks } = field(st), i = rocks.find(i => (i + 1) % g.w && rocks.includes(i + 1)); if (i == null) return true;
  const a = bot({ x: SITES[id].x, z: SITES[id].z - 9 }), p = a.p(id), c = i % g.w + 0.5, r = Math.floor(i / g.w), from = gridAt(p, g, c, r + 1);
  p.v = [s, 0, ...k.begin(p, s)]; a.tick(); a.me.x = from.x; a.me.z = from.z; for (let n = 0; n < 180; n++) a.tick(0, 1); return a.me.z < gridAt(p, g, c, r).z;
}
function check(id, s, st) {
  const want = spec[id][s], { pair } = want, n = least(st, crew(pair)), values = { 最少: n, 最短の道: roads(st, crew(pair)), '★': st.par }, { bits, t } = field(st);
  const here = [...st.balls.map(b => [b, '.p']), ...st.dishes.map(d => [d, '.~'])].every(([[c, r], ok]) => ok.includes(st.rows[r]?.[c] || '#'));
  const shut = sealed(id, s, st); if (!shut) values.岩の間 = '通りぬけられる';
  for (const b of want.bans) values[b] = blind(st, b, pair) ? '解ける' : '解けない'; for (const b of want.traps || []) values[`${b} の思いこみ`] = least(st, { world: WORLD[b], ...crew(pair) });
  return { ok: here && shut && bits <= 20 && t.length <= 30 && best(st, k.begin({ st: [st] }, 0), null, pair ? -1 : null)?.length === n && fits(st, want) === n && stars(st, pair) === st.par && (st.duo || n) === n, values };
}

// ── 解く ──
// 見えている形から、盤を組みなおす。ids：いまある玉の番号
const now = v => {
  const ids = [0, 1, 2].filter(i => v.balls[i]); return { ids, st: { rows: v.rows.map(l => l.replaceAll('x', '.')), balls: ids.map(i => v.balls[i]), dishes: v.dishes } };
};
const push = (a, p, i, d) => { if (!a.push(p, i, d)) throw new Error(`${DIRS[d]}へ押せない`); };

// 考えないボット：でたらめに押して、40 回でだめなら、はじめから。1 手 1.2 秒。2 人用は、仲間も気まぐれに、どこかに立つ
function stray(st, rnd, id) {
  const { g, t } = field(st); let v = null, n = 0;
  for (; n < 4000; n++) {
    if (n % 40 === 0) v = k.begin({ st: [st] }, 0); if (seated(st, v)) return { win: true, ops: n, sec: n * 1.2 };
    const l = [], friend = spec[id][0].pair && rnd() < 0.7 ? Math.floor(rnd() * t.length) : -1;
    for (const i of [0, 1, 2]) if (v[i + 1]) for (let d = 0; d < 4; d++) {
      const c = (v[i + 1] >> 2) % g.w - STEP[d][0], r = Math.floor((v[i + 1] >> 2) / g.w) - STEP[d][1], stand = c >= 0 && c < g.w && r >= 0 && r < g.h ? r * g.w + c : -1;
      if (stand >= 0 && (t[stand] === '#' || v.some((b, j) => j && b && b >> 2 === stand))) continue; const to = roll(st, v, i, d, [stand, friend], [friend]); if (to) l.push(to);
    }
    if (l.length) v = pick(rnd, l); else n += 39 - n % 40;
  }
  return { win: false, ops: n, sec: n * 1.2 };
}
const seated = (st, v) => st.dishes.every(([c, r, size]) => v.indexOf((r * st.rows[0].length + c) * 4 + size, 1) > 0);
// 近道：その段の発見を知らない人（1 度だけ調べて、覚えておく）
const tried = new WeakMap(), blunt = (st, { bans, pair }) => {
  if (!tried.has(st)) tried.set(st, bans.some(b => blind(st, b, pair))); return tried.get(st);
};

// ── 文字での見え方 ──
const name = (c, r) => 'ABCDEF'[c] + (r + 1), FLOOR = { '.': '・', '*': '＊', '~': '～', '#': '＃', '^': '▲', x: '△', p: '□', g: '門' };
const SAY = { '*': '＊ 盛り上がった白い雪', '~': '～ 青い氷', '#': '＃ 岩', '^': '▲ 火のついた炭', x: '△ 黒い炭', p: '□ 足あとの印の四角い石', g: '門 立ちならぶ鉄の棒' };
// 押して動かなかった時に、つかえた物
const jam = (v, [c, r]) => {
  const e = v.rows[r]?.[c], at = e && name(c, r); return !e ? '盤のふち' : v.balls.some(b => b && b[0] === c && b[1] === r) ? `${at} の玉` : e === '#' ? `${at} の岩` : e === 'g' && !v.open ? `${at} の鉄の棒`
    : `${at} の${v.doll?.[0] === c && v.doll[1] === r ? 'かかし' : '仲間'}`;
};
function text(v) {
  const up = e => e === 'g' && v.open ? '＝' : FLOOR[e], on = v.rows.map(l => [...l].map(up)), used = new Set(v.rows.join('')), under = [];
  v.balls.forEach(b => {
    if (!b) return; const e = v.rows[b[1]][b[0]]; on[b[1]][b[0]] = '①②③'[b[2] - 1];
    if (e !== '.') under.push(`${name(b[0], b[1])} は${e === 'g' ? '沈んだ鉄の棒' : SAY[e].slice(2)}`);
  });
  const ring = (c, r) => v.dishes.find(d => d[0] === c && d[1] === r)?.[2] || ' ';
  return [
    '   ' + [...v.rows[0]].map((_, c) => 'ABCDEF'[c]).join('    '), ...on.map((l, r) => `${r + 1}  ` + l.map((e, c) => e + ring(c, r)).join('  ')),
    '・ 土　' + Object.keys(SAY).filter(e => used.has(e) && !(e === 'g' && v.open)).map(e => SAY[e]).join('　') + (used.has('g') && v.open ? '　＝ 沈んだ鉄の棒' : ''),
    '①②③ 玉（小・中・大。巻きついた枯れつるが 1・2・3 本）　字の右の 1 2 3 は、床の石にある輪（中の点が 1・2・3 つ。ふえるほど大きい）', under.length ? `玉の下：${under.join('・')}` : '',
    v.dishes.length > 1 || v.set[0] ? `光っている輪：${v.dishes.filter((_, i) => v.set[i]).map(d => name(...d)).join('・') || 'なし'}` : '',
    v.set.every(Boolean) ? '輪の上の玉に、顔と赤いえりまきがついて、雪だるまになった' : '',
    v.down.length ? `しずんでいる四角い石：${v.down.map(d => name(...d)).join('・')}` : '', v.pals.length ? `仲間のいるマス：${v.pals.map(d => name(...d)).join('・')}` : '',
    v.doll ? `かかし：${v.doll.length ? name(...v.doll) : '盤の外に立っている'}` : '', v.shoved ? '大きい玉に、人が押しのけられた' : '',
    v.knock ? `${name(...v.knock)} にいた玉に、すべってきた玉がぶつかった` : '', v.stuck ? `動かなかった。${jam(v, v.stuck.at)}に、つかえている` : '',
  ].filter(Boolean).join('\n');
}

export default {
  spec, check, text, grid: v => ({ w: v.rows[0].length, h: v.rows.length, s: 2 }),
  make: (rnd, want) => { const got = make(rnd, want); if (!got) return null; const st = trim(got, want, rnd), par = stars(st, want.pair); return want.pair ? { ...st, par, duo: least(st, crew(true)) } : { ...st, par }; },
  // 2 人用を 1 人で解く時は、かかしを、要る所に立ててから押す
  solve: (a, p) => {
    const { st, ids } = now(a.q.view(p)), { g } = field(st), spot = i => gridAt(p, g, i % g.w, Math.floor(i / g.w)); let doll = -1;
    for (const [i, d, e] of best(st, k.begin({ st: [st] }, 0), null, p.co ? -1 : null)) {
      if (p.co && e !== doll) { a.go(spot(e < 0 ? doll : e), 0.4); a.act(e < 0 ? 'かかしを片づける' : 'かかしを立てる'); } push(a, p, ids[i], d); doll = p.v[6] - 1;
    }
  },
  // b は、要る時だけ重し石や玉の行く先に立ち、要らない時は、盤の外へ出る
  duo: (a, b, p) => {
    const { st, ids } = now(a.q.view(p)), { g } = field(st), off = { x: p.x + 9.4, z: p.z + 1 };
    for (const [i, d, pal] of path(explore(st, { pair: true, tidy: true }))) {
      b.send([{ to: pal ? gridAt(p, g, ...pal) : off, stop: 0.4 }]); while (!b.idle) a.tick();
      a.wait(0.3); push(a, p, ids[i], d);
    }
  },
  dumb: { でたらめ: stray, 近道: (st, rnd, id, s) => ({ win: blunt(st, spec[id][s]), ops: 40, sec: 48 }) },
  // 立てない所（岩・玉）と、盤の外・岩へ押す手だけを、はぶく。ほかの玉へ向かって押す手は、出す
  acts: v => v.balls.flatMap(b => b ? STEP.flatMap(([x, y], d) => {
    const [c, r] = b; if (v.rows[r - y]?.[c - x] === '#' || v.balls.some(o => o && o[0] === c - x && o[1] === r - y) || (v.rows[r + y]?.[c + x] ?? '#') === '#') return [];
    return [{ name: `${name(c, r)} の玉を${DIRS[d]}へ押す`, at: null, act: (a, p) => a.push(p, v.balls.indexOf(b), d) }];
  }) : []).concat(!v.doll ? [] : v.rows.flatMap((l, r) => [...l].flatMap((e, c) =>
    e === '#' || (e === 'g' && !v.open) || (v.doll[0] === c && v.doll[1] === r) || v.balls.some(b => b && b[0] === c && b[1] === r) ? [] : [{ name: `${name(c, r)} にかかしを立てる`, at: null, act: (a, p) => { a.go(gridAt(p, { w: l.length, h: v.rows.length, s: 2 }, c, r), 0.4); a.act('かかしを立てる'); } }]))),
};
