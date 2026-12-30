/* もふもふ冒険 2：光の道（mirror）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   鏡は ／ か ＼ で、表でも裏でもはね返す。25〜27：氷づけの鏡は動かない。自分の鏡を何枚か、台に立てる（さわるたびに なし → ／ → ＼ → なし）。28・29：鏡は、さわると向きが変わる
   灯りをつけた時だけ、光が走る。珠を、点の数の順に（28・29 は、灯りの札の順に）全部ともせば解ける。ちがう珠に着いた光は、色をなくして、そのまま走りきる
     火がうつる庭（25。pick）：火は 1 つ。火のある所からだけ、光を出せる。光が、火のない灯ろうに着くと、そこで止まって、火がうつる（色をなくした光でも。前の所の火は消える）。盤の外へ出た時は、うつらない
       石の子：盤の中に立つ灯ろう。光は通りぬけられない。光を出すのは、向いているほうだけ
       手：火を持っていない人に光が当たっても、同じように止まって、手に火がうつる（出てすぐの 1.6 マスは当たらない）。手に火のある人は、立っているマスから、向いているほうへ光を出せる。火のない灯ろうへ、うつす事もできる。たき火の火でも同じ
     灯りが 2 つ（27）：いっしょに走り出す。1 つめは丸い珠、2 つめは四角い珠だけをともす。点の数は通し番号＝時間の順
     かけらの鏡（27）：1 つめの光が初めて着いた時、はねた分が 2 つめの光になる。もとの光は、まっすぐ行く。そのあとは素通し
     2 人用（28・29）：光はゆっくり。灯りは別々につける。札は、仲間がそばにいる時は 1 人に 1 枚ずつ（1 人なら両方）。光は、つけた人と、その灯りの前の人にだけ見える
     二人の珠（28）：2 本の光が、ほぼ同時（TOL マスぶん）に着いた時だけともる。1 本だけだと、半分ともって消え、光は色をなくす。足もとの点は、先の光が何マスぶん早かったか
     歯車の台の鏡（28）：光が走っている間も回せる（光は、着いた時の向きで曲がる）。ほかの鏡は、さわると光が消える
     丸い鏡（29）：光が通るたびに裏返る。光が全部おわって少したつと、置いた向きにもどる。札のとおりに走りきった灯りは、鏡をさわるまで、ともったまま
   盤：{ rows, lamps [[列, 行, 向き]…]（盤の 1 マス外）, dead★ 火のつかない灯ろう [列, 行, 向き], seat★ 石の子が立っていた所と、向いていた向き [列, 行, 向き], have★ 自分の鏡の数, first★ はじめから立っている分（台の形）, part★ かけらがいる, pick★ 火のない灯ろうがある（lamps の 1 つめが、はじめに火のある所）, orders★ 灯りごとの札（珠の字の列）,
         sol 答え { lamp★ さいごに光を出す灯ろうの番号（手から出す盤は -1）, hand★ 手から光を出す [列, 行, 向き], road★ 灯ろうごとの、そこに火がある時の次の台の形（手から出す盤では、光が自分に当たる形。運べない灯ろうは null）（3 つとも pick の盤だけ）, set 台の形（本体と同じ数）, turn 鏡のはじめの向き（x は、使わない鏡）, late 2 つめの灯りを、何マスぶん後で（負なら先に）つけるか, spin★ [回せる鏡の番号, 走りだしてから何マスめに回すか] } }
   rows の字：. 何もない・[ と ] 氷づけの鏡（／ と ＼）・/ と \ 回せる鏡・( と ) 丸い鏡・o 台・1〜6 丸い珠・a〜f 四角い珠（点の数）・A〜H 記号の珠・T 二人の珠
   本体：[鏡の向き（1 枚 1 ビット。1 が ＼）。pick の盤では、光を出した灯ろうの番号か、灯ろうの数（手に火）か、それより上（手から光を出したマスと向き。handOf）（回せる鏡は、ない。火のある所は fireOf）, 台の形（1 つ 1 けた。0 なし・1 ／・2 ＼・3 と 4 はかけら）, 1 つめの灯りをつけた時刻, 2 つめの時刻（q.clock。0 つけていない・1 走りきって、ともったまま）,
          光が走っている間に回した事 ×4（(鏡の番号＋1) × 1024 ＋ 走りだしてからの 0.1 秒の数。0 はなし）]
   光の形は、本体と時刻だけから決まるので、どの端末でも同じになる */
import { STEP, DIRS, gridAt, cellOf, near } from './adventure2-kit.js?v=5.00';

const SIZE = 2.2, REACH = 1.5, LONG = 90, AGAIN = 2, CATCH = 1.3, BURN = 19;                       // 1 マス（m）／手がとどく長さ／光の長さの上限（マス）／つけた灯りを、つけ直せるまでの秒（2 度押しよけ）／光が人に当たる近さ（m。灯ろうの前に立つ人の、うしろを通る光も当たる）／手の火がもつ秒（たき火と同じ。庭の中では、へらない）
export const EYES = ['a', 'b'], SYMBOL = { A: '魚', B: '山', C: '波', D: '渦', E: '木', F: '星', G: '滴', H: '目', T: '二人' }, TOL = 2, GAP = 10;   // TOL：二人の珠が、もう 1 本を待つ長さ（マス）／GAP：足もとの点の、いちばん多い数

