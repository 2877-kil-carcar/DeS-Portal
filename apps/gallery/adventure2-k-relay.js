/* もふもふ冒険 2：消える火皿（relay）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   火皿は、大きさだけ燃えて消える。全部の皿が同時に燃えている時に、段が解ける。手の火は 12 秒。火（元火・燃えている皿・走る火・火ばち・ふき出す火）のそばで、満タンにもどる
   盤（長さは m。まん中から [西, 北]）：
     src 元火 [[x, z, もらった火がもつ秒★]]（なければ空。★ を書くのは、大きな元火だけ。ふつうは HAND）　at 皿 [[x, z, 大きさ 0〜2, 手がとどかない★]]
     root ★：この番号の皿は、元火。だれも皿に火をつけていない間は、燃えつづけていて、ふちの石は雪の下。はじめの皿に火がつくと、雪がとけて石が見え、ほかの皿と同じように、へっていく
     man 皿の割れた石の台★ [x, z]：全部の皿が燃えている時に、だれかが火を手に持って、この上に立っていないと、そろわない
     rail 樋 { path 道, sec はしからはしまでの秒, to: [道のはじめの皿か null, 終わりの皿], on: [[k, 皿]] とちゅうで上を通る皿★, low: [k, …] 火を入れられる低い所（道の 0〜1。小さい順。4 つまで） }
       火は、入れた所から両がわへ走り、通る皿に火をつける。いくつ入れてもよく、火と火が出会うと、どちらも消える。火が通った所は、油がもどるまで、火がつかない
     hole 火をのむ穴 [[x, z, 行き先の皿, 目じるしの石の数]]：火を入れると、手の火をのんで、行き先の皿に出す。行き先の皿に手で火をつけると、はんたいに、穴から火がふき出す（はじめの 3 つの穴だけ）
     pot 持てる火ばちの台 [x, z, 大きさ]：台の上で燃えていないと、そろわない　cold 火のない炉 [x, z]：火をうつすと、消えない元火になる。燃えていないと、そろわない
     wind 風 { to: [x, z] 吹いていく向き, turn 向きが変わる秒★, wall: 氷の板 [[x, z]] }：手の火は、風の中ではすぐ消える。板や仲間のかげと、風と同じ向きに歩く間は消えない。風の当たらない所では、仲間の手の火からも、火をもらえる
     hut 皿が雪の家の中にある：戸口は、まん中と反対がわ（手がとどかない皿の家は、氷でふさがっている）。中は、そばの人にしか見えない。外からは、けむりだけ
     out 盤の外の、この謎を使う場所（たき火）★　way 解き方（ヒント 3 と検査）　par ★ の秒　solo ★：1 人だけの時に、かわる所（同時に 2 人いる所だけ。皿の大きさ・風よけの板など）
   本体：[皿 0〜4 が消える時刻, GO, POT, SPOT] 時刻は q.clock（0.1 秒）
     GO：炉に火がついた（1）　POT：火ばちが消える時刻　樋のある盤では、3〜6 番が、低い所 0〜3 に火を入れた時刻、7 番が、いまの油に、はじめに火を入れた時刻（それより前の火は、もう終わった火）
     SPOT：火ばちの場所（動いた回数 × 65536 ＋ 0 台・1 だれかの手・2〜 地面のます）　穴のある盤では、GO・POT・SPOT は、穴 0〜2 からふき出す火の消える時刻 */
import { near } from './adventure2-kit.js?v=5.00';

export const BURN = [15, 30, 60], HAND = 12, REACH = 1.9, GO = 5, POT = 6, SPOT = 7, RAIL = 3, SINCE = 7, THICK = [0.42, 0.52, 0.66];   // BURN：大きさごとの燃える秒／THICK：皿の台の太さ（m）
export const LEE = { wide: 1.5, long: 9, half: 1.65 }, HUT = 1.55, PEEK = 13, COUNT = 26, GUST = 7, COAL = 5;   // 板のかげの幅の半分・長さ、板の幅の半分／雪の家の半径／中が見える長さ・石の数が数えられる長さ（m）／風の中で火がへる速さ（倍）／ふちの石 1 つの秒。樋のわきの石も、火が 5 秒走るごとに 1 つ
const MATE = [3.4, 1.35], CELL = 0.75, WIDE = 241, FRESH = 1.5;                         // MATE：仲間の体のかげの長さと幅／FRESH：つけたばかりの皿には、つぎたせない秒
const FIRST = '火は、消える前に、つぎへわたす。皿の大きさと、歩く長さを、見くらべてみよう';
const clamp = v => Math.max(0, Math.min(1, v)), done = (p, s, q) => s < p.v[0] || q.over(p);
export const at = (p, c) => ({ x: p.x + c[0], z: p.z + c[1] });

