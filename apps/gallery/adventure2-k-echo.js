/* もふもふ冒険 2：歌をかえる石（echo）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   柱の列が「歌」（高さ 1〜5）。石にさわると、その石のことばが、歌にかかる。目あての形になれば解ける
   盤：{ from 歌の列 [[高さ…], …], to 目あての高さ（なければ、2 つの歌を同じにする）, stones 石の名前の列, breath さわれる数, par 最少の手,
         ball★ true なら、目あては柱の列でなく、氷の柱の「歌」（to。長さは、柱の数とちがってよい）。西の台から雪玉が転がり、玉が乗り移った柱だけが鳴る。
           はじめからの音の列が、氷の歌と同じになればよい。玉は、東のとなりが、同じ高さか低い間だけ進む。止まった玉は、のっている柱といっしょに、だまって上がり、運ばれる,
         stand★ 石ごとの、立っている見る石（0 a・1 b）, own★ true なら、石は、その見る石の歌だけを変える（なければ、どの石も両方の歌を変える）,
         duet★ true なら、石は 1 つでは鳴らない。2 つの見る石で 1 つずつさわると、いっしょに鳴る（自分の石のことばが先、相手のことばがあと）,
         part★ 歌うかけら（どの柱にも、雪をかぶせられる。1 本だけ）, cross★ true なら、目あての板が 2 つの見る石で入れかわっている }
   ことば：波 逆の順・山 先頭が 1 つ高く（5 の次は 1）・渦 先頭が最後へ・魚 両はしを入れかえ・木 ひとつおきに拾う（1・3・5・2・4 番め）
     島のことばでない石：続く（こだま）いままでに言われたことばを、2 人の分とも、はじめから全部もう一度
   雪をかぶった柱は、いない物として、ことばがかかる（先頭が雪なら、次の柱が先頭）
   2 つの歌がある盤：歌は、見る石からだけ見える（1 つめは a、2 つめは b）。目あてのない盤では、まん中に、同じ高さの所の数だけ灯りがともる
   本体：さわった物の列。1 つ 4 ビットで、古い順に、下の位から（1〜8 石、9〜13 柱、0 まだ）。歌も跡も、この列から毎回作り直す */
import { near } from './adventure2-kit.js?v=5.00';

const PER = 6, SIZE = 2, PILLAR = 9, GAP = 1.35, REACH = 1.35;                          // 1 つの数に入る手の数・本体の長さ・柱の番号のはじまり・柱の間・手のとどく長さ（m）
export const NAME = { 波: '波の石', 山: '山の石', 渦: 'うずの石', 魚: '魚の石', 木: '木の石', 続く: '三つ点の石' };
const WORD = {
  波: l => [...l].reverse(), 山: ([a, ...r]) => [{ ...a, h: a.h % 5 + 1 }, ...r], 渦: ([a, ...r]) => [...r, a],
  魚: l => l.length < 2 ? l : [l.at(-1), ...l.slice(1, -1), l[0]], 木: l => [...l.filter((_, i) => !(i % 2)), ...l.filter((_, i) => i % 2)],
};
// 雪をかぶっていない柱だけに、ことばをかける
const say = (word, song, snow) => {
  const up = song.flatMap((_, i) => snow.includes(i) ? [] : [i]); if (!up.length) return song;
  const out = WORD[word](up.map(i => song[i])), l = [...song]; up.forEach((i, k) => { l[i] = out[k]; }); return l;
};
export const unpackList = body => { const l = []; for (const n of body) for (let i = 0; i < PER; i++) { const c = Math.floor(n / 16 ** i) % 16; if (!c) return l;
    l.push(c); } return l; };
export const packList = l => Array.from({ length: SIZE }, (_, k) => l.slice(k * PER, k * PER + PER).reduce((n, c, i) => n + c * 16 ** i, 0));
export const sideOf = (st, i) => st.own ? st.stand[i] : -1;                           // 石 i が変える歌（-1 は全部）
const heights = l => l.map(e => e.h);
// 雪玉を、rode 本めの柱（0 は西の台。高さ 5）から転がす。乗り移った柱が、順に鳴る
const roll = now => {
  const [l] = now.songs; let ball = now.rode; while (ball < l.length && l[ball].h <= (ball ? l[ball - 1].h : 5)) ball++;
  return { ...now, ball, sung: [...now.sung, ...heights(l.slice(now.rode, ball))] };
};

