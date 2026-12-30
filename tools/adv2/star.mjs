/* もふもふ冒険 2：星石（star）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
   作る・確かめる・ボットの頭は、同じ 1 つの解き手（answers：規則を式に書きかえて、小さな SAT で解く）。
   書きかえが正しい事は、小さいでたらめな盤で、全部の置き方を規則の wrong にきいた答えと、見くらべて確かめる（agree） */
import { light, wrong, body, loops, fits, turned, skyCell, spin, steer, cell, crank, FAR } from '../../apps/gallery/adventure2-k-star.js';
import { STEP, near } from '../../apps/gallery/adventure2-kit.js';
import { mulberry } from './walk.mjs';

const span = n => Array.from({ length: n }, (_, i) => i), one = (l, rnd) => l[Math.floor(rnd() * l.length)], sorted = l => [...l].sort((a, b) => a - b).join();
const str = of => of.map(v => v < 0 ? '.' : String.fromCharCode(97 + v)).join(''), nums = s => [...s].map(c => c === '.' ? -1 : c.charCodeAt(0) - 97);
const groups = of => { const l = []; of.forEach((v, i) => { if (v >= 0) (l[v] ||= []).push(i); }); return l.filter(Boolean); };
const take = (rnd, l, k) => { const a = [...l], o = []; while (o.length < k && a.length) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; };

/* 段の条件：w h 大きさ・m 見える星の数・tall 高い石の数・kind その段の考え
   shade 高い石のかげ／top 高い石だけの囲み／erase はじめから 2 つ立つ囲みを、となりの高い星で直す／lure 消すためだけの星 1 つで、2 つの囲みを直す
   turn 印が 2 通りに合う空／blank 印のない空／pole 星の石が中心／slide ずれている空
   low 黒い星／feed 面より囲みが少ない／mine 黒い星を自分で置く／tower 高い石の上に置く
   gap 囲みの数がちがう 2 枚／veil 見えない星 2 つ／anti さかさの絵／help・mutual 2 色（mb は青の数）／free 囲みに色がない */
const spec = {
  55: [
    { w: 5, h: 4, m: 5, tall: 1, kind: 'shade' }, { w: 5, h: 5, m: 5, tall: 5, kind: 'top' }, { w: 6, h: 5, m: 5, tall: 5, kind: 'erase' },
    { w: 6, h: 5, m: 4, tall: 4, kind: 'lure' }
  ],
  56: [
    { w: 5, h: 5, m: 5, tall: 4, kind: 'turn' }, { w: 5, h: 5, m: 6, tall: 4, kind: 'blank' }, { w: 5, h: 5, m: 5, tall: 3, kind: 'pole', part: 1 },
    { w: 5, h: 5, m: 6, tall: 3, kind: 'slide', part: 1 }
  ],
  57: [
    { w: 5, h: 5, m: 5, tall: 0, kind: 'low' }, { w: 5, h: 5, m: 3, tall: 0, kind: 'feed' }, { w: 6, h: 6, m: 7, tall: 0, kind: 'mine', part: 1 },
    { w: 6, h: 6, m: 6, tall: 9, kind: 'tower', part: 1 }
  ],
  58: [{ w: 6, h: 5, m: 5, tall: 0, kind: 'gap' }, { w: 6, h: 6, m: 6, tall: 0, kind: 'veil' }, { w: 6, h: 6, m: 6, tall: 0, kind: 'anti' }],
  59: [{ w: 5, h: 5, m: 6, mb: 3, kind: 'help' }, { w: 5, h: 4, m: 5, mb: 5, kind: 'mutual' }, { w: 5, h: 5, m: 5, mb: 4, kind: 'free' }],
};

// ── 解き手 ──
/* 小さな SAT。変数は 1〜n、節は ±番号の列。返り値：変数ごとの 1 か −1。答えがなければ null。行きづまるたびに、理由を 1 つの節にして覚える */
function sat(n, clauses) {
  const val = new Int8Array(n + 1), why = [], level = new Int32Array(n + 1), heat = new Float64Array(n + 1), trail = [], marks = [];
  const watch = span(2 * n + 2).map(() => []), side = l => l > 0 ? 2 * l : 1 - 2 * l, is = l => l > 0 ? val[l] : -val[-l]; let head = 0, bump = 1;
  const put = (l, c) => { const v = Math.abs(l); val[v] = l > 0 ? 1 : -1; why[v] = c; level[v] = marks.length; trail.push(l); };
  const add = c => { watch[side(c[0])].push(c); watch[side(c[1])].push(c); };
  for (const raw of clauses) {
    const c = [...new Set(raw)]; if (c.some(l => c.includes(-l))) continue; if (!c.length || c.length === 1 && is(c[0]) < 0) return null;
    if (c.length > 1) add(c); else if (!is(c[0])) put(c[0], null);
  }
  const push = () => {                                                                // 決まった物から、決まる物を全部たどる。つじつまが合わなければ、その節
    while (head < trail.length) {
      const no = -trail[head++], l = watch[side(no)]; let k = 0;
      for (let i = 0; i < l.length; i++) {
        const c = l[i]; if (c[0] === no) { c[0] = c[1]; c[1] = no; } if (is(c[0]) > 0) { l[k++] = c; continue; }
        let j = 2; while (j < c.length && is(c[j]) < 0) j++;
        if (j < c.length) { c[1] = c[j]; c[j] = no; watch[side(c[1])].push(c); continue; } l[k++] = c;
        if (is(c[0]) < 0) { while (++i < l.length) l[k++] = l[i]; l.length = k; return c; } put(c[0], c);
      }
      l.length = k;
    }
    return null;
  };
  for (;;) {
    let c = push();
    if (!c) {
      let v = 0; for (let i = 1; i <= n; i++) if (!val[i] && (!v || heat[i] > heat[v])) v = i; if (!v) return val;
      marks.push(trail.length); put(-v, null); continue;
    }
    if (!marks.length) return null; const met = new Set(), out = []; let open = 0, i = trail.length, p = 0;
    do {
      for (const l of c) {
        const v = Math.abs(l); if (l === p || met.has(v) || !level[v]) continue; met.add(v); heat[v] += bump; if (level[v] === marks.length) open++;
          else out.push(l);
      }
      do p = trail[--i]; while (!met.has(Math.abs(p))); c = why[Math.abs(p)]; open--;
    } while (open);
    out.sort((a, b) => level[Math.abs(b)] - level[Math.abs(a)]); const back = out.length ? level[Math.abs(out[0])] : 0, cut = marks[back];
    while (trail.length > cut) val[Math.abs(trail.pop())] = 0; marks.length = back; head = trail.length;
    const learn = [-p, ...out]; if (learn.length > 1) add(learn); put(-p, learn); bump *= 1.05;
    if (bump > 1e100) { for (let v = 1; v <= n; v++) heat[v] *= 1e-100; bump = 1; }
  }
}
const colors = b => b.two ? [1, 3] : [1], close = (b, i, j) => Math.max(Math.abs(i % b.w - j % b.w), Math.abs(Math.floor(i / b.w) - Math.floor(j / b.w))) < 2;
/* 盤 b の答えの列（limit まで）：[{ see 見えている星 [[マス, 色]…], all 立っている星の全部, dark 黒い星のマス }]。空は、答えの向きにある物とする。
   see がちがう物だけを、別の答えと数える。黒い星を自分で置く盤は、置き場所も全部ためす（at を書けば、そこだけ）
   考えのたりない解き手：plain うすれた星があってはいけない／honest 自分の立てる星は、うすれてはいけない／ban 星を立てない石／blind 黒い星の面を見ない／key 絵 1 枚だけ */
