/* もふもふ冒険 2：見える数（count）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   盤：{ n 列の数（いちばん高い柱の段）, h 行の数（なければ n）, clue ふちの数（0 は、数がない）, sol 答え, give 鉄の帯の柱（はじめから見えていて、動かない）
     mist 雪けむりにつつまれた所のマス（答えの高さの柱が、はじめから立っている。sol が 0 なら、中には何もない。どれも、解けるまで見えない）／peek 数のない石 [[side, 番]…]（のぞくためだけの石）
     me あれば（3 列の盤だけ）、列のまっすぐ南へ、決め石の横まで、敷石の道が 3 本ある。北の石は、道に立つ人の頭も数える（人の背は 3 段の柱と同じ。手前に 3 段の柱があれば、かくれる）。値は、答えの時に立つ道の番
       4 列の盤は、どの列にも 4 段の柱があって、決め石の前の人はいつもかくれる：この決まりがあってもなくても同じなので、me を書かない
     stump 切り株のあるマス／beam てこの床のマス [1 つめ, 2 つめ]（柱の段の多いほうが下がり、少ないほうが、柱ごと持ち上がる。同じなら、どちらも平ら）
     lock 1 なら、かぎで、床を、いまの形のまま止められる・held 1 なら、はじめから、答えの形で止まっている（床の上は、どちらも動かない柱なので、ぬくと、もう作れない形）・at 答えの時に上がっている床の番（1 か 2。0 は、どちらも平ら）
     lie うその石の数／sum 数が「段の合計」の side／wall 1 なら、数は見る石の壁にだけある（a が西と北、b が東と南）／gauge 壁の、火のように光る数 [[side, 番]…]（そこから見える、いまの数。合わせる数ではない）
     loose 壁 b に、どの列の物か書かずに横にならべる数 [[side, 番]…]（それぞれの下に、いまの数。盤のほうにも、石はない）
     light はじめに光る灯りの角（0 南西・1 南東・2 北東・3 北西）・turn 1 なら、見る石で光る角をかえられる・line 壁の線が、どの角の灯りの時の形か（なければ、線はない）・gap 線が雪にうもれて見えない山の番／part }
   ふち：side 0 西・1 東・2 北・3 南。西と東は上の行から、北と南は左の列から。石は、数か peek のある所にだけある
   本体：柱の高さ 0〜n を 3 ビットずつ（0 は、まだ立っていない）。32 番めは、かぎ（0 は、止めていない。1 から 3 は、止めた時の床の番 ＋ 1）か、光る角 */
import { near, pack, unpack, gridAt } from './adventure2-kit.js?v=5.00';

// マス・柱の 1 段・柱の半径・ふた [半径, 厚み]・はしの柱からふちの石まで（マス）・切り株と持ち上がった床の高さ（段）
// 変える時は、のぞき窓の見え方を計算し直す（node tools/adv2/count.mjs peeps）
export const S = 1.8, UP = 0.45, FAT = 0.4, LID = [0.54, 0.07], OUT = 1.25, STUMP = 1.5;
export const LOOK_IN = [[-1, 0], [1, 0], [0, -1], [0, 1]];                             // side の石から、盤の中を見る向き [x, z]（+x が西、+z が北）
// 柱のぶつかる半径（間を楽に通れるよう、見た目より細い）／手がとどく長さ／石にのっている長さ／のぞき窓が開くまでの秒
const BODY = 0.34, REACH = 1.3, STAND = 0.6, WAIT = 0.6, EXTRA = 31;
const GLOW = 80;                                                                      // 石からおりたあとも、雪けむりの灯りが残る時間（0.1 秒）