const known = new WeakMap();
/* 盤の形：g マス目／things 鏡と台 { c, r, kind 'ice' 'turn' 'stand', i その種類の何番めか, way, moon }／turn・stands その一部／beads { c, r, name }
   base 台の形の 1 けたの数（かけらがある盤は 5）／speed 光の速さ（マス/秒）／hold 光がおわってから、珠と丸い鏡がもとにもどるまでの秒／gear 走っている間も回せる盤か */
export function field(st) {
  if (known.has(st)) return known.get(st); const n = { ice: 0, turn: 0, stand: 0 };
  const f = { g: { w: st.rows[0].length, h: st.rows.length, s: SIZE }, things: [], beads: [], base: st.part ? 5 : 3, speed: st.orders ? 2.5 : st.part || st.lamps[1] ? 4 : 6 };
  st.rows.forEach((l, r) => [...l].forEach((t, c) => {
    const k = '[]/\\()'.indexOf(t), kind = t === 'o' ? 'stand' : k > 1 ? 'turn' : 'ice';
    if (k >= 0 || t === 'o') f.things.push({ c, r, kind, i: n[kind]++, way: k < 0 ? -1 : k % 2, moon: k > 3 }); else if (t !== '.') f.beads.push({ c, r, name: t });
  }));
  f.turn = f.things.filter(m => m.kind === 'turn'); f.stands = f.things.filter(m => m.kind === 'stand'); f.moon = f.turn.some(m => m.moon); f.gear = !!st.orders && !f.moon;
  f.hold = f.moon ? 5 : 1; known.set(st, f); return f;
}
const on = (e, c, r) => e.c === c && e.r === r, digit = (f, set, i) => Math.floor(set / f.base ** i) % f.base;
/* 火がうつる庭で、光が出る所の番号 n ⇔ [列, 行, 向き]：灯ろうの番号／灯ろうの数 L は「手に火」（まだ出していない）／L + 1 + マス × 4 + 向き は、手から出した所 */
export const handOf = (st, [c, r, d]) => st.lamps.length + 1 + (r * st.rows[0].length + c) * 4 + d;
const sourceOf = (st, n) => { const w = st.rows[0].length, i = n - st.lamps.length - 1; return st.lamps[n] || [(i >> 2) % w, Math.floor((i >> 2) / w), i & 3]; };
export const inside = (st, [c, r]) => c >= 0 && r >= 0 && c < st.rows[0].length && r < st.rows.length;   // 盤の中か（盤の中の灯ろうは、石の子）
const lampOn = (st, c, r) => st.lamps.findIndex(e => e[0] === c && e[1] === r);
// things の、いまの向き：-1 なし・0 ／・1 ＼・2 と 3 はかけら
export const waysOf = (st, [bits, set]) => { const f = field(st); return f.things.map(m => m.kind === 'ice' ? m.way : m.kind === 'turn' ? bits >> m.i & 1 : digit(f, set,
  m.i) - 1); };

/* 光を走らせる。way 走りだす時の向き／from：灯りごとの、出る時（マスで数えた時刻。null はつけていない。pick の盤では、光が出る所 [列, 行, 向き]）／spins 走っている間に回した事 [{ i 回せる鏡の番号, t }]
   早い光から 1 マスずつ進める（同じ時は、1 つめが先）
   返り値 { roads, flips 丸い鏡が裏返った時 [{ t, m things の番号, k 灯り }], met 二人の珠に、色のある光が着いた時 [{ t, b beads の番号, k }], end 全部の光がおわる時, ok }
   road { k, at 出た所 [列, 行], t0 出た時, path 通ったマス [列, 行, 当たった鏡（なければ -1）], hits ともした珠 [{ i path の何番めか, t }],
          half 二人の珠に、先に着いた時 [{ i, t }], dull 色をなくした所（なければ -1）, ok } */