// 1 人だけの時の盤
const lone = new WeakMap();
export const board = (st, alone) => { if (!alone || !st.solo) return st; if (!lone.has(st)) lone.set(st, { ...st, ...st.solo }); return lone.get(st); };
const stage = (p, q, s = p.v[0]) => board(p.st[s], q.alone(p));

// 樋の道：{ L 長さ, at(k 0〜1) → [x, z] }
const roads = new WeakMap();
export function road(path) {
  if (roads.has(path)) return roads.get(path); const sum = [0];
  for (let i = 1; i < path.length; i++) sum.push(sum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = sum.at(-1), r = { L, at(k) {
    const d = clamp(k) * L; let i = 1; while (i < path.length - 1 && sum[i] < d) i++;
    const f = (d - sum[i - 1]) / (sum[i] - sum[i - 1]); return [0, 1].map(j => path[i - 1][j] + (path[i][j] - path[i - 1][j]) * f);
  } };
  roads.set(path, r); return r;
}
export const posts = ({ sec }) => Array.from({ length: Math.round(sec / COAL - 0.01) }, (_, i) => (i + 0.5) * COAL / sec);   // 樋のわきの石：2 つの所の間にある石の数だけ、皿の石が消える
export const foot = rail => !!rail && !rail.low[0];                                    // 火口だけの樋か（道のはじめにだけ、火を入れられる）
const goals = ({ to, on = [] }) => [[0, to[0]], ...on, [1, to[1]]].filter(([, i]) => i != null);   // 樋の火がつける皿 [道の所, 皿]
const DRY = 50, last = l => Math.max(0, ...l.map(o => o.end));                         // DRY：火が全部止まってから、油がもどるまで（0.1 秒）／last：全部の火が止まる時刻
/* 樋を走る火の先 [{ n 低い所の番号, t 入れた時刻, k 入れた所, dir 向き, end 止まる時刻, hits 通る皿と、その時刻 [[皿, 時刻]] }]。どの端末が計算しても、同じ値 */
const fronts = (st, body) => {
  const S = st.rail?.sec * 10, l = (st.rail?.low || []).map((k, n) => ({ n, k, t: body[RAIL + n] })).filter(o => o.t && o.t > body[SINCE] - 10);   // 10：2 人が同時に入れた火を、前の火とまちがえない
  return l.flatMap((o, i) => [-1, 1].map(dir => {
    const e = l[i + dir], gap = e && Math.abs(e.k - o.k) * S, end = e && Math.abs(o.t - e.t) < gap ? (gap + o.t + e.t) / 2 : o.t + Math.round((dir < 0 ? o.k : 1 - o.k) * S);   // となりの火と、まん中で出会う
    return { ...o, dir, end, hits: goals(st.rail).filter(([k]) => (k - o.k) * dir >= 0).map(([k, i]) => [i, o.t + Math.round(Math.abs(k - o.k) * S)]).filter(([, t]) => t <= end) };
  })).filter(o => o.end > o.t);
};
const oiled = (st, body, q) => { const l = fronts(st, body); return last(l) + DRY > q.clock ? l : []; };   // いまの油に入った火（油がもどっていれば、空）
// 樋を走っている火の、いまの所 [{ k, dish つぎに通る皿か null, x, z }]（なければ空）
const flying = (p, st, body, q) => {
  const c = (q.now || 0) / 100; return fronts(st, body).filter(o => o.end > c).map(o => {
    const k = o.k + o.dir * Math.max(0, c - o.t) / st.rail.sec / 10, next = o.hits.filter(([, t]) => t > c).sort((a, b) => a[1] - b[1])[0];
    return { k, dish: next ? next[0] : null, ...at(p, road(st.rail.path).at(k)) };
  });
};
// me から手がとどく、樋の低い所のうち、まだ油が燃えていない、いちばん近い所 { x, z, n 番号 }
const low = (p, st, body, q, me) => {
  const l = oiled(st, body, q), burnt = k => l.some(o => (k - o.k) * o.dir >= 0 && Math.abs(k - o.k) * st.rail.sec * 10 <= Math.min(q.clock, o.end) - o.t);
  return st.rail.low.map((k, n) => ({ ...at(p, road(st.rail.path).at(k)), k, n })).filter(o => near(o, me) < REACH && !burnt(o.k)).sort((a, b) => near(a, me) - near(b, me))[0];
};

// いまの風 { x, z：吹いていく向き, k：強さ 0〜1 }。向きが変わる盤では、変わる前に弱まり、変わったあと 1 秒ほどは吹かない
export function wind({ to, turn }, clock) {
  if (!turn) return { x: to[0], z: to[1], k: 1 }; const u = clock / 10 % (turn * 2), half = u % turn, s = u < turn ? 1 : -1;
  return { x: to[0] * s, z: to[1] * s, k: Math.min(1, Math.max(0, half - 1), (turn - half) / 1.5) };
}
// (x, z) が、[a, b] にある物の風下の、長さ long・幅 wide の中か
const behind = (o, x, z, a, b, long, wide) => {
  const dx = x - a, dz = z - b, d = dx * o.x + dz * o.z; return d > 0 && d < long && Math.abs(dx * o.z - dz * o.x) < wide;
};
export const sheltered = (p, st, o, x, z) => st.wind.wall.some(c => behind(o, x, z, p.x + c[0], p.z + c[1], LEE.long, LEE.wide));
// 速さ (vx, vz) で (x, z) を歩く人の手の火が、風にさらされているか（風の向きから 60° までなら、風といっしょに歩いている）
export const exposed = (p, st, clock, x, z, vx, vz) => {
  const o = wind(st.wind, clock), v = Math.hypot(vx, vz); return o.k > 0.45 && !(v > 0.7 && (vx * o.x + vz * o.z) / v > 0.5) && !sheltered(p, st, o, x, z);
};

// 皿のない石の台に、火を持って立っている人の、手の火の、のこりの秒（だれもいなければ 0。仲間の火は、秒が分からないので、いっぱいとみる）
const standing = (p, st, q) => Math.max(0, ...[{ ...q.me, sec: q.torch }, ...(p.local ? [] : q.others).map(o => ({ x: o.x, z: o.z, sec: o.torch ? HAND : 0 }))].filter(o => near(at(p, st.man), o) < 0.75).map(o => o.sec));
const mine = (p, q) => q.load?.id === p.id;                                            // 火ばちを、自分が持っているか
// 体 a が、体 b の風下に、かくれているか／体 a に、風が当たっていないか
const veiled = (o, a, b) => a !== b && behind(o, a.x, a.z, b.x, b.z, ...MATE);
const calm = (p, st, q, a) => { const o = wind(st.wind, q.clock); return o.k <= 0.45 || sheltered(p, st, o, a.x, a.z) || [q.me, ...q.others].some(b => veiled(o, a, b)); };

const rest = (body, i, q) => Math.max(0, (body[i] - q.clock) / 10), out = (st, body, q) => st.at.every((_, i) => body[i] <= q.clock);
// 皿 i の、のこりの秒。元火の皿は、全部の皿が消えて 2.5 秒たつと、灰の中から、もとの火にもどる
const left = (st, body, i, q) => i === st.root && out(st, body, q) ? (q.clock - Math.max(...body.slice(0, st.at.length)) > 25 ? BURN[st.at[i][2]] : 0) : rest(body, i, q);
const sources = (st, body) => st.cold && body[GO] ? [...st.src, st.cold] : st.src, mouth = (body, j, q) => j < 3 ? rest(body, GO + j, q) : 0;   // mouth：穴 j から火がふき出している、のこりの秒
// 火ばち：{ x, z：いまの所（だれが持っているか、まだ分からなければ null）, held だれかの手, home 台の上, left 残り秒 }
function pot(p, st, body, q) {
  const c = body[SPOT] % 65536, by = c !== 1 ? null : mine(p, q) ? q.me : q.others.find(o => o.load === p.id * 16 + 1), n = c - 2;
  const o = c === 1 ? by : c ? at(p, [(n % WIDE - 120) * CELL, (Math.floor(n / WIDE) - 120) * CELL]) : at(p, st.pot);
  return { x: o?.x ?? null, z: o?.z ?? null, held: c === 1, home: !c, left: rest(body, POT, q) };
}
const move = (p, q, c) => { const body = p.v.slice(2); body[SPOT] = (Math.floor(body[SPOT] / 65536) + 1) * 65536 + c; return q.write(p, body); };   // shortcut: 1 段で 255 回まで（それより多ければ「はじめから」）
function lift(p, q) {
  if (!move(p, q, 1)) return; q.torch = 0; p.own.used = true;
  q.load = { id: p.id, i: 0, put(me) {                                                // 台のそばなら台の上へ。遠すぎる所や水の中へは置けず、台にもどる
    const x = me.x + Math.sin(me.ry) * 0.7, z = me.z + Math.cos(me.ry) * 0.7, c = Math.round((x - p.x) / CELL) + 120, r = Math.round((z - p.z) / CELL) + 120,
      home = near(at(p, stage(p, q).pot), me) < REACH + 0.3;
    move(p, q, home || c < 0 || r < 0 || c >= WIDE || r >= WIDE || q.w.heightAt(x, z) < 0.3 ? 0 : 2 + c + r * WIDE);
  } };
}
// 本体の、いくつかの番号 { 番号: 値 } を書く。音は、燃えている皿が多いほど高い
const set = (p, q, more) => {
  const st = stage(p, q), { root } = st, was = p.v.slice(2), s = p.v[0], first = root != null && out(st, was, q) && left(st, was, root, q) > 0;   // first：元火の皿が、これからへりはじめる
  const body = Object.assign(p.v.slice(2), first && { [root]: q.clock + BURN[st.at[root][2]] * 10 }, more); if (q.write(p, body) && p.v[0] === s) q.tell('tone', p, { pitch: Math.min(4, p.st[s].at.filter((_, k) => body[k] > q.clock).length) });
};

/* 解き方の 1 手 m を、体 a でする（ヒント 3 の輪と、検査のボットが使う）
   m：{ d 皿につける | r 穴に入れる | k 樋の、この番号の低い所に入れる | c 炉につける | f 火ばちに火を入れる | h 火ばちを台におく
        g 火をもらう所（皿の番号。−1 は元火、'x' は盤の外の火、'c' は炉、'h1' は穴 1）★, u 走る火と、この秒まで歩く（to 1 なら、道の終わりへ行くほう）★, v とちゅうの点★,
        w 風が、この向き（1 北へ・−1 南へ）に変わるまで待つ★, s 済む秒 | on 火を持って、石の台に乗る | fly 手の火が消えてから、地図で、盤の外のたき火へ飛ぶ } */
const flame = (p, st, g) => at(p, g === 'x' ? st.out[0] : g === 'c' ? st.cold : g?.[0] === 'h' ? st.hole[+g[1]] : g < 0 ? st.src[-1 - g] : st.at[g]);
const goal = (p, st, m) => at(p, m.d != null ? st.at[m.d] : m.r != null ? st.hole[m.r] : m.k != null ? road(st.rail.path).at(st.rail.low[m.k]) : m.c ? st.cold : m.h ? st.pot : m.on ? st.man : m.fly ? st.out[0] : flame(p, st, m.g));
export function perform(a, p, m) {
  const { q, me } = a, st = stage(p, q), s = p.v[0], on = () => p.v[0] === s && q.live(p), press = label => { if (q.aim(me)?.label === label) a.act(label); };
  if (m.fly) {                                                                        // 地図と同じ決まり：火のついたたき火へだけ、手ぶらの時だけ
    const c = goal(p, st, m); while (q.torch > 0) a.tick(); if (!q.load && q.flames.some(f => near(f, c) < 1)) { me.warp(c.x + 1.5, c.z - 3); a.tick(); } return;
  }
  if (m.f) {
    if (!mine(p, q)) { const o = pot(p, st, p.v.slice(2), q); while (q.torch > 0) a.tick(); a.go(o, 1.4); press('火ばちを持つ'); }
    for (const c of m.v || []) a.go(at(p, c), 0.6); a.go(flame(p, st, m.g), 1.5); press('火ばちに火を入れる'); return;
  }
  if (m.h) { a.go(at(p, st.pot), 1.3); if (mine(p, q)) a.back('おく'); return; }
  const take = !mine(p, q) && (m.g != null || !(q.torch > 0)); if (take) a.go(m.g != null ? flame(p, st, m.g) : q.flames.reduce((x, y) => near(y, me) < near(x, me) ? y : x), 1.5);
  if (m.w) for (let turned = false; on() && !turned;) {                               // 風が変わってすぐに出る
    const u = q.clock / 10 % st.wind.turn; turned = wind(st.wind, q.clock).z * m.w > 0 && u > 0.3 && u < 3; if (!turned) a.tick();
  }
  if (take && !(q.torch > 0)) press('火をもらう');
  while (m.u && on() && q.clock - Math.max(...st.rail.low.map((_, n) => p.v[2 + RAIL + n])) < m.u * 10) {
    const l = flying(p, st, p.v.slice(2), q), o = m.to ? l.at(-1) : l[0]; if (!o) break; const d = near(o, me); if (d > 1.1) a.tick((o.x - me.x) / d, (o.z - me.z) / d); else a.tick();
  }
  for (const c of m.v || []) a.go(at(p, c), 0.5); if (!on()) return; a.go(goal(p, st, m), m.on ? 0.4 : m.k ? 0.9 : 1.5); if (!on() || m.on) return;
  press(m.d != null || m.c ? '火をうつす' : '火を入れる');
}

// 段 s の盤が、いま、そろっているか
const whole = (p, s, body, q) => {
  const st = stage(p, q, s); return st.at.every((_, i) => body[i] > q.clock) && (!st.pot || (body[SPOT] % 65536 === 0 && body[POT] > q.clock)) && (!st.cold || body[GO] > 0) && (!st.man || standing(p, st, q) > 0);
};

export default {
  kind: 'relay', merge: 'max', undo: false, timed: true, size: 8, max: () => 16777215, begin: () => new Array(8).fill(0),
  judge: (p, s, body, q) => ({ ok: whole(p, s, body, q), bad: [] }),
  /* spent いま、手の火が燃えつきたか・src 燃えている元火・cold 火のない炉（なければ null）
     at 皿：c 場所（まん中から [西, 北]）・size 大きさ・left 残り秒（雪の家で、中が見えない時は、どちらも null）・root 元火の皿★・calm 元火の皿が、まだ、へりはじめていない（ふちの石は、雪の下）★・smoke けむり★・stones 戸口の上の石の数（遠ければ null）★
     man 皿の割れた石の台：c・left 乗っている人の、手の火の、のこりの秒・call 皿は、全部燃えている（台のふちの石が、またたく）
     rail 樋：path・low・on・to・stones わきの石のある所（道の 0〜1）・fires 走っている火 [{ k 進み, dish つぎに通る皿か null }]・dry 油がもどるまでの秒／hole 穴：c・stones 石の数（遠ければ null）・k 火をのんでからの進み（1.5 秒。なければ null）・fire ふき出している火の、のこりの秒／pot 火ばち：c・left・held・home・mine 自分の手
     wind 風：d 向き・k 強さ・lee 自分がかげにいるか・blow 自分の手の火が、風にさらされているか・gone いま、風に吹き消されたか・slip それは、仲間のかげから、はずれた時か・pal 自分の手の火が、仲間のかげにあるか・guard 自分の体が、だれかの火を風からかくしているか・veil 手の火を風からかくしている人の所 [[西, 北]]・ago 向きが変わってからの秒（変わらない風なら null） */
  view: (p, s, body, see, q) => {
    const st = stage(p, q, s), over = done(p, s, q), me = q.me || p, b = st.pot && pot(p, st, body, q), o = st.wind && wind(st.wind, q.clock), fires = sources(st, body),
      sec = v => Math.round(v * 10) / 10;
    const dish = (d, i) => {
      const inside = !st.hut || over || near(at(p, d), me) < PEEK, l = over ? BURN[d[2]] : left(st, body, i, q), hole = st.hole?.find(h => h[2] === i);
      return {
        c: [d[0], d[1]], size: inside ? d[2] : null, left: inside ? sec(l) : null, far: !!d[3], ...(i === st.root && { root: true, calm: !over && l > 0 && out(st, body, q) }),
        ...(st.hut && { smoke: l > 0, stones: over || near(at(p, d), me) < COUNT ? hole?.[3] || 0 : null })
      };
    };
    const run = over ? [] : flying(p, st, body, q), stop = last(fronts(st, body)), flames = o?.k > 0.45 ? [...(q.torch > 0 ? [me] : []), ...q.others.filter(o => o.torch)].filter(f => !sheltered(p, st, o, f.x, f.z)) : [];
    return {
      spent: q.clock - (p.own.spent ?? -99) < 30, src: fires, cold: st.cold && fires === st.src ? st.cold : null, at: st.at.map(dish), man: st.man && { c: st.man, left: over ? HAND : sec(standing(p, st, q)), call: !over && st.at.every((_, i) => body[i] > q.clock) },
      rail: st.rail && {
        path: st.rail.path, low: st.rail.low, on: st.rail.on || [], to: st.rail.to, stones: posts(st.rail), fires: run.map(({ k, dish }) => ({ k, dish })), dry: over || !stop || run.length ? 0 : sec(Math.max(0, stop + DRY - q.clock) / 10)
      },
      hole: (st.hole || []).map((h, j) => {
        const fire = mouth(body, j, q), ago = BURN[st.at[h[2]][2]] - rest(body, h[2], q); return { c: [h[0], h[1]], stones: over || near(at(p, h), me) < COUNT ? h[3] : null, k: !fire && ago < 1.5 && !over ? ago / 1.5 : null, fire: over ? 0 : sec(fire) };
      }),
      pot: b && {
        c: b.x == null ? null : [sec(b.x - p.x), sec(b.z - p.z)], left: over ? BURN[st.pot[2]] : sec(b.left), held: b.held && !over, home: b.home || over,
        mine: b.held && mine(p, q), stand: [st.pot[0], st.pot[1]], size: st.pot[2]
      },
      wind: o && {
        d: [o.x, o.z], k: sec(o.k), lee: sheltered(p, st, o, me.x, me.z), blow: !!p.own.blow, gone: q.clock - (p.own.gone ?? -99) < 40, slip: !!p.own.slip, pal: q.torch > 0 && !!p.own.pal, guard: flames.some(a => veiled(o, a, me)),
        veil: [me, ...q.others].filter(b => flames.some(a => veiled(o, a, b))).map(b => [sec(b.x - p.x), sec(b.z - p.z)]), ago: st.wind.turn ? sec(q.clock / 10 % st.wind.turn) : null, wall: st.wind.wall
      }
    };
  },
  aim: (p, q, me) => {
    const st = stage(p, q), body = p.v.slice(2), l = [], b = st.pot && pot(p, st, body, q), hand = mine(p, q), hot = hand ? b.left > 0 : q.torch > 0, end = i => q.clock + BURN[st.at[i][2]] * 10,
      add = (c, label, run) => { if (near(c, me) < REACH) l.push({ label, at: { x: c.x, z: c.z }, run }); };
    if (hot) {
      st.at.forEach((d, i) => {
        const sec = left(st, body, i, q), j = st.hole?.findIndex(h => h[2] === i) ?? -1; if (d[3] || sec >= BURN[d[2]] - FRESH || (hand && sec > b.left)) return;
        add(at(p, d), '火をうつす', () => set(p, q, { [i]: end(i), ...(j >= 0 && j < 3 && { [GO + j]: end(i) }) }));   // つながった穴からも、火がふき出す
      });
      if (st.cold && !body[GO]) add(at(p, st.cold), '火をうつす', () => set(p, q, { [GO]: 1 }));
      (st.hole || []).forEach((h, j) => {                                             // 火がふき出している間も、つぎたせる（手の火は、ふき出す火のそばなので、なくならない）
        const fire = mouth(body, j, q); if (fire && rest(body, h[2], q) >= BURN[st.at[h[2]][2]] - FRESH) return;
        add(at(p, h), '火を入れる', () => { if (!fire) { q.torch = 0; p.own.used = true; } set(p, q, { [h[2]]: end(h[2]) }); });
      });
      const c = st.rail && low(p, st, body, q, me);
      if (c) add(c, '火を入れる', () => set(p, q, { [RAIL + c.n]: q.clock, ...(!oiled(st, body, q).length && { [SINCE]: q.clock }) }));
    }
    // 失敗して、火を入れた所へもどって来た時：油がもどるのを待たずに、その場で、はじめからにできる（はじめからの石と同じ）
    if (st.rail && oiled(st, body, q).length) st.rail.low.forEach((k, n) => { if (body[RAIL + n] && q.clock - body[RAIL + n] > 150) add(at(p, road(st.rail.path).at(k)), 'はじめから', () => { q.restart(p); q.tell('reset', p); }); });
    if (hand) {
      const f = b.left < BURN[st.pot[2]] - FRESH && q.flames.reduce((a, o) => near(o, me) < near(a, me) ? o : a, { x: 1e9, z: 0 });
      if (f) add(f, '火ばちに火を入れる', () => set(p, q, { [POT]: q.clock + BURN[st.pot[2]] * 10 }));
    } else if (b && !b.held && q.hold < 0 && !q.load) {
      if (q.torch > 0 && b.left < BURN[st.pot[2]] / 2) add(b, '火をうつす', () => set(p, q, { [POT]: q.clock + BURN[st.pot[2]] * 10 })); else add(b, '火ばちを持つ', () => lift(p, q));
    }
    if (!l.length && st.wind && q.torch > 0 && calm(p, st, q, me)) for (const o of q.others) if (!o.load && !o.torch && calm(p, st, q, o)) add(o, '火をわたす', () => { p.own.give = q.clock + 15; });   // 1.5 秒の間、さし出す。そばの仲間の手に、火がうつる
    return l.reduce((a, o) => !a || near(o.at, me) < near(a.at, me) ? o : a, null);
  },
  flames: (p, q) => {
    const st = stage(p, q), body = p.v.slice(2), b = st.pot && pot(p, st, body, q),
      l = [...sources(st, body), ...st.at.filter((d, i) => !d[3] && left(st, body, i, q) > 0), ...(st.hole || []).filter((_, j) => mouth(body, j, q) > 0)].map(c => at(p, c));
    l.push(...flying(p, st, body, q)); if (b?.left > 0 && b.x != null && !mine(p, q)) l.push(b);
    if (st.wind && !(q.torch > 0) && calm(p, st, q, q.me)) l.push(...q.others.filter(o => o.torch && calm(p, st, q, o)));   // 仲間の手の火。自分の火が消えている時だけ（2 つの火が、いつまでも、もたせ合わないように）
    return l.map((o, i) => ({ x: o.x, z: o.z, time: st.src[i]?.[2] || HAND }));
  },
  walls: (p, q) => {
    const st = stage(p, q); if (p.own.walls?.st === st) return p.own.walls.l;
    const l = [], add = (c, r) => l.push([p.x + c[0], p.z + c[1], r]); for (const c of [...st.src, ...(st.cold ? [st.cold] : [])]) add(c, 0.72);
    for (const c of st.hole || []) add(c, 0.45); if (st.pot) add(st.pot, 0.5); if (foot(st.rail)) add(st.rail.path[0], 0.45);
    st.at.forEach((d, i) => {
      if (!st.hut || !d[3]) add(d, st.hut ? 0.4 : d[3] ? 0.75 : i === st.root ? 0.72 : THICK[d[2]]); else add(d, HUT + 0.3);
      if (st.hut && !d[3]) for (let i = -4; i <= 4; i++) { const a = Math.atan2(d[0], d[1]) + Math.PI + i * 0.5; add([d[0] + Math.sin(a) * HUT, d[1] + Math.cos(a) * HUT], 0.36); }   // 戸口だけあいた、丸いかべ
    });
    const across = Math.abs(st.wind?.to[1]) > 0.7, [a, b] = across ? [LEE.half, 0.3] : [0.3, LEE.half];
    for (const c of st.wind?.wall || []) { const { x, z } = at(p, c); l.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b }); } p.own.walls = { st, l }; return l;
  },
  step: (p, q, { dt, me }) => {
    const st = stage(p, q), { own } = p, body = p.v.slice(2); if (st.man && whole(p, p.v[0], body, q)) { q.win(p); return; } const snuff = () => { q.torch = 0; own.hot = false; q.tell('out'); };
    if (own.hot && !(q.torch > 0) && !own.used) own.spent = q.clock; own.hot = q.torch > 0; own.used = false;
    if (st.cold && !own.cold) { own.cold = true; if (q.torch > 0) snuff(); }          // 火のない盤は、前の段の火が手に残っていても、使えない
    const any = st.at.some((_, i) => body[i] > q.clock) || flying(p, st, body, q).length || (st.pot && body[POT] > q.clock), fresh = own.from == null; own.from = any ? own.from ?? q.clock : null;   // ★ の秒：どの火も消えている所から数える
    own.lit = body.map((v, i) => any ? (own.lit?.[i] || 0) + (v > (own.seen?.[i] || 0) && !(fresh && i === st.root)) : 0); own.seen = body;   // それぞれ何回つけたか（ヒント 3 が、つけ直しが済んだかを見る）。元火の皿が、へりはじめた時は、数えない
    for (const [i, t] of fronts(st, body).flatMap(o => o.hits)) if (q.clock >= t && body[i] < t + BURN[st.at[i][2]] * 10) { set(p, q, { [i]: t + BURN[st.at[i][2]] * 10 }); return; }   // 走る火が着いた
    if (st.wind) {
      const o = wind(st.wind, q.clock); q.give = q.torch > 0 && q.clock < (own.give || 0);
      if (q.free() && calm(p, st, q, me) && q.others.some(f => f.torch === 2 && near(f, me) < REACH + 0.5)) { q.torch = q.full = HAND; q.tell('torch'); }   // 仲間が、さし出した火をうけとる
      own.pal = o.k > 0.45 && !sheltered(p, st, o, me.x, me.z) && q.others.some(b => veiled(o, me, b)); own.hidden ||= own.pal && q.torch > 0;   // 仲間の体も、かげになる。hidden：1 度でも、かくれて運んだか
      own.blow = q.torch > 0 && !own.pal && exposed(p, st, q.clock, me.x, me.z, me.hvx, me.hvz) && !q.flames.some(f => near(f, me) < REACH + 0.4);
      if (own.blow && (q.torch -= dt * (GUST - 1)) <= 0) { own.blow = false; own.gone = q.clock; own.slip = own.hidden; snuff(); }
    }
    if (st.pot) {                                                                     // はじめから・2 人が同時に持った（first の人の物になる）：手からはなれる／持った人がいなくなった：台にもどる
      if (mine(p, q) && (body[SPOT] % 65536 !== 1 || q.others.some(o => o.first && o.load === p.id * 16 + 1))) q.load = null;
      const b = pot(p, st, body, q); own.lost = b.held && b.x == null ? (own.lost || 0) + dt : 0; if (own.lost > 2) { own.lost = 0; move(p, q, 0); }
    }
  },
  /* 解き方 way の、つぎの 1 手。はじめから見て、「皿が、つけ直すか終わるまで、もつ」なら、そこまでの手は済んでいる */
  answer: (p, s, body, q) => {
    const st = stage(p, q, s), b = st.pot && pot(p, st, body, q), l = st.way, end = l.at(-1).s, run = fronts(st, body);
    const slot = m => m.on || m.fly ? -1 : m.h ? SPOT : m.f ? POT : m.c ? GO : m.k != null ? RAIL + m.k : m.d ?? st.hole[m.r][2];   // その手で変わる、本体の番号
    const ran = m => run.filter(o => o.n === m.k), stay = m => m.f ? b.left : m.c ? body[GO] && 99 : m.k == null ? left(st, body, slot(m), q) : !ran(m).length ? 0 : ran(m).some(o => o.end > q.clock) ? 99 : Math.min(...ran(m).flatMap(o => o.hits).map(([i]) => rest(body, i, q)));
    const holds = (m, sec) => m.h ? b.home : stay(m) > Math.max(1, sec * 0.8);
    const past = k => l.slice(0, k).every((m, i) => {
      if (m.on) return false; if (m.fly) return near(goal(p, st, m), q.me) < 25;      // たき火のそばにいれば、もう飛んだあと
      const same = o => slot(o) === slot(m), n = l.findIndex((o, j) => j > i && same(o)), times = l.slice(0, i + 1).filter(same).length; if (n >= 0 && n < k) return true;
      if (!m.h && times > (p.own.lit?.[slot(m)] || 0)) return !!m.c && !!body[GO]; return (n >= 0 && (i < k - 1 || holds(m, 0))) || holds(m, end - l[k - 1].s);   // つけ直しは、まだ／あとでつけ直すなら、消えていてもよい
    });
    let k = l.length; while (k > 0 && !past(k)) k--; const m = l[k]; if (!m) return { at: goal(p, st, l.at(-1)), label: '待つ', act: a => a.wait(0.5) };
    if (m.fly) return { at: goal(p, st, m), label: '地図で、ここへ飛ぶ', act: a => perform(a, p, m) };
    const get = !mine(p, q) && !(q.torch > 0), to = m.f && !mine(p, q) ? b : (get || m.f) && (m.g != null || st.src.length) ? flame(p, st, m.g ?? -1) : goal(p, st, m);
    return { at: { x: to.x, z: to.z }, label: m.f || m.h ? '火ばち' : get ? '火をもらう' : m.on ? '火を持って乗る' : '火をうつす', act: a => perform(a, p, m) };
  },
  par: (p, s) => p.st[s].par || 0, cost: (p, q) => p.own.from == null ? 0 : (q.clock - p.own.from) / 10,
  spots: p => [p, ...p.st.flatMap(st => [...st.src, ...st.at, ...(st.hole || []), ...(st.out || []), st.pot, st.cold, st.man]).filter(Boolean).map(c => at(p, c))],   // 名前の札は、どの火や皿のそばでも出る
  hints: {
    all: FIRST, 1: FIRST, 0: '消えた皿は、もう使えない？　火を燃やしておけるのは、皿だけ？　この謎の名前を、もう一度よく見てみよう',
    3: '樋のわきの石と、皿のふちの石を、くらべてみよう。火は、いくつ入れられる？　早くついた皿は、早くどうなる？　手の火は、元火のほかの、どこでもらえるかな？',
    5: '仲間の手の火も、火。火が消えなかったのは、どこを、どちらへ歩いていた時？　それは、氷の板でなくてもいい？', 4: '火ばちを、先に台へ帰したら？　火は、この盤の中だけにある？　たき火は、旅の時、ほかに何に使う？', 6: '手からなくなった火は、どこへ行った？　向こうの家に火をつけると、こちらでは？　そこにいない家の火も、つぎたせる？'
  }
};
