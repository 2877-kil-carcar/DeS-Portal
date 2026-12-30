/* もふもふ冒険 2：切れはしの合図（ring）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   輪の石にさわると、まん中の皿に、さわった順に記号がならぶ。皿がうまると、帯の 1 枚ずつが、その並びで本当かどうかを答える（本当なら光る）。
   ふつうの帯が全部光り、月つきの帯（うそ）が全部暗ければ解ける。同じ石に何回さわってもよい。帯は輪の床にあり、まわりの石板は、どれもその写し
   へる皿の段（feet。謎 13）：帯も石も、どの段でも同じ。皿だけが 1 枚ずつへる。皿がうまるのを待たずに、書いてある所までを合図として読む（棒は、書いてある所のはし）。
   本当の帯には大きさ FIRE の火がつき、本当でなくなると、石に 1 回さわる（1 つもどす）たびに 1 つ小さくなる。全部の帯に火があれば解ける。列の上に人が立つと、その人も 1 つの字（皿の上なら、下の字をかくす。皿と皿の間や、列のすぐ外なら、そこにはいる）。
   石板には、段ごとの皿の数だけ、丸がほってある
   盤：{ sym 石の記号（北から時計まわり。-1 は、石のない所で、part の段では合図の石が立つ。-2 は、丸い月の石：さわると、皿のならびの頭に月がつき、
           ならびぜんたいがうそになる＝ふつうの帯が全部暗く、月つきの帯が全部光れば解ける）, L 皿の数,
         feet★ へる皿の段。皿の置き場の数（① の皿の数。皿の列は輪のまん中を通り、帯はその北と南）, ring★ 1 なら皿が輪になっている（おわりの次は、はじめ）,
         loop★ 1 なら皿の数が決まっていない輪。はじめの石にもう一度さわると、とじる（ring も 1。皿は L − 1 枚まで）,
         strips 帯 [{ on★ 見る石 a b（なければ輪の床）, c 記号の番号か HOLE GAP BAR の列, m★ 丸つきの印, back★ 1 なら裏から見た形 }…], sol 答え（下の code の列。へる皿の段は、皿を書き直すごとに [{ w code の列, at 書いたあとで立つ所（列の目もり）の列 }…]）,
         part★ 合図の石がいる, back★ 石の外がわの記号の列（見る石の板の、皿の絵と帯は、こちらで読む。なければ、内がわと同じ）, sign★ { a か b: '月' } 板の上の印。相手の板の帯の読み方（帯の m と同じ物）,
         plate★ 1 なら、a と b の 1 枚めは、同じ板の表と裏, eye★ 1 なら、見る石（目がほってある）も、輪の「目」の石としてさわれる,
         swap★ [[記号, 記号]…] 青い灯りの光の中で入れかわる記号（石も帯も。どの段でも同じ組）, lamp★ はじめに灯りがある石の番か, rest★ 帯の番, shine★ 答えで、さいごに照らしておく帯の番 }
   本体：[さわった石 1〜4 つめ, 5〜8 つめ, 灯りの場所（0 はじめの所・1 だれかの手・2〜 は下の spot）]。石は code = 番 + 1（光の中で変わった記号なら +16。見る石は EYE + 番 + 1）を 5 ビットずつ */
import { near, pack, unpack } from './adventure2-kit.js?v=5.00';

export const NAMES = ['月', '魚', '山', '波', '渦', '目', '木', '星', '滴', '人'], HOLE = -1, GAP = -2, BAR = -3, ANY = 99;   // ANY：合図の石（どの記号にもなる）
export const SOLE = 9, FIRE = 3, STRIDE = 2;                                          // 「人」の番号／帯の火の大きさ／へる皿の段の、皿と皿の間（m）
export const LIGHT = 2.8, JOKER = -1, MOON = -2;                                      // 灯りの光が、石にとどく長さ（m）／sym の、合図の石と丸い月の石
const BAND = 256, ROCK = 512;                                                        // p.pairs の印：帯が変わる所を見た／石が変わる所を見た
const EYE = 12, SIGHT = 5;                                                            // 見る石の code のはじまり／「目」の記号の番号
export const NIGHT = 16, far = p => p.r * 0.83, big = p => p.r > 10 ? 1.3 : 1;       // 光の中の記号の code に足す数／まん中から石まで（m）／石の大きさの倍率（丘の輪は大きい）
const BODY = 0.46, REACH = 1.1, CELL = 0.1, WIDE = 256;                               // 石のぶつかる半径・そこから手がとどく長さ・灯りの場所のきざみ

