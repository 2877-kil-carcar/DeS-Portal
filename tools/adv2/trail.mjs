// もふもふ冒険 2：足あとの前後（trail）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
import { near } from './walk.mjs';
import { cellOf, gridAt } from '../../apps/gallery/adventure2-kit.js';
import k, { path, along, nearest, beside, tale, post, advise, PACE, FIELD, GAP, RACK, TALE } from '../../apps/gallery/adventure2-k-trail.js';

/* 段ごとの条件：form 形（下の FORM の名前）／who 者（形ごとに意味がある順）／n うめた物の数／cross 交わりの数 [少なくとも, 多くても]
   new この段で初めて要る考え（stories の lack に渡す名前。いくつもあれば、どれも要る）。それがない解き手には、答えの候補が 0 か、当たりがふくまれないか、many 以上あること
   knot つま先を信じると、順番が輪になる（both なら、人の道を全部、後ろ向きと読んでも）／sly 人の向きを疑っても、話は 1 つ／pair 1 本めと 2 本めが、おたがいに踏んでいる／on 小山のある線の数（少なくとも）／own 1 本めの線にある小山の数（少なくとも）
   run 同じ線の小山が続いてよい数／loop 新しい考えを知らないと、うめた物の数を見なくても、順番が輪になる／pairs 雪を見ないと、氷の入り口と出口のつなぎ方が 2 通り以上
   どの盤も、うめた物の数を知らなくても、話が 1 つに決まる（数は、たしかめに使うだけ）
   spare 答えに要らない道が、あってよい数（まぎれの道）／best 合格した盤を何個ためて、いちばんよい物を選ぶか
   walk 足あとを、作る盤（40）：先 1 ぴきずつでは合わず、はじめの交わりを先に通る者から出しても合わない（出す順と、着く順がちがう）／止 何秒ずらして出しても合わない／
     靴 くつの足あと（遊ぶ人が歩く）がいる。人は、道のとちゅうで待たないと、いつ歩きだしても合わない／両 止めないと合わず、止めるのと歩くのを、べつべつにしても合わない（自分の道の上に立って、止める） */
const spec = {
  40: [
    { walk: '先', who: ['熊', '兎'], cross: [2, 2] },
    { walk: '止', who: ['鳥', '熊'], cross: [2, 2] },
    { walk: '靴', who: ['狐', '人'], cross: [2, 2] },
    { walk: '両', who: ['熊', '鳥', '人'], cross: [4, 4] },
  ],
  41: [
    { form: '重なり', who: ['熊', '狐', '兎'], n: 5, cross: [3, 6], pads: true, new: '中', many: 5, best: 3 },
    { form: '重なり', who: ['熊', '狐', '鳥'], n: 4, cross: [3, 6], new: '消', many: 4, best: 3 },
    { form: '荷', who: ['狐', '人', '兎', '鳥'], n: 4, cross: [3, 6], new: '深', spare: 1 },
    { form: '移', who: ['狐', '人', '兎', '熊'], n: 5, cross: [4, 7], new: '移', many: 4, best: 3 },
  ],
  42: [
    { form: '氷', who: ['狐', '狐', '兎', '熊'], n: 5, cross: [4, 7], new: '氷', many: 4, best: 3 },
    { form: '抱く', who: ['人', '兎', '狐', '鹿'], n: 5, cross: [4, 7], new: '抱', many: 4, 近道: 0.3 },
    { form: '全', who: ['人', '兎', '鹿'], n: 5, cross: [1, 6], new: ['氷', '抱', '雪'], many: 4, 近道: 0.3, pairs: true, best: 2 },
    { form: '凍', who: ['狐', '熊', '兎', '鳥'], n: 5, cross: [3, 7], new: ['凍', '氷'], many: 4, 近道: 0.3, best: 2 },
  ],
  43: [
    { form: '輪', who: ['橇', '狐', '兎'], n: 4, cross: [3, 6], own: 2, new: '輪', many: 2 },
    { form: '野原', who: ['橇', '人', '熊'], n: 4, cross: [4, 7], own: 2, run: 1, new: '他', many: 4, 近道: 0.3, best: 3 },
    { form: '二台', who: ['橇', '橇', '狐', '兎'], n: 5, cross: [4, 6], new: '源', many: 5, 近道: 0.3, best: 3 },
    { form: 'にせ', who: ['橇', '橇', '人', '兎'], n: 5, cross: [4, 7], new: '株', loop: true, best: 4 },
  ],
  44: [
    { form: '二重', who: ['人', '兎', '熊', '鳥'], n: 5, cross: [4, 7], new: ['二重', '二重・下だけ', '二重・上だけ'], many: 3, best: 3, spare: 1 },
    { form: '戻', who: ['人', '熊', '兎', '狐'], n: 5, cross: [4, 7], sly: true, new: '戻', best: 4 },
    { form: '逆', who: ['人', '狐', '兎', '鹿'], n: 5, cross: [5, 8], knot: true, sly: true, new: '逆', best: 6 },
    { form: '二人', who: ['人', '狐', '兎', '熊'], n: 5, cross: [5, 8], knot: true, both: true, sly: true, new: ['二人', '二人・順なし'], many: 4, 近道: 0.05, best: 3 },
  ],
};

// ── 見える事だけから、つじつまの合う話を全部さがす ──
const same = (a, b, d = 0.6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d, seen = st => k.view({ st: [st], bad: [] }, 0, k.begin()),
  list = v => v == null ? [] : [].concat(v);
const turned = t => t.list.findIndex(e => e.to === '深' || e.to === '浅');                // 重さが変わる所
/* 時の前後の図を作る。dirs 線ごとの進む向き（±1。2 なら、両はしから来た 2 人が、重さの変わる所で会った）／links つなぎ [{ out 出て行く線, into 出てくる線, by★ 運んだ人の線, drop★ おろした所の番号 }]／tops 小山の下の交わりで、上の線 { 小山の番号: 線 }
   返り値：{ after(a, b) 節 a のあとに b があるか, of(掘る所) 節 } か、つじつまが合わなければ null */
function timeline(v, dirs, links, lack, tops = {}) {
  const T = v.trails, base = [], next = [], add = () => next.push([]) - 1, edge = (a, b) => next[a].push(b), back = new Map();
  T.forEach((t, i) => {
    base[i] = next.length; const m = t.list.length + 2; for (let j = 0; j < m; j++) add();
    if (!(lack === '他' && !t.toes) && !(lack === '二人・順なし' && t.who === '人')) for (let j = 0; j + 1 < m;
      j++) dirs[i] === 1 || (dirs[i] === 2 && j <= turned(t)) ? edge(base[i] + j, base[i] + j + 1) : edge(base[i] + j + 1, base[i] + j);
    const from = t.list.findIndex(e => e.to === '二重'); if (from < 0 || lack.startsWith('二重')) return;                       // 二重：行き止まりから、もどって来る
    let last = base[i] + m - 1; for (let j = t.list.length - 1; j >= from; j--) { const n = add(); edge(last, n); back.set(base[i] + j + 1, n); last = n; }
  });
  const node = (i, j) => base[i] + j + 1, start = i => base[i], end = i => base[i] + T[i].list.length + 1;
  T.forEach((t, i) => t.list.forEach((e, j) => {
    const top = e.how === '上' || e.how === '両' || (e.how === '山' && lack !== '山' && tops[e.hill] === i);
      if (!top || (e.with === i && lack === '輪')) return;
    const l = T[e.with].list, o = l.findIndex((f, x) => f.with === i && !(e.with === i && x === j) && same(f.at, e.at)); if (o < 0) throw new Error('交わりの相手がない');
    const me = node(i, j), other = node(e.with, o);
    if (e.how !== '両') edge(back.get(other) ?? other, me);
    else if (back.has(me)) { edge(me, other); edge(other, back.get(me)); } else if (lack === '二重・下だけ') edge(me, other); else if (lack === '二重・上だけ') edge(other, me);
  }));
  if (lack !== '雪' && T.some(t => t.soft || t.list.some(e => e.to === '旧'))) {                                          // 雪がやんだ時：みんな同じ
    const stop = add(); T.forEach((t, i) => {
      let old = t.soft; const put = n => old ? edge(n, stop) : edge(stop, n); put(start(i));
      t.list.forEach((e, j) => { if (e.to === '新' || e.to === '旧') old = e.to === '旧'; else put(node(i, j)); }); put(end(i));
    });
  }
  // 池がこおった時も、みんな同じ：ぬれて出た者は、それより前に泳いだ。かわいて出た者は、それよりあとに、氷を歩いた
  const ice = lack !== '凍' && T.some(t => t.wet) ? add() : null;
    if (ice != null) T.forEach((t, i) => { if (t.ends[0] === '氷') t.wet ? edge(start(i), ice) : edge(ice, start(i)); });
  for (const { out, into, by, drop } of links) {
    const f = T[out].list.findIndex(e => e.to === '二重'), leave = dirs[out] < 0 ? start(out) : f >= 0 ? back.get(node(out, f)) ?? end(out) : end(out),
      come = dirs[into] > 0 ? start(into) : end(into);
    if (ice != null && !T[into].wet) edge(ice, leave);
    if (by == null) edge(leave, come); else { edge(leave, start(by)); edge(node(by, drop), come); }
  }
  const N = next.length, deg = new Array(N).fill(0), order = []; next.forEach(l => l.forEach(b => deg[b]++));
  deg.forEach((d, i) => { if (!d) order.push(i); }); for (const a of order) for (const b of next[a]) if (!--deg[b]) order.push(b); if (order.length < N) return null;
  const reach = next.map(() => new Set()); for (const a of order.reverse()) for (const b of next[a]) { reach[a].add(b); for (const c of reach[b]) reach[a].add(c); }
  return { after: (a, b) => reach[a].has(b), of: m => m.again ? back.get(node(m.i, m.j)) : node(m.i, m.j) };
}
const alone = S => new Set(S.map(e => JSON.stringify([e.dirs, e.links]))).size === 1;                      // 向きとつなぎ方が、1 通りか
const choose = (l, n) => !n ? [[]] : l.flatMap((e, i) => choose(l.slice(i + 1), n - 1).map(r => [e, ...r]));
const spread = (l, f) => l.reduce((all, e) => all.flatMap(a => f(e).map(b => [...a, b])), [[]]);           // どれを選ぶかの、全部の組
/* つじつまの合う話の列 [{ marks 掘る所 [{ at, i 線, j 番号, again もどって来た時 }], line 時の図, dirs, links }]。lack：その考えを知らない人として読む
   人は、つま先のとおりに歩いたと読む。それで話が 1 つもない時だけ、後ろ向きに歩いた人をさがす（sly なら、はじめから疑う） */
function stories(v, lack = '', sly = false) {
  const two = t => t.ends.every(e => e === 'はし') && turned(t) >= 0 && !t.list.some(e => e.stump),
    men = v.trails.map(t => t.who !== '人' ? [1] : two(t) ? [1, -1, 2] : [1, -1]);
  const all = spread(men, d => d), read = l => l.flatMap(d => tales(v, d, lack));
    if (lack.startsWith('二人')) return read(all.filter(d => d.includes(2) === (lack !== '二人')));
  if (sly) return read(all); const out = read(all.slice(0, 1)); return out.length || lack ? out : read(all.slice(1));
}
function tales(v, faces, lack) {
  const T = v.trails, hidden = v.n - v.marks.length, out = [], men = T.flatMap((t, i) => t.who === '人' ? [i] : []);
  const lids = v.marks.flatMap((_, h) => { const l = T.flatMap((t, i) => t.list.some(e => e.hill === h && e.how === '山') ? [i] : []); return l.length ? [{ h, l }] : [];
    });
  for (const d of spread(T, t => t.toes ? [0] : [1, -1]).map(l => l.map((e, i) => e || faces[i]))) for (const up of spread(lids, e => e.l)) {
    const tops = Object.fromEntries(lids.map((e, i) => [e.h, up[i]]));
    const kind = (i, first) => T[i].ends[(d[i] > 0) === first ? 0 : 1], host = (i, first) => T[i].list.at((d[i] > 0) === first ? 0 : -1)?.with,
      item = e => T[e.i].list[e.j];
    const into = T.flatMap((_, i) => kind(i, true) === 'はし' ? [] : [i]), exits = T.flatMap((_, i) => kind(i, false) === 'はし' ? [] : [i]);
    const turns = (i, down) => d[i] === 2 ? [] : T[i].list.flatMap((e, j) => e.to === (d[i] > 0 === down ? '浅' : '深') ? [j] : []);        // down：おろした所／でなければ、のせた所
    const options = into.map(i => {
      const what = kind(i, true), l = exits.filter(o => o !== i && T[o].who === T[i].who && kind(o, false) === what);
      if (what === '氷') return lack === '氷' ? null : l.map(o => ({ out: o, into: i }));
      if (what === '道') return lack === '中' || lack === '消' ? null : l.filter(o => host(o, false) === host(i, true)).map(o => ({ out: o, into: i }));
      const at = d[i] > 0 ? T[i].way[0] : T[i].way.at(-1), r = [];
      if (lack !== '抱') for (const by of men) if (kind(by, true) === '氷' && T[by].deep) for (const j of turns(by, true)) if (same(T[by].list[j].at, at, 1.6))
        for (const o of exits) if (T[o].who === T[i].who && kind(o, false) === '氷') r.push({ out: o, into: i, by, drop: j });
      // ほかの者の足あとが、同じ所で終わっている：化けた
      if (lack !== '化') for (const o of exits) if (T[o].who !== T[i].who && T[o].toes && kind(o, false) === 'なし'
        && same(T[o].way.at(d[o] > 0 ? -1 : 0), at)) r.push({ out: o, into: i });
      if (!lack.startsWith('二重')) for (const o of l) { const e = T[o].list.find(e => e.to === '二重'); if (e && same(e.at, at, 3.2)) r.push({ out: o, into: i }); }
      return r.length || !lack ? r : null;
    });
    const match = (n, used, links) => {
      if (n < into.length) { if (!options[n]) match(n + 1, used, links);
        else for (const o of options[n]) if (!used.includes(o.out)) match(n + 1, [...used, o.out], [...links, o]); return; }
      // 出て行った先のない者：まだそこにいる（行って、もどって来たなら、もどって来た所）
      const rest = exits.filter(i => !used.includes(i)), stay = rest.filter(i => T[i].toes && kind(i, false) === 'なし'); if (!lack && rest.length > stay.length) return;
      const line = timeline(v, d, links, lack, tops); if (!line) return; const carried = links.filter(l => l.by != null).map(l => l.by + ',' + l.drop);
      const fake = e => e.clean && lack !== '株',                                       // 木のくずがない切り株は、そりがおろした物かもしれない
        change = down => T.flatMap((_, i) => turns(i, down).filter(j => !carried.includes(i + ',' + j)).map(j => { const e = T[i].list[j];
          return { at: down && fake(e) ? e.stump : e.at, i, j }; })),
        down = change(true), taken = change(false);
      // おろした物を、あとから同じ所を通った者が、ひろって行った
      const took = (b, a) => b.i !== a.i && same(a.at, b.at, 1) && T[b.i].list.some(e => e.with === a.i && e.how === '上' && same(e.at, a.at, 1)),
        left = down.filter(a => !taken.some(b => took(b, a)));
      // 重くなった所には、わけがある：切り株で木をのせたか、だれかが置いた物をのせた。切りたての切り株の所で、軽くはならない
      if (!['源', '移', '深'].includes(lack) && (down.some(a => item(a).stump && !fake(item(a))) || taken.some(b => !item(b).stump && !down.some(a => took(b, a))))) return;
      const last = lack.startsWith('二重') || lack === '化' ? [] : stay.map(i => { const j = d[i] > 0 && lack !== '戻' ? T[i].list.findIndex(e => e.to === '二重') : -1;
        return j >= 0 ? { at: T[i].list[j].at, i, j, again: true } : { at: T[i].way.at(d[i] > 0 ? -1 : 0), i, j: d[i] > 0 ? T[i].list.length : -1 }; });
      T.forEach((t, i) => { if (d[i] === 2) last.push({ at: t.list[turned(t)].at, i, j: turned(t) }); });
      const all = lack === '深' ? last : [...left, ...last],
        picks = lack === '源' ? choose([...down, ...last, ...taken], hidden) : lack === '移' ? choose([...down, ...last], hidden)
        : lack === '抱' ? [all.slice(0, hidden)] : v.n == null || all.length === hidden ? [all] : [];
      const own = v.marks.map((m, h) => { const i = tops[h] ?? T.findIndex(t => t.list.some(e => e.hill === h)); if (i < 0) throw new Error('線の上にない小山');
        return { at: m.at, i, j: T[i].list.findIndex(e => e.hill === h) }; });
      for (const more of picks) if (v.n == null || own.length + more.length === v.n) out.push({ marks: [...own, ...more], line, dirs: d, links });
    };
    match(0, [], []);
  }
  return out;
}
// 前後の決まり less(a, b) に合う、全部のならべ方（cap 通りまで）
function arrange(n, less, cap = 800) {
  const out = [], go = (l, left) => { if (out.length >= cap) return;
    if (!left.length) { out.push(l); return; } for (const a of left) if (!left.some(b => b !== a && less(b, a))) go([...l, a], left.filter(b => b !== a)); };
  go([], Array.from({ length: n }, (_, i) => i)); return out;
}
/* 掘る順の候補（場所の列の列）。lack の考えを知らない解き手には、何通りに見えるか */
export function orders(v, lack = '', sly = false) {
  const T = v.trails, all = new Map(), put = l => all.set(l.join(' '), l);
  if (lack === '途中') {                                                               // 者ごとに、順番は 1 つと思う人
    const less = (a, b) => T[b].list.some(e => e.with === a && e.how === '上'), l = arrange(T.length, less, 9);
    for (const o of l) put(o.flatMap(i => T[i].list.filter(e => e.hill != null).map(e => e.at))); return [...all.values()];
  }
  for (const { marks, line } of stories(v, lack, sly)) { const id = marks.map(line.of);
    for (const o of arrange(marks.length, (a, b) => line.after(id[a], id[b]))) put(o.map(i => marks[i].at)); }
  return [...all.values()];
}

// ── 盤を作る：本当に歩かせて、そのあとに残る物だけを、盤に書く ──
const r1 = v => Math.round(v * 10) / 10, pick = (rnd, l) => l[Math.floor(rnd() * l.length)], span = (rnd, a, b) => a + rnd() * (b - a),
  hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), key = (i, s) => i + ',' + r1(s), coin = rnd => rnd() < 0.5 ? [0, 1] : [1, 0];