function answers(b, { limit = 2, at = null, plain, honest, ban = [], blind, key } = {}) {
  const out = [], N = b.w * b.h, two = !!b.two;
  for (const dark of b.mine == null ? [b.dark || []] : at != null ? [[at]] : span(N).map(i => [i])) {
    const cls = [], ks = colors(b), given = [...b.give || [], ...(b.veil || []).map(i => [i, 1])]; let n = 0; const v = () => ++n;
    const S = ks.map(() => span(N).map(v)), B = ks.map(() => span(N).map(v)), from = ks.map(() => span(N).map(() => []));   // S 星がある・B 見えている・from そこを照らす物
    for (let i = 0; i < N; i++) { if (two) cls.push([-S[0][i], -S[1][i]]); if (dark.includes(i) || ban.includes(i)) cls.push([-S[0][i]]); }
    for (const [i, k] of given) cls.push([S[ks.indexOf(k)][i]]);
    if (two) {                                                                        // 2 色の光は、星で止まる：1 マスずつ伝える
      for (const [dx, dy] of STEP) {
        const L = ks.map(() => span(N).map(v));
        for (let i = 0; i < N; i++) for (const k of [0, 1]) {
          const c = i % b.w - dx, r = Math.floor(i / b.w) - dy, x = L[k][i]; from[k][i].push(x); if (c < 0 || r < 0 || c >= b.w || r >= b.h) { cls.push([-x]);
            continue; }
          const j = r * b.w + c, s = S[k][j], o = S[1 - k][j], y = L[k][j]; cls.push([-s, x], [-y, s, o, x], [-x, s, y], [-x, -o]);
        }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j && close(b, i, j)) for (const k of [0, 1]) from[k][i].push(S[k][j]);
    } else {
      const face = dark.map(() => [[], [], [], []]);
      for (let a = 0; a < N; a++) if (!dark.includes(a)) {                            // 1 色なら、星は光をさえぎらない：1 つずつ立てて、規則の light にきく
        const g = light(b, span(N).map(i => +(i === a)), dark); g.lit.forEach((x, i) => { if (x && i !== a) from[0][i].push(S[0][a]); });
        g.faces.forEach((f, k) => f.forEach((x, d) => { if (x) face[k][d].push(S[0][a]); }));
      }
      if (!blind) cls.push(...face.flat());
    }
    ks.forEach((c, k) => span(N).forEach(i => {
      const s = S[k][i], e = B[k][i]; cls.push([-e, s], [e, -s, ...from[k][i]], ...from[k][i].map(x => [-e, -x]));
      if (plain || honest && !given.some(g => g[0] === i)) cls.push([-s, e]);
    }));
    const maps = b.of ? [[b.of, [0], 0]] : [[b.a, b.free ? [0, 1] : [0], 0], [b.b, b.free ? [0, 1] : [two ? 1 : 0], b.anti]].filter((_,
      i) => !key || key === 'ab'[i]);
    const inside = new Set();
    for (const [t, cs, anti] of maps) for (const g of groups(nums(t))) {
      const l = g.flatMap(i => cs.map(k => B[k][i])); l.forEach(x => inside.add(x));
      if (anti) l.forEach(x => cls.push([-x, ...l.filter(y => y !== x)])); else { cls.push(l);
        l.forEach((x, i) => l.slice(i + 1).forEach(y => cls.push([-x, -y]))); }
    }
    const list = (m, V, f = () => true) => span(N).flatMap(i => ks.flatMap((c, k) => m[V[k][i]] > 0 && f(V[k][i]) ? [[i, c]] : []));
    while (out.length < limit) {
      const m = sat(n, cls); if (!m) break; out.push({ see: list(m, B, x => inside.has(x)), all: list(m, S), dark: dark[0] ?? -1 });
        cls.push([...key && two ? B.flat() : inside].map(x => m[x] > 0 ? -x : x));   // 1 枚だけの時は、もう 1 色の星もくらべる
    }
    if (out.length >= limit) break;
  }
  return out;
}
const code = l => sorted(l.map(([i, k]) => i * 4 + k)), count = (b, o) => answers(b, { limit: 9, ...o }).length;
/* 規則の書きかえが、本当の規則と同じか：小さいでたらめな盤で、全部の置き方を wrong にきき、答えの集まりをくらべる。ちがう盤があれば、それを返す */
function agree(rnd, rounds = 24) {
  for (let n = 0; n < rounds; n++) {
    const two = n % 3 === 2, w = two && n % 2 ? 5 : 3, h = !two ? 3 : n % 2 ? 1 : 2, N = w * h, cut = m => str(span(N).map(() => Math.floor(rnd() * m))), pair = two || n % 3 === 1;
    const b = { w, h, tall: two ? [] : take(rnd, span(N), n % 4), ...pair ? { a: cut(3), b: cut(3) } : { of: cut(3) }, ...two && { two: 1, free: n % 2 },
      ...pair && !two && { anti: n % 2 } };
    if (!pair && n % 2) b.dark = take(rnd, [4, 7], 1); if (!two && n % 5 < 2) b.veil = take(rnd, span(N).filter(i => !b.dark?.includes(i)), 1);
      const all = new Set();
    for (let x = 0; x < (two ? 3 : 2) ** N; x++) {
      const m = span(N).map(i => two ? [0, 1, 3][Math.floor(x / 3 ** i) % 3] : x >> i & 1);
        if (b.dark?.some(i => m[i]) || wrong(b, body(b, m)).length) continue;
      const real = m.map((k, i) => b.veil?.includes(i) ? 1 : k), { hit } = light(b, real, b.dark);
        all.add(code(real.flatMap((k, i) => k && hit[i] == null ? [[i, k]] : [])));
    }
    if ([...all].sort().join('|') !== answers(b, { limit: 1e4 }).map(l => code(l.see)).sort().join('|')) return b;
  }
  return null;
}