const cellName = c => c === HOLE ? '四角' : c === GAP ? '続く' : c === BAR ? '棒' : NAMES[c];
// 石の向き（北から時計まわりの角）。丘の輪では、もとからある 9 本の立ち石の間に、1 つずつ立つ
export const turnOf = (p, i, n) => (p.r > 10 ? (Math.round(i * 9 / n) + 0.5) / 9 : (i + (n === 4 ? 0.5 : 0)) / n) * Math.PI * 2;   // 4 つなら、ななめに立つ（東西は、皿の列の先なので）
export const place = (p, st, i, r = far(p)) => { const a = turnOf(p, i, st.sym.length); return { x: p.x - Math.sin(a) * r, z: p.z + Math.cos(a) * r }; };
const stands = (st, i) => st.sym[i] >= 0 || st.sym[i] === MOON || (st.sym[i] === JOKER && !!st.part);   // そこに石があるか
// さわれる石 i の場所（EYE から先は、見る石）
export const stoneAt = (p, st, i) => i < EYE ? place(p, st, i) : p.eyes[i - EYE];

/* 床の割りつけ：{ cell 1 マス（m）, at 帯ごとの板のまん中と幅（帯の番 → { x, z, w }）, dish 皿の場所, R 床の半径 }。
   帯は上から 1 枚ずつ、その下に皿（6 枚からは、1 段に 2 枚）。丘の輪は、まん中がたき火なので、皿がそれをかこみ、帯は南にならぶ。へる皿の段は、皿の列がまん中で、帯はその北と南 */
export const width = c => c === BAR || c === '棒' ? 0.42 : 1;
export function layout(p, st) {
  const l = st.strips.map((r, i) => ({ i, u: r.c.reduce((n, c) => n + width(c),
    0) + (r.m?.length || 0) * 1.08 })).filter(({ i }) => !st.strips[i].on), n = l.length;
  const hill = p.r > 10, one = hill && n < 4, pair = n > 5 ? 2 : 1, high = Math.ceil(n / pair), up = Math.ceil(n / 2), cell = hill ? 1.75 : st.feet ? 1.45 : [1.7, 1.7, 1.7, 1.6, 1.45, 1.3][high], line = cell * 1.23,
    R = far(p) - (hill ? 1.3 : 1.2), room = z => 2 * Math.sqrt(Math.max(0, R * R - (Math.abs(z) + cell / 2) ** 2)), size = e => e.u * cell + 0.3, at = {};
  const rows = (hill ? [-5.6, -7.6, -9.5] : Array.from({ length: high }, (_, j) => st.feet ? j < up ? 1.85 + (up - 1 - j) * line : -1.85 - (j - up) * line : (high / 2 - j) * line)).map(z => ({ z, used: 0, l: [] }));
  (hill ? [...l].sort((a, b) => size(b) - size(a)) : l).forEach((e,
    k) => { const row = one ? rows[k] : hill ? rows.find(o => o.used + size(e) <= room(o.z)) || rows.at(-1) : rows[Math.floor(k / pair)];
    row.l.push(e); row.used += size(e) + 0.5; });
  for (const o of rows) { let x = p.x + (o.used - 0.5) / 2;
    for (const e of o.l) { const w = size(e); at[e.i] = { x: x - w / 2, z: p.z + o.z, w }; x -= w + 0.5; } }
  const dish = Array.from({ length: st.L }, (_, i) => st.ring ? round(p, 0.7 + i / st.L * Math.PI * 2) : st.feet ? standAt(p, st, head(st) + 2 * i)
    : { x: p.x - (i - (st.L - 1) / 2) * Math.min(1.42, 11 / st.L), z: p.z + (n ? -high / 2 * line - 0.3 : 0) });
  return { cell, line, at, dish, R };
}
export const round = (p, a) => ({ x: p.x - Math.sin(a) * 3.35, z: p.z + Math.cos(a) * 3.35 });   // たき火をかこむ皿の場所

