/* もふもふ冒険 2：消える火皿（relay）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
   盤は、下の LAY（まん中から [西, 北] m）を、すこしゆらして作る。check が見るのは、
     ・考え need を 1 つ知らない人には、いちばん速く歩いても解けない（search と reach。歩く秒は、本物の坂から見積もった、短めの値）
     ・歩く速さが 0.8 倍の人（指で動かす人）が、本物の体で、1 人で解ける
     ・2 人用は、仲間がそばにいる時の盤（solo のない盤）を、2 人なら 0.9 倍の速さで解ける。two の段は、そのうちの 1 人だけがいくら急いでも解けない */
import { bot, room, near, vacant, w, SITES, BOARD, assert } from './walk.mjs';
import { FIRES } from '../../apps/gallery/adventure2-world.js';
import k, { BURN, HAND, REACH, LEE, HUT, GUST, at, board, foot, road, wind, sheltered, exposed, perform } from '../../apps/gallery/adventure2-k-relay.js?v=5.00';

const HORIZON = 5400;                                                                 // 考えないボットが遊びつづける秒
const S = -1, SLOW = 0.8, PAIR = 0.9, CAMP = 19, WALK = 2.8, r1 = v => Math.round(v * 10) / 10, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);   // CAMP：たき火でもらった火の秒
/* need：知らないと解けない考え
     step 皿から火をもらえる／again 1 度つけた皿を、もう一度つけてよい／root 元火も、皿の 1 枚／leave 元火へ火を返してから、出かける（さいごに返すのでは、間に合わない）／last 元火を、さいごにつける（返してから出かけるのでは、間に合わない）／man 火を持った自分も、皿の 1 枚／near 近い皿から順に、1 回ずつ、ではだめ
     par 火が走っている間に動ける／ride 走る火からもらえる／mid 樋の、とちゅうにも火を入れられる／two 1 本の樋に、火をいくつも入れられる／pair way の 2 か所を、その順に。それをふくまない入れ方は、いくつ入れても、どれもだめ／pot 火ばちは、燃えたまま持てる
     early 火ばちを先に台へ帰して、そのあとで皿をつけてよい／free 火がなくても、火のある所まで歩ける／camp 盤の外のたき火／fly たき火へは、手ぶらなら飛べる
     hole 穴／back 家の皿に火をつけると、穴から火がふき出す／order 向こうの皿の大きさ（大きさを知らずに、穴を順に試して当たる割合が 2 割より少ない）／feed 仲間がはなれた家の火に、穴からつぎたせる
     lee かげ／tail 追い風／turn 風が変わるのを待つ
   via・to・on・low：樋の、通る点・はしの皿・とちゅうの皿・低い所（秒は、長さから決まる。火は、どの段でも 1 秒に 2 m）　marks：低い所のうち、1 か所だけで通るのは、いくつまでか　stones：樋の長さ（わきの石の数。この盤では、on と low も、石の数で書く）　size：1 人の時の、皿の大きさ　two：2 人いないと解けない段 */
const LAY = {
  0: [
    { need: ['near'], src: [[0, 0]], at: [[20, -15, 0], [-16, 23, 2]], way: [{ d: 1, g: S }, { d: 0, g: S }] },
    { need: ['root', 'leave'], src: [], root: 3, at: [[-15, 2, 2], [-8, 26.2, 1], [25.6, -9.5, 0], [0, 0, 0]], way: [{ d: 0, g: 3 }, { d: 1 }, { d: 3, g: 1 }, { d: 2 }] },
    { need: ['man', 'root', 'last'], src: [], root: 2, at: [[7, 19.2, 2], [21.6, -2.9, 0], [0, 0, 0]], man: [-10.9, -2.5], way: [{ d: 0, g: 2 }, { d: 1 }, { d: 2 }, { on: 1 }] }
  ],
  3: [
    { need: ['par'], src: [[0, 0]], at: [[-2, 27.8, 0], [-32.7, -5.9, 0, 1]], via: [[-5.6, -22.3], [-15, -21.9], [-20.7, -11.1], [-32.7, -5.9]], to: [null, 1], low: [0], way: [{ k: 0, g: S }, { d: 0, g: S }] },
    { need: ['ride'], src: [[0, 0]], at: [[-47.3, 17.6, 1], [-24.5, -14.5, 0, 1]], via: [[-4.3, 3.4], [-15.7, 4.9], [-30.9, 7.1], [-24.5, -14.5]], to: [null, 1], low: [0], way: [{ k: 0, g: S }, { d: 0, u: 12 }] },
    {
      need: ['mid'], marks: 1, stones: 6, src: [[-10.5, 26.8]], at: [[-25.1, 22.1, 0, 1], [-15.9, -32, 0, 1], [-6, -18, 0]], via: [[-25.1, 22.1], [-20.7, 7.6], [-27.9, -6.6], [-23.2, -19.6], [-15.9, -32]], to: [0, 1], low: [1, 2, 4, 5],
      way: [{ k: 1, g: S }, { d: 2 }]
    },
    {
      need: ['two', 'pair', 'ride'], marks: 0, stones: 12, src: [[-0.4, -26.6]], at: [[-34.5, 24.8, 0, 1], [0, 0, 0, 1], [-11.9, -38.1, 2, 1]],
      via: [[-34.5, 24.8], [-34.5, 23.6], [-45.1, 19.1], [-49.5, 3.7], [-41.8, -24.7], [-38.1, -24.9], [-32.8, -12.1], [-26.5, -10.7], [-11.2, -32], [-11.9, -38.1]],
      to: [0, 2], on: [[5, 1]], low: [3, 6, 11], way: [{ k: 2, g: S }, { k: 0, u: 11 }]
    }
  ],
  5: [
    {
      need: ['lee'], two: 1, src: [[-6.3, -37.3]], at: [[-8.1, 2, 0]], wind: { to: [0, -1], wall: [[-6.3, -30.3], [-8.7, -24.4], [-7, -18.3], [-9.8, -12.6], [-8, -6.1], [-10.5, 0.4], [-8.4, 6]] },
      way: [{ d: 0, g: S }], solo: { at: [[], [-10.7, -17.5, 1]], way: [{ d: 1, g: S }, { d: 0 }] }
    },
    { need: ['tail'], src: [[6.1, -21.8]], at: [[2.1, -18.3, 1], [-9.6, -23.3, 0]], wind: { to: [0, -1], wall: [[4.3, -15.6], [1.9, -10.7], [4.3, -6.1], [-9.6, -17.3], [-3.1, -22.7], [-6.1, -8.7]] }, way: [{ d: 0, g: S }, { d: 1 }] },
    { need: ['turn'], two: 1, src: [[-8.2, -17.9, 16]], at: [[9.7, 0, 1], [10.3, -17.3, 0]], wind: { to: [0, 1], turn: 4.5, wall: [] }, solo: { wind: { turn: 14 }, way: [{ d: 0, g: S, w: 1 }, { d: 1, w: -1 }] }, way: [{ d: 0, g: S }, { d: 1 }] }
  ],
  4: [
    { need: ['pot', 'early'], src: [[-6.1, -24.5]], at: [[-10.7, 14.2, 2], [-3.8, 28.7, 0]], pot: [-7.8, -21.8, 1], way: [{ f: 1, g: S }, { d: 0 }, { f: 1, g: S }, { h: 1 }, { d: 1, g: 0 }] },
    { need: ['camp'], src: [], cold: [30, 30.5], at: [[19, 19, 0]], out: [[64.3, 48.8]], way: [{ c: 1, g: 'x' }, { d: 0, g: 'c' }] },
    { need: ['pot', 'camp', 'fly'], src: [[17.8, -3.3]], at: [[21.6, -3.2, 0], [61, 32.6, 0]], pot: [20.7, -0.3, 1], out: [[64.3, 48.8]], way: [{ f: 1, g: S }, { d: 0 }, { h: 1 }, { fly: 1 }, { d: 1, g: 'x' }] }
  ],
  6: [
    { need: ['hole'], hut: 1, src: [[5, -12.7]], at: [[-0.7, -23.7, 0], [43.5, 4.1, 1]], hole: [[-0.5, -17.6, 1, 1], [9.5, -21.5, 0, 2]], way: [{ r: 0, g: S }, { d: 0, g: S }] },
    {
      need: ['order'], two: 1, hut: 1, src: [[8.8, -30.3]], at: [[52.9, -7.1, 2, 1], [45.8, 7.3, 1], [58.6, 0.6, 0, 1], [0.9, -24.1, 0, 1]], hole: [[20.6, -47.6, 2, 2], [1.6, -11.6, 1, 4], [53.5, 1.3, 3, 1], [2.7, -51.5, 0, 3]], size: [2, 2, 0, 2],
      way: [{ r: 3, g: S }, { r: 1, g: S }, { r: 0, g: S }, { r: 2, g: 1 }], solo: { way: [{ r: 1, g: S }, { d: 1, g: 1 }, { r: 2 }, { r: 3, g: S }, { r: 0, g: S }] }
    },
    {
      need: ['hole', 'back'], two: 1, hut: 1, src: [[25.9, -53.9]], at: [[65.4, -10.2, 0], [61.4, -3.5, 0], [7.7, -2.9, 0]], hole: [[34.4, -50.6, 0, 1], [13.8, -7.5, 1, 2]], size: [2, 1, 0],
      way: [{ r: 0, g: S }, { d: 1, g: 0 }, { d: 0 }, { d: 2, g: 'h1' }], solo: { way: [{ r: 0, g: S }, { d: 0, g: 0 }, { d: 1 }, { d: 2, g: 'h1' }] }
    },
    {
      need: ['feed'], two: 1, hut: 1, src: [[28.8, -41.8]], at: [[41.5, 6.7, 0], [34.3, 9.7, 0], [-12.2, -14.9, 0], [31.7, -49.5, 0]], hole: [[34.9, -40.3, 0, 1], [-6.5, -11.6, 1, 2]], size: [1, 2, 2, 0],
      way: [{ r: 0, g: S }, { d: 1, g: 0 }, { d: 2, g: 'h1' }, { r: 1, g: 2 }, { r: 0, g: S }, { d: 3, g: S }]
    }
  ]
};
// ── 歩く秒 ──
/* a から b へ、皿のそば（1.5 m）からそばまで。本物の体より、すこし短い。風のある盤（p と st を渡す）では、手の火が何秒ぶんへるか（burn）も数える。t0 は出る時刻（秒） */
function leg(a, b, pace = 1, p = null, st = null, t0 = 0) {
  const L = near(a, b); if (L <= 3) return { sec: 0.3, burn: 0.3 };
  const n = Math.ceil(L / 0.6), ds = (L - 3) / n, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; let sec = 0.28, burn = 0.28, h = w.heightAt(a.x + ux * 1.5, a.z + uz * 1.5);
  for (let i = 1; i <= n; i++) {
    const x = a.x + ux * (1.5 + ds * i), z = a.z + uz * (1.5 + ds * i), y = w.heightAt(x, z), v = WALK * pace * Math.max(0.5, Math.min(1.2, 1 - (y - h) / ds * 0.55)), dt = ds / v;
    h = y; sec += dt; burn += dt * (st?.wind && exposed(p, st, (t0 + sec) * 10, x, z, ux * v, uz * v) ? GUST : 1);
    if (w.hits(x, z).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 0.3)) sec += 0.25;
    if (w.normalAt(x, z)[1] < 0.72) sec += 3;
  }
  return { sec, burn };
}
const camps = p => FIRES.map(f => [f.x - p.x, f.z - p.z]).filter(c => Math.hypot(...c) < p.r + 60);   // 近くのたき火