// ── 囲みを育てる・直す ──
const beside = (w, h, i) => STEP.flatMap(([x, y]) => { const c = i % w + x, r = Math.floor(i / w) + y;
  return c >= 0 && c < w && r >= 0 && r < h ? [r * w + c] : []; });
const whole = (w, h, l) => {
  const left = new Set(l), todo = [l[0]]; left.delete(l[0]); while (todo.length) for (const e of beside(w, h, todo.pop())) if (left.delete(e)) todo.push(e);
    return !left.size;
};
// seeds：囲みごとの、はじめのマスの列／lock 育てない囲み
function grow(rnd, w, h, seeds, lock = []) {
  const of = new Array(w * h).fill(-1), pow = seeds.map(() => rnd() + 0.05); seeds.forEach((l, i) => l.forEach(c => { of[c] = i; }));
  for (;;) {
    const l = []; of.forEach((v, i) => { if (v < 0) for (const e of beside(w, h, i)) if (of[e] >= 0 && !lock.includes(of[e])) l.push([i, of[e]]); });
    if (!l.length) return of.includes(-1) ? null : of;
    let k = rnd() * l.reduce((s, e) => s + pow[e[1]], 0), j = 0; while ((k -= pow[l[j][1]]) > 0 && j < l.length - 1) j++; of[l[j][0]] = l[j][1];
  }
}
/* 別の答え other() → その星のマスの列（なければ null）が出るたびに、そのマスを、となりの囲みへうつす。layers 絵ごとの囲みの番号・keep 動かさないマス */
function repair(rnd, w, h, layers, keep, other, lock = []) {
  for (let n = 0; n < 90; n++) {
    const o = other(), l = []; if (!o) return layers.every(of => groups(of).every(l => whole(w, h, l)));
    for (const of of layers) for (const c of o) {
      const v = of[c], rest = of.flatMap((x, i) => x === v && i !== c ? [i] : []);
        if (v < 0 || keep.includes(c) || lock.includes(v) || !rest.length || !whole(w, h, rest)) continue;
      for (const e of new Set(beside(w, h, c).map(e => of[e]))) if (e >= 0 && e !== v && !lock.includes(e)) l.push([of, c, e]);
    }
    if (!l.length) return false; const [of, c, e] = one(l, rnd); of[c] = e;
  }
  return false;
}
// 星を 1 つだけ立てた時の、光のかかるマス to と、とどく面 face（黒い星 1 つぶん）
const reach = (b, dark = []) => {
  const to = [], face = [[], [], [], []];
  for (let a = 0; a < b.w * b.h; a++) {
    if (dark.includes(a)) { to.push([]); continue; } const g = light(b, span(b.w * b.h).map(i => +(i === a)), dark);
    to.push(g.lit.flatMap((x, i) => x && i !== a ? [i] : [])); g.faces[0]?.forEach((x, d) => { if (x) face[d].push(a); });
  }
  return { to, face };
};

// ── 空 ──
// 2 か所を中心に回して、空がぴったり重なる組 [はじめの中心, つぎの中心]。はじめから立っている星の光の中は、中心にできない
const pivots = b => {
  const m = new Array(b.w * b.h).fill(0); for (const [i, k] of b.give || []) m[i] = k; const lit = light(b, m).lit, out = [];
  const open = m.flatMap((k, i) => k || lit[i] || b.tall.includes(i) ? [] : [i]), go = (k, i, n) => { for (; n > 0 && k; n--) k = turned(b, k, i); return k; };
  for (const i of open) for (const j of open) if (i !== j) for (let n = 1; n < 4; n++) {
    const k = go(go(b.sky, i, n), j, (8 - b.sky.t - n) % 4); if (k && !k.t && !k.x && !k.y) { out.push([i, j]); break; }
  }
  return { open, out };
};
// 黒い星の場所が、囲みの数だけから分かるか：k こ（2〜3）の囲みが、k − 1 の行（列）におさまる所の数
const packed = (g, line) => {
  const rows = g.map(l => new Set(l.map(line))); let n = 0;
  rows.forEach((a, i) => rows.slice(0, i).forEach((b, j) => {
    const two = new Set([...a, ...b]); n += two.size === 1; if (two.size === 2) n += rows.slice(0, j).filter(c => [...c].every(r => two.has(r))).length;
  }));
  return n;
};