const rim = a => [r1(Math.sin(a) * FIELD), r1(Math.cos(a) * FIELD)], inner = (rnd, far = 0.72) => { const a = rnd() * 7, d = Math.sqrt(rnd()) * FIELD * far;
  return [r1(Math.sin(a) * d), r1(Math.cos(a) * d)]; };
// なめらかで、野原の中におさまる線か
const fair = (line, tight = 0.16) => {
  if (line.some((p, i) => i && hyp(p, line[i - 1]) < 2.2)) return false; const { l } = path(line); let was = null;
  for (let i = 1; i < l.length; i++) {
    if (Math.hypot(...l[i]) > FIELD + 0.35) return false; const a = Math.atan2(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    if (was != null && Math.abs(Math.atan2(Math.sin(a - was), Math.cos(a - was))) > tight) return false; was = a;
  }
  return true;
};
const wander = (rnd, from, to, n) => { for (let i = 0; i < 30; i++) { const l = [from, ...Array.from({ length: n }, () => inner(rnd)), to]; if (fair(l)) return l;
  } return null; };
const through = (rnd, p) => { const a = rnd() * 6.283, l = [rim(a), p, rim(a + span(rnd, 1.6, 4.7))]; return fair(l) ? l : null; };
// 氷のまわりを回る線
const around = (rnd, ice) => {
  const a = rnd() * 6.283, way = rnd() < 0.5 ? 1 : -1, n = 2 + Math.floor(rnd() * 3), l = [rim(a), ...Array.from({ length: n }, (_, i) => {
    const b = a + way * (0.5 + i * 0.95), d = span(rnd, ice[2] + 1.8, 8.6); return [r1(ice[0] + Math.sin(b) * d), r1(ice[1] + Math.cos(b) * d)]; }),
      rim(a + way * (0.5 + n * 0.95))];
  return fair(l) ? l : null;
};
// 線 M を、s が p の所、q の所の順に、2 回またぐ線
const weave = (rnd, M, p, q) => { const e = along(M, (p + q) / 2);
  for (let i = 0; i < 40; i++) { const d = span(rnd, 1.6, 4) * (rnd() < 0.5 ? 1 : -1),
    l = [rim(rnd() * 6.283), at2(M, p), [r1(e.x + Math.cos(e.ry) * d), r1(e.z - Math.sin(e.ry) * d)], at2(M, q), rim(rnd() * 6.283)]; if (fair(l)) return l; }
  return null; };
const across = (rnd, more = 1) => { const a = rnd() * 6.283; return wander(rnd, rim(a), rim(a + span(rnd, 1.6, 4.7)), 1 + Math.floor(rnd() * (more + 1))); };
// 2 つの線の交わり [[s, s]…]（同じ線なら、自分との交わり）
function meets(a, b) {
  const A = path(a).l, B = path(b).l, out = [], self = a === b;
  for (let i = 0; i + 2 < A.length; i += 2) for (let j = self ? i + 10 : 0; j + 2 < B.length; j += 2) {
    const [p, q, r, s] = [A[i], A[i + 2], B[j], B[j + 2]]; if (Math.abs(p[0] - r[0]) > 1 || Math.abs(p[1] - r[1]) > 1) continue;
    const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]); if (Math.abs(d) < 1e-9) continue;
    const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([(i + t * 2) * GAP, (j + u * 2) * GAP,
      Math.abs(Math.sin(Math.atan2(q[0] - p[0], q[1] - p[1]) - Math.atan2(s[0] - r[0], s[1] - r[1])))]);
  }
  return out;
}
const at2 = (line, s) => { const e = along(line, s); return [r1(e.x), r1(e.z)]; };

/* 形：{ t 線 [{ who, line（まだなければ、fill が、ほかの線と重ならないように引く）, ends }], legs 歩いた順 [{ i 線, from, to s }] の列（1 匹 1 列。数だけなら、その線をまっすぐ）, back 逆に歩いた線の番号
     joints 線どうしがつながる所 [[線, s, 線, s]], loose 近くてよい所, bare 小山を置かない所 [線, s, s], change 様子が変わる所 [線, s, true なら、交わりの真上], hide 見えない物 [線, s, 場所★], ties 2 本の線のはしが重なる所,
     via [線, かならず通る所], first 先に済んでいないといけない事 { 所: [所…] }, extra 盤に足す物, after(交わり) 線が全部そろってから決める事（だめなら false） } か null */
const walker = (t, i, back) => { const { len } = path(t[i].line); return [{ i, from: back ? len : 0, to: back ? 0 : len }]; },
  free = who => ({ who, line: null, ends: ['はし', 'はし'] });
// 1 本めが荷をおろし（u）、2 本めが、そこでひろう（w）：その交わりの s を [u の s, w の s] で返す
const handover = (all, t, X, u, w) => { const e = all.find(e => e.includes(u) && [e[0], e[2]].sort().join() === [u, w].sort().join() && hyp(at2(t[e[0]].line, e[1]),
  X) < 0.9);
  return e && (e[0] === u ? [r1(e[1]), r1(e[3])] : [r1(e[3]), r1(e[1])]); };
// 切り株を置く所：重さが変わる所の、すぐ横。ほかの道からは、はなす
const stump = (t, i, s) => { const e = along(t[i].line, s); return [1, -1].map(k => [r1(e.x + Math.cos(e.ry) * 1.3 * k), r1(e.z - Math.sin(e.ry) * 1.3 * k)])
  .find(p => Math.hypot(...p) < FIELD && t.every((o, j) => nearest(o.line, ...p).d > (j === i ? 1.1 : 1.4))); };