/* いまの様子 { songs 歌の列 [[{ id もとの場所, h 高さ }…]…], snow 雪の柱, said ことばを言った石の番号の列, hum 相手を待って鳴りつづけている石（0 はない）, rode 雪玉が転がりだした所・ball 止まっている所（何本めの柱か）・sung はじめから鳴った音 } に、手 c を 1 つかける。できない手は null
   via は、ことばを 1 つずつかけた形の列。rang は、その時に鳴った石 [[番号…]…] */
export const start = st => {
  const now = { songs: st.from.map(l => l.map((h, id) => ({ id, h }))), snow: [], said: [], hum: 0 }; return st.ball ? roll({ ...now, rode: 0, sung: [] }) : now;
};
export const again = (st, now, c) => !!now.hum && c < PILLAR && st.stand[now.hum - 1] === st.stand[c - 1];   // 相手を待っている間に、同じ側の石をさわった（えらび直し）
export function touch(st, now, c) {
  const i = c - PILLAR, { songs, snow } = now;
  if (i >= 0) {
    if (i >= st.from[0].length) return null; const still = { ...now, via: [songs], rang: [] };
      if (snow.includes(i)) return { ...still, snow: snow.filter(k => k !== i) };
    return st.part ? { ...still, snow: [i] } : null;
  }
  const w = st.stones[c - 1]; if (!w) return null; const side = sideOf(st, c - 1), via = [songs];
  if (st.duet && (!now.hum || again(st, now, c))) return { ...now, hum: c, via, rang: [] };
  // 歌ごとの、鳴る石の順
  const mine = k => st.stand[c - 1] === k ? [c, now.hum] : [now.hum, c], each = w === '続く' ? now.said : [c],
    order = songs.map((_, k) => st.duet ? mine(k) : side < 0 || side === k ? each : []), n = st.duet ? 2 : each.length;
  for (let j = 0; j < n; j++) via.push(via.at(-1).map((l, k) => order[k].length ? say(st.stones[order[k][j] - 1], l, snow) : l));
  const last = via.at(-1), next = { songs: last, snow, said: [...now.said, ...each], hum: 0, via: n ? via.slice(1) : via, rang: Array.from({ length: n }, (_,
    j) => [...new Set(order.flatMap(l => l.length ? [l[j]] : []))]) };
  return st.ball ? roll({ ...next, sung: now.sung, rode: last[0].findIndex(e => e.id === songs[0][now.ball - 1].id) + 1 }) : next;   // 玉は、のっていた柱の、行った先から
}
// 手の列を、はじめからたどる：[はじめ, 1 手のあと, …]。こわれた知らせに入っていた、できない手は、とばす
export const trace = (st, list) => {
  const l = [{ ...start(st), c: 0 }]; for (const c of list.slice(0, st.breath)) { const next = touch(st, l.at(-1), c); if (next) l.push({ ...next, c }); } return l;
};
const goalOf = (st, now, k) => st.to ? st.to[k] : heights(now.songs[1 - k]);
// 柱ごとに、合っているか。雪玉の盤では、鳴った音ごとに（まだ鳴っていない氷の柱と、多すぎた音も、合っていない）
export const matches = (st, now) => st.ball ? [Array.from({ length: Math.max(st.to[0].length, now.sung.length) }, (_, i) => now.sung[i] === st.to[0][i])]
  : now.songs.map((l, k) => { const to = goalOf(st, now, k); return l.map((e, i) => e.h === to[i]); });
export const solved = (st, now) => matches(st, now).every(l => l.every(Boolean));
export const codes = st => [...st.stones.map((_, i) => i + 1), ...(st.part ? st.from[0].map((_, i) => PILLAR + i) : [])];
// 同じ様子かを見くらべる名前。こだまのある盤は、言われたことばの働きも比べる（眠る柱があると、働きが変わるので、ことばの列のまま）
const mark = (st, now) => {
  if (st.part) return JSON.stringify([now.songs, now.snow, st.stones.includes('続く') && now.said]);
  const echo = st.stones.includes('続く') ? now.said.reduce((s, c) => say(st.stones[c - 1], s, []), st.from[0].map((_, id) => ({ id, h: 1 }))) : [];
  return [...now.songs, echo].map(l => l.map(e => e.id * 5 + e.h).join('.')).join('|') + `/${now.snow}/${now.hum}/${now.ball}/${now.sung?.length}`;
};
// 残りの息で解ける、いちばん短い手の列（なければ null）
export function solve(st, now, left) {
  const seen = new Set([mark(st, now)]); let list = [{ now, path: [] }];
  for (let d = 0; d < left; d++) {
    const next = [];
    for (const e of list) for (const c of codes(st)) {
      const n = touch(st, e.now, c); if (!n || n.sung?.some((h, i) => h !== st.to[0][i])) continue; if (solved(st, n)) return [...e.path, c]; const k = mark(st, n);
      if (!seen.has(k)) { seen.add(k); next.push({ now: n, path: [...e.path, c] }); }
    }
    list = next;
  }
  return null;
}

