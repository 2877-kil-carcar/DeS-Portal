/* もふもふ冒険 2：見える数（count）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md、盤の形は adventure2-k-count.js の頭
   node tools/adv2/count.mjs peeps      のぞき窓の計算：3〜4 本の並びと切り株の場所の全部で、見える頭の数が規則と合うか */
import { near, assert, mulberry } from './walk.mjs';
import { UP, LID, S, OUT, STUMP, rows, cell, rim, stones, edgeAt, handleAt, fixed, lineOf, tops, seen, tell, slant, shade, goal, onLine, rest, tilt, wrong, spotAt } from '../../apps/gallery/adventure2-k-count.js';

const perms = n => n ? perms(n - 1).flatMap(p => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n, ...p.slice(i)])) : [[]];
const P = [0, 1, 2, 3, 4].map(perms), span = n => Array.from({ length: n }, (_, i) => i), int = (rnd, n) => Math.floor(rnd() * n), one = (l, rnd) => l[int(rnd, l.length)];
const shuffle = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = int(rnd, i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const choose = (n, l) => n ? l.flatMap((t, i) => choose(n - 1, l.slice(i + 1)).map(r => [t, ...r])) : [[]], subsets = l => span(l.length + 1).flatMap(n => choose(n, l));
// n 列 m 行の、正しい並び（マスの順の高さ）の全部
const ALL = {};
export function squares(n, m) {
  const key = n + 'x' + m; if (ALL[key]) return ALL[key]; const list = [], g = [];
  const go = r => { if (r === m) { list.push(g.flat()); return; } for (const p of P[n]) if (!g.some(q => q.some((v, c) => v === p[c]))) { g.push(p); go(r + 1); g.pop(); } };
  go(0); return ALL[key] = list;
}
// gone のマスには柱がない時の、正しい並び（0 が、柱のない所）
function layouts(n, m, gone) {
  if (!gone.length) return squares(n, m); const key = [n, m, ...gone].join(); if (ALL[key]) return ALL[key]; const list = [], g = new Array(n * m).fill(0);
  const go = i => {
    if (i === g.length) { list.push([...g]); return; } if (gone.includes(i)) { go(i + 1); return; }
    for (let v = 1; v <= n; v++) if (!g.some((u, j) => j < i && u === v && (j % n === i % n || Math.floor(j / n) === Math.floor(i / n)))) { g[i] = v; go(i + 1); g[i] = 0; }
  };
  go(0); return ALL[key] = list;
}
export const hollow = b => !!b.mist?.some(i => !b.sol.flat()[i]);                     // 中に何もない雪けむりがある
export const nums = b => rim(b).filter(([d, i]) => b.clue[d][i]), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const size = b => b.n * rows(b), mine = b => span(size(b)).filter(i => !fixed(b).includes(i)), still = (b, h) => h.map((v, i) => fixed(b).includes(i) ? v : 0);   // 自分の柱のマス／自分の柱を立てる前の高さ
export const only = (b, keep) => ({ ...b, clue: b.clue.map((l, d) => l.map((v, i) => keep(d, i) ? v : 0)) }), drop = (b, d, i) => only(b, (e, j) => e !== d || j !== i);   // 数を、keep の分だけ残す／1 つ外す

// ── 分かる事に合う形 ──
/* 側 d の i 番めから見た列で、自分の柱をどう立てても、見える物が同じか：見える物の全部を、1 つの文字に。hid 雪けむりの下の切り株／sum 1 なら、見えるのは合計だけ
   once 1 なら、何も立てずに 1 度見るだけ */
const SIG = new Map();
function sig(b, d, i, h, hid, { sum = 0, once = 0 } = {}) {
  const l = lineOf(b, d, i), held = l.map(c => +fixed(b).includes(c)), fix = l.map((c, k) => held[k] && h[c]), up = l.map(c => (b.mist.includes(c) ? hid : b.stump || []).includes(c) ? STUMP : 0);
  const key = [b.n, sum, once, held, fix, up].join('|');
  if (SIG.has(key)) return SIG.get(key); let out = '';
  for (let t = 0; t < (once ? 1 : (b.n + 1) ** l.length); t++) {
    const v = l.map((_, k) => Math.floor(t / (b.n + 1) ** k) % (b.n + 1)); if (v.some((x, k) => held[k] && x)) continue; let top = 0, n = 0;
    l.forEach((_, k) => { const x = v[k] || fix[k], y = x + up[k]; if (x && y > top) { top = y; n += x; if (!sum) out += k; } }); out += sum ? n + '.' : '.';
  }
  SIG.set(key, out); return out;
}
const lined = (b, l) => l.some(c => b.mist?.includes(c)), peeks = b => stones(b).filter(k => lined(b, lineOf(b, ...k)));   // のぞくと、雪けむりがある石
// のぞく石を使わなくても、高さがちょうど分かる雪けむり：てこの向かいの床に、自分の柱を立てて量る（はじめから止まっている床は、くさびをぬくと、向かいの帯の柱とくらべられる）
const gauged = b => (b.mist || []).filter(m => b.beam?.includes(m) && (b.held || !b.beam.every(c => fixed(b).includes(c))));
const lanes = b => b.me == null ? [null] : [0, 1, 2], stood = c => c == null ? [] : [c];   // 決める時に立てる、敷石の道
/* 形の列 [{ h, up 床の番, hid 雪の下の切り株, line 線の角 }]。o で、使わない手がかりを決める（書かなければ、全部使う）
   side(d) 使う数の side／wall・now・peep・gauge：0 なら、線・雪けむりの影・のぞいて測る事・壁の光る数を、使わない／once 1 なら、壁の光る数は 1 度読むだけ／here 1 なら、いま光る角の影だけを見て、線もその角の物と思う
   flat 1 なら、切り株を忘れる／empty 雪けむりの中に、何もないかもしれないと思うか（書かなければ、本当に空の所がある盤だけ）／ups 上がっている床の番（書かなければ、重さで決まる。止められる盤では、どれでも）／lie うその数／count 1 なら、合計の数も本数と読む
   lane 決める時に立つ道の列（書かなければ、どの道でも。null は、自分の頭が数に入らないと思う） */
export function cands(b, o = {}) {
  const e = o.flat ? { ...b, stump: [] } : b, r = o.count ? { ...b, sum: [] } : b, truth = b.sol.flat(), out = [], st = nums(b).filter(([d]) => !o.side || o.side(d)), lie = o.lie ?? b.lie ?? 0, mist = b.mist || [];
  const real = (b.stump || []).filter(c => mist.includes(c)), hids = b.stump && mist.length ? subsets(mist) : [real], turns = b.turn && !o.here ? span(4) : [b.light];
  const line = b.line == null || o.wall === 0 ? null : goal(b), dark = o.now === 0 || b.light == null || !mist.length ? [] : turns.map(c => [c, shade(b, still(b, truth), c)]);
  const fog = (o.peep === 0 || !mist.length || b.beam ? [] : peeks(b).map(k => [k, {}])).concat(o.gauge === 0 || !mist.length ? [] : (b.gauge || []).map(k => [k, { sum: 1, once: o.once || 0 }])).map(([k, m]) => [k, m, sig(b, ...k, truth, real, m)]), sure = o.peep === 0 ? [] : gauged(b);
  for (const gone of o.empty ?? hollow(b) ? subsets(mist) : [[]]) for (const h of layouts(b.n, rows(b), gone)) {
    if (b.give?.some(c => h[c] !== truth[c]) || sure.some(c => h[c] !== truth[c]) || dark.some(([c, g]) => !same(shade(b, still(b, h), c), g))) continue;
    for (const hid of hids) {
      if (fog.some(([[d, i], m, s]) => sig(b, d, i, h, hid, m) !== s)) continue;
      const f = hids.length > 1 ? { ...e, stump: [...(e.stump || []).filter(c => !mist.includes(c)), ...hid] } : e;
      for (const up of o.ups || (!b.beam ? [0] : b.lock ? [0, 1, 2] : [tilt(b, h)])) {
        const top = tops(f, h, up); for (const lane of o.lane || lanes(b)) {
          let miss = 0; for (const [d, i] of st) if (tell(r, d, i, h, top, stood(lane)) !== b.clue[d][i] && ++miss > lie) break; if (miss !== lie) continue;
          for (const c of line ? turns : [null]) if (!line || onLine(shade(b, top, c), line)) out.push({ h, up, hid, line: c, lane });
        }
      }
    }
  }
  return out;
}
export const entry = (b, c) => [mine(b).map(i => c.h[i]), c.up, c.line].join('|'), ways = (b, l) => new Set(l.map(c => entry(b, c))).size;   // 入れる形。雪けむりの中か、立つ道だけがちがう物は、同じ
const truly = b => entry(b, { h: b.sol.flat(), up: b.at || 0, line: b.line });

/* ── 人の考え方：1 度に 1 つの列（か、影の山 1 つ）だけを見て、マスごとの候補を消す。行きづまったら、1 つ仮に置いて、合わなくなるのを確かめる。雪けむりの高さは、もう測ってある ──
   組 { cells, all そこに入れられる並びの全部 }。liars うそと決めた石 */
const rowsOf = (n, k) => k === n ? P[n] : span(n ** k).map(t => span(k).map(j => Math.floor(t / n ** j) % n + 1)).filter(l => new Set(l).size === k);   // ちがう高さ k 本の並び
function groups(b, o = {}) {
  const gone = hollow(b) ? b.mist.filter(i => !b.sol.flat()[i]) : [], out = [], rise = tops(b, new Array(size(b)).fill(1), b.at || 0).map(v => v - 1);
  const fits = (p, l, d, i) => {
    const q = d % 2 ? [...p].reverse() : p, c = d % 2 ? [...l].reverse() : l; let top = 0, n = 0;
    q.forEach((x, k) => { const t = x + rise[c[k]]; if (x && t > top) { top = t; n += b.sum?.includes(d) ? x : 1; } });
    if (d === 2 && i === b.me && top < 3) n++;                                        // 答えの道に立つ、自分の頭
    return (n === b.clue[d][i]) !== !!o.liars?.some(k => k[0] === d && k[1] === i);
  };
  if (b.beam && !b.lock) out.push({ cells: b.beam, all: span(b.n ** 2).map(t => [t % b.n + 1, Math.floor(t / b.n) + 1]).filter(l => tilt({ beam: [0, 1] }, l) === (b.at || 0)) });
  for (const d of [0, 2]) for (const i of span(d ? b.n : rows(b))) {
    const l = lineOf(b, d, i), ends = [[d, i], [d + 1, i]].filter(([d, i]) => b.clue[d][i]), full = l.filter(c => !gone.includes(c)), all = rowsOf(b.n, full.length).map(p => l.map(c => gone.includes(c) ? 0 : p[full.indexOf(c)]));
    out.push({ cells: l, all: all.filter(p => ends.every(e => fits(p, l, ...e))) });
  }
  if (b.line != null) slant(b.n, o.at ?? b.line).forEach((l, u) => goal(b)[u] && out.push({ cells: l, all: span(b.n ** l.length).map(t => l.map((_, k) => Math.floor(t / b.n ** k) % b.n + 1)).filter(v => Math.max(...v) === goal(b)[u]) }));
  return out;
}
// いつも、思いうかべる並びがいちばん少ない組から使う。n 使った組の数／max いちばん多かった並びの数（6 くらいまでなら、頭の中でできる）／bad 合わなくなった
function sweep(gs, cand) {
  const r = { n: 0, max: 0, bad: false };
  for (;;) {
    let best = null;
    for (const { cells: l, all } of gs) {
      const ok = all.filter(p => p.every((v, k) => cand[l[k]].has(v))); if (!ok.length) { r.bad = true; return r; } if (best && ok.length >= best.k) continue;
      const left = l.map((_, k) => new Set(ok.map(p => p[k]))); if (l.some((c, k) => left[k].size < cand[c].size)) best = { k: ok.length, l, left };
    }
    if (!best) return r; r.n++; r.max = Math.max(r.max, best.k); best.l.forEach((c, k) => { cand[c] = best.left[k]; });
  }
}
// { steps 使う組の数, max いちどに思いうかべる並び, guess 仮に置く回数（合う並びがなければ −1 から下）, left 決まらずに残ったマス }。o.guess 0 なら、仮に置かない
export function grade(b, o = {}) {
  const gs = groups(b, o), cand = span(size(b)).map(c => new Set(fixed(b).includes(c) ? [b.sol.flat()[c]] : P[b.n][0]));
  let { n: steps, max, bad } = sweep(gs, cand), guess = 0; const left = () => cand.filter(s => s.size > 1).length; if (bad) return { steps, max, guess: -1 };
  while (left() && o.guess !== 0) {
    let hit = false;
    for (const c of cand.keys()) for (const v of hit || cand[c].size < 2 ? [] : [...cand[c]]) {
      const t = cand.map(s => new Set(s)); t[c] = new Set([v]); if (hit || !sweep(gs, t).bad) continue; cand[c].delete(v); guess++; hit = true;
      const more = sweep(gs, cand); steps += more.n; max = Math.max(max, more.max); if (more.bad) return { steps, max, guess: -1 - guess };
    }
    if (!hit) return { steps, max, guess: 99, left: left() };
  }
  return { steps, max, guess, left: left() };
}
// うそのある盤：どの石がうそか、の場合を全部ためした時の、手の合計と、仮に置く回数の合計
export function trials(b) {
  const r = { 場合: 0, 手: 0, 仮: 0 };
  for (const liars of choose(b.lie, nums(b))) { const g = grade(b, { liars }); r.場合++; r.手 += g.steps; r.仮 += g.guess < 0 ? -1 - g.guess : g.guess; } return r;
}

/* ── 1 つ前の段までの考えだけで解く人：その人が正しいと思う形の列（空なら、つじつまが合わない。null なら、とちゅうで止まる） ── */
const facing = b => nums(b).filter(([d, i]) => b.clue[d][i] === 1 && b.clue[d ^ 1][i] === 1);   // 向かいあう 1 と 1
// どの列の数か書いていない数を、東と南の列へ、思いつくままに当てはめた時の、合う形の全部
const guessed = b => { const go = (k, clue) => k === b.loose.length ? cands({ ...b, clue }) : [1, 3].flatMap(d => span(b.n).flatMap(i => clue[d][i] ? [] : go(k + 1, clue.map((l, e) => e === d ? l.map((v, j) => j === i ? b.clue[b.loose[k][0]][b.loose[k][1]] : v) : l)))); return go(0, b.clue.map((l, d) => d % 2 ? l.map(() => 0) : l)); };
export const BEFORE = {
  // 45 ①測らない ②雪けむりの中には、かならず柱があると思う ③まっすぐ決め石へ行く ④自分の頭は、数に入らない所に置く物だと思う
  45: [b => cands(b, { peep: 0 }), b => cands(b, { empty: 0 }), b => cands(b, { lane: [1] }), b => cands(b, { lane: [null] })],
  // 46 ①切り株を忘れる ②床は、はじめに上がっているほうが、上がったままと思う ③床は、いつも重さで決まると思う ④くさびをぬいて、重さで決まる形にする
  46: [b => cands(b, { flat: 1 }), b => cands(b, { ups: [3 - b.at] }), b => cands({ ...b, lock: 0 }, { peep: 0 }), b => cands(b, { ups: [tilt(b, b.sol.flat())] })],
  // 47 ①うそはない ②うそはないと思い、のぞかない ③向かいあう 1 と 1 は、片方だけうそ ④正直な石だけを使う
  47: [b => cands(b, { lie: 0 }), b => cands(b, { lie: 0, peep: 0 }), b => cands(b).filter(({ h }) => facing(b).some(([d, i]) => tell(b, d, i, h, h) === 1)), b => cands(b, { side: () => false, lie: 0 })],
  // 48 ①どれも本数と読む ②どの列の数かを、確かめない ③のぞかない ④壁の合計は、1 度読むだけ／49 ①壁を見ない ②はじめに光る角の影だけを見る ③線は、いま光る角の物と思う ④動かない影を、線とくらべない
  48: [b => cands(b, { count: 1 }), b => guessed(b), b => cands(b, { peep: 0 }), b => cands(b, { once: 1 })],
  49: [b => cands(b, { wall: 0 }), b => cands(b, { here: 1 }), b => cands(b, { here: 1 }), b => cands(b, { now: 0 })],
};
export const fooled = (b, id, s) => { const l = BEFORE[id][s](b); return !!l?.length && ways(b, l) === 1 && entry(b, l[0]) === truly(b); };   // 前の考えのままで、正しい答えに着いてしまうか

// ── 作るほう ──
const blank = (h, n = 4) => ({ n, clue: span(4).map(() => new Array(n).fill(0)), sol: span(h.length / n).map(r => h.slice(r * n, r * n + n)) });
const fill = b => { const h = b.sol.flat(), top = tops(b, h, b.at || 0); return { ...b, clue: b.clue.map((l, d) => l.map((_, i) => tell(b, d, i, h, top))) }; };   // ふちの数を全部入れる
export const alone = b => ways(b, cands(b)) === 1;
// ふえない手がかりを外す（keep は外さない）
export const thin = (b, rnd, keep = []) => { for (const t of shuffle(nums(b), rnd)) if (!keep.some(k => same(k, t))) { const e = drop(b, ...t); if (alone(e)) b = e; } return b; };
const any = (rnd, n = 4) => blank(one(squares(n, n), rnd), n), sorted = l => [...l].sort((x, y) => x - y), pick = (n, l, rnd) => sorted(shuffle(l, rnd).slice(0, n));
const giving = (b, n, rnd) => ({ ...b, give: pick(n, mine(b), rnd) }), sides = n => span(4).flatMap(d => span(n).map(i => [d, i]));
export const half = (b, key, id) => ways(b, id === 48 ? cands(b, { side: d => d % 2 === +(key === 'b'), ...key === 'a' && { gauge: 0 } }) : key === 'a' ? cands(only(b, () => false)) : cands(b, { wall: 0, now: 0 }));
const both = (b, id) => ({ a: half(b, 'a', id), b: half(b, 'b', id) }), shared = v => Math.min(v.a, v.b) >= 6;
const above = b => { const t = still(b, b.sol.flat()), g = goal(b); return span(4).filter(c => shade(b, t, c).some((x, u) => g[u] && x > g[u])); };   // 動かせない影が、線をこえる角
const levels = (b, o) => new Set(cands(b, o).map(c => b.mist.map(i => c.h[i]).join())).size;   // 雪けむりの柱の高さの、ありえる組の数
// 仮に置かなくても、頭の中で解けて（一度に 6 通りまで）、steps 手より短くない
const fair = (ok, b, values = {}, steps = 0) => { const g = grade(b); return { ok: !!ok && g.guess === 0 && g.max < 7 && g.steps >= steps, ...values, 手: g.steps, 一度に: g.max }; };
// てこの床の盤：a は自分の柱、m は雪けむり。答えの形では、いつも m が上がっている（はじめは、a の床が上がっている）。lock なら、m のほうが段が多いのに、上がっている
function lever(rnd, gives, lock) {
  const h = any(rnd), [a, m] = shuffle(span(16), rnd), beam = sorted([a, m]), sol = h.sol.flat(); if (lock ? sol[a] >= sol[m] || sol[m] === 4 : sol[a] <= sol[m]) return null;
  const b = giving(fill({ ...h, mist: [m], beam, at: beam.indexOf(m) + 1, ...lock && { lock: 1, part: 1 } }), gives, rnd); return !b.give.includes(a) && alone(b) ? thin(b, rnd) : null;
}
/* 段ごとに { hand 手で組んだ盤 | get(rnd) → 盤か null, ok(盤) → { ok, 値… } この段の発見が、どうしても要る事 } */
const spec = {
  45: [
    // 数 → のこり 2 本のどちらか。雪けむりを測らないと、2 通り
    { hand: { n: 3, h: 1, clue: [[1], [0], [], []], sol: [[3, 2, 1]], mist: [1], peek: [[1, 0]], me: 1 }, ok: b => { const k = ways(b, cands(b, { peep: 0 })); return fair(k === 2, b, { 測らないと: k }); } },
    // 「1」の石のすぐ前が、動かない 2 段：その列に 3 段はない → 雪けむりの 1 つは、中に何もない（となりの雪けむりより手前なのに、暗い）
    { hand: { n: 3, clue: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [1, 0, 0]], sol: [[1, 3, 2], [0, 2, 1], [2, 1, 3]], mist: [3, 4], give: [6], peek: [[0, 1], [1, 1]], me: 1 },
      ok: b => { const k = ways(b, cands(b, { peep: 0 })), full = cands(b, { empty: 0, peep: 0 }).length; return fair(k > 1 && !full, b, { 測らないと: k, 柱があると思うと: full }); } },
    // 全部見えていて、合う形は 1 つ。でも、まっすぐ決め石へ行くと、どんな形でも合わない：まん中の石が、自分の頭も数える
    { hand: { n: 3, h: 2, clue: [[2, 0], [0, 0], [0, 2, 0], [0, 0, 0]], sol: [[2, 1, 3], [3, 2, 1]], give: [4], me: 0 },
      ok: b => { const own = cands(b, { lane: [null] }), front = cands(b, { lane: [1] }); return fair(own.length === 1 && entry(b, own[0]) === truly(b) && !front.length, b, { 自分を数えないと: own.length, まっすぐ行くと: front.length }); } },
    // 空の台が 2 つ。C の列は、台が 2 つなのに「3」：自分がそこに立つ。まん中に立つと、まん中は 1 多く、C は 1 たりない
    { hand: { n: 3, clue: [[0, 0, 0], [0, 0, 0], [0, 1, 3], [0, 0, 0]], sol: [[3, 2, 1], [1, 0, 2], [2, 1, 0]], mist: [4, 8], give: [0, 6], me: 2 },
      ok: b => { const l = [null, 0, 1, 2].map(c => ways(b, cands(b, { lane: [c] }))); return fair(l.join() === '0,0,0,1' && !cands(b, { empty: 0 }).length, b, { '自分を数えない・A・B・C の道': l.join('・') }); } },
  ],
  46: [
    { hand: { n: 3, h: 1, clue: [[3], [0], [], []], stump: [1], sol: [[2, 1, 3]] }, ok: () => ({ ok: true }) },
    // てこの床：向かいの床に自分の柱を立てて、中の柱を量る。はじめに上がっている床が、そのまま上がっていると思うと、まちがった形ができる
    { get: rnd => lever(rnd, 4 + int(rnd, 3)), ok: b => {
      const no = [0, 1, 2].filter(u => u !== b.at).map(at => grade({ ...b, at })), any = ways(b, cands(b, { peep: 0 }));
      return fair(BEFORE[46][1](b).length && any > 1 && no.every(g => g.guess === -1) && nums(b).length > 1 && nums(b).length < 6 && wrong(b, b.sol.flat(), 0).length, b, { 数: nums(b).length, 量らないと: any, 'ほかの傾きだと合わなくなるまでの手': no.map(g => g.steps).join('と') }, 5);
    } },
    // かぎ：重さのままの傾きだと、合う形がない。重さで上げて、止めてから、柱を入れかえる
    { get: rnd => lever(rnd, 4 + int(rnd, 3), 1), ok: b => {
      const free = [0, 1, 2].map(at => grade({ ...b, lock: 0, at })), no = [0, 1, 2].filter(u => u !== b.at).map(at => grade({ ...b, at })), any = ways(b, cands(b, { peep: 0 }));
      return fair(!BEFORE[46][2](b).length && b.at && free.every(g => g.guess === -1) && no.every(g => g.guess === -1) && nums(b).length < 6, b, { 数: nums(b).length, 量らないと: any, '重さのままだと合わなくなるまでの手': free.map(g => g.steps).join('と'), 'ほかの形で止めると合わなくなるまでの手': no.map(g => g.steps).join('と') }, 5);
    } },
    /* はじめから止まっている床：帯の 3 段が下、雪けむり（これも 3 段）が上。傾きは「中のほうが軽い」と言うのに、4 段を手前に立てても、中は光る（3 段か 4 段）→ 止まっている傾きは、重さを言わない
       どちらかを決めるには、くさびをぬいてつり合いを見るしかないが、床の上に自分の柱がないので、もう 2 度と、中は上がらない → 量ってから、はじめから */
    { get: rnd => {
      const h = one(squares(4, 4), rnd), threes = shuffle(span(16).filter(i => h[i] === 3), rnd), [g, m] = threes, beam = sorted([g, m]), b = fill({ ...blank(h), mist: [m], beam, at: beam.indexOf(m) + 1, lock: 1, held: 1, part: 1 });
      const see = one(sides(4).filter(k => lineOf(b, ...k).indexOf(m) > 0 && !lineOf(b, ...k).slice(0, lineOf(b, ...k).indexOf(m)).includes(g)), rnd), front = lineOf(b, ...see).slice(0, lineOf(b, ...see).indexOf(m)), give = [g], few = 5 + int(rnd, 4);
      while (give.length < few) { const i = int(rnd, 16); if (![...give, m, ...front].includes(i)) give.push(i); }
      const e = { ...drop(b, ...see), peek: [see], give: sorted(give) }; return alone(e) ? thin(e, rnd) : null;
    }, ok: b => {
      const no = [0, 3 - b.at].map(at => grade({ ...b, at })), stay = cands({ ...b, beam: null, lock: 0, at: 0, stump: b.mist }).filter(c => c.hid.length);   // stay：ぬかずに、のぞき窓だけで考える時
      return fair(!BEFORE[46][3](b).length && no.every(g => g.guess === -1) && ways(b, stay) > 2 && new Set(stay.map(c => c.h[b.mist[0]])).size > 1 && nums(b).length < 6, b, { 数: nums(b).length, ぬかないと: ways(b, stay), 'ほかの形で止めると合わなくなるまでの手': no.map(g => g.steps).join('と') }, 5);
    } },
  ],
  47: [
    { get: rnd => { const b = giving(fill(any(rnd)), 5, rnd), l = shuffle(nums(b), rnd).slice(0, 5), e = only(b, (d, i) => l.some(k => same(k, [d, i]))), [d, i] = l[0]; if (e.clue[d][i] === 1 || b.clue[d ^ 1][i] !== 1) return null; e.clue[d][i] = 1; e.clue[d ^ 1][i] = 1; e.lie = 1; return alone(e) ? e : null; },
      ok: b => ({ ok: facing(b).length === 2, ...trials(b) }) },
    // うそなしでも 1 つできる（のぞかなければ）。のぞいた列には数がないので、だれがうそかは、見えた物から考える
    { get: rnd => {
      const b = any(rnd), d = int(rnd, 4), i = int(rnd, 4), l = lineOf(b, d, i), f = fill({ ...b, mist: l }), e = { ...giving(f, 3, rnd), peek: [[d, i]] }, keep = shuffle(nums(f).filter(k => !(k[0] >> 1 === d >> 1 && k[1] === i)), rnd).slice(0, 5);
      const g = only(e, (x, y) => keep.some(k => same(k, [x, y]))), [x, y] = keep[0];
      g.clue[x][y] = one([1, 2, 3].filter(v => v !== f.clue[x][y]), rnd); g.lie = 1; if (!alone(g)) return null;
      const t = thin(g, rnd, [[x, y]]); return ways(t, cands(t, { lie: 0, peep: 0 })) === 1 ? t : null;
    }, ok: b => { const k = ways(b, cands(b, { peep: 0 })), t = trials(b); return { ok: ways(b, cands(b, { lie: 0, peep: 0 })) === 1 && k > 1 && !cands(b, { lie: 0 }).length && t.仮 === 0 && t.手 >= 10, のぞかないと: k, ...t }; } },
    // 向かいあう 1 と 1 が、両方うそ
    { get: rnd => {
      const b = giving(fill(any(rnd)), 5, rnd), d = 2 * int(rnd, 2), i = int(rnd, 4), pair = [[d, i], [d + 1, i]]; if (pair.some(([d, i]) => b.clue[d][i] === 1)) return null;
      const l = shuffle(nums(b).filter(k => !pair.some(p => same(p, k))), rnd).slice(0, 4), e = only(b, (d, i) => [...pair, ...l].some(k => same(k, [d, i])));
      for (const [d, i] of pair) e.clue[d][i] = 1; e.lie = 2; return alone(e) ? e : null;
    }, ok: b => { const t = trials(b); return { ok: facing(b).length === 2 && t.仮 < 2, ...t }; } },
    // 全部うそ
    { get: rnd => { const b = giving(fill(any(rnd)), 4, rnd), l = shuffle(nums(b), rnd).slice(0, 7), e = only(b, () => false); for (const [d, i] of l) e.clue[d][i] = one([1, 2, 3].filter(v => v !== b.clue[d][i]), rnd); e.lie = 7; return alone(e) ? e : null; },
      ok: b => { const g = grade(b, { liars: nums(b) }); return { ok: nums(b).length === b.lie && g.guess >= 0 && g.guess < 2, ...g }; } },
  ],
  48: [
    // 1 列だけ。どちらのはしの数にも、いまの形で動く、火のような数がならぶ
    { get: rnd => { const b = fill({ ...blank(one(P[4], rnd)), h: 1, wall: 1, sum: [1, 3], gauge: [[0, 0], [1, 0]] }); return alone(only(b, d => d < 2)) ? only(b, d => d < 2) : null; }, ok: b => { const v = both(b, 48); return fair(shared(v) && b.clue[1][0] > 4 && b.clue[0][0] > 1, b, v); } },
    // 壁 b の数は、どの列の物か書いていない：柱を立てて、どの数が動くかで確かめる
    { get: rnd => {
      const f = fill({ ...giving(any(rnd), int(rnd, 2), rnd), wall: 1, sum: [1, 3] }), loose = shuffle([1, 3].flatMap(d => span(4).map(i => [d, i])), rnd).slice(0, 3), b = only(f, (d, i) => d % 2 === 0 || loose.some(k => same(k, [d, i])));
      if (new Set(loose.map(([d, i]) => b.clue[d][i])).size < 3 || new Set(loose.map(k => k[0])).size < 2 || half(b, 'b', 48) < 6 || !alone(b)) return null;
      const t = thin(b, rnd, loose); return { ...t, loose };
    }, ok: b => {
      const v = both(b, 48), g = guessed(b);
      return fair(shared(v) && nums(b).length < 6 && b.loose.every(k => !alone(drop(b, ...k))) && ways(b, g) > 9, b, { ...v, どの列か確かめないと: ways(b, g) }, 6);
    } },
    // のぞく石のある列は、全部が雪けむり
    { get: rnd => {
      const b = any(rnd), d = one([1, 3], rnd), i = int(rnd, 4), l = lineOf(b, d, i), f = fill({ ...giving({ ...b, mist: l }, 1 + int(rnd, 2), rnd), wall: 1, sum: [1, 3] }), e = only(f, (e, j) => (e & 2) === (d & 2) || rnd() < 0.4);
      return alone(e) ? thin(e, rnd, [[d, i]]) : null;
    }, ok: b => {
      const v = both(b, 48), l = b.mist, row = c => l.map(i => c.h[i]).join(''), kinds = o => new Set(cands(b, o).map(row)).size, k = nums(b).find(k => lineOf(b, ...k).every(c => l.includes(c)) && k[0] % 2);
      const sum = k && new Set(cands(only(b, (d, i) => same([d, i], k))).map(row)).size, lit = k && seen(lineOf(b, ...k), b.sol.flat()).length;
      return { ok: shared(v) && sum === 1 && lit > 1 && kinds({ side: () => false }) > 1 && kinds({ peep: 0 }) > 1, ...v, のぞくだけ: kinds({ side: () => false }), 壁だけ: kinds({ peep: 0 }), 両方で: sum };
    } },
    // のぞく石はなく、壁の合計が、いまの形で動く
    { get: rnd => {
      const b = any(rnd), d = one([1, 3], rnd), [i, j] = pick(2, span(4), rnd), gauge = [[d, i], [d, j]], mist = sorted(gauge.flatMap(k => shuffle(lineOf(b, ...k), rnd).slice(0, 2))), f = fill({ ...giving({ ...b, mist }, int(rnd, 3), rnd), wall: 1, sum: [1, 3], gauge });
      const e = only(f, e => e % 2 === 0); return alone(e) ? thin(e, rnd) : null;
    }, ok: b => { const v = both(b, 48), k = levels(b, { once: 1 }), w = ways(b, cands(b, { once: 1 })); return fair(shared(v) && w > 2 && k > 2 && levels(b, {}) === 1, b, { ...v, '1 度読むだけだと': w, 高さは: k }); } },
  ],
  49: [
    { get: rnd => { const b = fill({ ...giving(any(rnd), 2 + int(rnd, 2), rnd), light: 0, line: 0 }); return half(b, 'a', 49) >= 6 && alone(b) ? thin(b, rnd) : null; }, ok: b => { const v = both(b, 49); return fair(shared(v) && !same(goal(b), [...goal(b)].reverse()), b, v); } },   // 左右が同じ形の線は、どちらの端がどの角か、確かめられない
    // どの角からも、山のてっぺんにならない雪けむりがある：影では高さが決まらず、のこりは、列の決まりと数で
    { get: rnd => {
      const b = any(rnd), mist = pick(5, span(16), rnd), f = giving(fill({ ...b, mist, light: int(rnd, 4), turn: 1 }), int(rnd, 2), rnd); return alone(f) ? thin(f, rnd) : null;
    }, ok: b => {
      const v = both(b, 49), w = ways(b, cands(b, { here: 1 })), other = ways(b, cands({ ...b, light: b.light ^ 1 }, { here: 1 })), t = still(b, b.sol.flat()), sky = span(4).map(c => shade(b, t, c));
      const raw = span(4 ** b.mist.length).map(k => b.mist.map((_, j) => Math.floor(k / 4 ** j) % 4 + 1)).filter(l => { const h = t.map((x, i) => b.mist.includes(i) ? l[b.mist.indexOf(i)] : x); return sky.every((g, c) => same(shade(b, h, c), g)); }).length;
      return fair(shared(v) && Math.min(w, other) > 1 && raw > 1 && raw < 9 && levels(b, {}) === 1, b, { ...v, 'はじめの角だけだと': w, となりの角だけだと: other, 影だけだと: raw }, 6);
    } },
    // 線は、いま光っているのとはちがう角の物
    { get: rnd => {
      const line = int(rnd, 4), light = (line + 1 + int(rnd, 3)) % 4, b = fill({ ...giving(any(rnd), 2 + int(rnd, 2), rnd), light, line, turn: 1 });
      return half(b, 'a', 49) >= 6 && alone(b) ? thin(b, rnd) : null;
    }, ok: b => { const v = both(b, 49), no = span(4).filter(c => c !== b.line).map(at => grade(b, { at })); return fair(shared(v) && nums(b).length < 5 && no.every(g => g.guess === -1), b, { ...v, 'ほかの角だと合わなくなるまでの手': no.map(g => g.steps).join('と') }); } },
    // 雪けむりの影と、どの角の物か分からない線：動かせない影が線をこえる角は、線の角ではない
    { get: rnd => {
      const line = int(rnd, 4), light = (line + 1 + int(rnd, 3)) % 4, b = fill({ ...any(rnd), mist: pick(3 + int(rnd, 2), span(16), rnd), light, line, turn: 1, gap: pick(2 + int(rnd, 2), span(7), rnd), give: [] });
      return above(b).length === 3 && half(b, 'a', 49) >= 6 && alone(b) ? thin(b, rnd) : null;
    }, ok: b => {
      const v = both(b, 49), w = cands(b, { now: 0 });
      return fair(shared(v) && above(b).length === 3 && nums(b).length < 4 && new Set(w.map(c => c.line)).size > 2, b, { ...v, 影と線をくらべないと: ways(b, w), その時の角: new Set(w.map(c => c.line)).size, 影で分かる高さ: levels(b, { wall: 0 }) }, 5);
    } },
  ],
};
const make = (rnd, c, site, s) => { const b = c.hand || c.get(rnd); return b && !fooled(b, site.id, s) && c.ok(b).ok ? b : null; };