export function cast(st, way, from, spins = []) {
  const f = field(st), roads = [], flips = [], met = []; let lit = 0, all = false;
  const start = (k, c, r, d, t0) => { roads[k] = { k, at: [c, r], c, r, d, t0, path: [], hits: [], half: [], dull: -1, ok: false, stop: false, wait: null }; };
  const fade = (l, i) => { l.dull = i; l.hits = l.hits.filter(h => h.i < l.wait.i); l.half.push(l.wait); l.wait = null; l.ok = false; };   // 待っても、もう 1 本が来なかった
  if (st.pick) start(0, ...from, 0); else st.lamps.forEach(([c, r, d], k) => { if (from[k] != null) start(k, c, r, d, from[k]); });
  while (!all) {
    const l = roads.reduce((a, b) => !b.stop && (!a || b.t0 + b.path.length < a.t0 + a.path.length) ? b : a, null); if (!l) break;
    const t = l.t0 + l.path.length + 1; l.c += STEP[l.d][0]; l.r += STEP[l.d][1]; if (l.wait && t - l.wait.t > TOL) fade(l, l.path.length);
    const { c, r } = l, m = f.things.findIndex(e => on(e, c, r)), v = m < 0 ? -1 : way[m]; l.path.push([c, r, v < 0 ? -1 : m]);
    if (c < 0 || r < 0 || c >= f.g.w || r >= f.g.h || l.path.length > LONG) { l.stop = true; continue; }
    if (st.pick && (lampOn(st, c, r) >= 0 || on({ c: from[0], r: from[1] }, c, r))) { l.stop = true; continue; }   // 石の子か、光を出した人の所に着いた
    if (v > 1) { if (!roads[1]) start(1, c, r, l.d ^ v, t); continue; }
    if (v >= 0) {                                                                     // ／ は 東↔北・西↔南、＼ は 東↔南・西↔北
      const { i, kind, moon } = f.things[m], spun = flips.filter(e => e.m === m).length + (kind === 'turn' ? spins.filter(e => e.i === i && e.t <= t).length : 0);
      l.d ^= 2 + (v ^ spun % 2); if (moon) flips.push({ t, m, k: l.k }); continue;
    }
    const at = f.beads.findIndex(b => on(b, c, r)), b = f.beads[at], hit = { i: l.path.length - 1, t }, want = st.orders?.[l.k]; if (!b || l.dull >= 0) continue;
    if (b.name !== (want ? want[l.hits.length] : (l.k ? 'abcdef' : '123456')[lit])) { l.dull = hit.i; continue; } l.hits.push(hit);
    if (!want) { all = ++lit === f.beads.length; continue; } l.stop = l.ok = l.hits.length === want.length;   // 札のさいごの珠で止まる
    if (b.name === 'T') { const o = roads[1 - l.k]; met.push({ t, b: at, k: l.k }); if (o?.wait?.b === b && t - o.wait.t <= TOL) { o.half.push(o.wait); o.wait = null;
      } else l.wait = { ...hit, b }; }
  }
  for (const l of roads) if (l?.wait) fade(l, l.path.length - l.stop);
  return { roads, flips, met, end: roads.reduce((n, l) => Math.max(n, l.t0 + l.path.length), 0), ok: st.orders ? roads.filter(l => l.ok).length === 2 : all };
}
// 本体から、光が走りだした時の形：{ way 向き, from 灯りの出る時, spins, t0 走りだした時刻 }。灯りがついていなければ null
function launch(st, body) {
  const f = field(st), l = body.slice(2, 4), pace = f.speed / 10, t0 = Math.min(...l.filter(t => t > 1)); if (t0 === Infinity) return null;
    const spins = body.slice(4).filter(Boolean).map(e => ({ i: (e >> 10) - 1, t: (e & 1023) * pace }));
  return { t0, spins, way: waysOf(st, [spins.reduce((b, e) => b ^ 1 << e.i, body[0]), body[1]]), from: st.orders ? l.map(t => t > 1 ? (t - t0) * pace : null)
    : st.pick ? sourceOf(st, body[0]) : [0, 0] };
}
// その光を、さいごまで走らせた形 { ...launch, ...cast }
const whole = (st, body) => { const s = launch(st, body), r = s && cast(st, s.way, s.from, s.spins);
  return r && { ...s, ...r, ok: st.orders ? [0, 1].every(k => r.roads[k]?.ok || body[2 + k] === 1) : r.ok }; };
/* いまの光：whole と、t いまの時（マス）。光がおわって hold 秒たったら null
   2 人用は、片方の光が走っている間（丸い鏡の盤は、そのなごりがある間も）につけた灯りが、いっしょの 1 回になる */
