/* もふもふ冒険 2：ころがる箱（tiles）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   箱を押すと 90° 転がる。箱の面がふれた床は、その面を写す（光る面なら光り、暗い面なら消える）。印のある床だけが光れば解ける
   白い石の箱と黒い石の箱（30 だけ）：はじめは、白は 6 面とも光り、黒は 6 面とも暗い。箱どうしも写す：転がった箱が、となりの箱の、ふれあう面に、自分の面を写す
   （光る面でふれれば、相手にも光がつく。暗い面でふれれば、相手の光が消える）。自分の面は変わらない。箱の働きは石の色でなく、面の光だけで決まる
   盤：{ rows 床 . と穴 # とやわらかい雪 o, boxes 箱 [{ at [列, 行], glow 光る面の列（はじめは暗い箱なら空）, ice★ }], marks 印の列, par 最少の手,
         lit★ はじめから光っている床, touch★ true なら、箱どうしも写す（白い石と黒い石の箱）, part★ 床のかけらが、はじめにはまる穴,
         bury★ 雪にうもれた光（見る石からだけ見える。箱が乗ると雪がとれる）, hide★ true なら、印は見る石からだけ見える,
         turn★ true なら、見る石の輪で、床の光を回せる（盤は正方形） }
   石の箱：glow の面が光る（1 つか、暗い面が 1 つだけの 5 つ。30 は 6 つか 0）／氷の箱（ice）：底の面と床が、光を取りかえる
   やわらかい雪：箱が沈んで、上の面が、新しい床になる／床のかけら：どの穴へも動かせる。光ったまま動く
   輪を回す（turn）：床の光だけが、盤のまん中のまわりを、右へ 90° 回る。箱と床と印は動かない。
     穴の上へ来た光は、落ちて消える。箱の下の床へ来た光は、そのまま残る（写すのは、箱が乗った時だけ）。雪の下の光も回る。氷の箱が持っている光は、回らない
     輪は見る石にある。1 人の時だけ、盤の西にも、同じ輪をほった丸い石が出る（行ったり来たりの手間をへらすため）
   面は、いまある側の番号で言う：0 下・1 上・2 北・3 南・4 東・5 西
   本体：[箱 1 の床の番号, 箱 1 の光る側, 箱 2 の床の番号, 箱 2 の光る側, 光っている所, そのほか]。床の番号は、穴をとばして北西から数える（かけらのある盤は、穴も数える）。沈んだ箱は、床の数を足した番号
     光る側と光っている所は、番号のビット。そのほか：かけらのある床の番号か、雪のとれた床のビット
     輪のある盤は箱が 1 つだけで、「箱 2 の床の番号」の所に、輪を回した数を入れる（0〜3。光の動く絵を出すきっかけ） */
import { STEP, gridAt, near } from './adventure2-kit.js?v=5.00';

const SIZE = 1.6, HALF = 0.74, WHEEL = 5.1, SIDES = [0, 1, 2, 3, 4, 5], SIDE = [4, 5, 2, 3];   // 1 マス・ぶつかる半分の長さ・1 人用の輪の石までの長さ（m）／向き d の側の番号
// d（0 東 1 西 2 北 3 南）へ転がすと、側 i には、FROM[d][i] の側にあった面が来る
const FROM = [[4, 5, 2, 3, 1, 0], [5, 4, 2, 3, 0, 1], [2, 3, 1, 0, 4, 5], [3, 2, 0, 1, 4, 5]];
const tilt = (faces, d) => FROM[d].reduce((n, from, i) => n | (faces >> from & 1) << i, 0);
const listed = (n, l) => l.filter((_, i) => n >> i & 1), put = (n, i, on) => on ? n | 1 << i : n & ~(1 << i);

const known = new WeakMap();
/* 盤の形：g マス目／cells マスの列／kind[番号] 0 かけらのはまる穴・1 床・2 やわらかい雪／find(列, 行) 番号／next[番号][d] となりの番号（なければ -1）
   mask(列) ビット／goal 解けた時に光っている所／spin[番号] 光を回した時に行く番号（穴なら -1） */
