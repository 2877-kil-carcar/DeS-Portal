/* もふもふ冒険 2：いじわる天びん（scale）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
   盤の形（石の数・灯・氷・記録）は手で決め、どの石がどの役かと、勝てる置き方（sol）だけを、ここで選ぶ */
import {
  MARK, DESK, LEFT, RIGHT, DOWN, PICK, WEIGH, AGAIN, CLEAR, NEXT, RECALL,
  homeAt, panAt, total, first, code, spread, tip, mean, begun, state, twin, auto, shut, hit, tracks, byBack, may as able
} from '../../apps/gallery/adventure2-k-scale.js';
import { play } from './gate.mjs';

const row = (n, r = 0) => Array.from({ length: n }, (_, i) => [i - (n - 1) / 2, r]), at = (r, ...l) => l.map(c => [c, r]);
const LAY = {
  2: row(2), 3: row(3), 4: row(4), 5: row(5), 6: [...row(3, -0.5), ...row(3, 0.5)], 7: [...row(4, -0.5), ...row(3, 0.5)],
  8: [...row(4, -0.5), ...row(4, 0.5)], 9: [-0.86, 0, 0.86].flatMap(r => row(3, r))
};
/* 役の順に書いた盤。mix：役を石にわりあてる時に、まぜるか。plain：正直な天びんでも勝てるか
   （光を追いこむ盤と、分けられない氷のある盤は、いじわるだから勝てる）。old：前の段までの考えだけで置く人（下の OLD）。くっついた石は、となりどうしの番号にする */
const PAIR = at(0.5, -1.35, -0.65, 0.65, 1.35);
const plates = n => [...row(Math.ceil(n / 2), -0.72), ...row(Math.floor(n / 2), 0.72)];   // 2 人用：石の手前に、目で見た数の板が出るので、行をはなす
// 札の盤：石 i の数は tags[i]。own は、見る石 a の目が知っている石
const tagged = (tags, own, k, more) => ({ kind: 'tag', n: tags.length, k, lay: plates(tags.length), tags, own, mix: true, ...more });
// 糸の盤：石を全部むすぶ糸（4 つなら 6 本、5 つなら 10 本）から、keep だけをのこす。石は空っぽで、光のいる 2 つだけが重い
const web = (n, k, lights, keep, old) => ({ kind: 'heavy', hollow: true, n, k, at: lights, keep, plain: false, old, lay: n < 5 ? [...at(-0.6, -0.95, 0.95), ...at(0.6, -0.95, 0.95)]
  : [[0, -0.85], [1.45, -0.2], [0.9, 0.85], [-0.9, 0.85], [-1.45, -0.2]] });
const spec = {
  50: [
    { kind: 'heavy', hollow: true, n: 3, k: 1, at: 1, goal: 2, put: [0, 0, 1], plain: false },          // 印の石が、はじめから皿にのっている：そのまま量ると、逃げられる
    web(4, 1, [0, 3], [[0, 1], [0, 2], [1, 3], [2, 3]], 'spare'),                        // 四角：ななめの 2 本を切る。つりあうと、同じ皿どうしの糸が切れる
    web(4, 1, [0, 1], [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3]], 'loaded'),               // 1 本だけ切る：その 2 つを皿にのせると、反対の金の糸が切れる。傾くと、のせない石どうしの糸が切れる
    // 五角：北の石から出る 4 本だけをのこす。いらない糸は 6 本で、狐は多いほうをとる → 1 回めは、いらない糸を 3 本、味方にのこす
    web(5, 2, [2, 4], [[0, 1], [0, 2], [0, 3], [0, 4]], 'greedy')
  ],
  51: [
    { kind: 'odd', n: 4, k: 1, at: 0, log: [[[1, 2, 0, 0], 1]], plain: true },
    { kind: 'odd', n: 7, k: 1, log: [[[1, 1, 1, 2, 2, 2, 0], 1], [[0, 0, 1, 1, 2, 0, 2], 0]], ice: [[1, 5]], mix: true, plain: true, old: 'solo' },
    { kind: 'odd', n: 6, k: 2, log: [[[1, 2, 2, 2, 1, 1], -1]], ice: [[0, 1], [2, 3]], lay: [...PAIR, ...at(-0.5, -0.65, 0.65)], plain: false, old: ['pure', 'lure'] },
    {
      kind: 'odd', n: 6, k: 3, goal: 0, up: true, ice: [[1, 2]], lay: [[0, -0.5], ...at(0.5, -0.9, -0.2), ...at(-0.5, -1.3, 1.3), [1, 0.5]],
      plain: false, old: 'aside'
    }
  ],
  53: [
    { kind: 'level', n: 4, k: 1, set: [1, 1, 2, 2], eyes: [[2, 1, 1, 2], [2, 2, 1, 1]], plain: true },
    { kind: 'level', n: 4, k: 2, set: [1, 1, 2, 2], plain: true, old: 'once' },
    {
      kind: 'level', n: 8, k: 1, set: [1, 1, 2, 2, 3, 3, 4, 4], lay: plates(8), eyes: [[1, 1, 2, 2, 3, 3, 4, 4], [3, 2, 1, 4, 2, 4, 3, 1]],
      mix: true, plain: true, old: 'settle'
    },
    // ゆれる 3 つは、まとめて同じ皿へ。それで合うのは、片方の目だけ → もう片方の目を、1 回めでとじさせる（同じ数なら左、のくせを使う）
    {
      kind: 'level', n: 7, k: 2, set: [1, 1, 2, 2, 3, 3, 4], lay: plates(7), eyes: [[3, 2, 4, 2, 3, 1, 1], [1, 4, 3, 1, 3, 2, 2]], sway: [0, 1, 2],
      mix: true, plain: false, old: ['once', 'calm']
    }
  ],
  52: [
    { kind: 'heavy', n: 2, k: 2, lies: 1, plain: true, old: 'even' },
    { kind: 'heavy', n: 6, k: 1, lies: 1, log: [[[1, 2, 1, 1, 2, 2], 1], [[1, 1, 1, 2, 2, 2], -1], [[0, 1, 1, 2, 2, 0], 0]], mix: true, plain: true, old: 'again' },
    { kind: 'heavy', n: 4, k: 4, lies: 1, plain: true, old: 'again' },
    { kind: 'heavy', n: 9, k: 4, lies: 1, put: [1, 1, 1, 2, 2, 2, 0, 0, 0], plain: true, old: 'again' }
  ],
  54: [
    // ①天びんだけで、2 人に教える　②2 人ともまよわせる　③片方にだけ、ぎりぎりで教える　④狐には分からない、つりあい（②〜④は、数の組も、氷も、それで 1 通りになる物を選んだ）
    tagged([1, 4, 2, 3], [0, 1], 1), tagged([1, 4, 6, 2, 5], [0, 1, 2], 1, { ice: [[0, 3]], old: 'direct' }),
    tagged([1, 2, 6, 3, 4, 5], [0, 1, 2], 1, { old: ['direct', 'hush'] }),
    tagged([1, 5, 2, 4], [0, 1], 1, { iron: 3, lay: row(4), seat: [2.6, 0], part: true, wake: true, old: ['glance', 'bare'] })
  ],
};