function shine(st, body, now) {
  const f = field(st), run = whole(st, body), t = run && (now - run.t0) * f.speed / 10; return !run || t < 0 || t > run.end + f.hold * f.speed ? null : { ...run, t };
}
// 火がうつる盤で、run の光が着く灯ろうの番号（なければ -1）／いま火のある所（光が着くまでは、出た所。灯ろうの数か、それより上なら、だれかの手）
const lands = (st, run) => { const [c, r] = run.roads[0].path.at(-1); return lampOn(st, c, r); };
const fireOf = (st, body, now) => {
  const run = whole(st, body), k = run && (now - run.t0) * field(st).speed / 10 >= run.end ? lands(st, run) : -1; return k < 0 ? body[0] : k;
};
const shone = (p, q) => shine(p.st[p.v[0]], p.v.slice(2), q.now / 100), far = (l, t) => Math.max(0, Math.min(l.path.length, t - l.t0));
// 解けた時の本体（検査と、おまかせで解いた盤の絵にも使う）
export function answerOf(st) {
  const { turn, set, late, spin } = st.sol, pace = field(st).speed / 10, bits = [...turn].reduce((n, v, i) => v === '1' ? n | 1 << i : n, 0),
    at = d => 10 + Math.round(Math.max(0, d) / pace);
  return [st.pick ? st.sol.hand ? handOf(st, st.sol.hand) : st.sol.lamp : spin ? bits ^ 1 << spin[0] : bits, set, at(-late), st.lamps[1] && st.orders ? at(late) : 0, spin ? (spin[0] + 1) * 1024 + Math.round(spin[1] / pace) : 0, 0, 0, 0];
}
const cellAt = (p, st, c, r) => gridAt(p, field(st).g, c, r);
export const lampAt = (p, st, k) => cellAt(p, st, ...st.lamps[k]), deadAt = (p, st) => cellAt(p, st, ...st.dead);
// 自分の鏡の棚：1 つめの灯りの横（盤のまん中のがわ。そこに、となりの灯ろうがあれば、反対のがわ）
export const rackAt = (p, st) => {
  const { x, z } = lampAt(p, st, 0), side = st.lamps[0][2] < 2, to = n => side ? { x, z: z - n * 1.35 } : { x: x - n * 1.35, z }, n = Math.sign(side ? z - p.z : x - p.x) || 1;
  return to(st.lamps.some((_, k) => k && near(lampAt(p, st, k), to(n)) < 1.5) ? -n : n);
};
// 残っている [鏡, かけら] の数
const left = (st, set) => { const f = field(st), l = f.stands.map(m => digit(f, set, m.i)); return [(st.have || 0) - l.filter(v => v === 1 || v === 2).length,
  (st.part || 0) - l.filter(v => v > 2).length]; };
// 台に、もう 1 度さわった時の形：なし →（かけらの ／ → ＼ →）／ → ＼ → なし。残っていない物は、とばす
const after = (st, set, i) => { const v = digit(field(st), set, i), [a, b] = left(st, set); return v % 2 ? v + 1 : v === 2 ? 0 : v ? +(a > 0) : b ? 3 : +(a > 0); };
const label = (v, n) => !v ? n > 2 ? 'かけらを立てる' : '鏡を立てる' : !n ? 'はずす' : v === 4 ? '鏡に替える' : 'まわす';

/* i 番めの台に、さわった時の [ボタンの言葉, 新しい台の形]。鏡が 1 枚だけの盤では、もう立ててある鏡を、同じ向きのまま、ここへうつす。立てる物がなければ、形は変わらない */
const press = (st, set, i) => {
  const f = field(st), v = digit(f, set, i), n = after(st, set, i), one = !n && !v && st.have === 1 && f.stands.find(m => [1, 2].includes(digit(f, set, m.i))),
    at = f.base ** i;
  return one ? ['鏡をうつす', set + digit(f, set, one.i) * (at - f.base ** one.i)] : [label(v, n), set + (n - v) * at];
};
// この人が読める札か：仲間がそばにいる時は、先にいた人から順に 1 枚ずつ
const mine = (p, q, k) => { const l = q.alone(p) ? [] : q.others.filter(o => near(o, p) < p.r + 20); return !l.length || l.filter(o => o.first).length % 2 === k; };
// 手に火のある人が、光を出せるマス [列, 行]（盤の外・珠・立っている鏡・灯ろうの所なら null）
const footing = (p, st, set, me) => {
  const f = field(st), e = cellOf(p, f.g, me); if (!e) return null; const [c, r] = e, way = waysOf(st, [0, set]);
  return lampOn(st, c, r) >= 0 || f.beads.some(b => on(b, c, r)) || f.things.some((m, i) => on(m, c, r) && way[i] >= 0) ? null : e;
};
export const heading = ry => { const x = Math.sin(ry), z = Math.cos(ry); return Math.abs(x) > Math.abs(z) ? +(x > 0) : z > 0 ? 2 : 3; };   // 向いているほうの d
const face = (a, at) => { a.me.ry = Math.atan2(at.x - a.me.x, at.z - a.me.z); };
const DARK = [0, 0, 0, 0, 0, 0];                                                     // 灯りを消した時の、本体のうしろ 6 つ
// 丸い鏡の盤：灯りごとに、相手の光がなくても札のとおりに走りきったか（鏡をさわるまで、ともったまま残る）
const burning = (st, body, now) => {
  const f = field(st), run = f.moon && whole(st, body), t = run ? (now - run.t0) * f.speed / 10 : 0;
  return [0, 1].map(k => { const l = run && run.roads[k]; return body[2 + k] === 1 || !!l?.ok && t >= l.t0 + l.path.length && cast(st, run.way, k ? [null, 0] : [0,
    null]).roads[k].ok; });
};
// 火がうつった時の知らせ
const moved = (st, k) => inside(st, st.lamps[k]) ? '火が、石の子の手にうつった' : '火が、灯ろうにうつった';
// この人がさいごにした事 m が、本体に入っていなければ、足した本体（足せなければ null）
const redo = (m, v) => m.k != null ? v[2 + m.k] ? null : v.with(2 + m.k, m.t) : v.includes(m.e, 4) || !v.includes(0, 4) ? null : v.with(0, v[0] ^ 1 << m.i).with(v.indexOf(0,
  4), m.e);

