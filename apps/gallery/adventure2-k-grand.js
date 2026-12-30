/* もふもふ冒険 2：島の大きな謎（grand、60〜63）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   4 つとも規則がちがうので、下の G60〜G63 に分け、最後の export が番号でふり分ける。本体は 8 つ（使わない所は 0）
   60 湖の箱庭：言葉の「しりとり」。① 皿を灯すと、その地域の言葉が、丸の印のとおりに並びかわって浮かぶ ② 紋も字も消え、皿は左右が逆の島 ③ 火は、つながる皿へしか、うつらない。7 つ燃えると 8 つめが見つかり、しりとりは輪になる
   61 六つの鐘：鳴った鐘から、光の輪が同じ速さで広がる。① 灯りのある鐘で、5 つの輪を重ねる（鳴る時をずらす）② 2 つの鐘は、時を動かせない（重ねる鐘のほうを、えらぶ）③ 丸い波の鐘は、輪が遠くから中へ向かう（近いほど、おそくとどく）④ どれも動かせない（重なる所へ、自分が行く）
   62 四つのランタン：石板に灯りを見せると、島をまたぐ光の線が出る。どの線の上にも、ランタンが 2 つずつあれば解ける。② は、月の石板 2 枚の、見えている線だけがうそ（灯りは、本当の線で数える）
   63 島の名まえ：① 火のない炉に、ランタンの火をうつす ② 字を 5 つえらんで、火の前で島を呼ぶ。答えは、謎が解けるたびに柱の上で踊っていた、五つの光（下の「五つの光の踊り」） */
import { DECOR } from './adventure2-list.js?v=5.00';
import { FIRES } from './adventure2-world.js?v=5.00';
import { near } from './adventure2-kit.js?v=5.00';

export const LETTERS = [...'月魚山波渦目木星滴'], CREST = [...'浜森湖山谷丘岬'];
export const BEAST = [...'狐兎鳥熊鹿人'], RING = 50, REACH = 12, BEAM = 4;             // BEAST：鐘ごとの足あとの印／RING：輪が 1 点（1 秒）で進む m／REACH：輪のいちばん大きい時の点／BEAM：線の上と見る、はばの半分（m）
const kind = name => DECOR.filter(d => d.kind === name);
export const BELLS = kind('bell'), SLABS = kind('slab'), TOTEMS = kind('totem');
export const seat = d => ({ x: d.x + Math.sin(d.ry) * 1.9, z: d.z + Math.cos(d.ry) * 1.9 });   // かざりの前の、立って読む所
export const at = (p, c) => ({ x: p.x + c[0], z: p.z + c[1] });
const stage = p => p.st[p.v[0]], now = p => p.v.slice(2), dm = v => Math.round(v * 10) / 10, rel = (p, o) => [dm(o.x - p.x), dm(o.z - p.z)], xz = ([x, z]) => ({ x, z }),
  over = (p, s, q) => s < p.v[0] || q.over(p);
const nearest = (l, me, max) => l.reduce((b, o, i) => { const d = near(o, me); return d < b.d ? { i, d } : b; }, { i: -1, d: max }).i;
const go = (o, label) => ({ at: { x: o.x, z: o.z }, label, act: a => { a.fly(o); a.use(o, label, 1.4); } });   // answer の 1 手：o まで行って、さわる
const stand = (l, from = 0) => l.map((d, i) => ({ key: 'abcdefghijklm'[from + i], ...seat(d), ry: d.ry + Math.PI }));