// ── 勝てる置き方をさがす ──
// units いっしょに動く石の組（皿にくっついた石は、動かない）／exact 石の見分けを、まとめられない盤
const units = b => {
  const l = [];
  for (let i = 0; i < total(b); i++) { if (i === b.nail) continue; const g = b.ice?.find(g => g.includes(i)); if (!g) l.push([i]); else if (g[0] === i) l.push(g); }
  return l;
};
const one = l => l.every(f => f.a === l[0].a), full = pl => pl.every(Boolean), exact = b => twin(b) || Array.isArray(b.at), goals = b => b.goal == null ? [] : [b.goal];
const won = (b, l) => auto(b) ? shut(b, l) && hit(b, l[0]) : one(l);
// 石の見分け：残っている形の中で、同じ働きの石は同じ名前（まとめて数えるため）
const role = (b, l, u) => exact(b) ? u.join()
  : u.map(i => (goals(b).includes(i) ? '*' : '') + l.filter(f => f.on.includes(i)).map(f => f.w[i] + ':' + f.m).join()).sort().join('&') + '/' + u.length;
function* places(b, l) {
  const by = new Map(); for (const u of units(b)) { const k = role(b, l, u); by.set(k, [...(by.get(k) || []), u]); } const types = [...by.values()];
  function* go(k, pl) {
    if (k === types.length) { yield pl; return; } const g = types[k];
    for (let a = 0; a <= g.length; a++) for (let c = 0; a + c <= g.length; c++) {
      const to = [...pl]; g.forEach((u, i) => { for (const s of u) to[s] = i < a ? 1 : i < a + c ? 2 : 0; }); yield* go(k + 1, to);
    }
  }
  yield* go(0, Array.from({ length: total(b) }, (_, i) => +(i === b.nail)));
}
/* 先まで全部しらべる。plain：天びんが、どの傾きを選んでも勝てるか（いじわるの決まりを使わない、別の確かめ方）
   may(pl, l, 前の置き方, b)：置いてよい形だけにしぼる（前の段の考えの人） */
function search(b, { plain = false, may = () => true } = {}) {
  const memo = new Map(), lies = b.lies || 0, own = [...units(b), ...(b.nail == null ? [] : [[b.nail]])];
  const name = (l, left, log) => left + '|' + (exact(b) ? l.map(f => f.a).join('/') : own.map(u => role(b, l, u)).sort().join(' ')) + (may.log ? log.map(code) : '');
  const honest = (l, pl, left) => [0, 1, -1].map(t => ({
    t, l: l.map(f => ({ ...f, m: f.m + (tip(f.w, pl) !== t) })).filter(f => f.m <= lies && lies - f.m <= left)
  })).filter(r => r.l.length);
  const next = (l, pl, left) => plain ? honest(l, pl, left) : [mean(b, l, pl, left)];
  const good = (l, pl, left, log) => next(l, pl, left - 1).every(r => b.kind === 'level' && full(pl) && !r.t || win(r.l, left - 1, [...log, pl]));
  function win(l, left, log = []) {
    if (auto(b) ? shut(b, l) : b.kind !== 'level' && one(l)) return won(b, l); if (!left) return false;
    const k = name(l, left, log); if (memo.has(k)) return memo.get(k); let ok = false;
    for (const pl of places(b, l)) if (may(pl, l, log, b) && good(l, pl, left, log)) { ok = pl; break; } memo.set(k, ok); return ok;
  }
  return {
    win: (left = b.k) => win(begun(b), left), wins: (l = begun(b), left = b.k) => [...places(b, l)].filter(pl => good(l, pl, left, [])),
    all: () => [...places(b, begun(b))].length
  };
}
/* 札（tag）の、1 回の量り方を全部しらべる（左右を入れかえた物は 1 つと数える）。k の tell とは、別の書き方：
   たてに青の石のならび、よこにだいだいの石のならびを書いたマス目で、傾きの合わないマスを消し、つぎに、開いた列・まよう列を見くらべて消す
   返り値の 1 つ：{ pl, say 考えた回ごとの「O 開いた・- まよった」（青・だいだい）, left さいごに残るマスの数, won, a・b その目の数を、1 つでもへらしたか } */
