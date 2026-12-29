// もふもふ冒険 2 の謎 60 個の、場所と中身を決めて apps/gallery/adventure2-list.js に書く。
// 番号（id）はセーブに残るので、公開したあとは並べかえない・消さない。増やすときは、下の LIST の最後に足す（64 個まで）。
// 使い方：node tools/place-adventure2.mjs && node tools/build-adventure2.mjs && node tools/test-adventure2-quest.mjs
import fs from 'node:fs';
import { shape as exact } from './build-adventure2.mjs';
import { FIRES, REGIONS, LAKE, HALF, hash } from '../apps/gallery/adventure2-world.js';

// [種類, 地域（REGIONS の番号）, 名前, ヒント, 決まり]。co: 1 は 2 人以上用（守り石 guard に、だれかが立っている間だけ動く。plates は同時にふむ）
const LIST = [
  ['relay', 0, '四つの火皿', '火は長くもたない。近い皿から順に', { fixed: 1 }],
  ['snow', 2, '大小の雪玉', '雪で太り、氷では太らず、火でとける', { fixed: 1 }],
  ['ring', 5, '石の輪の合図', '離れた石板の前に立つと、記号が光る', { fixed: 1, len: 4 }],
  ['relay', 1, '森の灯り道', '火皿は、火を足す休み場にもなる', { n: 4 }], ['relay', 5, '丘の送り火', '遠い皿へは、寄り道が近道', { n: 5 }],
  ['relay', 4, '谷の火わたし', 'ひとりは守り石に、ひとりは火を', { n: 3, co: 1 }], ['relay', 6, '岬ののろし', '守り石をはなれると、皿は火を受けない', { n: 4, co: 1 }],
  ['snow', 0, '三つの雪玉', '小・中・大。転がす長さで大きさが決まる', { sizes: [0, 1, 2] }], ['snow', 5, '雪だるまの台座', '太りすぎたら、火のそばへ', { sizes: [1, 2] }],
  ['snow', 1, '森の雪玉', '小さいまま運ぶには、近道を', { sizes: [0, 2] }], ['snow', 6, 'ふたりの雪玉', '守り石に立つと、皿の輪が光る', { sizes: [1, 2], co: 1 }],
  ['ring', 1, '森のひそひそ石', '夜になると、石がささやく', { n: 6, len: 3 }], ['ring', 6, '岬の合図', '見る人と、さわる人に分かれると早い', { n: 7, len: 4 }],
  ['ring', 2, '湖のことづて', '五つの記号。声に出して覚えよう', { n: 8, len: 5 }], ['ring', 3, '山の長い合図', '守り石・石板・石の輪。手分けして', { n: 8, len: 4, co: 1 }],
  ['plates', 0, 'いそぎ足の石', 'ふんだ石は、しばらくだけ光る', { n: 3 }], ['plates', 1, '四つ角の石', 'どの順に走るかが、かんじん', { n: 4 }], ['plates', 5, '五つの飛び石', '近い順とはかぎらない', { n: 5 }],
  ['plates', 2, '息をあわせて', '二つの石を、同時に', { n: 2, far: 24, co: 1 }], ['plates', 4, '遠くのふたり', '見えなくても、同時に', { n: 2, far: 52, co: 1 }],
  ['echo', 0, 'うたう石', 'まん中の石の歌を、まねしよう', { n: 4, rounds: [2, 3, 4] }], ['echo', 2, 'こだまの石', 'だんだん長くなる', { n: 5, rounds: [3, 4, 5] }], ['echo', 1, '雪の子守歌', '五つの石の、長い歌', { n: 5, rounds: [3, 5, 6] }],
  ['echo', 3, '山のこだま', 'ひとりが守り、ひとりが歌う', { n: 5, rounds: [3, 4], co: 1 }], ['echo', 6, 'ふたりの歌', '守り石をはなれると、歌が止まる', { n: 6, rounds: [3, 4, 5], co: 1 }],
  ['mirror', 0, '光の道', '鏡にさわると、向きが変わる', { w: 4, n: 4, turns: 2 }], ['mirror', 5, 'はねかえる光', '光を、丸い石まで', { w: 5, n: 6, turns: 3 }], ['mirror', 1, 'まよいの鏡', '使わない鏡もある', { w: 6, n: 9, turns: 4 }],
  ['mirror', 2, '朝日の鏡', '守り石に立つと、光がつく', { w: 5, n: 6, turns: 3, co: 1 }], ['mirror', 3, '月の鏡', '月の出る間だけ、光がさす', { w: 6, n: 8, turns: 4, co: 1 }],
  ['tiles', 0, '光る床', 'まわりの床も、いっしょに変わる', { w: 3, presses: 2 }], ['tiles', 2, 'うらがえしの床', '全部を光らせよう', { w: 3, presses: 3 }], ['tiles', 6, '九つの床板', '同じ床を2回は、意味がない', { w: 3, presses: 4 }],
  ['tiles', 4, '十六の床', 'はしから、列ごとに', { w: 4, presses: 4, co: 1 }], ['tiles', 5, '守られた床', '守り石に立つと、床が目をさます', { w: 3, presses: 5, co: 1 }],
  ['stroke', 0, '一筆の道', '同じ床は、2度ふめない', { w: 3, h: 3, holes: 1 }], ['stroke', 1, '雪ふみ', '全部の床を、1度ずつ', { w: 4, h: 3, holes: 2 }], ['stroke', 6, 'もどれない橋', '行き止まりに気をつけて', { w: 4, h: 4, holes: 3 }],
  ['stroke', 2, 'うずまきの床', '守り石と、歩く人', { w: 4, h: 4, holes: 2, co: 1 }], ['stroke', 5, 'ひとふで山', '外で見る人が、道を教えよう', { w: 5, h: 4, holes: 4, co: 1 }],
  ['trail', 0, 'だれかの足あと', 'スコップを持って。とぎれた先、5歩ほど', { n: 1 }], ['trail', 1, 'きつねの宝', '足あとは二すじ。本物は一つ', { n: 2 }], ['trail', 2, '三すじの足あと', 'とぎれた先へ、まっすぐ', { n: 3 }],
  ['trail', 6, '岬の宝', '向いている方へ、まっすぐ', { n: 2 }], ['trail', 4, '消えた旅人', 'どこかで、道をまちがえている', { n: 3 }],
  ['count', 0, '数え石', '雪だるま・石の塔・旗。まわりにいくつある？', { max: 4 }], ['count', 1, '森の数あそび', '木のかげも、よく見て', { max: 5 }], ['count', 5, '丘の暗号', '数えた数に、石を合わせる', { max: 6 }],
  ['count', 2, '湖の番号', '守り石に立つと、石が動く', { max: 6, co: 1 }], ['count', 6, '岬の番号', '手分けして数えよう', { max: 8, co: 1 }],
  ['scale', 0, 'ちょうどの石', '台の数字に、ぴったり合わせる', { n: 4 }], ['scale', 2, '重さくらべ', '全部のせると、重すぎる', { n: 5 }], ['scale', 4, '谷の天びん', '数字は、石の重さ', { n: 6 }],
  ['scale', 1, 'つりあう石', '守り石に立つ間だけ、量れる', { n: 6, co: 1 }], ['scale', 5, 'ふたりの天びん', '運ぶ人と、守る人', { n: 7, co: 1 }],
  ['star', 0, '石の星座', '星が出たら、石板の絵のとおりに', { w: 3, n: 3, turn: 0 }], ['star', 1, 'まわる星空', '高い石が、目じるし', { w: 3, n: 4, turn: 1 }], ['star', 6, 'さかさの星', '絵の向きと、石の向きはちがう', { w: 4, n: 5, turn: 2 }],
  ['star', 3, 'うつし石', '守り石と、高い石をたよりに', { w: 4, n: 5, turn: 3, co: 1 }], ['star', 4, 'ふたつの星', '石板を読む人と、さわる人', { w: 4, n: 6, turn: 1, co: 1 }],
];