// 早い順に取り出せる列
function queue() {
  const heap = [], swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  return {
    get size() { return heap.length; },
    push(o) { let i = heap.push(o) - 1; while (i) { const up = (i - 1) >> 1; if (heap[up].t <= heap[i].t) break; swap(i, up); i = up; } },
    pop() {
      const top = heap[0], last = heap.pop(); if (!heap.length) return top; heap[0] = last;
      for (let i = 0, c = 1; c < heap.length; c = i * 2 + 1) { if (c + 1 < heap.length && heap[c + 1].t < heap[c].t) c++; if (heap[i].t <= heap[c].t) break; swap(i, c); i = c; }
      return top;
    }
  };
}
// 樋の火の先 [{ n 低い所の番号, t 入れた秒, k 入れた所, dir 向き, end 止まる秒, hits 通る皿と、その秒 [[皿, 秒]] }]。run：低い所ごとの、火を入れた秒か null
const tracks = (rail, run) => {
  const S = rail.sec, l = run.flatMap((t, n) => t == null ? [] : [{ n, t, k: rail.low[n] }]), all = [[0, rail.to[0]], ...(rail.on || []), [1, rail.to[1]]].filter(([, i]) => i != null);
  return l.flatMap((o, i) => [-1, 1].map(dir => {
    const e = l[i + dir], apart = e && Math.abs(e.k - o.k) * S, end = e && Math.abs(o.t - e.t) < apart ? (apart + o.t + e.t) / 2 : o.t + (dir < 0 ? o.k : 1 - o.k) * S;
    return { ...o, dir, end, hits: all.filter(([k]) => (k - o.k) * dir >= 0).map(([k, i]) => [i, o.t + Math.abs(k - o.k) * S]).filter(([, t]) => t <= end + 1e-6) };
  })).filter(o => o.end > o.t + 1e-6);
};
const DRY = 5, ends = l => Math.max(0, ...l.map(o => o.end));                          // DRY：火が全部止まってから、油がもどるまでの秒
const ready = (rail, l, u, k) => ends(l) + DRY <= u || !l.some(o => (k - o.k) * o.dir >= 0 && Math.abs(k - o.k) * rail.sec <= Math.min(u, o.end) - o.t);   // 樋の k に、いま火がつくか
const kindle = (rail, run, u, n) => { const old = run && ends(tracks(rail, run)) + DRY > u ? run : rail.low.map(() => null); return old.map((t, i) => i === n ? u : t); };   // 低い所 n に、秒 u に火を入れたあとの run
/* 解き手（1 人・風のない盤）：時間の早い順に、できる事を全部ひろげる。ban の考えは使わない。返り値 { t, plan }（解けなければ null）
   場所 pts：{ kind 種類, i その中の番号, c }。様子 s：{ t 秒, at 場所, rem 手の火, off 皿の消える秒, out 穴からふき出す火の消える秒, go 炉に火がついた, run 樋の低い所ごとの、火を入れた秒, calm 元火の皿が、まだへり始めていない, pot 火ばちの場所（−1 は手）, po 火ばちの消える秒, left あと何手 } */