// ── 確かめるほう：作るほうとは別に書いた解き手。マスを 1 つずつ埋め、全部埋まったら、ふちの数・影を数える ──
function answers(b, cap = 2) {
  const { n, h: H = n, clue, mist = [], give = [], stump = [], beam = [], lie = 0, sum = [] } = b, g = new Array(n * H).fill(0), out = [], sol = i => b.sol[Math.floor(i / n)][i % n];
  let up = -1;
  const high = i => g[i] + (stump.includes(i) || i === up ? STUMP : 0), said = (len, at, add) => { let top = 0, k = 0; for (let j = 0; j < len; j++) if (high(at(j)) > top) { top = high(at(j)); k += add ? g[at(j)] : 1; } return k; };
  const peak = (c, u, f) => { let top = 0; for (let r = 0; r < H; r++) for (let x = 0; x < n; x++) if ([x + r, x - r + n - 1, 2 * n - 2 - x - r, n - 1 - x + r][c] === u) top = Math.max(top, f(r * n + x)); return top; };
  const whole = () => {
    if (beam.length && !b.lock) { const [x, y] = beam; if (up !== (g[x] < g[y] ? x : g[x] > g[y] ? y : -1)) return []; }
    const miss = lane => {                                                            // lane：決める人が立つ道（まっすぐ南）。その列に 3 段より高い物も 3 段もなければ、北の石に頭が見える
      let k = 0; for (let i = 0; i < H; i++) for (const [d, at] of [[0, j => i * n + j], [1, j => i * n + n - 1 - j]]) if (clue[d][i] && said(n, at, sum.includes(d)) !== clue[d][i]) k++;
      for (let i = 0; i < n; i++) for (const [d, at] of [[2, j => j * n + i], [3, j => (H - 1 - j) * n + i]]) if (clue[d][i] && said(H, at, sum.includes(d)) + (d === 2 && lane === i && Array.from({ length: H }, (_, j) => high(j * n + i)).every(v => v < 3)) !== clue[d][i]) k++;
      return k;
    };
    if ((b.me == null ? [-1] : [0, 1, 2]).every(c => miss(c) !== lie)) return [];
    if (b.line == null) return [null]; const want = Array.from({ length: 2 * n - 1 }, (_, u) => b.gap?.includes(u) ? 0 : peak(b.line, u, sol));
    return (b.turn ? [0, 1, 2, 3] : [b.light]).filter(c => want.every((v, u) => !v || peak(c, u, high) === v));
  };
  const fill = i => {
    if (out.length >= cap) return; if (i === g.length) { for (const c of whole()) out.push({ g: [...g], up, c }); return; } if (!sol(i)) { fill(i + 1); return; }
    for (let v = 1; v <= n; v++) {
      let ok = !mist.includes(i) && !give.includes(i) || v === sol(i);
      for (let j = i - 1; j >= 0 && ok; j--) if (g[j] === v && (j % n === i % n || Math.floor(j / n) === Math.floor(i / n))) ok = false;
      if (ok) { g[i] = v; fill(i + 1); g[i] = 0; }
    }
  };
  for (up of [-1, ...beam]) fill(0); return out;
}
export function check(id, s, b) {
  const l = answers(b), knows = ways(b, cands(b)), lies = nums(b).filter(([d, i]) => tell(b, d, i, b.sol.flat(), tops(b, b.sol.flat(), b.at || 0), stood(b.me)) !== b.clue[d][i]);
  const few = Math.min(...nums(b).filter(k => !lies.some(t => same(t, k))).map(t => ways(b, cands(drop(b, ...t))))), { ok, ...v } = spec[id][s].ok(b), was = BEFORE[id][s](b);
  return {   // 分かる事に合う形が 1 つ・うその石のほかを、1 つかくした時に、ほかの答えが出ること
    ok: l.length === 1 && lies.length === (b.lie || 0) && same(l[0].g, b.sol.flat()) && l[0].up === (b.at ? b.beam[b.at - 1] : -1) && (l[0].c ?? null) === (b.line ?? null) && knows === 1 && !(few < 2) && ok && !fooled(b, id, s) && !peeps().ちがう,
    values: { 答え: l.length, 立てる柱: mine(b).length, '1 つかくすと': few === Infinity ? '—' : few, 前の考えだけだと: was ? was.length ? `${ways(b, was)} 通り` : '合わない' : '止まる', ...v }
  };
}