// ── へる皿 ──
// 列の目もり n（0〜feet × 2）：奇数は皿の置き場、偶数はその間と、列のすぐ外。その場所／はじめの皿の目もり／人が立っている目もり
export const standAt = (p, st, n) => ({ x: p.x - (n - st.feet) * STRIDE / 2, z: p.z }), head = st => 1 + 2 * (st.feet - st.L >> 1);
const STAY = 0.3, SWAY = 0.25;                                                         // この秒のあいだ、この m より動かなければ、立ち止まっている（歩いて横切っただけでは、足あとに数えない）
const stoodOn = (p, st, bodies) => bodies.flatMap(b => {
  const u = st.feet + (p.x - b.x) / (STRIDE / 2), n = 2 * Math.floor(u / 2) + 1; return Math.abs(b.z - p.z) > 0.8 || u < -0.8 || u > st.feet * 2 + 0.8 ? [] : [n + (Math.abs(u - n) < 0.62 ? 0 : Math.sign(u - n))];
});
// 記号の番号の列 l を書いた皿と、人のいる目もり feet から、いま本当の帯：からの皿と、皿のない置き場で、合図は切れる
export function alight(st, l, feet) {
  const seqs = [[]]; for (let n = 0; n <= st.feet * 2; n++) { const v = feet.includes(n) ? SOLE : l[(n - head(st)) / 2]; if (v != null) seqs.at(-1).push(v); else if (n % 2) seqs.push([]); }
  return st.strips.map(r => seqs.some(s => s.length && found(r.c, s)));
}
// 1 手（石の code、または −1 − 立つ目もり）のあとの { l さわった石の code の列, burn 帯ごとの火の大きさ }
export function after(st, { l, burn }, m) {
  if (m < 0) { const on = alight(st, symbols(st, l), [-1 - m]); return { l, burn: burn.map((v, i) => on[i] ? FIRE : v) }; }
  l = l.length === st.L ? [m] : [...l, m]; const on = alight(st, symbols(st, l), []); return { l, burn: burn.map((v, i) => on[i] ? FIRE : Math.max(0, v - 1)) };
}
// へる皿の段の、次の 1 手：答えの手順の、できるだけ後ろの所から続けて、解ける所をさがす
function nextStep(p, st, b) {
  const l = picked(st, b), todo = st.sol.flatMap(e => [...e.w, ...e.at.map(n => -1 - n)]), burn = p.own.burn || st.strips.map(() => 0);
  let k = todo.length; while (k >= 0 && !todo.slice(k).reduce((e, m) => after(st, e, m), { l, burn }).burn.every(Boolean)) k--;
  if (k < 0) return { at: p.reset, label: 'はじめから' }; const m = todo[k]; if (m > 0) return { at: place(p, st, m - 1), label: 'さわる' };
  const at = m ? standAt(p, st, -1 - m) : p; return { at, label: 'ここに立つ', act(a) { a.go(at, 0.15); a.wait(STAY + 0.1); } };
}

// ── 青い灯り ──
const mine = (p, q) => q.load?.id === p.id, holder = (p, q) => mine(p, q) ? q.me : q.others.find(o => o.load === p.id * 16 + 1);
const pair = (st, v) => st.swap ? st.swap.findIndex(e => e.includes(v)) : -1,         // 記号 v が入れかわる組の番（なければ -1）
  flip = (st, v) => { const e = st.swap?.[pair(st, v)]; return e ? e[0] === v ? e[1] : e[0] : v; };   // 光の中での記号
// 灯りの場所 { x, z, held }。だれが持っているか、まだ分からなければ x がない。灯りのない段は null
function lampOf(p, s, v, q) {
  const st = p.st[s], n = v[2] - 2; if (!st.swap) return null; if (v[2] === 1) { const o = q && holder(p, q); return { x: o?.x, z: o?.z, held: true }; }
  if (v[2]) return { x: p.x + (n % WIDE - WIDE / 2) * CELL, z: p.z + (Math.floor(n / WIDE) - WIDE / 2) * CELL };
  if (st.rest == null) return place(p, st, st.lamp, far(p) + 1.5); const e = layout(p, st).at[st.rest]; return { x: e.x + e.w / 2 + 0.15, z: e.z };   // 帯の左はし（記号をかくさない）
}
const shines = (lamp, at) => !!lamp && lamp.x != null && near(lamp, at) < LIGHT;
// 光が当たっている帯の番。1 枚の板の上にある時だけ（なければ -1）
function lighted(p, st, lamp) {
  if (!lamp || lamp.x == null) return -1; const { at, line } = layout(p, st),
    i = Object.keys(at).find(i => Math.abs(lamp.z - at[i].z) < line / 2 && Math.abs(lamp.x - at[i].x) < at[i].w / 2 + 0.4);
  return i == null ? -1 : +i;
}
const move = (p, q, c) => q.write(p, [p.v[2], p.v[3], c]);
function lift(p, q) {
  if (move(p, q, 1)) q.load = { id: p.id, i: 0, put(me) {                             // 足もとの少し前に置く。遠すぎれば、はじめの所にもどる
    const c = Math.round((me.x + Math.sin(me.ry) * 0.5 - p.x) / CELL) + WIDE / 2, r = Math.round((me.z + Math.cos(me.ry) * 0.5 - p.z) / CELL) + WIDE / 2;
    move(p, q, c < 0 || r < 0 || c >= WIDE || r >= WIDE ? 0 : 2 + c + r * WIDE);
  } };
}