function search(p, st, { pace = 1, ban = [], extra = 0, hand = HAND, acts = 8, tmax = 160, limit = 500000 } = {}) {
  const no = v => ban.includes(v), pts = [], put = (kind, l = []) => l.forEach((c, i) => pts.push({ kind, i, c, n: pts.length, ...at(p, c) })), rail = st.rail, way = rail && road(rail.path), burn = i => BURN[st.at[i][2]];
  put('src', st.src); put('dish', st.at); put('hole', st.hole); if (st.cold) put('cold', [st.cold]); if (st.pot || st.cold) put('camp', camps(p)); if (st.man) put('man', [st.man]); if (st.pot) put('pot', [st.pot]);
  put('rail', rail?.low.map(way.at));
  const P = pts.findIndex(o => o.kind === 'pot'), M = pts.findIndex(o => o.kind === 'man'), full = st.pot && BURN[st.pot[2]];
  const walk = (a, b) => leg(a, b, pace).sec * 0.98 + extra, legs = pts.map(a => pts.map(b => a === b ? 0 : walk(a, b))), hops = new Map();
  const hop = k => { const n = Math.round(k * 60); if (!hops.has(n)) { const c = at(p, way.at(n / 60)); hops.set(n, pts.map(o => walk(c, o))); } return hops.get(n); };   // 樋の k の所から、それぞれの場所へ
  const comes = r => r ? tracks(rail, r).flatMap(o => o.hits) : [];   // 走る火が着く [皿, 秒]
  const after = (s, u) => { const off = [...s.off]; for (const [i, t] of comes(s.run)) if (t <= u) off[i] = Math.max(off[i], t + burn(i)); return off; };
  const line = queue(), seen = new Map(), fine = st.pot ? 0.5 : rail || st.hole ? 1 : 2, whole = s => s.off.every(v => v > s.t) && (!st.man || (s.at === M && s.rem > 0 && !no('man'))) && !(no('last') && s.off.every((v, i) => v - burn(i) <= s.off[st.root] - burn(st.root))) && (!st.pot || (s.pot === P && s.po > s.t)) && (!st.cold || s.go);
  const push = (s, more, say) => { const o = { ...s, ...more, from: s, say }; if (more.t > s.t && !more.off) o.off = after(s, o.t); o.win = whole(o); line.push(o); };
  const start = st.pot ? P : pts.findIndex(o => st.root != null ? o.kind === 'dish' && o.i === st.root : o.kind === (st.src.length ? 'src' : 'cold'));
  push({}, { t: 0, at: start, rem: st.pot || st.cold ? 0 : hand, off: st.at.map(() => 0), out: [0, 0, 0], go: false, run: null, calm: st.root != null, pot: st.pot ? P : null, po: 0, left: acts }, '');
  for (let n = 0; line.size; n++) {
    const s = line.pop(), { at: i, t } = s, o = pts[i]; if (t > tmax) return null; if (n > limit) return { t: 1e9, plan: ['時間切れ'] };
    if (s.win) { const plan = []; for (let q = s; q?.from; q = q.from) if (q.say) plan.unshift(q.say); return { t, plan }; }
    const round = v => Math.max(0, Math.round(v * fine)), key = [i, s.pot, +s.go, round(s.rem), round(s.po - t), ...s.off.map(v => round(v - t)), ...s.out.map(v => round(v - t)), +s.calm, ...(s.run || []).map(e => e == null ? '-' : round(t - e))].join();
    if (seen.get(key) >= s.left) continue; seen.set(key, s.left);
    const hold = s.pot === -1, bare = i => !st.at[i][3], cap = o => o.kind === 'camp' ? CAMP + hand - HAND : hand, l = s.run ? tracks(rail, s.run) : [], end = ends(l), warm = (i, u) => s.off[i] > u || (s.calm && i === st.root);
    const flame = (o, u) => o.kind === 'src' || (o.kind === 'camp' && !no('camp')) || (o.kind === 'cold' && s.go) || (o.kind === 'hole' && o.i < 3 && !no('back') && s.out[o.i] > u)
      || (!no('step') && ((o.kind === 'dish' && bare(o.i) && warm(o.i, u)) || (!hold && s.pot === o.n && s.po > u)));
    for (const [, u] of comes(s.run)) if (u > t) push(s, { t: u + 0.05, rem: s.rem > 0 && flame(o, u) ? cap(o) : Math.max(0, s.rem - (u - t)) }, `火が着く(${u.toFixed(0)})`);
    if (s.left > 0) {
      const act = (more, say) => push(s, { left: s.left - 1, t: t + 0.35, ...more }, `${say}(${t.toFixed(0)})`), hot = hold ? s.po > t : s.rem > 0, light = j => { const off = after(s, t + 0.35); if (s.calm) off[st.root] = t + 0.35 + burn(st.root); off[j] = t + 0.35 + burn(j); return off; };
      if (hot && o.kind === 'dish' && bare(o.i) && s.off[o.i] - t < burn(o.i) - 2 && !(no('again') && s.off[o.i] > 0) && !(o.i === st.root && (s.calm || no('root')))) {
        const j = st.hole?.findIndex(h => h[2] === o.i) ?? -1, out = [...s.out]; if (j >= 0 && j < 3) out[j] = t + 0.35 + burn(o.i); act({ off: light(o.i), out, calm: false, rem: hold ? 0 : no('step') ? s.rem : hand, ...(o.i === st.root && no('leave') && { left: 0 }) }, `皿${o.i + 1}`);
      }
      if (hot && o.kind === 'hole' && !no('hole') && (!(s.out[o.i] > t) || (!no('feed') && s.off[o.c[2]] - t < burn(o.c[2]) - 2))) act({ off: light(o.c[2]), rem: s.out[o.i] > t ? hand : 0 }, `穴${o.i + 1}`);
      if (hot && o.kind === 'cold' && !s.go) act({ go: true }, '炉');
      if (hot && o.kind === 'rail' && (t >= end || !no('two')) && !(no('pair') && o.i === st.way[1].k && s.run?.[st.way[0].k] != null) && ready(rail, l, t + 0.35, rail.low[o.i]))
        act({ run: kindle(rail, s.run, t + 0.35, o.i), rem: no('ride') ? hand + 1.5 : hand }, `樋 ${o.i + 1}`);   // 入れた火のそばにいるので、手の火は満タンにもどる
      if (st.pot && !no('pot')) {
        const less = s.po - t < full - 3; if (hold) { if (less && flame(o, t)) act({ po: t + 0.35 + full }, '火ばちに火'); if (i !== P || !no('early') || (s.off.every(v => v > t + 0.4) && (!st.cold || s.go))) act({ pot: i }, i === P ? '台におく' : 'おく'); }
        else if (s.pot === i) { act({ pot: -1, rem: 0 }, '持つ'); if (less && s.rem > 0) act({ po: t + 0.35 + full }, '火ばちに火'); }
      }
      if (!hold && flame(o, t) && s.rem < cap(o) - 0.5) push(s, { t: t + (s.rem > 0 ? 0 : 0.4), rem: cap(o) }, s.rem > 0 ? '' : '火をもらう');
      if (!hold && !no('fly')) pts.forEach(o => { if (o.kind === 'camp') push(s, { t: t + (s.rem > 0 ? HAND + 1 : 0) + 1.2, at: o.n, rem: 0 }, `飛ぶ(${t.toFixed(0)})`); });   // 手の火は、火のそばでは消えない：はなれて、消えるまで待つ
      if ((rail || st.hole || st.root != null) && s.rem > 0 && flame(o, t + 3)) push(s, { t: t + 3, rem: cap(o) }, 'まつ');
      if (t < end && !no('ride') && !no('par')) for (const { t: from, k, dir, end: last } of l) {   // 走る火に追いついて、ついて行き、とちゅうではなれる
        const spot = u => k + dir * (u - from) / rail.sec; let u = Math.max(t, from + 0.1); while (u < last && u < t + hop(spot(u))[i]) u++;
        if (s.rem > u - t || !no('free')) for (; u < last; u += 2) hop(spot(u)).forEach((dt, j) => { if (dt < hand && (pts[j].kind === 'rail' || (pts[j].kind === 'dish' && bare(pts[j].i)))) push(s, { t: u + dt, at: j, rem: hand - dt }, `走る火(${(u - from).toFixed(0)}${dir < 0 ? '左' : '右'})`); });
      }
    }
    if (t < end && no('par')) { push(s, { t: end + 0.05, rem: 0 }, ''); continue; }
    legs[i].forEach((dt, j) => {                                                      // 歩く。火がなくなるなら、火か火ばちのある所へだけ（穴の前では、火が出るのを待てる）
      const u = t + dt, rem = Math.max(0, s.rem - dt), to = pts[j]; if (j === i || (to.kind === 'rail' && u < end && no('two')) || (to.kind === 'dish' && !hold && st.at[to.i][3])) return; if (hold || rem || s.pot === j || (flame(to, u) && (!no('free') || to.kind !== 'dish'))) push(s, { t: u, at: j, rem }, '');
    });
  }
  return null;
}
/* 風の中を、火を持って行ける所：0.5 秒ずつ、行ける所をひろげる。from の火から時刻 t0（秒）に出る。tail false：追い風に気づかない。to(c) のこりの火の秒（0 なら行けない）／path(c) 道 */
function reach(p, st, from, t0, { pace = 1, sec = HAND, tail = true } = {}) {
  const step = WALK * pace / 2, turn = Array.from({ length: 16 }, (_, a) => [Math.cos(a * Math.PI / 8), Math.sin(a * Math.PI / 8)]), best = new Map();
  const cell = c => Math.round(c[0] / 0.7) * 1000 + Math.round(c[1] / 0.7), rem = (m, i) => m.get(i)?.[2] ?? 0;
  const wall = (x, z) => st.wind.wall.some(c => Math.abs(x - c[0]) < LEE.half + 0.42 && Math.abs(z - c[1]) < 0.72);
  let list = turn.map(([x, z]) => [from[0] + x * REACH, from[1] + z * REACH, sec]).filter(c => !wall(...c));
  for (let n = 0; n < sec * 2 && list.length; n++) {
    const next = new Map(); for (const c of list) for (const [ux, uz] of [...turn, [0, 0]]) {
      const go = f => [c[0] + ux * step * f, c[1] + uz * step * f], [X, Z] = go(1), v = tail ? step * 2 : 0;
      if (Math.abs(X) > 34 || Math.abs(Z) > 46 || w.normalAt(p.x + X, p.z + Z)[1] < 0.75 || [1 / 3, 2 / 3, 1].some(f => wall(...go(f)))) continue;
      const blown = [0.25, 0.75].filter(f => { const [x, z] = go(f); return exposed(p, st, (t0 + (n + f) / 2) * 10, p.x + x, p.z + z, ux * v, uz * v); }).length / 2;
      const r = c[2] - (1 + blown * (GUST - 1)) / 2, i = cell([X, Z]); if (r > 0 && rem(next, i) < r && rem(best, i) < r + (st.wind.turn ? 0.01 * n : 0)) next.set(i, [X, Z, r, c]);
    }
    list = [...next.values()]; for (const c of list) if (rem(best, cell(c)) < c[2]) best.set(cell(c), c);
  }
  const last = (c, r) => [...best.values()].filter(b => gap(b, c) < r).reduce((a, b) => b[2] > (a?.[2] ?? 0) ? b : a, null);
  const thin = l => {                                                                 // まっすぐな所の点をはぶく
    if (l.length < 3) return l; const [a, b] = [l[0], l.at(-1)], L = gap(a, b) || 1, off = l.map(c => Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L);
    const i = off.indexOf(Math.max(...off)); return off[i] < 0.45 ? [a, b] : [...thin(l.slice(0, i + 1)), ...thin(l.slice(i)).slice(1)];
  };
  return { to: c => last(c, REACH)?.[2] || 0, path(c) { const l = []; for (let q = last(c, 1.6); q; q = q[3]) l.unshift([r1(q[0]), r1(q[1])]); return thin(l); } };
}
const handOf = (st, c) => st.src.includes(c) && c[2] || HAND;                          // c でもらった火がもつ秒
const only1 = (st, k) => ({ ...st, rail: { ...st.rail, low: [k] } });                  // 火を入れられる所が、k だけの盤
// 考え ban を知らない人が、いちばん速く歩いて解けるか（1 人の盤 st）
function solvable(p, st, ban) {
  if (ban === 'feed') { const l = st.at.slice(1).map(c => at(p, c)); return l.some((a, i) => l.some((b, j) => i < j && leg(a, b).sec < BURN[0] + 0.2)); }   // 6 ④：小さい皿のある 3 か所は、どの 2 つも、15 秒では行き来できない
  if (ban === 'near') {                                                               // 0 ①：近い皿から順に、1 回ずつ
    let me = at(p, st.src[0]), t = 0; const left = new Set(st.at), off = []; while (left.size) { const d = [...left].reduce((a, b) => near(at(p, b), me) < near(at(p, a), me) ? b : a); left.delete(d); t += leg(me, at(p, d)).sec; me = at(p, d); off.push(t + BURN[d[2]]); } return off.every(v => v > t - 2);
  }
  if (ban === 'mid') {                                                                // 3 ③：いつも、元火にいちばん近い所で入れる人
    const far = k => gap(road(st.rail.path).at(k), st.src[0]); return !!search(p, only1(st, st.rail.low.reduce((a, k) => far(k) < far(a) ? k : a)), { acts: 5, tmax: 80 });
  }
  if (!st.wind) return ban === 'order' ? orders(p, st) > 0.2 : !!search(p, st, { ban: [ban], acts: st.pot ? 9 : ban === 'pair' ? 6 : st.rail ? 4 : 7, tmax: st.rail ? 80 : 85, limit: 2e6 });
  const { to, wall } = st.wind, one = (to, wall) => ({ ...st, wind: { to, wall } }), all = (b, o) => {   // どの皿にも、元火か、もうついた皿から行けるか
    const from = [...st.src], left = new Set(st.at); for (const f of from) { const r = reach(p, b, f, 0, { ...o, sec: handOf(st, f) }); for (const d of left) if (r.to(d) > 0) { left.delete(d); from.push(d); } } return !left.size;
  };
  return ban === 'lee' ? all(one(to, [])) : ban === 'tail' ? all(st, { tail: false }) : [to, to.map(v => -v)].some(d => all(one(d, wall)));
}
const perms = l => l.length < 2 ? [l] : l.flatMap((v, i) => perms(l.filter((_, k) => k !== i)).map(r => [v, ...r]));
// 向こうの大きさを知らずに、元火の側の穴を順に 1 回ずつ試した時、そろう順番の割合
function orders(p, st) {
  const l = st.hole.filter(h => gap(h, st.src[0]) < 40), go = l.map(h => leg(at(p, st.src[0]), at(p, h)).sec), all = perms(l.map((_, i) => i));
  return all.filter(o => {
    let t = 0, end = 0; const off = o.map(j => { end = t + go[j] + 0.35; t = end + go[j] + 0.4; return end + BURN[st.at[l[j][2]][2]]; }); return off.every(v => v > end);
  }).length / all.length;
}

