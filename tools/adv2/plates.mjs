/* もふもふ冒険 2：門の庭（plates）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md、盤の形と規則は adventure2-k-plates.js の頭
   庭の図は、形をでたらめに変えて「発見なしの解き手では解けない・いらない物がない・小さい」物を残す下書きの生成器でさがし、段ごとの考えがちがう物を選んだ。make は最少の歩数を数えるだけ */
import { near } from './walk.mjs';
import { STEP, DIRS } from '../../apps/gallery/adventure2-kit.js';
import { SIZE, STONE, DOOR, field, gateOf, plan, haul, tow, gaze, face, middle, corner, room, beside } from '../../apps/gallery/adventure2-k-plates.js';

/* 段ごと：rows 庭の図・gate★ slab・rope★ ひもの長さ／know その段の発見を知らない解き手（下の KNOW の名前。いくつでも）。この解き手で解けてしまう庭は、不合格 */
const spec = {
  15: [
    { know: ['よそ見をしない', '閉まるはずの門は通らない'], rows: ['+#+', '#G#', '+e+', '#.#', '+4+', '#A#', '+ +', '#S#', '+ +'] },
    { know: ['ふくろうの見ている門は動かない'], rows: ['+#+#+#+', '#A . .#', '+ +#+ +', 'OS#Ge.#', '+ +#+#+'] },
    { know: ['ふくろうの見ている門は動かない', '閉まるはずの門は通らない'], rows: ['+#+O+#+', '#Ae.4G#', '+ +e+#+', '#S . .#', '+ +#+#+'] },
    { know: ['沈まない石は通らない', '閉まるはずの門は通らない'], rows: ['+#+#+#+', '#. Ae.#', '+ +#+4+', '#S#G4A#', '+ +#+O+'] },
    { know: ['ふくろうを起こしなおさない', '沈まない石は通らない', 'ふくろうが止めた門は通らない', '自分の目が止めた門は通らない'], rows: ['+#+#+#+', '#G#.4.#', '+5+e+e+', '#.4A#A#', '+#+^+ +', '#S B .#', '+ +#+#+'] },
  ],
  16: [
    { know: '柱をこえて降りない', gate: 'slab', rows: ['+#+#+', '#G#. ', '+#+x+', '#S X#', '+ +#+'] },
    { know: '門から門へは渡らない', gate: 'slab', rows: ['+#+#+#+', '#G#. .#', '+#+1+x+', '#A S X#', '+#+ +#+'] },
    { know: '上から石へは降りない', gate: 'slab', rows: ['+#+#+#+', '#G . .#', '+#+#+#+', '#A#.1.#', '+a+x+x+', '#S . X#', '+ +#+#+'] },
    { know: '木の石が先', gate: 'slab', rows: ['+#+#+#+', '#G#.bB#', '+#+ +#+', '#.2XxA#', '+ +1+ +', '#Sa. .#', '+ +#+#+'] },
  ],
  18: [
    { rope: 6, know: ['ひもは石をおさえない'], rows: ['+#+#+', '#X .#', '+ +x+', '#SxG#', '+ +#+'] },
    { rope: 6, know: ['ひもは石をおさえない', '星に着いたら出ない'], rows: ['+#+#+', '#X7.#', '+ + +', '#SxG#', '+ +#+'] },
    { rope: 6, know: ['かわりばんこに動く', 'ひもは石をおさえない'], rows: ['+#+#+#+', '#Gx.x.#', '+#+ +x+', '#S7X7.#', '+ +#+#+'] },
    { rope: 6, know: ['ひもをほどかない'], rows: ['+#+#+#+', '#Y .yX#', '+ +x+ +', '#G#. S#', '+#+#+ +'] },
  ],
  19: [
    { rows: ['+#+#+#+#+', '#L S1RaG#', '+#+ +#+#+'] },
    { know: '遠くからおさえない', rows: ['+#+#+#+', '#.a. G#', '+ +#+#+', '#R1S1L#', '+#+ +#+'] },
    { know: '星に着いたら出ない', rows: ['+#+#+#+', '#LaGaR#', '+ +#+1+', '#.#. S#', '+#+#+ +'] },
    { know: '生け垣をまたがない', rows: ['+#+#+#+', '#. Ga.#', '+ +#+1+', '#L#R S#', '+#+#+ +'] },
  ],
  17: [
    { know: '生け垣ごしに置かない', part: true, rows: ['+#+#+#+', '#. Y o#', '+#+x+ +', '#GyX#S#', '+#+#+ +'] },
    { know: '玉で丸い石をたたかない', part: true, rows: ['+#+#+#+', '#.#Ga.#', '+ +#+1+', '#. .#A#', '+ + +1+', '#o S .#', '+#+ +#+'] },
    { know: '門の上で玉を置かない', gate: 'slab', part: true, rows: ['+#+#+#+', '#. .#A#', '+1+ +a+', '#.#.a.#', '+1+#+#+', '#S o#G#', '+ +#+#+'] },
    { know: '門の上で玉を取らない', gate: 'slab', part: true, rows: ['+#+#+#+', '#G#A#.#', '+a+#+ +', '#.#.#.#', '+ +2+b+', '#o#S1B#', '+#+ +#+'] },
  ],
};