// ── 場所 ──（歌は西から東へ。1 つの歌の盤は、北から順に、氷の柱・いまの柱・前の歌・石）
export const ROW = { goal: 3.5, now: 1.75, past: [-0.1, -1.25], breath: -2.15, stones: -3.4 };
export const LAMPS = 4.1, DUO = [2.1, -1.1];                                          // 灯りの台と、2 つの歌がある盤の、まん中の柱の列
export const pillarAt = (p, n, i, z = ROW.now) => ({ x: p.x + ((n - 1) / 2 - i) * GAP, z: p.z + z });
export const slope = (p, st) => [1, -1].map(d => ({ x: p.x + d * (st.from[0].length + 1) / 2 * GAP, z: p.z + ROW.now }));   // 雪玉の盤の [西の台, 東の止め石]
export const SING = [0.9, 0.42], LEAD = n => n * SING[1] + 0.6;                       // 歌が始まるまでと、1 つの音の秒／雪玉の盤で、氷が先に歌ってみせる秒
const LAND = 0.25;                                                                    // 雪玉が転がりだしてから、となりの柱に着くまでの秒（着いた時に鳴る）
/* さわれる石 [{ c 番号, w 名前, key 見る石 か '', x, z, turn 向き }]。見る石のまわりの石は、板を見る人の、左右とうしろに、輪にならぶ */
export function stonesOf(p, st) {
  const l = st.stones.map((w, i) => ({ c: i + 1, w, stand: st.stand?.[i] }));
  if (st.from.length < 2) return l.map((e, i) => ({ ...e, key: '', x: p.x + ((l.length - 1) / 2 - i) * 1.9, z: p.z + ROW.stones, turn: 0 }));
  return p.eyes.flatMap((eye, k) => {
    const mine = l.filter(e => e.stand === k), to = Math.atan2(eye.sx - eye.x, eye.sz - eye.z), n = mine.length;
    return mine.map((e, i) => { const a = to + (n < 3 ? 1.5 : 1.2) + i / Math.max(1, n - 1) * (2 * Math.PI - (n < 3 ? 3 : 2.4));
        return { ...e, key: eye.key, x: eye.x + Math.sin(a) * 1.55, z: eye.z + Math.cos(a) * 1.55, turn: to }; });
  });
}
const pop = (p, q) => q.write(p, packList(unpackList(p.v.slice(2)).slice(0, -1)));

