/* もふもふ冒険 2：光の道（mirror）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md、盤の形は adventure2-k-mirror.js の頭
   段ごとの「発見」は need の名前で書く。前の段までの考えだけの解き方（SHORT）では 1 つも解けない盤だけを残す */
import { near } from './walk.mjs';
import { STEP, gridAt } from '../../apps/gallery/adventure2-kit.js';
import { field, cast, waysOf, answerOf, handOf, EYES, SYMBOL, TOL, GAP } from '../../apps/gallery/adventure2-k-mirror.js?v=5.00';

const NAMES = '123456abcdefABCDEFGHT', TWIN = 20, HUNT = 5, FAR = 40;                 // 珠の字／二人の珠の番号／1 回の make で探す秒／ためす、灯りをつける時の差（マス）
const int = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (rnd, l) => l[Math.floor(rnd() * l.length)], range = n => [...Array(n).keys()];
const shuffle = (rnd, l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const count = l => { const m = new Map(); l.forEach(c => m.set(c, (m.get(c) || 0) + 1)); return m; };

// ── 作るほう：マスの番号と数だけの、速い形 ──
/* bd：{ w, h, cell（-1 何もない・0〜 鏡か台の番号・100〜 珠）, moon（番号ごとに 0 か 1）, base はじめの向き（台は -1）, stands 台の番号, turn 回せる鏡の番号, lamps, pick★ 火は 1 つで、光が着いた灯ろうへうつる（灯ろうを 1 つに決めた形は via）, stop 光が止まるマス（盤の中の灯ろうと、手から光を出した所）, seat★ 石の子が立っていた所, orders★ 珠の番号の列, beads 珠の数, have, part, first★ はじめから立っている物 [[番号, 向き]…] }
   光を走らせる。way 向き（-1 なし・0 ／・1 ＼・2 と 3 かけら）／from 灯りごとの出る時（null はつけない）／loose 二人の珠も、1 本でともる／spin { m, t }：t の時に、鏡 m を回す
   返り値 { roads: [{ cells 通ったマス, dirs 出た向き, at 珠が cells の何番めか, got, t0, out 出た所 }], next ともした数, ok } */
function run(bd, way, from = [0, 0], loose = false, spin = null) {
  const { w, h, cell, moon, orders } = bd, flip = new Uint8Array(way.length), roads = []; let next = 0, done = false;
  const add = (k, c, r, d, t0) => { roads[k] = { k, c, r, d, t0, cells: [], dirs: [], at: [], got: 0, dead: false, end: false, ok: false, wait: -9, spot: -1 }; };
  bd.lamps.forEach(([c, r, d], k) => { if (from[k] != null) add(k, c, r, d, from[k]); });
  while (!done) {
    let l = null; for (const e of roads) if (e && !e.end && (!l || e.t0 + e.cells.length < l.t0 + l.cells.length)) l = e; if (!l) break;
    const t = l.t0 + l.cells.length + 1; l.c += STEP[l.d][0]; l.r += STEP[l.d][1]; if (l.wait >= 0 && t - l.wait > TOL) { l.wait = -9; l.dead = true; l.got = 0; }
    if (l.c < 0 || l.r < 0 || l.c >= w || l.r >= h || l.cells.length > 89) { l.end = true; l.out = [l.c, l.r, l.d]; continue; }
    const at = l.r * w + l.c, e = cell[at]; if (bd.stop.includes(at)) { l.end = true; l.out = [l.c, l.r, l.d]; continue; } if (e >= 0 && e < 100 && way[e] >= 0) { if (way[e] > 1) { if (!roads[1]) add(1, l.c, l.r, l.d ^ way[e], t);
      } else l.d ^= 2 + (way[e] ^ flip[e] & 1 ^ (spin && spin.m === e && spin.t <= t ? 1 : 0)); if (moon[e]) flip[e]++; }
    l.cells.push(at); l.dirs.push(l.d); if (e < 100 || l.dead) continue; const b = e - 100, want = orders?.[l.k];
    if (b !== (want ? want[l.got] : next + l.k * 6)) { l.dead = true; continue; } l.got++; l.at.push(l.cells.length - 1); if (!want) { done = ++next === bd.beads; continue; }
    if (b === TWIN && !loose) { const o = roads[1 - l.k]; if (o && o.wait >= 0 && o.spot === at && t - o.wait <= TOL) { o.wait = -9; o.ok = o.end; } else { l.wait = t;
      l.spot = at; } } if (l.got === want.length) { l.end = true; l.ok = l.wait < 0; }
  }
  return { roads, next, ok: orders ? roads.filter(l => l?.ok).length === 2 : done };
}
// 台に、have 枚まで立てた形（part なら、かけらも 1 つ）を全部。f(way, 置いた物 [[番号, 向き]…]) が true を返したら、おわり
function each(bd, have, f, part = bd.part) {
  const way = [...bd.base], put = [], go = (from, n) => { if (f(way, put)) return true; if (n) for (let i = from; i < bd.stands.length; i++) { const m = bd.stands[i];
    if (way[m] < 0) for (const v of [0, 1]) {
    way[m] = v; put.push([m, v]); const r = go(i + 1, n - 1); put.pop(); way[m] = -1; if (r) return true; } } return false; };
  if (!part) return go(0, have); for (const m of bd.stands) for (const v of [2, 3]) { way[m] = v; put.push([m, v]); const r = go(0, have); put.pop(); way[m] = -1;
    if (r) return true; } return false;
}
const hit = (bd, roads) => new Set(roads.flatMap(l => l ? l.cells : []).map(c => bd.cell[c]).filter(e => e >= 0 && e < 100)), late = d => [Math.max(0, -d), Math.max(0, d)],
  one = k => k ? [null, 0] : [0, null];   // late(d)：2 つめを、d マスぶん後でつける／one(k)：1 本だけつける
const via = (bd, k) => ({ ...bd, pick: 0, lamps: [bd.lamps[k]] });                   // 灯ろう k に火がある形
const from = (bd, hand) => ({ ...bd, pick: 0, lamps: [hand], stop: [...bd.stop, hand[1] * bd.w + hand[0]] });   // 手の火から、光を出す形
// 手から光を出す答えを全部 { way, put, hand [列, 行, 向き] }
const byHand = bd => {
  const out = []; each(bd, bd.have, (way, put) => { for (const e of bd.cell.keys()) if (bd.cell[e] < 0 && !bd.stop.includes(e) || bd.cell[e] < 100 && way[bd.cell[e]] < 0) for (const d of [0, 1, 2, 3]) {
    const hand = [e % bd.w, Math.floor(e / bd.w), d], r = run(from(bd, hand), way); if (r.ok && put.every(([m]) => hit(bd, r.roads).has(m))) out.push({ way: [...way], put: [...put], hand }); } return false; }); return out;
};
// 2 つめをつける時の差のうち、うまくいく物の列
const chances = (bd, way) => range(FAR * 2 + 1).map(d => d - FAR).filter(d => run(bd, way, late(d)).ok);
/* 答えを全部（cap 個まで）：{ way, put★, when★ 灯りの差の列, lamp★ 火をつける灯ろう }。立てた物が全部、光に当たる形だけ／2 人用は、使わない鏡の向きがちがうだけの物を、1 つに数える */
function solve(bd, cap = 9, have = bd.have, part = bd.part) {
  if (bd.pick) return bd.lamps.flatMap((_, k) => solve(via(bd, k), cap, have, part).map(e => ({ ...e, lamp: k }))).slice(0, cap);
  const out = []; if (!bd.orders) { each(bd, have, (way, put) => { const r = run(bd, way); if (r.ok) { const on = hit(bd, r.roads);
    if (put.every(([m]) => on.has(m))) out.push({ way: [...way], put: [...put] }); } return out.length >= cap; }, part); return out; }
  const seen = new Set(), way = [...bd.base], l = bd.turn;
  for (let x = 0; x < 1 << l.length && out.length < cap; x++) {
    l.forEach((m, i) => { way[m] = x >> i & 1; }); if (!l.some(m => bd.moon[m]) && [0, 1].some(k => !run(bd, way, one(k), true).roads[k].ok)) continue;   // 丸い鏡がなければ、1 本ずつ見て、だめな形を先にのぞく
    const when = chances(bd, way); if (!when.length) continue; const on = hit(bd, run(bd, way, late(when[0])).roads), w = way.map((v, i) => on.has(i) ? v : -1), key = w.join();
      if (!seen.has(key)) { seen.add(key); out.push({ way: w, when }); }
  }
  return out;
}
/* 走っている間に 1 回だけ鏡を回す答えを全部（cap 個まで）：{ way 走りだす時の向き, m 回す鏡, times [灯りの差, 走りだしてから何マスめに回すか]… }
   1 本ずつ、回す時を変えて走らせて、二人の珠に着く時がそろう組を拾う */
function spins(bd, cap = 9) {
  const out = new Map(), way = [...bd.base], l = bd.turn, LAST = 45, own = range(LAST + 2).map(u => u - 1);
  for (let x = 0; x < 1 << l.length && out.size < cap; x++) for (const m of l) {
    l.forEach((e, i) => { way[e] = x >> i & 1; }); const good = [0, 1].map(k => new Map(own.flatMap(u => { const e = run(bd, way, one(k), true, { m, t: u }).roads[k];
      return e.ok ? [[u, e.at[bd.orders[k].indexOf(TWIN)] + 1]] : []; })));
    if (good.some(g => !g.size)) continue;
    for (let d = -FAR; d <= FAR; d++) for (const [u, t] of good[0]) { const v = good[1].get(Math.max(-1, Math.min(LAST, u - d)));
      if (v == null || Math.abs(t - v - d) > TOL) continue; const at = u + Math.max(0, -d), r = run(bd, way, late(d), false, { m, t: at }); if (!r.ok) continue;
      const on = hit(bd, r.roads), w = way.map((v, i) => on.has(i) ? v : -1), key = w.join() + '/' + m; if (!out.has(key)) out.set(key, { way: w, m, times: [] });
        out.get(key).times.push([d, at]); }
  }
  return [...out.values()];
}
const inside = (v, [c, r]) => c >= 0 && r >= 0 && c < (v.w ?? v.rows[0].length) && r < (v.h ?? v.rows.length);   // 盤の中か（盤の中の灯ろうは、石の子）
// 盤のデータ → 速い形
const read = st => {
  const f = field(st), cell = new Int16Array(f.g.w * f.g.h).fill(-1), is = kind => f.things.flatMap((m, i) => m.kind === kind ? [i] : []), stands = is('stand'),
    first = stands.flatMap((m, i) => { const v = Math.floor((st.first || 0) / f.base ** i) % f.base; return v ? [[m, v - 1]] : []; });
    f.things.forEach((m, i) => { cell[m.r * f.g.w + m.c] = i; }); f.beads.forEach(b => { cell[b.r * f.g.w + b.c] = 100 + NAMES.indexOf(b.name); });
  return { w: f.g.w, h: f.g.h, cell, moon: f.things.map(m => +m.moon), base: f.things.map(m => m.way), stands, turn: is('turn'), lamps: st.lamps, first,
    beads: f.beads.length, have: st.have || 0, part: st.part || 0, pick: st.pick || 0, seat: st.seat, stop: st.lamps.filter(e => inside(st, e)).map(([c, r]) => r * f.g.w + c), ...st.orders && { orders: st.orders.map(l => [...l].map(b => NAMES.indexOf(b))) } };
};
const seq = (bd, l) => l.cells.filter(c => bd.cell[c] >= 100).map(c => bd.cell[c] - 100), times = (r, m) => r.roads.map(l => l.cells.filter(c => c === m).length), at = (bd,
  m) => bd.cell.indexOf(m), free = bd => ({ ...bd, beads: 99, ...bd.orders && { orders: [[-1], [-1]] } });   // free：珠で止まらない形
const placed = (bd, put) => { const way = [...bd.base]; put.forEach(([m, v]) => { way[m] = v; }); return way; }, full = way => way.map(v => Math.max(0, v));
// 2 本の光が、同じ道を反対から走る形か
const joined = (bd, way) => { const [a, b] = [0, 1].map(k => run(free(bd), full(way), one(k)).roads[k].cells); return a.join() === [...b].reverse().join(); };
// 1 人が、灯りか鏡 a（[列, 行]）から b へ歩いて、さわるまでのマス
const reach = (a, b) => Math.ceil((Math.max(0, Math.hypot(a[0] - b[0], a[1] - b[1]) * 2.2 - 1.5) / 2.8 + 0.9) * 2.5), walk = bd => reach(...bd.lamps);
// 丸い鏡 m に当たる光の番号を、当たる順に
const visits = (bd, r, m) => r.roads.flatMap(l => l.cells.flatMap((c, i) => bd.cell[c] === m ? [[l.t0 + i, l.k]] : [])).sort((a, b) => a[0] - b[0]).map(e => e[1]).join('');
const flat = bd => solve({ ...bd, moon: bd.moon.map(() => 0) }, 1).length > 0;        // 丸い鏡が裏返らないと思っても、解けてしまうか
/* 段の「発見」。true なら、その発見がなければ解けない。bd 盤・sol 答え・r 答えの光・z 自分の鏡がない時の光 */
const NEED = {
  // 動かせる鏡がない。はじめの火だと、全部の珠を、ちょうど逆の順に通って、火のない灯ろうへ着く
  逆から: (bd, sol, r, z) => seq(bd, z.roads[0]).join() === range(bd.beads).reverse().join() && ends(bd, 0) === sol.lamp,
  /* 珠の道は、もうできている（答えは、鏡なし）。鏡 1 枚は、火をそこへ運ぶためだけに要る。運んだあとは、じゃまになる。どの運び方も、向きは ＼
     はじめの火の道は、さいごの珠のほかを、もう順に全部ともす */
  運ぶだけ: (bd, sol, r, z) => { let bent = false, n = 0; if (z.next !== bd.beads - 1) return false;
    each(bd, 1, (way, put) => { if (ends(bd, 0, way) === sol.lamp) { n++; bent ||= !put[0]?.[1] || run(via(bd, sol.lamp), way).ok; } return false; });
    return !sol.put.length && n > 0 && n < 3 && !bent; },
  /* 珠は、とじた輪の上だけ（石の子から出た光が、石の子の背中へもどる）。だから外の灯ろうからは、鏡をどこに立てても解けない。鏡 1 枚は、輪の戸：立てると光が中へ入って、石の子に着く。戸をあけたままでは、輪が切れて解けない */
  石の子: (bd, sol, r, z) => { let doors = 0, left = false; each(bd, bd.have, way => { if (ends(bd, 0, way) === sol.lamp) { doors++; left ||= run(via(bd, sol.lamp), way).ok; } return false; });
    return bd.stop.length === 1 && inside(bd, bd.lamps[sol.lamp]) && !sol.put.length && ends(bd, sol.lamp, sol.way) === sol.lamp && doors > 0 && doors < 3 && !left && bd.lamps.every((_, k) => k === sol.lamp || ends(bd, k) !== sol.lamp)
      && [bd.base, ...doorsOf(bd, sol)].every(way => !returns(bd, 0, way)) && !beside(bd, sol, r); },
  /* 石の子のいない、同じ庭。どの灯ろうからも解けない。鏡を戸にすると、全部の珠を通るのに順がちがう。順を直すのに使うと、戸がない（鏡が 2 枚あれば、外からでも解ける）
     はじめの火の光は、出口の前をもう 1 度通る＝前に立っている人に当たる。石の子がいた所に立っても、解けない */
  自分が立つ: (bd, sol) => !solve(bd, 1).length && bd.stop.length === 0 && byHand(bd).every(e => e.way.join() === sol.way.join() && (e.hand[0] !== bd.seat[0] || e.hand[1] !== bd.seat[1])) && sol.put.length === 1
    && run(free(from(bd, sol.hand)), sol.way).roads[0].out.slice(0, 2).join() === sol.hand.slice(0, 2).join() && returns(bd, 0, bd.base) && returns(bd, 0, sol.way)
    && each(bd, 1, way => new Set(seq(bd, run(free(via(bd, 0)), way).roads[0])).size === bd.beads) && solve(via(bd, 0), 1, 2).length > 0,
  行ってもどる: (bd, sol, r, z) => { const o = z.roads[0].cells, l = r.roads[0]; return sol.put.length === 2 && sol.put.every(([m]) => o.includes(at(bd,
    m))) && l.at.some(i => { const c = l.cells[i], j = o.indexOf(c); return j >= 0 && z.roads[0].dirs[j] === (l.dirs[i] ^ 1); }); },
  輪の中の輪: (bd, sol, r, z) => sol.put.length === 2 && sol.put.filter(([m]) => z.roads[0].cells.includes(at(bd, m))).length === 1,
  輪の中でもどる: (bd, sol, r, z) => sol.put.length === bd.have && sol.put.filter(([m]) => !z.roads[0].cells.includes(at(bd, m))).length === 2 && !solve(bd, 1, bd.have - 1).length,
  // 立っている鏡のままで、全部の珠を通る（順だけがちがう）。答えは、1 枚はずすだけ
  はずす: (bd, sol) => { const l = seq(bd, run(free(bd), placed(bd, bd.first)).roads[0]);
    return l.length === bd.beads && new Set(l).size === bd.beads && sol.put.length === bd.first.length - 1 && sol.put.every(([m,
    v]) => bd.first.some(e => e[0] === m && e[1] === v)); },
  入れかえ: (bd, sol, r, z) => z.roads.every((l, k) => seq(bd, l).some(b => b > 5 !== !!k)) && times(r, at(bd, sol.put[0][0])).join() === '1,1',
  二つに分ける: (bd, sol, r, z) => bd.part && r.roads.every(l => l.got >= 2) && !solve(bd, 1, bd.have - 1).length,
  // 2 本とも自分の珠を順に通る置き方が、ほかに 5 つより多くある。どれも、ともる時がちがう
  分けて待たせる: (bd, sol, r) => { const own = [0, 1].map(k => range(bd.beads).flatMap(i => bd.cell.includes(100 + i + k * 6) ? [i + k * 6] : []).join()); let n = 0;
    each(bd, bd.have, way => { const l = run(free(bd), way).roads; n += l.length > 1 && own.every((o, k) => (seq(bd, l[k]).join() + ',').startsWith(o + ',')); return false; });
      return bd.part && r.roads.every(l => l.got >= 2) && n > 5; },
  両側から: (bd, sol, r) => bd.part && around(bd, sol) && r.roads.every(l => l.got >= 2) && !solve(bd, 1, bd.have - 1).length && !solve(bd, 1, bd.have, 0).length,
  いっしょに着く: (bd, sol) => !sol.when.some(d => Math.abs(d) <= 2) && !joined(bd, sol.way),
  同じ道: (bd, sol) => joined(bd, sol.way) && !sol.when.some(d => Math.abs(d) <= 2),
  二度いっしょ: (bd, sol) => bd.orders.every(l => l.filter(b => b === TWIN).length === 2) && bd.orders[0].join() === [...bd.orders[1]].reverse().join() && !joined(bd, sol.way),
  // 札は、さいごの 1 つのほかは、ちょうど逆さ。1 本ずつなら合う形があるのに、2 本いっしょの形はない
  とちゅうで回す: bd => { const [a, b] = bd.orders; return a.length === b.length && a.slice(1).join() === [...b].reverse().slice(1).join() && a[0] !== b.at(-1) && [0,
    1].every(k => alone(bd, k)); },
  二周: (bd, sol) => { const [a, b, c, d] = bd.orders[0], l = run(bd, full(sol.way), one(0)).roads[0], on = l.cells.map((c, i) => c * 4 + l.dirs[i]);
    return a === c && b === d && a !== b && on.length > new Set(on).size && [-FAR, FAR].every(d => sol.when.includes(d)) && !flat(bd) && ['00',
      '11'].every(v => bd.turn.some(m => bd.moon[m] && visits(bd, run(bd, full(sol.way), late(FAR)), m).includes(v))); },   // どちらの光も、丸い鏡に 2 度当たる
  先と後: (bd, sol) => sol.when.includes(FAR) !== sol.when.includes(-FAR) && !sol.when.some(d => Math.abs(d) <= 2) && !flat(bd),
  割りこみ: (bd, sol) => !sol.when.includes(FAR) && !sol.when.includes(-FAR) && !sol.when.some(d => Math.abs(d) <= 2) && !flat(bd),
  // 2 つの丸い鏡で、先に当たる人がちがう。どちらの人も、1 人では走れない
  たがいに割りこむ: (bd, sol) => { const l = bd.turn.filter(m => bd.moon[m]), r = run(bd, full(sol.way), late(moment(bd, sol))), v = l.map(m => visits(bd, r, m));
    return l.length === 2 && v[0][0] !== v[1][0] && !sol.when.some(d => [FAR, -FAR, 0].includes(d)) && [0, 1].every(k => !run(bd, full(sol.way),
    one(k)).roads[k].ok) && !flat(bd); },
};
// 灯ろう k から走らせて、出た所にある灯ろうの番号（なければ -1）
const ends = (bd, k, way = bd.base) => { const [x, y] = run(free(via(bd, k)), way).roads[0].out; return bd.lamps.findIndex(e => e[0] === x && e[1] === y); };
// 灯ろう k の光が、出口の前（1 マスめ）をもう 1 度通るか（そこに立っている人に当たる）
const returns = (bd, k, way) => { const { cells } = run(free(via(bd, k)), way).roads[0]; return cells.indexOf(cells[0], 2) > 0; };
const doorsOf = (bd, sol) => { const l = []; each(bd, bd.have, way => { if (ends(bd, 0, way) === sol.lamp) l.push([...way]); return false; }); return l; };   // はじめの火から、答えの灯ろうへ 1 度で着く形
// 答えの光が、石の子のすぐ前と横（さわる人が立つ所）を、もう 1 度通るか
const beside = (bd, sol, r) => { const [c, l, d] = bd.lamps[sol.lamp], { cells } = r.roads[0]; return [2, 3].some(t => { const [x, y] = STEP[d ^ t]; return cells.includes((l + y) * bd.w + c + x); }) || cells.indexOf(cells[0], 2) > 0; };
/* 火の運び方：灯ろうごとに、そこに火がある時の、次の光の形 way。答えの灯ろうには、答えの形。運べない灯ろうは null
   手から出す盤では、はじめの火の光に、自分が当たりに行く。だから、はじめの灯ろうへもどす
   光は同じ道を逆にも走るので、答えの灯ろうから広げる。答えの形・はじめの形・鏡の少ない形の順にえらぶ */
function route(bd, sol) {
  const road = bd.lamps.map(() => null), ways = [], size = way => way.filter(v => v >= 0).length; each(bd, bd.have, way => { ways.push([...way]); return false; });
  const end = Math.max(0, sol.lamp ?? -1); ways.sort((a, b) => size(a) - size(b)); ways.unshift(sol.way, placed(bd, bd.first)); road[end] = sol.hand ? bd.base : sol.way;
  for (let l = [end]; l.length;) l = l.flatMap(to => ways.flatMap(way => { const k = ends(bd, to, way); if (k < 0 || road[k]) return []; road[k] = way; return [k]; }));
  return road;
}
// 灯り k の札だけなら、合う形があるか
const alone = (bd, k) => { const way = [...bd.base]; return range(1 << bd.turn.length).some(x => { bd.turn.forEach((m, i) => { way[m] = x >> i & 1; });
  return run(bd, way, one(k), true).roads[k].ok; }); };
// かけらから出た光が、もとの光の道（かけらに 2 度めに当たるまで）を、逆に走るか
const around = (bd, sol) => { const [a, b] = run(free(bd), sol.way).roads.map(l => l.cells), c = at(bd, sol.put.find(([, v]) => v > 1)[0]), loop = a.slice(a.indexOf(c) + 1,
  a.lastIndexOf(c)); return loop.length > 9 && b.slice(0, loop.length).join() === loop.reverse().join(); };
const solo = (bd, sol) => { const n = walk(bd), l = sol.when.map(Math.abs).filter(d => d >= n && d <= n + 12); return l.length >= 3; };   // 1 人でも、間に合うか
// いつ、何をするか：[{ t 走りだしてからのマス, k つける灯り か m 回す鏡 }]。1 人でも歩いて間に合う中で、いちばん余裕のある組。なければ null
function timing(bd, sol) {
  if (!sol.times) { const d = moment(bd, sol); return d == null ? null : [{ t: 0, k: d < 0 ? 1 : 0 }, { t: Math.abs(d), k: d < 0 ? 0 : 1 }]; }
  const ok = new Set(sol.times.map(String)), room = (d, e) => { let n = 0; while (n < 6 && ok.has(`${d},${e - n - 1}`) && ok.has(`${d},${e + n + 1}`)) n++; return n;
    }, spot = e => e.k == null ? [at(bd, e.m) % bd.w, Math.floor(at(bd, e.m) / bd.w)] : bd.lamps[e.k]; let best = null, high = 0;
  for (const [d, e] of sol.times) {
    const l = [{ t: 0, k: d < 0 ? 1 : 0 }, { t: Math.abs(d), k: d < 0 ? 0 : 1 }, { t: e, m: sol.m }].sort((a, b) => a.t - b.t), n = room(d,
      e) + (ok.has(`${d - 1},${e}`) && ok.has(`${d + 1},${e}`) ? 5 : 0);
    if (n > high && l[0].k != null && l.every((s, i) => !i || s.t - l[i - 1].t >= reach(spot(l[i - 1]), spot(s)))) { high = n; best = l; }
  }
  return best;
}
// 2 つめの灯りをつける時：1 人でも間に合う差のうち、だめな差から、いちばん遠い所
function moment(bd, sol) {
  const n = walk(bd), room = d => { let k = 0; while (k < 4 && sol.when.includes(d - k - 1) && sol.when.includes(d + k + 1)) k++; return k; };
    return sol.when.filter(d => Math.abs(d) >= n).sort((a, b) => room(b) - room(a) || Math.abs(a) - Math.abs(b) || b - a)[0];
}

/* 段の条件。need 発見／yard 25 の③④の、同じ庭の灯ろうと、石の子がいた所／size 列と行／ice 氷づけの鏡／stands 台／have 自分の鏡／rings 四角い輪の数／beads 珠の数（26 は、庭の珠の名前）／first はじめから立っている物（26）／turn 回せる鏡／moon 丸い鏡／k 回す数 */
const spec = {
  25: [{ need: '逆から', size: 4, ice: [5, 7], lamps: 4 }, { need: '運ぶだけ', size: 5, ice: [4, 7], stands: [5, 8], have: 1, lamps: 4 }, { need: '石の子', have: 1,
    beads: 'QRST', yard: { at: 'P', lamps: [[1, 6, 2], [2, 4, 3], [3, -1, 3]] } }, { need: '自分が立つ', have: 1, beads: 'QRST', yard: { seat: [2, 4, 3], lamps: [[3, -1, 3], [1, 6, 2]] } }],
  26: [{ need: '行ってもどる', have: 2, beads: 'LMU' }, { need: '輪の中の輪', have: 2, beads: 'LRSNUM' }, { need: '輪の中でもどる', have: 4, beads: 'LRSNUM' }, { need: 'はずす', have: 4,
    beads: 'LRSNUM', first: 265 }],
  27: [{ need: '入れかえ', size: 5, ice: [3, 6], stands: [7, 10], have: 1 }, { need: '二つに分ける', size: 5, ice: [4, 7], stands: [7, 10], have: 1, part: 1, rings: 1 },
    { need: '分けて待たせる', size: 5, ice: [4, 7], stands: [7, 10], have: 1, part: 1, rings: 1 }, { need: '両側から', size: 6, ice: [4, 8], stands: [7, 9], have: 1, part: 1 }],
  28: [{ need: 'いっしょに着く', size: 4, turn: [5, 8], k: [2, 4] }, { need: '同じ道', size: 5, turn: [7, 10], k: [3, 5], wait: 15 }, { need: '二度いっしょ', size: 5, turn: [7, 10], k: [3,
    5] }, { need: 'とちゅうで回す', size: 5, turn: [6, 8], k: [2, 4] }],
  29: [{ need: '二周', size: 5, turn: [7, 9], moon: [2, 2], k: [2, 4], rings: 1 }, { need: '先と後', size: 5, turn: [7, 10], moon: [2, 4], k: [2, 4] }, { need: '割りこみ', size: 5,
    turn: [7, 10], moon: [1, 2], k: [2, 4], rings: 1 }, { need: 'たがいに割りこむ', size: 5, turn: [7, 9], moon: [2, 2], k: [2, 4] }],
};
/* 26 は、4 段とも同じ庭（番号だけが変わる）。L・M・U・N・R・S は、珠を置く所の名前：
   M まっすぐの光の道の上／U・L 光と 2 か所で交わる大きな輪の、上と下／N 大きな輪のうち、もう 1 つの輪と交わる 2 か所の間／R・S もう 1 つの輪 */
const GARDEN = { rows: ['.[...]', '......', '[o...o', '[o.o].', '.].oo[', '].o.[o'], lamp: [6, 2, 1], at: { L: [5, 3], M: [3, 2], U: [3, 0], N: [2, 4], R: [3, 5], S: [2,
  3] } };
// 25 の③と④も、同じ庭。8 の字の、とじた輪（まん中 C3 で、自分と交わる）と、その外の氷の鏡 3 枚。Q・R・S・T は、輪の上の珠の所
const YARD = { rows: ['[.].].', '...o..', ']oo.o]', '.o...o', '...][.', '..]..['], at: { Q: [3, 5], R: [4, 5], S: [1, 0], T: [2, 1] } };
const ports = (w, h) => range(w).flatMap(c => [[c, -1, 3], [c, h, 2]]).concat(range(h).flatMap(r => [[-1, r, 0], [w, r, 1]]));

// 何もない盤：四角い輪（かどが氷づけの鏡）を置いてから、氷づけの鏡と台を足す。だめなら null
function ground(rnd, c) {
  const w = c.size, cell = new Int16Array(w * w).fill(-1), want = new Map(), clear = new Set(), lamps = shuffle(rnd, ports(w, w)).slice(0, c.lamps || (c.turn || c.need === '入れかえ' ? 2 : 1)),
    mix = shuffle(rnd, [...cell.keys()]);
  if (lamps[1] && !c.lamps && Math.hypot(lamps[0][0] - lamps[1][0], lamps[0][1] - lamps[1][1]) < (c.turn ? 3 : 2)) return null;
  if (c.rings) {
    const [x, X] = shuffle(rnd, range(w)).slice(0, 2).sort(), [y, Y] = shuffle(rnd, range(w)).slice(0, 2).sort(); if (X - x < 2 || Y - y < 2) return null;
      [[x, y, 0], [X, y, 1], [x, Y, 1], [X, Y, 0]].forEach(([a, b, v]) => want.set(b * w + a, v));
    for (let a = x + 1; a < X; a++) clear.add(y * w + a).add(Y * w + a); for (let b = y + 1; b < Y; b++) clear.add(b * w + x).add(b * w + X);
  }
  for (const n = int(rnd, ...(c.ice || c.turn)); want.size < n;) { const e = mix.find(e => !want.has(e) && !clear.has(e)); if (e == null) return null; clear.add(e);
    want.set(e, int(rnd, 0, 1)); }
  const base = []; for (const [e, v] of want) { cell[e] = base.length; base.push(v); } const n = base.length, S = c.stands ? int(rnd, ...c.stands) : 0;
    for (const e of mix) if (cell[e] < 0 && base.length < n + S) { cell[e] = base.length; base.push(-1); }
  const m = c.moon ? shuffle(rnd, range(n)).slice(0, int(rnd, ...c.moon)) : [], [k] = m; if (m.length && c.rings) { m[0] = k % 4; base[k % 4] ^= 1; }   // 輪のかど（はじめに置いた 4 枚）の 1 つを、丸い鏡に。光が 1 度通ると、輪の向きになる
  return { w, h: w, cell, base, moon: base.map((_, i) => +m.includes(i)), stands: c.stands ? range(base.length).slice(n) : [], turn: c.turn ? range(n) : [], lamps, beads: 0,
    have: c.have || 0, part: c.part || 0, pick: +!!c.lamps, stop: [], first: [], ...c.turn && { orders: [[-1], [-1]] } };
}
// 1 回ためす。できた盤（データの形）か null
function attempt(rnd, c) {
  if (c.beads) { const g = c.yard ? YARD : GARDEN, l = shuffle(rnd, [...c.beads]), rows = g.rows.map(r => [...r]); l.forEach((k, i) => { const [x, y] = g.at[k]; rows[y][x] = String(i + 1); });
    return finish({ rows: rows.map(r => r.join('')), lamps: c.yard?.lamps || [GARDEN.lamp], ...c.yard && { pick: 1 }, ...c.yard?.seat && { seat: c.yard.seat }, have: c.have, ...c.first && { first: c.first } }, c); }
  const bd = ground(rnd, c); if (!bd) return null; const way = [...bd.base], empty = e => bd.cell[e] < 0;
  if (c.need === '運ぶだけ') {                                                        // 2 つめの灯ろうから走らせて、珠を順に置く。さいごのほかは、はじめの火の道の上にも、同じ順でのる
    const go = k => run(free(via(bd, k)), way).roads[0].cells, a = go(1), b = go(0), once = l => e => empty(e) && count(l).get(e) === 1, both = a.filter(once(a)).filter(once(b)); let on;
    for (let i = 0; i < 9; i++) { on = shuffle(rnd, both).slice(0, 3).sort((x, y) => a.indexOf(x) - a.indexOf(y)); if (on.length < 3) return null;
      if (!on.some((e, i) => i && b.indexOf(e) < b.indexOf(on[i - 1]))) break; on = null; } if (!on) return null;
    const last = shuffle(rnd, a.slice(a.indexOf(on[2]) + 1).filter(once(a)).filter(e => !b.includes(e)))[0]; if (last == null) return null; on.push(last);
    on.forEach((e, i) => { bd.cell[e] = 100 + i; }); bd.beads = on.length; bd.lamps = [bd.lamps[0], ...shuffle(rnd, bd.lamps.slice(1))]; return finish(write(bd, bd.base), c);
  }
  if (c.lamps) {                                                                      // はじめの火から走らせて、珠を逆の順に置く。着いた所の灯ろうが、答え
    const [l] = run(free(via(bd, 0)), way).roads, n = count(l.cells), [x, y, d] = l.out, on = shuffle(rnd, l.cells.filter(e => empty(e) && n.get(e) === 1)).slice(0, 3); if (l.cells.length < 9 || on.length < 3) return null;
    on.sort((a, b) => l.cells.indexOf(b) - l.cells.indexOf(a)).forEach((e, i) => { bd.cell[e] = 100 + i; }); bd.beads = on.length;
    const [a, , ...o] = bd.lamps; bd.lamps = [a, ...shuffle(rnd, [[x, y, d ^ 1], ...o])]; if (new Set(bd.lamps.map(String)).size < bd.lamps.length) return null;
    return finish(write(bd, bd.base), c);
  }
  if (c.stands) {
    const l = shuffle(rnd, bd.stands); l.slice(0, c.have).forEach(m => { way[m] = int(rnd, 0, 1); }); if (c.part) way[l[c.have]] = int(rnd, 2, 3);
      const { roads } = run(free(bd), way), per = roads.map(l => count(l.cells)),
        once = e => empty(e) && (c.need === '両側から' ? per.every(n => (n.get(e) || 0) < 2) : per.reduce((s, n) => s + (n.get(e) || 0), 0) === 1);
        if (c.part && !roads[1]) return null;
    const seats = shuffle(rnd, roads.flatMap(l => l.cells.flatMap((e, i) => once(e) ? [{ e, k: l.k, t: l.t0 + i + 1 }] : [])).filter((s, _,
      l) => !l.some(o => o.e === s.e && o.t < s.t))).slice(0,
      int(rnd, 4, 6)).sort((a, b) => a.t - b.t); if (!seats.length || seats.some((e, i) => i && e.t - seats[i - 1].t < 2)) return null;
    seats.forEach((e, i) => { bd.cell[e.e] = 100 + i + e.k * 6; }); bd.beads = seats.length; if (run(bd, bd.base).ok || !run(bd, way).ok) return null;
      return finish(write(bd, bd.base), c);
  }
  const live = c.need === 'とちゅうで回す', spun = [...way], m = live && pick(rnd, bd.turn); if (live) spun[m] ^= 1;   // spun：2 つめの光が走る時の向き
  if (live || c.need === '同じ道') { const [x, y, d] = run(bd, way, one(0)).roads[0].out; bd.lamps[1] = [x, y, d ^ 1];
    if (x === bd.lamps[0][0] && y === bd.lamps[0][1]) return null; }
  const d = c.moon ? c.need.includes('割りこ') ? int(rnd, walk(bd), 14) * pick(rnd, [-1, 1]) : FAR : 0, r = live ? [run(bd, way, one(0)).roads[0], run(bd, spun,
    one(1)).roads[1]] : run(bd, way, late(d)).roads, [a, b] = r.map(l => l.cells), [ca, cb] = [count(a), count(b)]; if (a.length < 6 || b.length < 6) return null;
  const once = e => empty(e) && ca.get(e) === 1 && cb.get(e) === 1, gap = e => a.indexOf(e) - b.indexOf(e), both = shuffle(rnd, [...ca.keys()].filter(once)), [lo,
    hi] = c.wait ? [c.wait, 22] : [walk(bd) - TOL, 15],
    twin = c.moon ? [] : both.filter(e => Math.abs(gap(e)) >= lo && Math.abs(gap(e)) <= hi).slice(0, c.need === '二度いっしょ' ? 2 : 1); if (!c.moon && !twin.length) return null;
  const own = (p, q) => shuffle(rnd, p.filter(e => empty(e) && !q.has(e) && count(p).get(e) === 1))[0], more = live ? [own(a, cb), own(b, ca),
    ...both.filter(e => !twin.includes(e)).slice(0, int(rnd, 1, 2))] : shuffle(rnd, [...new Set([...a, ...b])].filter(e => empty(e) && !twin.includes(e))).slice(0, int(rnd, 1,
    3)); if (more.includes(undefined)) return null;
    const names = shuffle(rnd, range(8)); [...twin.map(e => [e, TWIN]), ...more.map((e, i) => [e, names[i] + 12])].forEach(([e, b]) => { bd.cell[e] = 100 + b; });
  bd.orders = [a, b].map(l => l.filter(e => bd.cell[e] >= 100).map(e => bd.cell[e] - 100)); if (bd.orders.some(l => l.length < 2 || l.length > 4)) return null;
  if (!live && !run(bd, way, late(twin.length ? gap(twin[0]) : d)).ok || c.need.includes('割りこ') && [FAR, -FAR, 0].some(d => run(bd, way, late(d)).ok)) return null;
  const used = [...hit(bd, r)], first = [...way]; shuffle(rnd, used).slice(0, int(rnd, ...c.k)).forEach(m => { first[m] ^= 1; }); return finish(write(bd, first), c);
}
const write = (bd, first) => ({
  rows: range(bd.h).map(r => range(bd.w).map(x => { const e = bd.cell[r * bd.w + x];
    return e < 0 ? '.' : e >= 100 ? NAMES[e - 100] : bd.stands.includes(e) ? 'o' : (bd.orders ? bd.moon[e] ? '()' : '/\\' : '[]')[first[e]]; }).join('')),
  lamps: bd.lamps, ...bd.have && { have: bd.have }, ...bd.part && { part: 1 }, ...bd.pick && { pick: 1 }, ...bd.orders && { orders: bd.orders.map(l => l.map(b => NAMES[b]).join('')) },
});
const digits = (bd, way) => bd.stands.reduce((n, m, i) => n + (way[m] + 1) * (bd.part ? 5 : 3) ** i, 0);   // way → 台の形の数
// 答えが 1 つで、発見があるかを確かめて、答えを書きこむ（手で描いた盤にも使える）。だめなら null
export function finish(st, c) {
  const bd = read(st), f = field(st), live = c.need === 'とちゅうで回す', z = run(bd.pick ? via(bd, 0) : bd, bd.base), l = live ? solve(bd, 1).length ? [] : spins(bd, 3) : bd.seat ? byHand(bd).slice(0, 1) : solve(bd, 3), [sol] = l;   // 手から出す盤は、立つ所がいくつかある（鏡の形は 1 つ。NEED が見る）
    if (l.length !== 1) return null;
  if (!NEED[c.need](bd, sol, run(sol.hand ? from(bd, sol.hand) : bd.pick ? via(bd, sol.lamp) : bd, bd.orders ? full(sol.way) : sol.way, late(sol.when?.[0] || 0)), z)) return null; const plan = bd.orders && timing(bd, sol);
    if (bd.orders && !plan || sol.when && !solo(bd, sol)) return null;
  const when = k => plan.find(e => e.k === k).t, road = bd.pick && route(bd, sol); if (road && !road[0]) return null;
  return { ...st, sol: { ...road && { lamp: sol.lamp ?? -1, ...sol.hand && { hand: sol.hand }, road: road.map(way => way && digits(bd, way)) }, set: digits(bd, sol.way),
    turn: bd.turn.map(m => sol.way[m] < 0 ? 'x' : sol.way[m]).join(''), late: plan ? when(1) - when(0) : 0, ...live && { spin: [bd.turn.indexOf(sol.m),
      plan.find(e => e.m != null).t] } } };
}
function make(rnd, c, site, s, sec = HUNT) {
  const end = Date.now() + sec * 1000; let top = null, high = -1e9;
  while (Date.now() < end) { const st = attempt(rnd, c); if (!st) continue; const bd = read(st), v = bd.cell.filter(e => e >= 100).length * 2 - bd.base.length + rnd();
    if (v > high) { high = v; top = st; } if (c.beads || c.moon) break; } return top;
}

// ── 確かめるほう：本物の光（cast）で、置き方・つける時・回す時を 1 つずつ全部ためす ──
function truth(st) {
  const f = field(st), out = new Map(), set = f.stands.map(() => 0), has = (n, a, b) => set.filter(v => v >= a && v <= b).length < n,
    name = r => r.roads.flatMap(l => l.path.map(e => e[2]));
  let lamp = 0;
  const test = (bits, from, spin) => { const body = [bits, set.reduce((n, v, i) => n + v * f.base ** i, 0)], r = cast(st, waysOf(st, body), from, spin ? [spin] : []);
    if (!r.ok) return false;
    const on = new Set(name(r)), used = m => on.has(f.things.indexOf(m));
    if (f.stands.every((m, i) => !set[i] || used(m))) { const turn = f.turn.map(m => used(m) ? bits >> m.i & 1 : 'x').join('');
      out.set([turn, body[1], spin?.i, lamp].join('/'), { turn, set: body[1], spin: spin?.i, lamp }); } return true; };
  const go = i => { if (i === set.length) { if (!st.part || set.some(v => v > 2)) if (st.pick && lamp < 0) { spots(st).filter(([c, r]) => !f.stands.some((m, i) => set[i] && m.c === c && m.r === r)).forEach(e => test(0, e)); } else test(0, st.pick ? st.lamps[lamp] : [0, 0]); return; } for (let v = 0; v < f.base;
    v++) if (!v || (v < 3 ? has(st.have, 1, 2) : has(1, 3, 4))) { set[i] = v; go(i + 1); set[i] = 0; } };
  if (!st.orders) { for (lamp = st.seat ? -1 : 0; lamp < (st.pick ? st.lamps.length : 1); lamp++) go(0); return [...out.values()]; }
  // 1 本だけで見る時は、二人の珠を、ほかの字の珠に替える（待たずにともる）
  const spare = [...'ABCDEFGH'].find(c => !st.orders.join('').includes(c)) || 'Z', plain = { ...st, rows: st.rows.map(r => r.replaceAll('T', spare)),
    orders: st.orders.map(o => o.replaceAll('T', spare)) }, lone = (way, k, spin) => cast(plain, way, one(k), spin ? [spin] : []).roads[k];
  for (let x = 0; x < 2 ** f.turn.length; x++) { const way = waysOf(st, [x, 0]); if (!f.moon && [0, 1].some(k => !lone(way, k).ok)) continue;
    for (let d = -FAR; d <= FAR; d++) if (test(x, late(d))) break; }
  if (st.sol.spin && !out.size) for (let x = 0; x < 2 ** f.turn.length; x++) for (const { i } of f.turn) {
    const way = waysOf(st, [x, 0]), good = [0, 1].map(k => range(47).filter(t => lone(way, k, { i, t }).ok)); if (good.some(g => !g.length)) continue;
    for (let d = -30, ok = false; d <= 30 && !ok; d++) for (const t of good[0]) if ((t >= 46 || t - d < 0 || good[1].includes(t - d) || t - d > 46) && test(x, late(d), { i,
      t: t + Math.max(0, -d) })) { ok = true; break; }
  }
  return [...out.values()];
}
const spots = st => st.rows.flatMap((l, r) => [...l].flatMap((t, c) => '.o'.includes(t) ? [0, 1, 2, 3].map(d => [c, r, d]) : []));   // 手から光を出せる所
function check(id, s, st) {
  const c = spec[id][s], l = truth(st), again = finish(st, c), bd = read(st), f = field(st), { sol } = st, way = waysOf(st, [[...sol.turn].reduce((n, v,
    i) => v === '1' ? n | 1 << i : n, 0), sol.set]);
  const r = cast(st, way, st.pick ? sol.hand || st.lamps[sol.lamp] : late(sol.late), sol.spin ? [{ i: sol.spin[0], t: sol.spin[1] }] : []), found = bd.orders && (sol.spin ? spins(bd, 1) : solve(bd, 1))[0],
    turns = f.turn.filter(m => sol.turn[m.i] !== 'x' && +sol.turn[m.i] !== m.way).length;
  let fire = 0, shots = 1; const shot = k => cast(st, waysOf(st, [0, sol.road[k]]), st.lamps[k]).roads[0].path;
  if (sol.hand) { const l = shot(0); shots = 2; fire = l.findIndex(([c, r], i) => i > 1 && c === l[0][0] && r === l[0][1]) > 0 ? sol.lamp : -9; } else if (st.pick) for (; fire !== sol.lamp && shots < 9; shots++) { const [c, r] = shot(fire).at(-1);
    fire = st.lamps.findIndex(e => e[0] === c && e[1] === r); if (fire < 0) break; }   // 本物の光で、火を運べるか
  const agree = !!again && l.length === 1 && l[0].turn === sol.turn && l[0].set === sol.set && l[0].spin === sol.spin?.[0] && l[0].lamp === (sol.lamp || 0) && fire === (sol.lamp || 0) && r.ok,
    when = found && (found.when || found.times.map(e => e[0]));
  return { ok: agree && (!c.k || turns >= c.k[0] && turns <= c.k[1]), values: { 発見: c.need, 答え: l.length,
    ...st.pick && { 灯ろう: st.lamps.length, 光: shots }, ...!bd.orders ? { 立てる: f.stands.filter(m => Math.floor(sol.set / f.base ** m.i) % f.base).length,
    台: f.stands.length } : { 回す: turns + '/' + f.turn.length, 差: Math.min(...when) + '〜' + Math.max(...when), '1 人': walk(bd) },
      長さ: r.roads.map(l => l.path.length).join('と') } };
}

// ── 体で解く：見える物だけから ──
// at の物に手がとどいて、そちらを向く所まで
const face = (a, at) => { if (near(at, a.me) > 1.3) a.go(at, 1.2); for (let n = 0; n < 90 && !(near(a.q.aim(a.me)?.at || a.me, at) < 0.1); n++) { const d = near(at, a.me);
  a.tick((at.x - a.me.x) / d, (at.z - a.me.z) / d); } };
const touch = (a, at, label) => { face(a, at); a.act(label); };
const spot = (p, v, e) => gridAt(p, { w: v.w, h: v.h, s: 2.2 }, e.c, e.r), UNSIGN = Object.fromEntries(Object.entries(SYMBOL).map(([k, v]) => [v, k]));
// 見える物から、盤のデータと同じ形を作る（はじめの向きは、いまの向き）
function seen(v, cards) {
  const rows = range(v.h).map(() => Array(v.w).fill('.')); v.stands.forEach(e => { rows[e.r][e.c] = 'o'; }); v.beads.forEach(e => { rows[e.r][e.c] = e.name; });
    v.mirrors.forEach(m => { if (m.kind === 'ice' || m.kind === 'turn') rows[m.r][m.c] = (m.kind === 'ice' ? '[]' : m.moon ? '()' : '/\\')[m.way]; });
  const mine = k => v.mirrors.filter(m => m.kind === k).length, part = v.left && v.left[1] + mine('part');
    return { rows: rows.map(l => l.join('')), lamps: v.lamps, ...v.fire != null && { pick: 1 }, ...v.left && { have: v.left[0] + mine('mine') }, ...part && { part },
    ...cards && { orders: cards.map(l => l.map(n => UNSIGN[n]).join('')) } };
}
// 鏡を答えの形にする（火がうつる庭では、いま火のある灯ろうから、次に光を出す形）。返り値：{ bd, sol }
function arrange(a, p, cards) {
  const v = a.q.view(p), st = seen(v, cards), bd = read(st), sol = solve(bd, 1)[0] || cards && spins(bd, 1)[0] || bd.pick && byHand(bd)[0], f = field(st); if (!sol) throw new Error('見える物に合う形がない');
  const way = bd.pick && !v.hand ? route(bd, sol)[v.fire] : sol.way, want = (c, r) => way[f.things.findIndex(m => m.c === c && m.r === r)];
  for (let n = 0; n < 60; n++) { const v = a.q.view(p), now = e => { const m = v.mirrors.find(m => m.c === e.c && m.r === e.r);
    return m ? m.way + (m.kind === 'part' ? 2 : 0) : -1; }, off = v.stands.filter(e => now(e) !== want(e.c, e.r)), e = off.find(e => e.set) || off[0]; if (!e) break;
    touch(a, spot(p, v, e), e.next); }
  for (const m of a.q.view(p).mirrors) if (m.kind === 'turn' && want(m.c, m.r) >= 0 && want(m.c, m.r) !== m.way) touch(a, spot(p, a.q.view(p), m), 'まわす'); return { bd, sol };
}
const lampOf = (a, p, k) => spot(p, a.q.view(p), { c: a.q.view(p).lamps[k][0], r: a.q.view(p).lamps[k][1] }), until = (a, p, max = 45) => { const s = p.v[0];
  for (const e = a.t + max; a.t < e && p.v[0] === s && !a.q.over(p);) a.tick(); };
// 灯りをつける・とちゅうで回す、を、時のとおりに。b（仲間）がいれば、2 つめの灯りは b がつける
function fire(a, p, { bd, sol }, b) {
  let t0 = null; for (const e of timing(bd, sol)) {
    const m = e.m == null ? null : { c: at(bd, e.m) % bd.w, r: Math.floor(at(bd, e.m) / bd.w) }, to = m ? spot(p, a.q.view(p), m) : lampOf(a, p, e.k), mate = b && e.k === 1;
      if (!mate) face(a, to);
    while (t0 != null && a.t - t0 < e.t / 2.5) a.tick(); if (mate) b.send([{ to, stop: 1.3, label: '灯りをつける' }]); else a.act(m ? 'まわす' : '灯りをつける'); t0 ??= a.t;
  }
  until(a, p);
}
// 向き d を向いて、光を出す／火のある灯ろうの、出口の前に立って、光を出して、ふりむく／手の火から、マス (c, r) に立って、向き d へ光を出す
const aimed = (a, d) => { a.me.ry = Math.atan2(-STEP[d][0], -STEP[d][1]); a.act('光を出す'); };
const before = (a, p, [c, r, d]) => { const at = spot(p, a.q.view(p), { c, r }); a.go({ x: at.x - STEP[d][0] * 1.4, z: at.z - STEP[d][1] * 1.4 }, 0.3); aimed(a, d ^ 1); a.me.ry += Math.PI; }, shoot = (a, p, [c, r, d]) => { a.go(spot(p, a.q.view(p), { c, r }), 0.3); aimed(a, d); };
function solveIt(a, p) {
  const cards = p.co ? EYES.map((key, k) => a.eye(p, key).cards[k]) : null, got = arrange(a, p, cards); if (cards) { fire(a, p, got); return;
    } if (a.q.view(p).fire == null) { touch(a, lampOf(a, p, 0), '灯りをつける'); until(a, p); return; }
  for (let n = 0, s = p.v[0]; n < 5 && p.v[0] === s && !a.q.over(p); n++) {
    const { sol } = arrange(a, p), v = a.q.view(p); if (v.hand) shoot(a, p, sol.hand); else { before(a, p, v.lamps[v.fire]); }
    for (let i = 0; p.v[0] === s && !a.q.over(p) && (i < 3 || a.q.view(p).lights[0]?.now); i++) a.tick(); }
}
function duo(a, b, p) {                                                                // 仲間が 2 つめの灯りの前に立って、札を読む。声をかけ合って、差をつけてつける
  const mate = b.p(p.id); b.send([{ to: a.q.eyes(p)[1], stop: 0.7 }]); const mine = a.eye(p, 'a').cards[0]; while (!b.idle) a.tick(); a.wait(1);
    const got = arrange(a, p, [mine, b.q.view(mate).cards[1]]); b.send([{ to: lampOf(a, p, 1), stop: 1.2 }]); while (!b.idle) a.tick(); fire(a, p, got, b);
}

// ── 考えないボット。鏡にさわるのも、灯りをつけるのも 1.2 秒。光が走りおわるのを待つ ──
function tries(st, step) {
  const bd = read(st), f = field(st), mem = { way: placed(bd, bd.first), d: 0, spin: null, lamp: 0 }; let ops = 0, sec = 0;
  for (let t = 0; t < 4000; t++) { const r = run(bd.pick ? via(bd, mem.lamp) : bd, mem.way, late(mem.d), false, mem.spin); ops++;
    if (bd.pick && !r.ok) { const k = ends(bd, mem.lamp, mem.way); if (k >= 0) mem.lamp = k; }   // 火がうつる
    sec += 1.9 + Math.max(...r.roads.map(l => l.t0 + l.cells.length)) / f.speed + (bd.orders ? 1.2 : 0); if (r.ok) return { win: true, ops, sec }; const n = step(bd, mem, r);
    ops += n; sec += n * 1.2; } return { win: false, ops, sec };
}
const PRESS = [0, 1, 2, 3, 4], clear = (bd, way) => { let n = 0; for (const m of bd.stands) if (way[m] >= 0) { way[m] = -1; n++; } return n; };
const dumb = {
  // 台の盤：でたらめに立て直す。回す盤：1〜3 枚をでたらめに回して、つける間も、でたらめ。歯車の盤では、走っている間にも、ときどき 1 枚回す
  でたらめ: (st, rnd) => tries(st, (bd, mem) => {
    if (bd.turn.length) { const n = int(rnd, 1, 3); for (let i = 0; i < n; i++) mem.way[pick(rnd, bd.turn)] ^= 1; mem.d = int(rnd, -20, 20);
      mem.spin = field(st).gear && rnd() < 0.3 ? { m: pick(rnd, bd.turn), t: int(rnd, 1, 30) } : null; return n + !!mem.spin; }
    let n = clear(bd, mem.way); const l = shuffle(rnd, bd.stands); for (let i = 0; i < bd.have; i++) n += PRESS[(mem.way[l[i]] = int(rnd, 0, 1)) + 1];
      if (bd.part) n += PRESS[(mem.way[l[bd.have]] = int(rnd, 2, 3)) - 1]; return n;
  }),
  // 光を見て、色をなくすまでに通った所の、台か鏡を 1 つ変える
  追いかける: (st, rnd) => tries(st, (bd, mem, r) => {
    if (bd.pick && !bd.stands.length) return 0;
    const on = r.roads.flatMap(l => l.ok ? [] : l.cells).map(c => bd.cell[c]).filter(e => e >= 0 && e < 100 && !(bd.stands.length ? !bd.stands.includes(e) : !bd.turn.includes(e))); const m = on.length ? pick(rnd, on) : pick(rnd, bd.stands.length ? bd.stands : bd.turn); if (bd.turn.length) { mem.way[m] ^= 1; if (rnd() < 0.5) mem.d = int(rnd, -20, 20); return 1; }
    const put = bd.stands.filter(e => mem.way[e] >= 0 && mem.way[e] < 2), shard = bd.stands.find(e => mem.way[e] > 1);
      if (bd.part && (shard == null || rnd() < 0.4)) { if (shard != null) mem.way[shard] = -1; mem.way[m] = int(rnd, 2, 3); return 3; }
    if (m === shard) { mem.way[m] ^= 1; return 1; } if (!put.includes(m) && put.length >= bd.have) mem.way[pick(rnd, put)] = -1; mem.way[m] = int(rnd, 0, 1); return 2;
  }),
  // 1 つ前の段までの考え
  近道: (st, rnd, id, s) => ({ win: !!SHORT[spec[id][s].need]?.(read(st)), ops: 60, sec: 90 }),
};
const some = (bd, f, have) => solve(bd, 99, have).some(e => f(e, run(bd, e.way, late(e.when?.[0] || 0)))), onLine = bd => { const o = run(bd, bd.base).roads[0].cells;
  return e => e.put.every(([m]) => o.includes(at(bd, m))); }, lacking = bd => solve(bd, 1, bd.have, 0).length > 0 || solve(bd, 1, bd.have - 1).length > 0;   // lacking：かけらか鏡の、どちらかがなくても解ける
const SHORT = {
  // 運ぶだけ：同じ形のまま、光を 2 回出すだけで解けるか
  逆から: () => true, 運ぶだけ: bd => solve(bd, 99).some(e => e.lamp === 0 || each(bd, 1, way => ends(bd, 0, way) === e.lamp && run(via(bd, e.lamp), way).ok)),
  // 石の子：外の灯ろうから解けるか、戸をあけたままで解けるか／自分が立つ：灯ろうから解けるか
  石の子: bd => solve(bd, 99).some(e => !inside(bd, bd.lamps[e.lamp]) || e.put.length), 自分が立つ: bd => solve(bd, 1).length > 0,
  行ってもどる: () => true, 輪の中の輪: bd => some(bd, onLine(bd)), 輪の中でもどる: bd => solve(bd, 1, bd.have - 1).length > 0, はずす: bd => some(bd, e => e.put.length === bd.have),
  入れかえ: () => true, 二つに分ける: lacking, 分けて待たせる: lacking, 両側から: bd => lacking(bd) || some(bd, e => !around(bd, e)),
  いっしょに着く: () => true, 同じ道: bd => some(bd, e => !joined(bd, e.way)), 二度いっしょ: bd => some(bd, e => joined(bd, e.way)), とちゅうで回す: bd => solve(bd, 1).length > 0,
  二周: () => true, 先と後: flat, 割りこみ: bd => some(bd, e => e.when.includes(FAR) || e.when.includes(-FAR)),
  // どちらかの丸い鏡を、ただの鏡だと思っても（1 つだけで割りこんでも）、解けてしまうか
  たがいに割りこむ: bd => some(bd, e => e.when.includes(FAR) || e.when.includes(-FAR)) || bd.turn.some(m => bd.moon[m] && solve({ ...bd, moon: bd.moon.map((v, i) => i === m ? 0 : v) },
    1).length),
};
/* 片方の札だけを知っている人に残る、答えの組の数：答えで使う鏡の向きと、とちゅうで回す盤なら、どの鏡を回すか
   （相手の札は知らないので、相手の光は、いつつけても、どこまで行ってもよい） */
function half(st, key) {
  const bd = read(st), k = EYES.indexOf(key), other = { ...bd, orders: bd.orders.map((l, i) => i === k ? l : [-1]) }, when = [null,
    ...(bd.moon.some(Boolean) ? range(41).map(d => d - 20) : [])], used = bd.turn.filter((_, i) => st.sol.turn[i] !== 'x'), way = [...bd.base], ok = new Set();
  for (let x = 0; x < 1 << bd.turn.length; x++) { bd.turn.forEach((m, i) => { way[m] = x >> i & 1; }); const said = used.map(m => way[m]).join('');
    if (when.some(d => run(other, way, d == null ? one(k) : late(d), true).roads[k].ok)) ok.add(said);
    if (st.sol.spin) for (const m of used) if (range(30).some(t => run(other, way, one(k), true, { m, t }).roads[k].ok)) ok.add(said + m); } return ok.size;
}

// ── 文字での見え方 ──
const WAY = ['東', '西', '北', '南'], cellName = (c, r) => 'ABCDEFGH'[c] + (r + 1),
  bead = n => /\d/.test(n) ? '①②③④⑤⑥'[n - 1] : /[a-f]/.test(n) ? '１２３４５６'['abcdef'.indexOf(n)] : SYMBOL[n];
const stone = ([c, r, d], v) => v && inside(v, [c, r]) ? '石の子' : `${d > 1 ? `${cellName(c, 0)[0]} の列` : `${r + 1} の行`}の${WAY[d ^ 1]}の灯ろう`;
// 数え方：点の盤は、走りだしてからの通し。2 人用は、その灯りから出たマスの数（灯りの差は、はじめに書く）
function trail(v, l, k) {
  const co = v.beads.some(b => /[A-HT]/.test(b.name)), out = [], turn = i => WAY[STEP.findIndex(([a,
    b]) => a === l.path[i + 1][0] - l.path[i][0] && b === l.path[i + 1][1] - l.path[i][1])], end = Math.floor(l.far),
    lamps = v.fire == null && v.lamps.length > 1, two = v.lights.filter(Boolean).length > 1 || lamps, when = i => two ? `（${co ? `出てから ${i}` : l.late + i} マスめ）` : '';
  for (let i = 1; i <= end; i++) {
    const [c, r, m] = l.path[i], goal = v.fire != null && v.lamps.find(e => e[0] === c && e[1] === r), home = v.fire != null && c === l.path[0][0] && r === l.path[0][1], b = v.beads.find(b => b.c === c && b.r === r), more = i < l.path.length - 1 && i < l.far, grey = i === l.dull ? '（ここで、光の色がなくなった）' : '';
    if (m) out.push((more ? `${cellName(c, r)} の鏡で${turn(i)}へ` : `${cellName(c, r)} の鏡まで${l.now ? '' : '（その先は、もう消えた）'}`) + (v.gear ? when(i) : '') + grey);
      else if (home) out.push(goal ? `${stone(goal, v)}の所へ、もどってきた` : '光を出した所へ、もどってきた');
      else if (goal) out.push(`${stone(goal, v)}に着いて、火がうつった`);
      else if (b) out.push(`${bead(b.name)} を通る${when(i)}${i === l.pale ? '（半分だけともって、消えた）' : ''}${grey}`);
    else if (c < 0 || r < 0 || c >= v.w || r >= v.h) out.push((v.lamps.some(e => e[0] === c && e[1] === r) ? '灯りに当たった' : '盤の外へ出た') + when(i));
      else if (grey) out.push(`${cellName(c, r)}${grey}`);
  }
  if (l.hit) out.push('あなたに当たって、止まった'); const [c, r] = l.path[end], run = l.now && end && end < l.path.length - 1 ? `　いま ${cellName(c, r)}${when(end)}` : '', gap = co && Math.round(l.late);
    const lamp = v.lamps.find(e => e[0] === l.path[0][0] && e[1] === l.path[0][1]), from = v.fire != null && (lamp ? stone(lamp, v) : '手');
    return `${from ? `${from}から出た光` : lamps ? `灯り ${k + 1} の光` : k ? 'かけらから出た光' : '灯りの光'}${l.now ? '' : '（残像）'}${gap ? `（灯り ${2 - k} の ${gap} マスあとに出た）` : ''}：${out.join(' → ') || (l.now ? 'まっすぐ進んでいる' : 'もう、ほとんど消えた')}${run}`;
}
function text(v, key) {
  if (key) { const k = EYES.indexOf(key); return !v.cards[k] ? '' : `灯り ${k + 1} の札：${v.cards[k].length ? v.cards[k].join(' → ') : 'あなたには、まっ白に見える（仲間の目にだけ、読める）'}`; }
  const has = (l, c, r) => l.find(e => e.c === c && e.r === r), one = v.fire != null, two = !one && v.lamps.length > 1, kind = k => v.mirrors.some(m => m.kind === k && !m.moon),
    any = f => v.beads.some(b => f.test(b.name)), dead = v.dead || [], kid = one && v.lamps.find(e => inside(v, e)), outer = v.lamps.filter(e => e !== kid);
  const cell = (c, r) => {
    const k = v.lamps.findIndex(e => e[0] === c && e[1] === r); if (k >= 0) return ` ${two ? '灯燈'[k] : one && inside(v, [c, r]) ? '子' : one && k !== v.fire ? '暗' : '灯'} `; if (dead[0] === c && dead[1] === r) return ' 暗 ';
      if (c < 0 || r < 0 || c >= v.w || r >= v.h) return ' 　 ';
    const m = has(v.mirrors, c, r), b = has(v.beads, c, r); if (m) { const t = '／＼'[m.way];
      return m.moon ? `(${t})` : m.kind === 'part' ? `<${t}>` : m.kind === 'mine' ? `|${t}|` : ` ${t} `;
      } return b ? ` ${b.name === 'T' ? '双' : bead(b.name)} ` : has(v.stands, c, r) ? ' ＿ ' : v.seat?.[0] === c && v.seat[1] === r ? ' 座 ' : ' ・ ';
  };
  const row = r => range(v.w + 2).map(i => cell(i - 1, r)).join(''), out = ['     ' + range(v.w).map(c => `  ${'ABCDEFGH'[c]} `).join('')], from = ([c, r,
    d]) => `${d > 1 ? cellName(c, 0)[0] + ' の列' : r + 1 + ' の行'}の${WAY[d ^ 1]}がわから${WAY[d]}へ向いている`;
  for (let r = -1; r <= v.h; r++) if (r >= 0 && r < v.h || [...v.lamps, dead].some(e => e[1] === r)) out.push(`${r >= 0 && r < v.h ? r + 1 : ' '} ${row(r)}`);
  out.push([two ? '灯・燈 灯り 1 と 2' : one ? '灯 火のある灯ろう　暗 火のない灯ろう' : '灯 灯り', kid && '子 石の子（人の形の、小さい石の像。両手を前に出している）', v.seat && '座 石の子がいた、平たい台座（足あとが 2 つ残っている。のれる）', kind('ice') && '／ ＼ 氷づけの鏡（動かない）', kind('turn') && (v.gear ? '／ ＼ 歯車の台にのった鏡' : '／ ＼ 鏡'),
    v.mirrors.some(m => m.moon) && '(／) (＼) 軸で回る丸い鏡',
    kind('mine') && '|／| |＼| あなたの鏡', kind('part') && '<／> <＼> かけらの鏡', v.stands.some(e => !e.set) && '＿ あいている台',
    any(/\d/) && '①② 点のある丸い珠', any(/[a-f]/) && '１２ 点のある四角い珠', any(/[A-H]/) && '字は、記号のある珠', any(/T/) && '双 二人のしるしの珠'].filter(Boolean).join('　'));
  if (kid) out.push(`石の子は、${cellName(kid[0], kid[1])} に立って、${WAY[kid[2]]}を向いている。手の上${v.lamps[v.fire] === kid ? 'に、火がある' : 'は、からっぽ'}`);
  if (v.hand) out.push('あなたの手に、火がある（庭の中では、へらない）'); else if (one && v.fire < 0 && !v.over) out.push('庭の火は、仲間の手にある');
  out.push(one ? `${outer.includes(v.lamps[v.fire]) ? `火のある灯ろうは、${from(v.lamps[v.fire])}。` : ''}火のない灯ろうは、${outer.filter(e => e !== v.lamps[v.fire]).map(from).join('・')}`
    : v.lamps.map((l, k) => `${two ? `灯り ${k + 1} ` : '灯り'}は、${from(l)}`).join('。'));
  if (v.dead) out.push(`${v.dead[1] + 1} の行の${WAY[v.dead[2] ^ 1]}がわに、火の消えた灯ろう（四角の印。${WAY[v.dead[2]]}へ向いている）。灯りには、丸の印`);
  if (two && !any(/[A-HT]/)) out.push('灯り 1 には丸、灯り 2 には四角の印がある'); if (v.left) out.push(`${one ? '棚' : '灯りのそば'}に、残っている鏡 ${v.left[0]} 枚${v.left[1] ? '・かけらの鏡 1 枚' : ''}`);
  if (v.stuck >= 0) out.push(`${cellName(v.stands[v.stuck].c, v.stands[v.stuck].r)} の台は、がたがたゆれただけ（立てる鏡が、もう残っていない）`); if (v.dead && v.stuck === -2) out.push('火の消えた灯ろうは、こわれていて、火がつかない');
  v.lights.forEach((l, k) => { if (l) out.push(trail(v, l, k)); });
  const lit = v.beads.filter(b => b.lit.length).sort((a, b) => dot(a) - dot(b)), spun = v.mirrors.filter(m => m.spun.length); if (lit.length) out.push('ともっている珠：' + lit.map(b => bead(b.name)).join('・'));
  for (const b of v.beads) { const at = cellName(b.c, b.r); if (b.half) out.push(`${at} の二人の珠が、半分だけともって、ふるえている`);
    if (b.gap) out.push(`${at} の二人の珠の足もとに、灯り ${b.gap.k + 1} の光の色の点が ${b.gap.n} こ${b.gap.n < GAP ? '' : '（いっぱい）'}。先に着いてから、1 マス進むごとに、1 こふえた`); }
  v.done.forEach((d, k) => { if (d && !v.over) out.push(`灯り ${k + 1} は、札のとおりに走りきって、火が大きく燃えたまま`); });
  if (spun.length) out.push('丸い鏡の足もとに、回った跡：' + spun.map(m => `${cellName(m.c, m.r)} に ${m.spun.length} 本（${m.spun.length > 1 ? '内がわから ' : ''}${m.spun.map(k => '灯り ' + (k + 1)).join('・')} の色）`).join('、')); return out.join('\n');
}
const dot = b => /\d/.test(b.name) ? +b.name : 'abcdef'.indexOf(b.name) + 1;           // 点の数（記号の珠は 0。盤の順のまま）
const grid = v => ({ w: v.w, h: v.h, s: 2.2 }), SAY = { 鏡を立てる: 'に鏡を立てる', 鏡をうつす: 'へ鏡をうつす', かけらを立てる: 'にかけらを立てる', 鏡に替える: 'を鏡に替える', はずす: 'の鏡をはずす', まわす: 'をまわす' };
const watch = (a, p) => { for (let n = 0; n < 400 && (n < 3 || a.q.view(p).lights.some(l => l?.now)); n++) a.tick(); };   // 光が走りおわるまで
const act = (e, name, ...labels) => ({ name, act: (a, p) => { for (const l of labels) touch(a, spot(p, a.q.view(p), e), l); } });
const acts = v => [...v.mirrors.filter(m => m.kind === 'turn').map(m => act(m, `${cellName(m.c, m.r)} をまわす`, 'まわす')), ...v.stands.map(e => act(e,
  `${cellName(e.c, e.r)} ${v.mirrors.some(m => m.kind === 'part' && m.c === e.c && m.r === e.r) ? SAY[e.next].replace('の鏡', 'のかけら') : SAY[e.next]}`, e.next)),
  // かけらと鏡の両方が残っている時：台に、鏡のほうを立てるのは、3 回さわる
  ...(v.left?.[0] && v.left[1] ? v.stands.filter(e => !e.set).map(e => act(e, `${cellName(e.c, e.r)} に鏡を立てる`, 'かけらを立てる', 'まわす', '鏡に替える')) : []),
  // ／ の鏡をはずすのは、2 回さわる
  ...v.stands.filter(e => e.next === 'まわす' && v.mirrors.some(m => m.kind === 'mine' && m.c === e.c && m.r === e.r)).map(e => act(e, `${cellName(e.c, e.r)} の鏡をはずす`, 'まわす', 'はずす')),
  ...(v.dead ? [{ name: '火の消えた灯ろうに、火をつける', act: (a, p) => touch(a, spot(p, v, { c: v.dead[0], r: v.dead[1] }), '灯りをつける') }] : []),
  // 2 人用は、つけた所で終わり（つける間が、答えの一部）。ほかは、光が走りおわるまで待つ
  // 火のない灯ろうは、手に火がある時だけ、さわれる。手に火があれば、立っているマスから、四つの向きへ光を出せる
  ...(v.fire != null ? v.lamps.flatMap(([c, r, d], k) => k === v.fire ? [{ name: `${stone([c, r, d], v)}から光を出す`, act: (a, p) => { before(a, p, [c, r, d]); watch(a, p); } }]
    : v.hand ? [{ name: `${stone([c, r, d], v)}に火をうつす`, act: (a, p) => touch(a, spot(p, v, { c, r }), '火をうつす') }] : []) : []),
  ...(v.hand?.length ? [2, 0, 3, 1].map(d => ({ name: `${WAY[d]}へ光を出す`, act: (a, p) => { aimed(a, d); watch(a, p); } })) : []),
  ...(v.fire != null ? [] : v.beads.some(b => /[A-HT]/.test(b.name)) ? v.lamps : v.lamps.slice(0, 1)).flatMap(([c, r], k, l) => [{ name: l.length > 1 ? `灯り ${k + 1} をつける` : '灯りをつける', act: (a,
    p) => {
    touch(a, spot(p, v, { c, r }), /^灯りをつける$|^つけ直す$/); if (!p.co) watch(a, p); } },
  ...(l.length > 1 ? [{ name: `灯り ${k + 1} の前に立つ`, act: (a, p) => { a.go(spot(p, v, { c, r }), 1.2); } }] : [])])];

export default { spec, make, check, solve: solveIt, duo, dumb, text, acts, grid, half };