// ── 60 湖の箱庭 ──
// 丸の印（島のことば）を、5 文字にかける
const WORK = {
  波: a => [...a].reverse(), 渦: ([a, ...r]) => [...r, a], 魚: ([a, b, c, d, e]) => [e, b, c, d, a], 木: ([a, b, c, d, e]) => [a, c, e, b, d],
    山: ([a, ...r]) => [LETTERS[(LETTERS.indexOf(a) + 1) % 9], ...r]
};
export const spoken = (st, i) => { const m = st.mark?.[i], w = [...st.word[i]]; return m ? WORK[m](w) : w; };   // 皿 i の言葉（印をかけたあと）
export const joins = (st, i, j) => spoken(st, i)[4] === spoken(st, j)[0];             // i の終わりの字と、j のはじめの字が同じか
const chainOf = n => { const l = []; for (; n > 0; n = Math.floor(n / 8)) l.push(n % 8 - 1); return l; }, chainTo = l => l.reduceRight((n, i) => n * 8 + i + 1, 0);
const linked = (st, l) => l.slice(1).filter((i, n) => joins(st, l[n], i)).map(i => spoken(st, i)[0]);   // つながった所の字
const lit = (b, i, q) => b[i] > 1 && b[i] > q.clock;                                  // ③：皿 i が燃えているか（8 つめの 1 は、見つけただけ）
export const sign = c => { const d = Math.hypot(...c); return [c[0] * (1 + 1.75 / d), c[1] * (1 + 1.75 / d)]; };   // ①②：皿の外がわに立つ、紋（か印）の石
const northFirst = st => st.at.map((_, i) => i).sort((a, b) => st.at[b][1] - st.at[a][1]);   // 見せる順：北から。地域の番号が、もれないように
const alight = (st, b, q) => st.at.map((_, i) => i).filter(i => lit(b, i, q));
// ③：手の火（p.own.from：もらった皿。−1 は元火か、よその火）を、皿 i にうつせるか。元火の火は、皿が 1 つも燃えていない時だけ
const takes = (p, st, b, i, q) => p.own.from >= 0 ? joins(st, p.own.from, i) : !alight(st, b, q).length;
const G60 = {
  begin: (p, s) => s === 2 ? [0, 0, 0, 0, 0, 0, 0, +(p.v[0] === 2 && p.v[9] > 0)] : new Array(8).fill(0),   // 「はじめから」でも、見つけた 8 つめは残る
  max: (p, s, i) => s === 2 ? 16777215 : i ? 0 : 8 ** 7 - 1,
  // ② がちがう時：p.own.told に、その並びを覚える（つながった字だけを、まん中に浮かべる。どこがつながったかは言わない）
  judge(p, s, b, q) {
    const st = p.st[s]; if (s === 2) return { ok: st.at.every((_, i) => lit(b, i, q)), bad: [] };
    const l = chainOf(b[0]), ok = l.length === st.goal && linked(st, l).length === st.goal - 1; if (s && !ok && l.length === st.goal) p.own.told = b[0]; return { ok, bad: [] };
  },
  /* ①② plates 皿（北から順）：c 場所（まん中から [西, 北]）・crest 紋★・mark 丸の印★・n 灯した番（0 は、まだ）・word 灯した皿に浮かぶ言葉（印をかけたあと）★・raw かける前★
        links つながった所 [皿, 皿, 字]（① と、解けた時）／goal まん中の石の、灯りの数／heard ② で決めた時に、まん中に浮かぶ、つながった字（字の石の順）★
     ③ fire 元火が燃えているか（皿が 1 つでも燃えると消える）／dishes 皿：c・crest・mark・size 0 小 1 中 2 大・left のこりの秒・first はじめの字（合わない火を近づけた時だけ）★／glow 7 つがそろって、氷の下を光が走っている／torch 手の火の上の字★ */
  view(p, s, b, see, q) {
    const st = p.st[s], done = over(p, s, q);
    if (s === 2) {
      const on = alight(st, b, q); return {
        fire: !on.length && !done, dishes: st.at.map((c, i) => ({ c, crest: CREST[i] || null, mark: st.mark[i] ? '丸' + st.mark[i] : null, size: st.size[i],
          left: done ? 99 : Math.max(0, dm((b[i] - q.clock) / 10)), first: p.bad.includes(i) ? spoken(st, i)[0] : null })).filter((_, i) => i < 7 || b[7] > 0 || done),
        glow: done || st.at.slice(0, 7).every((_, i) => lit(b, i, q)), torch: !done && q.torch > 0 && p.own.from >= 0 ? spoken(st, p.own.from)[4] : null
      };
    }
    const l = chainOf(b[0]), order = northFirst(st), id = i => order.indexOf(i), show = !s || done;
    return {
      goal: st.goal, lit: l.length, links: show ? l.slice(1).map((i, n) => [id(l[n]), id(i), spoken(st, i)[0]]) : [],
      heard: s && !done && p.own.told === b[0] ? linked(st, l).sort((a, b) => LETTERS.indexOf(a) - LETTERS.indexOf(b)) : null,
      plates: order.map(i => ({
        c: st.at[i], n: l.indexOf(i) + 1, crest: show ? CREST[i] : null, mark: st.mark[i] ? '丸' + st.mark[i] : null, ...(show && l.includes(i) && q.flags.has('w' + i) ? { raw: [...st.word[i]], word: spoken(st, i) } : { raw: null, word: null })
      }))
    };
  },
  aim(p, q, me) {
    const st = stage(p), b = now(p), s = p.v[0], i = nearest(st.at.slice(0, b[7] > 0 ? 8 : 7).map(c => at(p, c)), me, 2),
      again = (from, o) => ({ label: '火をもらいなおす', at: o, run() { p.own.from = from; q.torch = q.full = st.hand; q.tell('torch'); } });
    if (i < 0) return s === 2 && q.torch > 0 && p.own.from >= 0 && near(p, me) < 2.2 && !alight(st, b, q).length ? again(-1, { x: p.x, z: p.z }) : null;
      const o = at(p, st.at[i]);
    if (s === 2) {
      const sec = st.burn[st.size[i]], on = lit(b, i, q), ok = takes(p, st, b, i, q); if (!(q.torch > 0) || (ok && (b[i] - q.clock) / 10 > sec - 1.5) || (on && p.own.from === i)) return null;
      if (on && !ok) return again(i, o);
      return { label: '火をうつす', at: o, run() {
        if (!ok) { p.bad = [i]; p.shake = 2.5; q.tell('bad', p); return; }             // つながらない火は、うつらない（手の火は、そのまま）
        const n = now(p); n[i] = q.clock + sec * 10; p.own.from = i; q.write(p, n);
      } };
    }
    // もう灯っている皿：そこまで、もどる（最後の皿なら、消える）／①：つながらなければ、その皿から新しく始める
    const l = chainOf(b[0]), k = l.indexOf(i), next = k >= 0 ? l.slice(0, k === l.length - 1 ? k : k + 1) : s === 0 && l.length && !joins(st, l.at(-1),
      i) ? [i] : l.length < st.goal ? [...l, i] : l;
    return { label: k < 0 ? '皿を灯す' : '灯りをもどす', at: o, run: () => { if (st.mark[i] && !s && k < 0) q.tell('word', p, { name: st.mark[i] }); if (q.write(p, [chainTo(next), 0, 0, 0, 0, 0, 0, 0]) && p.v[0] === s) q.tell('tone', p,
      { pitch: Math.min(4, Math.max(0, next.length - 1)) }); } };
  },
  flames(p, q) { if (p.v[0] < 2) return []; const st = stage(p), on = alight(st, now(p), q); return (on.length ? on.map(i => st.at[i]) : [[0, 0]]).map(c => ({ ...at(p, c), time: st.hand })); },
  walls: p => p.v[0] < 2 ? stage(p).at.map(c => { const o = at(p, sign(c)); return [o.x, o.z, 0.42]; }) : [[p.x, p.z, 0.72],
    ...stage(p).at.slice(0, now(p)[7] > 0 ? 8 : 7).map(c => { const o = at(p, c); return [o.x, o.z, 0.55]; })],
  step(p, q, { me }) {
    if (p.v[0] < 2) return; const st = stage(p), b = now(p), on = alight(st, b, q);
    if (q.torch > 0 && !p.own.held) { const i = nearest(on.map(i => at(p, st.at[i])), me, 2.6); p.own.from = i < 0 ? -1 : on[i]; } p.own.held = q.torch > 0;   // いま、どの火をもらったか
    if (b[7] > 0 || on.length < 7) return; b[7] = 1; q.write(p, b); q.tell('tone', p, { pitch: 4 });
  },
  answer(p, s, b, q) {
    const st = p.st[s], go = (i, label) => ({ at: at(p, st.at[i]), label });
    if (s < 2) {
      const l = chainOf(b[0]); let m = 0; while (m < l.length && l[m] === st.way[m]) m++;
      if (m < l.length) return go(l[Math.max(0, m - 1)], '灯りをもどす'); return m < st.goal ? go(st.way[m], '皿を灯す') : { at: p.commit, label: '決める' };
    }
    const on = alight(st, b, q), i = p.own.from, last = on.length && on.reduce((a, i) => b[i] - st.burn[st.size[i]] * 10 > b[a] - st.burn[st.size[a]] * 10 ? i : a);
    if (!(q.torch > 0)) return on.length ? go(last, '火をもらう') : { at: { x: p.x, z: p.z }, label: '火をもらう' };
    if (i < 0 && on.length) return go(last, '火をもらいなおす'); return go(i < 0 ? b[7] > 0 ? 7 : st.way[0] : st.way[(st.way.indexOf(i) + 1) % 8], '火をうつす');
  },
  eyes: (p, s) => s < 2 ? [{ key: 'a', x: p.x, z: p.z, ry: 0 }] : [],
  spots: p => [p, ...p.st.flatMap(st => st.at.map(c => at(p, c)))]
};