// ── 本物の体で、way を順にする。返り値 { ok, sec 全部, T 1 手ごとに済んだ秒 } ──
const only = (id, s, st, run) => {                                                    // s 段だけの盤にして、run をする
  const keep = BOARD.relay[id]; BOARD.relay[id] = Array.from({ length: s + 1 }, (_, i) => i < s ? { src: [], at: [], way: [] } : st); try { return run(); } finally { BOARD.relay[id] = keep; }
};
const begin = (p, s) => { p.v = [s, 0, ...k.begin(p, s)]; };
// pal：仲間がそばにいる盤で、手つだわずに立っている
const script = (id, s, st, pace, dt = 1 / 30, pal = false) => only(id, s, st, () => {
  const p0 = SITES[id], a = bot({ x: p0.x + 0.6, z: p0.z - 6 }, { dt, base: st.way.some(m => m.fly) ? { fires: FIRES.map((_, i) => i).filter(i => near(FIRES[i], at(p0, st.out[0])) < 1) } : {} }), p = a.p(id), T = [], over = () => a.q.solved(id); let from = null; a.pace = pace; begin(p, s);
  if (pal) a.friends = [{ x: p0.x, z: p0.z + 60, load: 0 }]; a.tick();
  for (const m of board(st, true).way) { if (over()) break; const v = p.v; try { perform(a, p, m); } catch { return { ok: false }; } if (p.v !== v) from ??= a.t; T.push(r1(a.t - from)); }
  for (const e = a.t + 30; !over() && a.t < e;) a.tick(); return { ok: over(), sec: r1(a.t - from), T };
});
// 2 人で、duo のとおりに。返り値は秒（解けなければ null）
const twice = (id, s, st, pace) => only(id, s, st, () => {
  const p0 = SITES[id], r = room({ seed: 5, dt: 1 / 30 }), a = r.join({ x: p0.x + 0.6, z: p0.z - 6 }), b = r.join({ x: p0.x - 1.5, z: p0.z - 6 }), p = a.p(id); a.pace = b.pace = pace; for (const c of [a, b]) begin(c.p(id), s);
  a.tick(); const t = a.t; try { duo(a, b, p); a.wait(0.5); } catch (e) { if (e.name !== 'AssertionError') throw e; return null; } return a.q.solved(id) ? r1(a.t - t) : null;
});
// 仲間がそばにいる盤 st を、1 人だけで解けるか
function single(id, s, st) {
  const p = SITES[id]; if (!st.wind) return !!search(p, st); if (!st.wind.turn) return reach(p, st, st.src[0], 0).to(st.at[0]) > 0;   // 5 ①：1 人の手の火で、とどくか
  // 5 ③：いちばんよい時をえらんで（0.5 秒きざみ）、まっすぐ走る
  return only(id, s, st, () => Array.from({ length: st.wind.turn * 4 }, (_, i) => i / 2).some(t => {
    const src = at(p, st.src[0]), to = at(p, st.at[0]), a = bot({ x: src.x, z: src.z + 1.5 }, { dt: 1 / 30 }), { q } = a; a.friends = [{ x: p.x, z: p.z + 60, load: 0 }]; begin(a.p(id), s); a.wait(st.wind.turn * 2 + t); q.torch = q.full = handOf(st, st.src[0]); a.walk(to, 1.5, 20); return q.torch > 0;
  }));
}
// 通る点をなめらかにつないだ樋の道（2.2 m おき）
function smooth(pts) {
  const out = []; for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]], n = Math.max(1, Math.round(gap(b, c) / 2.2));
    for (let j = 0; j < n; j++) {
      const t = j / n, f = e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3); out.push([r1(f(0)), r1(f(1))]);
    }
  }
  return [...out, pts.at(-1).slice(0, 2)];
}
// 置ける所か：ほかの謎・岩・急な坂・まん中の柱をよけ、木の枝にもかくれない
const bushes = Array.from({ length: w.trees.length / 5 }, (_, i) => [w.trees[i * 5], w.trees[i * 5 + 2], w.trees[i * 5 + 3] * 1.6 + 0.9]);
const open = (p, [x, z], r) => vacant(p.x + x, p.z + z, r, p.id) && Math.hypot(x, z) > (r > 1 ? 5.5 : 4.4) && bushes.every(([a, b, c]) => Math.hypot(a - p.x - x, b - p.z - z) > c);
function clear(p, st) {
  const free = ([x, z]) => Math.hypot(x, z) > 4.4 && w.hits(p.x + x, p.z + z).every(([a, b, r]) => Math.hypot(a - p.x - x, b - p.z - z) > r + 0.45)
    && bushes.every(([a, b, c]) => Math.hypot(a - p.x - x, b - p.z - z) > c - 0.6);   // 樋の通り道
  const far = [...st.at, ...(st.hole || []), ...(st.pot ? [st.pot] : []), ...(st.cold ? [st.cold] : []), ...(st.man ? [st.man] : []), ...st.src];
  return st.at.every((c, i) => i === st.root || open(p, c, st.hut ? 1.9 : 1.2)) && [...st.src, ...(st.cold ? [st.cold] : [])].every(c => !Math.hypot(...c) || open(p, c, 1.2))
    && [...(st.wind?.wall || []), ...(st.pot ? [st.pot] : []), ...(st.man ? [st.man] : [])].every(c => open(p, c, 1)) && (st.hole || []).every(h => open(p, h, 0.9)) && (!st.rail || (open(p, st.rail.path[0], 0.7) && st.rail.path.every(free)))
    && far.every((a, i) => far.every((b, j) => i >= j || gap(a, b) > (st.hut && i < st.at.length ? 4 : 2.6)));
}
// ── 2 人で解く ──
/* b が a の風上をいっしょに歩いて、a を to のそばまで通す。風の向きが変わったら、b は反対がわへ回る。b が風上に来るまで、a はゆっくり歩く */
function escort(a, b, p, to) {
  const st = p.st[p.v[0]], own = b.drift, blow = () => wind(st.wind, a.q.clock); b.drift = () => {
    const o = blow(), x = a.me.x - o.x * 1.2 + a.me.hvx * 0.2 - b.me.x, z = a.me.z - o.z * 1.2 + a.me.hvz * 0.2 - b.me.z, d = Math.max(0.4, Math.hypot(x, z)); b.step(x / d, z / d);
  };
  const safe = () => { const o = blow(); return (a.me.x - b.me.x) * o.x + (a.me.z - b.me.z) * o.z > 0.4; };
  for (const e = a.t + 3; !safe() && a.t < e;) a.tick(); if (!(a.q.torch > 0)) a.act('火をもらう');
  for (const e = a.t + 20; near(to, a.me) > 1.5;) { assert(a.t < e, '着かない'); const d = near(to, a.me), v = safe() ? 0.85 : 0.3; a.tick((to.x - a.me.x) / d * v, (to.z - a.me.z) / d * v); } b.drift = own;
}
function duo(a, b, p) {
  const st = p.st[p.v[0]], idle = () => { for (const e = a.t + 90; !b.idle;) { assert(a.t < e, '仲間が着かない'); a.tick(); } }, c = o => at(p, o), S0 = c(st.src[0]), dish = st.at.map(c), hole = (st.hole || []).map(c), tell = (...l) => b.send(l.map(([to, stop, label]) => ({ to, stop, label })));
  if (st.wind) { tell([c([2, 0]), 3]); idle(); }                                      // がけの上にいたら、先に谷へおりる
  if (st.wind?.turn || (st.wind && !st.solo)) {                                       // 5 ②③：b が風よけになって、いっしょに歩く
    tell([S0, 2.2]); a.go(S0, 1.5); idle(); a.act('火をもらう'); dish.forEach((d, i) => { if (i && !(a.q.torch > 0)) a.act('火をもらう'); escort(a, b, p, d); a.act('火をうつす'); });
  } else if (st.wind) {                                                               // 5 ①：b が、かげの道の、まん中あたりで待つ。a が着いたら、火をわたす
    const v = [st.src[0], ...st.way[0].v], sum = v.map((_, i) => v.slice(1, i + 1).reduce((l, o, j) => l + gap(o, v[j]), 0)), n = sum.findIndex(l => l > sum.at(-1) * 0.45), side = l => l.map(o => [c(o), 0.4]);
    a.go(S0, 1.5); tell(...side(v.slice(1, n + 1))); idle(); a.act('火をもらう'); for (const o of v.slice(1, n)) a.go(c(o), 0.4); a.go(b.me, 1.3); tell([a.me, 1.9, '火をもらう'], ...side(v.slice(n + 1)), [dish[0], 1.5, '火をうつす']); idle(); a.wait(0.5);
  } else if (st.at.length < 3) st.way.forEach(m => perform(a, p, m));                 // 6 ①
  else if (st.at[0][3]) {                                                             // 6 ②：a は大きい皿の穴から。b は、戸のあいた家で火をもらって、こちらがわの穴に入れる
    const mine = st.hole.map((h, i) => i).filter(i => near(hole[i], S0) < 40).sort((x, y) => st.at[st.hole[y][2]][2] - st.at[st.hole[x][2]][2]), his = st.hole.findIndex((_, i) => !mine.includes(i)),
      fire = dish[st.at.findIndex((d, i) => !d[3] && near(dish[i], S0) > 40)];
    tell([fire, 1.6]); idle(); for (const [n, r] of mine.entries()) { if (n === mine.length - 1) a.wait(0.6), tell([fire, 1.5, '火をもらう'], [hole[his], 1.4, '火を入れる']); perform(a, p, { r, g: S }); } idle();
  } else if (st.at.length > 3) {
    /* 6 ④：b が向こうの 2 つの家をつけ、a が奥の穴に着くまで番をする。それから b は、はじめの所へもどって、穴と、そばの家に。その間 a は、奥の家には手で、b がはなれた家には穴から、つぎたす */
    const own = b.drift, s = p.v[0], sec = (i, u = a) => (u.p(p.id).v[2 + i] - u.q.clock) / 10, on = () => p.v[0] === s && !a.q.solved(p.id), feed = (i, label, to) => { a.go(to, 1.5); if (a.q.aim(a.me)?.label === label) a.act(label); };
    tell([dish[0], 1.6]); idle(); perform(a, p, { r: 0, g: S }); a.wait(0.4); tell([dish[0], 1.5, '火をもらう'], [dish[1], 1.5, '火をうつす']);
    b.drift = () => { if (b.idle && b.q.torch > 0 && sec(1, b) < 7) tell([dish[1], 1.6, '火をうつす']); own(); }; a.go(hole[1], 1.5); idle(); while (sec(1) < 6) a.tick(); a.act('火をもらう'); b.drift = own; feed(2, '火をうつす', dish[2]);
    tell([S0, 1.6]); for (const e = a.t + 80; on() && a.t < e; a.tick()) {
      if (b.idle && near(b.me, S0) < 2) tell([S0, 1.6, ...(b.q.torch > 0 ? [] : ['火をもらう'])], [hole[0], 1.5, '火を入れる'], [S0, 1.6, '火をもらう'], [dish[3], 1.5, '火をうつす'], [S0, 1.7]);
      if (!(a.q.torch > 0)) feed(2, '火をもらう', dish[2]); else if (sec(2) < 9) feed(2, '火をうつす', dish[2]); else if (sec(1) < 6) feed(1, '火を入れる', hole[1]);
    }
  } else {                                                                            // 6 ③：a が奥の穴へ歩く間、b は家の火につぎたして待つ。着いたら、となりの家につける
    tell([dish[0], 1.6]); idle(); perform(a, p, { r: 0, g: S }); a.wait(0.4); tell([dish[0], 1.5, '火をもらう']); const own = b.drift, left = i => (b.p(p.id).v[2 + i] - b.q.clock) / 10;
    b.drift = () => { if (b.idle && left(0) < 6) tell([dish[0], 1.6, '火をうつす']); own(); }; a.go(hole[1], 1.5); idle(); b.drift = own;
    tell([dish[1], 1.5, '火をうつす'], [dish[0], 1.5, '火をうつす']); while (!a.q.flames.some(f => near(f, hole[1]) < 0.1)) a.tick(); a.act('火をもらう'); a.go(dish[2], 1.5); a.act('火をうつす'); idle();
  }
  a.tick();
}