// 運ぶ部品：[もらえる謎, いる謎, 部品]。もらえる謎を解くと、そこに部品が出てくる。いる謎は、台（slot）に部品をはめるまで動かない
const CHAINS = [[3, 27, '鏡のかけら'], [15, 31, '床のかけら'], [20, 22, '歌うかけら'], [40, 46, '鉄のかぎ'], [41, 56, '星の石'], [50, 12, '合図の石'], [35, 37, '白い石板'], [26, 17, '光る玉'], [43, 57, '黒い星'], [47, 54, 'おもりの石']];
const NIGHT = [11, 29, 55];                                                           // 夜にだけ動く謎
// はじめから置いてある道具：[種類, 名前, たき火の番号, 向き, 距離]
const TOOLS = [['lantern', 'ランタン', 0, 0.9, 4.6], ['lantern', 'ランタン', 1, 2.2, 4.6], ['lantern', 'ランタン', 3, 4, 4.8], ['lantern', 'ランタン', 5, 0.4, 5.5], ['shovel', 'スコップ', 0, 5.2, 5], ['shovel', 'スコップ', 4, 3.3, 5]];
const DECOR = ['bell', 'totem', 'lamp', 'plate', 'prints', 'slab'], DECOR_N = 36;     // 謎と関係のない仕掛け