const FORM = {
  野原: (rnd, c) => ({ t: c.who.map(free), legs: c.who.map((_, i) => i), back: c.who.flatMap((w, i) => w === '橇' && rnd() < 0.5 ? [i] : []) }),
  山: (rnd, c) => FORM.野原(rnd, c),
  // 狐が、野原のまん中で人に化けて歩き、また狐にもどる（もどった所に、木の葉が落ちている）
  化: (rnd, c) => {
    const [who, as, ...rest] = c.who, P = inner(rnd, 0.6), Q = inner(rnd, 0.6), M = hyp(P, Q) > 6 && wander(rnd, P, Q, 1);
    if (!M || path(M).len < 7 || path(M).len > 13) return null;
    // 化けても、そのまま歩きつづける：道は、急にまがらない
    const bend = (a, b) => { const p = along(a, path(a).len - 1).ry - along(b, 1).ry; return Math.abs(Math.atan2(Math.sin(p), Math.cos(p))); },
      smooth = (draw, ok) => { for (let i = 0; i < 12; i++) { const l = draw(); if (l && ok(l)) return l; } return null; };
    const A = smooth(() => wander(rnd, rim(rnd() * 6.283), P, 1), l => bend(l, M) < 0.8),
      B = A && smooth(() => wander(rnd, Q, rim(rnd() * 6.283), 1), l => bend(M, l) < 0.8); if (!B) return null;
    // 兎は、狐の足あとの 1 本を 2 回またぐ：1 つめは狐のあと、2 つめは狐の前（兎の小山は、狐の道のりの、とちゅうに入る）
    const h = pick(rnd, [0, 2]), H = h ? B : A, p = span(rnd, 2, path(H).len / 2), q = span(rnd, p + 4, path(H).len - 2),
      X = q < path(H).len - 2 && weave(rnd, H, p, q); if (!X) return null;
    const t = [{ who, line: A, ends: ['はし', 'なし'] }, { who: as, line: M, ends: ['なし', 'なし'] }, { who, line: B, ends: ['なし', 'はし'] },
      ...rest.map(free)]; t[3].line = X;
    const f = {}, after = all => {
      const [a, b] = all.flatMap(e => e[0] === h && e[2] === 3 ? [[e[1], e[3]]] : e[2] === h && e[0] === 3 ? [[e[3], e[1]]] : [])
        .sort((a, b) => a[0] - b[0]); if (!b || a[1] > b[1]) return false;
      f.first = { [key(3, a[1])]: [key(h, a[0])], [key(h, b[0])]: [key(3, b[1])] };
    };
    return Object.assign(f, { t, after, fit: l => l[1].i === 3 || l[2].i === 3, legs: [[0, 1, 2].flatMap(i => walker(t, i)), ...rest.map((_, i) => 3 + i)],
      ties: [P, Q], loose: [P, Q], need: [[1]], extra: { leaf: Q } });
  },
  // 狐が、熊の足あとの中を歩く（pads）か、熊に踏まれて消える
  重なり: (rnd, c) => {
    const [host, guest, ...rest] = c.who, H = across(rnd); if (!H) return null; const { len } = path(H), a = span(rnd, 4, len - 4),
      b = a + span(rnd, 3.6, 6) * (rnd() < 0.5 ? 1 : -1); if (b < 4 || b > len - 4) return null;
    const A = wander(rnd, rim(rnd() * 6.283), at2(H, a), 1), B = A && wander(rnd, at2(H, b), rim(rnd() * 6.283), 1); if (!B) return null;
    const t = [{ who: host, line: H, ends: ['はし', 'はし'] }, { who: guest, line: A, ends: ['はし', '道'] }, { who: guest, line: B, ends: ['道', 'はし'] }, ...rest.map(free)],
      la = path(A).len, x = Math.min(a, b), y = Math.max(a, b); if (c.pads) t[0].pads = [r1(x), r1(y), guest, b > a ? 1 : -1];
    return { t, legs: [0, [...walker(t, 1), ...walker(t, 2)], ...rest.map((_, i) => 3 + i)], joints: [[1, la, 0, a], [2, 0, 0, b]], bare: [[0, x - 1.5, y + 1.5]],
      shy: [[0, x, y]], first: c.pads ? { [key(1, la)]: [key(0, a), key(0, b)] } : { [key(0, a)]: [key(2, 0)], [key(0, b)]: [key(2, 0)] }, need: [[1], [2]] };
  },
  // 1 人は、とちゅうで荷をおろす（見えない）。もう 1 人は、とちゅうの切り株で、木をのせる
  荷: (rnd, c) => {
    const f = FORM.野原(rnd, c); f.after = () => {
      const [a, b] = [0, 1].map(i => path(f.t[i].line).len), x = r1(span(rnd, 5, a - 5)), y = r1(span(rnd, 5, b - 5)); f.t[0].deep = [0, x]; f.t[1].deep = [y, r1(b)];
      f.hide = [[0, x]]; f.change = [[0, x], [1, y]];
      const e = stump(f.t, 1, y); f.extra = { stumps: [e] }; return !!e;
    }; return f;
  },
  // 狐がうめた物を、人が掘り出して、べつの所にうめなおす
  移: (rnd, c) => {
    const f = FORM.野原(rnd, c), F = across(rnd); if (!F) return null; const X = at2(F, span(rnd, 5, path(F).len - 5)); f.t[0].line = F; f.via = [1, X];
    f.after = all => {
      const e = handover(all, f.t, X, 0, 1); if (!e) return false; const [a, b] = e, end = path(f.t[1].line).len - 3.5; if (end < b + 4) return false;
        const z = r1(span(rnd, b + 4, end));
      f.t[0].deep = [0, a]; f.t[1].deep = [b, z]; f.hide = [[1, z]]; f.change = [[0, a, true], [1, b, true], [1, z]]; f.first = { [key(1, b)]: [key(0, a)] };
    }; return f;
  },
  氷: (rnd, c) => {
    const ice = [r1(span(rnd, -2, 2)), r1(span(rnd, -2, 2)), r1(span(rnd, 2.6, 3.3))], edge = a => [r1(ice[0] + Math.sin(a) * ice[2]), r1(ice[1] + Math.cos(a) * ice[2])],
      arm = a => [rim(a + span(rnd, -0.5, 0.5)), edge(a)];
    const turn = rnd() * 6.283, l = [0, 1, 2, 3].map(i => arm(turn + i * 1.57 + span(rnd, -0.3, 0.3))),
      [a, b, x, y] = pick(rnd, [[0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1]]);
    const bend = ([p, q]) => { const m = [r1((p[0] + q[0]) / 2 + span(rnd, -1.6, 1.6)), r1((p[1] + q[1]) / 2 + span(rnd, -1.6, 1.6))], r = [p, m, q];
      return fair(r) ? r : null; }, [who, , ...rest] = c.who;
    const t = [...[a, b].map(i => ({ who, line: bend(l[i]), ends: ['はし', '氷'] })), ...[x, y].map(i => ({ who, line: bend(l[i])?.toReversed(), ends: ['氷', 'はし'] })),
      ...rest.map(free)];
    if (t.slice(0, 4).some(e => !e.line)) return null; const way = i => at2(t[i].line, i < 2 ? path(t[i].line).len - 1 : 1),
      head = i => { const e = along(t[i].line, i < 2 ? path(t[i].line).len - 0.3 : 0.3); return [Math.sin(e.ry), Math.cos(e.ry)]; };
    // まっすぐつなぐと、まちがい：入る向きと、つないだ向きの合い方
    const fit = (i, o) => { const p = way(i), q = way(o), d = hyp(p, q), u = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], h = head(i), g = head(o);
      return h[0] * u[0] + h[1] * u[1] + g[0] * u[0] + g[1] * u[1]; };
    if (fit(0, 2) + fit(1, 3) > fit(0, 3) + fit(1, 2) - 0.25) return null;
    return { t, legs: [[...walker(t, 0), ...walker(t, 2)], [...walker(t, 1), ...walker(t, 3)], ...rest.map((_, i) => 4 + i)], extra: { ice } };
  },
  // 兎と人が氷に入り、人だけが、兎を抱いて出てくる。とちゅうで、おろす。two なら、ほかにもう 1 人、人が入って出る
  抱く: (rnd, c, two = false) => {
    const wide = two ? 0.9 : 0, ice = [r1(span(rnd, -2.5, 2.5)), r1(span(rnd, -2.5, 2.5)), r1(span(rnd, 2.3 + wide, 2.9 + wide))], n = two ? 5 : 3, turn = rnd() * 6.283,
      edge = a => [r1(ice[0] + Math.sin(a) * ice[2]), r1(ice[1] + Math.cos(a) * ice[2])], [man, pet, ...rest] = c.who;
    const ways = Array.from({ length: n }, (_, i) => turn + i * 6.283 / n + span(rnd, -0.9 / n, 0.9 / n)).sort(() => rnd() - 0.5),
      arm = (a, more = 0.5) => wander(rnd, rim(a + span(rnd, -more, more)), edge(a), two ? 0 : 1);
    const go = (i, more) => { const l = arm(ways[i], more);
      return l && [l[0], ...(two ? [[r1((l[0][0] + l[1][0]) / 2 + span(rnd, -1.2, 1.2)), r1((l[0][1] + l[1][1]) / 2 + span(rnd, -1.2, 1.2))]] : l.slice(1, -1)),
      l.at(-1)]; };
    const L = ways.map((_, i) => go(i, i > 1 ? 0.9 : 0.5)); if (L.some(l => !l || !fair(l))) return null;
      const C = L[2].toReversed(), len = path(C).len, x = r1(span(rnd, 3, len - 3)); if (!(x > 2.5)) return null;
    const e = along(C, x), side = rnd() < 0.5 ? 1 : -1, from = [r1(e.x + Math.cos(e.ry) * 0.8 * side), r1(e.z - Math.sin(e.ry) * 0.8 * side)],
      D = wander(rnd, from, rim(rnd() * 6.283), 1); if (!D) return null;
    const enter = (who, line) => ({ who, line, ends: ['はし', '氷'] }), leave = (who, line) => ({ who, line, ends: ['氷', 'はし'] }), A = enter(man, L[0]),
      B = enter(pet, L[1]), O = { ...leave(man, C), deep: [0, x] };
    // ほかの 1 人と、どちらを先に書くかは、くじで決める
    const M = two && enter(man, L[3]), N = two && leave(man, L[4].toReversed()),
      t = [...(two ? pick(rnd, [[A, M], [M, A]]) : [A]), B, ...(two ? pick(rnd, [[O, N], [N, O]]) : [O]), { who: pet, line: D, ends: ['なし', 'はし'] }, ...rest.map(free)];
    const [a, b, o, d, m, g] = [A, B, O, t.find(e => e.line === D), M, N].map(e => t.indexOf(e)), far = t.length - rest.length;
    return { t, legs: [[...walker(t, a), ...walker(t, o)], walker(t, b), ...(two ? [[...walker(t, m), ...walker(t, g)]] : []), ...rest.map((_, i) => far + i),
      walker(t, d)], loose: [from], change: [[o, x]], extra: { ice }, need: two ? [[d]] : [[b], [d]],
      first: { [key(o, 0)]: [key(b, path(L[1]).len)], [key(d, 0)]: [key(o, x)] } };
  },
  // 狐 2 匹と熊が、池をこえる。1 匹の狐だけは、まだこおっていない時に泳いだ（出た所の足あとが、ぬれている）
  凍: (rnd, c) => {
    const [who, other, ...rest] = c.who, ice = [r1(span(rnd, -1.5, 1.5)), r1(span(rnd, -1.5, 1.5)), r1(span(rnd, 3.1, 3.6))], turn = rnd() * 6.283;
    const L = Array.from({ length: 6 }, (_, i) => { const a = turn + i * 1.047 + span(rnd, -0.15, 0.15), p = rim(a + span(rnd, -0.6, 0.6)),
      q = [r1(ice[0] + Math.sin(a) * ice[2]), r1(ice[1] + Math.cos(a) * ice[2])];
      return [p, [r1((p[0] + q[0]) / 2 + span(rnd, -1.3, 1.3)), r1((p[1] + q[1]) / 2 + span(rnd, -1.3, 1.3))], q]; }).sort(() => rnd() - 0.5);
        if (L.some(l => !fair(l))) return null;
    const enter = (who, l) => ({ who, line: l, ends: ['はし', '氷'] }), leave = (who, l) => ({ who, line: l.toReversed(), ends: ['氷', 'はし'] }), [x, y] = coin(rnd),
      [u, w] = coin(rnd);
    const t = [enter(who, L[0]), enter(who, L[1]), enter(other, L[2]), leave(who, L[3]), leave(who, L[4]), leave(other, L[5]), ...rest.map(free)], wet = 3 + u;
      t[wet].wet = [0, 2.4];
    // 兎が、氷から出た熊のあとに通り、そのあとに、もう 1 匹の狐が兎を踏む：その狐は、こおったあとに来た
    const f = {}, after = all => {
      const on = i => all.flatMap(e => e[0] === 6 && e[2] === i ? [[e[1], e[3]]] : e[2] === 6 && e[0] === i ? [[e[3], e[1]]] : [])[0], a = on(5), b = on(y);
        if (!a || !b || a[0] > b[0]) return false;
      f.first[key(6, a[0])] = [key(5, a[1])]; f.first[key(y, b[1])] = [key(6, b[0])];
    };
    return Object.assign(f, { t, after, legs: [[...walker(t, x), ...walker(t, wet)], [...walker(t, y), ...walker(t, 3 + w)], [...walker(t, 2), ...walker(t, 5)],
      ...rest.map((_, i) => 6 + i)], extra: { ice },
      first: Object.fromEntries([y, 2].map(i => [key(i, path(t[i].line).len), [key(wet, path(t[wet].line).len)]])) });   // 泳いだ狐は、池がこおる前に、野原を出ている
  },
  全: (rnd, c) => { const f = FORM.抱く(rnd, c, true); return f && { ...f, snow: 1 }; },
  // そりが、自分の跡と交わる
  輪: (rnd, c) => {
    const f = FORM.野原(rnd, c); let L = null;
    for (let i = 0; i < 60 && !L; i++) { const a = rnd() * 6.283, m = inner(rnd, 0.5), r = span(rnd, 2, 3.2), s = rnd() < 0.5 ? 1 : -1, h = span(rnd, 0, 6.283),
      l = [rim(a), ...[0, 1.6, 3.2, 4.8].map(x => [r1(m[0] + Math.sin(h + x * s) * r), r1(m[1] + Math.cos(h + x * s) * r)]), rim(a + span(rnd, 1.4, 4.9))];
      if (fair(l, 0.2) && meets(l, l).length === 1) L = l; }
    if (!L) return null; f.t[0].line = L; return f;
  },
  // そり 2 台：1 台は荷をおろし、1 台は切り株で、木をのせる
  二台: (rnd, c) => {
    const f = FORM.野原(rnd, c), [down] = coin(rnd); f.after = () => {
      f.change = [0, 1].map(i => { const len = path(f.t[i].line).len, x = r1(span(rnd, 5, len - 5));
        f.t[i].deep = (i === down) === !f.back.includes(i) ? [0, x] : [x, r1(len)]; return [i, x]; }); f.hide = [f.change[down]];
          const e = stump(f.t, ...f.change[1 - down]); f.extra = { stumps: [e] }; return !!e;
    }; return f;
  },
  // そり 2 台が、どちらも切り株の横を通る。1 台は、木をのせた。もう 1 台は、切り株に見える物をおろした（下に、宝。いちばん最後にうめた）
  // おろしたそりの向きは、同じ者との 2 つの交わりだけで決まる（1 つめは、そりが先。2 つめは、その者が先）
  にせ: (rnd, c) => {
    const f = FORM.野原(rnd, c), [u, w] = coin(rnd), way = f.back.includes(u) ? -1 : 1, M = across(rnd); if (!M) return null;
    const len = path(M).len, p = span(rnd, 2.5, len / 2), q = span(rnd, p + 5, len - 2.5), 
      X = q < len - 2.5 && weave(rnd, M, ...(way > 0 ? [p, q] : [q, p])); if (!X) return null; f.t[u].line = M; f.t[2].line = X;
    f.after = all => {
      const on = all.flatMap(e => e[0] === u ? [[e[2], e[3], e[1]]] : e[2] === u ? [[e[0], e[1], e[3]]] : []).filter(e => e[0] > 1),
        two = on.flatMap(a => on.filter(b => b[0] === a[0] && b[1] > a[1] && (b[2] - a[2]) * way > 0).map(b => [a, b]))[0]; if (!two) return false;
      const [[i, a, p], [, b, q]] = two;
      f.first = { [key(i, a)]: [key(u, p)], [key(u, q)]: [key(i, b)] };
      const x = [0, 1].map(i => r1(span(rnd, 5, path(f.t[i].line).len - 5))), e = [0, 1].map(i => stump(f.t, i, x[i]));
      if (e.some(p => !p) || hyp(...e) < 4) return false;
      for (const i of [u, w]) f.t[i].deep = (i === u) === !f.back.includes(i) ? [0, x[i]] : [x[i], r1(path(f.t[i].line).len)];
      f.change = [0, 1].map(i => [i, x[i]]); f.hide = [[u, x[u], e[u]]]; f.fit = l => l.slice(-2).some(m => same(m.at, e[u], 0.1));
      f.extra = { stumps: e.map((p, i) => i === u ? [...p, 1] : p) };
    }; return f;
  },
  // 人が、行き止まりから自分の足あとの上をもどり、横へ跳ぶ
  二重: (rnd, c) => {
    const [man, ...rest] = c.who, A = wander(rnd, rim(rnd() * 6.283), inner(rnd, 0.6), 1); if (!A) return null;
    const len = path(A).len, j = r1(len - span(rnd, 4.2, 5.6)); if (j < 4) return null;
    const e = along(A, j), side = rnd() < 0.5 ? 1 : -1, from = [r1(e.x + Math.cos(e.ry) * 2 * side), r1(e.z - Math.sin(e.ry) * 2 * side)],
      B = wander(rnd, from, rim(rnd() * 6.283), 1); if (!B) return null;
    const t = [{ who: man, line: A, ends: ['はし', 'なし'], twin: [j, r1(len)] }, { who: man, line: B, ends: ['なし', 'はし'] }, ...rest.map(free)];
    return { t, legs: [[...walker(t, 0), { i: 0, from: len, to: j }, ...walker(t, 1)], ...rest.map((_, i) => 2 + i)], loose: [from], bare: [[0, j - 1, len]],
      need: [[0], [1]], twice: [j, len], via: [2, at2(A, span(rnd, j + 1.3, len - 1.3))] };
  },
  // 後ろ向きに歩いて入り、まだ、そこにいる
  逆: (rnd, c) => {
    const [man, ...rest] = c.who, A = wander(rnd, inner(rnd, 0.55), rim(rnd() * 6.283), 1); if (!A || path(A).len < 9) return null;
    return { t: [{ who: man, line: A, ends: ['なし', 'はし'] }, ...rest.map(free)], legs: c.who.map((_, i) => i), back: [0], hide: [[0, 0]], change: [[0, 0]],
      extra: { sly: true, home: at2(A, 0) } };
  },
  // 行き止まりまで行って、もどって来た。そこに、まだいる
  戻: (rnd, c) => {
    const [man, ...rest] = c.who, A = wander(rnd, rim(rnd() * 6.283), inner(rnd, 0.75), 1); if (!A) return null;
      const len = path(A).len, j = r1(len - span(rnd, 5.4, 7.4)); if (j < 4.5) return null;
    const t = [{ who: man, line: A, ends: ['はし', 'なし'], twin: [j, r1(len)] }, ...rest.map(free)]; if (hyp(at2(A, j), at2(A, len)) < 4) return null;
    return { t, legs: [[...walker(t, 0), { i: 0, from: len, to: j }], ...rest.map((_, i) => 1 + i)], bare: [[0, j - 1, len]], hide: [[0, j]], change: [[0, j]],
      need: [[0]], twice: [j + 1.5, len - 1.5],
      via: [1, at2(A, span(rnd, j + 2.4, len - 2.4))], extra: { sly: true, home: at2(A, j) } };
  },
  // 人が 1 人、野原を横切ったように見える。本当は 2 人：1 人は、荷を持って後ろ向きに入り、もう 1 人が、反対がわから、むかえに来た
  // 狐は、むかえに来た人と、たがいに踏みあう（だから、そちらは前向き）。兎は、旅人のあと・むかえの人の前に通る（だから、1 人の道ではない）
  二人: (rnd, c) => {
    const f = FORM.野原(rnd, c), M = across(rnd); if (!M) return null; const { len } = path(M), x = r1(span(rnd, 0.5, 0.68) * len), on = (a, b) => at2(M, span(rnd, a, b));
      if (len < 19) return null;
    const draw = g => { for (let i = 0; i < 40; i++) { const l = [rim(rnd() * 6.283), ...g(), rim(rnd() * 6.283)]; if (fair(l)) return l; } return null; };
    const X = draw(() => { const a = span(rnd, 2.5, x - 8), b = span(rnd, a + 5, x - 2.6), e = along(M, (a + b) / 2), d = span(rnd, 1.6, 3) * (rnd() < 0.5 ? 1 : -1);
      return [at2(M, a), [r1(e.x + Math.cos(e.ry) * d), r1(e.z - Math.sin(e.ry) * d)], at2(M, b)]; }),
      Y = X && draw(() => [on(x + 2.6, len - 2.5), on(2.5, x - 2.6)]); if (!Y) return null;
    [M, X, Y].forEach((l, i) => { f.t[i].line = l; }); f.t[0].deep = [x, r1(len)]; f.change = f.hide = [[0, x]];
      f.legs = [[{ i: 0, from: 0, to: x }], [{ i: 0, from: len, to: x }], 1, 2, 3]; f.extra = { sly: true, home: at2(M, x) };
    // 旅人が、入って来るとちゅうでうめた小山が、早いうちにあること（1 人の道と思うと、それがいちばん最後になってしまう）
    f.fit = l => l.slice(0, -2).some(m => !m.i && nearest(M, ...m.at).s > x + 1);
    f.after = all => {
      const on = i => all.flatMap(e => e[0] === 0 && e[2] === i ? [[e[1], e[3]]] : e[2] === 0 && e[0] === i ? [[e[3], e[1]]] : []).sort((a, b) => a[1] - b[1]),
        [a, b] = on(1), [u, w] = on(2);
      if (!b || !w || !(a[0] < b[0] && b[0] < x && u[0] > x && w[0] < x)) return false;
      f.first = { [key(1, a[1])]: [key(0, a[0])], [key(0, b[0])]: [key(1, b[1])], [key(2, u[1])]: [key(0, u[0])], [key(0, w[0])]: [key(2, w[1])] };
    }; return f;
  },
};