// ── 考えずに遊ぶ：場所から場所へ、いつもの速さでまっすぐ歩く（1 つの事に 1.2 秒）。pick(できる事, 様子) が選ぶ。1 人の時の盤で ──
function toy(whole, id, rnd, pick) {
  const st = board(whole, true), p = SITES[id], c = v => at(p, v), camp = camps(p).map(c), { rail } = st, track = rail && road(rail.path), root = st.root ?? -1, full = st.pot && BURN[st.pot[2]], home = st.pot && c(st.pot), t0 = rnd() * 28;
  const q = { t: t0, me: { x: p.x, z: p.z - 6 }, rem: 0, off: st.at.map(() => 0), out: [0, 0, 0], go: false, run: null, calm: root >= 0, pot: st.pot && 'home', po: 0 };
  const lies = () => q.pot === 'home' ? home : q.pot, hot = () => q.pot === 'hand' ? q.po > q.t : q.rem > 0, bare = i => !st.at[i][3], fires = () => q.run ? tracks(rail, q.run) : [], burns = i => q.off[i] > q.t || (q.calm && i === root);
  const comes = () => fires().flatMap(o => o.hits);
  const runner = () => fires().filter(o => o.end > q.t).map(o => c(track.at(o.k + o.dir * (q.t - o.t) / rail.sec)));
  const light = i => { if (q.calm) { q.off[root] = q.t + BURN[st.at[root][2]]; q.calm = false; } q.off[i] = q.t + BURN[st.at[i][2]]; };   // 元火の皿は、はじめの皿がついた時から、へりはじめる
  const flames = () => [...st.src.map(c), ...(q.go && st.cold ? [c(st.cold)] : []), ...st.at.filter((d, i) => bare(i) && burns(i)).map(c), ...(st.hole || []).filter((_, j) => q.out[j] > q.t).map(c), ...camp, ...(q.pot && q.pot !== 'hand' && q.po > q.t ? [lies()] : [])];
  const warm = (o, r) => flames().some(f => near(f, o) < r), won = () => q.off.every(o => o > q.t) && (!st.man || (q.rem > 0 && near(q.me, c(st.man)) < 0.5)) && (!st.pot || (q.pot === 'home' && q.po > q.t)) && (!st.cold || q.go); let done = false;
  // dt 秒すぎる。burn：手の火がへる秒
  const pass = (dt, burn) => {
    for (const [i, t] of comes()) if (t > q.t && t <= q.t + dt) { q.off[i] = t + BURN[st.at[i][2]]; done ||= !st.man && q.off.every(o => o > t); }
    q.t += dt; if (q.rem > 0) { q.rem = Math.max(0, q.rem - burn); if (warm(q.me, REACH) && (q.rem || !burn)) q.rem = HAND; } if (q.run && q.t > ends(fires()) + DRY) q.run = null; if (root >= 0 && q.off.every(o => o < q.t - 2.5)) q.calm = true;
  };
  const go = to => { const l = leg(q.me, to, 1, p, st, q.t); q.me = { x: to.x, z: to.z }; pass(l.sec, l.burn); }, stay = sec => pass(sec, warm(q.me, REACH) ? 0 : sec);
  const acts = () => {
    const l = [], add = (kind, to, does) => l.push({ kind, to, run() { go(to); does?.(); } }), hand = q.pot === 'hand'; l.push({ kind: 'wait', to: q.me, run: () => stay(5) });
    if (!hand && !(q.rem > 0)) for (const f of flames()) add('fire', f, () => { if (warm(f, 0.1)) q.rem = HAND; });
    if (!hand && !(q.rem > 0) && st.out) l.push({ kind: 'fly', to: c(st.out[0]), run() { const o = c(st.out[0]); q.me = { x: o.x + 1.5, z: o.z - 3 }; pass(3, 0); } });
    if (st.man) add('man', c(st.man));
    if (hot()) {
      st.at.forEach((d, i) => { if (bare(i) && !(q.calm && i === root)) add('lit', c(d), () => { if (!hot()) return; light(i); const j = st.hole?.findIndex(h => h[2] === i) ?? -1; if (j >= 0 && j < 3) q.out[j] = q.off[i]; if (!hand) q.rem = HAND; }); });
      if (st.cold && !q.go) add('hearth', c(st.cold), () => { if (hot()) q.go = true; });
      (st.hole || []).forEach((h, j) => add('hole', c(h), () => { if (hot()) { q.off[h[2]] = q.t + BURN[st.at[h[2]][2]]; if (!(q.out[j] > q.t)) q.rem = 0; } }));
      rail?.low.forEach((k, n) => { const can = () => ready(rail, fires(), q.t, k); if (can()) add('run', c(track.at(k)), () => { if (hot() && can()) q.run = kindle(rail, q.run, q.t, n); }); });
    }
    if (hand) { for (const f of flames()) add('fill', f, () => { q.po = q.t + full; }); add('home', home, () => { q.pot = 'home'; }); add('put', q.me, () => { q.pot = { ...q.me }; }); }
    else if (st.pot) { add('take', lies(), () => { q.pot = 'hand'; q.rem = 0; }); if (q.rem > 0) add('pot', lies(), () => { if (q.rem > 0) q.po = q.t + full; }); }
    runner().forEach((f, i) => l.push({ kind: 'ride', to: f, run() { go(runner()[i] || f); for (const e = q.t + 5; q.t < e && runner()[i]; pass(0.5, 0)) { q.me = runner()[i]; q.rem = HAND; } } }));
    for (const [x, z] of st.wind?.wall || []) add('lee', c([x + st.wind.to[0] * 2.5, z + st.wind.to[1] * 2.5])); return l;
  };
  for (let ops = 1; q.t - t0 < HORIZON; ops++) {
    const m = pick(acts(), q, c); if (!m) break; m.run(); if (done || won()) return { win: true, ops, sec: q.t - t0 }; stay(1.2); if (done || won()) return { win: true, ops, sec: q.t - t0 };
  }
  return { win: false, ops: 0, sec: HORIZON };
}
/* 前の段までのやり方：いちばん近い、消えている皿（か、まだの穴）へ。火がなければ、いちばん近い火をもらう。樋には、いちばん近い所で火を入れて、着くまで見ている。
   火ばちは、火を入れて、いちばん近い皿から順につけ、台へもどす。風の谷では、かげの道だけを通る（追い風と、風の変わり目は使わない）。盤の外のたき火（と、そこへ飛べる事）と、穴からふき出す火には、気づかない */