// ── 確かめる：規則のファイルとは別に書いた解き手。図の字をじかに読み、印の組で数える（つながった石の向きは、魚が入れかわっているか、と同じ） ──
const OUT = -1, HELD = -2, NONE = -9, NODE = 100, two = id => id === 18 || id === 19;
function read(rows) {
  const W = rows[0].length, H = rows.length, w = (W - 1) / 2, at = (x, y) => x > 0 && y > 0 && x < W && y < H && x % 2 && y % 2 ? (y - 1) / 2 * w + (x - 1) / 2 : OUT, xy = i => [i % w * 2 + 1, Math.floor(i / w) * 2 + 1];
  const cells = rows.flatMap((l, y) => y % 2 ? [...l].filter((_, x) => x % 2) : []), gates = rows.flatMap((l, y) => [...l].flatMap((t, x) => (x + y) % 2 && DOOR[t] ? [{ t, x, y }] : []));
  for (const g of gates) { const up = g.y % 2; g.sides = up ? [at(g.x - 1, g.y), at(g.x + 1, g.y)] : [at(g.x, g.y - 1), at(g.x, g.y + 1)]; g.ends = up ? [[g.x, g.y - 1], [g.x, g.y + 1]] : [[g.x - 1, g.y], [g.x + 1, g.y]]; }
  // となり { to, t へりの字, d 向き, g 門の番号 }。庭の外からは、外へ通じるへりだけ
  const next = cells.map((_, i) => STEP.map(([a, b], d) => { const [x, y] = xy(i), t = rows[y + b][x + a]; return { to: at(x + 2 * a, y + 2 * b), t: t === 'O' ? '#' : t, d, g: gates.findIndex(g => g.x === x + a && g.y === y + b) }; }));
  const out = next.flatMap((l, i) => l.filter(e => e.to === OUT).map(e => ({ ...e, to: i, d: e.d ^ 1 }))), find = t => { const i = cells.indexOf(t); return i < 0 ? NONE : i; };
  const pairs = find('L') < 0 ? [] : [{ i: find('L'), j: find('R') }], line = (x, y, d) => { const l = [], [a, b] = STEP[d]; while (rows[y += b]?.[x += a]) l.push(x + ',' + y); return l; };
  // 目のある門：ふくろうの線・部屋 i から向き d に見える線
  const owls = rows.flatMap((l, y) => [...l].flatMap((t, x) => t === 'O' ? [{ sit: -1, l: line(x, y, x === 0 ? 0 : x === W - 1 ? 1 : y ? 2 : 3) }] : (x + y) % 2 && '><^v'.includes(t) ? [{ sit: gates.findIndex(g => g.x === x && g.y === y), l: line(x, y, '><^v'.indexOf(t)) }] : []));
  return { gates, pairs, owls, eye: gates.some(g => 'e4i5><^v'.includes(g.t)), sight: (i, d) => line(...xy(i), d), xy, at, cell: i => cells[i] || '.', start: find('S'), goal: find('G'), ball: find('o'), next: i => i === OUT ? out : next[i] };
}
/* その段の発見を知らない解き手：1 歩ごとに、覚え（memo）をかえる。だめな歩みは null
   e：{ who, from, to, other 相手の所, door 通る門の字, sink 石が沈むか, tilt つながった石が動いたか, held 相手が反対の石にいるので動かないか, was 高い門の上からか, far 柱をこえて降りたか, hop 門から門か, vault 生け垣をまたいだか, put 玉を置いた歩か・take 取った歩か, over 生け垣ごしか }。同時の 1 歩なら { joint, from, from2, to, to2 }
   目のある門：{ turn その場で向いたか, stare 見ていなければ閉まっている門を通ったか・pin それを止めているのは、ふくろうか, owl ふくろうの線の上の門が動いたか, still ふんだのに沈まない石か, woke 下がっていたふくろうが、上がって来たか }
   ひも：{ bare 体の重さだけなら閉まっている門を通ったか, ring ひもが同じ部屋を 2 度通っているか } */