/* 形が、目で見て読めるように、線をそろえる：交わりは直角に近く、たがいにはなれ、ほかの線は近づきすぎない。
   まだない線は、いまある線と合う物が出るまで引き直す。交わりの列 [[線, s, 線, s]] を返す（だめなら null） */
function fill(rnd, f, c) {
  const { t, joints = [], loose = [], shy = [], ties = [] } = f, ice = f.extra?.ice, cross = [], place = e => at2(t[e[0]].line, e[1]), done = [];
  const fits = i => {
    const add = [], { l } = path(t[i].line);
    for (let j = 0; j < t.length; j++) {
      if (!t[j].line || (j !== i && !done.includes(j))) continue; if (j === i && t[i].who !== '橇') { if (meets(t[i].line, t[i].line).length) return null; continue; }
      const own = joints.filter(e => (e[0] === i && e[2] === j) || (e[0] === j && e[2] === i));
      for (const [a, b, sin] of meets(t[i].line, t[j].line)) {
        if (own.some(e => (e[0] === i ? Math.abs(e[1] - a) + Math.abs(e[3] - b) : Math.abs(e[1] - b) + Math.abs(e[3] - a)) < 1.2)) continue;
        if (ties.some(p => hyp(p, at2(t[i].line, a)) < 0.5)) continue;
        if (sin < 0.64 || Math.hypot(...at2(t[i].line, a)) > FIELD - 1.3 || own.length) return null;
        if (shy.some(([h, x, y]) => (h === i && a > x - 1.6 && a < y + 1.6) || (h === j && b > x - 1.6 && b < y + 1.6))) return null; add.push([i, a, j, b]);
      }
    }
    const all = [...cross, ...add, ...joints.filter(e => t[e[0]].line && t[e[2]].line)].map(place), near2 = [...all, ...loose];
      if (all.some((p, n) => all.some((q, m) => m < n && hyp(p, q) < 2.6))) return null;
    if (ice && l.some((p, n) => hyp(p, ice) < ice[2] + 0.8 && !(t[i].ends[0] === '氷' && n < 12) && !(t[i].ends[1] === '氷' && n > l.length - 13))) return null;
    for (const j of done) {
      if ([0, -1].some(a => [0, -1].some(b => { const n = hyp(t[i].line.at(a), t[j].line.at(b)); return n < 1.9 && (n > 0.01 || !ties.length); }))) return null;
      const B = path(t[j].line).l; for (let n = 0; n < l.length; n += 3) for (let m = 0; m < B.length; m += 3) { const [x, z] = l[n], a = x - B[m][0], b = z - B[m][1];
        if (a * a + b * b < 2 && x * x + z * z < 108 && !near2.some(p => hyp(p, l[n]) < 2.5)) return null; }
    }
    return add;
  };
  const fixed = t.flatMap((e, i) => e.line ? [i] : []);
  for (const i of [...fixed, ...t.flatMap((e, i) => e.line ? [] : [i])]) {
    let add = null; if (fixed.includes(i)) add = fits(i);
    else for (let n = 0; n < 60 && !add; n++) { t[i].line = f.via?.[0] === i ? through(rnd, f.via[1]) : ice && rnd() < 0.8 ? around(rnd, ice) : across(rnd);
      add = t[i].line && fits(i); }
    if (!add) return null; cross.push(...add); done.push(i);
  }
  if (cross.length < c.cross[0] || cross.length > c.cross[1] || (f.twice && !cross.some(e => e[2] === 0 && e[3] > f.twice[0] + 0.8 && e[3] < f.twice[1] - 0.8))) return null;
  const all = [...cross, ...joints]; if (f.after?.(all) === false) return null;
  if (f.change?.some(([i, s, here]) => (!here && all.some(e => hyp(place(e), at2(t[i].line, s)) < 2.3)) || Math.hypot(...at2(t[i].line, s)) > FIELD - 1.2)) return null;
  f.legs = f.legs.map(l => Array.isArray(l) ? l : walker(t, l, f.back?.includes(l))); return all;
}
/* 歩かせる：交わりや様子の変わる所を、だれがいつ通るかを、くじで決める（みんな、立ち止まったり急いだりする）。返り値：線ごとの、通った時の列 [{ from, to, knots [[s, 時]…], at(s) 時 }] */
function walk(rnd, f, all) {
  const { t, change = [], legs, first = {} } = f, pass = t.map(() => []), done = new Set();
  const queue = legs.map(l => l.flatMap(e => {
    const lo = Math.min(e.from, e.to), hi = Math.max(e.from, e.to),
      p = { ...e, knots: [], at: s => { const k = p.knots, n = Math.max(1, k.findIndex(([x], j) => j && (s - x) * Math.sign(e.to - e.from) <= 1e-6)),
      [[a, ta], [b, tb]] = [k[n - 1], k[n]]; return ta + (tb - ta) * (s - a) / (b - a || 1); } }; pass[e.i].push(p);
    const cut = [...all.flatMap(x => [...(x[0] === e.i ? [x[1]] : []), ...(x[2] === e.i ? [x[3]] : [])]),
      ...change.filter(x => x[0] === e.i && !x[2]).map(x => x[1])].filter(s => s > lo + 0.3 && s < hi - 0.3).sort((a, b) => (a - b) * Math.sign(e.to - e.from));
    return [e.from, ...cut, e.to].map(s => ({ p, s, key: key(e.i, s) }));
  }));
  const stay = span(rnd, 0, 0.6); let now = 0, last = null;                               // stay：同じ者が、続けて動きやすいか
  while (queue.some(l => l.length)) {
    const free = queue.filter(l => l.length && (first[l[0].key] || []).every(k => done.has(k))); if (!free.length) return null;
    const l = free.includes(last) && rnd() < stay ? last : pick(rnd, free.flatMap(l => l.map(() => l))), e = l.shift(); e.p.knots.push([e.s, now += span(rnd, 1.5, 4)]);
    done.add(e.key); last = l;
  }
  return pass;
}
const when = (pass, i, s) => pass[i].filter(e => s >= Math.min(e.from, e.to) - 0.05 && s <= Math.max(e.from, e.to) + 0.05).map(e => e.at(s)).sort((a, b) => a - b);