// ── 61 六つの鐘 ──
/* 本体：[鐘 0〜5 が鳴るまでの点（0〜9）, 歌を始めた時刻（0 は、鳴っていない）, 0]。大きい鐘にさわると歌が始まり、SONG 秒の間、くり返す。小さい鐘にさわると 1 点おそくなり、歌は頭から
   段：wait はじめの点・ice 氷づけで動かない小さい鐘・back 丸い波の鐘・meet 5 つの小さい灯りがある鐘／at ④ だけ：6 つの輪が重なる所 [西, 北]／way ①②③ の答え（null は、何でもよい） */
const SONG = 900, SAME = 0.5;                                                         // SAME：④ で、同時と見る点の幅
export const rings = (i, j) => Math.round(near(BELLS[i], BELLS[j]) / RING);           // 鐘 i から鐘 j まで、輪で何点分か
export const chime = (d, j, r = 3.3) => { const a = d.ry + (j - 2.5) * 0.42; return { x: d.x + Math.sin(a) * r, z: d.z + Math.cos(a) * r }; };   // 鐘 d のそばの、小さい鐘 j（r 2.4 は、その前に立つ所）
const beat = (b, q) => { const t = (q.clock - b[6]) / 10; return b[6] && t >= 0 && t < SONG ? t % (Math.max(...b.slice(0, 6)) + REACH + 2) : null; };   // 歌の頭から何点めか
const heard = (st, b, o, t, whole) => BELLS.flatMap((d, i) => { const g = near(d, o) / RING, k = whole ? Math.round(g) : g, a = b[i] + (st.back.includes(i) ? REACH - k : k); return g < 0.05 || g > REACH || a > t ? [] : [[i, dm(a)]]; });   // o に、もうとどいた輪 [鐘, とどいた点]
const together = (l, wide) => Math.max(0, ...l.map(([, a]) => l.filter(([, b]) => b >= a && b - a <= wide).length));   // 同時にとどいた数の、いちばん大きい物
const G61 = {
  begin: (p, s) => [...p.st[s].wait, 0, 0], max: (p, s, i) => i < 6 ? 9 : i === 6 ? 16777215 : 0, judge: () => ({ ok: false, bad: [] }),   // 輪が重なった時に、step が終わらせる
  /* t 歌の頭から何点めか（鳴っていなければ null）／bells 鐘：c 場所（この謎のまん中から [西, 北]）・wait 鳴るまでの点・ice・mark 印★・goal 小さい灯りの数（0 は、なし）・n 灯った数・heard とどいた輪 [[鐘, 点]…]
     rings いま動いている輪 [[鐘, 大きさの点（小数）, 中へ向かうか]…]／at 自分の場所・mine 自分の上を通った輪・mineN 同時に通った数（④ は、灯りが 6 つ、頭の上に出る） */
  view(p, s, b, see, q) {
    const st = p.st[s], done = over(p, s, q), t = done ? null : beat(b, q), end = done ? 99 : t, me = q.me || p, mine = t == null ? [] : heard(st, b, me, t);
    return {
      t: t == null ? null : dm(t), bells: BELLS.map((d, i) => { const l = end == null ? [] : heard(st, b, d, end, true); return { c: rel(p, d), wait: b[i], ice: st.ice.includes(i), mark: st.back.includes(i) ? '丸波' : null, goal: st.meet.includes(i) ? 5 : 0, n: together(l, 0), heard: l }; }),
      rings: t == null ? [] : BELLS.map((_, i) => [i, dm(st.back.includes(i) ? REACH - t + b[i] : t - b[i]), st.back.includes(i)]).filter(([, k]) => k >= 0 && k <= REACH), mine, at: rel(p, me), mineN: together(mine, SAME), mineGoal: st.at && !done ? 6 : 0
    };
  },
  touched(p, q) { if (q.live(p)) q.write(p, [...now(p).slice(0, 6), Math.max(1, q.clock), 0]); },
  aim(p, q, me) {
    const k = nearest(BELLS, me, 6); if (k < 0) return null; const l = BELLS.map((_, j) => chime(BELLS[k], j)), j = nearest(l, me, 1.2); if (j < 0 || stage(p).ice.includes(j)) return null;
    return { label: '小さい鐘にさわる', at: l[j], more: true, run() { const b = now(p); b[j] = (b[j] + 1) % 10; b[6] = Math.max(1, q.clock); q.write(p, b); } };
  },
  walls: () => BELLS.flatMap(d => BELLS.map((_, j) => { const o = chime(d, j); return [o.x, o.z, 0.16]; })),
  step(p, q, { me }) {
    const st = stage(p), b = now(p), t = beat(b, q), was = p.own.t; p.own.t = t; if (t == null) return; const mine = heard(st, b, me, t), near1 = nearest(BELLS, me, 40),
      from = was == null ? t : t < was ? -0.01 : was, fresh = a => a > from && a <= t; // from：前のコマの点（歌が頭にもどったら、0 の前）
    for (const [i, a] of mine) if (fresh(a)) q.tell('tone', p, { pitch: i % 5 });     // 輪が、自分の上を通った
    if (near1 >= 0 && fresh(b[near1] + (st.back.includes(near1) ? REACH : 0))) q.tell('bell', q.toys.find(d => d.kind === 'bell' && d.n === near1));   // そばの鐘の番が来た
    if (st.at ? together(mine, SAME) === 6 && t - Math.max(...mine.map(m => m[1])) < 1 : st.meet.some(i => together(heard(st, b, BELLS[i], t, true), 0) === 5)) q.win(p);
  },
  answer(p, s, b, q) {
    const st = p.st[s], d = BELLS[nearest(BELLS, q.me || p, 1e9)], i = st.way?.findIndex((v, i) => v != null && v !== b[i]) ?? -1;
    if (i >= 0) return { at: chime(d, i), label: '小さい鐘にさわる', act: a => { a.go(chime(d, i, 2.4), 0.3); a.act('小さい鐘にさわる'); } };
    if (beat(b, q) == null) return go(d, '鐘をならす'); const o = st.at ? xz(st.at) : seat(d); return { at: o, label: '待つ', act: a => { if (near(o, a.me) > 3) { a.fly(o); a.go(o, 1.5); } a.wait(0.5); } };
  },
  eyes: () => stand(BELLS), spots: p => [...BELLS, ...p.st.filter(st => st.at).map(st => xz(st.at))]
};