const orders = l => l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map(o => [x, ...o])), TRIAL = new Map();
function trials(b) {
  const id = JSON.stringify([b.tags, b.own, b.iron, b.ice, b.wake]); if (TRIAL.has(id)) return TRIAL.get(id);
  const ids = b.tags.map((_, i) => i), sides = [true, false].map(own => ids.filter(i => b.own.includes(i) === own)), lists = sides.map(l => orders(l.map(i => b.tags[i]))), out = [];
  for (let c = 1; c < 3 ** total(b); c++) {
    const pl = spread(c, total(b)), way = pl.map(v => [0, 1, -1][v]); if (pl.find(Boolean) !== 1 || b.ice?.some(g => pl[g[0]] !== pl[g[1]])) continue;
    const [A, B] = lists.map((l, k) => l.map(o => o.reduce((n, w, j) => n + w * way[sides[k][j]], 0))), fix = b.iron ? b.iron * way[b.n] : 0, t = Math.sign(A[0] + B[0] + fix);
    let on = A.flatMap((x, i) => B.flatMap((y, j) => Math.sign(x + y + fix) === t ? [[i, j]] : [])); const say = [];
    for (;;) {
      const lone = k => m => on.filter(o => o[k] === m[k]).length === 1, x = lone(0), y = lone(1); say.push([x([0, 0]) ? 'O' : '-', y([0, 0]) ? 'O' : '-'].join(''));
      const to = on.filter(m => x(m) === x([0, 0]) && y(m) === y([0, 0])); if (to.length === on.length) break; on = to;
    }
    const a = on.filter(m => !m[0]).length < B.length, z = on.filter(m => !m[1]).length < A.length;
    out.push({ pl, say, left: on.length, won: say.at(-1) === 'OO' && (!b.wake || on.length > 1), a, b: z });
  }
  TRIAL.set(id, out); return out;
}
// ── 前の段までの考えだけの人。置いてよい形（tag は、量り方の 1 つ（trials）を見て、それでよいと思うか） ──
const count = (pl, t) => pl.filter(v => v === t).length, same = (a, b) => a.every((v, i) => v === b[i]) || a.every((v, i) => v === [0, 2, 1][b[i]]);
const up = f => f.w.findIndex(w => w > 20) >= 0, sus = (l, d) => new Set(l.filter(f => up(f) === d).map(f => f.a));
const OLD = {
  spare: pl => pl.includes(0),                                                        // のせない石を、のこす（50①の考え）
  loaded: pl => full(pl),                                                             // 全部のせる（50②の考え）
  greedy: (pl, l, log, b) => log.length > 0 || [0, 1, -1].some(t => shut(b, l.filter(f => tip(f.w, pl) === t))),   // 1 回めで、いらない糸を全部切ろうとする（50②③の考え）
  aside: (pl, l, log, b) => goals(b).every(i => !pl[i]),                               // 印の石は、いつも台に残す
  solo: (pl, l) => { const s = [...new Set(l.map(f => f.a))]; return ![1, 2].some(t => s.filter(i => pl[i] === t).length > 1); },   // うたがわしい石は、1 つの皿に 1 つまで
  // 重いかもと軽いかもを、同じ皿にまぜない
  pure: (pl, l) => ![1, 2].some(t => [true, false].every(d => [...sus(l, d)].some(i => pl[i] === t))),
  lure: (pl, l, log, b) => { const [x, y] = b.ice.map(g => pl[g[0]]); return log.length || x && y && x !== y; },   // 氷の組どうしを、向かいあわせる（50②の考え）
  once: (pl, l, log) => !log.length && full(pl),                                      // 見えた重さを信じて、いきなり全部のせる（それで終わるつもり）
  settle: (pl, l, log) => log.length > 0 || !full(pl),                                // 1 回めは、重さを決めさせるために使う（②の考え）
  calm: (pl, l, log, b) => log.length > 0 || pl.every((v, i) => !v || b.sway.includes(i)),   // 1 回めは、ゆれている石だけを量る
  even: pl => count(pl, 1) === count(pl, 2) && count(pl, 1) > 0,                      // いつも同じ数をくらべる
  // 記録と同じ量り方をくり返すか、空の皿でためす
  again: (pl, l, log, b) => !pl.some(Boolean) || !b.log && !log.length || [...(b.log || []).map(r => r[0]), ...log].some(o => same(o, pl)),
  // ここから下は、札（tag）
  direct: x => x.say[0] === 'OO',                                                     // 天びんだけで、2 人に教える
  hush: x => x.say[0] === '--',                                                       // 2 人とも、まよわせる
  glance: x => x.say.length > 1,                                                      // たがいの目を見て分かる
  bare: (x, b) => !x.pl[b.n]                                                          // おもりを使わない
};
OLD.again.log = true;
const leaks = (b, old) => !old ? null : [old].flat().some(o => b.kind === 'tag' ? trials(b).some(x => x.won && OLD[o](x, b)) : !!search(b, { may: OLD[o] }).win());