const no = f => (m, e, b) => f(e, b) ? null : m;
const KNOW = {
  'よそ見をしない': no(e => e.turn), '閉まるはずの門は通らない': no(e => e.stare), 'ふくろうの見ている門は動かない': no(e => e.owl),
  '柱をこえて降りない': no(e => e.far), '門から門へは渡らない': no(e => e.hop), '上から石へは降りない': no(e => e.was && e.sink), '木の石が先': (m, e, b) => e.sink && !m ? b.cell(e.to) === 'B' ? '1' : null : m,
  '沈まない石は通らない': no(e => e.still), 'ふくろうを起こしなおさない': no(e => e.woke), 'ふくろうが止めた門は通らない': no(e => e.stare && e.pin), '自分の目が止めた門は通らない': no(e => e.stare && !e.pin), 'ひもは石をおさえない': no(e => e.bare), 'ひもをほどかない': (m, e) => e.ring ? '輪' : m ? null : m, 'かわりばんこに動く': no(e => e.joint),
  '星に着いたら出ない': no((e, b) => e.from === b.goal || e.from2 === b.goal), '遠くからおさえない': no(e => e.held), '生け垣をまたがない': no(e => e.vault),
  '生け垣ごしに置かない': no(e => e.put && e.over), '玉で丸い石をたたかない': no(e => e.put && e.sink), '門の上で玉を置かない': no(e => e.put && e.from >= NODE), '門の上で玉を取らない': no(e => e.take && e.from >= NODE),
};
// 形をたどる。grow(s, 足す) が、s の次の形を足す。返り値 { moves 動きの列（なければ null）, steps 歩数, first はじめの形（next[] で、つぎの形へたどれる）, seen 形の数, dead 星へも入口へも行けなくなった形の数 }
function spread(b, base, key, grow, know) {
  const all = new Map(), layers = [[]]; let won = null;
  const meet = t => { const k = key(t); let o = all.get(k); if (!o) all.set(k, o = { ...t, next: null, n: Infinity }); if (t.n < o.n) { Object.assign(o, { n: t.n, prev: t.prev, move: t.move }); (layers[t.n] ||= []).push(o); } return o; }, first = meet({ ...base, memo: '', n: 0, prev: null, move: null });
  for (let n = 0; n < layers.length; n++) for (const s of layers[n] || []) {
    if (s.next) continue; s.next = []; if (s.us.every(i => i === b.goal)) { won ||= s; continue; }
    grow(s, (t, cost, e, move) => { const memo = know ? KNOW[know](s.memo, e, b) : ''; if (memo != null) s.next.push(meet({ ...t, memo, n: s.n + cost, prev: s, move })); });
  }
  const moves = won && []; for (let s = won; s?.prev; s = s.prev) moves.unshift(s.move);
  // 行き止まり：うしろから、星か入口へ通じる形をたどる
  const ok = new Set([...all.values()].filter(s => s.us.every(i => i === b.goal) || s.us.some(i => i === b.start || i === OUT)));
  for (let grew = !know; grew;) { grew = false; for (const s of all.values()) if (!ok.has(s) && s.next?.some(t => ok.has(t))) { ok.add(s); grew = true; } }
  return { moves, steps: won?.n, first, seen: all.size, dead: all.size - ok.size };
}
/* 目のある門の庭（1 人用）。from：{ us, d 向き, marks 入れかわった印, open 開いている門, wait 見られていて沈まない石に、のっているか }。動き { to, d } 歩く・{ turn 向き } */
function peer(b, from, know) {
  const spots = b.gates.map(g => g.x + ',' + g.y), due = (g, marks) => /\d/.test(g.t) !== marks.includes(DOOR[g.t]), flip = (marks, u) => [...'魚木'].filter(m => marks.includes(m) !== (m === STONE[b.cell(u)])).join('');
  const watch = open => b.owls.filter(o => o.sit < 0 || !open[o.sit]).map(o => o.l), gazed = (u, open) => watch(open).some(l => l.includes(b.xy(u).join())), eyed = (u, open) => watch(open).flatMap(l => { const i = u === OUT ? -1 : l.indexOf(b.xy(u).join()); return i < 0 ? l : l.slice(0, i); });   // 開いた門の上のふくろうは、床の下／eyed：人が u にいる時に、ふくろうに見えている物
  // 1 つずつ動かして、動く物がなくなるまで（待っている石は、だれも見ていなければ沈む）
  const rest = s => {
    const u = s.us[0]; if (s.wait && !gazed(u, s.open)) return rest({ ...s, wait: false, marks: flip(s.marks, u) });
    const seen = [...(u === OUT ? [] : b.sight(u, s.d)), ...eyed(u, s.open)], open = b.gates.map((g, i) => seen.includes(spots[i]) ? s.open[i] : due(g, s.marks));
    return open.join() === s.open.join() ? s : rest({ ...s, open });
  };
  const base = rest(from || { us: [b.start], d: 2, marks: '', wait: false, open: b.gates.map(g => due(g, '')) });
  return spread(b, base, s => [s.us, s.us[0] === OUT ? '' : s.d, s.marks, s.wait, s.open, s.memo].join('|'), (s, add) => {
    const [u] = s.us, put = (t, cost, e, move) => { const n = rest(t); add(n, cost, { ...e, from: u, to: n.us[0], owl: n.open.some((o, i) => o !== s.open[i] && b.owls.some(o => o.l.includes(spots[i]))), woke: b.owls.some(o => o.sit >= 0 && s.open[o.sit] && !n.open[o.sit]) }, move); };
    if (u !== OUT) for (const d of [0, 1, 2, 3]) if (d !== s.d) put({ ...s, d }, 0, { turn: true }, { turn: d });
    for (const e of b.next(u)) if ((u === OUT || e.d === s.d) && (e.t === ' ' || s.open[e.g])) {
      const stone = 'AB'.includes(b.cell(e.to)), still = stone && gazed(e.to, s.open);   // ふくろうの線の上の石は、沈まない（前に立てるのは、石にのった自分だけ）
      put({ ...s, us: [e.to], d: e.d, marks: stone && !still ? flip(s.marks, e.to) : s.marks, wait: still }, e.to === OUT || (u === OUT && e.to === b.start) ? 0 : 1, { stare: e.g >= 0 && !due(b.gates[e.g], s.marks), pin: eyed(u, s.open).includes(spots[e.g]), still }, { to: e.to, d: e.d, from: u });
    }
  }, know);
}
/* 赤いひもの庭。from：{ us, r 部屋の列, last 輪にしたひもを持って同じ部屋にいる時、1 人で動ける人（1 人で遊ぶ時だけ） }。ひもは、足してから、行って帰る所（あ い あ）を消していく */
function twine(b, rope, from, know, same) {
  const trim = l => { for (let i = 0; i + 2 < l.length;) if (l[i] === l[i + 2]) { l.splice(i, 2); i = Math.max(0, i - 1); } else i++; return l; }, ring = r => r.length > 1 && r[0] === r.at(-1);
  const down = (t, l) => l.some(i => 'XY'.includes(b.cell(i)) && STONE[b.cell(i)] === DOOR[t]), open = (t, l) => t === ' ' || (t !== '#' && /\d/.test(t) !== down(t, l));
  return spread(b, from || { us: [b.start, b.start], r: [b.start], last: 0 }, s => [s.r, same && ring(s.r) ? s.last : '', s.memo].join('|'), (s, add) => {
    const ways = u => b.next(u).filter(e => e.to !== OUT && open(e.t, s.r)), [x, y] = s.us;
    const put = (r, last, cost, gates, e, move) => { if (r.length > rope + 1) return; const us = [r[0], r.at(-1)]; add({ us, r, last: ring(r) ? last : 0 }, cost, { ...e, bare: gates.some(t => open(t, s.r) !== open(t, s.us)), ring: new Set(r).size < r.length }, move); };
    s.us.forEach((u, who) => { if (!(same && ring(s.r) && who !== s.last)) for (const e of ways(u)) put(trim(who ? [...s.r, e.to] : [e.to, ...s.r]), who, 1, [e.t], { who, from: u, to: e.to }, { who, from: u, to: e.to, d: e.d }); });
    for (const e of ways(x)) for (const o of ways(y)) if (!same || e.d === o.d) put(trim([e.to, ...s.r, o.to]), s.last, 2, [e.t, o.t], { joint: true, from: x, from2: y, to: e.to, to2: o.to }, { both: [e.to, o.to], d: e.d });
  }, know);
}
/* 星まで行く。from：{ us, marks 入れかわった印, ball }／same：2 人が同時に動くのは、同じ向きだけ（1 人で遊ぶ時の、手つなぎと合図） */
export function search({ rows, gate, rope }, id, from, know, same) {
  const b = read(rows); if (b.eye) return peer(b, from, know); if (rope) return twine(b, rope, from, know, same);
  const base = from || { us: two(id) ? [b.start, b.start] : [b.start], marks: '', ball: b.ball }, set = (marks, m, on) => [...'魚木'].filter(k => k === m ? on : marks.includes(k)).join('');
  const lit = (m, us, ball, marks) => marks.includes(m) || [...us, ball].some(i => 'XY'.includes(b.cell(i)) && STONE[b.cell(i)] === m);
  const open = (t, g, s) => t === ' ' || (t !== '#' && /\d/.test(t) !== lit(DOOR[t], s.us, s.ball, s.marks));
  // 部屋 to の石が沈む時の、印
  const sinks = (s, to, yes) => { const c = to >= 0 && to < NODE ? b.cell(to) : '.'; if (!yes || !'AB'.includes(c)) return { sink: false, marks: s.marks }; return { sink: true, marks: set(s.marks, STONE[c], !s.marks.includes(STONE[c])) }; };
  return spread(b, base, s => [s.us, s.ball, s.marks, s.memo].join('|'), (s, add) => {
    const go = (us, ball, hit, cost, e, move) => {
      const on = i => ball === i || us.includes(i); let after = hit.marks; e.sink = hit.sink;
      for (const { i, j } of b.pairs) if (on(i) !== on(j)) after = set(after, '魚', on(j)); else if (on(i) && (e.to === i || e.to === j)) e.held = true;
      e.tilt = after !== hit.marks; add({ us, ball, marks: after }, cost, e, move);
    };
    s.us.forEach((u, who) => {
      const other = s.us[1 - who] ?? NONE, step = (to, e, move) => go(s.us.with(who, to), s.ball, sinks(s, to, s.ball !== to && other !== to), to < 0 || to >= NODE || (u === OUT && to === b.start) ? 0 : 1, { who, from: u, to, other, ...e }, { who, from: u, to, ...move });
      if (u < NODE) {
        for (const { to, t, d, g } of b.next(u)) if (open(t, g, s) && !(two(id) && to === OUT)) { if (g >= 0 && gate) step(NODE + g, {}, {}); else step(to, {}, { d }); }
        // 上がったままの、つながった石から、低い生け垣をまたぐ
        if ((b.cell(u) === 'L' && s.marks.includes('魚')) || (b.cell(u) === 'R' && !s.marks.includes('魚'))) for (const { to, t, d } of b.next(u)) if (t === '#' && to !== OUT) step(to, { vault: true }, { d });
      } else {
        const g = b.gates[u - NODE], up = !open(g.t, u - NODE, s); for (const to of g.sides) step(to, { was: up }, {});
        if (up) for (const post of g.ends) {
          for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const to = b.at(post[0] + i, post[1] + j); if (to !== OUT && !g.sides.includes(to)) step(to, { was: true, far: true }, { post }); }
          b.gates.forEach((o, k) => { if (o !== g && o.ends.some(e => e.join() === post.join())) step(NODE + k, { was: true, hop: true }, { post }); });
        }
      }
    });
    // 2 人が同時に 1 歩：門は、2 人とも、動く前の形。相手がいま立っている所へ入る動きは、どちらが先か決まらないので、数えない
    if (two(id) && !b.pairs.length) {
      const ways = u => b.next(u).filter(e => e.to !== OUT && open(e.t, e.g, s)), [x, y] = s.us;
      for (const e of ways(x)) for (const o of ways(y)) if ((!same || e.d === o.d) && e.to !== y && o.to !== x) go([e.to, o.to], s.ball, { sink: false, marks: s.marks }, 2, { joint: true, from: x, from2: y, to: e.to, to2: o.to }, { both: [e.to, o.to], d: e.d });
    }
    const [u] = s.us; if (s.ball === NONE || u === OUT) return;
    for (const { to, over } of u >= NODE ? b.gates[u - NODE].sides.map(to => ({ to })) : [{ to: u }, ...b.next(u).filter(e => e.t === '#' || open(e.t, e.g, s)).map(e => ({ to: e.to, over: e.t === '#' }))]) {
      if (to === OUT) continue;
      if (s.ball === to) go(s.us, HELD, sinks(s, to, false), 0, { who: 0, from: u, to, over, take: true }, { take: to }); else if (s.ball === HELD) go(s.us, to, sinks(s, to, to !== u), 0, { who: 0, from: u, to, over, put: true }, { put: to });
    }
  }, know);
}
const make = (rnd, { rows, gate, rope, part }, { id }) => { const { steps } = search({ rows, gate, rope }, id); return steps ? { rows, ...(gate && { gate }), ...(rope && { rope }), par: steps, ...(part && { part }) } : null; };
// いらない物：生け垣にかえても解ける門・ただの床にしても同じ歩数で解ける石・いなくても同じ歩数で解けるふくろう
function spare({ rows, gate, rope }, id) {
  const { steps } = search({ rows, gate, rope }, id), swap = (y, x, t) => search({ gate, rope, rows: rows.map((l, k) => k === y ? l.slice(0, x) + t + l.slice(x + 1) : l) }, id).steps; let n = 0;
  rows.forEach((l, y) => [...l].forEach((t, x) => { if (DOOR[t] && (x + y) % 2 ? swap(y, x, '#') || ('><^v'.includes(t) && swap(y, x, 'i') === steps) : t === 'O' ? swap(y, x, '#') === steps : STONE[t] && x % 2 && y % 2 && !'LR'.includes(t) && swap(y, x, '.') === steps) n++; })); return n;
}
function check(id, s, st) {
  const { know, part, gate, rope } = spec[id][s], r = search(st, id), f = field(st), none = [0, 0, 0, 0], other = rope ? haul(st, [f.start]) : f.eye ? gaze(st, f.start, 2, none, f.gates.reduce((n, e, i) => n | e.first << i, 0)) : plan(st, two(id) ? [f.start, f.start] : [f.start], none, f.ball), known = [know].flat().filter(k => k && search(st, id, null, k).moves), alone = two(id) ? search(st, id, null, null, true).steps : r.steps;   // alone：1 人で遊ぶ時の最少
  // 2 つの解き手で、解ける・歩数が同じ（規則のほうは、玉の出し入れ・門の間・外へ出るのも 1 手と数えるので、短くはならない）
  let at = f.start; const steps = other?.reduce((n, m) => { if (m.both) { at = m.both[0]; return n + m.both.filter(i => i < f.out).length; } if (f.eye) return n + (m.to < f.out); const from = at; if (m.who === 0) at = m.to; return n + (m.who != null && m.to < f.out && !(m.who === 0 && from === f.out && m.to === f.start)); }, 0) ?? 0;
  return {
    ok: !!r.moves && r.steps === st.par && alone === st.par && !!other && steps >= st.par && !known.length && !st.part === !part && st.gate === gate && st.rope === rope,
    values: { 最少の歩数: r.steps, 動き: r.moves?.length, 形: r.seen, 'その場ではじめからが要る形': r.dead, いらない物: spare(st, id), ...(know && { [`「${[know].flat().join('」「')}」だけでは`]: known.length ? `${known.join('・')}で解ける` : '解けない' }) },
  };
}