// ── 62 四つのランタン ──
// 本体：[石板 0〜5 が目をさましたか, 0, 0]。段：dir 見えている線の向き・real 本当の向き（うそのない段は、書かない）・moon 月の石板・at 答えの 4 か所
const offLine = (a, d, o) => Math.abs((o.x - a.x) * d[1] - (o.z - a.z) * d[0]);       // a を通る向き d（長さ 1）の線から、o までの m
export const crossing = (a, d, b, e) => { const n = d[0] * e[1] - d[1] * e[0]; if (Math.abs(n) < 0.05) return null;
  const t = ((b.x - a.x) * e[1] - (b.z - a.z) * e[0]) / n; return { x: a.x + d[0] * t, z: a.z + d[1] * t }; };
const shines = (st, i, l) => offLine(SLABS[i], (st.real || st.dir)[i], l) < BEAM, bright = (st, i, q) => q.lamps.filter(l => shines(st, i, l)).length;   // ランタン l が、石板 i の（本当の）線の上にあるか
const lamp = t => t?.kind === 'lantern', G62 = {
  begin: (p, s) => [...new Array(6).fill(s ? 1 : 0), 0, 0], max: (p, s, i) => i < 6 ? 1 : 0,
  judge: (p, s, b, q) => ({ ok: SLABS.every((_, i) => b[i] && bright(p.st[s], i, q) > 1), bad: [] }),
  /* slabs 石板：c 場所・known 見つけたか（1 枚に灯りを見せると、その地図に、6 枚とも出る）・line 線の向き [西, 北]（ねむっていれば null。解けたあとは、本当の向き）・n 線の上のランタンの数（月の石板は、本当の線で数える）・moon 月の印／lamps ランタン [西, 北, 上に浮かぶ小さい灯りの数（その灯りを数えた線の数）] */
  view(p, s, b, see, q) {
    const st = p.st[s], any = b.some(Boolean), dir = over(p, s, q) && st.real || st.dir; return { slabs: SLABS.map((d, i) => ({ c: rel(p, d), known: any || near(d, q.me || p) < 70 || !!p.own.met?.has(i),
      line: b[i] ? dir[i] : null, n: b[i] ? bright(st, i, q) : 0, moon: st.moon.includes(i) })),
      lamps: q.lamps.map(l => [Math.round(l.x - p.x), Math.round(l.z - p.z), SLABS.filter((_, i) => b[i] && shines(st, i, l)).length]) };
  },
  // 目をさます：灯りを見せた時と、行かなくても、その線の上に灯りが 2 つそろった時（線のある所を、考えて当てた人のため）。地図が変わったら、手帳にも写す
  step(p, q, { me }) {
    const by = nearest(SLABS, me, 14); if (by >= 0) (p.own.met ||= new Set()).add(by);   // 1 度そばへ行った石板は、はなれても覚えている
    const b = now(p), st = stage(p), i = SLABS.findIndex((d, i) => !b[i] && (bright(st, i, q) > 1 || (near(d, me) < 3.2 && q.lamps.some(l => near(l, d) < 4)))), key = i => 'abcdef'[i];
    if (i >= 0) { b[i] = 1; if (q.write(p, b)) { q.tell('tone', p, { pitch: b.filter(Boolean).length - 1 }); q.note(p, key(i)); } } else if (G62.judge(p, p.v[0], b, q).ok) q.win(p);
    else if (p.v[0] && !p.own.drawn) { p.own.drawn = true; q.note(p, key(nearest(SLABS, me, 1e9))); }
  },
  answer(p, s, b, q) {
    const st = p.st[s], held = lamp(q.items[q.hold]), all = q.items.filter(t => lamp(t) && q.lies(t)),
      pick = (l, o) => { const t = l.reduce((a, t) => near(t, o) < near(a, o) ? t : a); return go(t, 'ランタンを持つ'); };
    const i = b.some(Boolean) ? -1 : 0; if (!i) return held ? { at: seat(SLABS[i]), label: '石板に見せる', act: a => { a.fly(SLABS[i]);
      a.go(seat(SLABS[i]), 1); } } : pick(all, SLABS[i]);
    const spots = st.at.map(xz), free = spots.find(o => !all.some(t => near(t, o) < 3)),
      spare = all.filter(t => !spots.some(o => near(t, o) < 3)); if (!free || (!held && !spare.length)) return { at: spots[0], label: '待つ', act: a => a.wait(0.5) };
    return held ? { at: free, label: 'おく', act: a => { a.fly(free); a.go(free, 0.6); a.back('おく'); } } : pick(spare, free);
  },
  eyes: () => stand(SLABS),
  // 線の交わる所も「この謎の場所」（そこで、灯りがそろった事に気づけるように）
  spots: p => [...SLABS, ...p.st.flatMap(st => [...st.at.map(xz),
    ...st.dir.flatMap((d, i) => st.dir.slice(i + 1).map((e, k) => crossing(SLABS[i], d, SLABS[i + 1 + k], e)))])].filter((o, i,
    l) => o && Math.abs(o.x) < 720 && Math.abs(o.z) < 720 && !l.slice(0, i).some(b => b && near(b, o) < 5))
};