const R1 = v => Math.round(v * 10) / 10, R2 = v => Math.round(v * 100) / 100, pt = (x, z, more) => ({ x: R1(x), z: R1(z), ...more }), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), TAU = Math.PI * 2;
// 地形の高さを 3m きざみの表にしておく（何百万回も読むので）
const G = 3, W = HALF * 2 / G + 1, T = new Float32Array(W * W); for (let k = 0, n = 0; k < W; k++) for (let i = 0; i < W; i++, n++) T[n] = exact(i * G - HALF, k * G - HALF);
const shape = (x, z) => { const u = Math.max(0, Math.min(W - 1.001, (x + HALF) / G)), v = Math.max(0, Math.min(W - 1.001, (z + HALF) / G)), i = Math.floor(u), k = Math.floor(v), a = u - i, b = v - k, n = k * W + i; return (T[n] * (1 - a) + T[n + 1] * a) * (1 - b) + (T[n + W] * (1 - a) + T[n + W + 1] * a) * b; };
const slope = (x, z, e = 2) => Math.hypot(shape(x + e, z) - shape(x - e, z), shape(x, z + e) - shape(x, z - e)) / (2 * e);
const good = (p, max = 0.3) => Math.hypot(p.x, p.z) < HALF * 0.86 && gap(p, LAKE) > LAKE.r + 26 && slope(p.x, p.z) < max && (h => h > 3.5 && h < 95)(shape(p.x, p.z));
const flat = (p, r, max = 0.2) => { for (let a = 0; a < 8; a++) for (const k of [0.5, 1, 1.6]) if (!good({ x: p.x + Math.cos(a / 8 * TAU) * r * k, z: p.z + Math.sin(a / 8 * TAU) * r * k }, max)) return false; return good(p, max); };
const way = (a, b, max = 0.5) => { const n = Math.ceil(gap(a, b) / 2.5); for (let i = 0; i <= n; i++) { const t = i / n; if (!good({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, max)) return false; } return true; };
const LAND = new Uint8Array(W * W), id3 = p => Math.round((p.z + HALF) / G) * W + Math.round((p.x + HALF) / G); { const ok = n => { const i = n % W, k = Math.floor(n / W); return i > 1 && k > 1 && i < W - 2 && k < W - 2 && T[n] > 0.8 && Math.hypot(T[n + 1] - T[n - 1], T[n + W] - T[n - W]) < 0.62 * 2 * G; }; let list = [id3(FIRES[0])]; LAND[list[0]] = 1; while (list.length) { const next = []; for (const n of list) for (const d of [1, -1, W, -W]) if (!LAND[n + d] && ok(n + d) && ok(n + d + 1) && ok(n + d - 1) && ok(n + d + W) && ok(n + d - W)) { LAND[n + d] = 1; next.push(n + d); } list = next; } }
const mulberry = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (rnd, list, n) => { const a = [...list]; for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const turn = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), from = (p, a, d) => pt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d), circle = (c, n, r, a0 = 0) => Array.from({ length: n }, (_, i) => from(c, a0 + i / n * TAU, r));
const board = (c, w, h, s) => Array.from({ length: w * h }, (_, i) => ({ x: R2(c.x + (i % w - (w - 1) / 2) * s), z: R2(c.z + (Math.floor(i / w) - (h - 1) / 2) * s) }));
// 石板：c から向き a へ d はなして立て、c のほうを向ける。px・pz は、前に立つ所
const slab = (c, a, d, front = 1.9) => { const s = from(c, a, d), q = from(c, a, d - front); return { ...s, px: q.x, pz: q.z, ry: R2(Math.atan2(c.x - s.x, c.z - s.z)) }; };

/* 種類ごとの作り方：場所 c に、中身を決めて返す（置けなければ null）。
   r：この謎の広さ／clear：木や岩を置かない所 [x, z, 半径, 平らにする半径]／solid：ぶつかる円 [x, z, 半径] */