export default {
  kind: 'mirror', undo: true, size: 8, timed: true, span: 8.6,
  max: (p, s, i) => { const f = field(p.st[s]); return i > 3 ? 16383 : [p.st[s].pick ? handOf(p.st[s], [f.g.w - 1, f.g.h - 1, 3]) : 2 ** f.turn.length - 1, f.base ** f.stands.length - 1, 16777215, 16777215][i]; },
  begin: (p, s) => [field(p.st[s]).turn.reduce((n, m) => n | m.way << m.i, 0), p.st[s].first || 0, ...DARK],
  judge: () => ({ ok: false }),                                                       // 光が走りおわった時に、step が決める
  /* mirrors 盤にある鏡 { c, r, way いまの向き, kind 'ice' 氷づけ・'turn' 回せる・'mine' 自分の・'part' かけら, moon 丸い, spun 足もとの、回った跡（どの灯りの光か。内がわから順） }／gear 鏡が、歯車の台にのっている
     stands 台 { c, r, set 物がのっているか, next さわると起きる事 }／left [残りの鏡, 残りのかけら]（台のない盤は null）／stuck 立てる物がなくて、がたがたした台の番号（-1 なし・-2 は、火のつかない灯ろう）／dead 火のつかない灯ろう／fire 火のある灯ろうの番号（火がうつる庭だけ。だれかの手にあれば -1。ほかは null）／hand この人の手に火がある時：光を出せるマス [列, 行] か []（火がなければ null）／seat 石の子が立っていた所
     beads { c, r, name, lit ともした灯りの番号, half 半分だけともっている, gap 二人の珠の足もとの点 { k 先に来た灯り, n 何マスぶん早いか }（なければ null） }／gone かけらが、まだない
     cards 灯りの札（見えなければ null。仲間の分で、白く見える時は []。点の盤は、いつも null）／done その灯りが、札のとおりに走りきったか
     lights 光ごとに { path 出た所と、通ったマス [列, 行, 鏡に当たったか], far 進んだ所, dull 色をなくした所（なければ -1）, pale 二人の珠を半分しかともせなかった所（なければ -1）, now 走っている（false なら残像）, late 何マスぶん遅れて出たか, hit この人に当たって止まった }。見えなければ null */
  view(p, s, body, see, q) {
    const st = p.st[s], f = field(st), over = s < p.v[0] || q.over(p), gone = !over && q.needs(p), o = over ? {} : p.own; if (over && !whole(st, body)?.ok) body = answerOf(st);
    const way = waysOf(st, body), run = over ? { ...whole(st, body), t: 999 } : shine(st, body, q.now / 100), old = !run && o.old, as = old && old.now.join() === way.join(),
      again = old && !as && cast(st, way, old.from).roads;
    const seen = run || (as ? old : null), marks = seen ? seen.flips.filter(e => e.t <= seen.t) : [], hot = run ? run.roads : [];
    const lights = [0, 1].map(k => {
      const l = (run || old)?.roads?.[k]; if (!l) return null; let n = 0;
      if (run) n = over || !p.co || see(EYES[k]) || o.mine?.[k] === body[2 + k] ? far(l, run.t) : 0;
      else { const b = again?.[k]?.path || [], i = as ? -1 : l.path.findIndex((e, i) => e[0] !== b[i]?.[0] || e[1] !== b[i][1]);
        n = Math.min(old.far[k] || 0, i < 0 ? LONG : i); }   // 残像は、いまの鏡でも同じ道の所まで
      const pale = l.half.find(h => !l.hits.some(e => e.i === h.i)), at = i => i >= 0 && n >= i + 1 ? i + 1 : -1;
      return n && { path: [[...l.at, 0], ...l.path.slice(0, Math.ceil(n)).map(([c, r, m]) => [c, r, +(m >= 0)])], far: n, dull: at(l.dull),
        pale: at(l.dull) >= 0 && pale ? pale.i + 1 : -1, now: !!run, late: l.t0, hit: !run && !!old.hit };
    });
    const by = b => hot.flatMap(l => l.hits.some(h => h.t <= run.t && on(b, ...l.path[h.i])) ? [l.k] : []),
      half = b => hot.some(l => l.half.some(h => run.t >= h.t && run.t <= h.t + TOL && on(b, ...l.path[h.i])));
    const gap = i => { const [a, b] = seen && !over ? seen.met.filter(e => e.b === i) : []; if (!b || a.t > seen.t) return null;
      const n = Math.min(GAP, Math.floor(Math.min(seen.t, b.t) - a.t + 0.01)); return n > TOL ? { k: a.k, n } : null; };
    const [a, b] = left(st, body[1]), fire = st.pick && (over ? body[0] : fireOf(st, body, q.now / 100));
    return {
      w: f.g.w, h: f.g.h, lamps: st.lamps, dead: st.dead || null, fire: !st.pick ? null : fire < st.lamps.length ? fire : -1, seat: st.seat || null,
        hand: st.pick && !over && q.me && q.torch > 0 ? footing(p, st, body[1], q.me) || [] : null, gear: f.gear, lights: lights.map(l => l || null), over, gone, stuck: o.stuck ? o.stuck.i : -1,
        left: st.have ? [a, gone ? 0 : b] : null,
      mirrors: f.things.flatMap((m, i) => { const spun = marks.filter(e => e.m === i).map(e => e.k);
        return way[i] < 0 ? [] : [{ c: m.c, r: m.r, way: way[i] % 2 ^ (run ? spun.length % 2 : 0), kind: m.kind !== 'stand' ? m.kind : way[i] > 1 ? 'part' : 'mine',
          moon: m.moon, spun }]; }),
      stands: f.stands.map(m => ({ c: m.c, r: m.r, set: digit(f, body[1], m.i) > 0, next: press(st, body[1], m.i)[0] })),
      beads: f.beads.map((b, i) => { const l = by(b), twin = b.name === 'T'; return { ...b, lit: twin && l.length < 2 ? [] : l, half: twin && l.length < 2 && half(b),
        gap: twin ? gap(i) : null }; }),
      cards: [0, 1].map(k => st.orders && (over || see(EYES[k])) ? over || mine(p, q, k) ? [...st.orders[k]].map(b => SYMBOL[b]) : [] : null),
      done: burning(st, body, q.now / 100),
    };
  },
  // 顔の向いているほうの物：灯り・鏡・台
  aim(p, q, me) {
    const st = p.st[p.v[0]], f = field(st), body = p.v.slice(2), set = body[1], bits = st.pick ? fireOf(st, body, q.now / 100) : body[0], front = { x: me.x + Math.sin(me.ry) * 0.6, z: me.z + Math.cos(me.ry) * 0.6 },
      run = shone(p, q), going = run && run.t < run.end;
    let best = null, d = 9; const add = (at, max, label, run) => { const e = near(at, front); if (near(at, me) < max && e < d) { d = e; best = { label, at, run }; } };
    // 灯りは、もどす手に数えない。火がうつる光だけは、数える（鏡と火が、1 度にもどらないように）
    const light = (to, t, k) => { (p.own.mine ||= [])[k] = t; p.own.mark = { t, set, bits, k };
      if (q.write(p, to) && !(st.pick && lands(st, whole(st, to)) >= 0)) p.hist.pop(); };
    st.lamps.forEach((_, k) => {
      if (st.pick && k !== bits) {                                                    // 火のない灯ろうは、手に火がある時だけ、さわれる
        if (q.torch > 0) add(lampAt(p, st, k), 2, '火をうつす', () => { if (q.write(p, [k, set, ...DARK])) { q.torch = 0; q.tell('fire', p, { say: moved(st, k) }); } }); return;
      }
      const used = run && (!st.orders || run.roads[k]), young = used && going && (!st.orders || run.t - run.roads[k].t0 < AGAIN * f.speed); if (young) return;
      add(lampAt(p, st, k), 2, st.pick ? '光を出す' : used && going ? 'つけ直す' : '灯りをつける', () => {
        const t = Math.max(2, q.clock); if (st.pick) { light([k, set, t, 0, 0, 0, 0, 0], t, 0); return; }
        if (run && !used && (going || f.moon)) { light(body.with(2 + k, t), t, k); return; }   // もう 1 本と、いっしょの 1 回になる
        const o = 1 - k; light([bits, set, ...DARK].with(2 + k, t).with(2 + o, +burning(st, body, q.now / 100)[o]), t, k);
      });
    });
    if (st.dead) add(deadAt(p, st), 2, '灯りをつける', () => { p.own.stuck = { i: -2, t: 1 }; q.tell('tone', p, { pitch: 0 }); });
    const turn = (bits, set) => { if (q.write(p, [bits, set, ...DARK])) q.tell('roll', p); };   // 鏡が動くと、光は消える
    for (const m of f.turn) add(cellAt(p, st, m.c, m.r), REACH, 'まわす', () => {
      const spin = v => { const i = v.indexOf(0, 4), t = q.clock - launch(st, v).t0; return i < 0 || t < 0 || t > 1023 ? null : v.with(0, v[0] ^ 1 << m.i).with(i,
        (m.i + 1) * 1024 + t); }, to = f.gear && going && spin(body); if (!to) { turn(bits ^ 1 << m.i, set); return; }
      p.own.mark = { t: q.clock, set, i: m.i, e: to[body.indexOf(0, 4)] }; if (q.write(p, to)) q.tell('roll', p);
    });
    for (const m of f.stands) {
      const [name, to] = press(st, set, m.i); add(cellAt(p, st, m.c, m.r), REACH, name, () => { if (to !== set) turn(bits, to); else { p.own.stuck = { i: m.i, t: 1 };
        q.tell('tone', p, { pitch: 0 }); } });
    }
    const spot = !best && st.pick && q.torch > 0 && !going && footing(p, st, set, me);   // 手の火から、光を出す。輪は、となりのマスに出る
    if (spot) {
      const [c, r] = spot, d = heading(me.ry);
      best = { label: '光を出す', at: cellAt(p, st, c + STEP[d][0], r + STEP[d][1]), run() { const t = Math.max(2, q.clock); p.own.hand = true; light([handOf(st, [c, r, d]), set, t, 0, 0, 0, 0, 0], t, 0); } };
    }
    return best;
  },
  walls(p) {
    const st = p.st[p.v[0]], f = field(st), posts = (l, wide) => l.map(([c, r]) => { const { x, z } = cellAt(p, st, c, r); return [x, z, wide];
      }), at = l => l.map(e => [e.c, e.r]);
    return [...posts(at(f.things), 0.3), ...posts(at(f.beads), 0.36), ...(st.dead ? [...st.lamps, st.dead] : st.lamps).flatMap(e => posts([e], st.pick && !inside(st, e) ? 0.65 : 0.45)), ...(st.have ? [rackAt(p, st)].map(({ x,
      z }) => [x, z, 0.45]) : [])];
  },
  /* own：mine この人がつけた時刻／mark この人がさいごにした事 { t, set, k 灯り・bits か、i 回した鏡・e }／stuck { i, t } 立てられなかった台と、ゆれる残りの秒
     hand 庭の火を、この人が手に持っているか
     old 前の光 { ...whole, now さいごの鏡の向き, t, far この人に見えた所まで } */
  step(p, q, { dt, me }) {
    const o = p.own, st = p.st[p.v[0]], f = field(st), body = p.v.slice(2), run = shone(p, q), { mark } = o; if (o.stuck && (o.stuck.t -= dt) <= 0) o.stuck = null;
    // 2 人が同時にさわって、知らせがすれちがった時は、自分の分を書き足す
    if (mark && st.orders && q.clock - mark.t < 15 && mark.set === body[1] && (f.gear || mark.bits === body[0])) { const to = (mark.k != null || run) && redo(mark, body);
      if (to) { o.mark = null; if (q.write(p, to)) p.hist.pop(); return; } }
    if (st.pick && o.hand) {                                                          // 灯ろうへうつった・もどした時は、手の火が消える。庭の外で消えた火は、はじめの灯ろうへもどる
      const away = fireOf(st, body, q.now / 100) < st.lamps.length;
      if (away || !(q.torch > 0)) { o.hand = false; q.torch = 0; if (!away && q.write(p, [0, body[1], ...DARK])) p.hist.pop(); return; }
    }
    if (!run) return;
    const goal = st.pick ? lands(st, run) : -1, carry = goal >= 0 && goal !== body[0];  // carry：火を運ぶ光（珠の順が合わなくても、だめだったとは言わない）
    const was = o.old?.t0 === run.t0 ? o.old : { t: 0, far: [] };
    run.roads.forEach((l, k) => {
      if (p.co && !q.sees(p, EYES[k]) && o.mine?.[k] !== body[2 + k]) return; was.far[k] = far(l, run.t); const at = (t, say) => { if (was.t < t && run.t >= t) say(); };
      l.hits.forEach((h, j) => at(h.t, () => q.tell('tone', p, { pitch: 1 + (st.orders ? j : '123456abcdef'.indexOf(f.beads.find(b => on(b, ...l.path[h.i])).name) % 6) })));
        if (l.dull >= 0 && !carry) at(l.t0 + l.dull + 1, () => q.tell('bad', p));
      if (carry && !run.ok) at(run.end, () => q.tell('fire', p, { say: moved(st, goal) }));
    });
    o.old = { ...run, now: waysOf(st, body), far: was.far };
    if (st.pick && run.t < run.end && !(q.torch > 0) && !q.load) {                    // 火を持っていない人に当たると、光は止まって、手に火がうつる（持っている道具は、足もとに落とす）
      const [l] = run.roads, n = far(l, run.t), i = Math.floor(n), a = cellAt(p, st, ...(i ? l.path[i - 1] : l.at)), b = cellAt(p, st, ...l.path[i]), k = n - i;
      if (n > 1.6 && near({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, me) < CATCH && q.write(p, [st.lamps.length, body[1], ...DARK])) {
        if (q.hold >= 0) q.putDown(me); q.torch = q.full = BURN; o.hand = o.old.hit = true; p.hist.pop(); if (goal < 0) p.hist.push([body[0], body[1], ...DARK]);
        q.tell('fire', p, { say: '光が、あなたに当たって止まった。手に、火がともった' }); return;
      }
    }
    if (run.ok && run.t >= run.end + 0.6 * f.speed) q.win(p);
  },
  // 庭の中では、手の火はへらない
  flames: (p, q) => p.st[p.v[0]].pick && q.me && q.torch > 0 && near(p, q.me) < p.r + 2 ? [{ x: q.me.x, z: q.me.z, time: BURN }] : [],
  // 灯りの前（盤の外がわ）
  eyes: (p, s) => p.co ? p.st[s].lamps.map(([c, r, d], k) => ({ key: EYES[k], ...cellAt(p, p.st[s], c - STEP[d][0] * 0.8, r - STEP[d][1] * 0.8) })) : [],
  // 台（いらない物を、先にはずす）→ 鏡 → 灯りと、走っている間に回す鏡を、時の順に
  answer(p, s, body, q) {
    const st = p.st[s], f = field(st), [bits, set] = body, { sol } = st;
    const fire = st.pick && fireOf(st, body, q.now / 100), hot = st.pick && q.torch > 0, goal = !st.pick || hot ? sol.set : sol.road[fire];
    if (st.pick && !hot && goal == null) return { at: p.reset, label: 'はじめから' };   // 火が、仲間の手にあるか、運べない所にある
    if (hot && !sol.hand) return { at: lampAt(p, st, sol.lamp), label: '火をうつす' };
    const off = f.stands.filter(m => digit(f, set, m.i) !== digit(f, goal, m.i)), m = off.find(m => digit(f,
      set, m.i)) || off[0];
    if (m) return { at: cellAt(p, st, m.c, m.r), label: press(st, set, m.i)[0] };
    if (st.pick) {
      const [c, r, d] = hot ? sol.hand : st.lamps[fire], at = cellAt(p, st, c, r), [x, z] = STEP[d], to = hot ? { x: at.x - x, z: at.z - z } : at;   // 灯ろうは、出口の前に立ってさわる
      const say = sol.hand && (hot ? `光る輪に立って、${DIRS[d]}を向いて「光を出す」` : '光る輪の灯ろうの、すぐ前に立ったまま「光を出す」');
      return { at, label: '光を出す', ...say && { say }, act: (a, p) => { if (hot) a.go(at, 0.3); else if (sol.hand) a.go({ x: at.x - x * 1.4, z: at.z - z * 1.4 }, 0.3); else if (near(at, a.me) > 1.2) a.go(at, 1.2);
        face(a, to); a.act('光を出す'); do a.tick(); while (p.v[0] === s && shone(p, a.q)); } };
    }
    const run = shone(p, q), idle = (a, p) => { while (p.v[0] === s && shone(p, a.q)) a.tick();
      }, e = f.turn.find(m => sol.turn[m.i] !== 'x' && +sol.turn[m.i] !== (bits >> m.i & 1)), first = sol.late < 0 ? 1 : 0;
    const steps = [{ t: 0, k: first }, ...(st.orders ? [{ t: Math.abs(sol.late), k: 1 - first }] : []), ...(sol.spin ? [{ t: sol.spin[1], i: sol.spin[0] }] : [])].sort((a,
      b) => a.t - b.t);
    if (e && !(run && f.gear)) return { at: cellAt(p, st, e.c, e.r), label: 'まわす' };
    const next = run ? steps.find(e => e.i != null ? !run.spins.length : !run.roads[e.k]) : steps[0];
      if (!next || next === steps[0] && run) return { at: lampAt(p, st, first), label: '灯りをつける', act: idle };
    const turn = next.i != null && f.turn[next.i], at = turn ? cellAt(p, st, turn.c, turn.r) : lampAt(p, st, next.k), name = turn ? 'まわす' : '灯りをつける';
    return { at, label: name, act: (a, p) => {
      if (near(at, a.me) > 1.2) a.go(at, 1.2); for (let r; next !== steps[0] && p.v[0] === s && (r = shone(p, a.q)) && r.t < next.t;) a.tick();
        face(a, at); a.act(name);
    } };
  },
  hints: {
    1: '灯りをつけて、光が行った所を、さいごまで見てみよう',
    25: ['光が、さいごに着いた物は、何だった？ そこは、どう変わった？', '鏡がなくても、珠が点の順にならんでいる道は、どこから始まる？',
      '珠の道を、うしろ向きにずっとたどると、どこに着く？ その道の上に、火を受けとれる物は、いない？', '石の子がいた所は、からっぽ。火を受けとれるのは、石の物だけかな？ 石の子とちがって、あなたは、好きな所に立てる'],
    26: '灯りの光が通らない珠は、どんな道にのっている？ 鏡を 1 枚はずすと、どの珠の順が変わる？',
    27: 'かけらから出た光は、どちらまわり？ 2 本の光を、いっしょに指で進めてみよう',
    28: '二人の珠の足もとの点は、何を数えている？ 同じ鏡を、2 本の光が、ちがう向きで使いたい時は？',
    29: '丸い鏡の足もとの跡は、だれが、どの順に通った跡？ 鏡ごとに、何番めかを数えてみよう',
  },
};
