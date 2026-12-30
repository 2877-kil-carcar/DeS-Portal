/* もふもふ冒険 2：一筆の道（stroke）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   はじめの床から、となりの床へ歩いた所に氷がはって、1 本の線になる。もう 1 つのはし（おわりの床）に着いた時に調べる。
   ・矢の印のある盤（turned）では、どちらのはしから歩き始めてもよい（印のない盤では、逆から歩いても同じ線なので、できなくしてある）
   ・氷を踏むと割れて、線はその床までもどる。だから歩いては交われないが、跳べば、氷を 1 つこえて、まっすぐ先の床へつながる
   ・見る石のある盤（tall）では、氷が壁になって立つ。通れないし、跳びこえられない。1 つ前の床へもどる時だけ、しずむ
   ・ふちの丸太・水・石の上では、線は切れる（snap）
   ・氷が壁にならない盤では、となりの 3 つに氷がはった水は、こおって床になる（frozen）
   ・板の橋は、わたり終わると水にしずむ。もう氷ではないので、踏めない・跳びこえられない・数の石も数えない（icy）
   ・きつね火は、線が 1 歩のびるたびに、同じ向きへ 1 マス動く。行けない時は動かない。動けないまま線に踏まれると、消える（ember）
   盤：{ rows 床の字, gate★ ふちの丸太の切れ目 [[マス, 向き]…]（そこからだけ、線は外の雪へ続く。外へ出られるのは 2 度まで）,
         ring★ 宙にうかぶ輪 [[マス, 0 東西・1 南北]…]（その向きに氷を跳びこえた線が、くぐる）,
         outer★ 外の雪の、盤の角にある矢 [[角 0 北西・1 北東・2 南東・3 南西, R か L]…]（外を歩く人が、その角をその向きに曲がる。同じ角に 2 つなら、両方の向きに 1 度ずつ）,
         hide★ 見る石の絵にだけ出る物（床と同じ向き・同じ場所）, wall★ 見る石の壁の、もう 1 つの盤（見えるままの字。床の線が、ここにも引かれ、両方で合えば解ける）,
         turn★ 壁の絵の回し方 0〜7・shift★ [右, 下] へずらすマス, part★ 白い石板を使う段,
         sol 答えの線（おわりの床から始まることもある）, outs★ 答えの外へ出る所 [[出る前の床の数, 1 なら時計まわり]…], slab★ 答えの石板のマス }
   字：S はじめ　G おわり　. 床　# 水　o 玉（通る）　R・L 右・左へ曲がる印　1〜4 数の石（通ったとなりの床の数）　F 火　W 雪だるま（熱がとどくとだめ）　I 氷づけの花（熱がいる）　B 板の橋　K きつね火（hide だけ）
   熱は、火から、線でない床を WARM マスまで伝わる。白い石板は、水・石・板の橋の上に置けて、ただの床になる
   本体：[歩数, 向き×12 歩, 〃, 〃, 外（1 度めの分 ＋ 2 度めの分 × TRIP。1 度分は {出る前の床の数 × 32 ＋ 入った床 ＋ 1（まだ外なら 0）} × 2 ＋ 時計まわりなら 1）,
          石板のマス＋1（0 は、まだ置いていない）, 1 なら、おわりの床から歩いた] */
import { near, STEP, gridAt, cellOf, pack, unpack } from './adventure2-kit.js?v=5.00';

