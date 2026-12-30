// もふもふ冒険 2：一筆の道（stroke）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md、盤の字は adventure2-k-stroke.js の頭
import { STEP, DIRS, near } from '../../apps/gallery/adventure2-kit.js';
import k, { S, WARM, RIGHT, BACK, field, at, body, line, move, ended, corners, arc, onWall, around, leap, free } from '../../apps/gallery/adventure2-k-stroke.js';

const bit = l => l.reduce((m, i) => m | 1 << i, 0), pop = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; }, within = (n, [a, b]) => n >= a && n <= b;
const pick = (rnd, l) => l[Math.floor(rnd() * l.length)], some = (rnd, [a, b]) => a + Math.floor(rnd() * (b - a + 1)), SOLID = /[#1-4FWI]/, CAP = 130000;
const shuffle = (rnd, l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const solid = marks => marks ? bit(marks.flatMap((m, i) => SOLID.test(m) ? [i] : [])) : 0;
const arrows = st => field(st).turned;                                                // 矢がなければ、逆に歩いた線は同じ線とみなす

// 板の橋（石板を置いた所は、ふつうの床）
const planks = (f, slab) => bit(f.floor.flatMap((m, i) => m === 'B' && i !== slab ? [i] : [])), stops = (f, st) => st.part ? [-1, ...f.floor.flatMap((m, i) => m === 'B' || SOLID.test(m) ? [i] : [])] : [-1];
// ── 線を全部数える（作るほう。床の集まりは 1 つの数のビット）──
/* 線 { path, outs, slab, mask 通った床, R・L 右・左へ曲がった床, over 跳びこえた床 [東西のビット, 南北のビット], jumps 跳んだ数, spur 来た床を跳びこえてもどった数 } の列。石板のある段は、置き方ごとに全部
   blind：見る石の絵にだけある石を、よけない／turned：逆からの線も入れる。外の回り方は、外に矢がある盤だけ、両方を数える（ない盤では、どちらでも同じ） */
function roads(st, { cap = CAP, blind, turned = arrows(st) } = {}) {
  const f = field(st), block = solid(f.floor) | (blind ? 0 : solid(f.hide)), all = [], gates = Object.keys(f.gate).map(Number);
  const slabs = stops(f, st), ends = turned ? [[f.start, f.goal], [f.goal, f.start]] : [[f.start, f.goal]];
  for (const slab of slabs) for (const [from, end] of ends) {
    const shut = slab < 0 ? block : block & ~(1 << slab), path = [from], outs = [], over = [0, 0], plank = planks(f, slab); let jumps = 0, spur = 0;
    // 踏めない所：石と水。3 方に氷がはった水は、踏める
    const wall = (j, mask) => shut >> j & 1 && !(!f.tall && f.floor[j] === '#' && pop(mask & ~plank & bit(f.next[j].filter(e => e >= 0))) > 2);
    const go = (i, mask, inn, R, L) => {
      if (all.length >= cap) return;
      if (i === end) { all.push({ path: [...path], outs: outs.map(o => ({ ...o })), slab, mask, R, L, over: [...over], jumps, spur }); return; }
      const step = (j, d, way) => {
        if (f.turned && path.length < 2 && j === end && !outs.length) return;          // はしからはしへ 1 歩だけの線は、ない（もう 1 つのはしに立っただけ）
        path.push(j); go(j, mask | 1 << j, way, inn >= 0 && RIGHT[inn] === d ? R | 1 << i : R, inn >= 0 && RIGHT[BACK[inn]] === d ? L | 1 << i : L); path.pop();
      };
      for (let d = 0; d < 4; d++) {
        const j = f.next[i][d]; if (j < 0) continue; if (!(mask >> j & 1)) { if (!wall(j, mask)) step(j, d, d); continue; } if (f.tall || plank >> j & 1) continue;
        const e = f.next[j][d]; if (e < 0 || mask >> e & 1 || wall(e, mask)) continue;
        const back = +(j === path.at(-2)); over[d >> 1] ^= 1 << j; jumps++; spur += back; step(e, d, d); over[d >> 1] ^= 1 << j; jumps--; spur -= back;
      }
      if (outs.length < 2 && f.gate[i] != null && !(outs.at(-1)?.k === path.length - 1)) for (const j of gates) if (j !== i && !(mask >> j & 1) && !wall(j, mask)) {
        const l = st.outer ? [0, 1] : [+(arc(f, i, j).len > 0)]; for (const way of l) { outs.push({ k: path.length, way }); step(j, f.gate[i], BACK[f.gate[j]]); outs.pop(); }
      }
    };
    go(from, 1 << from, -1, 0, 0);
  }
  return all;
}
// 床の集まりを、東西南北へ 1 マス広げる（自分も入る）
const spread = ({ g: { w, h } }) => {
  const all = 2 ** (w * h) - 1, left = bit(Array.from({ length: h }, (_, r) => r * w)), right = left << w - 1;
  return x => (x | (x & ~right) << 1 | (x & ~left) >>> 1 | x << w | x >>> w) & all;
};
/* 線が印に合うかを調べる関数を作る。on：調べる印の種類（o 玉・t 曲がる印・n 数の石・h 火と雪・r 輪・x 外の矢）。
   pass：曲がる印は、通ればよい／bridge：しずんだ橋も、石の数に入れる／fox 線 → きつね火のマスのビット（still：動かないと思っている）／plug：熱をさえぎる、ほかの石のビット／to：床のマス → 絵のマス／flip：裏返し */
function fits(f, marks, { on = 'otnhrx', pass, bridge, fox, plug = 0, to, flip, stones } = {}) {
  const of = re => marks.flatMap((m, i) => re.test(m) ? [i] : []), dots = bit(of(/o/)), has = (a, b) => (a & b) === b, grow = spread(f),
    num = of(/[1-4]/).map(i => [i, bit(f.next[i].filter(j => j >= 0)), +marks[i]]);
  const [R, L] = flip ? [bit(of(/L/)), bit(of(/R/))] : [bit(of(/R/)), bit(of(/L/))], W = bit(of(/W/)), I = bit(of(/I/)), fire = bit(of(/F/)), stone = solid(marks) | plug;
  const map = to && Array.from({ length: f.n }, (_, i) => 1 << to(i));
  const over = m => { if (!map) return m; let r = 0; for (let i = 0; m; i++, m >>>= 1) if (m & 1) r |= map[i]; return r; };
  // 熱のとどく所：火から、線でない床へ広げて、そのとなりまで
  const warm = (mask, lamp) => {
    let seen = lamp; for (let n = 0; n < WARM; n++) { const l = seen | grow(seen) & ~(mask | stone); if (l === seen) break; seen = l; }
    return grow(seen);
  };
  return p => {
    const mask = over(p.mask), lit = bridge ? mask : mask & ~planks(f, p.slab); if (stones && mask & stone || on.includes('o') && !has(mask, dots)) return false;
    if (on.includes('t') && (R | L) && !(pass ? has(mask, R | L) : has(over(p.R), R) && has(over(p.L), L))) return false;
    if (on.includes('n')) for (const [i, near, n] of num) if (i !== p.slab && pop(lit & near) !== n) return false;
    if (!on.includes('h') || !fire && !fox) return true; const hot = warm(mask, fire | (fox ? fox(p.path) : 0)); return !(hot & W) && has(hot, I);
  };
}
// きつね火のいるマス（k とは別の書き方：東西と南北を分けて、行けるかだけを見る）
const spirit = (f, still) => path => {
  let k = f.hide.indexOf('K'); const { w, h } = f.g, ice = new Set([path[0]]), shut = i => /[#1-4FWI]/.test(f.floor[i] + f.hide[i]); if (still) return 1 << k;
  for (let n = 1; n < path.length; n++) {
    ice.add(path[n]); const move = path[n] - path[n - 1], x = k % w + (Math.abs(move) === 1 && w > 1 ? move : 0), y = Math.floor(k / w) + (Math.abs(move) === 1 ? 0 : move / w), j = y * w + x;
    if (x >= 0 && y >= 0 && x < w && y < h && !shut(j) && !ice.has(j)) k = j; else if (path[n] === k) return 0;
  }
  return 1 << k;
};
const rings = (st, p) => (st.ring || []).every(([i, axis]) => p.over[axis] >> i & 1);
const outside = (st, p) => { const l = st.outer && corners(field(st), p); return !l || st.outer.every(([n, m]) => l[n]?.includes(m)); };
// 床の印／見る石の絵の印に合うか（o は fits と同じ。絵だけ・床だけ、にもできる）
function both(st, o = {}) {
  const f = field(st), { on = 'otnhrx', only } = o, floor = f.hide && only !== 'floor' ? f.floor.map((m, i) => f.hide[i] === '.' ? m : f.hide[i]) : f.floor,
    a = only === 'wall' ? () => true : fits(f, floor, { ...o, plug: only === 'floor' ? 0 : solid(f.hide), fox: only !== 'floor' && f.hide?.includes('K') && spirit(f, o.still) });
  const b = f.wall && only !== 'floor' ? fits(f, f.wall, { ...o, to: i => onWall(f.g.w, st, i), flip: st.turn > 3, stones: on !== 'h' }) : () => true;
  return p => a(p) && b(p) && (!on.includes('r') || rings(st, p)) && (!on.includes('x') || outside(st, p));
}
const key = p => [p.path, p.outs.map(o => o.k), p.slab].join('/'), answers = (st, l = roads(st)) => [...new Map(l.filter(both(st)).map(p => [key(p), p])).values()],
  best = l => { const n = Math.min(...l.map(p => p.path.length)); return l.filter(p => p.path.length === n); };
// 外の回り方だけがちがう線は、同じ線とみなす
const same = (a, b) => key(a) === key(b) || !a.turned && key(a) === key({ ...b, path: [...b.path].reverse() });
const truth = st => ({ path: st.sol, outs: (st.outs || []).map(([k, way]) => ({ k, way })), slab: st.slab ?? -1, turned: arrows(st) });

/* 前の段までの考えだけの人が、正しいと思う線（いちばん短い物だけ。1 本もなければ、行きづまる）。all：線の全部／ok：答えの全部 */
const OLD = {
  まっすぐ: (st, all) => all,
  歩くだけ: (st, all, ok) => ok.filter(p => !p.jumps),
  体がくぐる: (st, all) => all.filter(both(st, { on: 'otnhx' })).filter(p => through(st, p)),
  通ればよい: (st, all) => all.filter(both(st, { pass: 1 })),
  人の印から: (st, all, ok) => ok.filter(p => p.path[0] === field(st).start),
  中だけ: (st, all, ok) => ok.filter(p => !p.outs.length),
  外は1度: (st, all, ok) => ok.filter(p => p.outs.length < 2),
  水はわたれない: (st, all, ok) => ok.filter(p => !p.path.some(i => field(st).floor[i] === '#')),
  橋も数える: (st, all) => all.filter(both(st, { bridge: 1 })),
  石板なし: (st, all, ok) => ok.filter(p => p.slab < 0),
  水か石だけ: (st, all, ok) => ok.filter(p => field(st).floor[p.slab] !== 'B'),
  動かない火: (st, all) => all.filter(both(st, { still: 1 })),
  火を消す: (st, all, ok) => ok.filter(p => !spirit(field(st))(p.path)),
  床だけ: (st, all) => all.filter(both(st, { only: 'floor' })),
  // 見る石の絵を、まちがった向きで読む
  北が上: (st, all) => answers({ ...st, turn: 0 }, all),
  回しただけ(st, all) {
    const n = field(st).g.w, s = field(st).start, t = [0, 1, 2, 3].find(turn => onWall(n, { turn }, s) === onWall(n, st, s));
    return t == null ? [] : answers({ ...st, turn: t, shift: undefined }, all);
  },
  // ずれている事には気づいたが、絵の物のとなりを、床のとなりで考える
  床のとなりで数える(st, all) {
    const f = field(st), wall = f.wall.map((_, i) => f.wall[onWall(f.g.w, st, i)]), a = both(st, { only: 'floor' }), b = fits(f, wall, { stones: 1 });
    return all.filter(p => a(p) && b(p));
  },
};
// 輪の下の床を、輪の向きにまっすぐ通りぬけている（線は下でも、体は輪をくぐる）
const through = (st, p) => (st.ring || []).every(([i, axis]) => {
  const k = p.path.indexOf(i), l = field(st).next[i].slice(axis * 2, axis * 2 + 2); return p.over[axis] >> i & 1 || k > 0 && l.includes(p.path[k - 1]) && l.includes(p.path[k + 1]);
});
// まわりの床を全部通っても、点の数にとどかない石
const hard = st => { const f = field(st); return f.floor.flatMap((m, i) => +m > f.next[i].filter(j => j >= 0 && f.floor[j] !== 'B' && !SOLID.test(f.floor[j])).length ? [i] : []); };
const old = (st, name, all = roads(st)) => { const l = OLD[name](st, all, answers(st, all)); return l.length ? best(l) : []; };

// ── 段ごとの条件 ──
/* size 大きさの候補／gates 切れ目の数（はじめの所のほかに）／hole 水・o 玉・t 曲がる印・n 数の石・F 火・K きつね火・W 雪だるま・I 花 [少なくとも, 多くても]／ring 輪の数・outer 外の矢の数
   river 水の行にある、板の橋の数／part 石板の答えの場所 'B' か '石'／hard まわりの床では足りない石の数／hide・wall 見る石の絵の、同じ条件／turn 回し方・shift ずらす
   len 答えの長さ／jumps 跳ぶ数・spur そのうち、来た床を跳びこえてもどる数／back 二重丸の床から歩く／outs 外へ出る数／door 矢の床から外へ出るか、外から矢の床へ入る／old 前の段の考え（OLD）。none：1 本もない */
const spec = {
  35: [
    { size: [[3, 3]], hole: [1, 2], o: [2, 2], len: [5, 7], jumps: [0, 0], old: 'まっすぐ' },
    { size: [[3, 3]], hole: [2, 4], o: [1, 1], len: [5, 6], jumps: [1, 1], spur: [0, 0], old: '歩くだけ', none: 1 },
    { size: [[3, 3]], ring: 1, len: [7, 9], jumps: [1, 1], old: '体がくぐる' },
    { size: [[4, 4]], hole: [3, 5], o: [1, 1], len: [10, 13], jumps: [1, 2], old: '水はわたれない', none: 1 },
  ],
  36: [
    { size: [[3, 3], [4, 3]], hole: [1, 2], t: [1, 1], len: [4, 7], jumps: [0, 0], old: '通ればよい' },
    { size: [[3, 3], [4, 3]], hole: [1, 3], t: [1, 2], len: [5, 8], jumps: [0, 0], back: 1, old: '人の印から', none: 1 },
    { size: [[3, 3], [4, 3]], hole: [1, 3], t: [1, 1], gates: 1, outs: 1, door: 1, len: [4, 7], jumps: [0, 0], old: '中だけ', none: 1 },
    { size: [[4, 3]], hole: [1, 2], t: [1, 1], gates: 4, outs: 2, outer: 2, len: [6, 11], jumps: [0, 0], old: '外は1度', none: 1 },
  ],
  37: [
    { size: [[3, 3], [4, 3]], n: [1, 1], len: [6, 9], jumps: [0, 0], old: 'まっすぐ' },
    { size: [[4, 4]], river: 3, len: [12, 15], old: '橋も数える' },
    { size: [[4, 4], [5, 4], [4, 5]], n: [3, 4], part: '石', len: [10, 18], old: '石板なし', none: 1 },
    { size: [[4, 4]], river: 2, n: [2, 2], part: 'B', hard: 2, len: [10, 14], old: '水か石だけ', none: 1 },
  ],
  38: [
    { size: [[4, 4]], W: [2, 2], hide: { F: [1, 1] }, len: [9, 12], old: 'まっすぐ' },
    { size: [[4, 4], [5, 4]], F: [1, 1], W: [1, 1], hide: { I: [1, 1] }, len: [8, 16], old: '床だけ' },
    { size: [[4, 4]], hole: [0, 2], W: [1, 1], hide: { K: [1, 1] }, len: [7, 10], old: '動かない火', none: 1 },
    { size: [[5, 4]], hole: [0, 2], W: [1, 1], hide: { K: [1, 1], I: [1, 1] }, len: [9, 13], old: '火を消す', none: 1 },
  ],
  39: [
    { size: [[4, 4]], hole: [0, 1], wall: { n: [1, 1], o: [1, 1] }, turn: [1, 2, 3], len: [9, 14], old: '北が上', none: 1 },
    { size: [[5, 5]], n: [1, 1], hole: [1, 1], wall: { t: [1, 1], n: [1, 1] }, turn: [4, 5, 6, 7], len: [12, 20], old: '回しただけ' },
    { size: [[5, 5]], n: [0, 1], hole: [0, 2], wall: { n: [2, 2], o: [0, 1] }, turn: [0], shift: [[0, 1], [0, 2], [1, 0], [2, 0]], len: [11, 20], old: '床のとなりで数える' },
    { size: [[5, 5]], n: [1, 1], wall: { F: [1, 1], W: [1, 1], I: [0, 1] }, turn: [0], shift: [[2, 2], [3, 3], [2, 3], [3, 2]], len: [11, 20], old: '床のとなりで数える' },
  ],
};

// ── 作る：場所を決める → 線を全部数える → 1 本を答えにえらび、その線に合う印を置く → 答えが 1 本だけなら採る ──
function make(rnd, c, site, s) {
  const [w, h] = pick(rnd, c.size), n = w * h, all = Array.from({ length: n }, (_, i) => i), row = i => Math.floor(i / w),
    rim = i => [row(i) === 0 && 2, row(i) === h - 1 && 3, i % w === 0 && 1, i % w === w - 1 && 0].filter(d => d !== false), mid = c.river ? pick(rnd, [1, 2]) : -1;
  const S = pick(rnd, all.filter(i => rim(i).includes(3))),
    G = pick(rnd, all.filter(i => i !== S && rim(i).length && (!c.river || row(i) < mid)));
  const floor = new Array(n).fill('.'), hide = c.hide && [...floor], wall = c.wall && [...floor]; floor[S] = 'S'; floor[G] = 'G';
  // 踏めない物を、先に置く（? は、答えの線が決まったら、点の数を書く石）
  const put = (marks, c, busy) => {
    for (const [m, r] of [['#', c.hole], ['?', c.n], ['F', c.F], ['K', c.K], ['W', c.W], ['I', c.I]]) if (r) {
      for (const i of shuffle(rnd, all.filter(i => marks[i] === '.' && !busy(i))).slice(0, some(rnd, r))) marks[i] = m;
    }
  };
  if (c.river) shuffle(rnd, all.filter(i => row(i) === mid)).forEach((i, j) => { floor[i] = j < c.river ? 'B' : j === c.river ? '?' : '#'; });
  put(floor, c, i => row(i) === mid); if (hide) put(hide, c.hide, i => floor[i] !== '.'); if (wall) put(wall, c.wall, () => false);
  const gate = [[S, 3]]; for (const i of shuffle(rnd, all.filter(i => floor[i] === '.' && rim(i).length)).slice(0, c.gates || 0)) gate.push([i, pick(rnd, rim(i))]);
  const lines = l => Array.from({ length: h }, (_, r) => l.slice(r * w, r * w + w).join('')), show = l => lines(l).map(t => t.replaceAll('?', '1')), turn = pick(rnd, [0, 1, 2, 3]);
  const st = {
    rows: show(floor), gate, ...hide && { hide: show(hide) }, ...wall && { wall: show(wall) }, ...c.turn && { turn: pick(rnd, c.turn) }, ...c.shift
      && { shift: pick(rnd, c.shift) },
    ...c.part && { part: true }, ...c.outer && { outer: [[turn, 'R'], [turn, 'L']] },
  };
  const l = roads(st, { turned: !!(c.t || c.wall?.t) }); if (l.length < 5 || l.length >= CAP) return null;
  const f = field(st), to = wall && (i => onWall(w, st, i)), shut = solid(f.wall), calm = both(st, { on: 'hx' });
  const long = l.filter(p => (!c.back || p.path[0] === G) && within(p.path.length, c.len) && (!c.jumps || within(p.jumps, c.jumps)) && (!c.spur || within(p.spur, c.spur)) && p.outs.length === (c.outs || 0)
    && (!c.part || (floor[p.slab] === 'B') === (c.part === 'B') && p.slab >= 0) && (!wall || !p.path.some(i => shut >> to(i) & 1)) && calm(p)); if (!long.length) return null;
  for (let n = 0; n < 10; n++) {
    const T = pick(rnd, long), on = marks => i => marks === wall ? T.path.map(to).includes(i) : T.path.includes(i), bend = i => T.R >> i & 1 ? 'R' : T.L >> i & 1 ? 'L' : '',
      edge = c.door ? [T.path[T.outs[0].k - 1], T.path[T.outs[0].k]] : null,
        ring = [0, 1].flatMap(axis => all.filter(i => T.over[axis] >> i & 1).map(i => [i, axis])).slice(0, c.ring || 0);
    if (ring.length < (c.ring || 0)) continue;
    const [a, b, d] = [[floor, c], [hide, c.hide], [wall, c.wall]].map(([marks, r]) => {
      if (!marks) return null; const l = [...marks], where = i => marks === wall ? to(i) : i,
        inner = shuffle(rnd, T.path.slice(1, -1).filter(i => floor[i] === '.' && l[where(i)] === '.'));
      const corner = inner.filter(bend).sort((a, b) => edge ? edge.includes(b) - edge.includes(a) : 0).slice(0, r.t ? some(rnd, r.t) : 0);
      for (const i of corner) l[where(i)] = marks === wall && st.turn > 3 ? { R: 'L', L: 'R' }[bend(i)] : bend(i);
      for (const i of inner.filter(i => !corner.includes(i)).slice(0, r.o ? some(rnd, r.o) : 0)) l[where(i)] = 'o';
      const is = on(marks), count = i => f.next[i].filter(j => j >= 0 && is(j) && (l[j] !== 'B' || j === T.slab)).length;
      return l.map((m, i) => m !== '?' ? m : String(marks === floor && i === T.slab ? some(rnd, [1, 3]) : count(i)));
    });
    if ([a, d].some(l => l?.includes('0')) || edge && !edge.some(i => /[RL]/.test(a[i]))) continue;
    const got = { ...st, rows: lines(a), ...b && { hide: lines(b) }, ...d && { wall: lines(d) }, ...ring.length && { ring }, sol: T.path, ...T.outs.length
      && { outs: T.outs.map(o => [o.k, +o.way]) }, ...T.slab >= 0 && { slab: T.slab } };
    if (suits(got, c, l)) return got;
  }
  return null;
}
// 印を 1 つかくした盤（数の石は、数のない石＝水と同じ）
const clues = st => [...['rows', 'hide', 'wall'].flatMap(k => (st[k] || []).flatMap((l, r) => [...l].flatMap((m, c) => /[o1-4RLWI]/.test(m) ? [[k, r, c, m]] : []))),
  ...['ring', 'outer'].flatMap(k => (st[k] || []).map((_, i) => [k, i]))];
const without = (st, [k, r, c, m]) => ({ ...st,
  [k]: c == null ? st[k].filter((_, i) => i !== r) : st[k].map((l, i) => i === r ? l.slice(0, c) + (/[oRL]/.test(m) ? '.' : '#') + l.slice(c + 1) : l) });
// 印をかくしても、通れる所は変わらないので、all（線の全部）は使い回せる
const fewest = (st, l, all) => Math.min(...l.map(q => { const e = without(st, q); return answers(e, arrows(e) ? all : all.filter(p => p.path[0] === field(st).start)).length; }));
function suits(st, c, all = roads(st)) {
  if (all.length >= CAP) return false; const ok = answers(st, all), T = truth(st), one = ok[0]; if (ok.length !== 1 || !same(T, one)) return false;
  const f = field(st); if (!within(T.path.length, c.len) || c.back && T.path[0] !== f.goal || T.outs.length !== (c.outs || 0)) return false;
  if (c.jumps && !within(one.jumps, c.jumps) || c.spur && !within(one.spur, c.spur) || c.hard && hard(st).length !== c.hard) return false;
  if (c.door && ![T.path[T.outs[0].k - 1], T.path[T.outs[0].k]].some(i => /[RL]/.test(f.floor[i]))) return false; if ((st.wall || st.hide) && half(st) < 6) return false;
  const l = old(st, c.old, all); if (c.none ? l.length : !l.length || l.some(p => same(T, p))) return false; const slab = st.slab ?? -1;
  return fewest(st, clues(st).filter(q => q[0] !== 'rows' || q[1] * f.g.w + q[2] !== slab), all) > 1;
}
// 片方だけを見た人に残る線の数（床だけの人・見る石の絵だけの人の、少ないほう）
function half(st) {
  const bare = { rows: st.rows.map(l => l.replace(/[^SGF]/g, '.')), hide: st.hide, wall: st.wall, turn: st.turn, shift: st.shift };
  return Math.min(roads(st, { blind: 1, cap: 4000 }).filter(both(st, { only: 'floor' })).length,
    roads(bare, { cap: 4000 }).filter(both(bare, { only: st.wall ? 'wall' : '' })).length);
}

// ── 確かめる：本物の規則（k.move と k.judge）で、線を 1 歩ずつのばして全部たどる。作るほうの解き手とは、別の書き方 ──
function check(id, s, st) {
  const c = spec[id][s], p = { id, st: { [s]: st }, v: [s], bad: [], own: {}, co: !!(st.wall || st.hide) }, f = field(st), found = [], gates = Object.keys(f.gate).map(Number);
  let count = 0;
  const grow = t => {
    const head = t.path.at(-1); if (ended(f, t)) { count++; if (k.judge(p, s, body(st, t)).ok && !found.some(e => same(t, e))) found.push(t); return; }
    for (let d = 0; d < 4; d++) for (const to of [f.next[head][d], f.next[f.next[head][d]]?.[d] ?? -1]) {
      const now = to >= 0 && !t.path.includes(to) && move(st, t, head, to, { air: true }); if (now && now.path.length === t.path.length + 1 && now.path[0] === t.path[0]) grow(now);
    }
    const out = head in f.gate && move(st, t, head, -1, { side: head * 4 + f.gate[head] });
    if (out?.away && out.path.length === t.path.length) for (const j of gates) if (!t.path.includes(j)) for (const way of st.outer ? [0, 1] : [+(arc(f, head, j).len > 0)]) {
      const now = move(st, out, -1, j, { side: j * 4 + f.gate[j], way }); if (now) grow(now);
    }
  };
  const ends = arrows(st) ? [f.start, f.goal] : [f.start];
  for (const slab of stops(f, st)) for (const from of ends) grow({ path: [from], outs: [], away: false, slab });
  const all = roads(st), l = old(st, c.old, all), T = truth(st), few = fewest(st, clues(st), all);
  return {
    ok: found.length === 1 && same(T, found[0]) && count === roads(st, { blind: 1 }).length && suits(st, c, all) && k.judge(p, s, body(st, T)).ok,
    values: { 答え: found.length, 線: count, 長さ: st.sol.length, 跳ぶ: answers(st, all)[0]?.jumps, 印: clues(st).length, '1 つかくすと': few,
      [`前の考え（${c.old}）`]: l.length ? `${l.length} 本・どれもちがう` : '1 本もない' },
  };
}

// ── 体で歩く ──
const name = (v, i) => 'ABCDEF'[i % v.w] + (Math.floor(i / v.w) + 1), now = p => { const st = p.st[p.v[0]]; return { st, f: field(st), t: line(p, st, p.v.slice(2)) }; };
// 線の先の床へ、氷を割らないように行く（まわりがふさがっていれば、氷の向こうから跳ぶ）
function stand(a, p) {
  const { f, t } = now(p), head = t.path.at(-1), put = i => at(p, f, i), keep = t.path.length < 2 ? [f.start, f.goal].filter(i => i !== head) : t.path.slice(0, -1),
    avoid = keep.map(i => [put(i).x, put(i).z, 0.7]);
  if (p.own.on === head || t.away) return; if (a.plan(put(head), 0.25, avoid)) { a.go(put(head), 0.25, { avoid }); return; }
  for (const [d, [x, y]] of STEP.entries()) {
    const e = put(head), far = { x: e.x - x * S * 2, z: e.z - y * S * 2 }, j = f.next[head][d], b = j < 0 ? -1 : f.next[j][d];
    if (!t.path.includes(j) || b >= 0 && (SOLID.test(f.floor[b]) || t.path.includes(b)) || !a.plan(far, 0.2, avoid)) continue; a.go(far, 0.2, { avoid }); leap(a, e); return;
  }
  a.go(put(head), 0.25);
}
/* 線の先から、床 to へ歩く・跳ぶ／外へ出る（to は -1、side の向きへ）／外から入る（床 to の、side の側から。way：時計まわりに歩いて。なければ近いほう）。何かが起きれば true */
function step(a, p, to, side, way) {
  if (p.own.on === undefined) a.tick();                                                // 段が変わったばかりの時は、どの床に立っているかを、まず知る
  const { f, t } = now(p), was = p.v, head = t.path.at(-1), put = i => at(p, f, i), enter = t.away && side != null, edge = enter ? to : head;
  const out = far => { const e = put(edge), [x, y] = STEP[side]; return { x: e.x - x * S * far, z: e.z - y * S * far }; };
  if (enter) {
    const ring = around(p, { ...f, gate: { [head]: f.gate[head], [to]: side } }, head, to, way),
      from = near(ring[0], a.me) < 1 ? 0 : ring.reduce((b, e, i) => near(e, a.me) < near(ring[b], a.me) ? i : b, 0);
    if (near(ring[from], a.me) > 1.5) a.go(ring[from], 0.4, { avoid: [[put(head).x, put(head).z, 0.9]] });
    for (const e of [...ring.slice(from), out(1), put(to)]) a.walk(e, 0.2, 4);
  } else {
    if (p.own.rest && p.own.on === head) a.act('つづきを歩く'); stand(a, p); const hop = to >= 0 && !t.away && !f.next[head].includes(to);
    if (hop) { a.go(put(head), 0.15); leap(a, put(to)); } else a.walk(to < 0 ? out(1.25) : put(to), 0.2, 4);
  }
  a.tick(); return p.v !== was || !!p.own.snap;
}
function lay(a, p, i, label) {
  const e = at(p, now(p).f, i); a.go(e, 1.5);
  for (let n = 0; n < 60 && near(a.q.aim(a.me)?.at || a.me, e) > 0.1; n++) { const d = near(e, a.me); a.tick((e.x - a.me.x) / d * 0.5, (e.z - a.me.z) / d * 0.5); }
  const k = a.q.aim(a.me); if (!k || near(k.at, e) > 0.1 || label && k.label !== label) return false; a.act(k.label); return true;
}
// はじめの形にもどす（石へ行くとちゅうで氷を踏んで、もうもどっていることもある）
const fresh = (a, p) => { a.go(p.reset, 1.2); if (a.q.aim(a.me)?.label === 'はじめから') a.act('はじめから'); };
function walk(a, p, r) {
  const s = p.v[0], { f } = now(p), ends = [f.start, f.goal].map(i => at(p, f, i)); if (near(p, a.me) < p.r || p.v.slice(2).join() !== k.begin(p, s).join()) fresh(a, p);
  if (r.slab >= 0) lay(a, p, r.slab, '石板をおく');
  const [from, other] = r.path[0] === f.start ? ends : [...ends].reverse(); a.go(from, 0.2, { avoid: [[other.x, other.z, 1]] });   // もう 1 つのはしを踏まずに、歩き始める床へ
  for (let n = 1; n < r.path.length && p.v[0] === s && !a.q.solved(p.id); n++) {
    const o = r.outs.find(o => o.k === n); if (o) { step(a, p, -1, f.gate[r.path[n - 1]]); step(a, p, r.path[n], f.gate[r.path[n]], !!o.way); } else step(a, p, r.path[n]);
  }
}
/* 見える物だけから、盤を作り直して解く。壁の盤は、はじめの床の場所が合う読み方（回す・返す・ずらす）を、順に試す */
function solve(a, p, far) {
  const v = a.q.view(p), seen = p.co ? far || a.eye(p, 'a').wall : null, lines = l => Array.from({ length: v.h }, (_, r) => l.slice(r * v.w, r * v.w + v.w).join('')), s = p.v[0],
    l = [];
  const st = { rows: lines(v.marks), gate: v.gate, ...v.slab != null && { part: true }, ring: v.ring.map(e => [e.i, e.axis]), ...v.outer.length
    && { outer: v.outer.map(e => [e.n, e.m]) } }, n = v.w, head = v.path[0];
  if (!seen) l.push(st); else if (seen.plain) l.push({ ...st, hide: lines(seen.marks.map((m, i) => /[SG]/.test(m) || v.marks[i] === m ? '.' : m)) });
  else for (const near of [true, false]) for (let turn = 0; turn < 8; turn++) {
    const i = onWall(n, { turn }, head), j = seen.path[0], shift = [(j % n - i % n + n) % n, (Math.floor(j / n) - Math.floor(i / n) + n) % n];
    if ((i === j) === near) l.push({ ...st, turn, shift, wall: lines(seen.marks) });
  }
  const all = roads(l[0]);
  for (const e of l) {
    const r = answers(e, e.hide ? roads(e) : arrows(e) === arrows(l[0]) ? all : roads(e))[0]; if (!r) continue; walk(a, p, r); a.tick();
    if (p.v[0] !== s || a.q.solved(p.id)) return; fresh(a, p);
  }
}
// 仲間が見る石に立って、絵を伝える
function duo(a, b, p) { b.send([{ to: a.q.eyes(p)[0], stop: 0.8 }]); while (!b.idle) a.tick(); a.wait(1); solve(a, p, b.q.view(b.p(p.id)).wall); }

// ── 考えないボット：1 歩 0.8 秒、やり直しに 4 秒 ──
function tries(st, next) {
  const T = truth(st); let ops = 0, sec = 0;
  for (let n = 0; n < 4000; n++) { const r = next(); ops += r.path.length; sec += r.path.length * 0.8 + 4 + (r.slab >= 0 ? 3 : 0); if (same(T, r)) return { win: true, ops, sec };
    } return { win: false, ops, sec };
}
const memo = new WeakMap(), known = (st, name) => { if (!memo.has(st)) memo.set(st, old(st, name)); return memo.get(st); };
const dumb = {
  // 通れる所へ、でたらめに歩く・跳ぶ。石板も、歩き始めるはしも、でたらめ
  でたらめ: (st, rnd) => {
    const f = field(st), slabs = stops(f, st).slice(+!!st.part);
    return tries(st, () => {
      const slab = pick(rnd, slabs), path = [arrows(st) && rnd() < 0.5 ? f.goal : f.start], outs = [], ok = j => free(f, { path, slab }, j);
      while (path.length < 2 || !/[SG]/.test(f.floor[path.at(-1)])) {
        const i = path.at(-1), l = f.next[i].flatMap((j, d) => ok(j) ? [[j, 0]] : !f.tall && path.includes(j) && ok(f.next[j][d]) ? [[f.next[j][d], 0]] : []);
        if (outs.length < 2 && f.gate[i] != null && outs.at(-1)?.k !== path.length - 1) for (const j of Object.keys(f.gate)) if (ok(+j)) l.push([+j, path.length]);
        if (!l.length) break;
        const [j, k] = pick(rnd, l); path.push(j); if (k) outs.push({ k, way: rnd() < 0.5 });
      }
      return { path, outs, slab };
    });
  },
  // 前の段までの考えに合う、いちばん短い線
  近道: (st, rnd, id, s) => { const l = known(st, spec[id][s].old), r = l.length ? pick(rnd, l) : null, n = r?.path.length || 0;
    return { win: !!r && same(truth(st), r), ops: n, sec: n * 0.8 + 4 }; },
};

// ── 文字での見え方 ──
const SIGN = { S: '人', G: '◎', '.': '・', '#': '＃', o: '玉', R: '↻', L: '↺', 1: '１', 2: '２', 3: '３', 4: '４', F: '火', W: '雪', I: '氷', '=': '白', O: '輪', B: '橋', D: '沈', C: '凍', K: '紫' },
  CORNER = ['北西', '北東', '南東', '南西'];
const LEGEND = {
  S: '人 人の印の床', G: '◎ 二重丸の印の床', '.': '・ 床', '#': '＃ 水（床がない）', o: '玉 光る玉のある床', R: '↻ 右まわりの矢の印', L: '↺ 左まわりの矢の印', n: '１〜４ 点が 1〜4 つほってある石', F: '火 たき火', W: '雪 雪だるま',
  I: '氷 花がとじこめられた氷', '=': '白 白い石板の床', O: '輪 上に、輪がうかんでいる床', B: '橋 水にわたした、丸太の橋', D: '沈 橋が水にしずんだ所（水の下で、線がうすく光っている）', C: '凍 白くこおった水', K: '紫 ゆらゆらゆれる、むらさき色の小さな火',
};
const kind = m => +m > 0 ? 'n' : m, legend = marks => Object.entries(LEGEND).filter(([k]) => marks.some(m => kind(m) === k)).map(e => e[1]).join('　');
const row = (marks, path, w, r) => marks.slice(r * w, r * w + w).map((m, c) => SIGN[m] + (path.includes(r * w + c) ? '*' : ' ')).join('');
const thing = { o: '玉がはねている', R: '矢の印が回っている', L: '矢の印が回っている', n: '石ががたがたしている', W: '雪だるまがとけている', I: '氷がふるえている' };
// 熱の色は、火から遠いほど、うすい
const shades = (warm, put) => { const l = ['こい', '中くらいの', 'うすい'].map((t, k) => [t, warm.flatMap((d, i) => d === k + 1 ? [put(i)] : [])]).filter(e => e[1].length);
  return l.length ? l.map(([t, c]) => `${t}色 ${c.join('・')}`).join('／') : 'なし'; };
function text(v, key) {
  const list = l => l.map(i => name(v, i)).join('・');
  if (key === 'a') {
    const o = v.wall; if (!o) return ''; const put = o.plain ? i => name(v, i) : i => `左${i % v.w + 1}上${Math.floor(i / v.w) + 1}`,
      next = (i, [d, n]) => [i % v.w + STEP[d][0] * n, Math.floor(i / v.w) + STEP[d][1] * n];
    const over = ([x, y]) => x < 0 ? '（左のふちで切れて、右のふちから）→' : x >= v.w ? '（右のふちで切れて、左のふちから）→' : y < 0 ? '（上のふちで切れて、下のふちから）→' : y >= v.h ? '（下のふちで切れて、上のふちから）→' : '';
    const iced = o.marks.flatMap((m, i) => m === 'I' && o.path.includes(i) ? [put(i)] : []), { fox } = o;
    return [
      o.plain ? '（絵。まわりの丸太も、床の列と行も、同じならび）' : '（壁の絵。どちらが北かは、書いていない）', ...Array.from({ length: v.h }, (_, r) => '  ' + row(o.marks, o.path, v.w, r)), legend(o.marks) + '　* 光っている所',
      '光る線：' + o.path.map((i, n) => (n ? (o.steps[n - 1][1] > 1 ? '⇒' : '→') + over(next(o.path[n - 1], o.steps[n - 1])) : '') + put(i)).join('') + (o.plain ? '' : '（左から・上から数えて）'),
      o.lit.length && '石のふちの灯り：' + o.lit.map(([i, l]) => `${put(i)} に ${l.length} つ`).join('・'), o.warm && 'だいだい色の所：' + shades(o.warm, put),
      fox && (fox.at < 0 ? `むらさき色の火は消えて、${put(fox.from)} から、うすいけむりが出ている` : `むらさき色の火：${put(fox.at)}${fox.at !== fox.from ? `（${put(fox.from)} から、光のすじが残っている）` : ''}`),
      o.hot.length && 'しずくをたらしている：' + o.hot.map(i => SIGN[o.marks[i]] + ' ' + put(i)).join('・'), iced.length && `線の下で、まっ白にこおりついている：氷 ${iced.join('・')}`,
      o.bad.length && 'ゆれている：' + o.bad.map(i => `${SIGN[o.marks[i]]} ${put(i)}`).join('・'),
    ].filter(Boolean).join('\n');
  }
  const open = (i, d) => v.gate.some(g => g[0] === i && g[1] === d), mark = n => { const l = v.outer.filter(e => e.n === n); return l.length > 1 ? '矢' : l.length ? SIGN[l[0].m] : '　';
    }, marks = v.marks.map((m, i) => m === '.' && v.ring.some(e => e.i === i) ? 'O' : v.fallen.includes(i) ? 'D' : v.ice.includes(i) ? 'C' : m);
  const rail = (r, d, a, b) => `  ${mark(a)}` + Array.from({ length: v.w }, (_, c) => open(r * v.w + c, d) ? '　' : '━').join(' ') + ' ' + mark(b),
    stones = v.marks.flatMap((m, i) => +m > 0 ? [i] : []);
  const lit = i => STEP.filter(([a, b]) => { const c = i % v.w + a,
    r = Math.floor(i / v.w) + b; return c >= 0 && r >= 0 && c < v.w && r < v.h && v.path.includes(r * v.w + c) && !v.fallen.includes(r * v.w + c); }).length;
  const hop = (a, b) => ![1, v.w].includes(Math.abs(a - b)), away = n => { const o = v.trips.find(o => o.k === n);
    return `→（外の雪${o?.corners.length ? '。' + o.corners.map(c => CORNER[c]).join('・') + 'の角をまわって' : ''}）`; };
  const steps = v.path.map((i, n) => (!n ? '' : v.outs.some(o => o.k === n) ? away(n) + '→' : hop(i, v.path[n - 1]) ? '⇒' : '→') + name(v, i)).join('') + (v.away ? '→（外の雪）' : ''),
    end = v.path.length > 1 && /[SG]/.test(v.marks[v.path.at(-1)]);
  const wrong = [...v.bad.map(i => name(v, i)), ...v.ring.filter(e => e.bad).map(e => `${name(v, e.i)} の上の輪`), ...v.outer.filter(e => e.bad).map(e => `外の、${CORNER[e.n]}の角の矢 ${SIGN[e.m]}`)], pools = v.tall ? [] : v.marks.flatMap((m, i) => m === '#' && lit(i) && !v.path.includes(i) ? [i] : []);
  return [
    '    ' + [...'ＡＢＣＤＥＦ'].slice(0, v.w).join(' '), rail(0, 2, 0, 1),
    ...Array.from({ length: v.h }, (_, r) => `${r + 1} ${open(r * v.w, 1) ? '　' : '┃'}${row(marks, [...v.path, ...v.from], v.w, r)}${open(r * v.w + v.w - 1, 0) ? '　' : '┃'}`),
      rail(v.h - 1, 3, 3, 2),
    legend([...marks, ...v.outer.map(e => e.m)]) + `　* ${v.tall ? '氷の壁が立って光っている床（通れない。いる所と、1 つ前の床だけは、ひくい）' : '青い氷がはって光っている床'}　┃━ ふちの丸太`,
    v.outer.length && '外の雪にも、矢の印がある：' + v.outer.map(e => `盤の${CORNER[e.n]}の角に ${SIGN[e.m]}`).join('・') + (v.outer.some(e => e.side) ? '（2 つならんでいる）' : ''),
    v.ring.length && '宙にうかぶ輪：' + v.ring.map(e => `${name(v, e.i)} の上に、${e.axis ? '北と南' : '東と西'}へくぐれる向きで（${e.on ? '光っている' : 'まだ暗い'}）`).join('・'),
    v.from.length > 1 ? '光る線：まだない' : `光る線：${steps}${steps.includes('⇒') ? '（⇒ は、宙にかかった光の橋）' : ''}`,
    v.from.length ? `青い輪が立っている床：${list(v.from)}` : !v.away && !end && !v.done && `青い輪は、線の先の ${name(v, v.path.at(-1))} に立っている${v.off ? '（あなたは、いま、そこにいない）' : ''}`,
    v.snap && `線が、${name(v, v.snap.i)} の${DIRS[v.snap.d]}で、ぷつんと切れた`, v.skim != null && `跳んだが、線は下の ${name(v, v.skim)} の床の上を通っている`,
    stones.length && '石のふちの灯り：' + stones.map(i => `${name(v, i)} に ${lit(i)} つ`).join('・'), pools.length && '水のふちにはった霜：' + pools.map(i => `${name(v, i)} に ${lit(i)} つ`).join('・'), v.warm && `だいだい色にあたたまった床：${shades(v.warm, i => name(v, i))}`,
    v.hot.length && 'しずくをたらしている：' + v.hot.map(i => `${{ W: '雪だるま', I: '氷' }[v.marks[i]]} ${name(v, i)}`).join('・'),
    v.slab != null && (v.slab < 0 ? '白い石板は、台の上にある' : `白い石板は、${name(v, v.slab)} にある${v.sunk === 'B' ? '（丸太の橋は、水にしずんだ）' : v.sunk && v.sunk !== '#' ? '（あった石は、下にしずんだ）' : ''}`),
    wrong.length && `ゆれている：${wrong.join('・')}${v.bad.length ? `（${thing[kind(v.marks[v.bad[0]])]}）` : ''}`, v.dark && '着いた床の光が消えている（ここから見える物は、どれもゆれていない）',
    v.rest && `線は、${name(v, v.path.at(-1))} までで、おいてある`,
  ].filter(Boolean).join('\n');
}
// 歩く・跳ぶ・もどる・外へ出る・石板をおく。だめな所も、全部出す（はしに着いた線は、もう先へは続かないので、もどるだけ）
function acts(v) {
  const l = [], head = v.path.at(-1), end = v.path.length > 1 && !v.away && /[SG]/.test(v.marks[head]),
    rim = i => [Math.floor(i / v.w) === v.h - 1 && 3, i % v.w === v.w - 1 && 0, i % v.w === 0 && 1, i < v.w && 2].filter(d => d !== false);
  for (const i of v.tall ? v.path.slice(-2, -1) : v.path.slice(0, v.away ? undefined : -1)) l.push({
    name: `${name(v, i)} へもどる`, act: (a, p) => { const was = p.v; if (v.tall) stand(a, p); a.go(at(p, now(p).f, i), 0.2); a.wait(0.4); return p.v !== was; },
  });
  if (v.away) {
    const how = v.outer.length ? [['（時計まわり）', true], ['（反対まわり）', false]] : [['', undefined]];
    v.marks.forEach((m, i) => { if (i !== head && !SOLID.test(m)) for (const d of rim(i)) for (const [t, way] of how) l.push({ name: `${name(v, i)} へ、${DIRS[d]}の外から入る${t}`, act: (a, p) => step(a, p, i, d, way) }); });
  } else if (!end) {
    for (const n of v.tall ? [1] : [1, 2]) STEP.forEach(([a, b]) => {
      const c = head % v.w + a * n, r = Math.floor(head / v.w) + b * n, i = r * v.w + c, m = v.marks[i], over = v.marks[(r - b) * v.w + c - a];
      if (!(c >= 0 && r >= 0 && c < v.w && r < v.h) || /[1-4FWI]/.test(m) || n > 1 && (m === '#' && !v.ice.includes(i) || /[1-4FWI]/.test(over)) || v.path.includes(i)) return;
      l.push({ name: `${name(v, i)} へ${n > 1 ? '跳ぶ' : '歩く'}`, act: (a, p) => step(a, p, i) });
    });
    for (const d of rim(head)) l.push({ name: `${DIRS[d]}の外へ出る`, act: (a, p) => step(a, p, -1, d) });
  }
  if (v.slab != null && !v.path.includes(v.slab)) {
    if (v.slab >= 0) l.push({ name: '石板をはずす', act: (a, p) => lay(a, p, v.slab, '石板をはずす') });
    v.marks.forEach((m, i) => { if (!/[SG=]/.test(m) && !v.path.includes(i)) l.push({ name: `${name(v, i)} に石板をおく`, act: (a, p) => lay(a, p, i, '石板をおく') }); });
  }
  return l;
}

export default { spec, make, check, solve, duo, dumb, text, acts, half: (st, key) => key === 'a' ? half(st) : null, grid: v => ({ w: v.w, h: v.h, s: S }) };
export { answers, roads, old, suits, both };