const MAKE = {
  relay(c, o, rnd) {
    if (!good(c, 0.25)) return null; const pts = []; let last = c, a = rnd() * TAU;
    for (let i = 0; i < o.n; i++) { let q = null; for (let t = 0; t < 40 && !q; t++) { const b = a + (rnd() - 0.5) * 3.4, e = from(last, b, 25 + rnd() * 12); if (good(e, 0.28) && [c, ...pts].every(p => gap(p, e) > 24) && way(last, e, 0.42)) { q = e; a = b; } } if (!q) return null; pts.push(q); last = q; }
    const legs = pts.map((p, i) => { const f = i ? pts[i - 1] : c; return gap(p, f) + Math.max(0, shape(p.x, p.z) - shape(f.x, f.z)) * 1.6; });
    return { source: c, bowls: pts, time: Math.ceil(Math.max(...legs) / 2.6 + 4), clear: [c, ...pts].map(p => [p.x, p.z, 3]), solid: [[c.x, c.z, 0.8], ...pts.map(p => [p.x, p.z, 0.42])] };
  },
  snow(c, o, rnd) {
    if (!flat(c, 4, 0.16)) return null; const SIZE = [{ d: 9, min: 0.38, max: 0.54, show: 0.47 }, { d: 22, min: 0.55, max: 0.76, show: 0.66 }, { d: 46, min: 0.8, max: 9, show: 0.9 }], dishes = [];
    for (const k of o.sizes) { let q = null; for (let t = 0; t < 60 && !q; t++) { const e = from(c, rnd() * TAU, SIZE[k].d * (1 + rnd() * 0.12)); if (flat(e, 2, 0.17) && dishes.every(p => gap(p, e) > 14 && Math.abs(Math.atan2(Math.sin(turn(c, p) - turn(c, e)), Math.cos(turn(c, p) - turn(c, e)))) > 0.9) && way(c, e, 0.19) && FIRES.every(f => Array.from({ length: 15 }, (_, i) => i / 14).every(t => gap(f, { x: c.x + (e.x - c.x) * t, z: c.z + (e.z - c.z) * t }) > 8))) q = e; } if (!q) return null; dishes.push({ ...q, min: SIZE[k].min, max: SIZE[k].max, show: SIZE[k].show }); }
    let source = null; for (let t = 0; t < 40 && !source; t++) { const e = from(c, rnd() * TAU, 9.5); if (good(e, 0.2) && dishes.every(d => gap(d, e) > 8 && Array.from({ length: 12 }, (_, i) => i / 11).every(t => gap(e, { x: c.x + (d.x - c.x) * t, z: c.z + (d.z - c.z) * t }) > 6))) source = e; } if (!source) return null;
    return { mound: c, source, dishes, clear: [[c.x, c.z, 6], [source.x, source.z, 5], ...dishes.map(d => [d.x, d.z, 4.5, 2.2]), ...dishes.flatMap(d => Array.from({ length: 8 }, (_, i) => [R1(c.x + (d.x - c.x) * (i + 1) / 9), R1(c.z + (d.z - c.z) * (i + 1) / 9), 3.2]))], solid: [[source.x, source.z, 0.8]] };
  },
  ring(c, o, rnd) {
    const rr = 5 + o.n * 0.35; if (!flat(c, rr, 0.18)) return null; const stones = circle(c, o.n, rr), a = rnd() * TAU, tell = slab(c, a, 36 + rnd() * 10); tell.ry = R2(tell.ry + Math.PI); const f = from(tell, a, 1.9); tell.px = f.x; tell.pz = f.z;   // 石板は、輪に背を向ける
    if (!flat(tell, 4, 0.2) || !way(c, tell, 0.42)) return null; return { stones, tell, seed: 1 + Math.floor(rnd() * 1e6), clear: [[c.x, c.z, rr + 4, rr + 1], [tell.x, tell.z, 6, 3.5]], solid: [...stones.map(s => [s.x, s.z, 0.6]), [tell.x, tell.z, 0.75]] };
  },
  plates(c, o, rnd) {
    if (!good(c, 0.25)) return null; let plates = [];
    if (o.co) { const e = from(c, rnd() * TAU, o.far); if (!good(e, 0.25) || !way(c, e, 0.45)) return null; plates = [c, e]; }
    else for (let i = 0; i < o.n; i++) { let q = null; for (let t = 0; t < 60 && !q; t++) { const e = from(c, rnd() * TAU, 5 + rnd() * 15); if (good(e, 0.25) && plates.every(p => gap(p, e) > 9 && way(p, e, 0.4))) q = e; } if (!q) return null; plates.push(q); }
    let best = 1e9; const walk = (at, left, d) => { if (!left.length) best = Math.min(best, d); for (const p of left) walk(p, left.filter(q => q !== p), d + (at ? gap(at, p) : 0)); }; if (!o.co) walk(null, plates, 0);   // いちばん短い回り方で、少し余裕がある長さ
    return { plates, hold: o.co ? 0 : R1(best / 2.6 + 2.2), clear: plates.flatMap((p, i) => [[p.x, p.z, 3], ...(o.co ? [] : plates.slice(i + 1).flatMap(q => [0.25, 0.5, 0.75].map(t => [R1(p.x + (q.x - p.x) * t), R1(p.z + (q.z - p.z) * t), 2.5])))]), solid: [] };
  },
  echo(c, o, rnd) { if (!flat(c, 5, 0.18)) return null; const stones = circle(c, o.n, 4.2, rnd() * TAU); return { stones, rounds: o.rounds, seed: 1 + Math.floor(rnd() * 1e6), clear: [[c.x, c.z, 8, 5.5]], solid: [[c.x, c.z, 0.5], ...stones.map(s => [s.x, s.z, 0.45])] }; },
  mirror(c, o, rnd) {
    const s = 2.3, w = o.w; if (!flat(c, w * s * 0.72, 0.18)) return null;
    for (let t = 0; t < 1500; t++) {                                                  // 鏡をでたらめに置き、「turns 枚以上さわらないと届かない」並びだけを採る
      const at = pick(rnd, Array.from({ length: w * w }, (_, i) => i), o.n + 1), goal = at.pop(), row = Math.floor(rnd() * w), v0 = at.map(() => +(rnd() < 0.5)), m = { w, src: row, goal, at }; let least = 99, ways = 0;
      for (let b = 0; b < 1 << o.n; b++) { const v = at.map((_, i) => b >> i & 1); if (reach(m, v)) { ways++; least = Math.min(least, v.filter((x, i) => x !== v0[i]).length); } }
      if (least === o.turns && ways <= 1 << (o.n - 2)) { const cells = board(c, w, w, s); return { ...m, start: v0, s, clear: [[c.x, c.z, w * s * 0.72 + 3, w * s * 0.72 + 1]], solid: [...at.map(i => [cells[i].x, cells[i].z, 0.42]), [cells[goal].x, cells[goal].z, 0.5], [R2(cells[0].x - s), cells[row * w].z, 0.5]] }; }
    } return null;
  },
  tiles(c, o, rnd) {
    const w = o.w, s = 1.8; if (!flat(c, w * s * 0.72, 0.18)) return null; const hit = (v, i) => { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i % w + a, z = Math.floor(i / w) + b; if (x >= 0 && x < w && z >= 0 && z < w) v[z * w + x] ^= 1; } };
    for (;;) { const v = new Array(w * w).fill(1), key = pick(rnd, v.map((_, i) => i), o.presses); key.forEach(i => hit(v, i)); if (v.filter(b => !b).length >= 3) return { w, s, start: v, answer: key, clear: [[c.x, c.z, w * s * 0.72 + 3, w * s * 0.72 + 1]], solid: [] }; }
  },
  stroke(c, o, rnd) {
    const { w, h } = o, s = 1.7, big = Math.max(w, h) * s * 0.72; if (!flat(c, big, 0.18)) return null; const next = (i, on) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i % w + a, Math.floor(i / w) + b]).filter(([x, z]) => x >= 0 && x < w && z >= 0 && z < h).map(([x, z]) => z * w + x).filter(k => on[k]);
    for (let t = 0; t < 900; t++) {                                                   // 穴をあけて、始められる床が少ない形を採る（どこからでも解ける形は、つまらない）。なければ、だんだんゆるめる
      const on = new Array(w * h).fill(1); for (const i of pick(rnd, on.map((_, i) => i), o.holes)) on[i] = 0; const total = on.filter(Boolean).length; let answer = null, starts = 0;
      const go = (i, seen, path) => { if (path.length === total) { answer ||= [...path]; return true; } for (const k of next(i, on)) if (!seen.has(k)) { seen.add(k); path.push(k); const ok = go(k, seen, path); path.pop(); seen.delete(k); if (ok) return true; } return false; };
      for (let i = 0; i < on.length; i++) { const edge = i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1), had = answer; if (on[i] && go(i, new Set([i]), [i])) { starts++; if (!edge) answer = had; } } if (answer && starts <= total * (0.35 + t / 900)) return { w, h, s, on, answer, clear: [[c.x, c.z, big + 3, big + 1]], solid: [] };
    } return null;
  },
  trail(c, o, rnd) {
    if (!good(c, 0.25)) return null; const trails = [], a0 = rnd() * TAU;
    for (let i = 0; i < o.n; i++) { let line = null;
      for (let t = 0; t < 60 && !line; t++) { let a = a0 + i / o.n * TAU + (rnd() - 0.5) * 0.9, bend = (rnd() - 0.5) * 0.35, p = from(c, a, 3); const l = [p]; for (let k = 0; k < 7 + Math.floor(rnd() * 4) && p; k++) { if (rnd() < 0.4) bend = (rnd() - 0.5) * 0.5; a += bend; const e = from(p, a, 6); p = good(e, 0.3) && way(p, e, 0.42) && trails.every(q => q.every(u => gap(u, e) > 9)) ? e : null; if (p) l.push(p); } const end = p && from(p, a, 3.6); if (p && good(end, 0.3)) line = [...l, end]; }
      if (!line) return null; trails.push(line); }
    const real = Math.floor(rnd() * o.n); return { trails: trails.map(l => l.slice(0, -1)), ends: trails.map(l => l.at(-1)), real, clear: [[c.x, c.z, 3], ...trails.flat().map(p => [p.x, p.z, 2.6])], solid: [[c.x, c.z, 0.4]] };
  },
  count(c, o, rnd) {
    if (!flat(c, 4, 0.2)) return null; const answer = [0, 1, 2].map(() => 2 + Math.floor(rnd() * (o.max - 1))), all = [], groups = answer.map(n => { const l = []; for (let t = 0; t < 400 && l.length < n; t++) { const e = from(c, rnd() * TAU, 9 + rnd() * 24); if (good(e, 0.32) && all.every(p => gap(p, e) > 4)) { l.push(e); all.push(e); } } return l; });
    if (groups.some((g, i) => g.length < answer[i])) return null; const a = rnd() * TAU, dials = [-1, 0, 1].map(k => pt(c.x + Math.cos(a) * k * 2.4, c.z - Math.sin(a) * k * 2.4)); return { groups, answer, dials, ry: R2(a), clear: [[c.x, c.z, 6, 4], ...all.map(p => [p.x, p.z, 2])], solid: [...dials.map(p => [p.x, p.z, 0.45]), ...all.map(p => [p.x, p.z, 0.45])] };
  },
  scale(c, o, rnd) {
    if (!flat(c, 6, 0.18)) return null;
    for (let t = 0; t < 3000; t++) { const w = Array.from({ length: o.n }, () => 1 + Math.floor(rnd() * 9)), use = pick(rnd, w.map((_, i) => i), Math.max(2, Math.ceil(o.n / 2))), target = use.reduce((n, i) => n + w[i], 0); let ways = 0; for (let b = 1; b < 1 << o.n; b++) ways += w.reduce((n, v, i) => n + (b >> i & 1 ? v : 0), 0) === target;
      if (ways <= 3 && target < 40 && !w.includes(target)) { const stones = circle(c, o.n, 6, rnd() * TAU).map((p, i) => ({ ...p, w: w[i] })); return { stones, target, answer: use, clear: [[c.x, c.z, 10, 7.5]], solid: [[c.x, c.z, 0.9]] }; } } return null;
  },
  star(c, o, rnd) {
    const w = o.w, s = 2.3; if (!flat(c, 8.5, 0.18)) return null; const field = pt(c.x, c.z + 2.4), n = w * 3, key = pick(rnd, Array.from({ length: n - 1 }, (_, i) => i + 1), o.n).sort((a, b) => a - b), turned = o.turn % 2, W = turned ? 3 : w, stones = board(field, W, turned ? w : 3, s), tell = { ...pt(c.x, c.z - 5.6), px: R1(c.x), pz: R1(c.z - 7.4), ry: R2(Math.PI) };
    // map[i]：石板の絵の i 番め（左上から右へ）の点が、地面のどの石か。石板の前（南）から北を見ると、左が +x・奥が +z。絵を右まわりに 90°×turn 回した並び。0 番の角が、高い石（目じるし）
    const map = Array.from({ length: n }, (_, i) => { const x = i % w, z = Math.floor(i / w); return [(2 - z) * w + (w - 1 - x), (w - 1 - x) * 3 + z, z * w + x, x * 3 + (2 - z)][o.turn]; });
    return { w, stones, map, key, tell, clear: [[c.x, c.z, 11, 8.5]], solid: [...stones.map(p => [p.x, p.z, 0.42]), [tell.x, tell.z, 0.75]] };
  },
};
// 光の通り道：左から row の行へ入り、鏡（0 は「／」、1 は「＼」）ではね返る。goal のマスに届けば true
function reach(m, v) { let x = 0, z = m.src, dx = 1, dz = 0; for (let k = 0; k < 200; k++) { if (x < 0 || x >= m.w || z < 0 || z >= m.w) return false; const i = z * m.w + x; if (i === m.goal) return true; const n = m.at.indexOf(i); if (n >= 0) [dx, dz] = v[n] ? [dz, dx] : [-dz, -dx]; x += dx; z += dz; } return false; }