// ── 盤を作る ──
const SKY = ['turn', 'blank', 'pole', 'slide'], DARK = ['low', 'feed', 'mine', 'tower'], PAIR = ['gap', 'veil', 'anti'];
function make(rnd, c) {
  if (c.mb) return colored(rnd, c); const { w, h, m, kind } = c, N = w * h, all = span(N),
    inner = all.filter(i => i % w && i % w < w - 1 && i >= w && i < N - w);
  // 印が 2 通りに合う盤：まん中をはさんで向かいあう、2 つの高い石にだけ、印がある
  const even = kind === 'turn' ? (i => [i, N - 1 - i])(Math.floor(rnd() * (N - 1) / 2)) : [];
  const T = [...even, ...take(rnd, all.filter(i => !even.includes(i)), c.tall - even.length)].sort((a, b) => a - b), high = i => T.includes(i);
  const D = DARK.includes(kind) ? take(rnd, inner.filter(i => high(i) === (kind === 'tower')), 1) : [], b = { w, h, tall: T }, { to, face } = reach(b, D);
  const clash = (i, j) => to[i].includes(j) || to[j].includes(i), lay = must => {     // 光のかからない m 個。must：先に選ぶ、マスの列の列（どれか 1 つずつ）
    for (let n = 0; n < 40; n++) {
      const l = [], ok = c => !D.includes(c) && !l.includes(c) && !l.some(e => clash(e, c)); let fine = true;
      for (const f of must) if (!l.some(c => f.includes(c))) { const k = f.filter(ok); if (!k.length) { fine = false; break; } l.push(one(k, rnd)); }
      while (fine && l.length < m) { const k = all.filter(ok); if (!k.length) break; l.push(one(k, rnd)); } if (fine && l.length === m) return l;
    }
    return null;
  };
  let must = D.length && kind !== 'feed' ? face : [], hi = [];                        // hi：高い石だけの囲み
  if (kind === 'top') { const a = one(T, rnd), e = T.find(i => i !== a && beside(w, h, a).includes(i)); if (e == null) return null; hi = [[a, e]]; }
  if (kind === 'tower') { const d = one([0, 2], rnd); if (face.some(l => !l.length)) return null; hi = [d, d + 1].map(d => [one(face[d], rnd)]);
    }   // 黒い星をはさんで 2 つ
  const S = lay([...hi.map(l => [l[0]]), ...must]); if (!S || hi.some(l => l.slice(1).some(i => S.includes(i)))) return null;   // S 見える星
  const top = S.filter(high); if (kind !== 'tower' && top.length !== (['top', 'erase'].includes(kind) ? 1 : 0)) return null;
  // 立ててもよい、うすれる星：見える星を照らさず、光を浴びている低い石
  const dim = i => !high(i) && !D.includes(i) && !S.includes(i) && !S.some(s => to[i].includes(s)), seeds = S.map(i => [i]), off = [];
    let give = [], veil = null;
  if (kind === 'erase') {
    const g = one(all.filter(i => dim(i) && to[top[0]].includes(i)), rnd), o = one(S.filter(i => !high(i) && g != null && !clash(i, g)), rnd);
      if (o == null) return null;
    off.push(g); give = [o, g]; seeds[S.indexOf(o)].push(g);
  } else if (kind === 'lure') {
    const d = one(all.filter(dim), rnd), g = d == null ? [] : take(rnd, to[d].filter(i => dim(i) && !S.some(s => to[s].includes(i))), 2), o = take(rnd, S, 2);
    if (g.length < 2 || clash(...g) || clash(o[0], g[0]) || clash(o[1], g[1])) return null; off.push(...g, d); give = [o[0], g[0], o[1], g[1]];
    g.forEach((e, k) => seeds[S.indexOf(o[k])].push(e));
  } else if (kind === 'feed') {
    const F = all.filter(dim), l = F.flatMap(i => F.filter(j => i < j && clash(i, j)).map(j => [i, j]))
      .filter(l => face.every(f => [...S, ...l].some(i => f.includes(i))) && !face.every(f => S.some(i => f.includes(i)))); if (!l.length) return null;
        off.push(...one(l, rnd));
  } else if (kind === 'veil') veil = take(rnd, S, 2);
  Object.assign(b, { sol: [...S, ...off].filter(i => !veil?.includes(i)).map(i => [i, 1]), ...give.length && { give: give.map(i => [i, 1]) },
    ...veil && { veil }, ...c.part && { part: 1 } });
  const corner = all.slice().reverse().find(i => !high(i) && !S.includes(i) && i !== D[0]);   // 自分で置く石が、はじめに立つ所：南東の角のほうの、答えでない低い石
  if (D.length) Object.assign(b, c.part ? { mine: corner, at: D[0] } : { dark: D });
  const lock = hi.map(l => S.indexOf(l[0])); hi.forEach((l, k) => { seeds[lock[k]] = l; }); const layers = [grow(rnd, w, h, seeds, lock)];
    if (!layers[0]) return null;
  if (kind === 'anti') {                                                              // 2〜3 個ずつの組と、星のない小さい囲み
    const l = take(rnd, S, m), team = [l.splice(0, 2), l.splice(0, 2), l], empty = take(rnd, all.filter(i => !S.includes(i)), 4), who = [...team.flatMap((k,
      i) => k.map(() => i)), 3, 4, 5, 6];
    const of = grow(rnd, w, h, [...team.flat(), ...empty].map(i => [i]), [m, m + 1])?.map(v => who[v]);
      if (!of || !groups(of).every(l => whole(w, h, l))) return null; layers.push(of);
  } else if (PAIR.includes(kind)) { layers.push(grow(rnd, w, h, seeds)); if (kind === 'gap') { const x = Math.floor(rnd() * m);
    layers[0] = layers[0].map(v => v === x ? -1 : v - (v > x)); } }
  const write = () => Object.assign(b, PAIR.includes(kind) ? { a: str(layers[0]), b: str(layers[1]),
    ...kind === 'anti' && { anti: 1 } } : { of: str(layers[0]) }), key = sorted(S);
  const other = () => {
    write(); const far = l => l.find(o => sorted(o.see.map(e => e[0])) !== key || b.at != null && o.dark !== b.at);
    const o = far(answers(b, { at: b.at })) || b.at != null && far(answers(b)); return o ? o.see.map(e => e[0]).filter(i => !S.includes(i)) : null;
  };
  if (!repair(rnd, w, h, layers, [...S, ...off], other, lock)) return null; write(); if (!SKY.includes(kind)) return worth(b, c) ? b : null;
  if (kind !== 'blank') b.marks = even.length ? even : 1; const poses = [];
  if (kind === 'turn') poses.push({ t: 1, x: 0, y: 0 }); else if (kind === 'blank') for (let t = 1; t < 4; t++) poses.push({ t, x: 0, y: 0 });
  else if (kind === 'pole') for (let x = -3; x < 4; x++) for (let y = -3; y < 4; y++) { if (Math.abs(x) + Math.abs(y) > 1) poses.push({ t: 3, x, y }); }
  else for (const k of [-2, 2]) poses.push({ t: 0, x: k, y: 0 }, { t: 0, x: 0, y: k });
  if (c.part) b.pole = corner;
  for (const sky of take(rnd, poses, poses.length)) {
    b.sky = sky; if (kind !== 'slide') { if (worth(b, c)) return b; continue; }
    for (let n = 0; n < 6; n++) {                                                     // 答えの星 2 つを、はじめから立てる。星の石は、その光の中から始まる
      b.give = take(rnd, S, 2).map(i => [i, 1]); const lit = b.give.flatMap(([i]) => to[i]);
        b.pole = one(all.filter(i => lit.includes(i) && !high(i) && !S.includes(i)), rnd);
      if (b.pole != null && worth(b, c)) return b;
    }
  }
  return null;
}
function colored(rnd, c) {
  const { w, h, m, mb, kind } = c, N = w * h, k = new Array(N).fill(0), b = { w, h, tall: [], two: 1 }, left = [m, mb], loose = kind === 'free';
  for (let n = 0; n < 300 && left[0] + left[1]; n++) {
    const q = left[0] && (!left[1] || rnd() < 0.5) ? 0 : 1, i = Math.floor(rnd() * N), col = [1, 3][loose ? Math.floor(rnd() * 2) : q];
    if (k[i] || k.some((e, j) => e === col && close(b, i, j))) continue; k[i] = col; left[q]--;
  }
  if (left[0] + left[1] || Object.keys(light(b, k).hit).length) return null;
  const S = k.flatMap((e, i) => e ? [[i, e]] : []), key = code(S), seeds = loose ? [S] : [1, 3].map(q => S.filter(e => e[1] === q)), give = loose ? [one(S,
    rnd)] : null;
  const layers = seeds.map(l => grow(rnd, w, h, l.map(e => [e[0]]))), keep = S.map(e => e[0]);
  const write = () => Object.assign(b, { a: str(layers[0]), b: loose ? '.'.repeat(N) : str(layers[1]), ...loose && { free: 1, give }, sol: S });
  const other = () => { write(); const o = answers(b).find(o => code(o.see) !== key); return o ? o.see.map(e => e[0]).filter(i => !keep.includes(i)) : null; };
  if (!repair(rnd, w, h, layers, keep, other)) return null; write(); if (!loose) return worth(b, c) ? b : null;
  for (let t = 0; t < 40; t++) {                                                      // 2 人に分ける：m こを a、のこりを b へ
    const mine = take(rnd, span(m + mb), m), rest = span(m + mb).filter(i => !mine.includes(i)); b.a = str(layers[0].map(v => mine.indexOf(v)));
      b.b = str(layers[0].map(v => rest.indexOf(v)));
    if (worth(b, c)) return b;
  }
  return null;
}