// ── 体で解く：見える物だけで解き、柱を 1 本ずつのばす ──
// 柱 i を、高さ h にする。柱はこみあっているので、寄ってから、そちらを向く（近いだけでは、となりをさわる）
const LABEL = /^(のばす|しずめる)$/, TURN = '灯りを回す', spot = (p, i) => cell(p, p.st[p.v[0]], i);
function face(a, p, i) {
  const at = spot(p, i); if (near(at, a.me) > 1.4) a.go(at, 1.2);
  for (let n = 0; n < 90 && !(near(a.q.aim(a.me)?.at || a.me, at) < 0.1); n++) { const d = near(at, a.me); a.tick((at.x - a.me.x) / d, (at.z - a.me.z) / d); }
}
const raise = (a, p, i, h) => { const v = a.q.view(p), n = (h - v.h[i] + v.n + 1) % (v.n + 1); for (let k = 0; k < n; k++) { face(a, p, i); a.act(LABEL); } };
const stand = (a, p, d, i) => { a.go(edgeAt(p, p.st[p.v[0]], d, i), 0.3); a.wait(1); return a.q.view(p).heads; };
const REST = 'のこりを立てる', KEY = 'かけらを回す';
const own = v => span(v.h.length).filter(i => !v.mist.includes(i) && !v.give.includes(i));
// どの列の物か書いていない数：でたらめに何本か立ててみて、いちばんよく分かれる形で、どの数がどう動くかを読む。返り値：数ごとの [side, 番]
function locate(a, p, crew) {
  const v = a.q.view(p), free = own(v), rnd = mulberry(p.id), value = (l, h) => tell({ n: v.n, sum: [l[0]] }, ...l, h, h), read = () => crew.wall('b').loose.map(k => k.now);
  let now = read(), left = now.map(() => sides(v.n));
  for (let t = 0; t < 9; t++) {
    const h = a.q.view(p).h; left = left.map((l, k) => l.filter(e => value(e, h) === now[k])); if (left.every(l => l.length === 1)) return left.map(l => l[0]);
    const worst = g => Math.max(...left.map(l => Math.max(...l.map(e => l.filter(k => value(k, g) === value(e, g)).length)))), best = span(60).map(() => { const g = [...h]; for (const i of pick(4, free, rnd)) g[i] = int(rnd, v.n + 1); return g; }).sort((x, y) => worst(x) - worst(y))[0];
    for (const i of free) if (best[i] !== h[i]) raise(a, p, i, best[i]); now = read();
  }
  throw new Error('どの列の数か、分からない');
}
/* 盤と、見る石の絵（views）に合う形の列。lines：どの列の物か書いていない数の、列 */
function readings(v, views, lines) {
  const b = { n: v.n, h: v.rows, ...v.beam.length && { beam: v.beam }, clue: [0, 1, 2, 3].map(() => []), sum: [], gauge: [], mist: v.mist, give: v.give }, gone = v.mist.length < 3 && !v.beam.length ? subsets(v.mist) : [[]];
  for (const w of [v, ...views]) { w.loose.forEach((k, j) => { const [d, i] = lines[j]; b.clue[d][i] = k.n; b.sum.push(d); }); for (const { d, i, n, sum } of w.stones) if (n) { b.clue[d][i] = n; if (sum) b.sum.push(d); } for (const { d, i, sum } of w.gauge) { b.gauge.push([d, i]); if (sum) b.sum.push(d); } }
  const sky = views.find(w => w.sky)?.sky, st = span(4).flatMap(d => b.clue[d].flatMap((n, i) => n ? [[d, i, n]] : [])), all = gone.flatMap(l => layouts(v.n, v.rows, l)).filter(h => v.give.every(i => h[i] === v.h[i]));
  return { b, list: [0, 1, 2].slice(0, v.beam.length + 1).flatMap(up => {
    const e = { ...b, stump: v.stump };
    const lane = h => (v.lane == null ? [null] : [0, 1, 2]).find(c => { const top = tops(e, h, up); return st.filter(([d, i, n]) => tell(e, d, i, h, top, stood(c)) !== n).length === v.moon; });   // 数が全部合う、立つ所
    return all.filter(h => !(v.beam.length && v.pin == null && up !== tilt(b, h)) && lane(h) !== undefined).flatMap(h => (!sky?.line ? [null] : v.turn ? span(4) : [v.lamp]).filter(c => c == null || onLine(shade(e, tops(e, h, up), c), sky.line)).map(line => ({ h, up, line, e, lane: lane(h) })));
  }) };
}
/* 分かるまで、いちばんよく分かれる立て方で測る：のぞく・壁の光る数を読む・光る角をかえて、影を見る。crew：{ wall(見る石) → そこで見える物, turn() } */
function measure(a, p, { b, list }, crew) {
  const v0 = a.q.view(p), free = own(v0), key = c => [free.map(i => c.h[i]), c.up, c.line, c.lane].join(), rim = v0.stones.map(k => [k.d, k.i]), hold = v0.mist, up = v0.beam.indexOf(v0.up) + 1;
  const at = (c, h) => tops(c.e, h.map((x, i) => hold.includes(i) ? c.h[i] : x), up), after = (now, set) => { const h = [...now]; for (const [i, x] of set) h[i] = x; return h; };
  for (let t = 0; t < 12 && hold.length && new Set(list.map(key)).size > 1; t++) {
    const now = a.q.view(p).h; let best = null;
    const weigh = (set, guess, look, far = 0) => {
      const by = new Map(); for (const c of list) { const s = guess(c, after(now, set)); by.set(s, (by.get(s) || 0) + 1); }
      const cost = Math.max(...by.values()) * 10 + far + set.filter(([i, x]) => now[i] !== x).length; if (by.size > 1 && (!best || cost < best.cost)) best = { cost, set, guess, look };
    };
    const every = (l, f) => { const m = l.filter(i => free.includes(i)); for (let x = 0; x < (b.n + 1) ** m.length; x++) f(m.map((i, j) => [i, Math.floor(x / (b.n + 1) ** j) % (b.n + 1)])); };
    for (const k of rim) if (lineOf(b, ...k).some(i => hold.includes(i))) every(lineOf(b, ...k), set => weigh(set, (c, h) => seen(lineOf(b, ...k), at(c, h)).join(), () => stand(a, p, ...k).join()));
    for (const [d, i] of b.gauge) every(lineOf(b, d, i), set => weigh(set, (c, h) => String(tell(b, d, i, at(c, h), at(c, h))), () => String(crew.wall('b').gauge.find(g => g.d === d && g.i === i).n), 3));
    if (v0.turn) for (const c of span(4)) weigh([], (w, h) => shade(b, at(w, h), c).join(), () => { while (a.q.view(p).lamp !== c) crew.turn(); return crew.wall('a').sky.now.join(); });
    if (!best) break; for (const [i, x] of best.set) raise(a, p, i, x); const h = a.q.view(p).h, got = best.look(); list = list.filter(c => best.guess(c, h) === got);
  }
  assert(list.length && new Set(list.map(key)).size === 1, `見える物に合う形が ${list.length}`); return list[0];
}
function build(a, p, crew) {
  const v = a.q.view(p), free = own(v), rise = i => raise(a, p, i, c.h[i]), walls = p.co ? p.eyes.map(e => crew.wall(e.key)) : [], r = readings(v, walls, walls.some(w => w.loose.length) && locate(a, p, crew));
  const mine = v.beam.find(i => free.includes(i)), m = v.beam.find(i => i !== mine);   // てこの床：自分の柱を 1 段ずつのばして、つり合う所をさがす。はじめから止まっていれば、ぬいて、どちらが重いかを見て、はじめからにもどす
  if (v.pin) { a.use(p.slot, KEY, 1.4); const { up } = a.q.view(p); r.list = r.list.filter(c => (v.beam[tilt(r.b, c.h) - 1] ?? null) === up); a.use(p.reset, 'はじめから', 1.4); }
  else if (m != null) { let k = 1; for (; k <= v.n; k++) { raise(a, p, mine, k); if (a.q.view(p).up == null) break; } r.list = r.list.filter(c => c.h[m] === k); }
  const c = measure(a, p, r, crew);
  if (v.pin === 0) { raise(a, p, mine, span(v.n + 1).find(k => tilt({ beam: v.beam }, { [mine]: k, [m]: c.h[m] }) === c.up)); a.use(p.slot, KEY, 1.4); }   // 答えの傾きを、重さで作って、止める
  const now = () => a.q.view(p), walk = span(c.h.length).map(i => Math.floor(i / v.n) % 2 ? i - i % v.n * 2 + v.n - 1 : i).filter(i => free.includes(i));
  walk.filter(i => now().h[i] && now().h[i] !== c.h[i]).forEach(rise);
  for (const i of walk) if (now().rest.length) { a.use(p.commit, REST, 1.4); break; } else if (now().h[i] !== c.h[i]) rise(i);   // のこりが決まれば、まとめて立てる
  while (c.line != null && v.turn && a.q.view(p).lamp !== c.line) crew.turn(); if (c.lane != null) a.go(spotAt(p, c.lane), 0.1); a.use(p.commit, '決める', 1.4);
}
const solve = (a, p) => build(a, p, { wall: key => a.eye(p, key), turn: () => a.use(handleAt(p), TURN, 1.2) });
// 2 人で：仲間が、いちばんうしろの見る石に立って、見えた物を言う・灯りを回す
function duo(a, b, p) {
  const far = b.q.site(p.id), at = p.eyes.at(-1), wait = () => { while (!b.idle) a.tick(); a.wait(0.8); }; b.send([{ to: at, stop: 0.7 }]);
  build(a, p, { wall: key => { if (key !== at.key) return a.eye(p, key); wait(); return b.q.view(far); }, turn: () => { b.send([{ to: at, stop: 0.7, label: TURN }]); wait(); } });
}