// ── 63 島の名まえ ──
/* 五つの光の踊り：字を 1 つ言うたびに（1 拍）、低い方から 1〜5 の段にならんだ五つの物が、ならびかわる。
   波・魚・山・渦・木だけが、丸に入って、ことばになる。月・目・星・滴は、ならびを動かさず、物の形が、その 1 拍だけ、その字になる
   謎が解けるたびに柱の上で踊る五つの光（adventure2-props.js）も、これ。言っているのは、いつも島の名まえ
   呼んでから（0.1 秒）：0 字が上がる → RISE 自分の番 5 拍 → GO 字が尾根のむこうへ → ISLE 島の番 5 拍 → BACK もどる → HOME 着く */
export const ISLAND = [...'木渦星渦木'], BEAT = 8, RISE = 3, GO = 43, ISLE = 53, BACK = 93, HOME = 105, LOOP = 65;
export const STAIRS = [1, 2, 3, 4, 5].map(h => [h, h]);                                // [もとの番, 高さ]
export const still = c => !WORK[c];                                                   // ならびを動かさない字か
const move = (l, c) => still(c) ? l : c === '山' ? [[l[0][0], l[0][1] % 5 + 1], ...l.slice(1)] : WORK[c](l);
export const turns = (word, l) => word.reduce((a, c) => [...a, move(a.at(-1), c)], [l]);   // はじめと、1 拍ごとのならび（6 つ）
export const reply = word => turns(ISLAND, word).at(-1);                              // 島の返事：呼んだ言葉に、島の名まえをかけた物（いつも、逆の順になる）
const pack = l => l.reduce((n, v) => n * 9 + v, 0) + 1, unpack = n => { const l = []; for (let k = n - 1, i = 0; i < 5; i++) { l.unshift(LETTERS[k % 9]); k = Math.floor(k / 9); } return l; };
/* 本体：① は [0 が 7 つ, 炉を見つけたか]／② は [字 5 つ（LETTERS の番号）, さいごに呼んだ言葉（9 進で 1 つの数 + 1。0 は、まだ）, 呼んだ時刻（0 は、いまは鳴っていない）, 名まえが分かってからの声の数（voices）] */
const NAMED = pack(ISLAND.map(c => LETTERS.indexOf(c)));
/* 終わりの場面の 0 秒（q.now と同じミリ秒）：名まえを呼んだ時刻。盤がとどいていない・おまかせ・画面が裏にあって遅れた時は、字が飛ぶ所（GO）から始める */
export const curtain = q => { const { v } = q.site(63), t = v[8] * 100; return v[8] > 0 && v[7] === NAMED && q.now - t < 8000 ? t : q.now - GO * 100; };
export const begun = q => [60, 61, 62].every(id => q.solved(id));
export const hearthOpen = q => { const { v } = q.site(63); return v[0] > 0 || v[9] > 0 || q.solved(63); };   // 1 度見つけた炉へは、地図から飛べる（ランタンを取りに戻った人が、同じ道を歩き直さないように）
export const dial = (i, r = 3.4) => { const a = (i - 2) * 0.38; return [Math.sin(a) * r, Math.cos(a) * -r]; };   // 字の石：南がわに、東から順に（r 2.5 は、その前に立つ所）。炉の北に立つと、左から読めて、尾根もいっしょに見える
export const ringAt = i => { const a = i < 4 ? 0.95 + i * 0.55 : 5.33 - (6 - i) * 0.7; return [Math.sin(a) * 4.8, Math.cos(a) * -4.8]; };   // 紋の石 7 つ：字の石から、右まわり。北は、人とカメラのために広くあける
export const porch = p => ({ x: p.x - 1.2, z: p.z + 2.6 });                             // 地図から飛んだ人の立つ所：炉の北（南を向く）
const home = (p, a) => { if (near(p, a.me) > 40) { a.me.warp(porch(p).x, porch(p).z); a.tick(); } };   // ボット：遠くから、炉へもどる
const FIRST = [...'波滴魚目渦'].map(c => LETTERS.indexOf(c)), posts = q => q.list.filter(p => p.post && q.solved(p.id));
const lastCall = q => { const p = q.site(63); return q.solved(63) && p.seen?.[8] > p.v[8] ? p.seen : p.v; };   // 解いたあとに仲間が呼んだ時刻は、p.seen にだけとどく
/* 名まえが分かってからの、みんなの声の数（本体の 7 番）：1〜5 題の空いた所へ呼んだ字・6 題の中に、島の返事を見つけた・そのあとは「島を呼ぶ」たびに 1 つ。部屋のだれがしても、同じ 1 つの数。0 は、始めた時から分かっていた */
export const voices = q => { const { v, seen } = q.site(63), n = o => o?.[0] ? o[9] : 0; return q.solved(63) ? Math.max(n(v), n(seen)) : 0; };
/* 島の番のあいだ、島じゅうの解けた柱の上で、呼んだ字が、いつものお祝いのとおりに踊る（つぎに呼ぶまで、くり返す。名まえが分かってからは、呼ぶたびに 1 回だけ）。{ word 呼んだ字, f 何拍めか（小数。5 からは、終わった形のまま休む）, down 下り階段から始まるか }。なければ null */
export const chorus = q => {
  const over = q.solved(63), v = lastCall(q), a = q.now / 100 - v[8] - ISLE;
  return v[0] === 1 && v[8] > 0 && a >= 0 && (!over || a < 40) ? { word: over ? ISLAND : unpack(v[7]), f: a % LOOP / BEAT, down: voices(q) > 6 && voices(q) % 2 === 1 } : null;
};
/* 名まえが分かってから、たき火の上にいつもある五つの光。島の名まえは、1 度言うと階段が逆さになり、もう 1 度言うと、元にもどる。声の数が偶数なら、下り階段のまま、だれかの返事を待っている
   { down 動く前が、下り階段か, f 何拍めか（動いていなければ 0） }。終わりの場面がすむまでは null */