// ── 帯の読み方 ──
const TURN = { 波: l => [...l].reverse(), 月: l => l };
export const reading = (r, st, lit) => { const l = (r.m || []).reduce((l, m) => TURN[m](l), r.back ? TURN.波(r.c) : r.c);
  return lit ? l.map(v => flip(st, v)) : l; };   // 印と裏表と光をはたらかせた、本当の列
export const isLie = r => !!r.m?.includes('月');
// 列 cells が、並び seq のどこかに、そのまま出てくるか。wrap なら、seq は輪（長い帯は、2 周めにはいる）
export function found(cells, seq, wrap) {
  const n = seq.length, fits = (c, v) => c === HOLE || v === c || v === ANY;
  if (wrap) return seq.some((_, o) => cells.every((c, i) => fits(c, seq[(o + i) % n])));
  const from = (i, k) => {
    if (i === cells.length) return true; const c = cells[i];
    if (c === BAR) return k === (i ? n : 0) && from(i + 1, k);
    if (c === GAP) { for (let j = k; j <= n; j++) if (from(i + 1, j)) return true; return false; }
    return k < n && fits(c, seq[k]) && from(i + 1, k + 1);
  };
  for (let k = 0; k <= n; k++) if (from(0, k)) return true; return false;
}

// ── 本体 ──
const wild = (st, v) => st.sym[v % NIGHT - 1] === JOKER, moon = (st, v) => st.sym[v - 1] === MOON, closed = (st, l) => !!st.loop && l.length > 1 && l.at(-1) === l[0],
  told = (st, l) => l.length > 0 && moon(st, l[0]), only = (st, l) => told(st, l) ? l.slice(1) : l,   // 頭に月がついているか（月の石は、いつも 1 つめに書く）／皿に入る石だけ
  done = (st, l) => only(st, l).length === st.L || closed(st, l),
  want = (st, r, l) => isLie(r) === told(st, l);                                        // 解けた時に、帯 r は光っているはずか
const picked = (st, body) => {                                                        // さわった石の code の列。おかしな code から先と、皿がうまったあとは、ない物とする
  const l = []; for (const v of unpack(body, 5, 8)) { const i = v % NIGHT - 1, eye = st.eye && (v === EYE + 1 || v === EYE + 2);
    if (!v || done(st, l) || !(eye || stands(st, i)) || (v >= NIGHT && flip(st, st.sym[i]) === st.sym[i]) || (l.length && moon(st, v))) break;
    l.push(v); } return l;
};
const body = (picks, at) => [...pack([...picks, ...new Array(8 - picks.length).fill(0)], 5), at];
export const symbols = (st, picks) => only(st, picks).map(v => v >= NIGHT ? flip(st, st.sym[v - NIGHT - 1]) : v > EYE ? SIGHT : wild(st, v) ? ANY : (st.back || st.sym)[v - 1]);
// 皿がうまった時の並び。まだなら null。とじないままあふれた輪は []（どの帯も光らない）
export function line(st, picks) {
  if (!done(st, picks)) return null; if (st.loop) return closed(st, picks) ? symbols(st, picks.slice(0, -1)) : [];
  return symbols(st, picks);
}