// ── その段の考えが、どうしても要るか：考えのたりない解き手の、答えの数 ──
function facts(b, c) {
  const { kind } = c, all = span(b.w * b.h), g = b.of && groups(nums(b.of)), bare = { ...b, mine: undefined, at: undefined };
  const own = b.sol.filter(e => !b.give?.some(g => g[0] === e[0])), v = { 自分で立てる: own.length }; if (b.give) v.はじめから = b.give.length;
  if (kind === 'shade' || kind === 'top') v.高い石を気にしない = count({ ...b, tall: [] }); if (kind === 'top') v.低い石だけ = count(b, { ban: b.tall });
  if (kind === 'erase') { v.うすれたらだめと思う = count(b, { plain: true }); v.低い石だけ = count(b, { ban: b.tall }); }
  if (kind === 'lure' || kind === 'feed') v.自分の星はうすれないと思う = count(b, { honest: true });
  if (SKY.includes(kind)) {
    const at = k => { const of = str(loops(b, k)); return groups(nums(of)).length < g.length ? 0 : count({ w: b.w, h: b.h, tall: b.tall, of }); };
    v.ほかの向きの答え = [1, 2, 3].map(t => at({ t, x: 0, y: 0 })).join('/');
      if (kind === 'turn') v.印の合う向き = [0, 1, 2, 3].filter(t => fits(b, { t, x: 0, y: 0 })).join('');
  }
  if (kind === 'pole' || kind === 'slide') {
    let n = 0; for (let t = 0; t < 4; t++) for (let x = -FAR; x <= FAR; x++) for (let y = -FAR; y <= FAR; y++) n += fits(b, { t, x, y }); v.印の合う所 = n;
    v.一度に重なる中心 = all.filter(i => !b.tall.includes(i) && [1, 2, 3].some(n => { let k = b.sky; for (; n > 0 && k; n--) k = turned(b, k, i);
      return k && !k.t && !k.x && !k.y; })).length;
  }
  if (kind === 'slide') {
    const { open, out } = pivots(b); v.中心にできる石 = open.length; v.二度の組 = out.length; v.組のさいごが答え = +out.every(([, j]) => b.sol.some(l => l[0] === j));
  }
  if (kind === 'low' || kind === 'feed') v.面を気にしない = answers(b, { limit: 30, blind: true }).length;
  if (kind === 'mine' || kind === 'tower') v.黒い星なし = count({ ...bare, dark: [] });
  if (kind === 'mine') v.おさまる組 = packed(g, i => Math.floor(i / b.w)) + '/' + packed(g, i => i % b.w);
  if (kind === 'tower') {
    const l = all.filter(i => answers({ ...bare, dark: [i] }, { limit: 1, blind: true }).length); v.低い石に置く = l.filter(i => !b.tall.includes(i)).length;
      v.上に置ける所 = l.length - v.低い石に置く;
  }
  if (PAIR.includes(kind)) { v.囲みの数 = [b.a, b.b].map(t => groups(nums(t)).length).join('/'); v.aだけ = half(b, 'a'); if (kind !== 'anti') v.bだけ = half(b, 'b'); }
  if (kind === 'veil') { const A = nums(b.a), B = nums(b.b); v.見えない星を知らない = count({ ...b, veil: undefined });
    v.絵の重なり = b.veil.map(i => all.filter(e => A[e] === A[i] && B[e] === B[i]).length).join('/'); }
  if (kind === 'anti') { v.両方本当 = count({ ...b, anti: 0 }); v.小さい囲み = groups(nums(b.b)).filter(l => l.length < 4).length; }
  if (kind === 'help' || kind === 'mutual') [v.赤だけで立つ, v.青だけで立つ] = [b.a, b.b].map(of => count({ w: b.w, h: b.h, tall: [], of }));
  if (kind === 'free') v.赤と青の絵と思う = count({ ...b, free: 0 }) + count({ ...b, free: 0, a: b.b, b: b.a });
  return v;
}
// 前の段までの考えだけで解ける置き方の数（0 でなければ、その段の考えは要らない）
const old = (v, c) => ({
  shade: () => v.高い石を気にしない, top: () => v.高い石を気にしない + v.低い石だけ, erase: () => v.うすれたらだめと思う + v.低い石だけ, lure: () => v.自分の星はうすれないと思う,
  turn: () => +v.ほかの向きの答え.split('/')[1], blank: () => +(v.ほかの向きの答え !== '0/0/0'), pole: () => 0, slide: () => v.一度に重なる中心,
  low: () => 0, feed: () => v.自分の星はうすれないと思う, mine: () => v.黒い星なし, tower: () => v.黒い星なし + v.低い石に置く,
  gap: () => +(new Set(v.囲みの数.split('/')).size < 2), veil: () => 0, anti: () => v.両方本当, help: () => v.赤だけで立つ, mutual: () => v.赤だけで立つ + v.青だけで立つ,
  free: () => v.赤と青の絵と思う
})[c.kind]();
function worth(b, c, v = facts(b, c)) {
  const more = {
    turn: () => v.印の合う向き === '02' && +v.ほかの向きの答え.split('/')[0] > 0, pole: () => v.一度に重なる中心 === 1 && v.印の合う所 === 1,
    slide: () => v.印の合う所 === 1 && v.二度の組 > 0 && v.二度の組 < 3 && v.組のさいごが答え === 1, low: () => v.面を気にしない >= 3, feed: () => v.面を気にしない >= 9,
    mine: () => !/^0|0$/.test(v.おさまる組), tower: () => v.上に置ける所 > 1, gap: () => Math.min(v.aだけ, v.bだけ) >= 6, anti: () => v.aだけ >= 6 && v.小さい囲み > 0,
    veil: () => Math.min(v.aだけ, v.bだけ) >= 6 && v.見えない星を知らない >= 3 && Math.min(...v.絵の重なり.split('/')) > 1, help: () => v.青だけで立つ > 0 && half(b, 'a') >= 6
  }[c.kind];
  return old(v, c) === 0 && (!more || more());
}
// ── 確かめる ──
let twin = null;                                                                      // 規則の書きかえの見くらべは、1 回だけ
function check(id, s, b) {
  const c = spec[id][s], v = facts(b, c), out = answers(b), m = new Array(b.w * b.h).fill(0), at = b.at ?? b.pole ?? -1; for (const [i, k] of b.sol) m[i] = k;
  const home = { ...b, sky: null, pole: undefined }, real = m.map((k, i) => b.veil?.includes(i) ? 1 : k), { hit } = light(b, real,
    b.at != null ? [b.at] : b.dark), see = real.flatMap((k, i) => k && hit[i] == null ? [[i, k]] : []);
  twin ??= agree(mulberry(7)) ? 'ちがう' : 'おなじ';
  return { ok: out.length === 1 && twin === 'おなじ' && code(out[0].see) === code(see) && (b.at == null || out[0].dark === b.at) && !wrong(home, body(home, m,
    at)).length && worth(b, c, v),
    values: { 答え: out.length, 見える星: see.length, ...v } };
}
// 片方の見る石だけで、残る置き方の数（30 まで）
const half = (b, key) => answers({ ...b, veil: undefined }, { limit: 30, key }).length;

