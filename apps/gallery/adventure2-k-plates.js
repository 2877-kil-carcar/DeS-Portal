/* もふもふ冒険 2：門の庭（plates）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   庭は、小さな部屋を、生け垣と門で区切った物。規則は 1 つ：石が沈むと、同じ印の門が全部入れかわる（開いた門は閉じ、閉じた門は開く）
   ・丸い石は、沈むたびに入れかわる　・角い石は、沈んでいる間だけ入れかわっている　・もう何か（人・雪の人・玉）がのっている石は、それ以上沈まない
   ・つながった石：2 つで 1 組。片方が沈むと、もう片方が上がる。両方に何かがのっている間は、動かない。上がったままの石からは、となりの低い生け垣をまたげる
   ・目のある門（15）：だれかに見られている間は、動けない。人は、体の向いているほうを、まっすぐ見ている（低い生け垣と格子の門は、見とおせる）。石のふくろうは、いつも同じほうを見ていて、人が前に立つと、その先は見えない。
     見られていない門は、すぐに、石の決めた形になる（ふんだ時に見られていた門は、見られなくなってから動く）。石も同じ：ふくろう（か、ほかの人）に見られている石は、ふんでも沈まない（のっている間に見られなくなれば、その時に沈む）
     門の上にとまったふくろうは、門が開くと、いっしょに床の下へ沈む。その間は、何も見ていない。門が閉じれば、また上がって来て、その時の形のまま、見はる
   ・赤いひも（18）：2 人が 1 本のひもの両はしを持つ。ひもは、2 人の通った道に、そのまま残る（来た道をもどれば、もどる）。ひもがのっている石は、だれもいなくても沈んでいる。閉じた門の下も通る。長さは部屋 rope 個ぶんで、たりなければ、それより先へは行けない
   ・いっしょに入る：2 人が同時に部屋を移ると、門は「2 人とも、前の形の門を通った」あとで入れかわる。同じ石なら、沈むのは 1 回（つながった石の庭には、合図がない）。ひもの庭では、部屋の列 [はし 0 … はし 1] が、2 人のいる所でもある
   門の形：鉄の格子（閉じる時、間の人をわきへ押す。18 では、いた部屋のほうへ押しもどす。ひもは、下のすきまを通る）／gate が slab の庭は、平たい石の台（上の人を、のせたまま上がる。閉じた門の上は歩ける）
   門と外の生け垣は人より高い。中の生け垣は低いので、手に持った玉だけは、となりの部屋へ置ける。庭の外は、だれでも歩ける
   盤：{ rows 図, gate★ slab, rope★ ひもの長さ, par 最少の歩数, part★ }。図は (2h+1) 行 × (2w+1) 字。奇数番めが部屋、間がへり、かどは +
     部屋：. 床／S はじめ／G 星／o 玉／A B 丸い石／X Y 角い石／L R つながった石（L が、はじめは沈んでいる）
     へり：空白 通れる／# 生け垣／a b x y 閉じた門／1 2 7 開いた門（a b x の）／e 4 目のある魚の門（閉・開）・i 5 目のある木の門（閉・開）／O 外の生け垣の上のふくろう（庭のほうを見ている）／> < ^ v 目のある閉じた木の門で、上にふくろうがとまっている（とがったほう＝東西北南を見ている）
   いる所の番号：部屋 0〜／out 庭の外／out + 1 + i 門 i の上（石の台だけ）
   本体：[石の組 0〜3 が沈んだ回数, 雪の人, 玉]。雪の人と玉は「動いた回数 × 64 ＋ いる所の番号」（玉の 63 は、だれかの手の中）。目のある門の庭では、玉の所に「動いた回数 × 64 ＋ 開いている門の和（1 << 番号）」（だから、門は 6 つまで）。
     ひもの庭では [ひも（knot）, 動いたら 1]。書いた順の新しいほうを採る（merge last）。はしの所が自分の部屋とちがえば、その人の端末が、自分の分だけ書き足す
   雪の人：2 人用の庭で、ほかにだれも庭にいない時だけ立つ（ひもの庭では、だれも持っていない、ひものはしを持って立つ。だれの画面でも同じ所）。場所を入れかわれるので、2 人の時とまったく同じ問になる。同じ所にいれば手をつないで、はなれていれば合図をして（次の 1 歩だけ）、同じ向きへ同時に歩ける */
import { gridAt, cellOf, near, STEP } from './adventure2-kit.js?v=5.00';

export const SIZE = 2.6, POST = 0.4, HEDGE = 0.22, SLAB = 0.33, HAND = 63;            // 部屋の長さ・かどの柱の半径・生け垣と石の門の厚さの半分（m）
export const TOP = 1.37, RAISE = 0.46, LOW = 0.62, SHUT = 5.5, OPEN = 2.6;                         // 閉じた門・上がった石・低い生け垣の高さ（m）／門が閉じる・開く速さ（1 秒に何回分）
const BODY = 0.3, GATE = 0.12, PRESS = 1.2, SILL = 0.4, EDGE = 0.45, AIR = 62, LATE = 0.5, BLINK = 0.35;   // BLINK：見られなくなった門が、動きだすまでの秒／LATE：仲間のせいで閉じる門が、閉まりはじめるまでの秒（知らせのおくれと、息のずれの分）／PRESS：部屋のまん中からこの長さに入ると、のる（かどの柱をこすって回っても 1.138 までは近づくので、石をよけては通れない）／SILL・EDGE：石の台の上・高い門の上にいる幅の半分／AIR 門の上から降りるとちゅう
export const STONE = { A: '魚', B: '木', X: '滴', Y: '渦', L: '魚', R: '魚' }, DOOR = { a: '魚', b: '木', x: '滴', y: '渦', 1: '魚', 2: '木', 7: '滴', e: '魚', 4: '魚', i: '木', 5: '木', '>': '木', '<': '木', '^': '木', v: '木' }, PERCH = '><^v';
const KIND = { A: 'round', B: 'round', X: 'hold', Y: 'hold', L: 'beam', R: 'beam' };
export const ease = k => k * k * (3 - 2 * k);

const HELD = 2000;                                                                    // 持っている物の番号。共通の「手に持った石」の絵は、2000 より小さい番号にだけ出る（玉は look が描く）
const known = new WeakMap();
/* 庭の形：g マス目／form 門の形／out 庭の外／start goal ball／stones [{ cell, mark 印, kind round・hold・beam, end つながった石の 0 か 1, twin 相手の部屋, unit 組の番号 }]
   sync 2 人が同時に動ける庭か・eye 目のある門の庭か・rope ひもの長さ（ひもの庭でなければ 0）／gates [{ c, r まん中, upright 南北にのびるか, mark 印, first はじめは開いているか, sides 両がわの部屋, posts 両はしの柱 }]／hedges
   next[所] 歩いて行ける所 [{ to, gate 門の番号か -1, c, r }]／over[門の上] 柱をこえて行ける所 [{ to, post }]／reach[所] 玉に手がとどく部屋 [{ to, gate }]／hop[部屋] 低い生け垣の向こう [{ to, c, r }]
   rays[部屋][向き] まっすぐ先に見える物 [{ gate } か { cell }]（近い順）／owls ふくろう [{ c, r, d 向き, ray, gate とまっている門の番号（生け垣の上なら -1） }] */