export const vigil = q => {
  const n = voices(q), t = lastCall(q)[8], a = q.now / 100 - t - ISLE; if (!q.solved(63) || (t > 0 && n < 6)) return null;
  return n > 6 && a < 40 ? { down: n % 2 === 1, f: Math.max(0, a / BEAT) } : { down: n > 5 && n % 2 === 0, f: 0 };
};
// 七つのたき火の光の柱が、いま、どれだけ太くなっているか 0〜1：島の番の 1 拍ごと（3 拍めは休む）・終わりの場面で、題に 1 字呼んだ時（q.said）・はじめて返事がとどいて、のぼり階段にもどった時
export const swell = q => {
  const all = chorus(q), a = q.now / 100 - lastCall(q)[8] - ISLE - 40;
  return Math.max(all && all.f < 5 && Math.floor(all.f) !== 2 ? Math.exp(-4 * (all.f % 1)) : 0, q.said ? Math.exp((q.said - q.now) / 260) : 0, voices(q) === 7 && a >= 0 ? Math.exp(-a / 16) : 0);
};
/* ① で炉へ近づくと、この長さ（m）を切るたびに、空の星から光が 1 つずつおりてきて、ついてくる（5 つで、お祝いの階段の形）。遠くへはなれると、帰る */
const COME = [270, 220, 170, 120, 70], AWAY = 330, TIRED = 360;                        // TIRED：② でこの秒だけ止まっていると、炉の光が、ひとりでに 1 回、お祝いと同じに踊る
const G63 = {
  begin: (p, s) => s ? [...FIRST, 0, 0, 0] : new Array(8).fill(0), max: (p, s, i) => !s ? +(i === 7) : i < 5 ? 8 : i === 5 ? 59049 : 16777215,
  step(p, q, { me }) { if (!p.v[0] && !p.v[9] && begun(q) && near(p, me) < 12) q.write(p, [0, 0, 0, 0, 0, 0, 0, 1]); },
  judge: (p, s, b) => ({ ok: s === 1 && b[5] === NAMED, bad: [] }),
  // 島のどこにいても：自分が呼んだ字が帰ったら、手帳に写す（さいごの 3 回。c〜e。帰る前に、また呼んだ分は、写さない）／解けた柱のそばで、呼んだ字の踊りをひと回り見たら、写す（b）
  far(p, q, { dt, me }) {
    const { own } = p, d = near(p, me); if (own.asked && voices(q) !== own.asked) own.asked = 0;
    if (own.asked && !vigil(q)?.f && q.clock - lastCall(q)[8] > ISLE + 55) { G63.hail(p, q); own.asked = 0; }   // 自分が呼んで、仲間がだれも返さなければ、1.5 秒あとに、島が返す
    if (q.solved(63) || !begun(q)) return;
    if (!p.v[0]) {
      if (d > AWAY) own.kin = 0; own.gap = (own.gap || 0) - dt; if (!p.v[9] && own.gap <= 0 && (own.kin || 0) < COME.filter(r => d < r).length) { own.kin = (own.kin || 0) + 1; own.gap = 1.2; }
      return;
    }
    own.slow = (own.slow || 0) + dt; if (own.slow > TIRED && d < 9 && q.clock - p.v[8] > HOME + 20) { own.slow = 0; own.sung = q.now; }
    if (own.mine && q.clock - own.mine >= HOME) { if (p.v[8] === own.mine) q.note(p, 'cde'[own.calls = ((own.calls ?? -1) + 1) % 3]); own.mine = 0; }
    if (own.saw) return; own.watch = chorus(q) && posts(q).some(o => near(o.post, me) < 14) ? (own.watch || 0) + dt : 0; if (own.watch >= 6) { own.saw = true; q.note(p, 'b'); }
  },
  /* here そばにいるか・open 60〜62 が終わったか（それまでは、炉は雪の下。何も見えない）・fire 炉が燃えているか・kin ① で、空からおりてきた光 { n 数, home 炉の上に着いたか（炉が見つかると、5 つとも）}★
     ② stones 紋の石 { c, crest, mark }（右まわり）・dials 字の石 { c, letter }・mark 字の石 5 つにわたした石の、丸の印・ends 呼んだ字と、左右の、となりの紋の石が、つながったか [左, 右]★（正しい名まえの時も、いつもと同じ GO のあと。先に出すと、押した時に正しいと分かってしまう）
        called さいごに呼んだ字★・own 自分の番 { beat 終わった拍の数, rows はじめと、終わった拍ごとのならび [[もとの番, 高さ]…], now いま鳴っている字 }★・back 帰ってきた字★（どれも、なければ null）
     rest 名まえが分かったあとの、五つの光（vigil）★。ある間は、called・back の字は、火の上に出ない
     stars 明るい星 [場所…]★ 60 を解いたあとの夜（8 つめは、60〜62 が終わってから） */
  view(p, s, b, see, q) {
    const u = p.st[1], open = begun(q), done = q.over(p), word = !s ? null : done ? ISLAND : b[5] ? unpack(b[5]) : null, gone = s && b[6] ? q.clock - b[6] : 1e9,
      age = gone < -50 ? 1e9 : gone,                                                   // 5 秒より先の時刻は、前に遊んだ時の物（手帳の絵）。もう帰っている
      said = word && WORK[u.mark](word), turn = word && age < GO ? Math.max(0, Math.min(5, (age - RISE) / BEAT)) : null;
    return {
      here: near(q.me || p, p) < 65 && open, open, fire: s > 0 || over(p, s, q), kin: !open || s ? null : { n: b[7] ? 5 : p.own.kin || 0, home: b[7] > 0 },
      stones: s ? u.ring.map(([r, m], i) => ({ c: ringAt(i), crest: CREST[r], mark: m ? '丸' + m : null })) : [], dials: s ? [0, 1, 2, 3, 4].map(i => ({ c: dial(i), letter: done ? ISLAND[i] : LETTERS[b[i]] })) : [], mark: s ? '丸' + u.mark : null,
      called: word, own: turn == null ? null : { beat: Math.floor(turn), rows: turns(word, STAIRS).slice(0, Math.floor(turn) + 1), now: turn < 5 ? word[Math.floor(turn)] : null }, back: word && age >= HOME ? reply(word) : null,
      ends: word && age >= GO && (done || word.every((c, i) => c === LETTERS[b[i]])) ? [said[0] === u.ends[0], said[4] === u.ends[1]] : null,
      rest: done ? vigil(q) : null, stars: q.night >= 0.6 && q.solved(60) ? [...FIRES, ...(open ? [p] : [])].map(f => rel(p, f)) : null
    };
  },
  aim(p, q, me) {
    if (!begun(q)) return null; const mid = { x: p.x, z: p.z }; if (p.v[0] === 0) return near(p, me) < 2.6 && lamp(q.items[q.hold]) ? { label: '火をうつす', at: mid, run: () => q.win(p) } : null;
    const i = nearest([0, 1, 2, 3, 4].map(i => at(p, dial(i))), me, 1.5), b = now(p);
    if (i >= 0) return { label: '字を回す', at: at(p, dial(i)), more: true, run() { b[i] = (b[i] + 1) % 9; q.write(p, b); } };
    return near(p, me) < 2.4 && !(b[6] && q.clock - b[6] < GO) ? { label: '島を呼ぶ', at: { x: me.x, z: me.z }, run() {   // 足もとに物があっても、火の前なら、呼ぶほうが先
      const l = b.slice(0, 5), t = Math.max(1, q.clock); if (q.write(p, [...l, pack(l), t, 0])) p.own.mine = t; } } : null;
  },
  // 字の石の前にいる時の「おく」ボタン（火をうつしたランタンを、まだ持っていても）
  back(p, q, me) { const i = p.v[0] ? nearest([0, 1, 2, 3, 4].map(i => at(p, dial(i))), me, 1.5) : -1, b = now(p); return i < 0 ? null : { label: '逆に回す', run() { b[i] = (b[i] + 8) % 9; q.write(p, b); } }; },
  walls: (p, q) => !begun(q) ? [] : [[p.x, p.z, 0.8], ...(p.v[0] ? [...[0, 1, 2, 3, 4].map(i => [at(p, dial(i)), 0.34]),
    ...p.st[1].ring.map((_, i) => [at(p, ringAt(i)), 0.42])].map(([o, r]) => [o.x, o.z, r]) : [])],
  answer(p, s, b, q) {
    if (!begun(q)) return null; const mid = { x: p.x, z: p.z }, fire = label => ({ at: mid, label, act: a => { if (s) home(p, a); a.go(mid, 1.8); a.act(label); } }), me = q.me || p;
    if (s) {
      const o = !p.own.saw && posts(q).reduce((a, o) => !a || near(o.post, FIRES[2]) < near(a, FIRES[2]) ? o.post : a, null);
      if (o) return b[6] ? { at: o, say: '湖のたき火のそばの、解けた柱を見に行こう。光る輪が目じるし', act: a => { a.fly(o); a.go(o, 3); a.wait(7); } } : fire('島を呼ぶ');
      const i = ISLAND.findIndex((c, i) => LETTERS[b[i]] !== c); return i >= 0 ? { at: at(p, dial(i)), label: '字を回す', act: a => { home(p, a); a.go(at(p, dial(i, 2.5)), 0.3); a.act('字を回す'); } } : fire('島を呼ぶ');
    }
    if (lamp(q.items[q.hold])) return fire('火をうつす'); const t = q.items.filter(t => lamp(t) && q.lies(t)).reduce((a, t) => !a || near(t, me) < near(a, me) ? t : a,
      null); return t && go(t, 'ランタンを持つ');
  },
  // 名まえが分かってから、たき火の前で呼ぶ：すぐに島の番が始まる。仲間には、盤の知らせとして、時刻と声の数がとどく。下り階段になったら、だれかが返すまで待つ（asked：far で、島が返す）。speak：終わりの場面で、題に呼んだ字の数（6 は、返事を見つけた）
  hail(p, q) { p.v = [p.v[0], p.v[1] + 1, ...p.v.slice(2, 8), Math.max(1, q.clock - ISLE + 4), Math.max(voices(q) || 7, 6) + 1]; p.own.asked = p.v[9] % 2 ? 0 : p.v[9]; q.share(p); },
  speak(p, q, n) { p.v = [p.v[0], p.v[1] + 1, ...p.v.slice(2, 9), n]; q.share(p); },
  eyes: () => [], spots: p => [p]
};
// ヒント 1・2：いま止まっている所で、文を変える（3 は answer）
function tip(p, q) {
  const [s, , ...b] = p.v, same = i => LETTERS[b[i]] === ISLAND[i];
  if (!s) return b[7] ? ['ほかの 7 つのたき火と、何がちがう？', '手で持った火は、とちゅうで消える。消えずに火を運べる道具が、たき火のそばにある。持ったままでも、地図から飛べる']
    : ['夜の空の、明るい星。いくつあるか、数えてみると？　湖の箱庭の皿は、いくつだった？', '明るい星の真下には、いつも何がある？　下に光のない星が、1 つだけある。箱庭の、外れの皿と、同じ場所'];
  if (!b[5]) return ['火の上の五つの光は、消えずに、何かを待っている', '字の石を好きに回して、火の前で、島を呼んでみよう。まちがいはない'];
  if (!p.own.saw) return ['呼んだ字は、尾根のむこうへ行って、しばらくして帰ってくる。そのあいだ、むこうでは何が起きている？', 'この五つの光を見たのは、ここが初めて？　島のどこかの、解けた謎の柱へ、行ってみると？'];
  if (!same(2) && [0, 1, 3, 4].every(same)) return ['のこりは、3 拍め。ならびは動かない。では、何も起きていない？', '月・目・星・滴は、どれも、ならびを動かさない。光の形は、どうなる？　お祝いの 3 拍めは、どの形？'];
  return ['謎が解けた時の、柱の上のお祝いも、あなたが呼んだ時も、動くのは同じ五つの光。あなたの時は、字が光を動かした。では、お祝いの時は？', '手帳の「柱の踊り」と「呼んだ言葉」を、上の段から 1 つずつ、くらべてみよう。1 拍が、1 つの字'];
}