// 初めの 3 つは、手で決めた場所
const FIXED = {
  relay: { x: 0, z: -548, bowls: [{ x: 30, z: -562 }, { x: 15, z: -522 }, { x: -22, z: -540 }, { x: -60, z: -560 }], time: 19 },
  snow: { x: 12, z: -178, mound: { x: 12, z: -178 }, dishes: [{ x: -30, z: -186, min: 0.74, max: 9, show: 0.85 }, { x: 76, z: -146, min: 0.38, max: 0.7, show: 0.54 }] },
  ring: { x: 400, z: 300, pillars: 1, stones: Array.from({ length: 9 }, (_, a) => ({ x: R2(400 + Math.sin(a / 9 * TAU) * 14), z: R2(300 + Math.cos(a / 9 * TAU) * 14) })), tell: { x: 352, z: 262, px: 349.9, pz: 260.1, ry: R2(Math.atan2(-2.1, -1.9)) }, seed: 4242 },
};
const parts = p => [p, ...(p.guard ? [p.guard] : []), ...['bowls', 'dishes', 'stones', 'plates', 'dials', 'ends'].flatMap(k => p[k] || []), ...(p.tell ? [p.tell] : []), ...(p.source ? [p.source] : []), ...(p.groups || []).flat(), ...(p.trails || []).flat()];
const out = [], BIG = ['relay', 'trail', 'snow', 'ring', 'count', 'plates'];
const order = LIST.map((_, i) => i).sort((a, b) => (LIST[b][4].fixed || 0) - (LIST[a][4].fixed || 0) || (BIG.indexOf(LIST[a][0]) + 99) % 99 - (BIG.indexOf(LIST[b][0]) + 99) % 99 || a - b);   // 場所をとるものから置く
for (const id of order) {
  const [kind, area, name, hint, o] = LIST[id], rnd = mulberry(id * 7919 + 11); let p = null, tries = 0;
  if (o.fixed) { p = { ...FIXED[kind] }; p.clear = kind === 'relay' ? p.bowls.map(b => [b.x, b.z, 3]) : kind === 'snow' ? [[p.x, p.z, 5], ...p.dishes.map(d => [d.x, d.z, 4, 2.2])] : [[p.tell.x, p.tell.z, 6, 4]]; p.solid = kind === 'relay' ? p.bowls.map(b => [b.x, b.z, 0.42]) : kind === 'ring' ? [[p.tell.x, p.tell.z, 0.75]] : []; if (o.len) p.len = o.len; }
  const t0 = performance.now(); while (!p) {
    if (++tries > 60000) throw new Error(`${id} ${name} を置く場所がない`); const wide = 90 + Math.min(1, tries / 6000) * 330, a = rnd() * TAU, d = Math.sqrt(rnd()) * wide, c = pt(REGIONS[area].x + Math.sin(a) * d, REGIONS[area].z + Math.cos(a) * d); if (!good(c, 0.3) || out.some(q => gap(q, c) < 24)) continue;
    const m = MAKE[kind](c, o, rnd); if (!m) continue; const q = { ...c, ...m };
    if (o.len) q.len = o.len;
    if (o.co && kind !== 'plates') { const r = Math.max(...parts(q).map(e => gap(q, e))); for (let t = 0; t < 60 && !q.guard; t++) { const g = from(c, rnd() * TAU, Math.min(r, 14) + 7 + rnd() * 5); if (good(g, 0.25) && way(c, g, 0.45) && parts(q).every(e => gap(e, g) > 5)) q.guard = g; } if (!q.guard) continue; q.clear.push([q.guard.x, q.guard.z, 3]); }
    if (parts(q).some(e => !LAND[id3(e)] || FIRES.some(f => gap(f, e) < 13) || out.some(k => k.parts.some(u => gap(u, e) < 15)))) continue; p = q;
  }
  // 部品がいる謎の台（浜に近い側の、はずれ）と、もらえる謎で部品が出る所
  for (const key of ['slot', 'drop']) if (CHAINS.some(c => c[key === 'slot' ? 1 : 0] === id)) { const big = Math.max(...parts(p).filter(e => gap(e, p) < 16).map(e => gap(p, e))), a0 = turn(p, FIRES[0]); for (let t = 0; t < 400 && !p[key]; t++) { const e = from(p, a0 + (t % 2 ? 1 : -1) * t * 0.05, big + 3 + rnd() * 3); if (good(e, 0.3) && LAND[id3(e)] && way(p, e, 0.5) && parts(p).every(q => gap(q, e) > 2.6)) p[key] = e; } if (!p[key]) throw new Error(`${name} の ${key} を置けない`); p.clear = [...p.clear, [p[key].x, p[key].z, 2.5]]; if (key === 'slot') p.solid = [...p.solid, [p.slot.x, p.slot.z, 0.4]]; }
  if (NIGHT.includes(id)) p.night = 1; const need = CHAINS.find(c => c[1] === id); if (need) p.needs = need[2];
  p.r = Math.ceil(Math.max(...parts(p).map(e => gap(p, e))) + 9); out.push({ id, kind, name, hint, ...(o.co && { co: 1 }), ...p, parts: parts(p) }); if (performance.now() - t0 > 1500) console.log(`  時間がかかった：${id} ${name}（${kind}）${tries} 回・${((performance.now() - t0) / 1000).toFixed(1)} 秒`);
}
out.sort((a, b) => a.id - b.id);
const items = [...TOOLS.map(([kind, name, f, a, d]) => ({ kind, name, ...from(FIRES[f], a, d) })), ...CHAINS.map(([a, b, name]) => ({ kind: 'part', name, ...out[a].drop, from: a, to: b }))], decor = [], rd = mulberry(4649);
for (let i = 0, t = 0; i < DECOR_N; t++) { if (t > 1e6) throw new Error('かざりを置けない'); const a = rd() * TAU, d = Math.sqrt(rd()) * HALF * 0.82, c = pt(Math.sin(a) * d, Math.cos(a) * d), kind = DECOR[i % DECOR.length]; if (!flat(c, 2, 0.24) || !LAND[id3(c)] || FIRES.some(f => gap(f, c) < 16) || decor.some(q => gap(q, c) < 70) || out.some(p => [...parts(p), p.slot, p.drop].some(e => e && gap(e, c) < 20))) continue; const g = { kind, ...c, ry: R2(rd() * TAU), seed: Math.floor(rd() * 9) }; if (kind === 'prints') { let q = c, h = g.ry; g.path = [c]; for (let k = 0; k < 9; k++) { h += (rd() - 0.5) * 0.9; const e = from(q, h, 4); if (!good(e, 0.3)) break; g.path.push(q = e); } if (g.path.length < 6) continue; } decor.push(g); i++; }
for (const p of out) delete p.parts;
fs.writeFileSync(new URL('../apps/gallery/adventure2-list.js', import.meta.url), `/* もふもふ冒険 2 の謎の一覧。tools/place-adventure2.mjs が書く（手で直さない）。id はセーブに残る番号 */\nexport const LIST = [\n${out.map(p => '  ' + JSON.stringify(p)).join(',\n')},\n];\n/* 持ち運ぶ道具：はじめの場所。part は、from の謎を解くと出てきて、to の謎にはめる */\nexport const ITEMS = [\n${items.map(p => '  ' + JSON.stringify(p)).join(',\n')},\n];\n/* 謎と関係のない仕掛け */\nexport const DECOR = [\n${decor.map(p => '  ' + JSON.stringify(p)).join(',\n')},\n];\n`);
console.log(`道具 ${items.length}・かざり ${decor.length}／謎 ${out.length} 個（2 人以上用 ${out.filter(p => p.co).length}）／` + REGIONS.map((g, i) => `${g.name} ${out.filter(p => REGIONS.reduce((a, b) => gap(a, p) < gap(b, p) ? a : b) === g).length}`).join('・'));