export const rows = b => b.h || b.n;
const grid = b => ({ w: b.n, h: rows(b), s: S }), cells = b => b.n * rows(b);
export const cell = (p, b, i) => gridAt(p, grid(b), i % b.n, Math.floor(i / b.n));
export const fixed = b => [...(b.mist || []), ...(b.give || [])];                     // 動かない柱のマス
export const heights = (b, body) => {
  const h = unpack(body, 3, cells(b)).map(v => Math.min(v, b.n)); for (const i of fixed(b)) h[i] = b.sol[Math.floor(i / b.n)][i % b.n]; return h;
};
const extra = body => unpack(body, 3, EXTRA + 1)[EXTRA];
// てこの床の、上がっているほうの番：止めていなければ、重さで決まる
export const tilt = (b, h) => { const [x, y] = b.beam.map(i => h[i]); return x < y ? 1 : x > y ? 2 : 0; };
const pin = body => Math.min(extra(body), 3);
export const lifted = (b, body) => !b.beam ? 0 : pin(body) ? pin(body) - 1 : tilt(b, heights(b, body));
export const corner = (b, body) => b.turn ? extra(body) % 4 : b.light;
const pressed = (b, body) => b.turn ? corner(b, body) : b.lock ? pin(body) : 0;
export const body = (b, h, x = 0) => pack([...h.map((v, i) => fixed(b).includes(i) ? 0 : v), ...new Array(EXTRA - h.length).fill(0), x], 3);
// 頭の本当の高さ（段）。立っていなければ 0
export const tops = (b, h, up = 0) => h.map((v, i) => v && v + (b.stump?.includes(i) || up && b.beam[up - 1] === i ? STUMP : 0));
// ふちの石 [side, 番]
export const rim = b => [0, 1, 2, 3].flatMap(d => Array.from({ length: d < 2 ? rows(b) : b.n }, (_, i) => [d, i]))
  .filter(([d, i]) => b.clue[d][i] || b.peek?.some(k => k[0] === d && k[1] === i));
const at = (l, [d, i]) => l ? l.findIndex(k => k[0] === d && k[1] === i) : -1;
export const stones = b => rim(b).filter(k => at(b.loose, k) < 0);                     // 盤のふちに、本当に石がある所
export const edgeAt = (p, b, d, i) => d < 2 ? gridAt(p, grid(b), d ? b.n - 1 + OUT : -OUT, i) : gridAt(p, grid(b), i, d === 2 ? -OUT : rows(b) - 1 + OUT);
// 敷石の道：道 c（0 A・1 B・2 C）の、決め石に手がとどく所／その人がのっている道の番（のっていなければ −1）
export const spotAt = (p, c) => ({ x: p.commit.x + (1 - c) * 1.15, z: p.commit.z + (c === 1 ? 1.15 : 0.2) });
export const laneOf = (p, b, at) => { const x = at.x - p.x; return Math.abs(x) < S * 1.5 && at.z < p.z - rows(b) * S / 2 && at.z > p.commit.z - 2.5 ? Math.abs(x) < 0.7 ? 1 : x > 0 ? 0 : 2 : -1; };
export const moonAt = p => ({ x: p.commit.x - 1.9, z: p.commit.z });                   // 月の石（うその石がある盤だけ）：決め石の右どなり
// 影の壁がある盤：四すみの灯り c（0 南西・1 南東・2 北東・3 北西）と、見る石のそばの、光る角をかえる取っ手
export const lampAt = (p, b, c) => { const e = (b.n / 2 + 0.55) * S; return { x: p.x + (c % 3 ? -e : e), z: p.z + (c < 2 ? -e : e) }; };
export const handleAt = p => { const e = p.eyes[0]; return { x: e.x + Math.cos(e.ry) * 1.35, z: e.z - Math.sin(e.ry) * 1.35 }; };
// その石から見た列：手前から順の、マスの番号（毎コマ使うので、1 度だけ作る。書きかえない）
const LINE = {}; export const lineOf = (b, d, i) => LINE[`${b.n} ${rows(b)} ${d} ${i}`] ||= (l => d % 2 ? l.reverse() : l)(Array.from({ length: d < 2 ? b.n : rows(b) }, (_, k) => d < 2 ? i * b.n + k : k * b.n + i));
export const seen = (line, top) => line.filter((c, i) => top[c] && line.slice(0, i).every(e => top[e] < top[c]));   // 列のうち、頭が見える柱のマス
// 北の石から、道 i に立つ人（who：人のいる道の番の列）の頭が見えるか：列のどの柱よりも高い時。shortcut: 盤の中の、柱の間に立つ仲間は数えない（決める人は、かならず道にいる）
export const met = (b, d, i, top, who) => d === 2 && who.includes(i) && lineOf(b, d, i).every(c => top[c] < 3);
// その石が言うはずの数：見える頭の数か、柱の段の合計
export const tell = (b, d, i, h, top, who = []) => { const l = seen(lineOf(b, d, i), top); return b.sum?.includes(d) ? l.reduce((a, c) => a + h[c], 0) : l.length + met(b, d, i, top, who); };
export const wrong = (b, h, up, who) => { const top = tops(b, h, up); return rim(b).filter(([d, i]) => b.clue[d][i] && tell(b, d, i, h, top, who) !== b.clue[d][i]); };
// 影：角 c の灯りで、ななめに見た形。左はしから順の、マスの列／その列の、いちばん高い頭
const CUT = {};                                                                       // 毎コマ使うので、1 度だけ作る
export const slant = (n, c) => CUT[n * 4 + c] ||= Array.from({ length: 2 * n - 1 }, (_, u) => Array.from({ length: n * n }, (_, i) => i).filter(i => {
  const x = i % n, y = Math.floor(i / n), a = c % 2 ? x - y + n - 1 : x + y; return (c < 2 ? a : 2 * n - 2 - a) === u;
}));
export const shade = (b, top, c) => slant(b.n, c).map(l => Math.max(...l.map(i => top[i])));
export const goal = b => shade(b, tops(b, b.sol.flat()), b.line).map((v, u) => b.gap?.includes(u) ? null : v);   // 線（うもれた山は null）
export const onLine = (now, line) => line.every((v, u) => v == null || v === now[u]);
export const twins = (b, h) => {
  for (const d of [0, 2]) for (let i = 0; i < (d ? b.n : rows(b)); i++) {
    const l = lineOf(b, d, i); for (const [k, c] of l.entries()) for (const e of l.slice(0, k)) if (h[c] && h[e] === h[c]) return [e, c];
  }
  return null;
};
/* のこりの台：いま見えている柱と「同じ段は 1 列に 1 本」だけから、もう 1 通りに決まる時の、[マス, 段] の列（決まらなければ空）。
   決め石にさわると、まとめて立つ：分かったあとの、並べるだけの手間をはぶく。数・うそ・雪けむりの高さは、使わない（雪けむりにも何かの段の柱がある、とだけ見る）。のこりが 1 本だけなら、自分で立てる。
   空の雪けむりがある盤では、立てない：どの台が空なのかを、まちがえたまま通ってしまうから */