export const S = 1.7, WARM = 3, ROUND = 0.6, ICE = 0.7;                               // 1 マス（m）／熱がとどくマス／石のぶつかる半径／氷の壁の、半分の幅
export const RIGHT = [3, 2, 0, 1], BACK = [1, 0, 3, 2];                               // 向き 0 東・1 西・2 北・3 南の、右／うしろ
// 床に入ったとみなす広さ・外に出たとみなす長さ（マス）／氷が割れるまで・切れた線が見えている秒（着地で氷のふちをかすっても、割れない）
const ROOM = 0.36, EDGE = 0.12, CRACK = 0.35, SNAP = 1.4, TRIP = 2048, SOLID = /[#1-4FWI]/, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

const known = new WeakMap();
/* 盤の形：g マス目／n マスの数／tall 氷が壁になる／turned 逆からも歩ける／floor・hide・wall 字の列／next[マス][向き] となりのマス（なければ -1）
   start・goal 2 つのはし／gate[マス] 切れ目の向き */
export function field(st) {
  if (known.has(st)) return known.get(st);
  const w = st.rows[0].length, h = st.rows.length, list = rows => rows ? [...rows.join('')] : null, floor = list(st.rows);
  const f = {
    g: { w, h, s: S }, n: w * h, tall: !!(st.hide || st.wall), turned: /[RL]/.test(st.rows.join('') + (st.wall || []).join('')) || !!st.outer,
    floor, hide: list(st.hide), wall: list(st.wall), start: floor.indexOf('S'), goal: floor.indexOf('G'), gate: Object.fromEntries(st.gate || []),
    next: floor.map((_, i) => STEP.map(([a, b]) => {
      const c = i % w + a, r = Math.floor(i / w) + b; return c < 0 || r < 0 || c >= w || r >= h ? -1 : r * w + c;
    })),
  };
  known.set(st, f); return f;
}
export const at = (p, f, i) => gridAt(p, f.g, i % f.g.w, Math.floor(i / f.g.w));
// a から b への向き（となりか、まっすぐ 2 つ先。どちらでもなければ -1）
export const dirOf = (f, a, b) => f.next[a].findIndex((j, d) => j >= 0 && (j === b || f.next[j][d] === b));

// 床 i が、いま氷か（しずんだ橋は、氷でない）／水 i が、こおっているか
export const icy = (f, t, i) => t.path.includes(i) && (f.floor[i] !== 'B' || i === t.slab);
export const frozen = (f, t, i) => !f.tall && f.floor[i] === '#' && i !== t.slab && f.next[i].filter(j => j >= 0 && icy(f, t, j)).length > 2;

// ── 本体 ⇔ 線 { path マスの列, outs 外へ出た所 [{ k 出る前の床の数, way 時計まわりか }…], away いま外にいる, slab 石板のマス（-1 は、まだ） } ──
export function trace(st, [n, a, b, c, out, slab, from]) {
  const f = field(st), ds = unpack([a, b, c], 2, 36), path = [from ? f.goal : f.start];
  const trips = [out % TRIP, Math.floor(out / TRIP)].filter(Boolean).map(t => ({ k: t >> 6, to: (t >> 1) % 32 - 1, way: t % 2 }));
  for (let k = 1; k <= n; k++) {
    const d = ds[k - 1], trip = trips.find(t => t.k === k); let i = trip ? trip.to : f.next[path[k - 1]][d];
    if (!trip && path.includes(i)) i = f.next[i][d];                                   // 氷のある向きへ進んだ＝跳びこえた
    if (!(i >= 0 && i < f.n) || path.includes(i) || trip && (f.gate[i] == null || f.gate[path[k - 1]] == null)) break; path.push(i);
  }
  const k = path.length, last = trips.at(-1), away = !!last && last.to < 0 && last.k === k && f.gate[path[k - 1]] != null;   // 部屋から届いた、つじつまの合わない「外」は、ない物とする
  return { path, outs: trips.filter(t => t.k < k || away && t === last).map(({ k, way }) => ({ k, way })), away, slab: slab - 1 };
}
export function body(st, { path, outs = [], away = false, slab = -1 }) {
  const f = field(st), ds = path.slice(1).map((i, k) => outs.some(o => o.k === k + 1) ? 0 : dirOf(f, path[k], i));
  const trip = (o, i) => (o.k * 32 + (away && i === outs.length - 1 ? 0 : path[o.k] + 1)) * 2 + +o.way;
  return [path.length - 1, ...pack([...ds, ...new Array(36 - ds.length).fill(0)], 2), outs.reduce((v, o, i) => v + trip(o, i) * TRIP ** i, 0), slab + 1,
    +(path[0] !== f.start)];
}
export const free = (f, t, i) => i >= 0 && (i === t.slab || !SOLID.test(f.floor[i]) || frozen(f, t, i)) && !t.path.includes(i);
const end = (f, i) => /[SG]/.test(f.floor[i]);
export const ended = (f, t) => t.path.length > 1 && !t.away && end(f, t.path.at(-1));
/* from にいた人が to へ来た時の、新しい線（変わらなければ null）。床はマスの番号、盤の外は -1。side：外との境をこえた所（マス × 4 ＋ 向き）／way：外を時計まわりに歩いて来た
   air：跳んで来た／mine：いまの線を歩いている人（ほかの人が氷を踏んでも、線は割れない） */
export function move(st, t, from, to, { side, way = 0, air, mine } = {}) {
  const f = field(st), { path, outs, away } = t, k = path.length, head = path[k - 1], gate = i => side === i * 4 + f.gate[i], j = path.indexOf(to), last = outs.at(-1);
  if (away && to === head) return { ...t, outs: outs.slice(0, -1), away: false };      // 出た床を踏み直すと、出る前にもどる
  if (away && from < 0 && gate(to) && free(f, t, to)) return { ...t, path: [...path, to], outs: [...outs.slice(0, -1), { k, way }], away: false };
  if (!away && from === head && !ended(f, t)) {
    if (to < 0) {
      if (!gate(head)) return null;
      if (last?.k === k - 1) return { ...t, path: path.slice(0, -1), away: true };     // 入った所からなら、また外へ
      return outs.length < 2 ? { ...t, outs: [...outs, { k, way: 0 }], away: true } : null;
    }
    const d = dirOf(f, head, to), mid = d < 0 ? -1 : f.next[head][d];
    if (d >= 0 && free(f, t, to)) {
      if (mid === to && (k > 1 || !f.turned || !end(f, to))) return { ...t, path: [...path, to] };   // はしからはしへ 1 歩だけの線は、ない
      if (air && !f.tall && icy(f, t, mid)) return { ...t, path: [...path, to] };
      if (air && !f.tall && mid !== to && free(f, t, mid) && !end(f, mid)) return { ...t, path: [...path, mid, to] };
    }
  }
  if (j < 0 || j === k - 1 || !icy(f, t, to) || from !== head && !mine) return null;
  return { ...t, path: path.slice(0, j + 1), outs: outs.filter(o => o.k <= j), away: false };
}
// 線が切れた所 { i マス, d 向き }：丸太をまたいだ・水や石へ行った（なければ null）
function broken(f, t, from, to, side) {
  const head = t.path.at(-1); if (t.away) return from < 0 && to >= 0 ? { i: to, d: side % 4 } : null;
  if (from !== head || ended(f, t)) return null; if (to < 0) return { i: head, d: side % 4 };
  const d = dirOf(f, head, to); return d >= 0 && !t.path.includes(to) && !(t.path.length < 2 && f.turned && end(f, to)) ? { i: head, d } : null;
}
// いまの線。まだ 1 歩も歩いていない矢の盤では、立っているほうのはしから始まる
export function line(p, st, b, on = p.own.on) {
  const f = field(st), t = trace(st, b); return f.turned && t.path.length < 2 && !t.away && on >= 0 && end(f, on) ? { ...t, path: [on] } : t;
}

// 熱：far[マス] 火からの長さ（とどかなければ 0）／hot 熱がとどいている雪だるまと花（線が上を通った花は、かたく凍る）。線 on・石・水はさえぎる
export function heat(f, on, marks) {
  const far = new Array(f.n).fill(0), hot = []; let ring = marks.flatMap((m, i) => m === 'F' ? [i] : []);
  for (let k = 1; k <= WARM; k++) {
    const l = []; for (const i of ring) for (const j of f.next[i]) if (j >= 0 && !far[j] && !SOLID.test(marks[j]) && !on.has(j)) { far[j] = k; l.push(j); }
    ring = l;
  }
  marks.forEach((m, i) => {
    if ((m === 'W' || m === 'I' && !on.has(i)) && f.next[i].some(j => j >= 0 && (far[j] || marks[j] === 'F'))) hot.push(i);
  });
  return { far, hot };
}
// きつね火 { at いまのマス（-1 は、消えた）, from 1 歩前のマス }。いない盤では null
export function ember(f, path) {
  let at = f.hide ? f.hide.indexOf('K') : -1, from = at; if (at < 0) return null;
  path.forEach((i, k) => {
    if (!k || at < 0) return; const j = f.next[at][dirOf(f, path[k - 1], i)]; from = at;
    if (j >= 0 && !SOLID.test(f.floor[j]) && !SOLID.test(f.hide[j]) && !path.slice(0, k + 1).includes(j)) at = j; else if (at === i) at = -1;
  });
  return { at, from };
}
// それぞれの床を、どちらへ曲がって通ったか：'R'・'L'・''（まっすぐ）。外との出入りは、切れ目の向きで見る
export function turns(f, { path, outs, away }) {
  const l = {}, out = k => outs.some(o => o.k === k),
    way = path.slice(1).map((i, k) => out(k + 1) ? [f.gate[path[k]], BACK[f.gate[i]]] : new Array(2).fill(dirOf(f, path[k], i)));   // [出る, 入る] 向き
  if (away) way.push([f.gate[path.at(-1)]]);
  for (let k = 1; k < way.length; k++) { const a = way[k - 1][1], b = way[k][0]; l[path[k]] = b === RIGHT[a] ? 'R' : b === BACK[RIGHT[a]] ? 'L' : ''; }
  return l;
}
// 氷を跳びこえた所：[{ i こえた床, axis 0 東西・1 南北 }…]
export const hops = (f, { path, outs }) => path.slice(1).flatMap((j, k) => {
  if (outs.some(o => o.k === k + 1)) return []; const d = dirOf(f, path[k], j), i = f.next[path[k]][d]; return i === j ? [] : [{ i, axis: d >> 1 }];
});

// ── 盤の外の雪。ふちから 0.75 マスはなれた、ひとまわりの道を、北西の角から時計まわりの長さ（マス）であらわす ──
const RIM = 0.75, loop = ({ w, h }) => ({ W: w + RIM * 2, H: h + RIM * 2, all: 2 * (w + h + RIM * 4) });
const spot = (f, i) => {
  const { W, H } = loop(f.g), c = i % f.g.w + 0.5 + RIM, r = Math.floor(i / f.g.w) + 0.5 + RIM; return [W + r, 2 * W + H + H - r, c, W + H + W - c][f.gate[i]];
};
// 切れ目 i から切れ目 j まで：a はじめ・len 長さ（時計まわりが正）。way がなければ、近いほう
export function arc(f, i, j, way) {
  const { all } = loop(f.g), a = spot(f, i), go = ((spot(f, j) - a) % all + all) % all; return { a, len: way ?? go <= all / 2 ? go : go - all };
}
// 切れ目 i から切れ目 j まで歩く間に、まわる角（0 北西・1 北東・2 南東・3 南西）を、順に
const passed = (f, i, j, way) => {
  const { W, H, all } = loop(f.g), { a, len } = arc(f, i, j, way), part = c => [-all, 0, all].map(o => (c + o - a) / len).find(e => e > 0 && e < 1);
  return [0, W, W + H, 2 * W + H].map((c, n) => [part(c), n]).filter(e => e[0]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
};
// 外へ出た所ごとに { k 出る前の床の数, way, corners まわった角 }
export const trips = (f, { path, outs, away }) => (away ? outs.slice(0, -1) : outs).map(({ k, way }) => ({ k, way: !!way, corners: passed(f, path[k - 1], path[k], !!way) }));
// それぞれの角を、どちらへ曲がったか { 角: 'R'・'L'・'RL' など }
export const corners = (f, t) => trips(f, t).reduce((l, o) => { for (const n of o.corners) l[n] = (l[n] || '') + (o.way ? 'R' : 'L'); return l; }, {});
function rim(p, f, k) {
  const { W, H, all } = loop(f.g); k = (k + all) % all;
  const [c, r] = k < W ? [k, 0] : k < W + H ? [W, k - W] : k < 2 * W + H ? [2 * W + H - k, H] : [0, all - k]; return gridAt(p, f.g, c - RIM - 0.5, r - RIM - 0.5);
}
export const corner = (p, f, n) => { const { W, H } = loop(f.g); return rim(p, f, [0, W, W + H, 2 * W + H][n]); };
// 外を歩く所の列。足あとと、ボットの歩く所
export function around(p, f, i, j, way) {
  const { a, len } = arc(f, i, j, way), n = Math.max(1, Math.ceil(Math.abs(len) / 0.4)); return Array.from({ length: n + 1 }, (_, k) => rim(p, f, a + len * k / n));
}
// 切れ目の、少し外
export const door = (p, f, i, far = 1.25) => { const [a, b] = STEP[f.gate[i]]; return gridAt(p, f.g, i % f.g.w + a * far, Math.floor(i / f.g.w) + b * far); };
// 盤のまん中から見た、体の向き（時計まわりにふえる）
const round = (p, me) => Math.atan2(p.x - me.x, me.z - p.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* 壁の盤は正方形だけ。onWall：床のマス i が、絵のどのマスに出るか（turn 0〜3 は右へ 90° ずつ。4〜7 は、左右を逆にしてから。そのあと shift だけずらし、はみ出したら反対がわから入る）
   wayOn：床の向き d が、絵ではどちらを向くか */
export function onWall(n, { turn = 0, shift: [x, y] = [0, 0] }, i) {
  let c = i % n, r = Math.floor(i / n); if (turn > 3) c = n - 1 - c; for (let k = 0; k < turn % 4; k++) [c, r] = [n - 1 - r, c];
  return (r + y) % n * n + (c + x) % n;
}
export function wayOn({ turn = 0 }, d) {
  let [x, y] = STEP[d]; if (turn > 3) x = -x; for (let k = 0; k < turn % 4; k++) [x, y] = [-y, x]; return STEP.findIndex(([a, b]) => a === x && b === y);
}

// ── 調べる ──
// 調べる盤のそれぞれ { key f 床・w 見る石の絵, marks 字, path 通ったマス, way 曲がり方, heat }
function layers(st, t) {
  const f = field(st), { slab, path } = t, floor = slab < 0 ? f.floor : f.floor.map((m, i) => i === slab ? '=' : m), way = turns(f, t), on = new Set(path), fox = ember(f, path);   // 石板を置いた所は =
  const h = heat(f, on, f.hide ? floor.map((m, i) => fox?.at === i ? 'F' : /[IF]/.test(f.hide[i]) ? f.hide[i] : m) : floor), l = [{ key: 'f', marks: floor, path, way, heat: h }];
  if (f.hide) l.push({ key: 'w', marks: fox ? f.hide.map((m, i) => i === fox.at ? 'K' : m === 'K' ? '.' : m) : f.hide, path, way, heat: h, fox });
  if (f.wall) {
    const to = i => onWall(f.g.w, st, i), flip = { R: 'L', L: 'R', '': '' }, seen = path.map(to);
    l.push({
      key: 'w', marks: f.wall, path: seen, heat: heat(f, new Set(seen), f.wall),
      way: Object.fromEntries(Object.entries(way).map(([i, m]) => [to(+i), st.turn > 3 ? flip[m] : m])),
    });
  }
  return l;
}
// 1 つの盤で合わない所を、種類ごとに：見えない石を踏んだ・玉・曲がる印・数の石・火と雪
function faults(f, { key, marks, path, way, heat: { hot } }) {
  const on = new Set(path), find = test => marks.flatMap((m, i) => test(m, i) ? [i] : []);
  return [
    find((m, i) => key === 'w' && SOLID.test(m) && on.has(i)), find((m, i) => m === 'o' && !on.has(i)), find((m, i) => (m === 'R' || m === 'L') && way[i] !== m),
    find((m, i) => +m > 0 && f.next[i].filter(j => on.has(j) && marks[j] !== 'B').length !== +m), find((m, i) => m === 'W' && hot.includes(i) || m === 'I' && !hot.includes(i)),
  ].map(l => l.map(i => key + i));
}

// ボットの体 a が、いまの床から to へ、少し走って跳ぶ
export function leap(a, to) {
  const d = near(to, a.me) || 1, x = (to.x - a.me.x) / d, z = (to.z - a.me.z) / d; for (let t = 0; t < 0.3; t += a.dt) a.tick(x, z);
  a.me.jump(); for (let t = 0; t < 2 && (t === 0 || !a.me.grounded); t += a.dt) a.tick(x, z); a.walk(to, 0.2, 4);
}

export default {
  kind: 'stroke', undo: true, size: 7, span: 6.2,
  max: (p, s, i) => { const { n } = field(p.st[s]); return i === 0 ? n - 1 : i < 4 ? 16777215 : i === 4 ? TRIP * TRIP - 1 : i === 5 ? n : 1; },
  begin: (p, s) => body(p.st[s], { path: [field(p.st[s]).start] }),
  // だめだった時は、合わない所を 1 種類だけ（f 床のマス・r 輪のマス・x 外の矢の番・w 絵のマス）。床を先に、床が全部合っていたら見る石の絵
  judge(p, s, b) {
    const st = p.st[s], f = field(st), t = trace(st, b); if (!ended(f, t)) return { ok: false, bad: [] };
    const over = hops(f, t), turned = corners(f, t), [floor, ...far] = layers(st, t).map(l => faults(f, l));
    const bad = [...floor.slice(0, 2), (st.ring || []).filter(([i, axis]) => !over.some(h => h.i === i && h.axis === axis)).map(e => 'r' + e[0]),
      [...floor[2], ...(st.outer || []).flatMap(([n, m], i) => turned[n]?.includes(m) ? [] : ['x' + i])], ...floor.slice(3), ...far.flat()].find(l => l.length);
    return { ok: !bad, bad: bad || [] };
  },
  /* tall 氷が壁になる盤／marks 床の字（= は石板）／path・outs・trips・away 線／from いま歩き始められる床（青い輪が立つ。もう 1 つのはしは、1 度だめだったあとか、3 段めから）／fallen しずんだ橋・ice こおった水／gate 切れ目／ring 輪 [{ i, axis, on くぐった }]／outer 外の矢 [{ n 角, m, way 曲がった向き, side 同じ角に 2 つある時の、左か右か }]
     slab 石板のマス（-1 は、まだ。使わない段は null）・sunk 下にある物の字／warm 熱のとどく床（火が見えなければ null。1 人の時は、見る石を 1 度見れば、床でも見える）／hot 熱がとどいている物／snap 線が切れた所／skim 跳んだのに、線が下の床を通った所
     wall 見る石の絵（fox きつね火の { at, from }。いなければ null。見えるままの向き。見えなければ null。steps は 1 歩ごとの [向き, マスの数]。lit は、数の石ごとの [マス, 線が通ったとなりの向き]。plain は、床と同じ向き）／bad・far 合わない床のマス・外の角（線がはしにある間、ずっと）
     dark だめだったが、この人には所が見えない／rest 線をおいて歩いている／off この人は、線の先に立っていない／trail 外を歩いている人の足あと */
  view(p, s, b, see, q) {
    const st = p.st[s], f = field(st), o = p.own, done = s < p.v[0] || q.over(p), u = q.me && cellOf(p, f.g, q.me), on = o.on ?? (u ? u[1] * f.g.w + u[0] : -1),
      t = done ? trace(st, b) : line(p, st, b, on), [floor, far] = layers(st, t), over = hops(f, t), turned = corners(f, t),
      wrong = done ? [] : this.judge(p, s, b).bad, of = key => wrong.filter(n => n[0] === key).map(n => +n.slice(1)); let wall = null;
    if (see('a')) o.seen = true; if (wrong.length) o.miss = true;
    const fire = l => /[FK]/.test(l.join('')), felt = f.hide && fire(f.hide) && (done || o.seen && q.alone(p));
    if (far && (see('a') || done)) wall = {
      marks: far.marks.map((m, i) => f.hide && m === '.' && /[SGF]/.test(f.floor[i]) ? f.floor[i] : m), path: far.path, plain: !!f.hide,
      steps: t.path.slice(1).map((i, k) => { const d = dirOf(f, t.path[k], i); return [wayOn(st, d), f.next[t.path[k]][d] === i ? 1 : 2]; }),
      warm: fire(f.hide ? [...f.hide, ...f.floor] : f.wall) ? far.heat.far : null, fox: far.fox || null, hot: far.heat.hot.filter(i => /[WI]/.test(far.marks[i])), bad: of('w'),
      lit: far.marks.flatMap((m, i) => +m > 0 ? [[i, [0, 1, 2, 3].filter(d => far.path.includes(f.next[i][d]))]] : []),
    };
    const bad = of('f'), ring = of('r'), outer = of('x');
    return {
      w: f.g.w, h: f.g.h, tall: f.tall, marks: floor.marks, path: t.path, outs: t.outs, trips: trips(f, t), away: t.away, gate: st.gate || [],
      from: t.path.length > 1 || t.away || done ? [] : f.turned && (f.tall || s > 1 || o.miss) ? [f.start, f.goal] : [t.path[0]],
      fallen: t.path.slice(0, -1).filter(i => floor.marks[i] === 'B'), ice: f.floor.flatMap((m, i) => frozen(f, t, i) ? [i] : []),
      ring: (st.ring || []).map(([i, axis]) => ({ i, axis, on: over.some(h => h.i === i && h.axis === axis), bad: ring.includes(i) })),
      outer: (st.outer || []).map(([n, m], i, l) => ({ n, m, way: turned[n]?.includes(m) ? m : turned[n] || '', bad: outer.includes(i), side: l.filter(e => e[0] === n).length > 1 ? i * 2 - 1 : 0 })),
      slab: st.part && !q.needs(p) ? t.slab : null, sunk: t.slab < 0 ? '' : f.floor[t.slab],
      warm: floor.marks.includes('F') || felt ? floor.heat.far : null, hot: floor.heat.hot.filter(i => /[WI]/.test(floor.marks[i])), wall, bad,
      dark: wrong.length > 0 && !bad.length && !ring.length && !outer.length && !wall?.bad.length, done,
      rest: !!o.rest, off: !done && on !== t.path.at(-1), trail: o.trail || null, snap: o.snap ? { i: o.snap.i, d: o.snap.d } : null, skim: o.skim ? o.skim.i : null,
    };
  },
  walls(p) {
    const st = p.st[p.v[0]], f = field(st), t = trace(st, p.v.slice(2)), ice = f.tall ? t.path.slice(0, -2) : [];
    return [
      ...f.floor.flatMap((m, i) => { const e = at(p, f, i); return m === '#' || !SOLID.test(m) || i === t.slab ? [] : [[e.x, e.z, ROUND]]; }),
      ...ice.map(i => { const { x, z } = at(p, f, i); return { x0: x - ICE, z0: z - ICE, x1: x + ICE, z1: z + ICE }; }),
    ];
  },
  step(p, q, { dt, me }) {
    const o = p.own, st = p.st[p.v[0]], f = field(st), { w, h } = f.g;
    if (o.snap && (o.snap.t -= dt) <= 0) o.snap = null; if (o.skim && (o.skim.t -= dt) <= 0) o.skim = null;
    const was = line(p, st, p.v.slice(2));
    if (was.away) {                                                                    // 外にいる間、出た所から、盤のまわりをどれだけ回ったかを見ておく
      const a = round(p, me); if (o.out !== p.v[1]) { o.out = p.v[1]; o.a = round(p, door(p, f, was.path.at(-1))); o.spin = o.back || 0; o.back = 0; }
      o.spin += wrap(a - o.a); o.a = a; if (o.trail && near(o.trail.at(-1), me) > 0.42 && o.trail.length < 60) o.trail = [...o.trail, { x: me.x, z: me.z }];
    }
    if (!me.grounded) { o.air = true; return; }
    const u = (p.x - me.x) / S + w / 2, v = (p.z - me.z) / S + h / 2, c = clamp(Math.floor(u), 0, w - 1), r = clamp(Math.floor(v), 0, h - 1), i = r * w + c;
    const over = [u - w, -u, -v, v - h], d = over.indexOf(Math.max(...over)); let to = i;
    if (over[d] > EDGE) { to = -1; o.side = i * 4 + d; }
    if (o.on === undefined) { o.on = to; return; }                                     // 段が変わった時に、もう乗っていた床では、何も起きない
    if (to >= 0 && (Math.abs(u - c - 0.5) > ROOM || Math.abs(v - r - 0.5) > ROOM)) { o.ice = 0; return; }
    if (to === o.on) { o.ice = 0; o.air = false; return; }
    const k = was.path.length, j = was.path.indexOf(to), head = was.path[k - 1];
    if (j >= 0 && j < k - 1 && (j < k - 2 || o.air) && (o.ice = (o.ice || 0) + dt) < CRACK) return;   // 氷は、少し乗っていると割れる
    const from = o.on, how = { side: o.side, way: +(was.away && o.spin > 0), air: o.air, mine: o.turn === p.v[1] };
    Object.assign(o, { on: to, ice: 0, air: false }); if (to === head) o.turn = p.v[1];
    if (o.rest) { o.rest = to !== head; return; }
    const now = move(st, was, from, to, how); if (!now) { const b = broken(f, was, from, to, o.side); if (b) o.snap = { ...b, t: SNAP }; return; }
    o.snap = null; o.trail = now.away ? [{ x: me.x, z: me.z }] : null; if (now.path.length === k + 2) o.skim = { i: now.path[k], t: SNAP * 2 };
    if (now.away && now.path.length < k) {                                             // 入った所からまた外へ出た時は、歩いた分のつづきから
      const long = was.outs.at(-1).way, e = wrap(round(p, door(p, f, head)) - round(p, door(p, f, now.path.at(-1))));
      o.back = !!long === e > 0 ? 0 : long ? Math.PI * 2 : -Math.PI * 2;
    }
    const next = body(st, now); if (p.hist.at(-1)?.join() === next.join()) { q.undo(p); o.turn = p.v[1]; return; }   // 来た線をもどった時は、「もどす」と同じ（もう一度「もどす」で、線がのびない）
    const beads = l => l.path.filter(i => f.floor[i] === 'o').length + hops(f, l).filter(e => (st.ring || []).some(([i, axis]) => i === e.i && axis === e.axis)).length,
      n = beads(now);
    if (q.write(p, next) && n > beads(was)) q.tell('tone', p, { pitch: Math.min(4, n) }); o.turn = p.v[1];
  },
  // 1 人で見る石へ行く時に、床を歩いても線が変わらないようにする。線の先をもう一度踏むと、つづきから
  aim(p, q, me) {
    const st = p.st[p.v[0]], o = p.own, t = trace(st, p.v.slice(2)), head = t.path.at(-1); if (st.part) return this.lay(p, q, me);
    if (!p.co || !o.rest && !q.alone(p) || o.on !== head || t.path.length < 2 && !o.rest) return null;
    return { label: o.rest ? 'つづきを歩く' : '道をおいて行く', at: at(p, field(st), head), run: () => { o.rest = !o.rest; } };
  },
  // 白い石板：足もとか、顔の向いているほうの、水・石・橋の上に置く。置いてある石板にさわれば、はずす。線が通っている間は動かせない
  lay(p, q, me) {
    const st = p.st[p.v[0]], f = field(st), t = trace(st, p.v.slice(2)); if (t.path.includes(t.slab)) return null;
    const front = { x: me.x + Math.sin(me.ry) * 0.9, z: me.z + Math.cos(me.ry) * 0.9 }; let best = null, far = 1.1;
    f.floor.forEach((m, i) => {
      if (m !== 'B' && !SOLID.test(m)) return; const e = at(p, f, i), on = near(e, me), d = on < 0.55 ? 0 : near(e, front);
      if (d < far && (/[#B]/.test(m) || on > 0.95)) { far = d; best = [i, e]; }
    });
    if (!best) return null; const [i, e] = best, off = i === t.slab;
    return {
      label: off ? '石板をはずす' : '石板をおく', at: e,
      run: () => { if (q.write(p, body(st, { ...t, slab: off ? -1 : i }))) q.tell('tone', p, { pitch: off || !/[#B]/.test(f.floor[i]) ? 0 : 2 }); },
    };
  },
  // 次の 1 手：石板 → 線が答えとちがえば、合っている所までもどる → 答えの次の床へ
  answer(p, s, b) {
    const st = p.st[s], f = field(st), t = line(p, st, b), { sol, outs = [], slab = -1 } = st, k = t.path.length, head = t.path[k - 1], cell = i => at(p, f, i);
    let same = 0; while (same < k && t.path[same] === sol[same]) same++;
    for (let j = 1; j < same; j++) {                                                    // 外へ出た所・回り方がちがえば、出る前まで
      const a = t.outs.find(o => o.k === j), e = outs.find(o => o[0] === j); if (!a !== !e || a && +a.way !== e[1]) same = j;
    }
    if (t.slab !== slab && !t.path.includes(t.slab)) return { at: cell(slab), label: '石板をおく' };
    const go = (label, ...l) => ({
      at: l.at(-1), label, act: (a, me) => { if (a.p(me.id).own.on !== head && !t.away) a.go(cell(head), 0.25); for (const e of l) a.walk(e, 0.2, 9); },   // 線の先に立ってから、l を順に歩く
    });
    const back = i => ({ at: cell(i), label: 'もどる', act: a => { a.go(cell(i), 0.2); a.wait(0.4); } }), trip = outs.find(o => o[0] === k);
    if (!same) return back(k > 1 ? t.path[0] : sol[0]); if (same < k || t.away && !trip) return back(t.path[same - 1]);
    if (t.away) return { ...go('外から入る', ...around(p, f, head, sol[k], !!trip[1]), door(p, f, sol[k], 1), cell(sol[k])), at: door(p, f, sol[k]) };
    if (trip) return go('外へ出る', door(p, f, head));
    if (f.next[head].includes(sol[k])) return go('次の床へ', cell(sol[k]));
    return { at: cell(sol[k]), label: '跳ぶ', act: a => { a.go(cell(head), 0.15); leap(a, cell(sol[k])); } };
  },
  hints: {
    1: '光る線が、もう 1 つのはしに着いた時、ゆれた物は、なぜゆれた？',
    35: ['玉のある床を、線は全部通った？', '氷を踏まないで、自分の線の向こうがわへ行くには？', '輪をくぐるのは、体？　それとも、光る線？', '水のふちの霜は、どんな時にふえる？　ふえていくと、どうなる？'],
    36: ['矢の印の床で、どちらへ曲がった？', '同じ角を、反対がわから歩いて来たら？', '丸太のならび方は、どこも同じ？', '同じ角に、向きのちがう矢が 2 つ。そこを 1 度だけ通って、両方に合う？　外を歩く時、近いほうへ回るしかない？'],
    37: ['石のまわりの灯りと、石の点の数を、くらべると？', '橋をわたり終わった時、石のまわりの灯りは、どうなった？', 'その石のまわりは、本当にその数だけ通れる？　石板を置くと、まわりの石には何が起きる？', 'むりな石は 2 つ、石板は 1 枚。石板のほかに、水の上を歩く方法は、なかった？'],
    38: ['雪だるまのしずくが止まったのは、どこを歩いた時？', 'こおった花は、何を待っている？　となりの雪だるまは？', '見る石の、むらさき色の火は、いつ動く？　動けないのは、どんな時？', '花には、むらさき色の火がいる。その火を、そこから動けなくするには？'],
    39: '自分が 1 歩あるくと、絵の線は、どちらへのびる？　曲がった時や、ふちに来た時は？',
  },
};
