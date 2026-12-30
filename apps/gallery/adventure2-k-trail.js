/* もふもふ冒険 2：足あとの前後（trail）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   雪の上の決まりは 1 つ：あとから踏んだほうが、上になる。40 は、足あとを自分たちで作る（下の「足あとを、作る」）。41〜44 は、ついている足あとを読む：
   石板の数だけ、うめた順に掘る。全部掘ってから、はじめて調べる
   順が合うと、光の影が、足あとの上を本当に歩いた順に歩く（答え合わせ。TALE 秒）。それが終わってから、段が進む
   場所は、野原のまん中からの m（+x が西、+z が北）。s は、足あとの線にそった長さ（m）
   盤：{ trails 足あとの線の列, over 交わり [[上の線, s, 下の線, s, 印★]]（印 2：下の線の者が、もう 1 度その上を踏んでいる／1：小山が上にのっていて、上下が見えない）,
         spots うめた物 [x, z, 1 なら目に見えない]（うめた順）, ice★ 氷 [x, z, 半径], home★ 人がまだいる所 [x, z]（掘ると、灯りが見える）,
         stumps★ 切り株 [x, z, 1 なら、まわりに木のくずがない]（くずがあれば、そこで木をのせて重くなった。なければ、そりがおろした物で、下に宝がある）、
         leaf★ 落ちている木の葉 [x, z]（化けていた者が、もとにもどった所）、
         sly★ true なら、つま先のとおりに歩いていない人がいる（青い輪が、人の道を使わない） }
   線：{ who 者, line 通る点の列（つま先の向き。そりは、どちら向きか分からない）, ends [はじめ, おわり] の様子,
         deep★ 深い所 [s, s], soft★ 雪をかぶった所, twin★ 二重の所, pads★ 中にほかの足あとがある所 [s, s, 者, 向き ±1],
         wet★ ぬれて、こおっている所 [0, s]（氷でなく、水から出てきた）,
         clock 本当に歩いた時 [[s, 時]…]・other★ 同じ線を歩いた、もう 1 人の時（どちらも、答え合わせだけが使う） }
     ends：はし 野原の外へ続く／氷 氷のふち／道 ほかの足あとの上／なし まわりに何もない（同じ所から、ほかの者の足あとが始まっていれば、化けた）
   本体：[掘った順（1 つ 3 ビット。うめた物の番号 + 1）, 何もなかった穴の場所, 全部うまりなおした回数, 0, 0, 0] */
import { near } from './adventure2-kit.js?v=5.00';

export const FIELD = 11, GAP = 0.2, RACK = [1.6, -(FIELD + 1.3)], TALE = 7;           // 足あとが読める半径／線を点に分ける間かく／スコップがささっている所（m）／答え合わせの秒
export const stake = (n, i) => [FIELD + 1.7, ((n - 1) / 2 - i) * 0.9];                // 野原の西のはしの、数の木ぐい（n 本の i 番め。北から）
const REACH = 1.3, FIND = 2, MOST = 999;                                            // さわれる長さ／見えない物が出る、穴からの長さ（m）
const known = new WeakMap();