// ── 体で解く：見えた物（view）だけから考える ──
const LABEL = /^((赤い|青い)?星をともす|[赤青]くする|×をつける|×を消す)$/, TAKE = /を持つ$/, PUT = 'ここに立てる', TURN = '輪をまわす';
const face = (a, p, i) => {
  const c = cell(p, a.q.view(p), i), round = span(8).map(k => [{ x: c.x + Math.sin(k * Math.PI / 4), z: c.z + Math.cos(k * Math.PI / 4) }, 0.2]);   // だめなら、8 つの向きから
  for (const [to, stop] of [[c, 1.05], [c, 0.7], [c, 1.25], [c, 0.4], ...round]) {
    try { a.go(to, stop); } catch { continue; } a.me.ry = Math.atan2(c.x - a.me.x, c.z - a.me.z); const k = a.q.aim(a.me);
      if (k && near(k.at, c) < 0.1) return k;
  }
  throw new Error('石 ' + i + ' にさわれない');
};
const wind = (a, p) => { const c = crank(p, a.q.view(p)); a.go(c, 1.2); a.me.ry = Math.atan2(c.x - a.me.x, c.z - a.me.z); a.act(TURN); };
const set = (a, p, i, k) => { while (a.q.view(p).m[i] !== k) { face(a, p, i); a.act(LABEL); } };
const clear = (a, p, i) => { while (a.q.view(p).m[i] % 2) { face(a, p, i); a.act(LABEL); } };
// 見えた物から、答えの形の列 [{ stars: [[マス, 色]…], stone 自分で置く石のマス, home 空がぴったり重なる向き（はじめの向きから数えて） }…]（見えない星がいる盤は、ためす順）
function think(v, pics) {
  const b = { w: v.w, h: v.h, tall: v.tall, give: v.give.map(i => [i, v.m[i]]) }, form = (l, more) => l.map(e => ({ stars: e.all, stone: e.dark, ...more }));
  if (pics.length) return form(answers({ ...b, a: str(pics[0].of), b: str(pics[1].of), anti: pics[1].anti, two: v.two, free: v.free }, { limit: 40 }));
  if (!v.sky) return form(answers({ ...b, of: str(v.maps[0].of), ...v.mine < 0 ? { dark: v.dark } : { mine: v.mine } },
    { limit: 1 })).map(e => v.mine < 0 ? { ...e, stone: -1 } : e);
  for (let t = 0; t < 4; t++) {                                                       // 空：印が合い、星が立つ向き
    const back = (c, r) => { const [x, y] = spin(c - (v.w - 1) / 2 - v.sky.x, r - (v.h - 1) / 2 - v.sky.y, t);
      return Math.round(y + (v.h - 1) / 2) * v.w + Math.round(x + (v.w - 1) / 2); };
    const of = new Array(v.w * v.h).fill(-1); for (const [c, r, n] of v.cover) of[back(c, r)] = n;
      if (!v.points.every(l => v.tall.includes(back(...l)))) continue;
    const [l] = answers({ ...b, of: str(of) }, { limit: 1 }), home = (v.sky.turn + t) % 4;
    if (l) return form([l], { home, stone: v.pole ? l.all.map(e => e[0]).find(i => !v.tall.includes(i) && !v.give.includes(i)) : -1 });
  }
  throw new Error('答えが見つからない');
}
function perform(a, p, list) {
  const v = () => a.q.view(p), move = to => { if (v().mine === to) return; const k = face(a, p, v().mine); a.act(k.label); face(a, p, to); a.act(PUT);
    }, { home } = list[0];
  for (let n = 0; home != null && n < 20; n++) {                                        // 空を重ねる
    const e = v(), k = { t: (e.sky.turn - home + 4) % 4, x: e.sky.x, y: e.sky.y }, m = [...e.m]; if (!k.t && !k.x && !k.y) break; if (e.pole) m[e.mine] = 0;
    const to = steer({ w: e.w, h: e.h, tall: e.tall, pole: e.pole ? e.mine : undefined }, k, e.mine, m); if (to >= 0) move(to); wind(a, p);
  }
  for (let { stars, stone } of list) {
    const goal = Object.fromEntries(stars), now = v(); if (now.pole && goal[now.mine]) stone = now.mine;
    now.m.forEach((k, i) => { if (k % 2 && i !== now.mine && !now.give.includes(i) && (goal[i] !== k || i === stone)) clear(a, p, i); });
      if (stone >= 0) move(stone);
    for (const [i, k] of stars) if (i !== stone && !now.give.includes(i)) set(a, p, i, k);
    if (list.length < 2 || !v().hit.length) break;                                      // うすれた星が出たら、見えない星は、ちがう所にいる
  }
  a.use(p.commit, '決める', 1.4);
}
const PICS = ['a', 'b'], picture = (v, key) => v.maps.find(l => l.key === key);
const solve = (a, p) => { if (p.eyes) for (const e of PICS) a.eye(p, e); const v = a.q.view(p);
  perform(a, p, think(v, p.eyes ? PICS.map(k => picture(v, k)) : [])); };