/* ヒント：段ごとに [ヒント 1, ヒント 2]。共通は hints[1] と hints[番号] を文として読むので、いまの段の文を返す（view が、段を書きとめる） */
const now = { id: 13 }, HINT = {
  13: [['帯は、合図の切れはしです。となりどうしの絵は、合図の中でも、となりどうしです', '太い棒は、合図のはしです。四角には、何か 1 つ。その 1 つは、ほかの帯に出ている絵かもしれません'],
    ['帯は同じなのに、皿が 1 枚たりません。書いている間に、火のついた帯と、小さくなった火を、よく見てみましょう', 'おわりの絵を書いて、火がつきました。そのあとに、もう 1 つ書いたら、その火は、すぐに消えるでしょうか'],
    ['皿がいっぱいの時に、次の石にさわると、皿はからになります。帯の火も、いっしょに消えましたか', '合図は、2 回に分けて書けます。切れ目の絵は、どちらの回にも要るかもしれません。長いほうと短いほう、先に書けるのは、どちらでしょう'],
    ['3 つの物がならぶ帯があるのに、皿は 2 枚です。いままで、皿の列の上を歩いた時に、何か見えませんでしたか', '四角は、何か 1 つ。石の絵でなくてもよいのなら、いま、皿と皿の間に入れる物は、何でしょう']],
  11: [['暗いままの帯は、どれでしたか。その帯だけ、何かがついていませんか', '波は、行って、かえります。帯の向きは、どうでしょう'],
    ['どの帯にもある記号の石が、輪のどこにもありません。ほかとちがって見える石は、ありませんか', 'あの石は、灯りがなくても、同じ顔をしているでしょうか'],
    ['ない記号は、いまある石の、もう 1 つの顔かもしれません。灯りを持って、輪を 1 周しましたか', '灯りを持ったままさわる時と、置いてからさわる時で、皿の記号はちがいませんか'],
    ['いまの帯のままで、皿は足りますか。どの帯が、入りきらずにあまりますか', '光は、帯の記号も変えます。灯りは 1 つ。さいごに、どの帯の上へ置いておくと、つじつまが合うでしょう']],
  12: [['帯がみんな光っても、終わらないのは、なぜでしょう。ゆれた帯は、どれですか', '月の帯が光るのは、よい事でしょうか'],
    ['よくにた帯が、2 枚あります。ちがう所の皿には、どちらの石が入るのでしょう', 'どちらか 1 つ、とはかぎりません。新しい石の中を、よく見てみましょう'],
    ['合図の石なしで、ふつうの帯だけを、全部光らせてみましたか', '合図の石は、うその帯まで光らせます。いまある石の、かわりに置くだけでは、だめなようです。2 枚の帯で、べつべつの役をさせられませんか'],
    ['帯を 2 枚ずつ、くらべてみましたか。どうやっても、いっしょには守れない 2 枚があります', '丸い月は、うそのしるしです。それが、帯ではなく、あなたのならべた皿の頭についたら、帯の言う事と、合図のかんけいは、どうなるでしょう']],
  14: [['2 人の見ている板は、べつべつの物でしょうか。欠けたかどは、どちらがわですか', 'ふちが二重の皿は、相手の板では、どちらのはしにありますか'],
    ['2 枚の板は、どちらも本当の事を言っていますか', '月の印は、2 人の印といっしょにあります。月は、持っている人の事でしょうか、相手の事でしょうか'],
    ['2 人の帯の、どちらにもある記号の石が、輪にありません。その絵を、近くで見ませんでしたか', 'いま立っている、その平たい石には、何の絵がほってありますか'],
    ['石に 1 つさわったら、輪の皿の記号と、板の下のはしの皿の記号を、くらべてみましょう', '同じ石を、輪の外がわから見ると、どうなっていますか。外がわのどこにもない記号は、前の段でも、輪の外にありました']],
  2: [['まん中の皿は、なぜ輪にならんでいるのでしょう', 'おわりの皿の次は、どの皿ですか'],
    ['いちばん長い帯は、皿の数より、いくつ長いですか', '輪を 1 周したあとは、どの皿に来ますか'],
    ['皿は、重ねてある数しか、ありません。輪をとじるには、さいごに、どの石にさわればよいでしょう', '長い帯が、何周もしているとしたら。輪が 3 つなら、4 つなら、5 つなら、記号はぶつかりませんか'],
    ['長い帯の記号は、いくつずつはなれていますか。輪がちょうどその大きさだと、ちがう記号が同じ皿に来ます', '思ったより早くとじるなら、始める石がちがいます。1 回しか出てこない石は、どれですか']],
};
const say = (id, n) => HINT[id][now[id] || 0][n];