// ── 考えないボット。柱 1 本（押しつづけて）か、決める 1 回が、1.2 秒 ──
const PRESS = 1.2, FEW = new Map();
// 「のこりを立てる」が出るまでに、自分で立てる本数の、いちばん少ない時（でたらめな順を 60 回ためす）
const least = b => {
  if (FEW.has(b)) return FEW.get(b); const h = b.sol.flat(), rnd = mulberry(1); let few = 16;
  for (let t = 0; t < 60; t++) { const g = still(b, h); let k = 0; for (const i of shuffle(mine(b), rnd)) { if (rest(b, g).length) break; g[i] = h[i]; k++; } few = Math.min(few, k); }
  FEW.set(b, few); return few;
};
function tries(b, pick) {                                                             // pick() の形を立てて決める、を当たるまで
  let was = { h: new Array(size(b)).fill(0), up: 0, line: b.light }, ops = 0; const goal = truly(b), my = mine(b), fresh = least(b) + 2;   // fresh：はじめから・何本か・のこりを立てる
  for (let t = 0; t < 20000; t++) { const g = pick(); ops += Math.min(fresh, my.filter(i => g.h[i] !== was.h[i]).length) + (b.lock ? g.up !== was.up : 0) + (g.line !== was.line) + 1; was = g; if (entry(b, g) === goal && (b.me == null || !wrong(b, g.h, 0, [g.lane]).length)) return { win: true, ops, sec: ops * PRESS }; }
  return { win: false, ops, sec: ops * PRESS };
}
const POOL = new Map(), dumb = {
  // 見える高さと「同じ高さは 1 本」だけを守って、当たるまで
  でたらめ: (b, rnd) => {
    if (!POOL.has(b)) POOL.set(b, cands({ ...only(b, () => false), line: null }, { lie: 0, now: 0, peep: 0, gauge: 0 }).flatMap(c => b.line == null ? [{ ...c, line: b.line }] : (b.turn ? span(4) : [b.light]).map(line => ({ ...c, line }))));
    const l = POOL.get(b); return tries(b, () => one(l, rnd));
  },
  // 1 つ前の段までの考えだけで解く
  近道: (b, rnd, id, s) => { const ops = mine(b).length + 1; return { win: fooled(b, id, s), ops, sec: ops * PRESS }; },
};