export function field(st) {
  if (known.has(st)) return known.get(st);
  const cells = st.rows.flatMap((l, r) => [...l].flatMap((t, c) => t === '#' && !st.part ? [] : [[c, r]])), w = st.rows[0].length;
  const find = (c, r) => cells.findIndex(e => e[0] === c && e[1] === r), mask = (l = []) => l.reduce((n, e) => n | 1 << find(...e), 0);
  const f = {
    g: { w, h: st.rows.length, s: SIZE }, cells, find, mask, kind: cells.map(([c, r]) => '#.o'.indexOf(st.rows[r][c])),
    next: cells.map(([c, r]) => STEP.map(([a, b]) => find(c + a, r + b))),
    goal: mask(st.marks), spin: cells.map(([c, r]) => find(w - 1 - r, c)),
  };
  known.set(st, f); return f;
}
// 箱 i を d へ 1 回転がしたあとの本体。転がれなければ null
export function roll(st, body, i, d) {
  const { kind, next, cells: { length: n } } = field(st), at = body[i * 2], to = next[at]?.[d] ?? -1, other = st.boxes[1] ? body[2 - i * 2] : -2;
  if (to < 0 || !(kind[to] || to === body[5]) || to === other || next[at][d ^ 1] === other) return null;   // すぐ後ろに、もう 1 つの箱があると、押す人が入れない
  const v = [...body], faces = tilt(body[i * 2 + 1], d), sinks = kind[to] === 2 && !(body[5] >> to & 1); v[i * 2] = sinks ? n + to : to;
  v[i * 2 + 1] = st.boxes[i].ice ? put(faces, 0, body[4] >> to & 1) : faces; v[4] = put(body[4], to, faces >> (sinks ? 1 : 0) & 1);
  const e = st.touch ? next[to].indexOf(other) : -1; if (e >= 0) v[3 - i * 2] = put(v[3 - i * 2], SIDE[e] ^ 1, faces >> SIDE[e] & 1);   // となりの箱の、こちらを向いた面へ写す
  if (st.bury || sinks) v[5] |= 1 << to; return v;
}
// 床のかけらを、穴 to へ動かしたあとの本体（光は、床といっしょに動く）。箱が乗っていれば null
export function shift(st, body, to) {
  const at = body[5]; if (!st.part || field(st).kind[to] || to === at || st.boxes.some((_, i) => body[i * 2] === at)) return null;
  const v = [...body]; v[4] = put(put(body[4], at, 0), to, body[4] >> at & 1); v[5] = to; return v;
}
// 輪を回したあとの本体
export function turned(st, body) {
  const v = [...body]; v[4] = 0; field(st).spin.forEach((to, i) => { if (to >= 0 && body[4] >> i & 1) v[4] |= 1 << to; }); v[2] = (body[2] + 1) % 4; return v;
}
// できる手の全部 [{ i 箱, d 向き, body } か { to 穴, body } か { spin 輪を回す, body }]
export const moves = (st, body) => [
  ...st.boxes.flatMap((_, i) => STEP.map((_, d) => ({ i, d, body: roll(st, body, i, d) }))),
  ...(st.part ? field(st).cells.map((_, to) => ({ to, body: shift(st, body, to) })) : []),
  ...(st.turn && body[4] ? [{ spin: true, body: turned(st, body) }] : []),
].filter(m => m.body);
// 解けるまでの、最少の手の列（解けなければ null）
export function solve(st, body) {
  const seen = new Set([body.join()]), list = [{ body }];
  for (const e of list) {
    if (e.body[4] === field(st).goal) { const path = []; for (let m = e; m.from; m = m.from) path.unshift(m); return path; }
    for (const m of moves(st, e.body)) { const key = m.body.join(); if (!seen.has(key)) { seen.add(key); list.push({ ...m, from: e }); } }
  }
  return null;
}
export const wheel = p => ({ x: p.x + WHEEL, z: p.z });                                       // 1 人の時だけ出る、輪の石