// ── 解く：見える物だけから、いまの形を読む ──
const model = (f, at) => at > f.out ? NODE + at - f.out - 1 : at === f.out ? OUT : at, world = (f, at) => at >= NODE ? f.out + 1 + at - NODE : at;
const seen = (a, p, others = []) => {
  const v = a.q.view(p), f = field(v2st(v)), us = [v.ride ? NODE + v.ride.i : model(f, room(p, f, a.me)), ...(v.doll != null ? [model(f, v.doll)] : others.map(o => model(f, room(p, f, o))))];
  if (v.rope) { const r = v.rope.end ? [...v.rope.path].reverse() : v.rope.path; return { v, f, us: [r[0], r.at(-1)], r, last: 0 }; }
  const marks = [...'魚木'].filter(m => v.marks.includes(m)).join(''); if (v.gaze) return { v, f, us, d: v.gaze.look ?? 2, marks, open: v.open, wait: v.gaze.stuck >= 0 };
  return { v, f, us, marks, ball: v.held ? HELD : v.ball ?? NONE };
};
const v2st = v => ({ rows: v.rows, gate: v.form || undefined, rope: v.rope?.max }), front = (p, f, u, d, k) => { const m = middle(p, f, world(f, u)), [c, r] = STEP[d]; return { x: m.x - c * k, z: m.z - r * k }; };   // front：部屋（門の間）u の中で、向き d へ k m 寄った所
// 動き m の行き先：部屋か門のまん中。庭の外なら、門の 1 歩そと
const spot = (p, f, m) => { if (m.to !== OUT) return middle(p, f, world(f, m.to)); const e = middle(p, f, m.from), [c, r] = STEP[m.d]; return { x: e.x - c * SIZE * 0.95, z: e.z - r * SIZE * 0.95 }; };
const over = (p, f, [x, y]) => corner(p, f, [x / 2 - 0.5, y / 2 - 0.5]), close = m => m.to >= NODE ? 0.15 : 0.3;
function carry(a, p, f, u, to, put) {
  const at = middle(p, f, to); a.go(beside(p, f, u, to), 0.15); if (!put) { a.act('玉を持つ'); return; } a.me.ry = Math.atan2(at.x - a.me.x, at.z - a.me.z); a.back('おく'); if (u > f.out) a.wait(0.4);                                             // 足もとの門が、上がりきるまで
}
// 向き d の門のほうへ寄って、そちらを向いて、合図する
function signal(a, p, f, u, d) { const [c, r] = STEP[d]; a.go(front(p, f, u, d, u >= NODE ? 0.28 : 0.6), 0.1); a.me.ry = Math.atan2(-c, -r); a.act('雪の人に合図する'); }
function solve(a, p) {
  a.go(middle(p, field(v2st(a.q.view(p))), read(a.q.view(p).rows).start), 0.3); if (a.q.view(p).gaze) a.wait(0.4); const { v, f, ...now } = seen(a, p), at = [...now.us]; let who = 0;
  const { moves } = search(v2st(v), p.id, now, null, true);
  if (v.gaze) { for (const m of moves) if (m.turn != null) face(a, m.turn); else { a.go(spot(p, f, m), 0.3); a.wait(0.4); } return; }
  const hand = on => { if (a.q.view(p).hand === !on) a.act(on ? '手をつなぐ' : '手をはなす'); };
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i], n = moves[i + 1];
    if (m.both) {                                                                     // 同時に：同じ所なら手をつないで、はなれていれば合図をしてから
      if (at[0] === at[1]) hand(true); else signal(a, p, f, at[who], m.d); const to = m.both[who]; a.go(spot(p, f, { to }), to >= NODE ? 0.15 : 0.3); [at[0], at[1]] = m.both; continue;
    }
    if (v.doll != null && at[0] === at[1] && n && n.who !== m.who && n.to === m.to) { hand(true); a.go(spot(p, f, m), close(m)); at.fill(m.to); i++; continue; }   // 2 人が続けて同じ所へ：手をつないで
    hand(false); if (m.take != null) carry(a, p, f, world(f, at[0]), m.take); else if (m.put != null) carry(a, p, f, world(f, at[0]), m.put, true); else {
      if (m.who !== who) { if (at[0] !== at[1]) a.act('雪の人とかわる'); who = m.who; } if (m.post) a.go(over(p, f, m.post), 0.2); a.go(spot(p, f, m), close(m)); at[who] = m.to;
    }
  }
}
// 2 人で：b は、a の言う所へ歩く
function duo(a, b, p) {
  const send = (to, stop = 0.3) => { b.send([{ to, stop }]); while (!b.idle) a.tick(); a.wait(0.4); }, gate = middle(p, field(v2st(a.q.view(p))), read(a.q.view(p).rows).start);
  if (near(b.me, gate) > 1) send(gate); a.go(gate, 0.3); a.wait(0.4); const { v, f, ...now } = seen(a, p, [b.me]);
  for (const m of search(v2st(v), p.id, now).moves) if (m.both) {                     // せーの：2 人とも、部屋のまん中から、いっしょに歩きだす
    const [x, y] = m.both.map(to => ({ to: spot(p, f, { to }), stop: to >= NODE ? 0.15 : 0.3 })); b.send([y]); a.go(x.to, x.stop); while (!b.idle) a.tick(); a.wait(0.9);   // 同時に書いた分が、どちらの画面でもそろうまで
  } else if (m.who) send(spot(p, f, m), close(m)); else { a.go(spot(p, f, m), close(m)); a.wait(0.4); }
}