// ── 文字での見え方 ──
const NAME = ['西', '東', '北', '南'], WIDE = '０１２３４５６７８９', place = (n, i) => 'ABCD'[i % n] + (Math.floor(i / n) + 1), stone = k => `${NAME[k[0]]}の ${+k[1] + 1} 番めの石`;
function text(v, key) {
  const at = (d, i) => v.stones.find(k => k.d === d && k.i === i), all = l => l.map(i => place(v.n, i)).join('・');
  const step = i => v.h[i] == null ? `光る雪けむり（${place(v.n, i)}${v.up === i ? '・持ち上がった床の上' : ''}）` : `${v.h[i]} 段（${place(v.n, i)}${v.stump.includes(i) ? '・切り株の上' : v.up === i ? '・持ち上がった床の上' : ''}）`;
  if (key != null) {
    if (v.sky) return [`壁の絵：横に ${v.sky.now.length} つならんだ、影の山`, ...v.sky.line ? [`　だいだいの線の高さ（左から）：${v.sky.line.map(h => h ?? '？').join(' ')}${v.sky.line.includes(null) ? '　（？ は、線が雪にうもれて、見えない所）' : ''}`] : [], `　黒い影の高さ（左から）：${v.sky.now.join(' ')}`, ...v.turn ? ['見る石のそばに、回せる取っ手がある'] : []].join('\n');
    if (v.loose.length) return ['壁の絵：四角でかこんだ数が、横に ' + v.loose.length + ' つ。盤のわくは、かかれていない', '　左から：' + v.loose.map(k => `［${k.n}］`).join('　'), '　その下で、火のように光る：' + v.loose.map(k => `［${k.now}］`).join('　')].join('\n');
    const l = v.stones.filter(k => k.n && v.wall), box = k => k.sum ? `［${k.n}］` : String(k.n), out = [0, 1, 2, 3].flatMap(d => [...l, ...v.gauge].some(k => k.d === d) ? [`${NAME[d]}（${d < 2 ? '北' : '西'}から順に）：` + span(d < 2 ? v.rows : v.n).map(i => {
      const f = k => k.d === d && k.i === i, k = l.find(f), g = v.gauge.find(f); return [k && box(k), g && `火のように光る ${box(g)}`].filter(Boolean).join(' と ') || 'なし'; }).join('　')] : []);
    return out.length ? ['壁の絵：盤のわくと、まわりの数', ...out, ...[...l, ...v.gauge].some(k => k.sum) ? ['（［ ］は、四角でかこんだ数）'] : []].join('\n') : '';
  }
  const edge = (d, i) => { const k = at(d, i); return !k ? '・' : k.n && !v.wall ? WIDE[k.n] : '○'; }, end = d => v.stones.some(k => k.d === d) ? ['　　　　 ' + span(v.n).map(i => edge(d, i)).join(' ')] : [], some = f => v.stones.some(f);
  const out = ['　　　　 ' + span(v.n).map(i => 'ABCD'[i] + ' ').join(' ').trimEnd(), ...end(2), ...span(v.rows).map(r => `${r + 1}　 ${edge(0, r)} | ${span(v.n).map(c => { const h = v.h[r * v.n + c]; return h == null ? '雪' : h ? WIDE[h] : '＿'; }).join(' ')} | ${edge(1, r)}`), ...end(3),
    '＿ まだ立っていない台　○ 数のない石　・ 石のない所', `まん中の数字は、石柱の段${!v.wall && some(k => k.n) ? '。まわりの数字は、ふちの石に書いてある数' : ''}`];
  if (v.give.length) out.push(`鉄の帯で止めてある石柱（動かない）：${all(v.give)}`);
  if (v.mist.length) out.push('雪の所は、高い雪けむりにつつまれて、中が見えない（さわれない）');
  if (v.stump.length) out.push(`切り株の上にある台：${all(v.stump)}`);
  if (v.beam.length) out.push(`太い鉄の棒でつながった、2 まいの鉄の床：${all(v.beam)}　持ち上がっている床：${v.up == null ? 'ない（どちらも平ら）' : place(v.n, v.up) + '（切り株と同じ高さ）'}`);
  if (v.pin != null) out.push(`鉄の棒のくさび：${v.pin ? 'はまっている' : 'ぬけている'}`);
  if (v.lane != null) out.push(`敷石の道が 3 本、A・B・C の列から、まっすぐ南へのびている。決め石は、B の道のはしにある${v.lane < 0 ? '' : `。あなたは、${'ABC'[v.lane]} の道の上`}`);
  if (v.moon) out.push(`決め石のとなりの石に、丸でかこんだ月が ${v.moon} つ`);
  if (v.lamp != null) out.push(`盤の四すみの灯り：${['南西', '南東', '北東', '北西'][v.lamp]}の角だけが光っている`);
  if (v.peep) {
    const l = lineOf({ n: v.n, h: v.rows }, ...v.peep), dark = l.filter(i => v.h[i] == null && !v.heads.includes(i));
    out.push(`のぞき窓（${stone(v.peep)}から）：手前から順に、頭が見える石柱は ${v.heads.map(step).join('・') || 'ない'}${v.crowd?.length ? '。それと、道に立つ人の頭' : ''}${v.lane != null && v.peep.join() === '2,1' ? '。まっすぐむこうに、決め石が見える' : ''}${dark.length ? `　（暗いままの雪けむり：${all(dark)}）` : ''}`);
  } else if (v.lit.length) out.push('まだ光っている雪けむり：' + all(v.lit));
  if (v.rest.length) out.push(`足もとが、ほのかに光っている：台 ${all(v.rest)}・決め石`);
  if (!v.peep) for (const i of new Set((v.crowd || []).map(o => o.i))) out.push(`${stone([2, i])}から見える頭が、金色に光っている：石柱 ${seen(lineOf({ n: v.n, h: v.rows }, 2, i), v.h).length} 本と、${v.lane === i ? 'あなた' : '道に立つ仲間'}（3 段の石柱と、同じ高さ）`);
  if (v.rose.length) out.push(`決め石にさわると、のこりの石柱 ${v.rose.length} 本が、まとめて立った：${all(v.rose)}`);
  const bad = c => v.bad.filter(k => k[0] === c).map(k => k.slice(1)), pots = bad('c').map(Number), flat = pots.filter(i => v.h[i] === 0);
  if (flat.length) out.push(`赤く光っている：まだ立っていない台 ${flat.length} か所`); else if (pots.length) out.push(`横にゆれている石柱：${pots.map(i => place(v.n, i) + (v.h[i] == null ? '（雪けむり）' : '')).join('・')}`);
  if (bad('k').length) out.push('はねている石：' + bad('k').map(k => { const e = at(+k[0], +k[1]); return stone(k) + (e?.say == null ? '' : `（${e.n} の石。その上に、はねる間だけ、数の ${e.say} が光った）`); }).join('・')); if (bad('m').length) out.push('月の石が、ふるえている');
  if (bad('l').length) out.push(`ゆれている壁の数：左から ${bad('l').map(k => +k + 1).join('・')} 番め`);
  if (bad('s').length) out.push('壁の影が、ふるえている'); if (v.flick) out.push('角の灯りが、またたいている');
  if (v.before.length) out.push(`（1 つ前の盤が沈む時、数が、丸でかこんだ月に変わった石：${v.before.map(k => stone(k.slice(1))).join('・')}）`);
  if (v.cleared.length) out.push(`（1 つ前の盤が沈む時、雪けむりが晴れて見えた：${v.cleared.map(k => `${place(k.n, k.i)} は${k.h ? ` ${k.h} 段` : '、何もない台'}`).join('・')}）`);
  if (v.liar.length) out.push('数が、丸でかこんだ月に変わった石：' + v.liar.map(k => stone(k.slice(1))).join('・'));
  if (v.dark) out.push('石柱の頭が、いっせいに暗くなった'); return out.join('\n');
}
// 仲間の画面にとどくまで、少し待つ
const acts = v => [
  ...own(v).map(i => ({ name: `${place(v.n, i)} をさわる`, act: (a, p) => { face(a, p, i); a.act(LABEL); } })),
  ...span(v.n + 1).slice(1).flatMap(k => own(v).map(i => ({ name: `${place(v.n, i)} を ${k} 段にする`, act: (a, p) => { raise(a, p, i, k); a.wait(0.6); } }))),
  ...own(v).map(i => ({ name: `${place(v.n, i)} をしずめる`, act: (a, p) => { raise(a, p, i, 0); a.wait(0.6); } })),
  ...v.stones.map(({ d, i }) => ({ name: `${NAME[d]}の ${i + 1} 番めの石に立つ`, act: (a, p) => { stand(a, p, d, i); } })),
  ...v.lane != null ? [0, 1, 2].map(c => ({ name: `${'ABC'[c]} の道に立つ`, act: (a, p) => { a.go(spotAt(p, c), 0.1); } })) : [],
  ...v.rest.length ? [{ name: REST, act: (a, p) => { a.use(p.commit, REST, 1.4); a.wait(0.6); } }] : [],
  ...v.pin != null ? [{ name: KEY, act: (a, p) => { a.use(p.slot, KEY, 1.4); a.wait(0.6); } }] : [], ...v.turn && v.sky ? [{ name: TURN, act: (a, p) => { a.use(handleAt(p), TURN, 1.2); a.wait(0.6); } }] : [],
];