export function field(st) {
  if (known.has(st)) return known.get(st);
  const { rows, gate: form } = st, w = (rows[0].length - 1) / 2, h = (rows.length - 1) / 2, out = w * h, list = () => Array.from({ length: out + 1 }, () => []);
  const f = { g: { w, h, s: SIZE }, form, out, start: -1, goal: -1, ball: -1, stones: [], gates: [], hedges: [], next: list(), over: [], reach: list(), hop: list(), rays: [], owls: [] }; let units = 0;
  const id = (c, r) => c >= 0 && c < w && r >= 0 && r < h ? r * w + c : out;
  rows.forEach((l, y) => [...l].forEach((t, x) => {
    const c = (x - 1) / 2, r = (y - 1) / 2, upright = x % 2 === 0;
    if (x % 2 && y % 2) {
      const i = id(c, r), mark = STONE[t]; if (t === 'S') f.start = i; if (t === 'G') f.goal = i; if (t === 'o') f.ball = i; if (!mark) return;
      const kind = KIND[t], k = { cell: i, mark, kind }, twin = kind === 'beam' && f.stones.find(e => e.kind === kind); if (kind === 'beam') k.end = +(t === 'R'); if (twin) { k.twin = twin.cell; twin.twin = i; } k.unit = twin ? twin.unit : units++; f.stones.push(k);
    } else if (x % 2 || y % 2) {
      const a = upright ? id(c - 0.5, r) : id(c, r - 0.5), b = upright ? id(c + 0.5, r) : id(c, r + 0.5); let gate = -1;
      if (DOOR[t]) { gate = f.gates.push({ c, r, upright, mark: DOOR[t], first: '12457'.includes(t), sides: [a, b], posts: upright ? [[c, r - 0.5], [c, r + 0.5]] : [[c - 0.5, r], [c + 0.5, r]] }) - 1; } else if ('#O'.includes(t)) f.hedges.push({ c, r, upright, tall: a === out || b === out });
      if (t === 'O') f.owls.push({ c, r, d: upright ? c < 0 ? 0 : 1 : r < 0 ? 3 : 2, gate: -1 }); if (PERCH.includes(t)) f.owls.push({ c, r, d: PERCH.indexOf(t), gate });
      if (!'#O'.includes(t)) for (const [u, v] of [[a, b], [b, a]]) f.next[u].push({ to: gate >= 0 && form ? out + 1 + gate : v, gate, c, r });
      if (a !== out && b !== out) { f.reach[a].push({ to: b, gate }); f.reach[b].push({ to: a, gate }); if (t === '#') { f.hop[a].push({ to: b, c, r }); f.hop[b].push({ to: a, c, r }); } }
    }
  }));
  const ray = (c, r, d) => {
    const l = [], [a, b] = STEP[d]; for (let x = c + a / 2, y = r + b / 2; Math.abs(x - (w - 1) / 2) <= w / 2 && Math.abs(y - (h - 1) / 2) <= h / 2; x += a / 2, y += b / 2) {
      const gate = f.gates.findIndex(e => e.c === x && e.r === y); if (gate >= 0) l.push({ gate }); else if (x % 1 === 0 && y % 1 === 0) l.push({ cell: id(x, y) });
    }
    return l;
  };
  f.sync = f.stones.every(k => k.kind !== 'beam'); f.eye = rows.some(l => /[e4<>^v]/.test(l)); f.rope = st.rope || 0;
  if (f.eye) { f.rays = Array.from({ length: out }, (_, i) => STEP.map((_, d) => ray(i % w, Math.floor(i / w), d))); for (const o of f.owls) o.ray = ray(o.c, o.r, o.d); }
  if (form) f.gates.forEach(({ c, r, posts, sides }, i) => {
    f.next.push(sides.map(to => ({ to, gate: -1, c, r }))); f.reach.push(sides.filter(to => to !== out).map(to => ({ to, gate: -1 })));
    f.over[out + 1 + i] = posts.flatMap(post => [
      ...[[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([a, b]) => id(post[0] + a, post[1] + b)).filter(to => to !== out && !sides.includes(to)).map(to => ({ to, gate: -1, post })),
      ...f.gates.flatMap((e, j) => j !== i && e.posts.some(o => o.join() === post.join()) ? [{ to: out + 1 + j, gate: -1, post }] : [])
    ]);
  });
  known.set(st, f); return f;
}
export const gateOf = (f, at) => at > f.out && at < f.next.length ? at - f.out - 1 : -1;
// いま入れかわっている印。n 組ごとの沈んだ回数／on 何かがのっている部屋
export const turned = (f, n, on) => {
  const all = {}; for (const { kind, mark, cell, end, unit } of f.stones) if (kind === 'hold') all[mark] ||= on.includes(cell); else if (end !== 0 && n[unit] & 1) all[mark] = !all[mark];
  return Object.keys(all).filter(m => all[m]);
};
// いま見られている物 { gates 門の番号, cells 部屋 }。looks 見ている人 [{ at 部屋, d 向き }]／us みんなのいる部屋（ふくろうの前をふさぐ。その部屋までは、見えている）／mask 開いている門の和（開いた門の上のふくろうは、床の下）
export const stared = (f, looks, us, mask) => {
  const gates = new Set(), cells = new Set(), add = e => e.gate != null ? gates.add(e.gate) : cells.add(e.cell);
  for (const { at, d } of looks) (f.rays[at]?.[d] || []).forEach(add);
  for (const { ray, gate } of f.owls) if (gate < 0 || !(mask >> gate & 1)) for (const e of ray) { add(e); if (us.includes(e.cell)) break; }
  return { gates, cells };
};
// 見られていない門が動いたあとの、開いている門の和
export const calm = (f, mask, marks, held) => f.gates.reduce((n, e, i) => n | (held.has(i) ? mask >> i & 1 : e.first !== marks.includes(e.mark)) << i, 0);
// 上がったままの、つながった石の部屋か
const raised = (f, n, at) => f.stones.some(k => k.kind === 'beam' && k.cell === at && k.end !== (n[k.unit] & 1));
// つながった石：片方にだけ何かがのっていて、そちらが上がっている物（これから沈む）
const tilts = (f, n, on) => f.stones.filter(k => k.kind === 'beam' && k.end !== (n[k.unit] & 1) && on.includes(k.cell) && !on.includes(k.twin));
// 門ごとに、開いているか。mask 目のある門の庭の、開いている門の和
const opens = (f, marks, mask) => f.gates.map((e, i) => f.eye ? !!(mask >> i & 1) : e.first !== marks.includes(e.mark));
// 所 u から v への向き [列, 行]（ななめなら null）／2 人が別べつの所から同時に動く時の、相手の行き先（行けなければ undefined）
const grid = (f, i) => { const e = f.gates[gateOf(f, i)]; return e ? [e.c, e.r] : [i % f.g.w, Math.floor(i / f.g.w)]; }, way = (f, u, v) => { const [a, b] = grid(f, u), [c, d] = grid(f, v); return a !== c && b !== d ? null : [Math.sign(c - a), Math.sign(d - b)].join(); };
const follow = (f, open, u, d) => d && f.next[u].find(e => e.to !== f.out && (e.gate < 0 || open[e.gate]) && way(f, u, e.to) === d)?.to;
/* 赤いひも：部屋の列 r（はし 0 … はし 1）。はし end の人が、となりの部屋 to へ行ったあとの列：来た道をもどれば短くなり、よそへ行けば、のびる
   knot・cord：列 → 数 → 列（はじめの部屋 4 ビット・長さ 4 ビット・向き 2 ビットずつ 8 つまで）。でたらめな数なら、2 人とも入口 */
export const tow = (r, end, to) => { const l = end ? [...r] : [...r].reverse(); if (l.length > 1 && l.at(-2) === to) l.pop(); else l.push(to); return end ? l : l.reverse(); };
const LONG = 8, knot = (f, r) => r.slice(1).reduce((n, c, i) => n + STEP.findIndex(e => e.join() === way(f, r[i], c)) * 4 ** (i + 4), r[0] + (r.length - 1) * 16);
const cord = (f, n) => { const r = [n % 16]; for (let i = 0; i < Math.floor(n / 16) % 16; i++) { const [a, b] = STEP[Math.floor(n / 4 ** (i + 4)) % 4]; r.push(r[i] + a + b * f.g.w); } return r.every(c => c >= 0 && c < f.out) ? r : [f.start]; };

/* 星までの、いちばん短い動きの列（行けなければ null）。us [自分, 相手★]／n 石の回数／ball 玉の部屋（HAND なら手の中、なければ -1）
   動き：{ who 0 自分 1 相手, to, c, r 通るへり, post★ こえる柱 }・{ both [自分, 相手] の行き先, to, c, r } 同じ向きへ同時・{ take 玉を取る部屋 }・{ put 玉を置く部屋 } */
export function plan(st, us, n, ball) {
  const f = field(st), seen = new Set(), list = [], add = (us, n, ball, from, move) => {
    const m = [...n]; for (const k of tilts(f, m, [...us, ball])) m[k.unit] ^= 1;
    const key = us.join() + '|' + m.join('') + '|' + ball; if (!seen.has(key)) { seen.add(key); list.push({ us, n: m, ball, from, move }); }
  };
  const sink = (n, to, busy) => { const k = !busy && f.stones.find(k => k.kind === 'round' && k.cell === to); return k ? n.map((v, i) => i === k.unit ? v ^ 1 : v) : n; };
  add(us, n.map(v => v & 1), ball, null, null);
  for (const s of list) {
    if (s.us.every(c => c === f.goal)) { const l = []; for (let e = s; e.from; e = e.from) l.unshift(e.move); return l; }
    const open = opens(f, turned(f, s.n, [...s.us, s.ball])), pass = e => e.gate < 0 || open[e.gate], high = u => f.form === 'slab' && gateOf(f, u) >= 0 && !open[gateOf(f, u)];
    s.us.forEach((u, who) => { for (const e of high(u) ? [...f.next[u], ...f.over[u]] : raised(f, s.n, u) ? [...f.next[u], ...f.hop[u]] : f.next[u]) {
      if ((e.gate != null && !pass(e)) || (us.length > 1 && e.to === f.out)) continue; const busy = at => s.us.some((c, i) => i !== who && c === at) || s.ball === at;
      add(s.us.map((c, i) => i === who ? e.to : c), sink(s.n, e.to, busy(e.to)), s.ball, s, { who, ...e });
    } });
    if (f.sync && us.length > 1) for (const e of f.next[s.us[0]]) if (e.to !== f.out && pass(e)) {
      const [a, b] = s.us, to = follow(f, open, b, way(f, a, e.to)); if (to == null || e.to === b || to === a) continue;   // 相手がいま立っている石へ入る動きは、どちらが先か決まらないので、使わない
      const n = sink(s.n, e.to, false); add([e.to, to], to === e.to ? n : sink(n, to, false), s.ball, s, { both: [e.to, to], ...e });
    }
    const [u] = s.us; if (s.ball < 0 || u === f.out) continue;
    for (const to of [...(u < f.out ? [u] : []), ...f.reach[u].filter(pass).map(e => e.to)]) {
      if (s.ball === to) add(s.us, s.n, HAND, s, { take: to }); else if (s.ball === HAND) add(s.us, sink(s.n, to, s.us.includes(to)), to, s, { put: to });
    }
  }
  return null;
}
/* ひもの庭で、星までの動きの列（動きは plan と同じ形）。r 自分から相手へのひも
   alone 1 人で遊んでいる時：同時の 1 歩は、同じ向きだけ。輪にしたひもを持って、同じ部屋にいる間は、あとから来た人だけが 1 人で動ける（どちらのはしを持つかを、その場では変えられない） */
export function haul(st, r, alone) {
  const f = field(st), seen = new Set(), list = [], add = (r, last, from, move) => {
    const ring = alone && r.length > 1 && r[0] === r.at(-1), key = r.join() + (ring ? '|' + last : ''); if (r.length - 1 <= f.rope && !seen.has(key)) { seen.add(key); list.push({ r, last: ring ? last : -1, from, move }); }
  };
  add(r, 0, null, null);
  for (const s of list) {
    const us = [s.r[0], s.r.at(-1)]; if (us.every(c => c === f.goal)) { const l = []; for (let e = s; e.from; e = e.from) l.unshift(e.move); return l; }
    const open = opens(f, turned(f, [], s.r)), pass = e => e.to !== f.out && (e.gate < 0 || open[e.gate]);
    us.forEach((u, who) => { if (s.last < 0 || s.last === who) for (const e of f.next[u].filter(pass)) add(tow(s.r, who, e.to), who, s, { who, ...e }); });
    for (const e of f.next[us[0]].filter(pass)) for (const to of alone ? [follow(f, open, us[1], way(f, us[0], e.to))] : f.next[us[1]].filter(pass).map(o => o.to)) if (to != null) add(tow(tow(s.r, 0, e.to), 1, to), s.last, s, { both: [e.to, to], ...e });
  }
  return null;
}
/* 目のある門の庭（1 人用）で、星までの動きの列（行けなければ null）。at いる所・d 向き・n 石の回数・mask 開いている門の和・wait 見られていて沈まない石に、のっているか
   動き：{ to, c, r 通るへり, d 向き } 歩く・{ face 向き } その場で向く */
const dirTo = (f, at, e) => { const [a, b] = at === f.out ? grid(f, e.to).map((v, i) => 2 * [e.c, e.r][i] - v) : grid(f, at); return e.c > a ? 0 : e.c < a ? 1 : e.r < b ? 2 : 3; };
export function gaze(st, at, d, n, mask, wait) {
  const f = field(st), seen = new Set(), list = [], sunk = (n, at) => n.map((v, i) => f.stones.some(k => k.unit === i && k.cell === at) ? v ^ 1 : v), add = (at, d, n, mask, wait, from, move) => {
    for (let go = true; go;) {                                                        // 動く物が、なくなるまで（門が沈んで、ふくろうがいなくなると、待っていた石と門が動く）
      const { gates, cells } = stared(f, [{ at, d }], [at], mask); if (wait && !cells.has(at)) { n = sunk(n, at); wait = false; continue; }
      const m = calm(f, mask, turned(f, n, [at]), gates); go = m !== mask; mask = m;
    }
    const key = [at, at === f.out ? 0 : d, n.join(''), mask, wait].join(); if (!seen.has(key)) { seen.add(key); list.push({ at, d, n, mask, wait, from, move }); }
  };
  add(at, d, n.map(v => v & 1), mask, wait, null, null);
  for (const s of list) {
    if (s.at === f.goal) { const l = []; for (let e = s; e.from; e = e.from) l.unshift(e.move); return l; }
    for (const e of f.next[s.at]) {
      const d = dirTo(f, s.at, e); if (s.at !== f.out && d !== s.d) { add(s.at, d, s.n, s.mask, s.wait, s, { face: d }); continue; }   // まず、そちらを向く
      if (e.gate >= 0 && !(s.mask >> e.gate & 1)) continue; const still = f.stones.some(k => k.cell === e.to) && stared(f, [], [e.to], s.mask).cells.has(e.to); add(e.to, d, still ? s.n : sunk(s.n, e.to), s.mask, still, s, { to: e.to, c: e.c, r: e.r, d });
    }
  }
  return null;
}

// 所 i のまん中（部屋か、門）／柱
export const middle = (p, f, i) => { const e = f.gates[gateOf(f, i)]; return e ? gridAt(p, f.g, e.c, e.r) : gridAt(p, f.g, i % f.g.w, Math.floor(i / f.g.w)); };
export const corner = (p, f, [c, r]) => gridAt(p, f.g, c, r), room = (p, f, at) => { const c = cellOf(p, f.g, at); return c ? c[1] * f.g.w + c[0] : f.out; };
// 門 i から見た体の場所 [よこ（通る向き）のずれ, 門にそったずれ]
const off = (p, f, i, at) => { const e = f.gates[i], m = gridAt(p, f.g, e.c, e.r), x = Math.abs(at.x - m.x), z = Math.abs(at.z - m.z); return e.upright ? [x, z] : [z, x]; };
// 体のいる所。slab で、柱の上にいる人は AIR（地面の人は、柱に 0.7 m より近づけない）
function place(p, f, at) {
  if (f.form) for (let i = 0; i < f.gates.length; i++) { const [a, b] = off(p, f, i, at); if (a < SILL && b < SIZE / 2 - 0.35) return f.out + 1 + i; }
  return f.form === 'slab' && f.gates.some(e => e.posts.some(c => near(corner(p, f, c), at) < 0.6)) ? AIR : room(p, f, at);
}
// 歩数（★ の数え方）：部屋に入るごとに 1。庭の外へ出る時・外から入口に入る時・門の間と上は、数えない
const step1 = (f, from, to) => +(from !== to && to < f.out && !(from === f.out && to === f.start));
// 体の向き ry に、いちばん近い東西南北（was いままでの向き。60° より大きくそれるまでは、変わらない）
const quarter = (ry, was) => { const on = d => -Math.sin(ry) * STEP[d][0] - Math.cos(ry) * STEP[d][1]; return was != null && on(was) > 0.5 ? was : [0, 1, 2, 3].reduce((n, d) => on(d) > on(n) ? d : n); };
// 仲間 o が、この庭の玉を持っているか
export const carries = (p, o) => o.load === p.id * 16 + HELD + 1;
// u の中の、となりの部屋 v に手がとどく所
export const beside = (p, f, u, v) => { const a = middle(p, f, u), b = middle(p, f, v), k = u > f.out ? 0.1 : 0.27; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
/* いまの庭：us 人のいる所（はじめが自分）／doll 雪の人のいる所（いなければ null）／ball 玉の部屋（なければ -1）／on 何かがのっている部屋／all みんなのいる所／marks 入れかわっている印／open 門／目のある門の庭だけ：mask 開いている門の和・held 見られている物
   ひもの庭だけ：r ひも・end 自分の持っているはし（持っていなければ -1）。庭に 2 人いれば、部屋での順の早い人が、はし 0
   自分のいる所は、のり移るまでは前の所（p.own.at）。へりの上で、石がばたばたしないように */
function now(p, s, body, q) {
  const f = field(p.st[s]), who = q.bodies(p), us = who.map(b => b === q.me ? p.own.at ?? place(p, f, b) : place(p, f, b)), at = v => v % 64 !== f.out && v % 64 < f.next.length ? v % 64 : f.start;
  const r = f.rope && cord(f, body[0]), rank = i => i ? who[i].first ? 0 : 2 : 1, team = r && who.map((_, i) => i).filter(i => us[i] !== f.out).sort((a, b) => rank(a) - rank(b)), end = !r || us[0] === f.out ? -1 : team.length < 2 ? p.own.end ?? 0 : team.indexOf(0) > 1 ? -1 : team.indexOf(0);
  const free = r && (end >= 0 ? 1 - end : team.length && r[0] !== us[team[0]] ? 0 : 1), doll = r ? team.length > 1 ? null : free ? r.at(-1) : r[0] : p.co && us.slice(1).every(c => c === f.out) ? at(body[4]) : null, ball = f.ball < 0 ? -1 : body[5] % 64 === HAND ? HAND : at(body[5]);
  const on = [...us, doll, ball, ...r || []].filter(c => c != null && c >= 0 && c < f.out), all = [...us, doll], mask = body[5] % 64, marks = turned(f, body, on), open = opens(f, marks, mask);
  return {
    f, us, doll, ball, on, all, marks, mask, r, end, open: s < p.v[0] || q.over(p) ? open.map(() => true) : open,   // 解けたら、門は全部開く（中の人が出られる）
    held: f.eye && stared(f, who.map((b, i) => ({ at: us[i], d: b === q.me ? p.own.face ?? quarter(b.ry) : quarter(b.ry || 0) })), all, mask)
  };
}
const live = (p, q) => now(p, p.v[0], p.v.slice(2), q), begin = (p, s) => { const f = field(p.st[s]); return [f.rope ? f.start : 0, 0, 0, 0, f.start, f.eye ? f.gates.reduce((n, e, i) => n | e.first << i, 0) : Math.max(0, f.ball)]; };
const moved = (v, to) => (Math.floor(v / 64) + 1) * 64 + to, mine = (p, q) => q.load?.id === p.id;
const handy = ({ f, us: [at], open }, to) => to === at || !!f.reach[at]?.some(e => e.to === to && (e.gate < 0 || open[e.gate]));   // 部屋 to の玉に、手がとどくか
// 玉を置く部屋 { to, shut 閉じた門がじゃまか }：向いている方へ手をのばした所。門が閉じていれば、足もと（門の上なら、わきの部屋）
function target(p, q, t) {
  const { f, us: [at] } = t, to = room(p, f, { x: q.me.x + Math.sin(q.me.ry), z: q.me.z + Math.cos(q.me.ry) }), ok = handy(t, to); return { to: ok ? to : at > f.out ? f.reach[at][0].to : at, shut: !ok && !!f.reach[at]?.some(e => e.to === to) };
}
// 書く。units：自分が知っている、石の数（ふえていれば、仲間が沈めた）
const write = (p, q, body) => { if (!q.write(p, body)) return false; p.own.units = body.slice(0, 4); return true; };
const tone = (p, q, k, n) => q.tell('tone', p, { pitch: k.kind === 'hold' ? 1 : n & 1 ? 0 : 3 });
/* 部屋 to に何かがのった：石があって、まだ何ものっていなければ、沈む。本体を書きかえる（つながった石は、step が毎コマ見る）
   ならんで歩く 2 人は、1 回だけ：仲間が沈めた知らせは、仲間の体より早くとどくので、沈んですぐ（0.5 秒）の石は、もう沈めない。見られている石は、ふるえるだけ */
function sink(p, q, body, { f, on, held }, to) {
  const k = f.stones.find(k => k.cell === to && k.kind !== 'beam'); p.own.stuck = k && held && held.cells.has(to) ? to : null; if (p.own.stuck != null) { q.tell('roll', p); return false; } if (!k || on.includes(to) || p.own.age - p.own.struck?.[k.unit] < 0.5) return false; tone(p, q, k, body[k.unit]++); return true;
}
const lash = (p, q, f, r) => { const body = p.v.slice(2); body[0] = knot(f, r); body[1] = 1; return q.write(p, body); };
// ひものはしは 2 つ：2 人が庭にいる間は、3 人目は入れない（入口の外へもどる。中で石だけふむと、門が閉じて出られず、「はじめから」もきかない）
function turnAway(p, f, me) {
  const e = f.next[f.out].find(e => e.to === f.start), m = gridAt(p, f.g, e.c, e.r), c = middle(p, f, f.start); me.warp(m.x + (m.x - c.x) * 0.6, m.z + (m.z - c.z) * 0.6); me.hvx = me.hvz = 0;
  Object.assign(p.own, { at: f.out, end: null, slack: 0, extra: 0 });
}
// となりの部屋 to へ行ったあとの、ひも（手をつないだ・合図をした雪の人が、いっしょに動く分も）と、雪の人の行き先
function drag(p, { f, us: [at], doll, r, end, open }, to) {
  const mate = p.own.hand && doll != null ? doll === at ? to : follow(f, open, doll, way(f, at, to)) : null, l = tow(r, end, to); return { r: mate == null ? l : tow(l, 1 - end, mate), mate };
}
// 合図できる向き：いる所のまん中から、通れる門のほうへ寄って、そちらを向いている時の、行き先
const ahead = (p, { f, us: [at], open }, me) => f.next[at].find(e => {
  const a = middle(p, f, at), b = middle(p, f, e.to), d = near(a, b), x = (b.x - a.x) / d, z = (b.z - a.z) / d; return e.to !== f.out && (e.gate < 0 || open[e.gate]) && (me.x - a.x) * x + (me.z - a.z) * z > (at > f.out ? 0.15 : 0.4) && Math.sin(me.ry) * x + Math.cos(me.ry) * z > 0.7;
});
function lift(p, q) {
  const body = p.v.slice(2), load = {
    id: p.id, i: HELD, put() {
      const t = live(p, q), body = p.v.slice(2); if (!t.f.reach[t.us[0]] || t.us[0] === t.f.out) { q.load = load; return; }   // 庭の外と、門から降りるとちゅうには、置けない
      const { to } = target(p, q, t); sink(p, q, body, t, to); body[5] = moved(body[5], to); write(p, q, body);
    }
  };
  body[5] = moved(body[5], HAND); if (q.write(p, body)) q.load = load;
}
// 上がったままの石から、低い生け垣をまたいでいるか
const astride = (p, f, me) => raised(f, p.v.slice(2), p.own.at) && f.hop[p.own.at].some(e => { const m = gridAt(p, f.g, e.c, e.r), [a, b] = [Math.abs(me.x - m.x), Math.abs(me.z - m.z)], wide = e.r % 1 !== 0; return (wide ? b : a) < HEDGE + BODY && (wide ? a : b) < SIZE / 2; });
/* 自分のいる所。高い門の上（own.h）にいる間は、閉じた門と、その両はしの柱の上なら、落ちない */
function foot(p, f, me) {
  const { own } = p; if (own.h > 0.5) {
    const on = i => { const [a, b] = off(p, f, i, me); return a < EDGE && b < SIZE / 2 - 0.35; }, i = gateOf(f, own.at); if (on(i) || f.gates[i].posts.some(c => near(corner(p, f, c), me) < 0.6)) return own.at;
    return f.over[own.at].find(e => e.to > f.out && own.shut[gateOf(f, e.to)] && on(gateOf(f, e.to)))?.to ?? AIR;
  }
  if (astride(p, f, me)) return own.at;                                               // 生け垣をまたいでいる間は、まだ石の上
  const c = place(p, f, me); if (c > f.out && c !== AIR && own.at > f.out && own.at < AIR && c !== own.at) return f.next[own.at].find(e => f.next[c].some(o => o.to === e.to))?.to ?? c;   // 門から門へかどを切っても、間の部屋にのる
  return c === AIR || (c < f.out && near(middle(p, f, c), me) >= PRESS) ? own.at : c;
}

// ボットの体 a が、その場で向き d を向く（すこしだけ、そちらへたおす）
export const face = (a, d) => { for (let n = 0; n < 0.7 / a.dt; n++) a.tick(-STEP[d][0] * 0.07, -STEP[d][1] * 0.07); a.wait(0.5); };

export default {
  kind: 'plates', merge: (p, s) => field(p.st[s]).rope ? 'last' : 'max', undo: false, size: 6, span: p => Math.min(5.4, 1.5 + SIZE / 2 * Math.max(2, field(p.st[p.v[0]]).g.h)), begin,
  max: () => 16777215, judge: () => ({ ok: false }),
  /* rows 図・form 門の形／done 解けた形か・open 門ごとに開いているか／down 石ごとに沈んでいるか／marks 入れかわっている印／home 星の床にいる人と雪の人の数（2 人用だけ）
     inside 庭の中にいるか・step 上がったままの石の上にいるか／doll 雪の人の所・hand 雪の人と手をつないでいるか（同じ所にいなければ null）・call 合図をして、待たせているか・calls いま合図できる向き・ball 玉の部屋（なければ null）・near その玉に手がとどくか／held 玉を手に持っているか・put それを置く部屋・shut 前の門が閉じていて、とどかないか
     ride 自分がのっている門 { i, up 高い所か, post いま上にいる柱★ }・rode この 12 秒の間に、自分をのせて上がった門
     gaze 目のある門の庭だけ：look 自分の向き（外なら null）・eyes 目が開いている門・shake ふるえている門・stuck 見られていて、ふんでも沈まずに、ふるえている石・beams ふくろうごとに、目の光が、何番めの物でさえぎられているか（とどききっていれば -1・門といっしょに床の下なら null）・stir この 3 秒の間に動いた門（前に向きをかえるか、部屋を移るかした時より後の分だけ）
     rope ひもの庭だけ：path 部屋の列・end 自分の持っているはし（-1 なら、持っていない）・max 長さ・tug この 1 秒の間に、長さがたりなくて引きもどされたか */
  view: (p, s, body, see, q) => {
    const t = now(p, s, body, q), { f, doll, ball, on, open, marks } = t, [at] = t.us, held = mine(p, q) && at < f.next.length && at !== f.out, i = gateOf(f, at), lies = ball >= 0 && ball !== HAND, to = held && target(p, q, t), fresh = (e, sec) => e && p.own.age - e.t < sec ? e.i : null, fixed = f.eye ? f.stones.map(k => on.includes(k.cell) && (k.cell === at ? p.own.stuck === at : t.held.cells.has(k.cell))) : [];
    return {
      rows: p.st[s].rows, form: f.form || null, done: s < p.v[0] || q.over(p), open, down: f.stones.map((k, i) => k.kind === 'beam' ? k.end === (body[k.unit] & 1) : on.includes(k.cell) && !fixed[i]), marks, inside: at !== f.out, step: raised(f, body, at), home: p.co ? (t.r ? [t.r[0], t.r.at(-1)] : [...t.us, doll]).filter(c => c === f.goal).length : null,
      doll, hand: doll != null && doll === at ? !!p.own.hand : null, call: doll != null && doll !== at && !!p.own.hand, calls: f.sync && doll != null && doll !== at && at !== f.out ? STEP.flatMap(([c, r], d) => follow(f, open, at, [c, r].join()) == null ? [] : [d]) : [], ball: lies ? ball : null, near: lies && handy(t, ball), held, put: held ? to.to : null, shut: held && to.shut, ride: i < 0 ? null : { i, up: p.own.h > 0.5, post: (p.own.h > 0.5 && f.gates[i].posts.find(c => near(corner(p, f, c), q.me) < 0.6)) || null },
      rode: fresh(p.own.rode, 12), rope: t.r ? { path: t.r, end: t.end, max: f.rope, tug: p.own.age - p.own.tug < 1 } : null,
      gaze: f.eye ? { look: at === f.out ? null : p.own.face ?? quarter(q.me.ry), eyes: [...t.held.gates], stuck: fixed.findIndex(Boolean), shake: [...t.held.gates].filter(i => (f.gates[i].first !== marks.includes(f.gates[i].mark)) !== open[i]), beams: f.owls.map(o => open[o.gate] ? null : o.ray.findIndex(e => t.all.includes(e.cell))), stir: [...new Set((p.own.stir || []).filter(e => p.own.age - e.t < 3).map(e => e.i))] } : null
    };
  },
  aim: (p, q, me) => {
    const t = live(p, q), { f, us: [at], doll, ball } = t; if (at === f.out || at === AIR) return null;
    const call = on => ({ label: on ? '雪の人に合図する' : '合図をやめる', at: middle(p, f, doll), run() { p.own.hand = on; q.tell('tone', p, { pitch: 2 }); } });
    if (doll != null && doll !== at) return p.own.hand ? call(false) : f.sync && ahead(p, t, me) ? call(true) : {
      label: '雪の人とかわる', at: middle(p, f, doll), run() {
        const body = p.v.slice(2), to = middle(p, f, doll); body[4] = moved(body[4], at); p.own.at = doll; me.warp(to.x, to.z); if (t.r) p.own.end = 1 - t.end; else q.write(p, body); q.tell('tone', p, { pitch: 2 });   // ひもの庭：持つはしをかえるだけ
      }
    };
    if (doll != null) return { label: p.own.hand ? '手をはなす' : '手をつなぐ', at: middle(p, f, doll), run() { p.own.hand = !p.own.hand; q.tell('tone', p, { pitch: 2 }); } };
    if (ball < 0 || ball === HAND || !q.free()) return null; const b = middle(p, f, ball); return near(b, me) < 2.15 && handy(t, ball) ? { label: '玉を持つ', at: b, run: () => lift(p, q) } : null;
  },
  // 「おく」のボタン：庭の中では「はじめから」（閉じこめられても、外の石まで行かなくてよい）。みんなが入口へもどる
  back: (p, q) => p.own.at == null || p.own.at === field(p.st[p.v[0]]).out || p.v.slice(2).join() === begin(p, p.v[0]).join() ? null
    : { label: 'はじめから', run() { q.restart(p); q.tell('reset', p); } },
  walls: (p, q) => {
    const f = field(p.st[p.v[0]]), { own } = p, { w, h } = f.g, box = (e, thick) => {
      const { x, z } = gridAt(p, f.g, e.c, e.r), long = SIZE / 2 - POST / 2, a = e.upright ? thick : long, b = e.upright ? long : thick; return { x0: x - a, x1: x + a, z0: z - b, z1: z + b };
    };
    if (!own.fixed) {
      const posts = Array.from({ length: (w + 1) * (h + 1) }, (_, i) => [i % (w + 1), Math.floor(i / (w + 1))]), round = ([c, r]) => { const { x, z } = gridAt(p, f.g, c - 0.5, r - 0.5); return [x, z, POST]; };
      own.fixed = [...f.hedges.map(e => box(e, HEDGE)), ...posts.map(round)]; own.rim = [...f.hedges.filter(e => e.tall).map(e => box(e, HEDGE)), ...posts.filter(([c, r]) => !c || !r || c === w || r === h).map(round)];
    }
    if (own.h > 0.5) return own.rim;                                                  // 門の上からは、まわりの高い生け垣だけがじゃまをする
    if (q.over(p)) return own.fixed.filter((_, i) => !f.hedges[i] || f.hedges[i].tall);   // 解けたら、低い生け垣は雪にしずむ（星の部屋から、外へ出られるように）
    const shut = !q.over(p) && own.shut || live(p, q).open.map(o => !o), free = own.at != null && raised(f, p.v.slice(2), own.at) ? f.hop[own.at] : [];
    return [...own.fixed.filter((_, i) => !free.some(e => e.c === f.hedges[i]?.c && e.r === f.hedges[i].r)), ...f.gates.filter((_, i) => shut[i] && own.at !== f.out + 1 + i).map(e => box(e, f.form === 'slab' ? SLAB : GATE))];
  },
  step: (p, q, { dt, me }) => {
    const { own } = p, f = field(p.st[p.v[0]]);
    // 新しい段・はじめから：庭の中（新しい段なら、前の庭の中も）にいた人は、入口へもどる
    const again = own.turn == null || (f.rope ? own.v[3] && !p.v[3] : own.turn !== p.v[1]); own.v = p.v; if (again) {   // ひもの庭は、書くたびに番がふえるので、「動いたか」がもどった時
      const old = own.turn == null ? p.st.map(field) : [f], past = f.rope && own.turn == null && p.v[0] && field(p.st[p.v[0] - 1]), beside = past && room(p, past, me) === past.out;   // beside：前の庭の外で見ていた人（ひもの庭では、はしが 2 つしかないので、入口の外へ）
      Object.assign(own, { turn: p.v[1], age: 0, steps: 0, shut: null, lost: 0, seen: [], came: [], at: f.out, h: 0, brink: 0, rode: null, face: null, blink: [], stir: [], turned: false, wide: null, hand: false, units: null, struck: [], late: [], end: null, tug: -9, slack: 0, stuck: null }); if (mine(p, q)) q.load = null;
      if (old.some(f => room(p, f, me) !== f.out)) if (beside) turnAway(p, f, me); else { const to = middle(p, f, f.start); me.warp(to.x, to.z); own.at = f.start; }
    }
    // 仲間が沈めた石を、おぼえておく
    own.units?.forEach((n, i) => { if (p.v[2 + i] > n) own.struck[i] = own.age; }); own.units = p.v.slice(2, 6);
    if (f.rope && own.at !== f.out) {                                                 // ひもがたりない：となりの部屋へは出られず、引きもどされる
      const t = live(p, q); if (t.end >= 0) for (const e of f.next[own.at]) if (e.to !== f.out && drag(p, t, e.to).r.length - 1 > f.rope) {
        const m = gridAt(p, f.g, e.c, e.r), a = e.c % 1 ? 'x' : 'z', side = Math.sign(middle(p, f, own.at)[a] - m[a]); if ((me[a] - m[a]) * side < 0.35) { me[a] = m[a] + side * 0.35; own.tug = own.age; }
      }
    }
    const at = foot(p, f, me), stepped = at !== own.at;
    if (stepped && f.rope) {
      const from = own.at, t = live(p, q), others = t.us.slice(1).some(c => c !== f.out);
      if (at === f.out) own.end = null;                                                // 外へ出た：ひものはしは、その場に残る
      else if (from === f.out && t.us.slice(1).filter(c => c !== f.out).length > 1) { turnAway(p, f, me); q.tell('full', p); return; }
      else if (from === f.out) {                                                       // 入って来た：そこにある、空いたはしを持つ。なければ（仲間が、ひもを動かしたあとなら）、2 人とも、はじめから
        own.end = t.r[0] === at ? 0 : t.r.at(-1) === at ? 1 : null; if (own.end == null || (others && p.v[3])) { q.restart(p); q.tell('reset', p); return; }
      } else if (t.end >= 0) { const { r, mate } = drag(p, t, at); if (mate != null) own.steps += step1(f, t.doll, mate); if (mate == null || t.doll !== from) own.hand = false; own.at = at; if (r.length - 1 <= LONG) lash(p, q, f, r); }
      own.steps += step1(f, from, at); own.at = at; const { on } = live(p, q), k = f.stones.find(k => k.cell === at); if (k && at !== f.out && !t.on.includes(at) && on.includes(at)) tone(p, q, k, 1);
    } else if (stepped) {
      const from = own.at, body = p.v.slice(2), was = live(p, q), far = own.hand && was.doll !== from, to = own.hand && at !== f.out && from !== f.out ? far ? follow(f, was.open, was.doll, way(f, from, at)) : at : null, pair = to != null; own.steps += step1(f, from, at) + (pair ? step1(f, was.doll, to) : 0); own.at = f.out;   // to：手をつないだ・合図をした雪の人が、同時に行く所
      // 仲間が、いま（0.4 秒より前でなく）同じ石に着いたところなら、まだ「のっている」と数えない：ぴったり同時に入った 2 人が、ゆずりあって、だれも沈めない事のないように（2 人とも沈めても、合わせると 1 回になる）
      const t = live(p, q), just = t.us.slice(1).filter((c, i) => c === at && own.age - (c === own.seen[i] ? own.came[i] : own.age) < 0.4).length; if (far && pair) t.on = t.on.filter(c => c !== was.doll); if (just && just === t.on.filter(c => c === at).length) t.on = t.on.filter(c => c !== at);
      let hit = sink(p, q, body, t, at); if (pair && to !== at) hit = sink(p, q, body, t, to) || hit;
      own.at = at; own.h = own.h > 0.5 && own.shut?.[gateOf(f, at)] ? 1 : 0; if (pair) body[4] = moved(body[4], to); if (far || !pair) own.hand = false;
      if (f.eye) {                                                                    // ふんだ時は、見られていない門が、すぐに動く
        const d = from === f.out || at === f.out ? -1 : STEP.findIndex(e => e.join() === way(f, from, at)); own.face = at === f.out ? null : d < 0 ? quarter(me.ry) : d;
        if (hit) { const { on, held } = live(p, q); body[5] = moved(body[5], calm(f, body[5] % 64, turned(f, body, on), held.gates)); }
      }
      if (hit || pair) write(p, q, body);
    }
    /* つながった石：のっている人の端末が書く（雪の人の分は、自分。2 人が同じ石の上なら、first の人だけ） */
    { const t = live(p, q), body = p.v.slice(2), l = tilts(f, body, t.on).filter(k => k.cell === t.doll || (k.cell === own.at && !q.others.some(o => o.first && place(p, f, o) === k.cell)));
      if (l.length) { for (const k of l) { tone(p, q, k, body[k.unit]); body[k.unit]++; } write(p, q, body); } }
    // 目のある門：見られなくなった門は、少しあとで、石の決めた形になる
    if (f.eye) {
      const was = own.face; if (!stepped && own.at !== f.out) own.face = quarter(me.ry, own.face);
      if (stepped ? !own.turned : own.face !== was) own.stir = []; own.turned = !stepped && (own.turned || own.face !== was);
      if (own.stuck != null) { const t = live(p, q); if (!t.held.cells.has(own.stuck)) { const k = f.stones.find(k => k.cell === own.stuck), body = p.v.slice(2); own.stuck = null; tone(p, q, k, body[k.unit]++); body[5] = moved(body[5], calm(f, t.mask, turned(f, body, t.on), t.held.gates)); write(p, q, body); } }   // のっている間に、だれも見なくなった石は、いま沈む
      const { us, mask, marks, held } = live(p, q), late = own.at === f.out && us.some(u => u !== f.out) ? 0 : calm(f, mask, marks, held.gates) ^ mask;   // 中に人がいる間は、中の人の端末だけが書く
      own.blink = f.gates.map((_, i) => late >> i & 1 ? (own.blink[i] || 0) + dt : 0);
      const go = own.blink.reduce((n, sec, i) => n | (sec >= BLINK) << i, 0); if (go) { const body = p.v.slice(2); body[5] = moved(body[5], mask ^ go); write(p, q, body); }
      const wide = p.v[7] % 64; f.gates.forEach((_, i) => { if (own.wide != null && (own.wide ^ wide) >> i & 1) own.stir.push({ i, t: own.age }); }); own.wide = wide;
    }
    // ひも：自分のはしが、自分の部屋になければ（仲間と同時に書いて、自分の分が消えた）、書き足す。直らなければ、はじめから
    if (f.rope && own.at !== f.out) {
      const t = live(p, q); own.extra = t.end < 0 ? (own.extra || 0) + dt : 0; if (own.extra > 0.5) { turnAway(p, f, me); q.tell('full', p); return; }   // 3 人が、いっしょに入った：部屋での順のおそい人が出る
      if (t.end >= 0) own.end = t.end; const mine = t.end < 0 ? own.at : t.end ? t.r.at(-1) : t.r[0]; own.slack = mine === own.at ? 0 : own.slack + dt;
      if (own.slack > 0.2 && f.next[mine].some(e => e.to === own.at)) lash(p, q, f, tow(t.r, t.end, own.at)); if (own.slack > 2) { q.restart(p); return; }
    }
    const cur = live(p, q); if (cur.doll == null) own.hand = false;
    // 仲間の歩数も足す（はじめの 1 秒は、仲間が入口へもどった知らせが、まだとどいていない）
    const t = cur; own.age += dt; t.us.slice(1).forEach((c, i) => { if (own.age > 1) own.steps += step1(f, own.seen[i] ?? f.out, c); if (own.seen[i] !== c) own.came[i] = own.age; own.seen[i] = c; });
    // 門：閉まる所に人がいれば、近いほうへ押し出してから閉まる（slab の上の人は、のせたまま上がる）
    own.shut ||= t.open.map(o => !o);
    f.gates.forEach((e, i) => {
      if (t.open[i]) own.late[i] = 0; else if (p.co && f.sync && !own.shut[i]) { own.late[i] = stepped ? LATE : (own.late[i] || 0) + dt; if (own.late[i] < LATE) return; }   // 仲間のせいで閉じる門は、少し待つ：息をあわせて動いた人が、通りぬけられる
      if (t.open[i] || own.shut[i] || own.at === f.out + 1 + i) { if (!t.open[i] && !own.shut[i]) { me.hvx = me.hvz = 0; own.rode = { i, t: own.age }; } own.shut[i] = !t.open[i]; return; }
      const m = gridAt(p, f.g, e.c, e.r), [a, b] = e.upright ? ['x', 'z'] : ['z', 'x'], d = me[a] - m[a];
      if (Math.abs(d) >= (f.form === 'slab' ? SLAB : GATE) + BODY || Math.abs(me[b] - m[b]) > SIZE / 2) own.shut[i] = true; else me[a] += ((f.rope && e.sides.includes(own.at) ? middle(p, f, own.at)[a] - m[a] : d) < 0 ? -4 : 4) * dt;   // ひもの庭では、いた部屋のほうへ：門に押し出してもらって、同時に動くかわりには、できない
    });
    // 足もとの高さ：上がった門と、上がったままの石。門の上では、まっすぐ歩くとまん中の線へそっと寄り、ふちでは少しふんばる（上がってすぐの 1.5 秒は、歩きつづけても落ちない）
    const g = gateOf(f, own.at); own.h = g < 0 || f.form !== 'slab' ? 0 : Math.min(1, Math.max(0, own.h + (own.shut[g] ? SHUT : -OPEN) * dt));
    if (own.h > 0.5 && off(p, f, g, me)[1] < SIZE / 2 - 0.35) {
      const e = f.gates[g], m = middle(p, f, own.at), [a, v, u] = e.upright ? ['x', 'hvx', 'hvz'] : ['z', 'hvz', 'hvx'], d = me[a] - m[a]; own.brink = Math.abs(d) > 0.34 ? own.brink + dt : 0;
      if (own.brink > 0 && (own.brink < 0.2 || own.age - own.rode?.t < 1.5)) { me[a] = m[a] + Math.sign(d) * 0.35; if (me[v] * d > 0) me[v] = 0; } else if (Math.abs(me[u]) > Math.abs(me[v])) me[a] -= d * Math.min(1, dt * 5);
    }
    const up = astride(p, f, me) ? LOW + 0.03 : raised(f, p.v.slice(2), own.at) ? RAISE * Math.min(1, Math.max(0, (1.25 - near(middle(p, f, own.at), me)) * 5)) : 0, floor = own.h > 0 ? TOP * ease(own.h) : up, y = q.w.heightAt(me.x, me.z) + floor;
    if (floor && me.y <= y) Object.assign(me, { y, vy: 0, grounded: true });
    // 玉を持った人が、いなくなった・遠くへ行った：この段のはじめへ
    own.lost = t.ball === HAND && !mine(p, q) && !q.others.some(o => carries(p, o)) ? own.lost + dt : 0;
    if (own.lost > 3 || (mine(p, q) && near(p, me) > p.r + 2)) { q.restart(p); return; }
    const all = t.r ? [t.r[0], t.r.at(-1)] : [...t.us, t.doll ?? f.out].filter(c => c !== f.out); if (own.at === f.goal && (!p.co || (all.length > 1 && all.every(c => c === f.goal)))) q.win(p);
  },
  answer: (p, s, body, q) => {
    const { f, us, doll, ball, r, end } = now(p, s, body, q), pair = doll ?? us.slice(1).find(c => c !== f.out) ?? f.out, all = p.co ? [us[0], pair] : [us[0]], m = r ? us[0] === f.out ? { to: f.start, who: 0 } : haul(p.st[s], end ? [...r].reverse() : r, doll != null)?.[0] : !f.eye && all.every(u => u < f.next.length) && plan(p.st[s], all, body.slice(0, 4), ball)?.[0];
    if (f.eye) {
      const e = gaze(p.st[s], us[0], p.own.face ?? quarter(q.me.ry), body.slice(0, 4), body[5] % 64, p.own.stuck != null)?.[0], here = us[0] === f.out ? null : middle(p, f, us[0]); if (!e) return { at: p.reset, label: 'はじめから', act: a => a.back('はじめから') };
      if (e.face != null) return { at: { x: here.x - STEP[e.face][0], z: here.z - STEP[e.face][1] }, label: 'こちらを向く', act: a => face(a, e.face) };
      const at = middle(p, f, e.to); return { at, label: 'ここへ', act: a => { a.go(at, 0.3); a.wait(0.4); } };
    }
    if (!m) return { at: p.reset, label: 'はじめから', act: a => a.back('はじめから') };
    if (m.take != null) return { at: middle(p, f, m.take), label: '玉を持つ', act: a => { a.go(beside(p, f, us[0], m.take), 0.15); a.act('玉を持つ'); } };
    if (m.put != null) {
      const at = middle(p, f, m.put); return { at, label: 'おく', act: a => { a.go(beside(p, f, us[0], m.put), 0.15); a.me.ry = Math.atan2(at.x - a.me.x, at.z - a.me.z); a.back('おく'); if (us[0] > f.out) a.wait(0.4); } };
    }
    if (m.both && doll != null && !p.own.hand) {                                      // 同時に動く前に：手をつなぐか、合図をする（行く門のほうへ寄って、そちらを向く）
      const here = middle(p, f, us[0]), to = middle(p, f, m.to), k = 0.55 / near(here, to), label = doll === us[0] ? '手をつなぐ' : '雪の人に合図する';
      return { at: middle(p, f, doll), label, act: a => { if (doll !== us[0]) { a.go({ x: here.x + (to.x - here.x) * (us[0] > f.out ? k / 2 : k), z: here.z + (to.z - here.z) * (us[0] > f.out ? k / 2 : k) }, 0.1); a.me.ry = Math.atan2(to.x - here.x, to.z - here.z); } a.act(label); } };
    }
    if (p.own.hand && !m.both) { const label = doll === us[0] ? '手をはなす' : '合図をやめる'; return { at: middle(p, f, doll), label, act: a => a.act(label) }; }
    if (m.who && doll != null && doll !== us[0]) return { at: middle(p, f, doll), label: '雪の人とかわる', act: a => a.act('雪の人とかわる') };
    // 庭の外へ出る時は、門の 1 歩そと。門の上からは、柱をまわって
    if (r && us[0] === f.out) return { at: middle(p, f, f.start), label: 'ここへ', act: a => a.go(middle(p, f, f.start), 0.3) };
    const u = m.who ? pair : us[0], from = u === f.out ? null : middle(p, f, u), gate = gridAt(p, f.g, m.c, m.r), at = m.to === f.out ? { x: gate.x * 1.7 - from.x * 0.7, z: gate.z * 1.7 - from.z * 0.7 } : middle(p, f, m.to);
    return { at, label: 'ここへ', act: a => { if (m.who && doll == null) { a.wait(1); return; } if (m.post) a.go(corner(p, f, m.post), 0.2); a.go(at, m.to > f.out ? 0.15 : 0.3); } };
  },
  par: (p, s) => p.st[s].par, cost: p => p.own.steps ?? 0,
  hints: {
    1: '石が沈んだ時に動いた門の印を、石の印とくらべてみよう',
    15: ['正面の門だけ、動かない。その門の上の目は、いつ開いて、いつ閉じる？', '自分がよそを見ていても、目が開いたままの門がある。ほかに、だれが見ている？　その目を、かくすには？', '中へ入る門が開くと、星へ出る門が閉まる。中へ入る門は、もう 1 つある。それを、開けたままにしておくには、だれに見ていてもらう？', 'さいごの石は、ふるえるだけで、沈まない。ふるえるのは、いつも、どんな時だった？　その石にたよれないなら、いつも反対の 2 つの門を、来る前に、両方とも開けておくには？', '星の門が開いている時は、ふくろうも、いつも起きている。起きたふくろうは、目の前の門を、その時の形のまま、とめてしまう。では、ふくろうがねている間に、どの門を、どんな形にしておく？　起こしたあとは、そこへ、どう回る？'],
    16: '平らな門が閉じる時、その上に立っていたら？　高い所から見ると、閉じた門は何に見える？',
    17: '玉を持った手は、どこまでとどく？　平らな門の上に立っていたら、その手は、どこへとどく？',
    18: ['石からおりても、門が開いたままの時がある。石の上に、まだ何かがのっている？　2 人が別べつの道で、星に着くと？', '星に着いた人が、となりに残った人を助けるには？　ひもは、まっすぐでなくてもよい。柱を 1 つ、ぐるりとかこんだ形なら、だれもいない石は、どうなる？', '1 人が石へ行くと、もう 1 人の門が閉まる。2 人なら？　そのあとは、1 人が柱を 1 周して帰る。門が開いているのは、どちら回り？　（1 人の時は、雪の人と手をつないで歩ける）', '星の前で、あと 1 部屋ぶんのひもがたりない。ひもは、どこで長さを使っている？　柱にまいたひもは、だれが、どちらへ歩けば、短くなる？'],
    19: 'みぞでつながった 2 つの石。片方に人がのったままだと、もう片方はどうなる？　高いままの石に立つと、まわりはどう見える？',
  },
};