const stuck = new WeakMap();
function greedy(whole, id) {
  const st = board(whole, true); if (st.wind && !stuck.has(st)) stuck.set(st, !solvable(SITES[id], st, 'tail')); if (stuck.get(st)) return () => null; const used = new Set(), p = SITES[id], camp = [...camps(p), ...(st.hole || [])].map(c => at(p, c)); let step = 0;
  return (all, q, c) => {
    const l = all.filter(m => m.kind === 'hole' || (m.kind !== 'fly' && !camp.some(o => near(o, m.to) < 0.1)));
    const close = l => l.reduce((a, m) => !a || near(m.to, q.me) < near(a.to, q.me) ? m : a, null), pick = kind => close(l.filter(m => m.kind === kind)), lit = o => st.at.some((d, i) => near(c(d), o) < 0.1 && q.off[i] > q.t);
    const dark = l.filter(m => m.kind === 'lit' && !lit(m.to) && !(st.root != null && near(c(st.at[st.root]), m.to) < 0.1));   // 元火が皿だとは、気づかない
    if (q.run) return pick('wait');
    if (st.pot) {
      if (step === 2 && !dark.length) step = 3; if (step === 2) return close(dark); if (step > 4) step = 0; return pick(['take', 'fill', 'lit', 'fill', 'home'][step++]) || pick('wait');
    }
    if (!(q.rem > 0)) return pick('fire'); if (st.man && !dark.length) return pick('man'); const holes = l.filter(m => (m.kind === 'hole' || m.kind === 'run') && !used.has(m.to.x)), m = close([...dark, ...holes]); if (!m) { used.clear(); return pick('hole') || pick('run') || pick('lit'); }
    if (m.kind === 'hole' || m.kind === 'run') l.filter(o => o.kind === m.kind && (m.kind === 'run' || o === m)).forEach(o => used.add(o.to.x)); return m;
  };
}
// ── 文字での見え方 ──
const SIZE = ['小さい', '中くらいの', '大きい'], COAL = 5, wide = n => String.fromCharCode(0xff10 + n), RING = '①②③④', PANE = 'アイウエオカキクケコサシ',
  side = ([x, z]) => `${x < 0 ? '東' : '西'} ${Math.abs(x).toFixed(1)}・${z < 0 ? '南' : '北'} ${Math.abs(z).toFixed(1)}`;