// ── 考えないボット：いま行ける所から、でたらめに 1 歩 0.8 秒（10 回に 9 回は、すぐ引き返さない）。2 人用は 5 回に 1 回入れかわり、10 回に 1 回は 2 人いっしょに動く・玉をさわるのは 1.2 秒。120 歩ごとと、動けなくなった時に、はじめから ──
const graphs = new WeakMap();
function roam(st, rnd, id) {
  if (!graphs.has(st)) graphs.set(st, search(st, id).first); const first = graphs.get(st), pick = l => l[Math.floor(rnd() * l.length)], goal = read(st.rows).goal, pair = two(id); let s = first, last = null, turn = 0, since = 0, sec = 0, ops = 0;
  const reset = () => { s = first; last = null; since = 0; sec += 2; };
  for (; sec < 5400; ops++) {
    if (s.us.every(i => i === goal)) return { win: true, ops, sec }; if (since++ > 120) reset(); if (pair && rnd() < 0.2) { turn ^= 1; sec += 1.2; continue; }
    const both = pair && rnd() < 0.1; let l = s.next.filter(t => !pair || (t.us[1 - turn] === s.us[1 - turn]) !== both); if (!l.length) { if (pair) { turn ^= 1; sec += 0.4; } else reset(); continue; }
    const on = l.filter(t => t !== last); if (on.length && rnd() > 0.1) l = on; const to = pick(l); sec += to.ball === s.ball ? 0.8 : 1.2; last = s; s = to;
  }
  return { win: false, ops, sec };
}