export function rest(b, h) {
  const mist = b.mist || [], g = h.map((v, i) => mist.includes(i) ? 0 : v), free = h.flatMap((v, i) => v || mist.includes(i) ? [] : [i]), out = []; if (rows(b) < 3 || free.length < 2 || b.sol.some(r => r.includes(0)) || twins(b, g)) return [];
  const fits = (i, v) => !g.some((u, j) => u === v && (j % b.n === i % b.n || Math.floor(j / b.n) === Math.floor(i / b.n)));
  const go = (l, k, end) => {                                                         // l のマスを、k 番めから順にうめる。うめきるたびに end。もう十分なら true
    if (k === l.length) return end(); for (let v = 1; v <= b.n; v++) if (fits(l[k], v)) { g[l[k]] = v; const stop = go(l, k + 1, end); g[l[k]] = 0; if (stop) return true; } return false;
  };
  go(free, 0, () => { if (go(mist, 0, () => true)) out.push(free.map(i => [i, g[i]])); return out.length > 1; }); return out.length === 1 ? out[0] : [];
}

const eyeOf = d => d % 2 ? 'b' : 'a', name = ([d, i]) => `k${d}${i}`;
const folk = (p, b, q) => b.me == null ? [] : q.bodies(p).map(o => ({ x: o.x, z: o.z, i: laneOf(p, b, o) })).filter(o => o.i >= 0);   // 道に立っている人