/* 点の列を通る、なめらかな線：{ l GAP ごとの点 [x, z], len 長さ }／その s の所 { x, z, ry 向き } */
export function path(line) {
  if (known.has(line)) return known.get(line);
  const n = line.length, P = i => i < 0 ? line[0].map((v, k) => 2 * v - line[1][k]) : i >= n ? line[n - 1].map((v, k) => 2 * v - line[n - 2][k]) : line[i], fine = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 16; j++) {
    const t = j / 16, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    fine.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  fine.push(line[n - 1]); const l = [fine[0]]; let rest = GAP;
  for (let i = 1; i < fine.length; i++) {
    let [x, z] = fine[i - 1]; const [X, Z] = fine[i]; let d = Math.hypot(X - x, Z - z);
    while (d >= rest) { x += (X - x) * rest / d; z += (Z - z) * rest / d; l.push([x, z]); d = Math.hypot(X - x, Z - z); rest = GAP; } rest -= d;
  }
  const r = { l, len: (l.length - 1) * GAP }; known.set(line, r); return r;
}
export function along(line, s) {
  const { l } = path(line), i = Math.max(0, Math.min(l.length - 2, Math.floor(s / GAP))), f = s / GAP - i, [a, b] = [l[i], l[i + 1]];
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, ry: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
// その場所にいちばん近い s と、そこまでの長さ
export function nearest(line, x, z) {
  const { l } = path(line); let s = 0, d = 1e9; l.forEach((e, i) => { const n = Math.hypot(e[0] - x, e[1] - z); if (n < d) { d = n; s = i * GAP; } }); return { s, d };
}

const spot = e => [Math.round(e.x * 10) / 10, Math.round(e.z * 10) / 10], byPlace = (a, b) => a[1] - b[1] || a[0] - b[0];
/* 目に見える事だけを、足あとの線ごとに、はじめから順にならべる：[{ who, toes つま先があるか, ends, deep・soft はじめの様子, list }]
   way 1 m ごとの場所。list の 1 つ：{ at, with 交わる線の番号, how 上 踏んでいる・下 踏まれている・両 踏まれてから、もう 1 度踏んでいる・間 その相手・山 小山の下で見えない（hill 小山の番号） }・{ at, hill 小山の番号 }・{ at, to 深・浅・旧（雪をかぶっている）・新・二重・一重, stump★ そばの切り株 [x, z], clean★ その切り株に、木のくずがない }（ここから、そうなる）・{ at, pads 中に見える者 か '', dir } */
export function scene(st) {
  if (known.has(st)) return known.get(st);
  const hills = st.spots.filter(e => !e[2]).map(e => [e[0], e[1]]).sort(byPlace), trails = st.trails.map((t, i) => {
    const { l, len } = path(t.line), list = [], lids = [];
    const add = (s, more) => { if (more.with != null || (s > 0.01 && s < len - 0.01)) list.push({ s, at: spot(along(t.line, s)), ...more }); };
    for (const [a, sa, b, sb, mark] of st.over) {
      const at = spot(along(st.trails[a].line, sa)), lid = mark === 1 ? { how: '山', hill: hills.findIndex(e => Math.hypot(e[0] - at[0], e[1] - at[1]) < 0.3) } : null;
          // at：2 本のどちらから見ても、同じ場所
      if (lid) lids.push(lid.hill); if (a === i) add(sa, { at, with: b, how: mark ? '間' : '上', ...lid });
        if (b === i) add(sb, { at, with: a, how: mark ? '両' : '下', ...lid });
    }
    hills.forEach(([x, z], n) => { const e = nearest(t.line, x, z); if (e.d < 0.4 && !lids.includes(n)) add(e.s, { at: [x, z], hill: n }); });
    for (const [key, on, off] of [['deep', '深', '浅'], ['soft', '旧', '新'], ['twin', '二重', '一重']]) if (t[key]) for (const [s, to] of [[t[key][0], on], [t[key][1], off]]) {
      const e = along(t.line, s), far = o => Math.hypot(o[0] - e.x, o[1] - e.z),
        [o] = key === 'deep' ? (st.stumps || []).filter(o => far(o) < 1.7).sort((a, b) => far(a) - far(b)) : [];
      add(s, { to, ...(o && { stump: [o[0], o[1]], ...(o[2] && { clean: true }) }) });
    }
    if (t.pads) { add(t.pads[0], { pads: t.pads[2], dir: t.pads[3] }); add(t.pads[1], { pads: '', dir: 0 }); }
    const from = key => !!t[key] && t[key][0] <= 0.01;
    return { who: t.who, toes: t.who !== '橇', ends: t.ends, deep: from('deep'), soft: from('soft'), wet: from('wet'),
      way: l.filter((_, i) => i % 5 === 0 || i === l.length - 1).map(([x, z]) => spot({ x, z })), list: list.sort((a, b) => a.s - b.s).map(({ s, ...e }) => e) };
  });
  const r = { hills, trails }; known.set(st, r); return r;
}

/* ── 本当にあった事（答え合わせ）──
   runs：歩いた者ごとの時 [{ i 線, c [[s, 時]…] }]／tale：早い順の [{ t 時, run 歩いた者の番号, i 線, what, at, end★ 線のはしの様子, back★ 後ろ向き }]
     what：来 歩きはじめた・去 歩きおわった・埋 うめた・乗 のせた・降 おろした（あとで、だれかが持って行った）／spot がある物は、うめた物の番号 */
export const runs = st => st.trails.flatMap((t, i) => [t.clock, t.other].filter(Boolean).map(c => ({ i, c })));
function times(c, s) {                                                                 // その s を通った時の列
  const l = []; for (let i = 1; i < c.length; i++) {
    const [[a, t], [b, u]] = [c[i - 1], c[i]]; if (s < Math.min(a, b) - 0.25 || s > Math.max(a, b) + 0.25) continue;
    const v = a === b ? u : t + (u - t) * Math.max(0, Math.min(1, (s - a) / (b - a))); if (!l.length || v - l.at(-1) > 0.3) l.push(v);
  } return l;
}
const told = new WeakMap(), fake = (st, x, z) => !!st.stumps?.some(e => e[2] && e[0] === x && e[1] === z);
/* うめた物が、どの線の者の物か（くずのない切り株は、線のすぐ横にある） */
export const beside = (st, [x, z]) => fake(st, x, z) ? st.trails.map((t, i) => [nearest(t.line, x, z).d, i]).sort((a, b) => a[0] - b[0])[0][1] : -1;
export function tale(st) {
  if (told.has(st)) return told.get(st);
  const all = runs(st), out = [], line = i => st.trails[i].line, place = (i, s) => spot(along(line(i), s));
  all.forEach(({ i, c }, run) => {
    const t = st.trails[i], { len } = path(t.line), [s0, t0] = c[0], [s1, t1] = c.at(-1),
      way = t.other ? (run && all[run - 1].i === i ? -1 : 1) : Math.sign(s1 - s0) || 1, end = s => s < 0.1 ? t.ends[0] : s > len - 0.1 ? t.ends[1] : '中';
    out.push({ t: t0, run, i, what: '来', at: place(i, s0), end: end(s0), ...(t.who === '人' && way < 0 && { back: true }) },
      { t: t1 + 0.01, run, i, what: '去', at: place(i, s1), end: end(s1) });
    if (t.deep && !t.other) t.deep.forEach((s, k) => { if (s > 0.1 && s < len - 0.1) out.push({ t: times(c, s)[0], run, i, what: (k === 0) === way > 0 ? '乗' : '降',
      at: place(i, s) }); });
  });
  st.spots.forEach(([x, z, hid], n) => {
    const lid = st.over.find(([a, s, , , mark]) => mark === 1 && Math.hypot(place(a, s)[0] - x, place(a, s)[1] - z) < 0.3);
    const host = beside(st, [x, z]), l = all.flatMap(({ i, c }, run) => { const e = nearest(line(i), x, z);
      return (host < 0 ? e.d < 0.4 && (!lid || lid[0] === i) : i === host) ? times(c, e.s).map(t => ({ t, run, i })) : []; }).sort((a, b) => a.t - b.t);
    const e = hid ? l.at(-1) : l[0], drop = out.findIndex(o => o.what === '降' && o.run === e.run && Math.hypot(o.at[0] - x, o.at[1] - z) < (host < 0 ? 0.5 : 1.7));
      if (drop >= 0) out.splice(drop, 1);
    out.push({ ...e, t: e.t + (st.home && hid ? 0.02 : 0), what: '埋', at: [x, z], spot: n });     // 人がいる所は、着いたあと
  });
  const r = out.sort((a, b) => a.t - b.t); told.set(st, r); return r;
}

/* 小さくて、4 m 以内で見ないと分からない所（中の足あと・二重・2 回通った所・切り株のまわり）のうち、at から見える物：['線,番号'…] */
const close = (trails, at) => trails.flatMap((t, i) => t.list.flatMap((e, j) => {
  if (!(e.pads || e.to === '二重' || e.how === '両' || e.how === '間' || e.stump)) return []; if (!at) return [`${i},${j}`];
  const far = p => Math.hypot(p[0] - at.x, p[1] - at.z); if (e.stump) return far(e.stump) < 4 ? [`${i},${j}`] : [];
  const end = e.with != null ? e.at : t.list.slice(j + 1).find(f => f.pads === '' || f.to === '一重')?.at || t.way.at(-1),
    index = p => t.way.reduce((n, w, m) => Math.hypot(w[0] - p[0], w[1] - p[1]) < Math.hypot(t.way[n][0] - p[0], t.way[n][1] - p[1]) ? m : n, 0);
  return t.way.slice(index(e.at), index(end) + 1).some(p => far(p) < 4) ? [`${i},${j}`] : [];
}));

const read = code => { const l = []; for (let c = code; c; c = Math.floor(c / 8)) l.push(c % 8 - 1); return l; };   // 掘った順 → うめた物の番号の列
const write = l => l.reduce((n, e, i) => n + (e + 1) * 8 ** i, 0);
const hole = code => code ? [((code - 1) % 128) / 4 - 16, Math.floor((code - 1) / 128) / 4 - 16] : null;
const code = (x, z) => 1 + Math.max(0, Math.min(127, Math.round((x + 16) * 4))) + 128 * Math.max(0, Math.min(127, Math.round((z + 16) * 4)));
/* 掘った順と、じかにけんかする交わりの場所（なければ null）。向きの分からない線（そり・sly の時の人）と、2 回通った所・小山の下の交わりは、数えない */
function clash(st, dug) {
  const on = st.spots.map(([x, z], n) => { const l = st.trails.map(t => nearest(t.line, x, z)), i = l.reduce((b, e, i) => e.d < l[b].d ? i : b, 0);
    return { i, s: l[i].s, no: dug.indexOf(n), lid: l.filter(e => e.d < 0.4).length > 1 }; });
  const blind = i => st.trails[i].who === '橇' || (st.sly && st.trails[i].who === '人');
  const e = st.over.find(([a, sa, b, sb, mark]) => !mark && a !== b && !blind(a) && !blind(b)
    && on.some(p => p.i === b && !p.lid && p.s < sb && on.some(q => q.i === a && q.s > sa && q.no < p.no)));
  return e ? spot(along(st.trails[e[0]].line, e[1])) : null;
}
/* にせの切り株がある盤：荷の重さが変わる所のまわりは、どこを掘っても、その所の 1 つの穴になる（立つ所を、少しずつずらして掘り直さなくてよい） */
const turns = st => st.stumps?.some(e => e[2]) ? st.trails.flatMap(t => (t.deep || []).filter(s => s > 0.1 && s < path(t.line).len - 0.1).map(s => spot(along(t.line, s)))) : [];
const ground = (st, at) => { const by = l => l.some(e => Math.hypot(e[0] - at[0], e[1] - at[1]) < 0.3); return by(st.stumps || []) ? '株' : by(turns(st)) ? '地' : ''; };
const right = (st, dug) => dug.length === st.spots.length && dug.every((e, i) => e === i);
const world = (p, [x, z]) => ({ x: p.x + x, z: p.z + z }), REST = [0, 0, 0], armed = q => q.items[q.hold]?.kind === 'shovel';
// 野原の南のはしにささっているスコップ：島のどこかで休んでいる、いちばん近い 1 本が、手に入る
const spare = (p, q) => q.items.filter(t => t.kind === 'shovel' && q.lies(t)).sort((a, b) => near(a, p) - near(b, p))[0];

/* ── 足あとを、作る（40）──
   像にさわると、光の動物がぬけ出して、道を歩き、足あとを付ける。交わる所の「しるしの石」の絵（上と下）のとおりに、全部の足あとを重ねる。
   すぐ前に人がいると、動物は止まる。人の線があれば、歩くのは遊ぶ人：何ものっていない台に立ってから、道にそって歩く
   盤：{ walk: true, trails [{ who, line }]（人は、いちばん後ろ）, over [[上になる線, s, 下になる線, s, しるしの石 [x, z]]], stand 何ものっていない台 [x, z], plan ヒントの道すじ（下の advise） }
   本体：[はじめの時計, 歩く者 4 人ぶん, 交わりごとに先に通った者（2 ビットずつ）+ WRONG ちがった + 2 × WRONG × やり直した回数]
     歩く者：0 まだ／1 + 歩いているか + 2 × 所（GAP ごと）+ 512 × はじめの時計から（0.1 秒）。いまの所は時計から計算するので、出た・止まった・人がまたいだ時にだけ書く */
export const PACE = { 狐: 0.22, 兎: 0.3, 鳥: 0.17, 熊: 0.15 };                         // 光の動物が、0.1 秒に進む長さ（m）
const AHEAD = 1, WIDE = 1.45, WRONG = 1024, OLD = 30000, PRAISE = 2.2;               // 体の AHEAD m 前から、WIDE m の中に人がいると止まる／ほうっておくと雪がつもる時（0.1 秒）／合ってから、段が進むまでの秒
export const post = t => spot(along(t.line, -0.7));                                   // 像のある所
const walkers = (st, b, now) => st.trails.map((t, i) => {
  const n = b[1 + i] - 1, { len } = path(t.line); if (n < 0) return { on: false, go: false, from: -1, s: -1, t: 0, len, v: PACE[t.who] };
  const go = n % 2 > 0, from = Math.min(len, Math.floor(n / 2) % 256 * GAP), at = b[0] + Math.floor(n / 512);
  return { on: true, go, from, t: at, len, v: PACE[t.who], s: go ? Math.min(len, from + PACE[t.who] * Math.max(0, now - at)) : from };
});
// 交わりごとに、先に通ったのは：1 下になる者（絵のとおり）・2 上になる者・0 まだ、だれも
const firsts = (st, b, w) => st.over.map(([a, sa, u, su], c) => {
  const old = Math.floor(b[5] / 4 ** c) % 4, when = (l, s) => l.s < s - 1e-6 ? Infinity : l.go ? l.t + Math.max(0, s - l.from) / l.v : l.t; if (old) return old;
  const x = when(w[u], su), y = when(w[a], sa); return Math.min(x, y) === Infinity ? 0 : x <= y ? 1 : 2;
});
const both = (w, [a, sa, u, su]) => w[a].s >= sa - 1e-6 && w[u].s >= su - 1e-6, amiss = b => b[5] % (2 * WRONG) >= WRONG, begun = b => b.slice(1, 5).some(Boolean);
// 本体を書く前に、いままでの前後を覚えさせる。i があれば、その者を、いま s に置く
function mark(st, b, now, i, s, go) {
  const keep = b => [...b.slice(0, 5), firsts(st, b, walkers(st, b, now)).reduce((n, r, c) => n + r * 4 ** c, Math.floor(b[5] / WRONG) * WRONG)];
  if (i == null) return keep(b); if (!begun(b)) b = [now, 0, 0, 0, 0, b[5]]; b = keep(b);
  b[1 + i] = 1 + go + 2 * Math.min(255, Math.ceil(s / GAP - 0.01)) + 512 * (now - b[0]); return keep(b);
}
const blank = b => [0, 0, 0, 0, 0, Math.min(8000, Math.floor(b[5] / (2 * WRONG)) + 1) * 2 * WRONG];
const human = st => st.trails.findIndex(t => t.who === '人');
const made = (st, w, r) => st.over.every((e, c) => r[c] === 1 && both(w, e));             // 全部の交わりが、絵のとおり
/* 見える物：trails [{ who, from 像か台の所, way 道, len, on 出たか, s 足あとの先, go 歩いているか, at いまの所, met★ この人の前で止まった所 }]／stones [{ at, cross 交わり, up, down 絵の上と下の者, lit 0 まだ・1 灯った・2 ちがう }]
   over 交わり [[線, s, 線, s, いま上に見える線（−1 は、まだ）]]／self さいごの段が解けて、台に人の像が立ったか／mine 台に立ったのは、この人か／away その人が、道からはなれているか */
function scenery(p, st, b, q) {
  const w = walkers(st, b, (q?.now || 0) / 100), r = firsts(st, b, w), h = human(st), own = p.own || {}; if (own.walk && w[h]?.on) w[h].s = Math.max(w[h].s, own.s);
  const trails = st.trails.map((t, i) => { const { l } = path(t.line), e = w[i], at = spot(along(t.line, Math.max(0, e.s)));
    return { who: t.who, from: i === h ? st.stand : post(t), way: l.filter((_, n) => n % 5 === 0 || n === l.length - 1).map(([x, z]) => spot({ x, z })), len: Math.round(e.len * 100) / 100, on: e.on, s: Math.round(e.s * 100) / 100,
      go: e.go && e.s < e.len, at, met: own.met?.[i] || null }; });
  return { walk: true, trails, stand: st.stand, over: st.over.map((e, c) => [...e.slice(0, 4), both(w, e) ? r[c] === 1 ? e[0] : e[2] : -1]),
    stones: st.over.map((e, c) => ({ at: e[4], cross: spot(along(st.trails[e[0]].line, e[1])), up: st.trails[e[0]].who, down: st.trails[e[2]].who, lit: both(w, e) ? r[c] : 0 })),
    wrong: p.bad.length > 0, done: made(st, w, r), self: st === p.st.at(-1) && made(st, w, r), mine: !!own.walk, away: !!own.away };
}
function reachOut(p, st, b, q, me) {
  const w = walkers(st, b, q.now / 100); if (p.bad.length || amiss(b)) return null;
  const l = st.trails.map((t, i) => ({ i, t, at: world(p, t.who === '人' ? st.stand : post(t)) })).filter(e => !w[e.i].on && near(e.at, me) < (e.t.who === '人' ? 1.4 : 1.8))
    .sort((a, b) => near(a.at, me) - near(b.at, me))[0]; if (!l) return null; const man = l.t.who === '人';
  return { label: man ? '台に立つ' : `${l.t.who}の像にさわる`, at: l.at, run: () => {
    if (man) Object.assign(p.own, { walk: true, s: 0 }); q.tell('tone', p, { pitch: l.i }); q.write(p, mark(st, b, q.clock, l.i, 0, man ? 0 : 1)); } };
}
function tread(p, q, st, b, dt, me) {
  if (!begun(b)) { if (p.own.on) p.own = {}; return; } const { own } = p, v = p.v, w = walkers(st, b, q.now / 100), r = firsts(st, b, w), h = human(st); own.on = true;
  const put = (i, s, go) => q.write(p, mark(st, b, q.clock, i, s, go));
  if (amiss(b)) { if (!p.bad.length) q.write(p, blank(b)); return; } if (q.clock - b[0] > OLD) { q.write(p, blank(b)); return; }
  if (made(st, w, r)) { if ((own.end = (own.end || 0) + dt) > PRAISE) q.win(p); return; }
  if (st.over.some((e, c) => r[c] === 2 && both(w, e))) { const n = mark(st, b, q.clock); n[5] += WRONG; q.write(p, n); return; }
  // 動物：すぐ前に人がいると止まり、どくと、また歩く。止めた人の端末が書く（その人が部屋を出たら、だれかが、1.5 秒たってから）
  for (const [i, l] of w.entries()) {
    if (p.v !== v) return; if (i === h || !l.on || l.s >= l.len - 0.5) continue; const at = along(st.trails[i].line, l.s + AHEAD), e = world(p, [at.x, at.z]), clear = o => near(e, o) > WIDE + 0.2;
    if (l.go) { if (l.s > 2 && near(e, me) < WIDE) { (own.held ||= {})[i] = true; (own.met ||= {})[i] = spot(along(st.trails[i].line, l.s)); put(i, l.s, 0); } continue; }
    const still = own.still ||= {}; still[i] = q.bodies(p).every(clear) ? (still[i] || 0) + dt : 0;
    if (own.held?.[i] ? clear(me) : still[i] > 1.5) { if (own.held) own.held[i] = false; still[i] = 0; put(i, l.s, 1); }
  }
  // 台に立った人：道にそって進んだ分だけ、足あとが付く。またいだ時と、はしに着いた時に書く
  const l = w[h]; if (p.v !== v || !own.walk || !l?.on) return; const { line } = st.trails[h]; let d = 1.3, s = own.s;
  for (let x = own.s; x <= Math.min(l.len, own.s + 1.4); x += GAP) { const e = along(line, x), n = near(world(p, [e.x, e.z]), me); if (n < d) { d = n; s = x; } }
  own.s = s; const e = along(line, s); own.away = near(world(p, [e.x, e.z]), me) > 1.8; if (l.from >= l.len - 0.5) return;
  if (s >= l.len - 0.5) put(h, l.len, 0); else if (st.over.some(([a, sa, u, su]) => { const c = a === h ? sa : u === h ? su : 99; return c > l.from && c <= s; })) put(h, s, 0);
}
/* 次の 1 手。plan の 1 つ：{ who 出す者, after★ [者, s] その者が、そこまで来てから }・{ hold 止める者, s その所で, until [者, s] その者が、そこへ行くまで }・{ on 人が進む所, after★ } */
export function advise(plan, p, st, q) {
  const now = () => walkers(st, p.v.slice(2), q.now / 100), ok = e => !e || now()[e[0]].s >= e[1], w = now(), h = human(st), wait = (a, e) => { for (let n = 0; n < 1200 && !ok(e) && begun(p.v.slice(2)); n++) a.tick(); };
  const at = (i, s, side = 0) => { const e = along(st.trails[i].line, s); return world(p, [e.x + Math.cos(e.ry) * side, e.z - Math.sin(e.ry) * side]); }, been = () => Math.max(p.own.s || 0, 0);
  const m = !amiss(p.v.slice(2)) && plan.find(e => e.who != null ? !w[e.who].on : e.hold != null ? !ok(e.until) : Math.max(been(), w[h].s) < e.on - 0.5);
  if (!m) return { at: world(p, st.stand), label: '', act: a => a.wait(0.5) };
  if (m.who != null) { const man = m.who === h, to = world(p, man ? st.stand : post(st.trails[m.who])), label = man ? '台に立つ' : `${st.trails[m.who].who}の像にさわる`;
    return { at: to, label, act: a => { a.go(to, man ? 0.4 : 1.2); wait(a, m.after); a.act(label); } }; }
  if (m.hold != null) return { at: at(m.hold, m.s + AHEAD), label: '', act: a => { a.go(at(m.hold, m.s + AHEAD), 0.3); wait(a, m.until); a.go(at(m.hold, m.s + AHEAD, 3), 0.4); } };
  return { at: at(h, m.on), label: '', act: a => { wait(a, m.after); for (let n = 0; n < 60 && been() < m.on - 0.3; n++) a.walk(at(h, Math.min(m.on, been() + 1.2)), 0.3, 3); } };
}

export default {
  kind: 'trail', undo: false, size: 6, span: p => FIELD + (p.st[p.v[0]].walk ? 1.4 : 0.7), timed: (p, s) => !!p.st[s].walk,
  max: (p, s, i) => p.st[s].walk ? 16777215 : [8 ** p.st[s].spots.length - 1, 128 * 128, MOST, ...REST][i],
  begin: () => [0, 0, 0, 0, 0, 0],
  walls: p => { const st = p.st[p.v[0]]; return st.walk ? st.trails.filter(t => t.who !== '人').map(t => [...Object.values(world(p, post(t))), 0.3]) : []; },
  back: (p, q) => p.st[p.v[0]].walk && begun(p.v.slice(2)) && !p.bad.length ? { label: 'はじめから', run: () => q.restart(p) } : null,
  judge: (p, s, body, q) => {
    if (p.st[s].walk) { const st = p.st[s], r = amiss(body) ? firsts(st, body, walkers(st, body, q.now / 100)) : []; return { ok: false, bad: r.flatMap((e, c) => e === 2 ? ['石' + c] : []) }; }
    const l = read(body[0]), st = p.st[s]; return { ok: false, bad: l.length < st.spots.length || right(st, l) ? [] : [clash(st, l) || '順'] };
        // 合った時は、答え合わせのあとに、step が進める
  },
  /* n 石板の数／tool スコップを持っているか／lead ささっているスコップが光っているか／ice 氷／trails 足あと（上の scene）／stumps 切り株／leaf 木の葉／marks 小山と、掘りあてた所 [{ at, no 掘った番号（まだなら 0）, what★ 出てきた物（箱・宝・人・二人） }]。目に見えない物は、掘りあてるまで入れない
     miss 何もなかった穴（missed その底：株 本物の切り株の根・地 荷の重さが変わる所の、かたい地面）／wrong 順がちがった（ゆれている）／clash その順と合わない交わり（光る。じかに合わない所がなければ null）／done 解けた形／tale 解けた時だけ、本当にあった事（上の tale）
     close 近くで見ないと分からない所のうち、いま見えている物（上の close） */
  view: (p, s, body, see, q) => {
    if (p.st[s].walk) return scenery(p, p.st[s], body, q); const st = p.st[s], { hills, trails } = scene(st), dug = read(body[0]), done = right(st, dug),
      no = ([x, z]) => dug.findIndex(i => st.spots[i][0] === x && st.spots[i][1] === z) + 1;
    const what = e => ({ at: [e[0], e[1]], no: no(e), what: st.home && Math.hypot(st.home[0] - e[0],
      st.home[1] - e[1]) < 0.5 ? (st.trails.some(t => t.other) ? '二人' : '人') : fake(st, e[0], e[1]) ? '宝' : '箱' });
    return {
      n: st.spots.length, tool: !q || armed(q), lead: !!q && p.own?.lead > q.now, ice: st.ice || null, stumps: st.stumps || [], leaf: st.leaf || null, trails,
        miss: hole(body[1]), missed: body[1] ? ground(st, hole(body[1])) : '',
        wrong: p.bad.length > 0,
      clash: Array.isArray(p.bad[0]) ? p.bad[0] : null, done, tale: done ? tale(st) : null,
      marks: [...hills.map(at => ({ at, no: no(at) })), ...dug.map(i => st.spots[i]).filter(e => e[2]).map(what)],
        close: close(trails, q?.me && { x: q.me.x - p.x, z: q.me.z - p.z }),
    };
  },
  aim: (p, q, me) => {
    const st = p.st[p.v[0]]; if (st.walk) return reachOut(p, st, p.v.slice(2), q, me); const [order, , fails] = p.v.slice(2), dug = read(order); if (near(p, me) > FIELD + 2 || p.bad.length) return null;
    if (right(st, dug)) return p.own.tale > 1 ? { label: '先へ進む', at: { x: me.x + Math.sin(me.ry) * 0.5, z: me.z + Math.cos(me.ry) * 0.5 },
      run: () => { p.own.tale = TALE; } } : null;
    if (dug.length === st.spots.length) return null;
    const l = st.spots.map((e, i) => ({ i, hid: e[2], at: world(p, e) })),
      pick = f => l.filter(f).filter(e => near(e.at, me) < REACH).sort((a, b) => near(a.at, me) - near(b.at, me))[0];
    const hill = pick(e => !e.hid || dug.includes(e.i));
    if (!armed(q)) {
      const at = world(p, RACK), it = near(at, me) < 1.9 && q.free() && spare(p, q);
        if (it) return { label: 'スコップを持つ', at, run: () => { q.hold = it.i; q.tell('take', it); } };
      return hill && !dug.includes(hill.i) ? { label: '手では掘れない', at: hill.at, run: () => { p.own.lead = q.now + 5000; } } : null;   // スコップのある所が光る
    }
    const put = (list, miss = 0) => q.write(p, [write(list), miss, fails, ...REST]), dig = i => { q.tell('tone', p, { pitch: dug.length }); put([...dug, i]); };
    if (hill) return dug.includes(hill.i) ? { label: 'うめもどす', at: hill.at, run: () => put(dug.filter(i => i !== hill.i)) }
      : { label: '掘る', at: hill.at, run: () => dig(hill.i) };
    // 切り株は、すぐそばか、1.7 m までで切り株を向いた時だけ、ボタンが変わって掘れる（跡の上を掘って、まぐれで当たる事はない）
    const at = { x: me.x + Math.sin(me.ry) * 0.5, z: me.z + Math.cos(me.ry) * 0.5 }, face = { x: me.x + Math.sin(me.ry) * 1.2, z: me.z + Math.cos(me.ry) * 1.2 };
    const stump = (st.stumps || []).find(e => { if (dug.some(i => st.spots[i][0] === e[0] && st.spots[i][1] === e[1])) return false; const o = world(p, e), d = near(o, me); return d < 1 || (d < 1.7 && near(o, face) < 0.7); });
    if (stump) { const e = l.find(e => e.hid && e.at.x === p.x + stump[0] && e.at.z === p.z + stump[1]);
      return { label: '切り株の下を掘る', at: world(p, stump), run: () => { if (e) dig(e.i); else put(dug, code(stump[0], stump[1])); } }; }
    return { label: 'ここを掘る', at, run: () => {
      const e = l.filter(e => e.hid && !dug.includes(e.i) && !fake(st, ...st.spots[e.i]) && near(e.at, at) < FIND)[0]; if (e) { dig(e.i); return; }
      const c = turns(st).map(c => ({ c, d: near(world(p, c), at) })).filter(e => e.d < FIND).sort((a, b) => a.d - b.d)[0]?.c; put(dug, c ? code(...c) : code(at.x - p.x, at.z - p.z));
    } };
  },
  // 全部掘った時：合っていれば、答え合わせのあとに進む。順がちがえば、ゆれおわってから、全部うまりなおす
  step: (p, q, { dt, me }) => {
    const st = p.st[p.v[0]]; if (st.walk) { tread(p, q, st, p.v.slice(2), dt, me); return; } const [order, , fails] = p.v.slice(2), dug = read(order); if (p.bad.length || dug.length < st.spots.length) return;
    if (!right(st, dug)) q.write(p, [0, 0, Math.min(MOST, fails + 1), ...REST]); else if ((p.own.tale = (p.own.tale || 0) + dt) > TALE) q.win(p);
  },
  answer: (p, s, body, q) => {
    if (p.st[s].walk) return advise(p.st[s].plan, p, p.st[s], q); if (!armed(q)) return spare(p, q) ? { at: world(p, RACK), label: 'スコップを持つ' } : null;
    const { spots } = p.st[s], dug = read(body[0]); if (right(p.st[s], dug)) return { at: world(p, spots.at(-1)), label: '先へ進む', act: a => a.wait(TALE) };
    const i = dug.findIndex((e, i) => e !== i); if (i >= 0) return { at: world(p, spots[dug[i]]), label: 'うめもどす' };
    const e = spots[dug.length]; return { at: world(p, e), label: !e[2] ? '掘る' : fake(p.st[s], e[0], e[1]) ? '切り株の下を掘る' : 'ここを掘る' };
  },
  hints: {
    1: '足あとが重なった所を、近くで見よう。上に見えるのは、先に通った足あと？ あとから通った足あと？',
    40: '先に着く動物を、先に出さないといけない？ 道の長さと、足のはやさを、見くらべよう。歩いている動物の、すぐ前に立つと、どうなる？ くつの足あとは、だれの？ その人は、道のとちゅうで足を止めて、ほかの事もできる？',
    41: '狐は、ほんとうに消えた？ 足あとの深さは、ずっと同じ？ 掘って何もなかった所を、あとから通ったのは、だれ？',
    42: '氷に入った者と、出てきた者を、くらべてみよう。入るより先に出た者は、いない？ くっきりした足あとは、いつからのもの？ ぬれた足あとは、どこでぬれたのだろう？',
    43: 'そりに、つま先はない。では、交わる所を 2 つくらべると、どちらを先に通った？ 太さが変わったのは、のせたから？ おろしたから？ 順が輪になってしまったら、いちばん信じていた物を、うたがってみよう',
    44: 'その足あとは、どこから来て、どこへ行った？ 1 つの所を 2 回通った者は、いない？ つま先は、うそをつける。1 本に見える道は、ほんとうに 1 人の道だろうか？',
  },
};