// ── 文字での見え方 ──
const full = (t, n) => t + '　'.repeat(n - [...t].length), name = (i, w) => 'ABCDEF'[i % w] + (Math.floor(i / w) + 1);
const FORM = {
  null: '閉 閉じた鉄の門（人より高い格子）　開 開いた鉄の門（地面に沈んでいる）', slab: '閉 閉じた石の門（高さ 1.4 m の、厚い石の板）　開 開いた石の門（床にうまっていて、ふめる）',
  eye: '閉 閉じた鉄の門（人より高い格子。すきまから、むこうが見える）　開 開いた鉄の門（地面に沈んでいる）　目 門の上の石の目が、開いている　梟 石のふくろう（高い生け垣か、閉じた門の上にとまっている）'
};
// 門 i の名前：「B1 の南」（上か左の部屋から見て）
const gateName = (f, i) => { const e = f.gates[i], c = Math.floor(e.c), r = Math.floor(e.r); return c < 0 ? `A${r + 1} の西` : r < 0 ? `${name(c, f.g.w)} の北` : `${name(r * f.g.w + c, f.g.w)} の${e.upright ? '東' : '南'}`; };
const spotName = (f, at) => at > f.out ? `${gateName(f, gateOf(f, at))}の門の間` : name(at, f.g.w);
// 赤いひも：だれの手もとから、どこを通って、だれの手もとまで
function cordText(v, f) {
  const { path, end, max, tug } = v.rope, w = f.g.w, mate = v.doll != null ? '雪の人' : '仲間', [a, b] = end < 0 ? ['', ''] : ['（あなたの手もと）', `（${mate}の手もと）`], l = end === 1 ? [...path].reverse() : path, left = Math.max(0, max + 1 - path.length);
  const under = l.slice(1).flatMap((c, i) => { const g = f.gates.findIndex(e => e.sides.includes(c) && e.sides.includes(l[i])); return g >= 0 && !v.open[g] ? [g] : []; });
  return [l.length < 2 ? `${end < 0 ? `${name(path[0], w)} の床に、1 本の赤いひもが、まとめてある。両はしを、1 人ずつ持って歩く` : `あなたと${mate}は、1 本の赤いひもの両はしを持っている。ひもは、足もとにまとめてある`}（部屋 ${max} つぶんの長さ）` : `床の赤いひも：${l.map((c, i) => name(c, w) + (i ? i === l.length - 1 ? b : '' : a)).join(' → ')}。ひもの残り：${left ? `部屋 ${left} つぶん` : 'ない（ぴんと張っている）'}`,
    under.length ? `閉じた門の下のすきまを、ひもが通っている：${[...new Set(under)].map(g => gateName(f, g)).join('・')}の門` : '', tug ? 'ひもがぴんと張って、それより先へは行けなかった' : ''];
}
function text(v) {
  const f = field(v2st(v)), { w, h } = f.g; let n = 0;
  const mark = i => { const j = f.stones.findIndex(k => k.cell === i), k = f.stones[j]; return i === f.goal ? '★' : !k ? '・' : { round: '○●', hold: '□■', beam: '△▽' }[k.kind][+v.down[j]] + k.mark; };
  const look = v.gaze ? 'eye' : v.form || 'null', sit = i => f.owls.findIndex(o => o.gate === i), more = +f.owls.some(o => o.gate >= 0), side = v.gaze ? 3 + more : 2, lines = v.rows.map((l, y) => [...l].map((t, x) => {
    if (x % 2 && y % 2) return full(mark((y - 1) / 2 * w + (x - 1) / 2), 3 + more);
    const wide = x % 2 ? 3 + more : side, edge = !x || !y || x === w * 2 || y === h * 2; if (!(x % 2) && !(y % 2)) return '＋'.repeat(side); if (t === ' ') return full('', wide); if (t === 'O') return full(x % 2 ? '＃梟' : '梟', wide).replaceAll('　', '＃'); if (t === '#') return (edge ? '＃' : '＝').repeat(wide);
    const i = n++; return full((v.open[i] ? '開' : '閉') + f.gates[i].mark + (v.gaze?.eyes.includes(i) ? '目' : '') + (more && !v.open[i] && sit(i) >= 0 ? '梟' : ''), wide);
  }).join('')), { ride } = v, names = (l, f_) => l.map(f_).join('・');
  const shiver = v.gaze ? [...v.gaze.shake.map(i => gateName(f, i) + 'の門'), ...(v.gaze.stuck >= 0 ? [name(f.stones[v.gaze.stuck].cell, w) + ' の石'] : [])] : [], whose = o => f.owls.length < 2 ? '' : o.gate < 0 ? `${name(o.ray.find(e => e.cell != null).cell, w)} の${DIRS[o.d ^ 1]}の生け垣の上の` : `${gateName(f, o.gate)}の門の上の`;
  return [
    '　　' + '　'.repeat(side) + Array.from({ length: w }, (_, c) => full('ＡＢＣＤＥＦ'[c], 3 + more + side)).join(''), ...lines.map((l, y) => (y % 2 ? '１２３４５６'[(y - 1) / 2] : '　') + '　' + l),
    '★ 星の床　○ 床の丸い石　● 沈んだ丸い石　□ 床の角い石　■ 沈んだ角い石　△ 0.5 m の高さに出た石　▽ 低く沈んだ石　＃ 人より高い生け垣　＝ 0.6 m の低い生け垣', f.gates.length ? FORM[look].split('　').filter(t => !'目梟'.includes(t[0]) || lines.some(l => l.includes(t[0]))).join('　') : '', v.done ? '星に着いたので、門は全部開いた' : '',
    ...(v.gaze ? [v.gaze.look != null ? `あなたの体の向き：${DIRS[v.gaze.look]}` : '', v.gaze.eyes.length ? '' : '門の上の石の目は、みんな閉じている', shiver.length && !v.done ? `ガタガタふるえている：${shiver.join('・')}` : '', v.gaze.stir.length && !v.done ? `いましがた：${names(v.gaze.stir, i => gateName(f, i) + 'の門が、' + (v.open[i] ? '開いた' : '閉まった'))}` : '',
      ...f.owls.map((o, i) => { const n = v.gaze.beams[i]; if (n == null) return `${whose(o)}ふくろうは、門といっしょに床の下へ沈んでいて、見えない`; const l = o.ray.slice(0, n < 0 ? o.ray.length : n + 1).filter(e => e.cell != null); return `${whose(o)}ふくろうの目から、床に、まっすぐな光のすじ：${names(l, e => name(e.cell, w))}`; })] : []),
    ...(v.rope && !v.done ? cordText(v, f) : []),
    f.stones.some(k => k.kind === 'beam') ? '△ と ▽ は、印が同じ 2 つどうし、床のみぞでつながって見える' : '',
    ride ? `あなたの足もと：${gateName(f, ride.i)}の門${ride.up ? `の上（地面から 1.4 m。${ride.post ? 'はしの石の柱の上' : 'まん中'}）` : 'の間'}` : '',
    v.step ? 'あなたの足もと：高く出たままの石の上（地面から 0.5 m）' : '',
    v.rode != null ? `いましがた、${gateName(f, v.rode)}の門が、あなたをのせたまま、せり上がった` : '',
    v.marks.length ? `光っている印：${v.marks.join('・')}` : '', v.home != null ? `星の床の 2 つの灯り：${v.home > 1 ? '2 つとも' : v.home ? '1 つだけ' : 'どちらも'}${v.home ? 'ついている' : '消えている'}` : '', v.doll != null ? `雪の人：${spotName(f, v.doll)}${v.hand ? '（あなたと手をつないでいる）' : v.call ? '（両手を上げて、あなたを見ている）' : ''}` : '', v.ball != null ? `光る玉：${name(v.ball, w)}` : v.held ? `光る玉は手の中（いま置くと ${name(v.put, w)}${v.shut ? '。向いている方は、門が閉じていて、手がとどかない' : ''}）` : '',
  ].filter(Boolean).join('\n');
}
// 向き d のとなりの部屋へ（d がなければ足もとへ）、玉を置く。手がとどかなければ、そちらを向くだけ
const lay = d => (a, p) => {
  const { v, f } = seen(a, p), u = v.ride ? f.out + 1 + v.ride.i : room(p, f, a.me); if (u === f.out || a.q.back(a.me)?.label !== 'おく') return false;
  if (d == null) { a.go(middle(p, f, u), 0.2); a.back('おく'); return true; }
  const at = middle(p, f, u), k = v.ride ? 0.5 : 1, to = room(p, f, { x: at.x - STEP[d][0] * SIZE * k, z: at.z - STEP[d][1] * SIZE * k }); if (to === f.out || to === u) return false;
  a.go(beside(p, f, u, to), 0.15); a.me.ry = Math.atan2(middle(p, f, to).x - a.me.x, middle(p, f, to).z - a.me.z); a.tick(); if (a.q.view(p).put !== to) return false; carry(a, p, f, u, to, true); return true;
};
const WAYS = [['北西', -0.5, -0.5], ['北東', 0.5, -0.5], ['南西', -0.5, 0.5], ['南東', 0.5, 0.5]];
/* 部屋 to へ歩く。閉じた門の向こう・庭の外を回る道・とちゅうで石をふむ道なら、歩かない（道具が、解き方を先にやってしまわないように） */
const stroll = to => (a, p) => {
  const { v, f } = seen(a, p), { w, h } = f.g, stop = say => { throw Object.assign(new Error('行けない'), { say }); }, at = v.ride ? f.out + 1 + v.ride.i : room(p, f, a.me), prev = new Map([[at, null]]), way = [], mid = i => middle(p, f, i), side = (n, max) => n < 0 ? -0.5 : n > max ? 0.5 : 0;
  for (const i of prev.keys()) if (i === at || !f.stones.some(k => k.cell === i)) for (const e of f.next[i]) if (e.to !== f.out && !prev.has(e.to) && (e.gate < 0 || v.open[e.gate])) prev.set(e.to, { ...e, i });
  if (v.rope && at === f.out && to !== f.start) stop('まず、入口のある部屋から');
  if (v.rope && at !== f.out && to !== at) {
    const way1 = f.next[at].find(e => e.to === to); if (!way1) stop('ひもは、通った道に残る。どこを通るかを決めて、となりの部屋へ 1 つずつ'); if (way1.gate >= 0 && !v.open[way1.gate]) stop('そのとなりとの間の門は、閉じている');
    if (v.rope.end >= 0 && tow(v.rope.path, v.rope.end, to).length > v.rope.max + 1) stop('ひもがたりない。もう、ぴんと張っている');
  }
  if (!prev.has(to)) stop('そこまでは、つづけて歩けない（とちゅうに、閉じた門か、生け垣か、ふむと動く石がある。石のある部屋までなら、1 つずつ行ける）');
  for (let i = to; i !== at; i = prev.get(i).i) way.unshift(i); if (!way.length) way.push(to);
  if (at === f.out) { const { c, r } = prev.get(way[0]); a.go(corner(p, f, [c + side(c, w - 1), r + side(r, h - 1)]), 0.3, { avoid: f.next.slice(0, f.out).map((_, i) => [mid(i).x, mid(i).z, SIZE * 0.6]) }); }   // 庭の外からは、口の前まで、庭をよけて回る
  for (const i of way) a.go(mid(i), i > f.out ? 0.15 : 0.3); if (v.rope) a.wait(0.5); return true;   // ひも：いっしょに歩いた仲間のはしが、とどくまで
};
// 門の上にいる時：上を歩く・飛び降りる
function high({ rows, form, ride, open }) {
  const f = field({ rows, gate: form }), { w, h } = f.g, e = f.gates[ride.i], go = (at, stop, post) => (a, p) => { if (post) a.go(corner(p, f, post), 0.2); a.go(typeof at === 'number' ? middle(p, f, at) : corner(p, f, at), stop); };
  const dir = (c, r) => DIRS[Math.abs(c) > Math.abs(r) ? c > 0 ? 0 : 1 : r < 0 ? 2 : 3], id = (c, r) => c < 0 || r < 0 || c >= w || r >= h ? -1 : r * w + c, inner = ([c, r]) => c > 0 && r > 0 && c < w - 1 && r < h - 1;
  if (!ride.post) return [...e.posts.filter(inner).map(c => ({ name: `門の上を${dir(c[0] - e.c, c[1] - e.r)}のはしまで歩く`, act: go(c, 0.2) })), ...f.next[f.out + 1 + ride.i].map(({ to }) => ({ name: `${dir(to % w - e.c, Math.floor(to / w) - e.r)}へ降りる`, act: go(to, 0.3) }))];
  const [c, r] = ride.post; return [
    ...f.gates.flatMap((g, i) => !open[i] && g.posts.some(o => o.join() === ride.post.join()) ? [{ name: `${dir(g.c - c, g.r - r)}の閉じた門の上へ歩く`, act: go(f.out + 1 + i, 0.15) }] : []),
    ...WAYS.flatMap(([t, a, b]) => id(c + a, r + b) < 0 ? [] : [{ name: `${t}へ降りる`, act: go(id(c + a, r + b), 0.3) }]),
  ];
}
function acts(v) {
  const press = (label, f) => (a, p) => { f?.(a, p); if (a.q.aim(a.me)?.label !== label) return false; a.act(label); return true; }, f = field(v2st(v));
  return [
    ...(v.doll != null && v.inside ? v.call ? [{ name: '合図をやめる', act: press('合図をやめる') }] : v.hand == null ? [{ name: '雪の人とかわる', act: press('雪の人とかわる', (a, p) => { const { f, us: [u] } = seen(a, p); a.go(middle(p, f, world(f, u)), 0.12); }) }, ...v.calls.map(d => ({ name: `${DIRS[d]}を向いて、雪の人に合図する`, act: (a, p) => { const { f, us: [u] } = seen(a, p); signal(a, p, f, u, d); } }))]
      : [v.hand ? { name: '雪の人の手をはなす', act: press('手をはなす') } : { name: '雪の人と手をつなぐ', act: press('手をつなぐ') }] : []),
    ...(v.ride?.up ? [] : f.next.slice(0, f.out).map((_, i) => ({ name: `${name(i, f.g.w)} へ行く`, act: stroll(i) }))),
    ...(v.gaze?.look != null ? DIRS.map((t, d) => ({ name: `その場で${t}を向く`, act: a => { face(a, d); return true; } })) : []),
    ...(v.near ? [{ name: '玉を持つ', act: press('玉を持つ', (a, p) => { const { v, f } = seen(a, p); if (v.ball != null) a.go(beside(p, f, v.ride ? f.out + 1 + v.ride.i : room(p, f, a.me), v.ball), 0.15); }) }] : []),
    ...(v.held ? [...(v.ride ? [] : [{ name: '足もとに玉を置く', act: lay(null) }]), ...DIRS.flatMap((t, d) => !v.ride || f.gates[v.ride.i].upright === d < 2 ? [{ name: `${t}のとなりへ玉を置く`, act: lay(d) }] : [])] : []),
    ...(v.ride?.up ? high(v) : v.form ? f.gates.flatMap((_, i) => v.ride?.i !== i ? [{ name: `${gateName(f, i)}の門へ行く`, act: (a, p) => { a.go(middle(p, f, f.out + 1 + i), v.open[i] ? 0.15 : 0.9); } }] : []) : []),
  ];
}

export default {
  spec, make, check, solve, duo, text, acts, grid: v => field(v2st(v)).g,
  why: (v, [c, r], [x, z]) => { const t = v.rows[r * 2 + 1 + z][c * 2 + 1 + x]; return '#O'.includes(t) ? '生け垣がある' : t === ' ' ? '' : '門が閉じている'; },   // マス (c, r) から、向き (x, z) へ進めないわけ
  dumb: {
    でたらめ: (st, rnd, id) => roam(st, rnd, id),
    近道: (st, rnd, id, s) => { const r = [spec[id][s].know ?? []].flat().map(k => search(st, id, null, k)).find(r => r.moves); return r ? { win: true, ops: r.moves.length, sec: r.steps * 0.8 } : { win: false, ops: 0, sec: 0 }; },
  },
};