// 輪の外の、石の近くにいるか（石の外がわの記号が見える）
const behind = (p, o, me) => near(o, me) < 7 && (me.x - o.x) * (o.x - p.x) + (me.z - o.z) * (o.z - p.z) > 0;

export default {
  kind: 'ring', span: p => far(p) + 1.5 * big(p), undo: false, size: 3, max: () => 16777215, begin: () => [0, 0, 0],
  judge(p, s, b) {
    const st = p.st[s], picks = picked(st, b), seq = line(st, picks), key = b[0] + '.' + b[1], again = p.own.tried === key; p.own.tried = key; if (st.feet) return { ok: false, bad: [] };   // へる皿の段は、step で決める
    if (!seq || picks.filter(v => wild(st, v)).length > 1) return { ok: false, bad: [] }; const lit = lighted(p, st, lampOf(p, s, b));
    const bad = st.strips.flatMap((r, i) => found(reading(r, st, i === lit), seq, st.ring) === want(st, r, picks) ? [] : [i]);
    return { ok: !bad.length, bad: again ? [] : bad };                                // again：灯りを動かしただけで、並びは前のまま
  },
  view(p, s, b, see, q) {
    const st = p.st[s], picks = picked(st, b), feet = st.feet && stoodOn(p, st, q.bodies(p)), on = feet && alight(st, symbols(st, picks), p.own.still || []), seq = line(st, picks), full = !!seq, past = on && (s < p.v[0] || q.over(p)), spent = !full && picks.some(v => wild(st, v)),
      lamp = lampOf(p, s, b, q), lit = lighted(p, st, lamp);
    now[p.id] = s; if (q.me && near(p, q.me) < 60) now.id = p.id;
    const knows = (l, kind) => p.pairs & kind && l.some(v => pair(st, v) >= 0) && l.every(v => pair(st, v) < 0 || p.pairs >> pair(st, v) & 1);   // 入れかわる組を、この人がもう見た
    const face = i => st.sym[i] >= 0 ? NAMES[st.sym[i]] : st.sym[i] === MOON ? '丸月' : st.part ? '合図' : '', rear = i => st.back?.[i] >= 0 ? NAMES[st.back[i]] : face(i),
      other = i => NAMES[flip(st, st.sym[i])];
    const fire = on || st.strips.map((r, i) => full && found(reading(r, st, i === lit), seq, st.ring));
    const strips = st.strips.flatMap((r, i) => {
      if (r.on && !see(r.on)) return []; const cells = r.c.map(cellName), dark = r.c.map(c => cellName(flip(st, c)));
      return [{
        i, on: r.on || '', cells: i === lit ? dark : cells, marks: st.sign ? [] : (r.m || []).map(m => '丸' + m), lit: past || fire[i], ...(on && { burn: past ? FIRE : p.own.burn?.[i] || 0 }),
        ...(st.swap && { glow: i === lit, slab: cells, ...(knows(r.c, BAND) && { other: i === lit ? cells : dark }) }),
          ...(st.plate && i < 2 && { chip: r.back ? 1 : 0 })
      }];
    });
    const show = closed(st, picks) ? picks.slice(0, -1) : st.loop ? picks.slice(0, st.L - 1) : only(st, picks),
      names = show.map(v => v >= NIGHT ? other(v - NIGHT - 1) : v > EYE ? NAMES[SIGHT] : face(v - 1)),
      eyes = ['a', 'b'].filter(k => st.strips.some(r => r.on === k));
    return {
      L: st.L, ring: !!st.ring, full, done: past || (!on && full && st.strips.every((r, i) => fire[i] === want(st, r, picks))), strips,
        ...(st.loop && { loop: true, shut: closed(st, picks), left: st.L - 1 - show.length }),
      picks: names, last: (picks.at(-1) || 0) % NIGHT - 1, ...(p.st.some(e => e.moon) && { head: told(st, picks) }),   // 左どなりの黒い板は、月の石が出る前の段から、ずっとある
      ...(on && { feet, tally: p.st.map(e => e.L), row: Array.from({ length: st.feet * 2 + 1 }, (_, n) => { const i = (n - head(st)) / 2; return feet.includes(n) ? NAMES[SOLE] : n % 2 && (i < 0 || i >= st.L) ? null : names[i] || ''; }) }),   // 目もりごとの記号。null は、皿のはずれたあと
      stones: st.sym.map((_, i) => {
        const glow = shines(lamp, place(p, st, i)), two = flip(st, st.sym[i]) !== st.sym[i];
        return { name: glow && two ? other(i) : face(i), n: picks.slice(0, st.loop ? show.length : 8).filter(v => v % NIGHT === i + 1).length,
          ...(st.back && { back: rear(i), out: !!q.me && behind(p, place(p, st, i), q.me) }),
          way: Math.round(turnOf(p, i, st.sym.length) / Math.PI * 8) % 16,
          ...(st.swap && { glow, ...(two && knows([st.sym[i]], ROCK) && { other: glow ? face(i) : other(i) }) }), ...(st.part && st.sym[i] === JOKER && { spent }) };
      }),
      ...(lamp && { lamp: { x: lamp.x ?? null, z: lamp.z ?? null, held: !!lamp.held, mine: mine(p, q), on: lit,
        by: st.sym.findIndex((_, i) => shines(lamp, place(p, st, i))) } }),
      ...(st.eye && { gaze: p.eyes.map((_, i) => picks.filter(v => v === EYE + i + 1).length) }),
      ...(eyes.length && { fires: eyes.map(k => ({ on: k, of: st.strips.filter(r => r.on === k).length,
        n: fire.filter((v, i) => v && st.strips[i].on === k).length })),
        boards: eyes.filter(see).map(k => ({ on: k, flip: !!st.plate && k === 'b', row: st.back ? show.map((v, i) => v > EYE ? names[i] : rear(v - 1)) : names,
          ...(st.sign?.[k] && { mark: '丸' + st.sign[k] }) })) }),
      bad: p.bad.filter(i => strips.some(r => r.i === i))
    };
  },
  aim(p, q, me) {
    const st = p.st[p.v[0]], v = p.v.slice(2), was = picked(st, v), picks = done(st, was) ? was.slice(0, +told(st, was)) : was, spent = picks.some(v => wild(st, v)),
      lamp = lampOf(p, p.v[0], v, q), l = [], add = (i, at, r) => { const d = near(at, me);
        if (d < r) l.push({ i, at, k: d + (i < 0 ? 1 : 0) - ((at.x - me.x) * Math.sin(me.ry) + (at.z - me.z) * Math.cos(me.ry)) / (d || 1) }); };   // k：近くて、向いている物ほど小さい。灯りと石が同じほうにあれば、石
    st.sym.forEach((v, i) => { if (stands(st, i) && !(v === JOKER && spent)) add(i, place(p, st, i), BODY * big(p) + REACH); });
    if (st.eye) p.eyes.forEach((e, i) => add(EYE + i, { x: e.x, z: e.z }, 1.3)); if (lamp && !lamp.held && q.free()) add(-1, { x: lamp.x, z: lamp.z }, 1.5);
    if (!l.length) return null; const { i, at } = l.reduce((a, b) => b.k < a.k ? b : a);
    if (i < 0) return { label: '灯りを持つ', at, run: () => lift(p, q) }; const code = i + 1 + (i < EYE && pair(st, st.sym[i]) >= 0 && shines(lamp, at) ? NIGHT : 0);
    const next = moon(st, code) ? told(st, was) ? only(st, was) : [code, ...was] : [...picks, code];   // 月の石は、皿がうまったあとでも、つけはずしできる
    return { label: 'さわる', at, run() { q.tell('tone', p, { pitch: picks.length % 5 }); q.write(p, body(next, p.v[4])); } };
  },
  walls(p) { const st = p.st[p.v[0]]; return st.sym.flatMap((_, i) => { const e = place(p, st, i); return stands(st, i) ? [[e.x, e.z, BODY * big(p)]] : []; }); },
  step(p, q, { dt, me }) {
    const { own } = p, st = p.st[p.v[0]];
    if (st.feet) {
      const l = symbols(st, picked(st, p.v.slice(2))), bodies = q.bodies(p), feet = stoodOn(p, st, bodies);
      own.rest = bodies.map((b, i) => { const o = own.rest?.[i]; return o && near(b, o) < SWAY ? { ...o, t: o.t + dt } : { x: b.x, z: b.z, t: 0 }; });
      const on = alight(st, l, own.still = stoodOn(p, st, bodies.filter((_, i) => own.rest[i].t > STAY))), key = p.v[2] + '.' + p.v[3], moved = own.key != null && own.key !== key, burn = own.burn ||= st.strips.map(() => 0);
      own.key = key; feet.forEach(n => { if (!own.feet?.includes(n)) q.tell('tone', p, { pitch: n >> 1 }); }); own.feet = feet;
      on.forEach((v, i) => { burn[i] = v ? FIRE : l.length ? Math.max(0, burn[i] - moved) : 0; });   // 皿がからになれば、火も消える
      own.all = burn.every(Boolean) ? (own.all || 0) + dt : 0; if (own.all > 0.25 || (own.all && Math.hypot(me.hvx, me.hvz) < 2)) q.win(p);   // 通りぬける時は、少し待つ：足が止まる所で終わる
    }
    if (!st.swap) { p.pairs = 0; return; }
    // 灯り：「はじめから」や、先に取った人（first）があれば手ばなす／遠くへは持って行けない／持った人がいなくなれば、はじめの所にもどる
    if (mine(p, q) && (p.v[4] !== 1 || q.others.some(o => o.first && o.load === p.id * 16 + 1))) q.load = null;
    if (mine(p, q) && near(p, me) > p.r + 6) { q.load = null; move(p, q, 0); } own.lost = p.v[4] === 1 && !holder(p, q) ? (own.lost || 0) + dt : 0;
    if (own.lost > 2) { own.lost = 0; move(p, q, 0); } if (p.st[p.v[0]] !== st) return;
    // 1 つの石か帯を、光の外と中の両方で見たら、入れかわる組が分かる（p.pairs は、次の段でも覚えている。帯も変わる事は、帯で見た人だけ）
    const lamp = lampOf(p, p.v[0], p.v.slice(2), q), lit = lighted(p, st, lamp), seen = own.seen ||= [0, 0];
    [...st.strips.map((r, i) => [r.c, i === lit]), ...st.sym.map((v, i) => [[v], shines(lamp, place(p, st, i))])].forEach(([l, on], i) => {
      seen[+on] |= 1 << i; if ((seen[0] & seen[1]) >> i & 1) for (const v of l) if (pair(st, v) >= 0) p.pairs |= 1 << pair(st,
        v) | (i < st.strips.length ? BAND : ROCK);
    });
  },
  back(p, q) {
    const st = p.st[p.v[0]], picks = picked(st, p.v.slice(2)); if (!picks.length) return null;
    return { label: 'もどす', run() { q.write(p, body(picks.slice(0, -1), p.v[4])); q.tell('undo', p); } };
  },
  answer(p, s, b, q) {
    const st = p.st[s], { sol } = st; if (st.feet) return nextStep(p, st, b); const n = sol.length, all = picked(st, b), lamp = lampOf(p, s, b, q), { at, dish } = layout(p, st),
      rest = st.shine != null ? at[st.shine] : dish[st.L >> 1];
    const put = { at: rest, label: '灯りをおく', act(a) { a.go(rest, 0.25); a.me.ry = Math.PI / 2; a.back('おく'); } }, take = { at: lamp, label: '灯りを持つ' };
    if (st.shine != null && all.length === n && all.every((v, i) => v === sol[i])) return lamp.held ? put : take;                      // のこりは、灯りを置く所だけ
    if (told(st, sol) !== told(st, all)) return { at: place(p, st, st.sym.indexOf(MOON)), label: 'さわる' };
    const picks = done(st, all) ? all.slice(0, +told(st, all)) : all,
      one = sol.map((_, i) => i).filter(i => !st.loop || sol.filter(v => v === sol[i]).length === 1);   // とじる輪は、1 回だけの石から
    const o = (st.ring ? one : [0]).find(o => picks.every((v, i) => v === sol[(o + i) % n])); if (o == null) return { at: p.reset, label: 'はじめから' };
    const code = sol[(o + picks.length) % n], i = code % NIGHT - 1, spot = stoneAt(p, st, i), touch = { at: spot, label: 'さわる' };
    if (pair(st, st.sym[i]) < 0) return touch;
    if (code >= NIGHT) return lamp.held || shines(lamp, spot) ? touch : take; return lamp.held ? put : shines(lamp, spot) ? take : touch;
  },
  hints: { get 1() { return say(now.id, 0); }, get 13() { return say(13, 1); }, get 11() { return say(11, 1); }, get 12() { return say(12, 1);
    }, get 14() { return say(14, 1); }, get 2() { return say(2, 1); } },
};