// 合格した盤を 10 個ためて、いちばん考える所の多い物を返す（交わりを 1 つかくすと、順が決まらなくなる。そういう交わりの数と、掘る者が入れかわる数）
const pool = new Map(); export const weigh = st => st.over.filter((_, i) => { try { return orders(seen({ ...st, over: st.over.filter((_, j) => j !== i) })).length !== 1;
  } catch { return true; } }).length + owner(st).filter((e, i, l) => i && e !== l[i - 1]).length;
function make(rnd, c) {
  if (c.walk) return draft(rnd, c);
  const st = grow(rnd, c), l = pool.get(c) || pool.set(c, []).get(c); if (st) l.push([weigh(st), st]); if (l.length < (c.best || 10)) return null;
  pool.delete(c); return l.reduce((a, b) => b[0] > a[0] ? b : a)[1];
}
export function grow(rnd, c) {
  const f = FORM[c.form](rnd, c), all = f && fill(rnd, f, c); if (!all) return null; const { t, bare = [], change = [], hide = [] } = f,
    places = all.map(e => at2(t[e[0]].line, e[1]));
  // 小山を置ける所：交わりなどで区切った線の、1 くぎりに 1 つ
  const slots = t.flatMap((e, i) => {
    const { len } = path(e.line), cut = [0, ...all.flatMap(x => [...(x[0] === i ? [x[1]] : []), ...(x[2] === i ? [x[3]] : [])]),
      ...change.filter(x => x[0] === i).map(x => x[1]), len].sort((a, b) => a - b), out = [];
    for (let n = 0; n + 1 < cut.length; n++) {
      let best = null; for (let s = cut[n]; s <= cut[n + 1]; s += 0.5) {
        const p = at2(e.line, s), far = Math.min(...places.map(q => hyp(p, q)), ...change.map(x => hyp(p, at2(t[x[0]].line, x[1])) - 0.9),
          ...t.map((o, j) => j === i ? 9 : nearest(o.line, ...p).d + 0.3), f.extra?.ice ? Math.abs(hyp(p, f.extra.ice) - f.extra.ice[2]) + 0.4 : 9, s + 0.6,
            len - s + 0.6);
        if (far > 1.9 && Math.hypot(...p) < FIELD - 1.1 && !bare.some(([h, a, b]) => h === i && s > a && s < b) && (!best || Math.min(far, 2.6) > best.far)) best = { i,
          s, p, far: Math.min(far, 2.6) };
      }
      if (best) out.push(best);
    }
    return out;
  });
  if (slots.length + hide.length + (c.cover || 0) < c.n) return null;
  for (let go = 0; go < 120; go++) {
    const pass = walk(rnd, f, all); if (!pass) continue; let ok = true;
    const over = all.map(([i, a, j, b]) => {
      let p = when(pass, i, a), q = when(pass, j, b); if (i === j) { p = [pass[i][0].at(a)]; q = [pass[i][0].at(b)]; }
      if (p.some(x => q.some(y => Math.abs(x - y) < 1.2))) { ok = false; return null; } const A = [i, r1(a)], B = [j, r1(b)];
      if (p.length === 2 && q.length === 1 && p[0] < q[0] && q[0] < p[1]) return [...B, ...A, 2];
        if (q.length === 2 && p.length === 1 && q[0] < p[0] && p[0] < q[1]) return [...A, ...B, 2];
      return p.at(-1) > q.at(-1) ? [...A, ...B] : [...B, ...A];
    });
    if (!ok || (f.twice && !over.some(e => e[4]))) continue; if (c.pair && ![[0, 1], [1, 0]].every(([a, b]) => over.some(e => e[0] === a && e[2] === b))) continue;
    const trails = t.map(e => ({ who: e.who, line: e.line, ends: e.ends, ...(e.deep && { deep: e.deep }), ...(e.twin && { twin: e.twin }),
      ...(e.pads && { pads: e.pads }), ...(e.wet && { wet: e.wet }) }));
    if (f.snow) {
      const end = Math.max(...pass.flat().map(p => p.at(p.to))), stop = span(rnd, 0.25, 0.7) * end; let turn = 0; trails.forEach((e, i) => {
        const p = pass[i][0], { len } = path(e.line), old = []; for (let s = 0; s <= len; s += 0.1) if (p.at(s) < stop) old.push(s); if (!old.length) return;
        const way = p.from < p.to, a = way ? 0 : old[0], b = way ? old.at(-1) : len; e.soft = [r1(a), r1(b)];
        if (b - a < len - 0.3) { turn++; if (b - a < 3 || len - (b - a) < 3 || places.some(q => hyp(q, at2(e.line, way ? b : a)) < 1.8)) ok = false; }
      });
      if (!ok || turn < f.snow) continue;
    }
    const secret = hide.map(([i, s, p]) => ({ p: p || at2(t[i].line, s), t: when(pass, i, s).at(-1), i, hid: true })),
      lids = over.map((e, n) => [rnd(), n]).sort((a, b) => a[0] - b[0]).slice(0, c.cover || 0).map(([, n]) => {
      const [i, s] = over[n], e = along(t[i].line, s); over[n][4] = 1; return { p: [r1(e.x), r1(e.z)], t: when(pass, i, s)[0], i }; });
    const put = slots.filter(e => !trails[e.i].soft || Math.min(...trails[e.i].soft.map(x => Math.abs(x - e.s) < 0.05 ? 9 : Math.abs(x - e.s))) > 1.6).map(e => ({ ...e,
      t: when(pass, e.i, e.s)[0] }));
    const every = [...put, ...secret, ...lids], fixed = [...secret, ...lids];
    const board = l => ({ trails, over, spots: l.sort((a, b) => a.t - b.t).map(e => e.hid ? [...e.p, 1] : e.p), ...f.extra }), full = board([...every]);
    if (c.new === '途中' && orders(seen(full), '途中').length) continue; const S = stories(seen(full), '', c.sly);
      if (!alone(S) || S.some(x => x.marks.length !== S[0].marks.length)) continue;
    const marks = S[0].marks, sure = (a, b) => S.every(({ marks: m, line }) => same(m[a].at, marks[a].at, 0.05) && same(m[b].at, marks[b].at,
      0.05) && line.after(line.of(m[a]), line.of(m[b])));
    const less = marks.map((_, a) => marks.map((_, b) => a !== b && sure(a, b))), must = marks.flatMap((m, a) => fixed.some(e => same(e.p, m.at, 0.3)) ? [a] : []);
    // 前後が、きちんと決まる物だけの、長さ n の列を、全部さがす（多すぎる時は、とちゅうまで）
    const far = marks.map(a => marks.map(b => hyp(a.at, b.at) > 2.7)), found = [], chain = l => {
      if (found.length > 1500) return;
      if (l.length < c.n) { marks.forEach((_, b) => { if (!l.length || (less[l.at(-1)][b] && l.every(a => far[a][b]))) chain([...l, b]); }); return; }
      const on = new Set(l.map(a => marks[a].i)); if (must.every(a => l.includes(a)) && on.size >= (c.on || Math.min(c.n - 2, t.length - 1))
        && l.filter(a => !marks[a].i).length >= (c.own || 0) && !f.need?.some(e => !e.some(i => on.has(i))) && f.fit?.(l.map(a => marks[a])) !== false) found.push(l);
    };
    chain([]);
    for (let n = 0; n < 14 && found.length; n++) {
      const [l] = found.splice(Math.floor(rnd() * found.length), 1), own = every.filter(e => l.some(a => same(marks[a].at, e.p, 0.3))), st = board(own);
      if (own.length !== c.n || sweep(st) || !judge(st, c).ok) continue; const two = c.form === '二人';
        st.trails = trails.map((e, i) => two && !i ? { ...e, clock: clock(pass[0].slice(0, 1)), other: clock(pass[0].slice(1)) } : { ...e, clock: clock(pass[i]) });
        return st;
    }
  }
  return null;
}
const clock = l => l.flatMap(p => p.knots.map(([s, t]) => [r1(s), r1(t)]));

// ── 確かめる ──
const judged = new WeakMap();
// うめた物ごとの、線の番号（小山の下の交わりなら、上の線）
const owner = st => st.spots.map(([x, z]) => { const lid = st.over.find(([a, s, , , mark]) => mark === 1 && same(at2(st.trails[a].line, s), [x, z], 0.3));
  const host = beside(st, [x, z]); return host >= 0 ? host : lid ? lid[0] : st.trails.findIndex(t => nearest(t.line, x, z).d < 0.4); });
// 答えに要らない道（それがなくても、順が決まる）
const idle = st => { const who = owner(st); return st.trails.filter((t, i) => {
  if (t.ends.some(e => e !== 'はし') || who.includes(i) || st.over.some(e => e[4] === 1 && (e[0] === i || e[2] === i))) return false; const id = j => j > i ? j - 1 : j;
  try { return orders(seen({ ...st, trails: st.trails.filter((_, j) => j !== i),
    over: st.over.filter(e => e[0] !== i && e[2] !== i).map(([a, s, b, u, ...m]) => [id(a), s, id(b), u, ...m]) })).length === 1; } catch { return false; } }).length; };
function judge(st, c) {
  if (judged.has(st)) return judged.get(st);
  // つじつまの合う話が、1 つだけのこと（ちがう話でも順が同じになる盤は、その段の考えがなくても解ける）
  const v = seen(st), right = st.spots.map(e => [e[0], e[1]]), is = l => l.length === right.length && l.every((e, i) => same(e, right[i], 0.5)), l = orders(v, '', c.sly),
    S = stories(v, '', c.sly), who = owner(st);
  const any = { ...v, n: null }, one = alone(S) && alone(stories(any, '', c.sly)) && orders(any, '', c.sly).length === 1,
    blind = list(c.new).map(lack => { const l = orders(v, lack); return { lack, n: l.length, hit: l.filter(is).length }; });
  // 者ごとに順番を 1 つ付けたのでは、当たらないこと（ほかの者をはさんで、同じ者が 2 度出てくる）
  const mixed = c.new !== '途中' || who.some((a, i) => i && who[i - 1] !== a && who.slice(0, i).includes(a)),
    run = who.reduce(([n, m], a, i) => { const k = a === who[i - 1] ? n + 1 : 1; return [k, Math.max(m, k)]; }, [0, 0])[1];
  const loop = !c.loop || !stories(any, c.new).length;
  const pairs = !c.pairs || new Set(stories(v, '雪').map(e => JSON.stringify(e.links))).size > 1,
    knot = [c.knot && 1, c.both && -1].every(w => !w || !timeline(v, v.trails.map(t => t.who === '人' ? w : 1), [], ''));
  const r = { l, blind, ok: one && mixed && loop && pairs && knot && run <= (c.run || 2) && l.length === 1 && is(l[0])
    && blind.every(e => !e.hit || e.n >= (c.many || 1e9)) && idle(st) <= (c.spare || 0) }; judged.set(st, r); return r;
}
// 考えなくても当たる順か：1 つの方向へ歩きながら順に、か、野原をぐるりと回りながら順に
function sweep(st) {
  const l = st.spots.map(([x, z]) => [x, z]), n = l.length, up = v => v.every((e, i) => !i || e > v[i - 1]); if (n < 4) return false;
  for (let a = 0; a < 6.283; a += 0.1) if (up(l.map(([x, z]) => x * Math.sin(a) + z * Math.cos(a)))
    || [1, -1].some(w => up(l.map(([x, z]) => ((Math.atan2(x, z) * w - a) % 6.2832 + 6.2832) % 6.2832)))) return true; return false;
}
function check(id, s, st) {
  const c = spec[id][s]; if (c.walk) return probe(c, st); const r = judge(st, c), gap = Math.min(...st.spots.flatMap((a, i) => st.spots.slice(0, i).map(b => hyp(a, b))));
  const told = tale(st).filter(e => e.what === '埋').every((e, i) => e.spot === i);    // 答え合わせの順も、うめた順と同じか
  return { ok: r.ok && told && !sweep(st) && st.spots.length === c.n && gap > 2.6,
    values: { 答え: r.l.length, 足あと: st.trails.length, 交わり: st.over.length, うめた物: st.spots.length, 見えない物: st.spots.filter(e => e[2]).length,
    要らない道: idle(st), ...Object.fromEntries(r.blind.map(e => [`「${e.lack}」を知らない候補`, e.hit ? e.n : `${e.n}（当たりなし）`])) } };
}