// ── 作る・確かめる ──
const pick = (rnd, l) => l[Math.floor(rnd() * l.length)];
const shuffle = (rnd, l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
function make(rnd, want) {
  const { mix, plain, old, ...b } = structuredClone(want), n = b.n, ids = Array.from({ length: n }, (_, i) => i), to = mix ? shuffle(rnd, ids) : ids;
  const put = l => { const o = [...l]; l.slice(0, n).forEach((v, i) => { o[to[i]] = v; }); return o; };
  if (b.log) b.log = b.log.map(([pl, t]) => [put(pl), t]); b.lay ||= LAY[n];
  if (b.eyes) { b.eyes = b.eyes.map(put); if (rnd() < 0.5) b.eyes.reverse(); } if (b.sway) b.sway = b.sway.map(i => to[i]).sort();
  if (b.tags) { b.tags = put(b.tags); b.own = b.own.map(i => to[i]).sort(); if (rnd() < 0.5) b.own = ids.filter(i => !b.own.includes(i)); }
  if (b.ice && mix) {                                                                 // くっついた石は、となりどうし
    b.ice = b.ice.map(g => g.map(i => to[i]).sort((x, y) => x - y)); if (b.ice.some(([x, y]) => y - x !== 1 || b.lay[x][1] !== b.lay[y][1])) return null;
  }
  if (b.kind === 'tag') {                                                             // 案内に使う道：手のいちばん少ない物
    const l = trials(b).filter(x => x.won), few = l.sort((x, y) => count(y.pl, 0) - count(x.pl, 0))[0]; return few ? { ...b, sol: [code(few.pl)] } : null;
  }
  // 案内に使う道：いまの置き方から、さわる回数がいちばん少ない物（空の皿は、ほかにない時だけ）
  const S = search(b), sol = []; let l = begun(b), was = first(b);
  for (let left = b.k; left && !(auto(b) && shut(b, l)); left--) {
    const cost = pl => units(b).filter(([i]) => pl[i] !== was[i]).length + (pl.some(Boolean) ? 0 : 50), wins = S.wins(l, left), low = Math.min(...wins.map(cost));
    if (!wins.length) return null; const pl = pick(rnd, wins.filter(pl => cost(pl) === low)), r = mean(b, l, pl, left - 1);
    sol.push(code(pl)); was = pl; if (b.kind === 'level' && full(pl) && !r.t) break; l = r.l;
  }
  return { ...b, sol };
}
// trials と、規則（k の state）が、同じ答えになるか。まばらに 40 通りをくらべる
const SPREAD = Array.from({ length: 40 }, (_, i) => i / 40), same3 = (b, x) => {
  const s = state(b, [1, code(x.pl), 0, 0, 0, 0, 0]); return s.waves.map(w => w.open.map(o => o ? 'O' : '-').join('')).join() === x.say.join() && s.l.length === x.left;
};
function check(id, s, b) {
  const want = spec[id][s], leak = leaks(b, want.old), said = leak == null ? '—' : leak ? '解ける' : '解けない';
  if (b.kind === 'tag') {
    const all = trials(b), w = all.filter(x => x.won), v = [1, ...b.sol, 0, 0, 0, 0, 0], real = SPREAD.every(i => { const x = all[Math.floor(i * all.length)]; return same3(b, x); });
    return {
      ok: w.length > 0 && !leak && real && state(b, v).open.every(Boolean),
      values: { 石: b.n, 灯: b.k, 勝てる量り方: `${all.length} 通りに ${w.length}`, 話: w.map(x => x.say.join('→') + '（残る ' + x.left + '）').join('・'), 前の考えで: said }
    };
  }
  const wins = search(b).wins().length, plain = !!search(b, { plain: true }).win(), less = !!search(b).win(b.k - 1);
  const v = [0, 0, 0, 0, 0, 0, 0]; b.sol.forEach((c, i) => { v[0]++; v[1 + i] = c; }); const end = state(b, v), solid = b.kind === 'level' ? end.done : won(b, end.l);
  return {
    ok: wins > 0 && plain === want.plain && !less && !leak && solid,
    values: {
      石: b.n, 灯: b.k, '1 回めの勝ち': `${search(b).all()} 型に ${wins}`, 正直な天びんでも: plain ? '勝てる' : '勝てない',
      '灯が 1 つ少ないと': less ? '解ける' : '解けない', 前の考えで: said
    }
  };
}
// ── 解く ──
const PLAN = new Map();
// 盤（見える物から組み立てた物でもよい）の、勝てる置き方の列。同じ盤なら、2 度は計算しない
function plan(b) {
  const key = JSON.stringify([b.kind, b.n, b.k, b.hollow, b.at, b.goal, b.up, b.nail, b.ice, b.log, b.lies, b.set, b.keep, b.eyes, b.sway, b.tags, b.own, b.iron, b.wake]); if (PLAN.has(key)) return PLAN.get(key);
  const m = make(() => 0.5, b); PLAN.set(key, m.sol.map(c => spread(c, total(b)))); return PLAN.get(key);
}
// view から、盤を組み立てる。eyes：2 つの目に見えた物
function read(v, eyes) {
  const pl = r => v.now.map((_, i) => r.l.includes(i) ? 1 : r.r.includes(i) ? 2 : 0), log = v.rows.filter(r => r.old).map(r => [pl(r), r.t]), some = l => l.length > 1 ? l : l[0];
  return {
    kind: v.kind, n: v.n, k: v.k, hollow: v.hollow, lies: v.moon, iron: v.iron, up: v.up, set: v.set, ...(v.ice.length && { ice: v.ice }), ...(v.nail >= 0 && { nail: v.nail }),
    ...(v.lits.length && { at: some(v.lits) }), ...(v.goal.length && { goal: v.goal[0] }), ...(log.length && { log }),
    ...(v.keep.length && { keep: v.keep }), ...(v.kind === 'tag' && { own: v.own, wake: v.wake, tags: eyes.a.map((l, i) => (v.own.includes(i) ? l : eyes.b[i])[0]) }),
    ...(v.kind === 'level' && v.still.length && { eyes: [eyes.a, eyes.b].map(l => l.flat()), sway: v.now.flatMap((_, i) => v.still.includes(i) ? [] : [i]) })
  };
}
// look()：見る石を回って、2 つの目に見えた物 { a, b } を返す／who(石, 皿)：その石を動かす人（2 人なら、目によって変わる）
function drive(a, p, look, who = () => a) {
  if (a.q.view(p).left < a.q.view(p).k) a.use(p.reset, 'はじめから'); const s = p.v[0], b = p.st[s], eyes = twin(b) ? look() : null;
  const now = () => state(b, p.v.slice(2)).now, end = () => p.v[0] !== s || a.q.solved(p.id), rest = () => { for (const t = a.t + 4; a.t < t && !end();) a.tick(); };
  let last = a; const turn = o => { if (o !== last) last.wait(0.6); last = o; };          // 人が替わる時は、前の人の手が届くまで待つ
  for (const pl of plan(read(a.q.view(p), eyes))) {
    for (let i = 0; i < pl.length; i++) if (now()[i] !== pl[i]) {
      const c = homeAt(p, b, i), side = pl[i] || now()[i], label = pl[i] ? [LEFT, RIGHT][side - 1] : DOWN, o = who(i, side), q = o.p(p.id);
      const free = able(o.q.view(q), i, 1); turn(o);
      if (side === 1 || !free) play(o, q, { at: c, act: label }); else if (!byBack(o, c, label)) throw new Error(`${MARK[i]}を動かせない`);
    }
    turn(a); a.use(p.commit, WEIGH); if (a.q.view(p).over) { rest(); return; }
  }
  const l = state(b, p.v.slice(2)).l; if (one(l)) play(a, p, { at: homeAt(p, b, l[0].a), act: PICK }); rest();
}
// ── 考えないボット ──
const equal = (rnd, b) => {
  let pl; if (b.n < 3) return [0, 0].map(() => Math.floor(rnd() * 3));
  do { pl = Array.from({ length: total(b) }, (_, i) => +(i === b.nail)); for (const u of units(b)) { const v = Math.floor(rnd() * 3); for (const i of u) pl[i] = v; } }
  while (!b.hollow && count(pl, 1) !== count(pl, 2) || !pl.some(Boolean)); return pl;
};
// 左右同じ数を（空っぽの石なら、いくつでも）、でたらめにのせて量る（level のさいごの灯だけは、全部のせる）。だめなら、灯をともしなおす。1 操作 1.2 秒
function wild(b, rnd) {
  let ops = 0;
  if (b.kind === 'tag') {
    const l = trials(b), n = Math.ceil(Math.log(1 - rnd()) / Math.log(1 - l.filter(x => x.won).length / l.length));
    ops = n * (b.k * (total(b) * 0.6 + 1) + 1); return { win: true, ops, sec: ops * 1.2 };
  }
  let was = first(b); while (ops < 20000) {
    let l = begun(b);
    for (let left = b.k; left && !(auto(b) && shut(b, l)); left--) {
      const pl = b.kind === 'level' && left === 1 ? was.map(() => 1 + Math.floor(rnd() * 2)) : equal(rnd, b), r = mean(b, l, pl, left - 1);
      ops += units(b).filter(([i]) => pl[i] !== was[i]).length + 1; was = pl; if (b.kind === 'level' && full(pl) && !r.t) return { win: true, ops, sec: ops * 1.2 }; l = r.l;
    }
    if (b.kind !== 'level') {                                                         // 1 つに決まっていれば、順にさわって当たる
      if (!auto(b)) ops += Math.ceil(b.n / 2); if (won(b, l)) return { win: true, ops, sec: ops * 1.2 };
    } ops++;
  }
  return { win: false, ops, sec: ops * 1.2 };
}

// ── 文字での見え方 ──
const EYE = { a: '見る石 1 の目（青）', b: '見る石 2 の目（だいだい）' }, SLOPE = { 1: '左が下がった', 0: 'つりあった', '-1': '右が下がった' };
let iron = 99; const MARK_OF = i => i === iron ? 'おもり' : MARK[i], names = l => l.map(MARK_OF).join(' ') || 'なし';
const EYE_OF = { a: '青い目', b: 'だいだいの目' }, gaze = (open, still) => open.map((o, k) => `${EYE_OF['ab'[k]]}は、${o ? still ? 'ぱっちり開いて、光っている' : 'ぱっちり開いた' : still ? '半分とじて、まよっている' : 'まよったまま'}`).join('　');
const M = i => MARK[i], both = l => l.map(M).join('と');
const twins = v => v.kind === 'level' || v.kind === 'tag', dots = (v, l) => l.map((n, i) => `${MARK[i]} ${v.kind === 'level' ? '●'.repeat(n[0]) : n.join('・')}`).join('　');
function slab(v) {
  const n = v.n, lamps = v.rows.filter(r => r.old).length + v.k, kinds = [...new Set(v.set)].sort((x, y) => y - x);   // kinds：石の大きさ（重い順）
  if (v.kind === 'level') {
    const size = kinds.map((w, i) => `${kinds[2] ? `${i + 1} 番めに大きい` : i ? '小さい' : '大きい'}石が ${v.set.filter(x => x === w).length} つ`).join('・');
    return `絵：青い目と、だいだいの目が、天びんを見ている。${v.still.length === n ? 'どちらの目の上にも、雪の結晶がある。' : ''}皿には、石が ${n} つ全部のっている（${size}）。天びんは、まっすぐ`;
  }
  if (v.kind === 'tag') return `絵：上の段に、半分とじた青い目と、半分とじただいだいの目。青い目の下の石は、${v.own.length} つは、しるしが 1 つだけで、のこりは、しるしがいくつも重なっている。だいだいの目の下では、その逆。`
    + 'まん中に天びん。その下の段では、どちらの目も、ぱっちり開いていて、石のしるしが、みんな 1 つずつになっている' + (v.wake ? '。いちばん下に、狐の顔。狐の横の石は、どれも、しるしが重なったまま' : '');
  if (v.keep.length) return `絵：石が ${n} つ、盤と同じならびで、えがいてある。金色の太い糸で、むすばれている：${v.keep.map(both).join('・')}。ほかに、糸はない`;
  if (v.up) return `絵：石が ${n} つ、雪の上にならんでいる。1 つだけ、ふわりと浮いている。その石のまわりに、二重の丸がある`;
  if (v.kind === 'odd') return `絵が 2 つ、上と下にある。どちらも石が ${n} つ。上の絵では、1 つだけ深くしずんでいる。下の絵では、1 つだけ浮いている`;
  return `絵：石が ${n} つ、雪の上にならんでいる。1 つだけ、深くしずんでいる` + (v.goal.length ? '。しずんだ石のまわりに、二重の丸がある' : '')
    + (v.moon ? `。その下に、灯が ${lamps} つ、輪になっていて、そのうちの 1 つだけが、丸でかこんだ月になっている` : '');
}
// 光と、解けた時・だめだった時の文
function glow(v) {
  const on = both(v.lits), heavy = v.air ? 'ふわりと浮いた' : 'ドスンとしずんだ', sad = '狐の耳が、しゅんとたれた', grin = '狐が、にやりと笑った';
  const has = (l, r) => l.some(o => o.join() === r.join()), some = (name, l) => l.length ? [name + '：' + l.map(both).join('・')] : [];
  const web = v.keep.length ? [...some('金色の太い糸', v.may.filter(r => has(v.keep, r))), ...some('青白い細い糸', v.may.filter(r => !has(v.keep, r))), ...some('切れて、暗いあとだけになった、金色の糸', v.keep.filter(r => !has(v.may, r)))] : [];
  if (v.over) {
    if (web.length) return [...web, `のこった糸が、石板の絵と、ぴったり同じ形になって、明るく光った。${sad}`];
    if (v.kind === 'level') return [`全部の石がのって、つりあった。${v.shut.a || v.shut.b ? '開いている目' : '青い目の重さで量っても、だいだいの目'}の重さで量っても、左右は同じ。${sad}`];
    if (v.kind === 'tag') return [`青い目でも、だいだいの目でも、石の数が、みんな 1 つずつになった。両方の皿が光っている${v.wake ? '。狐の白い数は、重なったまま。' + sad : ''}`];
    const last = v.from.map(([i, j]) => `${M(i)}から${M(j)}へ逃げた所で、つかまった。`).join('');
    return [`${last && v.lits.length < 2 ? '光は、' + last : ''}${on}から光がとび出そうとして、行く所がなく、もどってきた。${on}が、${heavy}。${sad}`];
  }
  if (v.to >= 0) return [`${M(v.pick)}から光がぬけ出して、${M(v.to)}へ逃げこんだ。${M(v.to)}のほうが、${heavy}。${grin}`];
  if (v.spy) return [`2 つの目は、両方とも開いた。でも、狐の白い数も、みんな 1 つずつになった。${grin}`];
  if (web.length && v.miss) return [...web, `灯が、みんな消えた。糸の形が、石板の絵とちがう。光は、のこった糸の上を、行ったり来たりしている。${grin}`];
  if (v.wrong) return [`光は${on}に追いつめられた。${on}が、${heavy}。でも、石板の絵とちがう。${grin}`];
  if (v.rest.length) return [`灯が、みんな消えた。光は、${v.rest.map(M).join('・')}のあいだを、行ったり来たりしている。${grin}`];
  if (v.miss && v.lits.length) return [`灯が、みんな消えた。光は、まだ逃げられた：${on}が、${heavy}。${grin}`];
  if (v.miss) return [`灯が、みんな消えた。${v.kind === 'tag' ? 'まよったままの目が、まだある' + (v.wake ? '。' + grin : '') : 'つりあわないまま。' + grin}`];
  const pick = v.pick >= 0 && v.choose ? [v.plain ? `${M(v.pick)}は、しずみも浮きもしない。ただの石だった` : `さっき選んだ石：${M(v.pick)}`] : [];
  if (!v.lits.length) return pick.length || twins(v) ? pick : ['光は、石の中にかくれていて、見えない'];
  const run = v.from.map(([i, j]) => `${M(i)}から${M(j)}へ`).join('・'), pull = v.kind !== 'odd' ? '' : v.air ? '。青い光で、石を上へ持ちあげている' : '。だいだい色の光で、石を下へ引いている';
  // まだ光の入れる石：台のふちの明かり。光が 2 つなら、台と台をむすぶ糸
  const may = web.length ? ['台と台が、光の糸で、むすばれている', ...web] : v.may.length ? [`台のふちが、ほんのり明るい石：${v.may.flat().map(M).join(' ')}`] : [];
  if (v.tie) may.push('量る時、狐の頭が、左右に大きくゆれて、しばらくまよっていた');
  return [...may, `光：${run ? `${v.kind === 'odd' ? 'いまの置き方になって' : '量ったら'}、${run}逃げた。` : v.from.length ? 'いまの置き方になって、光の向きが変わった。' : ''}${on}の中で、ゆれている${pull}`];
}
function text(v, key) {
  iron = v.iron ? v.n : 99; const all = v.now.map((_, i) => i), on = t => names(all.filter(i => v.now[i] === t));
  if (v.gap) { iron = v.n; all.pop(); } if (key === '0') return slab(v);
  if (key != null) return v.eyes[key] ? `${v.kind === 'level' ? '石の中の、光のつぶ' : '石ごとの、数の札'}が、板にうつっている：${dots(v, v.eyes[key])}` : '';
  const sees = Object.keys(EYE).filter(e => v.eyes[e]), other = Object.keys(EYE).filter(e => !v.eyes[e]), what = v.kind === 'level' ? '光のつぶ' : '数の札';
  return [
    `左の皿：${on(1)}　右の皿：${on(2)}　台の上：${on(0)}`, `天びん：${v.tilt == null ? 'つっかえ棒で、止めてある' : SLOPE[v.tilt]}　灯は、あと ${v.left} つ`,
    v.wake ? '天びんの上の狐は、目をあけて、天びんと、2 つの目を、じっと見ている' : v.kind === 'tag' ? '天びんの上の狐は、目をとじて、ねむっている' : '天びんの上の狐は、体を台に向けて、顔は左の皿のほうを見ている',
    ...(v.hollow ? ['石は、どれも、うすい氷の玉で、中は空っぽ'] : []),
    ...(v.kind === 'tag' ? [`記録の石の左右に、石の目が 2 つあって、たがいを見ている。${gaze(v.open, true)}`] : []),
    ...(v.kind === 'level' ? ['左の皿のふちは青く、右の皿のふちは、だいだい色にぬってある'] : []),
    ...(v.kind === 'tag' ? [`台のふちが青い石：${names(v.own)}　台のふちが、だいだい色の石：${names(all.filter(i => i < v.n && !v.own.includes(i)))}`] : []),
    ...(v.hand != null ? [v.hand ? `あなたの目は、${v.hand === 'a' ? '青' : 'だいだい'}` : 'あなたは、まだ、どちらの見る石も見ていない'] : []),
    ...(v.goal.length ? [`${both(v.goal)}のまわりに、決め石と同じ二重の丸がある`] : []), ...(v.nail >= 0 ? [`${M(v.nail)}は、左の皿に、氷でくっついている`] : []),
    ...v.ice.map(g => `${both(g)}は、氷でくっついている`), ...(v.iron ? [v.gap ? '石の横に、空いた台が 1 つある' : `おもりには、${v.iron} とほってある（だれにでも見える）`] : []),
    ...(v.moon ? [`天びんの狐の額に、丸でかこんだ月が ${v.moon} つ`] : []),
    // 2 つの目：1 度見れば、段が変わっても、盤の前で見える
    ...(sees.length ? [`石の手前に、見る石で見た${what}が、ずっと見えている（段が変わっても、見に行かなくてよい）`] : []),
    ...(sees.length ? [!v.still.length ? '光のつぶは、石の中で、ゆらゆら動いている' : v.still.length === v.n ? `${what}は、どの石も、氷の中で止まっている`
      : `${names(v.still)}の光のつぶは、氷の中で止まっている。${names(all.filter(i => !v.still.includes(i)))}の光のつぶは、ゆらゆら動いている`] : []),
    ...sees.map(e => {
      const s = [...new Set(v.shift[e].flat())].sort((x, y) => x - y);
      return `${EYE[e]}：${v.shut[e] ? 'とじている。とじる前は、' : ''}${dots(v, v.eyes[e])}${s.length ? `　← 量ったら、${s.map(M).join('・')}の${v.kind === 'tag' ? '数がへった' : '光のつぶが変わった'}` : ''}`;
    }),
    ...(v.wake ? [`狐の目に見える数（白）：${dots(v, v.fox)}`] : []),
    ...(v.wave.length ? ['量ったあと、2 つの目が動いた順：', ...v.wave.map((w, i) =>
      `${i + 1}　${i ? 'たがいの目を見たあと' : '天びんが止まった時'}：${gaze(w.open)}${sees.map(e => `　〔${EYE_OF[e]}：${dots(v, w[e])}〕`).join('')}`)] : []),
    ...(sees.length && other.length ? [`${other.map(e => EYE[e]).join('と')}に、何が見えるかは、分からない`] : []), ...(v.stir && other.length ? ['あなたには見えない目で、何かが変わる音がした'] : []),
    ...(v.rows.length ? ['記録の石：', ...v.rows.map((r, i) =>
      `${i + 1}　左〔${names(r.l)}〕と右〔${names(r.r)}〕　${SLOPE[r.t]}${r.old ? '（はじめから、ほってあった）' : ''}${r.lie ? '　← 月の印がついた' : ''}`)] : []),
    ...(v.cut ? [`光の糸が、${v.cut[0]} 本から ${v.cut[1]} 本になった`] : []),
    ...(v.next ? [`記録の石に、うすく残っている形：左〔${names(v.next.l)}〕と右〔${names(v.next.r)}〕（さっき、${v.rows.length + 1} 回めに量った形）`] : []), ...glow(v)
  ].join('\n');
}
// 記録の石の前に立って、置き方 want になるまでさわる
const recall = want => (a, p) => {
  const s = state(p.st[p.v[0]], p.v.slice(2)), l = tracks(s), n = (l.indexOf(want) - l.indexOf(code(s.now)) + l.length) % l.length;
  for (const x of [0.72, -0.72, 0, 1.6, -1.6, 2.3, -2.3]) {
    try { a.go({ x: p.x + x, z: p.z + DESK[1] - 0.45 }, 0.3); } catch { continue; } a.me.ry = 0; if (a.q.aim(a.me)?.label !== RECALL) continue;
    for (let i = 0; i < n; i++) a.act(RECALL); return true;
  } return false;
};
function acts(v) {
  if (v.over) return [{ name: NEXT, act: (a, p) => play(a, p, { at: p.commit, act: NEXT }) }];
  iron = v.iron ? v.n : 99; const all = v.now.map((_, i) => i), lead = all.filter(i => i !== v.nail && !v.ice.some(g => g.includes(i) && g[0] !== i));
  const name = i => (v.ice.find(g => g[0] === i) || [i]).map(MARK_OF).join('と'), home = (p, i) => homeAt(p, p.st[p.v[0]], i);
  const push = act => [{ name: act, act: (a, p) => play(a, p, { at: p.commit, act }) }];
  const left = (i, label) => (a, p) => { play(a, p, { at: home(p, i), act: label }); }, right = (i, label) => (a, p) => byBack(a, home(p, i), label);
  if (!v.left) return [...(v.choose ? all.map(i => ({ name: `${MARK[i]}を選ぶ`, act: left(i, PICK) })) : []), ...push(AGAIN)];
  const pl = r => code(v.now.map((_, i) => r.l.includes(i) ? 1 : r.r.includes(i) ? 2 : 0)), now = code(v.now), back = r => r && pl(r) && pl(r) !== now;
  const clear = d => (a, p) => { const { x, z } = panAt(p, d); a.go({ x, z: z - 1.6 }, 0.3); a.act(CLEAR); };
  // もうそこにある石は、そのままでよい（つづけて書いた動きが、止まらないように）
  // 2 人の時は、自分の目の分だけ。右の皿にしか置けない人は、「さわる」が右の皿になる
  const can = (i, d) => able(v, i, d), far = i => can(i, 1) ? right : left;
  return [
    ...lead.flatMap(i => [
      ...(can(i, 1) ? [{ name: `${name(i)}を左の皿へ`, act: v.now[i] === 1 ? () => {} : left(i, LEFT) }] : []),
      ...(can(i, 2) ? [{ name: `${name(i)}を右の皿へ`, act: v.now[i] === 2 ? () => {} : far(i)(i, RIGHT) }] : []),
      ...(v.now[i] && can(i, v.now[i]) ? [{ name: `${name(i)}をおろす`, act: v.now[i] === 1 ? left(i, DOWN) : far(i)(i, DOWN) }] : [])
    ]),
    ...[1, 2].filter(d => v.now.some((t, i) => t === d && i !== v.nail && can(i, d))).map(d => ({ name: `${d === 1 ? '左' : '右'}の皿をあける`, act: clear(d) })),
    ...v.rows.flatMap((r, i) => back(r) ? [{ name: `記録 ${i + 1} のとおりに置く`, act: recall(pl(r)) }] : []),
    ...(back(v.next) ? [{ name: 'うすく残っている形に置く', act: recall(pl(v.next)) }] : []), ...push(WEIGH)
  ];
}

export default {
  spec, make, check, text, acts,
  // 片方の目だけで、ありえる重さの並び（level）／その目の数を 1 つでもへらす（片方だけ見れば、よさそうな）量り方の数（tag）
  half: (b, e) => b.kind === 'tag' ? trials(b).filter(x => x[e]).length : begun({ ...b, eyes: null }).length,
  // 1 度見た物は目に残るので、見る石を回るのは、はじめの段だけ
  solve: (a, p) => drive(a, p, () => { for (const e of ['a', 'b']) if (!a.q.view(p).eyes[e]) a.eye(p, e); return a.q.view(p).eyes; }),
  // 2 人が、1 つずつ見る石に立つ。そのあとは、盤で、見える物を伝えあう
  duo: (a, b, p) => drive(a, p, () => {
    const seen = () => [a.q.view(p).eyes.a, b.q.view(b.p(p.id)).eyes.b], e = k => a.q.eyes(p).find(e => e.key === k);
    if (!seen().every(Boolean)) { b.send([{ to: e('b'), stop: 0.8 }]); a.go(e('a'), 0.8); while (!b.idle) a.tick(); a.wait(0.5); } return { a: seen()[0], b: seen()[1] };
  }, (i, d) => able(a.q.view(p), i, d) ? a : b),
  dumb: { でたらめ: (b, rnd) => wild(b, rnd), 近道: (b, rnd, id, s) => { const old = spec[id][s].old, win = !old || leaks(b, old); return { win, ops: 10, sec: 12 }; } },
};