// 2 人で：仲間は b の見る石に立って、見えた絵を言う
function duo(a, b, p) {
  const far = b.q.site(p.id); b.send([{ to: p.eyes[1], stop: 0.7 }]); a.eye(p, 'a'); while (!b.idle) a.tick();
  a.wait(0.8); perform(a, p, think(a.q.view(p), [picture(a.q.view(p), 'a'), picture(b.q.view(far), 'b')]));
}

// ── 考えないボット。さわる 1 回が 1.2 秒 ──
const PRESS = 1.2, short = new WeakMap();                                             // short：盤ごとに、近道で解けるか
const WAYS = {
  // くらい石を、でたらめに選んで、玉のともっていない囲みに 1 つずつともす（見えない星には気づかない）。どこにも立てられなくなるか、全部の囲みにそろったら、決めてみて、やり直す
  でたらめ: (b, rnd) => {
    const N = b.w * b.h, open = b.mine != null, give = b.give || [], poses = b.sky ? b.pole != null ? 60 : 4 : 1, home = { ...b, sky: null, pole: undefined },
      known = new Map(); let ops = 0;
    const want = b.two && !b.free ? [[b.a, 1], [b.b, 3]].flatMap(([t, k]) => groups(nums(t)).map(l => [l,
      k])) : [b.of || (b.anti || groups(nums(b.a)).length >= groups(nums(b.b)).length ? b.a : b.b),
      ...b.free ? [b.b] : []].flatMap(t => groups(nums(t)).map(l => [l, 1]));
    const table = at => known.get(at) || known.set(at, reach(b, open ? [at] : b.dark).to).get(at);
    for (let t = 0; t < 3000; t++) {
      const m = new Array(N).fill(0), at = open ? Math.floor(rnd() * N) : -1, to = b.two ? null : table(at); for (const [i, k] of give) m[i] = k; let n = 0;
      const on = give.map(e => e[0]), lit = b.two ? null : new Set(on.flatMap(i => to[i]));
      for (const [l, k] of take(rnd, want, want.length)) {
        if (l.some(i => m[i] % 2 && (!b.two || b.free || m[i] === k) || b.veil?.includes(i))) continue;
          const col = b.free ? one([1, 3], rnd) : k, now = b.two && light(b, m).lit;
        const ok = l.filter(i => !m[i]
          && (b.two ? !(now[i] & (col === 3 ? 2 : 1)) : i !== at && !b.dark?.includes(i) && !lit.has(i) && !to[i].some(e => on.includes(e)))); if (!ok.length) break;
        const i = one(ok, rnd); m[i] = col; n++; if (!b.two) { on.push(i); to[i].forEach(e => lit.add(e)); }
      }
      ops += n * 2 + 1 + (open ? 2 : 0) + (b.sky ? 2 : 0); if (rnd() * poses < 1 && !wrong(home, body(home, m, at)).length) return { win: true, ops,
        sec: ops * PRESS };
    }
    return { win: false, ops, sec: ops * PRESS };
  },
  // 1 つ前の段までの考えだけで解く：facts の「考えのたりない解き手」が、答えに着くか
  近道: (b, rnd, id, s) => {
    if (!short.has(b)) short.set(b, old(facts(b, spec[id][s]), spec[id][s]) > 0);
      return { win: short.get(b), ops: b.sol.length + 1, sec: (b.sol.length + 1) * PRESS };
  }
};

// ── 文字での見え方 ──
const COL = 'ABCDEFGH', KANA = 'アイウエオカキクケコサシスセ', place = (v, i) => COL[i % v.w] + (Math.floor(i / v.w) + 1), eyeName = { a: '見る石 1', b: '見る石 2' };
const whoIs = v => v.pole ? '星の石' : '黒い星', letter = of => i => of[i] < 0 ? '・' : KANA[of[i]];
const board = (v, f) => ['　 ' + span(v.w).map(i => COL[i] + ' ').join(' ').trimEnd(),
  ...span(v.h).map(r => r + 1 + '　' + span(v.w).map(c => f(r * v.w + c)).join(' '))];