// ── 足あとを、作る盤（40）──
const FOOT = 2.8, YOU = 2.5, STAND = [0, -FIELD], pace = t => (PACE[t.who] || YOU / 10) * 10;   // 人・道にそって歩く人の速さ（m／秒）／何ものっていない台（4 段とも、同じ所）
/* 見える物だけから、道すじ（advise の plan）を考える。{ plan, slack いちばんきびしい所の余り（秒）, late 止めずに（人なら、立ち止まらずに）行くと、これだけ間にあわない（秒）, plain 動物を先に出してから台へ行くと、これだけ間にあわない（秒。靴 だけ）、両 なら pair・A・B（交わりの役） } か null */
export function planner(v) {
  const T = v.trails, h = T.findIndex(t => t.who === '人'), O = v.over, go = (a, b) => hyp(a, b) / FOOT + 0.8, best = l => l.filter(Boolean).reduce((a, b) => !a || b.slack > a.slack ? b : a, null), V = T.map(pace);
  // 2 ひきが、同じ向きに 2 回交わる：f は 1 つめで先、g は 2 つめで先
  const pair = ([p, q]) => { if (p[1] > q[3]) [p, q] = [q, p]; const [g, g1, f, f1] = p, [F, f2, G, g2] = q; return F === f && G === g && f2 > f1 && g2 > g1 ? { g, g1, f, f1, f2, g2 } : null; };
  // 追いこせない時：1 つめをこえた f の前に立って、g が 2 つめをこえるまで、止める。late：いちばんうまく出しても、これだけ間にあわない（秒）
  const stop = ({ g, g1, f, f1, f2, g2 }) => { const lo = f1 / V[f] - g1 / V[g], late = lo - f2 / V[f] + g2 / V[g], reach = go(T[f].from, T[g].from), x = Math.max(reach, lo + 0.7), out = [];
    for (let s = f1 + 2.6; s <= f2 - 1.5; s += 0.5) { const at = T[f].way[Math.round(s + 1)], hold = { hold: f, s: r1(s), until: [g, r1(g2 + 1)] }; if (T[g].way.some(w => hyp(w, at) < 2.6)) continue;
      out.push({ late, plan: [{ who: f }, { who: g, after: [f, r1(x * V[f])] }, hold], slack: (s - 1.5) / V[f] - x - go(T[g].from, at) });
      if (reach < -lo - 0.7) out.push({ late, plan: [{ who: g }, { who: f }, hold], slack: (s - 1.5) / V[f] - go(T[f].from, at) }); }
    return best(out); };
  if (h < 0) {
    const e = pair(O); if (!e) return null; const { g, g1, f, f1, f2, g2 } = e;
    // f の lo 秒あとから hi 秒あとまでに g を出せば、追いこせる（負なら、g を先に出す）
    const lo = f1 / V[f] - g1 / V[g], hi = f2 / V[f] - g2 / V[g], reach = go(T[f].from, T[g].from); if (hi - lo <= 1) return stop(e);
    const x = -Math.max(reach, -(lo + hi) / 2), y = Math.max(reach, Math.min((f1 + 0.8) / V[f], (lo + hi) / 2));
    return best([{ plan: [{ who: g }, { who: f, after: [g, r1(-x * V[g])] }], slack: Math.min(x - lo, hi - x) }, { plan: [{ who: f }, { who: g, after: [f, r1(y * V[f])] }], slack: Math.min(y - lo, hi - y) }]);
  }
  const A = O.find(e => e[2] === h), B = O.find(e => e[0] === h); if (!A || !B) return null; const [f, fa, , ha] = A, [, hb, g, gb] = B, end = r1(hb + 0.5);   // A 人が先に通る所／B 人が、あとから通る所
  if (h === 1) {
    // 先に通りぬけて、道のとちゅうで、動物がむこうの交わりを行くまで待つ
    if (ha > hb || fa > gb) return null; const on = { on: r1((ha + hb) / 2) }, rest = { on: end, after: [f, r1(gb + 0.7)] }, slack = (fa - 3) / V[f] - go(T[f].from, v.stand) - on.on / YOU;
    return { plan: slack > 1 ? [{ who: f }, { who: h }, on, rest] : [{ who: h }, on, { who: f }, rest], slack: Math.max(slack, 5), late: (gb - fa) / V[f] - (hb - ha) / YOU, plain: hyp(T[f].from, v.stand) / FOOT + ha / YOU - fa / V[f] };
  }
  // 先に、f の道のむこうまで歩いておく。それから 2 ひきを出して、f を止める。g が 2 つめをこえたら、道にもどって、g の足あとをふんで行く
  const e = pair(O.filter(e => e !== A && e !== B)); if (!e || e.f !== f || e.g !== g || f === g || ha > hb || gb < e.g1 || gb > e.g2 || fa < e.f1 || fa > e.f2) return null; const top = stop(e);
  return top && { ...top, plan: [{ who: h }, { on: r1(Math.min(ha + 1.8, (ha + hb) / 2)) }, ...top.plan, { on: end }], pair: e, A, B };
}
/* 出す時（秒）を決めて、0.1 秒ずつ歩かせてみる。合えば true。stop(i, 所の列, 秒) が true の間、その者は止まる */
function fate(st, start, stop) {
  const pos = start.map(() => -1), r = st.over.map(() => 0);
  for (let t = Math.min(...start); t < 120 && r.includes(0) && !r.includes(2); t += 0.1) {
    start.forEach((a, i) => { if (t >= a && !stop?.(i, pos, t)) pos[i] = Math.max(0, pos[i]) + pace(st.trails[i]) * 0.1; });
    st.over.forEach(([a, sa, u, su], c) => { r[c] ||= pos[a] >= sa ? 2 : pos[u] >= su ? 1 : 0; });
  }
  return r.every(e => e === 1);
}
const perms = l => l.length < 2 ? [l] : l.flatMap((e, i) => perms(l.filter((_, j) => j !== i)).map(r => [e, ...r]));
const oneByOne = st => perms(st.trails.map((_, i) => i)).filter(o => { const start = []; let t = 0; for (const i of o) { start[i] = t; t += path(st.trails[i].line).len / pace(st.trails[i]) + 2; } return fate(st, start); }).length;
/* 止めるつもりのない人：さわる順と、待つ秒（0.5 秒きざみ、12 秒まで）を全部ためして、合う数。台に立ったら、はしまで立ち止まらない。人が前を横切る間は、動物も止まる（k の tread と同じ） */
function roam(st) {
  const T = st.trails, h = T.length - 1, from = T.map(t => t.who === '人' ? st.stand : post(t)), { l, len } = path(T[h].line); let hit = 0;
  for (const o of perms(T.map((_, i) => i))) for (let a = 0; a <= 12; a += 0.5) for (let b = 0; b <= (h > 1 ? 12 : 0); b += 0.5) {
    const start = [], legs = []; let t = 0, at = from[o[0]];                           // legs：[着く時, 場所]
    o.forEach((i, n) => { if (n) { t += hyp(at, from[i]) / FOOT + 0.3; legs.push([t, from[i]]); t += [0, a, b][n]; } at = from[i]; legs.push([start[i] = t, at]); if (i === h) { t += len / YOU; at = l.at(-1); legs.push([t, at]); } });
    const body = t => { const s = (t - start[h]) * YOU; if (s >= 0 && s <= len) return l[Math.min(l.length - 1, Math.floor(s / GAP))];
      const n = legs.findIndex(e => e[0] > t); if (n < 1) return n ? at : legs[0][1]; const [[p, u], [q, w]] = [legs[n - 1], legs[n]], k = (t - p) / (q - p); return [u[0] + (w[0] - u[0]) * k, u[1] + (w[1] - u[1]) * k]; };
    if (fate(st, start, (i, pos, t) => { if (i === h || pos[i] < 2) return false; const e = along(T[i].line, pos[i] + 1); return hyp([e.x, e.z], body(t)) < 1.55; })) hit++;
  }
  return hit;
}
/* 止めるのと歩くのを、べつべつにする人：先に止めて、それから台へ行く／先にはしまで歩いて、それから止める。どこで、いつ止めても、これだけ間にあわない（秒。負なら、間にあう） */
function apart(st, { pair: e, A, B }) {
  const T = st.trails, h = T.length - 1, { len } = path(T[h].line), go = (a, b) => hyp(a, b) / FOOT, at = s => at2(T[e.f].line, s), V = T.map(pace), out = [];
  for (let s = e.f1; s <= A[1]; s += 0.2) out.push(go(at(s + 1), st.stand) + A[3] / YOU - (A[1] - s) / V[e.f]);   // 放すと、すぐに、自分の道まで来てしまう
  for (let s = e.f1; s <= e.f2; s += 0.2) out.push((len - B[1]) / YOU + go(at2(T[h].line, len), at(s + 1)) + (B[3] - e.g1) / V[e.g] - (s - e.f1) / V[e.f]);   // g のあとを歩きおわるころには、行ってしまっている
  return Math.min(...out);
}
function probe(c, st) {
  const n = st.trails.length, man = st.trails[n - 1].who === '人', from = st.trails.map(t => t.who === '人' ? st.stand : post(t)), gap = Math.min(...from.flatMap((a, i) => [...from.slice(0, i), ...(st.trails[i].who === '人' ? [] : [st.stand])].map(b => hyp(a, b)))),
    one = oneByOne(st), ok = !one && gap > 3 && n === c.who.length && st.over.length === c.cross[0], m = planner(seen(st)), values = { 足あと: n, 交わり: st.over.length, '1 つずつで合う順': one }; if (!m) return { ok: false, values };
  if (man) { const free = roam(st), e = m.pair, split = e ? apart(st, m) : 9, room = e ? e.g1 / pace(st.trails[e.g]) - e.f1 / pace(st.trails[e.f]) - hyp(from[e.f], from[e.g]) / FOOT : 9; Object.assign(values, { '立ち止まらずに合う歩き方': free, [e ? '止めずに間にあわない秒' : '立ち止まらずに間にあわない秒']: r1(m.late) }, e ? { '止めるのと歩くのを分けて間にあわない秒': r1(split), '2 ひきめを出してよい秒': r1(room) } : { '動物を出してから台へ行って間にあわない秒': r1(m.plain) });
    return { ok: ok && !free && m.late > 2.4 && (e || m.plain > 1) && split > 1 && room > 2.4, values }; }
  // 続けてさわる人・何秒でもずらして出す人（しるしの石を見て、はじめの交わりを先に通る者から出す人をふくむ）
  const quick = [[0, 1], [1, 0]].filter(([a, b]) => { const s = [0, 0]; s[b] = hyp(from[a], from[b]) / FOOT + 0.3; return fate(st, s); }).length, first = st.over.reduce((a, b) => Math.min(a[1], a[3]) < Math.min(b[1], b[3]) ? a : b)[2];
  let wide = 0, run = 0, lead = 0; for (let d = -28; d <= 28; d += 0.25) { const hit = fate(st, [Math.max(0, -d), Math.max(0, d)]); run = hit ? run + 0.25 : 0; wide = Math.max(wide, run); if (hit && (d === 0 || d > 0 === (first === 0))) lead++; }
  const p = st.plan, h = p.find(e => e.hold != null), by = fate(st, [0, 1].map(i => i === p[0].who ? 0 : Math.max(hyp(...from) / FOOT + 0.5, (p[1].after?.[1] || 0) / pace(st.trails[p[0].who]))), h && ((i, pos) => i === h.hold && pos[i] >= h.s - 1.5 && pos[h.until[0]] < h.until[1]));
  Object.assign(values, { 'すぐ続けて出して合う順': quick, 'ずらしてよい秒': wide, '先に着く者から出して合う出し方': lead });
  return { ok: ok && by && !quick && (c.walk === '先' ? wide >= 3 && !lead : !wide), values };
}
// 線 M を、所 x と y で 2 回またぐ線。間は、横へ far m の遠まわり
function twice(rnd, M, x, y, far) {
  for (let i = 0; i < 400; i++) { const side = rnd() < 0.5 ? 1 : -1, out = s => { const e = along(M, s), d = side * span(rnd, ...far); return [r1(e.x + Math.cos(e.ry) * d), r1(e.z - Math.sin(e.ry) * d)]; },
    l = [rim(rnd() * 6.283), at2(M, x), ...(far[0] > 4 ? [out(x + span(rnd, -1, 1)), out(y + span(rnd, -1, 1))] : [out((x + y) / 2)]), at2(M, y), rim(rnd() * 6.283)];
    if (l.every((p, i) => !i || i > l.length - 2 || Math.abs(Math.atan2(...((a, b) => [a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]])([p[0] - l[i - 1][0], p[1] - l[i - 1][1]], [l[i + 1][0] - p[0], l[i + 1][1] - p[1]]))) < 1.7) && fair(l) && meets(M, l).length === 2) return l; }
  return null;
}
/* くじだけでは、なかなか出ない形の下書き（くじで少しずつ動かし、うら返す）。
   先：兎は、熊の鼻先を横切ってから、大きく遠まわりする／両：人の道が、熊の道をこえたあと、2 回めの交わりへ向かう鳥の道をこえる */