export default {
  kind: 'echo', undo: true, size: SIZE, span: 5.4,
  max: () => 16777215, begin: () => new Array(SIZE).fill(0),
  // 息がなくなっても形がちがう時は、ちがう柱をゆらす。雪玉の盤では、ちがう音が鳴ったら、すぐに、その所の氷をゆらす
  judge: (p, s, body) => {
    const st = p.st[s], l = unpackList(body), [was, now] = trace(st, l).slice(-2), last = now || was, ok = solved(st, last), end = l.length >= st.breath,
      wrong = matches(st, last).flatMap((m, k) => m.flatMap((v, i) => v || (!end && (i < was.sung?.length || i >= last.sung?.length)) ? [] : [`${k}-${i}`]));
    return { ok, bad: ok || last.hum || !(end || st.ball) ? [] : wrong };
  },
  /* songs 歌ごとに { n 柱の数, now 高さ, id 柱の番（動いた先が分かる）, snow 雪の柱, via いちばん新しい手で、ことばが 1 つかかるたびの形 [{ now, id }], goal 氷の柱の高さ（ない盤は null）,
       by いちばん新しい手でさわった物, past 前の歌 [{ now, id, snow, by, rode, ball }]（新しい順。by は、その形にした手。はじめは []） }。見えない歌は、n だけ。手は、{ c 番号, w 名前, rang ★こだまで鳴った石の名前の列 } の列（いっしょに鳴った時は 2 つ。その見る石のほうが先）
     touched さわった物 [{ c 番号, w 名前 }]（古い順）／lit 2 つの歌を同じにする盤の灯り：同じ高さの所の数（ほかの盤は null）／snow 雪をかぶった柱・shard かけらが使えるか（いらない段は null）
     ball 雪玉が止まっている所：何本めの柱の上か（ない盤は null）・rode その前に、転がりだした所（0 は西の台）・sung はじめから鳴った音／duet 2 つの石が、いっしょに鳴る盤か・hum 相手を待って鳴りつづけている石の番号（0 はない）／rang いちばん新しい手で、鳴った石 [[番号…]…]
     stones 石の顔 [{ w, name, stand 立っている見る石（0 a・1 b。ない盤は null） }]／left のこりの息・breath はじめの息／at いま立っている見る石／last さいごの段か／bad ゆれる柱 [歌, 番]（雪玉の盤では、氷の柱。目あてが自分に見えない盤では、出さない） */
  view: (p, s, body, see, q) => {
    const st = p.st[s], l = trace(st, unpackList(body)), now = l.at(-1), duo = st.from.length > 1, done = solved(st, now),
      at = duo ? (see('a') ? 'a' : see('b') ? 'b' : '') : '';
    const eye = k => !duo || done || see('ab'[k]), word = c => c >= PILLAR ? `柱${c - PILLAR + 1}` : st.stones[c - 1];
    // 形が変わった所だけの列（相手を待っている間は、変わらない）
    const shapes = l.filter(e => !e.hum), by = (e, k) => {
      if (!e.c) return []; const i = l.indexOf(e), two = st.duet ? [l[i - 1].hum, e.c].sort((a,
        b) => (st.stand[a - 1] === k ? 0 : 1) - (st.stand[b - 1] === k ? 0 : 1)) : [e.c];
      return two.map(c => ({ c, w: word(c), ...(word(c) === '続く' ? { rang: e.rang.map(([r]) => word(r)) } : {}) }));
    };
    return {
      songs: now.songs.map((_, k) => {
        const row = e => ({ now: heights(e.songs[k]), id: e.songs[k].map(v => v.id), snow: e.snow, by: by(e, k), rode: e.rode ?? null, ball: e.ball ?? null }), of = st.cross && !done ? 1 - k : k;
        return { n: st.from[k].length, ...(eye(k) ? { ...row(shapes.at(-1)), via: (now.via || [now.songs]).map(l => ({ now: heights(l[k]),
          id: l[k].map(v => v.id) })),
            goal: st.to ? st.to[of] : null, past: shapes.slice(0, -1).map(row).reverse() } : {}) };
      }),
      touched: l.slice(1).map(e => ({ c: e.c, w: word(e.c) })), lit: duo && !st.to ? matches(st, now)[0].filter(Boolean).length : null, snow: now.snow,
        shard: st.part ? !q.needs(p) : null, duet: !!st.duet, hum: now.hum, rang: now.rang || [],
      ball: now.ball ?? null, rode: now.rode ?? null, sung: now.sung ?? null,
        stones: st.stones.map((w, i) => ({ w: WORD[w] ? '丸' + w : w, name: NAME[w], stand: st.stand?.[i] ?? null })), left: st.breath - (l.length - 1),
        breath: st.breath, at, done, last: s === p.st.length - 1,
      bad: st.cross || (duo && !st.to) ? [] : p.bad.filter(b => eye(+b[0])).map(b => b.split('-').map(Number)),
    };
  },
  aim: (p, q, me) => {
    const st = p.st[p.v[0]], list = unpackList(p.v.slice(2)), now = trace(st, list).at(-1), l = [];
    const go = (at, c, label) => l.push({ at, label, more: ['山', '渦'].includes(st.stones[c - 1]), run: () => {
      const next = touch(st, now, c), w = st.stones[c - 1], s = p.v[0], old = again(st, now, c) ? list.slice(0, -1) : list;
        if (!next || !q.write(p, packList([...old, c]))) return;
      if (p.v[0] === s && st.stand) p.own.mine = { n: old.length, c, t: 1.5 };
      const mine = next.songs[st.stand?.[c - 1] ?? 0]; q.tell('tone', p, { pitch: next.hum ? 2 : c >= PILLAR || st.ball ? 0 : mine[0].h - 1 });
      if (WORD[w]) q.tell('word', p, { name: w });
    } });
    for (const e of stonesOf(p, st)) {
      if (near(e, me) <= REACH && list.length < st.breath) go(e, e.c, NAME[e.w] + 'にさわる');
    }
    if (st.part && list.length < st.breath) now.songs[0].forEach((_, i) => {
      const at = pillarAt(p, now.songs[0].length, i), on = now.snow.includes(i); if (near(at, me) < REACH) go(at, PILLAR + i, on ? '雪をはらう' : '雪をかぶせる');
    });
    return l.reduce((a, b) => !a || near(b.at, me) < near(a.at, me) ? b : a, null);
  },
  back: (p, q) => p.v[2] ? { label: 'もどす', run: () => { if (pop(p, q)) q.tell('undo', p); } } : null,
  // 手を止めて少したつと、いまの歌が 1 度鳴る（続けてさわる間は、鳴らさない）。雪玉の盤では、玉が乗り移った柱だけ。はじめは、氷が先に歌ってみせる
  step: (p, q, { dt }) => {
    // 2 人が同時にさわって、わたしの手が消えた時は、相手の手のあとに、もう一度入れる
    const o = p.own, m = o.mine; if (m) {
      const list = unpackList(p.v.slice(2)); if (list.length <= m.n) o.mine = null;           // だれかが、もどした
      else if (list[m.n] !== m.c && list.length < p.st[p.v[0]].breath) { o.mine = null; q.write(p, packList([...list, m.c])); return; }
      if ((m.t -= dt) < 0) o.mine = null;
    }
    if (o.v !== p.v) { o.v = p.v; o.sing = SING[0] + (p.st[p.v[0]].ball && p.v[2] ? LAND : 0); o.led = false; } if (!(o.sing > 0) || (o.sing -= dt) > 0) return;
    const { songs, ball, rode, touched } = q.view(p), l = songs.find(e => e.now), lead = ball != null && !touched.length && !o.led;
    if (lead) { o.led = true; o.sing = LEAD(l.goal.length) + LAND; }
    const song = l && (lead ? l.goal : ball == null ? l.now : l.now.slice(rode, ball)); if (song?.length) q.tell('song', p, { song: song.map(h => h - 1) });
  },
  walls: (p, q) => {
    const st = p.st[p.v[0]], n = st.from[0].length;
    const poles = (l, z) => l.map((_, i) => { const e = pillarAt(p, l.length, i, z); return [e.x, e.z, 0.4]; }),
      long = (z, w, d) => ({ x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z + z - d / 2, z1: p.z + z + d / 2 });
    if (st.from.length > 1) return [...st.from.flatMap((l, k) => poles(l, DUO[k])), ...(st.to ? [] : [long(LAMPS, n * 0.5 + 0.5, 0.55)])];
    return [...poles(st.from[0], ROW.now), long(ROW.goal, st.to[0].length * GAP, 1), ...(st.ball ? slope(p, st).map(e => [e.x, e.z, 0.45]) : [])];
  },
  answer: (p, s, body) => {
    const st = p.st[s], l = unpackList(body), c = solve(st, trace(st, l).at(-1), st.breath - l.length)?.[0]; if (!c) return { at: p.reset, label: 'はじめから' };
    if (c >= PILLAR) { const on = trace(st, l).at(-1).snow.includes(c - PILLAR);
      return { at: pillarAt(p, st.from[0].length, c - PILLAR), label: on ? '雪をはらう' : '雪をかぶせる' }; }
    return { at: stonesOf(p, st).find(e => e.c === c), label: NAME[st.stones[c - 1]] + 'にさわる' };
  },
  par: (p, s) => p.st[s].par, cost: p => unpackList(p.v.slice(2)).length + 1,          // 書いた時には、もう段が進んでいる：いまの列に、最後の 1 手を足す
  hints: {
    1: '石にさわる前とあとの柱を、見くらべてみよう',
    20: '鳴ったのは、どの柱？ 鳴らなかったのは、どの柱？ 玉が乗ったまま柱が上がると、玉は、どこにいる？ 1 本の柱は、1 度しか鳴らない？',
    21: 'こだまが返すのは、どこから、どこまで？ 半分に割れない数の柱でも、2 度くり返して、もとの並びに帰る手は、ある？',
    22: 'その柱が眠っている間に、動いたのは、だれ？ こだまが返すのは、ことば？ それとも、起きた事？',
    23: '2 人が同じだけ回ったら、ちがいは、どうなる？ こだまには、相手のことばも入っている？',
    24: '自分の歌がもとにもどった時、相手の歌も、もとどおり？ 2 つの石がいっしょに鳴る時、先に動いたのは、どちらのことば？',
  },
};