const coals = (size, left) => { const n = BURN[size] / COAL; return left > 0 ? `燃えている（ふちの石 ${n} このうち、${Math.ceil(left / COAL)} こが光っている）` : `消えている（ふちの石は ${n} こ）`; };
const title = (v, i) => v.at[i].root ? '元火' : v.at[i].smoke == null ? `皿 ${i + 1}` : `雪の家 ${i + 1}`;
// 樋の低い所 [[西, 北], 進み]
const legs = ({ path, low }) => low.map(k => [road(path).at(k), k]);
// 走っている火 [[西, 北], 行き先]
const runners = v => (v.rail?.fires || []).map(({ k, dish }, i, l) => [road(v.rail.path).at(k), dish != null ? `皿 ${dish + 1} へ` : l.slice(0, i).some(o => o.dish == null) ? '反対がわから、もう 1 つの火へ' : 'もう 1 つの火へ']);
function picture(v) {
  const all = [...v.src, ...(v.cold ? [v.cold] : []), ...v.at.map(d => d.c), ...v.hole.map(r => r.c), ...(v.rail?.path || []), ...(v.pot ? [v.pot.stand] : []), ...(v.man ? [v.man.c] : []), ...(v.wind?.wall || [])],
    c = v.wind ? 2 : 4, X = Math.ceil(Math.max(...all.map(a => a[0])) / c) + 1, Z = Math.ceil(Math.max(...all.map(a => a[1])) / c) + 1,
    W = X - Math.floor(Math.min(...all.map(a => a[0])) / c) + 2, H = Z - Math.floor(Math.min(...all.map(a => a[1])) / c) + 2;
  const g = Array.from({ length: H }, () => Array(W).fill('・')), put = ([x, z], s, over = true) => {
    const a = X - Math.round(x / c), b = Z - Math.round(z / c); if (g[b]?.[a] && (over || g[b][a] === '・')) g[b][a] = s;
  };
  for (const q of v.rail?.path || []) put(q, '＋'); if (v.rail && !foot(v.rail)) legs(v.rail).forEach(([q], i) => put(q, PANE[i]));
  if (v.wind) for (const [x, z] of v.wind.wall) for (let l = 1; l < LEE.long; l += 1) for (const d of [-1, 0, 1]) put([x + v.wind.d[0] * l + Math.abs(v.wind.d[1]) * d, z + v.wind.d[1] * l + Math.abs(v.wind.d[0]) * d], '｜', false);
  v.wind?.wall.forEach(([x, z], i) => { for (const d of [1, -1, 0]) put([x + d, z], d ? '■' : PANE[i]); });
  put([0, 0], '柱', false); v.src.forEach(a => put(a, '火')); if (v.cold) put(v.cold, '炉'); v.hole.forEach((r, j) => put(r.c, RING[j])); if (foot(v.rail)) put(v.rail.path[0], '口');
  if (v.man) put(v.man.c, '石'); if (v.pot) { put(v.pot.stand, '台'); if (v.pot.c && !v.pot.home) put(v.pot.c, '鉢'); } v.at.forEach((d, i) => put(d.c, d.root ? '火' : wide(i + 1)));
  const say = [`数字は${v.at[0].smoke == null ? '皿' : '雪の家'}`, (v.src.length || v.at.some(d => d.root)) && '火は元火', v.cold && '炉は元火の炉', foot(v.rail) && '口は火口', v.rail && '＋は木の樋', v.rail && !foot(v.rail) && 'カタカナは樋の低い所', v.hole.length && '丸つきの数字は穴',
    v.wind?.wall.length && '■とカタカナは氷の板、｜は長い雪だまり', v.pot && '台は火ばちの台', v.man && '石は皿の割れた石の台'].filter(Boolean);
  return [...g.map(l => l.join(' ')), `（1 ますは ${c} m。上が北、右が東。${say.join('、')}）`].join('\n');
}
function text(v) {
  const l = [picture(v), '場所は、まん中の柱から']; v.src.forEach(c => l.push(`${c[2] ? '大きな' : ''}元火　石の輪の中　${side(c)}　同じいきおいで燃えている`)); if (v.cold) l.push(`元火の炉　${side(v.cold)}　雪がつもって、火がない`);
  v.at.forEach((d, i) => {
    const n = title(v, i), rock = d.stones ? `戸口の上に、石が ${d.stones} こ　` : d.stones === 0 ? '戸口の上に、石はない　' : '', far = d.size == null && d.stones === null;
    if (d.root) l.push(`元火　石の輪の中　${side(d.c)}　${d.calm ? '同じいきおいで燃えている。ふちに、雪がつもっている' : `ふちの雪は、とけている。${SIZE[d.size]}皿。${coals(d.size, d.left)}`}`);
    else if (d.smoke == null) l.push(`${n}　${SIZE[d.size]}皿　${side(d.c)}　${d.far ? '高い石の柱の上。手がとどかない　' : ''}${coals(d.size, d.left)}`);
    else l.push(`${n}　${side(d.c)}　${rock}${d.far ? '戸口は、氷でふさがっている' : '戸口があいている'}　屋根の${d.smoke ? '穴から、けむりが上がっている' : '穴に、けむりはない'}　${far ? '中も、戸口の上の石の数も、遠くて見えない' : `中：${d.size == null ? '遠くて見えない' : `${SIZE[d.size]}皿。${coals(d.size, d.left)}`}`}`);
  });
  if (v.man) l.push(`石の台　${side(v.man.c)}　鉄の皿は、割れて、台のわきに落ちている。のこった石の台は、ひざより低い。ふちの石は 3 こ（${v.man.left > 0 ? `${Math.ceil(v.man.left / COAL)} こが光っている` : v.man.call ? 'かすかに、またたいている' : 'どれも光っていない'}）`);
  const flag = [v.at.some(d => d.smoke == null && !d.far && !d.root) && '皿', v.cold && '炉', v.man && '石の台', v.pot && '火ばちの台', v.rail && !foot(v.rail) && '樋の低い所'].filter(Boolean); if (flag.length) l.push(`赤い布をむすんだ、目じるしの棒が立っている所：${flag.join('・')}`);
  v.hole.forEach((r, j) => l.push(`穴 ${j + 1}　${side(r.c)}　深くて暗い穴。${r.stones == null ? 'ふちに、高い石が立っているが、数は遠くて見えない' : `ふちに、高い石が ${r.stones} こ立っている`}${r.fire > 0 ? `　火がふき出している（いきおいは、皿なら、ふちの石 ${Math.ceil(r.fire / COAL)} こぶん）` : ''}`));
  if (foot(v.rail)) l.push(`火口　${side(v.rail.path[0])}　木の樋の、はじまり。樋は、人の背より高い木の足の上を通って、高い柱の皿までつづいている`);
  else if (v.rail) l.push('木の樋　高い柱の皿から、もう 1 つの高い柱の皿までつづいている。中には、黒い油。' + (v.rail.on.length ? `とちゅうで、高い柱の皿 ${v.rail.on[0][1] + 1} の上も通る。` : '') + 'ところどころ、ひざの高さまで下がっている', '樋の低い所　' + legs(v.rail).map(([c], i) => `${PANE[i]} ${side(c)}`).join('／'));
  if (v.rail) {
    const { rail } = v, dish = (k, i) => i == null ? [] : [[k, `皿 ${i + 1}`]], all = [...(foot(rail) ? [[0, '火口']] : [...dish(0, rail.to[0]), ...legs(rail).map(([, k], i) => [k, PANE[i]])]), ...rail.on.flatMap(([k, i]) => dish(k, i)), ...dish(1, rail.to[1])].sort((a, b) => a[0] - b[0]);
    l.push(`樋のわきに、皿のふちの石と同じ石が、同じ間かくで ${rail.stones.length} こ立っている。${all[0][1]} から数えて、${all.slice(1).map(([k, n]) => `${n} まで ${rail.stones.filter(e => e < k).length} こ`).join('・')}`);
  }
  const f = runners(v); if (f.length) l.push(`樋の上を、火が走っている。${f.map(([c, to], i) => `${to ? to + '走る火は、' : ''}いま ${side(c)}（${foot(v.rail) ? '火口' : `皿 ${v.rail.to[0] + 1}`} から数えて、石 ${v.rail.stones.filter(e => e < v.rail.fires[i].k).length} こぶんの所）`).join('／')}`);
  if (v.rail && (f.length || v.rail.dry > 0)) l.push(f.length ? '火が通ったあとの樋は、油が燃えて、灰色になっている' : '樋は灰色。黒い油が、もどってきている');
  if (v.pot) l.push(`火ばち　${SIZE[v.pot.size]}皿に、持ち手がついている　${v.pot.mine ? 'あなたの手にある' : v.pot.held ? '仲間が持っている' : v.pot.home ? '石の台の上' : side(v.pot.c)}　${coals(v.pot.size, v.pot.left)}`,
    `火ばちの台　${side(v.pot.stand)}　${v.pot.home ? '火ばちがのっている' : '空いている。まるいくぼみが見える'}`);
  if (v.wind) {
    const [x, z] = v.wind.d, no = v.wind.k < 0.3; l.push(`風：${no ? `${v.wind.ago < 2 ? '向きが変わるところで、いまは、ほとんど吹いていない' : '弱まって、やみかけている'}。皿の横の赤い布も、たれている` : `${z < -0.7 ? '北から南へ' : z > 0.7 ? '南から北へ' : x > 0 ? '東から西へ' : '西から東へ'}、${v.wind.k < 0.8 ? '弱く' : '強く'}吹いている`}${v.wind.ago == null ? '' : `（向きが変わってから、およそ ${Math.round(v.wind.ago)} 秒）`}　`
      + (v.wind.wall.length ? `あなたは、雪だまりの${v.wind.lee ? '中' : '外'}にいる` : 'まわりに、風をよける物はない'));
    if (v.wind.pal) l.push('いま、仲間の体が、風をさえぎっている。手の火は、まっすぐ立っている'); else if (v.wind.guard) l.push('いま、あなたの体が、仲間の手の火を、風からかくしている');
    if (v.wind.blow) l.push('手の火が、風にあおられて、見る間に小さくなっている'); if (v.wind.gone) l.push(`いま、手の火は、風に吹き消された${v.wind.slip ? '（仲間のかげから、はずれていた）' : ''}`);
  }
  if (v.spent) l.push('いま、手の火が、燃えつきた'); return l.join('\n');
}
// 盤の [西, 北] = c の、stop m までよる
function walkTo(a, p, c, stop) {
  const { me } = a, o = at(p, c), hut = a.q.view(p).at.find(d => d.smoke != null && !d.far && near(at(p, d.c), me) < HUT + 0.4);
  if (hut && near(at(p, hut.c), o) > 0.5) { const k = 1 + (HUT + 1.4) / Math.hypot(...hut.c); a.walk(at(p, hut.c.map(v => v * k)), 0.4, 5); }   // 雪の家の中にいたら、先に戸口から出る
  const L = near(o, me), on = k => ({ x: me.x + (o.x - me.x) * k, z: me.z + (o.z - me.z) * k }), wind = a.q.view(p).wind;
  // 風の谷では、板や岩にぶつからなければ、まっすぐ歩く（よけ道の曲がりかどで、風に横を向けないように）
  const free = ({ x, z }) => wind.wall.every(b => Math.abs(p.x + b[0] - x) > LEE.half + 0.35 || Math.abs(p.z + b[1] - z) > 0.65) && w.hits(x, z).every(([a, b, r]) => Math.hypot(x - a, z - b) > r + 0.35);
  if (wind && Array.from({ length: Math.ceil(L / 0.3) }, (_, i) => on(i * 0.3 / L)).every(free)) a.walk(o, stop, 30);
  try { a.go(o, stop); } catch (e) { if (e.name !== 'AssertionError') throw e; a.walk(o, stop, 1.5); a.go(o, stop); }   // 石にくっついて立っていると、道が見つからない：すこし動いてから、もう 1 度
}
const fail = say => Object.assign(new Error(say), { say });                           // 遊ぶ人に、できなかった理由を言う
const touch = (a, p, c, label, stop = 1.5, why = 'いっぱいに燃えていて、まだ、つぎたせない') => {
  walkTo(a, p, c, stop); if (label === '火をもらう' && a.q.torch > 0) return true; if (a.q.aim(a.me)?.label === label) { a.act(label); return true; }
  const v = a.q.view(p); if (/^火を/.test(label) && label !== '火をもらう' && !(a.q.torch > 0) && !(v.pot?.mine && v.pot.left > 0)) throw fail('手に、燃えている火がない'); if (label === '火をもらう') throw fail('着いた時には、そこに火はなかった'); if (/^火を/.test(label)) throw fail(why); return false;
};
function acts(v) {
  const l = [], add = (name, act) => l.push({ name, at: { x: 0, z: 0 }, act }), hand = v.pot?.mine, fire = (n, c) => add(n + (hand ? 'で、火ばちに火を入れる' : 'の火をもらう'), (a, p) => touch(a, p, c, hand ? '火ばちに火を入れる' : '火をもらう'));
  v.at.forEach((d, i) => {
    const n = title(v, i) + (d.root ? '' : ' '); if (!d.far) { if (!d.root || d.left < BURN[d.size] || v.at.some(o => !o.root && o.left > 0)) add(`${n}${d.smoke == null ? '' : 'の皿'}に火をうつす`, (a, p) => touch(a, p, d.c, '火をうつす')); if (d.left > 0 || d.smoke) fire(n, d.c); }
    add(`${n}のそばへ行く`, (a, p) => walkTo(a, p, d.c, d.smoke == null || !d.far ? 1.6 : 2.6));
  });
  v.src.forEach(c => { fire('元火', c); add('元火のそばへ行く', (a, p) => walkTo(a, p, c, 1.6)); });
  if (v.cold) { add('元火の炉に火をうつす', (a, p) => touch(a, p, v.cold, '火をうつす')); add('元火の炉のそばへ行く', (a, p) => walkTo(a, p, v.cold, 1.6)); }
  v.hole.forEach((r, j) => { const n = `穴 ${j + 1}`; if (r.fire > 0) fire(n + ' ', r.c); add(`${n} に火を入れる`, (a, p) => touch(a, p, r.c, '火を入れる')); add(`${n} のそばへ行く`, (a, p) => walkTo(a, p, r.c, 1.4)); });
  if (v.man) add('石の台へ行く', (a, p) => walkTo(a, p, v.man.c, 0.35));
  if (v.rail) legs(v.rail).forEach(([c], i) => {
    const f = foot(v.rail), n = f ? '火口' : `樋の ${PANE[i]} の所`; add(`${n}に火を入れる`, (a, p) => touch(a, p, c, '火を入れる', f ? 1.5 : 0.8, 'そこの油は、もう燃えて、灰色になっている。油がもどるまで、火はつかない（ボタンが「はじめから」なら、その場でやり直せる）')); add(`${n}${f ? 'のそば' : ''}へ行く`, (a, p) => walkTo(a, p, c, f ? 1.4 : 1));
  });
  const all = runners(v); all.forEach(([, to]) => add(`${to}走る火のそばへ行く`, (a, p) => {   // 追いつくまで。もう追いついていれば、1 秒ついて行く
    const e = a.t + 14, spot = () => { const o = runners(a.q.view(p)).find(f => f[1] === to || all.length < 2); return o && at(p, o[0]); }; let c = spot(), stay = c && near(c, a.me) < 1.4 ? 1 : 0;
    while (a.t < e && (c = spot())) { const d = near(c, a.me); if (d < 1.1 && (stay -= a.dt) <= 0) return; if (d > 0.9) a.tick((c.x - a.me.x) / d, (c.z - a.me.z) / d); else a.tick(); }
  }));
  if (v.pot && !v.pot.held) { add('火ばちを持つ', (a, p) => touch(a, p, v.pot.c, '火ばちを持つ', 1.4)); add('火ばちに火をうつす', (a, p) => touch(a, p, v.pot.c, '火をうつす', 1.4)); }
  if (hand) add('火ばちを台におく', (a, p) => { walkTo(a, p, v.pot.stand, 1.3); a.back('おく'); });   // 盤の外のたき火の事は、書かない（そばに立つと、ボタンに出る）
  (v.wind?.wall || []).forEach(([x, z], i) => add(`氷の板 ${PANE[i]} のうしろへ行く`, (a, p) => {
    for (const d of [2.2, 3.6, 5]) try { walkTo(a, p, [x + v.wind.d[0] * d, z + v.wind.d[1] * d], 0.5); return true; } catch (e) { if (e.name !== 'AssertionError') throw e; } return false;   // かげに岩や皿があれば、もう少しうしろ
  })); return l;
}