/* のぞき窓：カメラは石の 16 m 後ろ・石の地面から 1.35 m。柱とふたの太さも入れて、並びと切り株の場所の全部で、見える頭の数を規則とくらべる
   返り値：{ 並び, ちがう, 細い いちばん細い見え方（cm）, 隠れ かくれる柱が、手前の柱よりどれだけ下か（cm） }。up：石と柱の地面の高さのちがい（m） */
export function peeps({ back = 16, eye = 1.35, up = 0 } = {}) {
  const r = { 並び: 0, ちがう: 0, 細い: 99, 隠れ: 99 };
  for (const n of [3, 4]) for (const p of P[n]) for (let m = 0; m < 2 ** n; m++) {
    const high = p.map((h, i) => h + (m >> i & 1 ? STUMP : 0)); let top = -9, k = 0, max = 0, want = 0; r.並び++;
    high.forEach((h, i) => {
      const d = back + (OUT + i) * S, y = h * UP + LID[1] - eye + up, a = Math.max(y / (d - LID[0]), y / (d + LID[0])), cm = Math.round((a - top) * d * 100), out = h > max;   // a：頭の、いちばん上に見える角度
      if (a > top) k++; if (out) { want++; max = h; } if (i && out) r.細い = Math.min(r.細い, cm); if (!out) r.隠れ = Math.min(r.隠れ, -cm); top = Math.max(top, a);
    });
    if (k !== want) r.ちがう++;
  }
  return r;
}
if (process.argv[2] === 'peeps') for (const o of [{}, { up: 0.09 }, { up: -0.09 }, { back: 2 }]) console.log(JSON.stringify(o), JSON.stringify(peeps(o)));

export { spec };
export default { spec, make, check, solve, duo, dumb, text, acts, half };