const G = { 60: G60, 61: G61, 62: G62, 63: G63 }, max = (p, s) => p.id === 62 || (p.id === 60 && s === 2),
  pass = Object.fromEntries(['max', 'begin', 'judge', 'view', 'aim', 'back', 'walls', 'step', 'far', 'flames', 'answer'].map(k => [k, (p, ...a) => G[p.id][k]?.(p, ...a)]));
export default {
  ...pass, kind: 'grand', undo: false, size: 8, walls: (p, q) => pass.walls(p, q) || [], flames: (p, q) => pass.flames(p, q) || [],
  merge: (p, s) => max(p, s) ? 'max' : 'last', commit: (p, s) => s === 1 && p.id === 60,
  hail: G63.hail, speak: G63.speak, stay: p => p.id === 63,                                                             // 炉は、解いたあとも残る
  shut: (p, q) => p.id === 63 && !begun(q), tip: (p, q) => p.id === 63 ? tip(p, q) : null, label: (p, key) => p.id !== 63 ? null : key === 'b' ? '柱の踊り' : '呼んだ言葉',
  // しまっておく形：時刻は、つぎに遊ぶ時には意味がないので、鐘の点と「見つけた 8 つめ」だけにする。63 は、字と、さいごに呼んだ言葉
  rest: (p, s, b) => p.id === 61 ? [...b.slice(0, 6).map((v, i) => p.st[s].ice.includes(i) ? p.st[s].wait[i] : v), 0, 0] : p.id === 60 && s === 2 ? b.map((v, i) => +(i === 7 && v > 0)) : p.id === 63 && s ? [...b.slice(0, 6), 0, 0] : b,
  touched: (p, q, what) => { if (what === 'bell' && p.id === 61) G61.touched(p, q); }, eyes: (p, s, q) => p.st.length ? G[p.id].eyes(p, s, q) : [],
    spots: p => p.st.length ? G[p.id].spots(p) : [p],
  hints: {
    1: '遠くの物と、足もとの物を、つなげて考えてみよう。見つけた絵は、手帳に残っている',
    60: ['皿に浮かぶ 5 つの字の、終わりの字と、つぎのはじめの字を見くらべると？　字の並びは、丸の印で変わっている', '紋が消えた皿の並びは、何かに似ていない？　1 段めの氷と、右と左を見くらべると？　印の働きは、1 段めで見た物と同じ',
      '火の上の字は、もらった皿の、終わりの字。つぎは、その字で始まる皿へ。8 つめまで行ったら、そこで終わりではない'],
    61: ['光の輪は、どの鐘からも、同じ速さで広がる。いちばんおそくとどくのは、どの鐘？　はやくとどく鐘を、おくらせると？', '氷づけの 2 つは、もう動かせない。その 2 つの輪が、同時にとどく鐘は、どれ？',
      '丸い波の鐘の輪は、どちらへ進んでいる？　近い鐘と遠い鐘、輪が先にとどくのは、どちら？', '鐘は、もう動かせない。動けるのは、だれ？　輪がおそくとどいた鐘へ、近づくと？　丸い波の鐘なら、その反対'],
    62: ['1 本の線に、灯りはいくつ要る？　6 本で、ぜんぶでいくつ？　ランタンは 4 つしかない', '見えている線がうそでも、石板の立っている場所は本当。石板 5 の 2 つの灯りは、どのランタンの物？　その 2 つと石板をくらべると？']
  }
};