const spec = Object.fromEntries(Object.entries(LAY).map(([id, l]) => [id, l.map(({ need, via, to, on, low, marks, stones, size, two, way, solo, ...o }) => ({ need, via, to, on, low, marks, stones, size, two, way, solo, o }))]));
let last = '', tries = 0;
export default {
  spec, text, acts, duo,
  // ひな形を、すこしゆらす（1 回めは、そのまま）
  make(rnd, { via, to, on, low, stones = 1, size, way, solo, o }, p, s) {
    if (last !== p.id + '.' + s) { last = p.id + '.' + s; tries = 0; } const j = tries++ && Math.min(2.5, 0.5 + tries * 0.04), jit = ([x, z, ...r]) => [r1(x + (rnd() * 2 - 1) * j), r1(z + (rnd() * 2 - 1) * j), ...r];
    const st = { ...o, src: o.src.map(c => Math.hypot(...c) ? jit(c) : c), at: o.at.map(jit), way: way.map((m, i) => ({ ...m, s: i * 8 })) }; for (const k of ['pot', 'cold']) if (o[k]) st[k] = jit(o[k]); if (o.hole) st.hole = o.hole.map(jit);
    if (o.wind) st.wind = { ...o.wind, wall: o.wind.wall.map(jit) };
    if (via) { const l = via.map(jit); if (to[0] != null) l[0] = st.at[to[0]].slice(0, 2); if (to[1] != null) l[l.length - 1] = st.at[to[1]].slice(0, 2); const path = smooth(l); const part = i => Math.round(i / stones * 1000) / 1000; st.rail = { path, sec: r1(road(path).L / 2), to, low: low.map(part), ...(on && { on: on.map(([k, i]) => [part(k), i]) }) }; if (stones > 1 && Math.abs(st.rail.sec - stones * COAL) > 0.3) return null; for (const [k, i] of st.rail.on || []) st.at[i] = [...road(st.rail.path).at(k).map(r1), ...st.at[i].slice(2)]; }   // とちゅうの皿は、樋の真下に
    if (!clear(p, st)) return null; if (size || solo) st.solo = { way: (solo?.way || way).map(m => ({ ...m })), ...(size && { at: st.at.map((d, i) => [d[0], d[1], size[i], ...d.slice(3)]) }), ...(solo?.at && { at: solo.at.map((d, i) => st.at[i] || jit(d)) }), ...(solo?.wind && { wind: { ...st.wind, ...solo.wind } }) };
    const one = board(st, true), lee = (o, sec) => o.way.forEach((m, i) => { m.v = reach(p, o, m.g === S ? o.src[0] : o.at[o.way[i - 1].d], 0, { pace: SLOW, sec }).path(o.at[m.d]); });
    if (st.wind && !st.wind.turn) { lee(one, 11.3); if (one !== st) lee(st, 40); }      // 風の谷では、かげの道を書いておく（2 人の道は、とちゅうで火をわたすので、12 秒より長い）
    const slow = script(p.id, s, st, SLOW), fast = script(p.id, s, st, 1); if (!slow.ok) return null; one.way.forEach((m, i) => { m.s = slow.T[i] ?? slow.sec; });
    st.par = Math.ceil(Math.min(slow.sec, fast.ok ? fast.sec : 1e9) * 1.35) + (one.way.some(m => m.fly) ? 6 : 0); return st;   // 6：地図をひらいて、さわる秒
  },
  check(id, s, st) {
    const p = SITES[id], { need, two, marks } = spec[id][s], one = board(st, true), slow = script(id, s, st, SLOW, 1 / 20), able = need.filter(n => solvable(p, n === 'order' ? st : one, n)), order = need.includes('order') && orders(p, st);
    const pair = p.co ? twice(id, s, st, PAIR) : 0, alone = two && single(id, s, st), pass = marks != null && st.rail.low.filter(k => search(p, only1(st, k), { acts: 4, tmax: 70 })).length, size = order !== false && new Set(perms(st.hole.filter(h => gap(h, st.src[0]) < 40).map(h => st.at[h[2]][2])).map(String)).size;
    const values = { '0.8 倍の人の秒': slow.ok ? slow.sec : '解けない', 知らないと解けない考え: need.map(n => n + (able.includes(n) ? '（なくても解ける）' : '')).join('・') || 'なし',
      ...(order !== false && { 順番: (order * 100).toFixed(0) + '%', 片方だけの候補: size }), ...(p.co && { '2 人の秒': pair ?? '解けない' }), ...(two && { 仲間が手つだわないと: alone ? '解ける' : '解けない' }), ...(marks != null && { 通る低い所: `${pass}/${st.rail.low.length}` }) };
    return { ok: slow.ok && !able.length && clear(p, st) && pair != null && !alone && !(marks != null && !(pass >= Math.min(1, marks) && pass <= marks)) && !(size !== false && size < 6), values };
  },
  // いまの段を 1 つ解く：つぎの 1 手（answer）を、体でくり返す
  solve(a, p) {
    const s = p.v[0]; for (let n = 0; p.v[0] === s && !a.q.solved(p.id); n++) { assert(n < 400, '終わらない');
      try { k.answer(p, s, p.v.slice(2), a.q).act(a, p); } catch (e) { if (e.name !== 'AssertionError') throw e; a.wait(0.5); } }
  },
  dumb: { でたらめ: (st, rnd, id) => toy(st, id, rnd, l => l[Math.floor(rnd() * l.length)]), 近道: (st, rnd, id) => toy(st, id, rnd, greedy(st, id)) }
};