export default {
  kind: 'count', span: 6.6, undo: true, commit: true, size: 4,
  max: (p, s, i) => i === 3 && (p.st[s].lock || p.st[s].turn) ? 16777215 : 8 ** Math.max(0, Math.min(8, cells(p.st[s]) - i * 8)) - 1,
  begin: (p, s) => { const b = p.st[s]; return body(b, [], b.turn ? b.light : b.held ? b.at + 1 : 0); },
  /* だめな所は 1 種類だけ：立っていない所 → 同じ高さの 2 本 → 数の合わない石 → 線と合わない影。
     うその石がある盤：うそが多すぎれば、合わない石を 1 つ多く。たりなければ、月の石
     道のある盤：合わない石の全部。名前のうしろに、その石が、いま数えた数を付ける（k213 は、北の 2 番めの石が 3 と数えた） */
  judge(p, s, v, q) {
    const b = p.st[s], h = heights(b, v), up = lifted(b, v), none = h.flatMap((v, i) => v || b.mist?.includes(i) ? [] : ['c' + i]); if (none.length) return { ok: false, bad: none };
    const two = twins(b, h); if (two) return { ok: false, bad: two.map(i => 'c' + i) };
    if (b.me != null) { const who = folk(p, b, q).map(o => o.i), l = wrong(b, h, up, who); return { ok: !l.length, bad: l.map(k => name(k) + tell(b, ...k, h, tops(b, h, up), who)) }; }
    const l = wrong(b, h, up).map(name), n = b.lie || 0; if (l.length !== n) return { ok: false, bad: l.length < n ? ['m'] : l.slice(0, n + 1) };
    const ok = b.line == null || corner(b, v) === b.line && onLine(shade(b, tops(b, h, up), b.line), goal(b));
    return { ok, bad: ok ? [] : ['s'] };
  },
  /* h 高さ（雪けむりの中は、解けるまで null）／rest ほのかに光る、のこりの台／mist 雪けむり／give 鉄の帯の柱／stump 見えている切り株／beam てこの床のマス・up 持ち上がっている床（マス。なければ null）・pin 1 なら、くさびで止まっている（止められない盤では null）／moon 月の数
     lane 自分がのっている、敷石の道の番（−1 は、のっていない。道のない盤では、ない）／crowd 頭が見えている人 [{ x, z, i 道の番 }]：のぞいている列か、解けた形の、数のある列
     stones ふちの石 [{ d, i, n 数（見えなければ 0）, sum 1 なら四角つき, say はねる間だけ出る、その石が数えた数 }]／wall 数は、見る石の壁にだけある／gauge 壁の、火のように光る数（いまの数。そこに立った人だけ）[{ d, i, n, sum }]
     loose どの列の物か書いていない数 [{ n, now いまの数 }]（どれも四角つき。壁 b に立った人だけ）
     peep のぞいている石 [side, 番]・heads その石から頭が見えるマス／lit 光っている雪けむり（おりたあとも、しばらく）／rose 決め石にさわって、いま、まとめて立ったマス
     lamp 光っている角の灯り（なければ null）・turn 1 なら、かえられる／sky 影の壁の絵 { now いまの影, line 線（なければ null）}（見る石に立った人だけ。ほかの人は null）
     bad ゆれている物（c マス・k 石・l どの列の物か書いていない数の番・m 月・s 影）／flick 影が線と合わなくて、四すみの灯りがまたたく（盤の人にも見える）／dark だめだったが、この人には所が見えない／liar 解けたあとに分かる、うその石・before 1 つ前の段の分／cleared 1 つ前の段が解けた時、雪けむりが晴れて見えた物 [{ i, n 列の数, h（0 は、何もない台） }] */
  view(p, s, v, see, q) {
    const b = p.st[s], h = heights(b, v), up = lifted(b, v), top = tops(b, h, up), over = s < p.v[0] || q.over(p), open = d => !b.wall || see(eyeOf(d)), o = p.own;
    const miss = over ? [] : p.bad, say = Object.fromEntries(miss.filter(k => k[0] === 'k' && k[3]).map(k => [k.slice(0, 3), +k[3]])), bad = miss.map(k => k[0] !== 'k' ? k : at(b.loose, [+k[1], +k[2]]) >= 0 ? 'l' + at(b.loose, [+k[1], +k[2]]) : k.slice(0, 3)).filter(k => k[0] === 'k' ? open(+k[1]) : k[0] === 'l' ? see('b') : k[0] !== 's' || see('a')), peep = !over && o.peep || null, mist = b.mist || [];
    return {
      n: b.n, rows: rows(b), rest: over ? [] : rest(b, h).map(([i]) => i), h: h.map((v, i) => mist.includes(i) && !over ? null : v), mist: over ? [] : mist, give: b.give || [],
      stump: b.stump || [], beam: b.beam || [], up: up ? b.beam[up - 1] : null, pin: b.lock ? +(pin(v) > 0) : null, moon: b.lie || 0, wall: !!b.wall,
      ...b.me != null && { lane: q.me ? laneOf(p, b, q.me) : -1, crowd: folk(p, b, q).filter(o => (peep ? peep[0] === 2 && peep[1] === o.i : over && b.clue[2][o.i]) && met(b, 2, o.i, top, [o.i])) },
      stones: stones(b).map(([d, i]) => ({ d, i, n: open(d) ? b.clue[d][i] : 0, ...open(d) && b.sum?.includes(d) && { sum: 1 }, ...say['k' + d + i] != null && { say: say['k' + d + i] } })),
      gauge: (b.gauge || []).filter(([d]) => open(d)).map(([d, i]) => ({ d, i, n: tell(b, d, i, h, top), ...b.sum?.includes(d) && { sum: 1 } })),
      loose: b.loose && see('b') ? b.loose.map(([d, i]) => ({ n: b.clue[d][i], now: tell(b, d, i, h, top) })) : [],
      peep, heads: peep && seen(lineOf(b, ...peep), top),
      lit: over || !b.mist ? [] : (peep ? seen(lineOf(b, ...peep), top) : o.glow?.v === p.v && q.clock < o.glow.end ? o.glow.l : []).filter(c => mist.includes(c)),
      rose: !over && o.rose?.v === p.v ? o.rose.l : [],
      lamp: b.light == null ? null : corner(b, v), turn: b.turn || 0,
      sky: b.light == null ? undefined : see('a') ? { now: shade(b, top, corner(b, v)), line: b.line == null ? null : goal(b) } : null,
      bad, flick: miss.includes('s'), dark: miss.length > 0 && !bad.length && !miss.includes('s'), liar: b.lie && over ? wrong(b, h, up).map(name) : [], before: b.lie && s ? wrong(p.st[s - 1], p.st[s - 1].sol.flat()).map(name) : [],
      cleared: s && !over ? [...p.st[s - 1].mist || []].sort((x, y) => x - y).map(i => ({ i, n: p.st[s - 1].n, h: p.st[s - 1].sol.flat()[i] })) : []
    };
  },
  // さわると 1 段のびる（いちばん上の次は 0）。顔の向いているほうの柱。押しつづけると、いちばん上まで続けてのびる
  aim(p, q, me) {
    const b = p.st[p.v[0]], v = p.v.slice(2), h = heights(b, v), x = pressed(b, v), at = { x: me.x + Math.sin(me.ry) * 0.6, z: me.z + Math.cos(me.ry) * 0.6 };
    if (b.lock && near(p.slot, me) < 1.9) return { label: KEY, at: p.slot, run: () => { if (q.write(p, body(b, h, x ? 0 : lifted(b, v) + 1))) q.tell('set'); } };
    if (b.turn && near(handleAt(p), me) < 1.9) return { label: '灯りを回す', at: handleAt(p), run: () => { if (q.write(p, body(b, h, (x + 1) % 4))) q.tell('tone', p, { pitch: x }); } };
    let i = -1, far = 9;
    h.forEach((_, k) => {
      const c = cell(p, b, k), e = near(c, at); if (near(c, me) < REACH && e < far && !fixed(b).includes(k)) { i = k; far = e; }
    });
    return i < 0 ? null : { label: touch(b, h[i]), at: cell(p, b, i), more: h[i] < b.n, run: () => {
      h[i] = (h[i] + 1) % (b.n + 1); if (q.write(p, body(b, h, x)) && h[i]) q.tell('tone', p, { pitch: h[i] - 1 });
    } };
  },
  // のこりが 1 通りに決まっていれば、決め石は、まず、のこりを立てる
  stone(p, q) {
    const b = p.st[p.v[0]], v = p.v.slice(2), h = heights(b, v), l = rest(b, h);
    return l.length ? { label: REST, run: () => { for (const [i, n] of l) h[i] = n; if (q.write(p, body(b, h, pressed(b, v)))) { p.own.rose = { v: p.v, l: l.map(([i]) => i) }; q.tell('tone', p, { pitch: 0 }); } } } : null;
  },
  walls(p) {
    const b = p.st[p.v[0]], m = moonAt(p), l = Array.from({ length: cells(b) }, (_, i) => cell(p, b, i)).map(c => [c.x, c.z, BODY]);
    if (b.light != null) for (const c of [0, 1, 2, 3]) { const e = lampAt(p, b, c); l.push([e.x, e.z, 0.3]); }
    return b.lie ? [...l, { x0: m.x - 0.62, x1: m.x + 0.62, z0: m.z - 0.28, z1: m.z + 0.28 }] : l;
  },
  // ふちの石に立ち止まると、その列をのぞく
  step(p, q, { dt, me }) {
    const b = p.st[p.v[0]], o = p.own, k = stones(b).find(([d, i]) => near(edgeAt(p, b, d, i), me) < STAND), all = () => heights(b, p.v.slice(2));
    if (b.beam) { const now = lifted(b, p.v.slice(2)); if (o.drag != null && o.drag !== now) q.tell('roll', p); o.drag = now; }   // だれが動かしても：床が上がり下がりする
    if (!k) { if (o.peep && b.mist) o.glow = { v: p.v, end: q.clock + GLOW, l: seen(lineOf(b, ...o.peep), tops(b, all())) }; o.peep = null; o.t = 0; return; }
    if (!o.peep) { o.t = Math.hypot(me.hvx, me.hvz) < 0.5 ? (o.t || 0) + dt : 0; if (o.t >= WAIT) o.peep = k; }
    if (o.peep) { const [dx, dz] = LOOK_IN[k[0]]; q.peep = { ...edgeAt(p, b, ...k), dx, dz }; }
  },
  // 次の 1 手：床を答えの形で止める（重さで作れない形なら、はじめから） → まちがって立っている柱 → まだ立っていない柱 → 灯り
  answer(p, s, v) {
    const b = p.st[s], h = heights(b, v), sol = b.sol.flat(), off = h.flatMap((n, i) => n === sol[i] || fixed(b).includes(i) ? [] : [i]);
    if (b.lock && (!pin(v) || lifted(b, v) !== b.at)) {
      if (b.held) return { at: p.reset, label: 'はじめから' };
      const [i, k] = fixed(b).includes(b.beam[0]) ? [1, 0] : [0, 1], n = Array.from({ length: b.n + 1 }, (_, n) => n).find(n => tilt(b, h.map((x, j) => j === b.beam[i] ? n : j === b.beam[k] ? sol[j] : x)) === b.at);
      return pin(v) || lifted(b, v) === b.at ? { at: p.slot, label: KEY } : { at: cell(p, b, b.beam[i]), label: `柱を ${n} 段にする`, act: touch(b, h[b.beam[i]]) };
    }
    const i = off.find(i => h[i]) ?? off[0]; if (off.length > 1 && !h[i] && rest(b, h).length) return { at: p.commit, label: REST };
    if (i != null) return { at: cell(p, b, i), label: `柱を ${sol[i]} 段にする`, act: touch(b, h[i]) };
    return b.turn && b.line != null && corner(b, v) !== b.line ? { at: handleAt(p), label: '灯りを回す' } : { at: b.me == null ? p.commit : spotAt(p, b.me), label: '決める' };
  },
  hints: {
    1: '数の石の上に立って、石柱の頭を見てみよう',
    45: ['石の数は、そこから見える、何の数？　雪けむりの手前に自分の石柱を立てると、のぞき窓は、どう変わる？', '雪けむりの中には、かならず石柱がある？　反対がわの石からも、見てみよう', 'のぞいた時は合っていて、決めた時だけ、1 多い。決めた時だけ、そこにいるのは？', '石に見えるのは、石柱の頭だけ？　たりない 1 つは、どこから来る？'],
    46: ['段の多い石柱が、いつもいちばん高い？', '床が上がるのは、どんな時？　中の見えない石柱と、つり合わせられる？', '重いほうの床が、上がったままになる事はある？　かけらは、いつ回す？', 'くさびが はまっている間、床の傾きは、重さを教えてくれる？　ぬいたら、2 度と作れない形は？'],
    47: '月の石は、何の数をかぞえている？　石の数と、自分の目で見た数は、同じ？', 48: '四角の数は、見えた頭の何をあわせた数？　石柱を 1 本のばすと、火のような数は、どれが動く？',
    49: '石柱を 1 本だけのばすと、壁の影は、どこがのびる？　灯りの角が変わると？　雪けむりの影は、動かせる？'
  },
};
const touch = (b, v) => v < b.n ? 'のばす' : 'しずめる', REST = 'のこりを立てる', KEY = 'かけらを回す';