const lineOf = l => ({ 1: '赤い線', 3: '青い点線' })[l.k] || (l.key === 'b' ? 'むらさきの点線' : '白い線');
const beads = l => {
  const all = [...new Set(l.of.filter(o => o >= 0))].sort((a, b) => a - b), say = f => all.filter(f).map(o => KANA[o]).join('・') || 'なし';
  return `囲みごとの小さい玉（囲みは ${all.length} つ）：ともっている＝${say(o => l.glow.includes(o))}　くらい＝${say(o => !l.glow.includes(o))}`;
};
const INVERT = '白黒がさかさの絵（明るい紙に、くらい線）', BARE = '・ 線のない所';
function text(v, key) {
  const all = l => l.map(i => place(v, i)).join('・'), out = [];
  if (key === '0' && v.sky) {
    const xs = v.cover.map(c => c[0]), ys = v.cover.map(c => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), n = Math.max(...xs) - x0 + 1,
      m = Math.max(...ys) - y0 + 1;
    return ['空の絵（上が北。同じ字は、同じ囲み）', ...span(m).map(r => span(n).map(c => KANA[v.cover.find(k => k[0] === c + x0 && k[1] === r + y0)[2]]).join(' ')),
      ...v.points.length ? ['丸い印：' + v.points.map(([c, r]) => '左から ' + (c - x0 + 1) + '・上から ' + (r - y0 + 1)).join('　')] : []].join('\n');
  }
  if (key === '0') return ['盤を真上から見た絵。地面の線と同じ（同じ字は、同じ囲み）', ...board(v, letter(v.maps[0].of))].join('\n');
  if (key != null) {
    const l = v.maps.find(l => l.key === key); if (!l) return '';
    return ['盤の絵（同じ字は、同じ囲み。' + (l.anti ? 'くらい線' : lineOf(l)) + '）', ...board(v, letter(l.of)), ...l.of.includes(-1) ? [BARE] : [], ...l.anti ? [INVERT] : [],
      beads(l)].join('\n');
  }
  const two = v.two, sign = i => {
    const k = v.m[i], up = v.tall.includes(i); if (v.dark.includes(i)) return up ? '■' : '●'; if (v.pole && i === v.mine) return '※';
      if (v.found.includes(i)) return '☆';
    if (k === 2) return up ? '✕' : '×'; if (k) return two ? k === 3 ? '青' : '赤' : up ? '◆' : '★'; if (up) return v.lit[i] ? '△' : '▲';
    return two ? '・○◇◎'[v.lit[i]] : v.lit[i] ? '○' : '・';
  };
  const pic = board(v, sign), used = pic.join(''), names = two ? '・ くらい石　○ 赤い光のかかった石　◇ 青い光のかかった石　◎ 両方の光のかかった石　赤 赤い星　青 青い星　× 印'
    : '・ くらい低い石　○ 光のかかった低い石　▲ くらい高い石　△ 上に光のかかった高い石　★ 星　☆ 青白い星　◆ 高い石の上の星　※ 星の石　● 黒い星（低い石の上）　■ 高い石の上の黒い星'
      + '　× 印　✕ 高い石の上の印';
  out.push(...pic, names.split('　').filter(t => used.includes(t[0])).join('　'));       // 図に出ている記号だけ、説明する
  const [odd, weak] = [v.hit.filter(i => !v.lit[i]), v.hit.filter(i => v.lit[i])];
  if (weak.length) out.push('ほかの星の光がかかって、うすれている星（光は、まだ出ている）：' + all(weak)); if (odd.length) out.push('光は見えないのに、うすれている星：' + all(odd));
  if (v.give.length) out.push('はじめから立っている、動かない星：' + all(v.give));
  v.dark.forEach((d, i) => out.push('黒い星（' + place(v, d) + '）の面：' + ['東', '西', '北', '南'].map((n, k) => n + (v.faces[i][k] ? ' ともっている' : ' くらい')).join('・')));
  for (const l of v.maps) {
    const name = l.key === '0' ? '地面の線' + (v.sky ? '（空の絵が、地面にうつっている）' : '') : eyeName[l.key] + ' の線（地面にうつっている。' + lineOf(l) + '）';
    out.push('', name + '：同じ字は、同じ囲み', ...board(v, letter(l.of)), ...l.of.includes(-1) ? [BARE] : [], ...l.anti ? [INVERT] : [], beads(l));
  }
  if (v.sky) {
    const far = (n, a, b) => n && (n > 0 ? a : b) + 'へ ' + Math.abs(n) + ' マス', off = [far(v.sky.x, '東', '西'), far(v.sky.y, '南', '北')].filter(Boolean);
    out.push('盤の南西の角のそばに、回せる鉄の輪がある'); if (!v.pole) out.push('盤のまん中の石に、鉄のびょうが 1 つ打ってある（印ではない）');
    if (off.length) out.push('空の絵は、盤から' + off.join('・') + ' ずれて、盤の外へはみ出している');
    if (v.points.length) out.push('線の中の、丸い印：' + v.points.map(([c, r]) => c >= 0 && c < v.w && r >= 0 && r < v.h ? place(v, r * v.w + c) : '盤の外').join('・'));
    if (v.slip) out.push('輪が、からまわりした（空は動かない）');
  }
  const bad = v.bad, at = k => bad.filter(b => b[0] === k).map(k => +k.slice(1)), stars = at('s'), ring = bad.filter(k => /^[0ab]/.test(k));
  if (stars.length === 2) out.push('ゆれている星（間に、光がつよく走った）：' + all(stars)); else if (stars.length) out.push('ゆれている星：' + all(stars));
  if (at('d').length) out.push('ゆれている黒い星：' + all(at('d'))); if (bad.includes('m')) out.push('丸い印と、高い石が、ゆれている');
  if (ring.length) out.push((ring[0][0] === '0' ? '' : eyeName[ring[0][0]] + ' の線で、') + '赤くまたたいている囲み：' + ring.map(k => KANA[+k.slice(1)]).join('・'));
  if (v.blind) out.push('星が、いっせいにくらくなった'); return out.join('\n');
}
const acts = v => {
  const cells = span(v.w * v.h).filter(i => !v.dark.includes(i) && i !== v.mine && !v.give.includes(i)), go = (i, l) => (a, p) => { face(a, p, i); a.act(l); };
  if (v.held) return cells.filter(i => v.m[i] % 2 !== 1 && !(v.pole && v.tall.includes(i))).map(i => ({ name: place(v, i) + ' に立てる', act: go(i, PUT) }));
  return [...cells.map(i => ({ name: place(v, i) + ' をさわる', act: go(i, LABEL) })), ...v.mine >= 0 ? [{ name: whoIs(v) + 'を持つ', act: go(v.mine, TAKE) }] : [],
    ...v.sky ? [{ name: TURN, act: (a, p) => { wind(a, p); a.wait(0.8); } }] : []];
};
const grid = v => ({ w: v.w, h: v.h, s: 1.8 });

export { spec, make, facts, answers, agree };
export default { spec, make, check, solve, duo, dumb: WAYS, text, acts, half, grid };