export default {
  kind: 'tiles', undo: true, size: 6, span: 5.2,
  max: (p, s, i) => {
    const st = p.st[s], { cells: { length: n }, kind } = field(st), soft = kind.includes(2), at = soft ? n * 2 - 1 : n - 1, two = st.boxes[1];
    return [at, 63, two ? at : st.turn ? 3 : 0, two ? 63 : 0, 2 ** n - 1, st.part ? n - 1 : st.bury || soft ? 2 ** n - 1 : 0][i];
  },
  begin: (p, s) => {
    const st = p.st[s], { find, mask } = field(st), box = i => st.boxes[i] ? [find(...st.boxes[i].at), st.boxes[i].glow.reduce((n, e) => n | 1 << e, 0)] : [0, 0];
    let on = mask(st.lit) | mask(st.bury);
    st.boxes.forEach((b, i) => { const [at, faces] = box(i); if (!b.ice) on = put(on, at, faces & 1); });
    return [...box(0), ...box(1), on, st.part ? find(...st.part) : st.bury ? mask(st.boxes.map(b => b.at)) : 0];
  },
  judge: (p, s, body) => ({ ok: body[4] === field(p.st[s]).goal }),
  /* rows 床と穴（やわらかい雪は、箱が沈むと床になる）／soft まだ箱が沈んでいない、やわらかい雪（ない盤は null）／boxes 箱 [{ at, kind 石・白・黒・氷, glow 光る側, sunk 沈んだか }]／lit 光っている床
     marks 印のあるマス（見えなければ null）／snow 雪をかぶった床（雪のない盤は null）／buried 雪の下の光（見えなければ null）
     gap かけらを待っている穴・slab はまったかけら（ない盤は null）／done 解けた形／hide 見る石の絵がある
     turn 輪のある段か／spin 見る石の輪の前にいる（絵に、いまの床の光も出る）／wheel 盤のそばに輪の石が出ているか／spun 光を回した数（0〜3）
     soon 箱ごと・向きごとの、転がしたあとの光る側（転がれなければ null。いちばんはじめの段は、それ自体が発見なので出さない）／by この人が押そうとしている [箱, 向き]
     blink またたいている、よけいな光（床のマス。30 だけ）
     move 箱ごとの、動いている間の { c, r, k 進み, d 向き, n マス }／lean 押しはじめの { i, k 進み, d 向き } */
  view: (p, s, body, see, q) => {
    const st = p.st[s], { cells, kind, goal } = field(st), n = cells.length, on = body[4], done = on === goal, wait = !!st.part && q.needs(p), open = st.bury ? body[5] : -1;
    const seen = !st.hide || see('a') || done ? st.marks : null, sunk = i => body[i * 2] >= n;
    return {
      rows: st.rows, soft: kind.includes(2) ? cells.filter((_, i) => kind[i] === 2 && !(body[5] >> i & 1)) : null, lit: listed(on & open, cells), blink: p.own.stuck > 4 ? listed(on & ~goal, cells) : [], marks: seen,
      done, hide: !!(st.hide || st.bury), turn: !!st.turn, spin: !!st.turn && see('a'), wheel: !!st.turn && q.alone(p), spun: st.turn ? body[2] : 0,
      boxes: st.boxes.map((b, i) => ({ at: cells[body[i * 2] % n], kind: b.ice ? '氷' : !st.touch ? '石' : b.glow.length ? '白' : '黒', glow: listed(body[i * 2 + 1], SIDES), sunk: sunk(i) })),
      snow: st.bury ? listed(~open, cells) : null, buried: st.bury && see('a') ? listed(on & ~open, cells) : null,
      gap: wait ? st.part : null, slab: st.part && !wait ? cells[body[5]] : null,
      soon: p.id > 30 || s ? st.boxes.map((_, i) => STEP.map((_, d) => roll(st, body, i, d) && listed(tilt(body[i * 2 + 1], d), SIDES))) : null, by: p.own.by || null,
      move: st.boxes.map((_, i) => { const m = p.slides?.[i]; return m && m.k < 1 ? { c: m.c, r: m.r, k: m.k, d: m.d, n: m.n } : null; }), lean: p.lean && { ...p.lean },
    };
  },
  push: (p, s, body) => {
    const st = p.st[s], { g, cells } = field(st), n = cells.length;
    // 沈む箱は、雪の上へ転がり終わるまでは箱、そのあとは床（ぶつからない）
    const there = (at, m) => at < n || (m && (m.k < 1 || m.to[0] !== cells[at - n][0] || m.to[1] !== cells[at - n][1])) ? cells[at % n] : null;
    return { g, half: HALF, cells: st.boxes.map((_, i) => there(body[i * 2], p.slides?.[i])), go: (i, d) => roll(st, body, i, d) };
  },
  walls: (p, q) => { const { x, z } = wheel(p); return p.st[p.v[0]].turn && q.alone(p) ? [[x, z, 0.42]] : []; },
  // 見る石か、1 人用の石：輪を回す／床のかけら：穴のそばで、そこへ動かす
  aim: (p, q, me) => {
    const st = p.st[p.v[0]], body = p.v.slice(2), eye = st.turn && [...q.eyes(p), ...(q.alone(p) ? [wheel(p)] : [])].find(e => near(e, me) < 1.3);
    if (eye) return { label: '輪を回す', at: eye, run: () => { if (q.write(p, turned(st, body))) q.tell('tone', p, { pitch: 1 }); } };
    if (!st.part) return null;
    const { g, cells } = field(st), l = cells.map((c, to) => ({ at: gridAt(p, g, ...c), next: shift(st, body, to) })).filter(e => e.next && near(e.at, me) < 0.95);
    if (!l.length) return null; const { at, next } = l.reduce((a, b) => near(b.at, me) < near(a.at, me) ? b : a);
    return { label: '床をうつす', at, run: () => { if (q.write(p, next)) q.tell('tone', p, { pitch: 2 }); } };
  },
  step: (p, q, { me, dt }) => {
    // 床についた時に、音を知らせる。いちばん高い音は、となりの箱に光がついた時・高い音は床が光った時・中くらいの音は、氷の箱が光をすい上げた時・低い音は、となりの箱の光が消えた時
    const st = p.st[p.v[0]], body = p.v.slice(2), { goal, cells: { length: n } } = field(st), rolling = p.slides.findIndex(m => m && m.k < 1);
    if (rolling < 0 && p.own.rolling >= 0) {
      const i = p.own.rolling, now = body[3 - i * 2], was = p.own.faces?.[1 - i] ?? now;
      q.tell('tone', p, { pitch: now & ~was ? 4 : was & ~now ? 1 : body[4] >> body[i * 2] % n & 1 ? 3 : st.boxes[i].ice && body[i * 2 + 1] & 1 ? 2 : 0 });
    }
    p.own.rolling = rolling; if (rolling < 0 && p.own.turn === p.v[1]) p.own.faces = [body[1], body[3]]; p.own.turn = p.v[1];   // 書いたばかりのコマでは、まだ動きだしていない
    // 入門の 30 だけ：印は全部ともったのに終わらず、しばらく考えこんでいたら、よけいな光が、またたきはじめる
    p.own.stuck = p.id === 30 && body[4] !== goal && (body[4] & goal) === goal ? (p.own.stuck || 0) + dt : 0;
    // 箱のすぐ横に、まっすぐ立っているか（次の影を出す）
    p.own.by = null;
    if (rolling < 0) p.slides.forEach((m, i) => STEP.forEach(([a, b], d) => {
      if (!m) return; const x = (me.x - m.x) * a, z = (me.z - m.z) * b, off = a ? me.z - m.z : me.x - m.x, far = x + z;   // 東へ押す人は、箱の西がわ（+x）
      if (far > HALF && far < HALF + 1 && Math.abs(off) < HALF) p.own.by = [i, d];
    }));
  },
  // at は、押す人の立つ所か、かけらを動かす先か、輪のある石。もう解けない形なら「はじめから」の石
  answer: (p, s, body, q) => {
    const st = p.st[s], { g, cells } = field(st), m = solve(st, body)?.[0]; if (!m) return { at: p.reset, label: 'はじめから' };
    if (m.spin) return { at: q.alone(p) ? wheel(p) : q.eyes(p)[0], label: '輪を回す' }; if (m.to != null) return { at: gridAt(p, g, ...cells[m.to]), label: '床をうつす' };
    const [c, r] = cells[body[m.i * 2]], [a, b] = STEP[m.d]; return { at: gridAt(p, g, c - a * 0.75, r - b * 0.75), label: '押す', act: (a, p) => a.push(p, m.i, m.d) };
  },
  par: (p, s) => p.st[s].par,
  hints: {
    1: '箱が通ったあとの床を見てみよう',
    30: [
      '印のほかに、光ったままの床はない？ 黒い箱が通ったあとの床は、どうなる？',
      '黒い箱は、印の上を通らないと、消したい床へ行けない。箱と箱がふれた時、面はどう変わった？ 動いたのは、どちらの箱？',
      '白い箱の下は、いつも光る？ 前の段で、白い箱の面が暗くなったのは、どんな時？',
      'はじめの段とくらべて、床が 1 枚だけ少ない。黒い箱が来ても床の光が消えないのは、どの面のせい？ 床の光を消せるのは、黒い箱だけ？',
    ],
    31: '暗い面が下に来るのは、どの床の上？ 光っている床を動かすと、光はどうなる？',
    32: '雪に沈んだ箱の、どの面が見えている？ その上を、もう 1 つの箱が通ると？',
    33: '輪を回すと、何が動いて、何が動かない？ 光が行けない所は、どこ？',
    34: '床から消えた光は、どこへ行った？ そこにある光は、輪を回すと、どうなる？',
  },
};