const DRAFT = {
  先: [[[-9, -6.3], [-4, -5.5], [-1, -2], [-3, 1.5], [-4.5, 6], [-6, 9.2]], [[-11, 0], [-7, 0.5], [-3, 1.5], [3, 1], [6.5, 4], [3, 8], [-4, 6], [-9.5, 5]]],
  両: [[[-11, 0], [-6, 0], [0, 0], [5, 0], [11, 0]], [[-9.7, -5.2], [-5.5, -7], [-2.9, -4], [-6, 0], [-5.5, 4], [0, 6.5], [4.5, 4], [4.5, 0], [6, -9.2]], [STAND, [0, 0], [0, 11]]],
};
function draft(rnd, c) {
  const t = c.who.map(free), flip = rnd() < 0.5 ? 1 : -1, far = span(rnd, 0.3, 2.2);
  if (DRAFT[c.walk]) DRAFT[c.walk].forEach((l, i) => { for (let k = 0; k < 40 && !t[i].line; k++) { const m = l.map(([x, z], n) => { const p = [(x + span(rnd, -far, far)) * flip, z + span(rnd, -far, far)]; return x === STAND[0] && z === STAND[1] ? STAND : n && n < l.length - 1 ? p.map(r1) : rim(Math.atan2(...p)); }); if (fair(m)) t[i].line = m; } });
  else {
    const boots = c.walk === '靴', M = boots ? wander(rnd, STAND, rim(span(rnd, -1.9, 1.9)), 1) : across(rnd), len = M && path(M).len; if (!M || len > (boots ? 25 : 30)) return null;
    const x = span(rnd, 3.4, 13), y = span(rnd, x + 4.7, x + 14); if (y > len - 3.2) return null; t[boots ? 1 : 0].line = M; t[boots ? 0 : 1].line = twice(rnd, M, x, y, boots ? [4.5, 9] : [2.8, 5]);
  }
  if (t.some(e => !e.line)) return null;
  const all = fill(rnd, { t, legs: [] }, c); if (!all) return null; const beasts = t.filter(e => e.who !== '人'), at = all.map(e => at2(t[e[0]].line, e[1]));
  if (beasts.some(e => path(e.line).len > (c.walk === '両' ? 42 : 38) || path(e.line).l.some(p => hyp(p, STAND) < 2.8) || hyp(post(e), STAND) < 4) || all.some(e => e[1] < 3.2 || e[3] < 3.2) || at.some((p, i) => at.slice(0, i).some(q => hyp(p, q) < 4.5))) return null;
  if (beasts[1] && hyp(post(beasts[0]), post(beasts[1])) < 4) return null;
  // しるしの石：交わりから 2.1 m、どの道からも、いちばん遠い所
  const stone = p => Array.from({ length: 24 }, (_, i) => [r1(p[0] + Math.sin(i / 24 * 6.283) * 2.1), r1(p[1] + Math.cos(i / 24 * 6.283) * 2.1)]).map(q => [Math.min(...t.map(e => nearest(e.line, ...q).d)), q]).sort((a, b) => b[0] - a[0])[0][1];
  const row = ([a, sa, b, sb], up, i) => up === a ? [a, r1(sa), b, r1(sb), stone(at[i])] : [b, r1(sb), a, r1(sa), stone(at[i])], trails = t.map(({ who, line }) => ({ who, line })), base = { walk: true, trails, stand: STAND };
  // 上と下の、どの組が、その段の考えにちょうど合うか
  for (const up of spread(all, e => [e[0], e[2]]).sort(() => rnd() - 0.5)) {
    const st = { ...base, over: all.map((e, i) => row(e, up[i], i)) }, m = planner(seen(st)); if (!m || m.slack < (c.walk === '止' ? 0.7 : 1.3) || (m.late != null && !(m.late > 1.2))) continue; st.plan = m.plan; if (probe(c, st).ok) return st;
  }
  return null;
}
/* ── 文字での見え方（40）── */
const HEAD = { '∴': '雪の上の、うすい道（足あとは、まだない）', '×': '道が交わる所（そばに、しるしの石）', '像': '石の像', '空': '像がぬけ出したあとの、からの台', '台': '何ものっていない台', '光': '光の動物' }, print = who => who === '人' ? '靴' : who, foot = who => who === '人' ? 'くつ' : who;
function stroll(v, key) {
  const T = v.trails, h = T.findIndex(t => t.who === '人'), meet = i => v.over.flatMap((e, c) => [[e[0], e[1]], [e[2], e[3]]].filter(o => o[0] === i).map(o => ({ s: o[1], at: cell(v.stones[c].cross) }))).sort((a, b) => a.s - b.s);
  const route = i => [...meet(i).map(e => `×${e.at}（はじめから ${Math.round(e.s)} m）`), `${way(T[i].way.at(-1))}（${Math.round(T[i].len)} m）`].join(' → ');
  if (key === '0') return ['野原を、真上から見た絵。足あとが、もう付いている：', ...T.map((t, i) => `・${foot(t.who)}の足あと：${i === h ? `${cell(v.stand)} の、何ものっていない台` : `${cell(t.from)} の${t.who}の像`} → ${meet(i).map(e => e.at).join(' → ')} → ${way(t.way.at(-1))}`),
    ...v.stones.map(e => `・${cell(e.cross)} で重なっている。上に${foot(e.up)}、下に${foot(e.down)}`)].join('\n');
  if (key != null) return ''; const map = Array.from({ length: 144 }, () => '・'), put = (at, t) => { const c = cellOf(O, G, { x: at[0], z: at[1] }); if (c) map[c[1] * 12 + c[0]] = t; };
  T.forEach(t => t.way.forEach(at => put(at, '∴'))); T.forEach(t => { if (t.on) t.way.forEach((at, i) => { if (i <= t.s) put(at, print(t.who)); }); });
  v.stones.forEach(e => put(e.cross, '×')); put(v.stand, v.self ? '像' : '台'); T.forEach((t, i) => { if (i !== h) put(t.from, t.on ? '空' : '像'); }); T.forEach((t, i) => { if (i !== h && t.on && t.s < t.len) put(t.at, '光'); });
  const state = (t, i) => { const next = meet(i).find(e => e.s > t.s), to = next ? `×${next.at} まで、あと ${(next.s - t.s).toFixed(0)} m` : `はしまで、あと ${(t.len - t.s).toFixed(0)} m`, met = t.met ? `（さっき ${cell(t.met)} で、前にいるあなたを見て、立ち止まった）` : '';
    if (i === h) return !t.on ? 'まだ、だれも歩いていない' : t.s >= t.len ? '台から、むこうのはしまで、くつの足あとが付いた' : `くつの足あとが、${cell(t.at)} まで付いた。${to}${v.away ? '。あなたは、道からはなれている（足あとは、そこで止まっている）' : ''}`;
    return !t.on ? '像は、じっとしている' : t.s >= t.len ? `光の${t.who}は、はしまで歩いて、消えた。足あとが残っている${met}` : t.go ? `光の${t.who}が、${cell(t.at)} を歩いている。${to}${met}` : `光の${t.who}が、${cell(t.at)} で立ち止まって、すぐ前の人を見ている。${to}`; };
  return ['雪の野原。ふちの石の像から、うすい道が、野原をこえて、むこうのはしまで続いている', AXIS, ...Array.from({ length: 12 }, (_, r) => `${String(r + 1).padStart(2)} ${map.slice(r * 12, r * 12 + 12).join(' ')}`),
    Object.entries(HEAD).filter(([c]) => map.includes(c)).map(([c, t]) => `${c} ${t}`).join('　'), 'しるしの石（どれも、足の形が、上と下に 1 つずつ、ほってある）：',
    ...v.stones.map(e => `・${cell(e.cross)}：上に${foot(e.up)}、下に${foot(e.down)}。${['石は暗い', '石に、あたたかい灯りがついた', '石が、青くゆれている'][e.lit]}${e.lit ? `（雪の上では、${foot(e.lit === 1 ? e.up : e.down)}の足あとが、上にのっている）` : ''}`),
    '道：', ...T.map((t, i) => `・${i === h ? 'もう 1 本の道' : `${t.who}の道`}：${i === h ? `${cell(v.stand)} の、何ものっていない台` : `${cell(t.from)} の像`} → ${route(i)}。${state(t, i)}`),
    v.self ? `${cell(v.stand)} の台に、小さな人の像が立った。くつも、顔も、あなたに、そっくり` : `${cell(v.stand)} に、何ものっていない台。上の面に、くつの形の、くぼみが 2 つ`,
    v.wrong && `ゆれている：${v.stones.filter(e => e.lit === 2).map(e => `${cell(e.cross)} のしるしの石（絵は、${foot(e.up)}が上。雪の上では、${foot(e.down)}の足あとが、上にのった）`).join('・')}。雪がふってきて、足あとが、みんな消えていく`, v.done && 'しるしの石が、全部灯った'].filter(Boolean).join('\n');
}
const moves = v => {
  const T = v.trails, h = T.findIndex(t => t.who === '人'), t = T[h]; if (v.done) return [];
  const follow = s => (a, p) => { for (let i = Math.ceil(t.s + 0.2); i <= Math.ceil(s); i++) a.walk(world(p, t.way[Math.min(i, t.way.length - 1)]), 0.3, 4); };
  const press = (at, stop, f) => (a, p) => { for (let n = 0; n < 400 && a.q.view(p).wrong; n++) a.tick(); a.tick(); a.go(world(p, at), stop); if (!f.test(a.q.aim(a.me)?.label)) return false; a.act(f); }, next = h >= 0 && v.over.flatMap(e => e[0] === h ? [e[1]] : e[2] === h ? [e[3]] : []).filter(s => s > t.s).sort((a, b) => a - b)[0];
  return [...T.filter(t => t.who !== '人').map(t => ({ name: `${t.who}の像にさわる`, act: press(t.from, 1.2, new RegExp(t.who)) })), { name: '台へ行く', act: (a, p) => a.go(world(p, v.stand), 0.6) },
    ...(h >= 0 && t.on && v.mine && t.s < t.len ? [...(next ? [{ name: '道にそって、次の交わりの手前まで歩く', act: follow(next - 2) }, { name: '道にそって、次の交わりの上まで歩く', act: follow(next) }, { name: '道にそって、次の交わりのむこうまで歩く', act: follow(next + 2) }] : []), { name: '道にそって、はしまで歩く', act: follow(t.len) }] : [])];
};

// ── 体で解く・考えずに遊ぶ ──
const world = (p, [x, z]) => ({ x: p.x + x, z: p.z + z }), take = (a, p) => { a.go(world(p, RACK), 1.2); a.act('スコップを持つ'); };
function solve(a, p) {
  if (a.q.view(p).walk) { const { plan } = planner(a.q.view(p)), s = p.v[0]; for (let n = 0; n < 60 && p.v[0] === s && !a.q.over(p); n++) advise(plan, p, p.st[s], a.q).act(a); return; }
  if (a.q.hold < 0) take(a, p); a.tick(); const [l] = orders(a.q.view(p));
  for (const e of l) { const at = world(p, e); a.go(at, 0.9); a.me.ry = Math.atan2(at.x - a.me.x, at.z - a.me.z); a.act(/掘る$/); }
  a.wait(TALE + 0.2);                                                                // 答え合わせ
}
const many = n => n < 2 ? 1 : n * many(n - 1), STEP = 2.8, HAND = 1.2;                 // 歩く速さ／1 回さわる秒
// 1 度ためした順は、覚えている人。見えない物は、足あとの線を全部掘って歩いて見つける
const dumb = {
  でたらめ: (st, rnd) => {
    if (st.walk) return { win: true, ops: 6, sec: 40 + rnd() * 80 };                   // 難 1：かかる秒の決まりは、ない
    const n = st.spots.length, all = many(n), far = st.spots.reduce((s, a) => s + st.spots.reduce((t, b) => t + hyp(a, b), 0), 0) / (n * (n - 1)),
      one = n * (HAND + far / STEP) + 2.5, tries = 1 + Math.floor(rnd() * all);
    const line = st.trails.reduce((s, t) => s + path(t.line).len, 0), look = st.spots.some(e => e[2]) ? rnd() * line * (HAND / 2 + 1 / STEP) : 0;
      return { win: true, ops: tries * n, sec: tries * one + look };
  },
  // この段の新しい考えを知らない人が、つじつまの合う話を 1 つえらぶ（考えがいくつもある段は、いちばん当たりやすい人）
  近道: (st, rnd, id, s) => { const c = spec[id][s]; if (c.walk) return { win: oneByOne(st) > 0, ops: st.trails.length, sec: 40 };   // 1 つずつ歩かせる人
    if (!c.new) return { win: true, ops: 3, sec: 60 };
    const rate = Math.max(...judge(st, c).blind.map(e => e.n ? e.hit / e.n : 0)); return { win: rnd() < rate, ops: c.n, sec: 120 }; },
};

// ── 文字での見え方 ──
const G = { w: 12, h: 12, s: 2 }, O = { x: 0, z: 0 }, AXIS = '　' + [...'ABCDEFGHIJKL'].join(' '),
  cell = ([x, z]) => { const c = cellOf(O, G, { x, z }); return c ? 'ABCDEFGHIJKL'[c[0]] + (c[1] + 1) : '野原の外'; };
const way = ([x, z]) => ['北', '北西', '西', '南西', '南', '南東', '東', '北東'][(Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8] + 'のはし';
const LEGEND = { '▲': '雪の小山（上に、足あとはない）', '×': '足あとが交わる所', '●': '掘りあてた所', '○': '掘っても何もなかった穴', '□': '氷', '株': '切り株', '葉': '落ちている木の葉（1 まい）' },
  FOUND = { 箱: '木の箱。ふたのすきまから、金色の光がもれている', 宝: '切り株は、木をけずった、かぶせ物だった。その下に、金貨と宝石がつまった、大きな宝箱', 人: '雪の下に、小さな部屋。灯りのそばに、人がすわっている', 二人: '雪の下に、小さな部屋。灯りをはさんで、人が 2 人、すわっている' };
// 答え合わせ：光の影が歩いた道を、起きた順に。同じ者の続きは、1 行にまとめる
function saga(v, name) {
  // twin 同じ所で足あとが終わる（b 1）か始まる（b 0）、ほかの者の線：化けた、もう 1 つのすがた
  const T = v.trails, twin = (i, a, b) => T.findIndex((o, j) => j !== i && o.who !== T[i].who && o.ends[b] === 'なし' && hyp(o.way.at(-b), T[i].way.at(-a)) < 0.6),
    out = [], gone = [], kept = Object.fromEntries(v.marks.map(m => [m.at, m])); let last = null;
  const pet = at => T.find(t => t.ends[0] === 'なし' && t.who !== '人' && hyp(t.way[0], at) < 1.6)?.who;           // そこで、おろされた者
  const say = e => {
    const t = T[e.i], at = cell(e.at), m = kept[e.at], host = T[t.list.at(e.what === '来' ? 0 : -1)?.with], inside = host?.list.some(o => o.pads);
        // host 道のはしが、だれの足あとの上か
    if (e.what === '埋') return m.what === '二人' ? `${at} で、${men[0]}に会った` : m.what === '人' ? `${at} に、いる` : m.what === '宝' ? `${at} で、切り株に見せかけた宝を、おろした（${m.no}）` : `${at} に${m.what ? '、箱を' : ''}うめた（${m.no}）`;
    if (e.what === '乗') return `${at} で、${t.list.some(o => o.stump) ? '切った木を' : 'そこにあった箱を'}のせた`;
      if (e.what === '降') return `${at} で、${pet(e.at) ? `だいていた${pet(e.at)}を` : '箱を'}おろした`;
    if (e.what === '来') { const drop = t.list.find(o => o.to === '浅');
      return { はし: `${way(e.at)}から${e.back ? '、後ろ向きに歩いて' : ''}来た`,
        氷: t.wet ? 'およいで、水から上がった' : `${t.deep && drop && pet(drop.at) ? `${pet(drop.at)}をだいて、` : ''}氷をわたって、出てきた`,
        道: inside ? `${host.who}の足あとの中から、出てきた` : 'つづきを歩いた', なし: twin(e.i, 0, 1) >= 0 ? '歩きだした' : t.who === '人' ? '横へ跳んだ' : '雪の上に、おろされた' }[e.end]; }
    return { はし: '', 氷: '池へ入った', 道: inside ? `${host.who}の足あとの中へ、入った` : `歩きつづけた（ここの足あとは、あとで${host?.who}に踏まれて消えた）`,
      中: t.list.some(o => o.to === '二重') ? '自分の足あとを踏んで、もどった' : who(e) === men[0] ? `${at} で、止まった` : '',
      なし: twin(e.i, 1, 0) >= 0 ? `${at} で、${t.who === '人' ? `${T[twin(e.i, 1, 0)].who}にもどった` : '人に化けた'}` : '' }[e.end];
  };
  // 同じ線を 2 人が歩いた時は、来た順に呼び分ける
  const men = ['ひとりめの人', 'ふたりめの人'], who = e => { const l = [...new Set(v.tale.filter(o => o.i === e.i).map(o => o.run))];
    return l.length > 1 ? men[l.indexOf(e.run)] : name[e.i]; };
  for (const e of v.tale) {
    if (e.what === '来' && e.end !== 'はし') { const n = gone.findLastIndex(i => T[i].who === T[e.i].who); if (n >= 0) e.same = name[gone.splice(n, 1)[0]];
      }   // さっき見えなくなった者と、同じ者
    if (e.what === '去' && e.end !== 'はし') gone.push(e.i); const t = say(e); if (!t) continue;
    if (last?.run !== e.run) { const o = twin(e.i, 0, 1);
      out.push(last = { run: e.run, name: who(e) + (o >= 0 && T[e.i].who === '人' ? `（じつは、${name[o]}）` : ''), l: [] }); }
    if (e.same) last.name += `（${e.same} と同じ${T[e.i].who}）`; last.l.push(t);
  }
  return ['光の影が、足あとの上を歩きだした。本当にあった事は：', ...out.map(o => `・${o.name}：${o.l.join(' → ')}`)];
}
function text(v, key) {
  if (v.walk) return stroll(v, key);
  if (key === '0') return `雪の小山が ${v.n} つ、左から右へ、1 列にならぶ絵。小山の下に、点が 1 つ、2 つ…と ${v.n} つまで。小山と小山の間は、右へ歩く足あと。上に、スコップの絵`; if (key != null) return '';
  const T = v.trails, count = {}, name = T.map(t => T.filter(o => o.who === t.who).length > 1 ? `${t.who} ${count[t.who] = (count[t.who] || 0) + 1}` : t.who);
  const map = Array.from({ length: 144 }, () => '・'), put = (at, t) => { const c = cellOf(O, G, { x: at[0], z: at[1] }); if (c) map[c[1] * 12 + c[0]] = t; };
  if (v.ice) for (let i = 0; i < 144; i++) { const e = gridAt(O, G, i % 12, Math.floor(i / 12)); if (Math.hypot(e.x - v.ice[0], e.z - v.ice[1]) < v.ice[2]) map[i] = '□';
    }
  T.forEach(t => [...t.way, ...t.list.map(e => e.at)].forEach(at => put(at, t.who))); T.forEach(t => t.list.forEach(e => { if (e.with != null) put(e.at, '×'); }));
  v.stumps.forEach(at => put(at, '株')); if (v.leaf) put(v.leaf, '葉'); v.marks.forEach(m => put(m.at, m.no ? '●' : '▲')); if (v.miss) put(v.miss, '○');

  const heap = at => v.marks.find(m => same(m.at, at, 0.4))?.no ? '●' : '▲';          // 掘った小山は、図と同じ字で
  const say = (t, i) => (e, j) => {
    const at = cell(e.at), o = name[e.with], me = name[i], clear = v.close.includes(`${i},${j}`), sled = t.who === '橇';
    if (e.how === '山') return `${at} ${heap(e.at)}（${o}の足あとも、この小山の下に入って、むこうへ出る）`;
    if (e.with === i) return `${at} ×自分の跡［ここの跡${e.how === '上' ? '━━・もう 1 本━ ━' : '━ ━・もう 1 本━━'}］`;
    if (e.how === '両' || e.how === '間') { const [a, b] = e.how === '両' ? [me, o] : [o, me]; if (!clear) return `${at} ×${o}［重なりが、こみいっている（遠くて、よく見えない）］`;
      return `${at} ×${o}［いちばん下に${a}、その上に${b}、いちばん上に、また${a}］`; }
    if (e.with != null) return `${at} ×${o}［${me}${e.how === '上' ? '━━' : '━ ━'}・${o}${e.how === '上' ? '━ ━' : '━━'}］`;
    if (e.hill != null) return `${at} ${heap(e.at)}`; if (e.pads === '') return `${at} から、中には何もない`;
    if (e.pads) return clear ? `${at} から、足あとの中に、小さい${e.pads}の足あと（つま先は${e.dir > 0 ? '同じ向き' : '逆向き'}）` : `${at} から、足あとの中に、小さい影（遠くて、よく見えない）`;
    if (e.to === '二重') return clear ? `${at} から、足あとが、少しずれて 2 つずつある` : `${at} から、足あとが、こみあっている（遠くて、よく見えない）`;
    const by = e.stump ? '（すぐ横に、切り株）' : '';
    return `${at} から、${{ 深: `${sled ? '太く' : '大きく'}、こくなる`, 浅: `${sled ? '細く' : '小さく'}、うすくなる`, 旧: '形がぼやける', 新: '形がくっきりする', 一重: '1 つずつ' }[e.to]}${by}`;
  };
  const end = (t, first) => { const at = t.way.at(first ? 0 : -1), kind = t.ends[first ? 0 : 1]; return kind === 'はし' ? way(at)
    : `${cell(at)} ${{ 氷: first ? '氷のふちから出る' : '氷のふちで消える', 道: first ? 'から始まる' : 'で終わる', なし: first ? '雪のまん中で、とつぜん始まる' : '雪のまん中で、とつぜん終わる' }[kind]}`; };
  const lines = T.map((t, i) => `・${name[i]}${t.toes ? '' : '（つま先がない。はしからはしまで）'}：${[end(t, true) + [t.deep && (t.toes ? '大きくて、こい' : '太くて、こい'), t.soft && '形がぼやけている', t.wet && '2 m ほど、水にぬれて、こおって光っている']
    .filter(Boolean).map(s => `（${s}）`).join(''), ...t.list.map(say(t, i)), end(t, false)].join(' → ')}`);
  // 切り株：近くで見ると、木のくずがあるか、ないか
  const stumps = v.stumps.map(at => { const key = T.flatMap((t, i) => t.list.flatMap((e, j) => e.stump && same(e.stump, at, 0.1) ? [[`${i},${j}`, e.clean]] : []))[0], open = v.marks.some(m => m.what === '宝' && same(m.at, at, 0.1));
    return !open && `株 ${cell(at)} の切り株：${!key || !v.close.includes(key[0]) ? '（遠くて、まわりは、よく見えない）' : key[1] ? 'まわりの雪は、きれいなまま。木のくずは、1 つも落ちていない' : 'まわりに、切った木のくずが、たくさん落ちている'}`; });
  const found = v.marks.filter(m => m.no).sort((a, b) => a.no - b.no), on = [...'▲×●○□株葉'].filter(c => map.includes(c));
  return [`雪の野原。図の字は、そこを通る足あとの形${T.some(t => !t.toes) ? '（橇は、そりの跡）' : ''}`, AXIS,
    ...Array.from({ length: 12 }, (_, r) => `${String(r + 1).padStart(2)} ${map.slice(r * 12, r * 12 + 12).join(' ')}`),
    on.map(c => `${c} ${LEGEND[c]}`).join('　'), '足あとを、つま先のほうへたどると（━━ は、つづいて見える足あと。━ ━ は、そこだけ切れて見える足あと）：', ...lines, ...stumps,
    `野原の西のはしに、数の木ぐいが ${v.n} 本。灯っているのは ${found.length} 本`, !v.tool && `野原の南のはし（F12 のすぐ南）に、スコップがささっている${v.lead ? '。いま、光っている' : ''}`,
    found.length && `掘りあてた順：${found.map(m => cell(m.at)).join(' → ')}`, ...found.filter(m => m.what).map(m => `${cell(m.at)} の穴：${FOUND[m.what]}`),
      v.miss && `${cell(v.miss)} の穴：${{ 株: '切り株の根が、深くのびている。ほかには、何もない', 地: '雪の下は、かたい地面。だれも、ここを掘っていない' }[v.missed] || '何もない'}`,
    v.wrong && `ゆれている：${found.map(m => cell(m.at)).join('・')}`, v.clash && `雪が青く光っている：${cell(v.clash)} の、交わる所`,
      ...(v.done ? saga(v, name) : [])].filter(Boolean).join('\n');
}
// 小山のほかの所は、「B3 へ行く」と「ここを掘る」で、どこでも掘れる（切り株のすぐ前では、ボタンが「切り株の下を掘る」に変わる）
const acts = v => v.walk ? moves(v) : v.wrong ? [] : v.done ? [{ name: '先へ進む',
  act: a => { a.wait(TALE + 0.5); } }] : [...(v.tool ? [] : [{ name: 'スコップを持つ', act: (a, p) => { a.go(world(p, RACK), 1.2); a.act('スコップを持つ'); } }]),
  ...v.marks.map(m => ({ name: `${cell(m.at)} の${m.no ? '穴をうめもどす' : '小山を掘る'}`, act: (a, p) => {
    const at = world(p, m.at); a.go(at, 0.9); if (near(a.q.aim(a.me)?.at || O, at) > 0.1) return false; a.act(); return a.q.hold >= 0; } })),
  ...(v.stumps || []).map(at => ({ name: `${cell(at)} の切り株のそばへ行く`, act: (a, p) => { const to = world(p, at); a.go(to, 0.9); a.me.ry = Math.atan2(to.x - a.me.x, to.z - a.me.z); a.tick(); } }))];

export default { spec, make, check, solve, dumb, text, acts, grid: () => G };
