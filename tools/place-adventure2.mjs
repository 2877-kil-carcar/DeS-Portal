// もふもふ冒険 2 の「場所」を全部決めて apps/gallery/adventure2-list.js に書く。盤の中身は作らない（中身は tools/adv2/<種類>.mjs → adventure2-b-<種類>.js）。
// 番号（id）はセーブに残るので、並べかえない・消さない。まん中 x, z も、下の表の値のまま動かさない。
// 使い方：node tools/place-adventure2.mjs && node tools/build-adventure2.mjs && node tools/test-adventure2.mjs
import fs from 'node:fs';
import { shape as exact } from './build-adventure2.mjs';
import { FIRES, REGIONS, LAKE, HALF } from '../apps/gallery/adventure2-world.js';
import relay from '../apps/gallery/adventure2-b-relay.js';

// [種類, 地域（REGIONS の番号。-1 は島全体）, 名前, 難しさ 1〜5, 段の数, 2 人用か, x, z]。ならびが id
const LIST = [
  ['relay', 0, '四つの火皿', 1, 3, 0, 0, -548], ['snow', 2, '氷の池の雪玉', 2, 4, 0, 12, -178],
  ['ring', 5, '石の輪の合図', 5, 4, 0, 400, 300], ['relay', 1, '森の灯り道', 2, 4, 0, 389.7, -93.5],
  ['relay', 5, '丘の送り火', 4, 3, 0, 335.7, 251.2], ['relay', 4, '谷の火はこび', 3, 3, 1, -367.3, 167.8],
  ['relay', 6, '岬ののろし', 4, 4, 1, -420.5, -305.5], ['snow', 0, '雪玉の庭', 1, 4, 0, 78.1, -570.9],
  ['snow', 5, '残り火の雪玉', 4, 4, 0, 376.4, 227.2], ['snow', 1, '森の雪玉', 3, 4, 0, 357.4, -202.3],
  ['snow', 6, 'ふたりの雪玉', 4, 4, 1, -277.6, -384.4], ['ring', 1, '森のひそひそ石', 3, 4, 0, 361, -241.2],
  ['ring', 6, '岬の合図', 4, 4, 0, -309.4, -468.7], ['ring', 2, '湖のことづて', 2, 4, 0, 64.3, -233.7],
  ['ring', 3, '山の長い合図', 4, 4, 1, -54.2, 202], ['plates', 0, '入れかわる門', 1, 5, 0, -87.2, -579.2],
  ['plates', 1, '四つ角の庭', 3, 4, 0, 293.8, -225.3], ['plates', 5, '丘の迷い庭', 5, 4, 0, 406.1, 236.5],
  ['plates', 2, '息をあわせて', 3, 4, 1, -31.1, -258.1], ['plates', 4, 'のこる人、行く人', 4, 4, 1, -377.6, 80],
  ['echo', 0, 'うたう石', 1, 4, 0, -65.3, -592], ['echo', 2, 'こだまの石', 2, 4, 0, -10.3, -201.8],
  ['echo', 1, '雪の子守歌', 3, 4, 0, 383.6, -218.2], ['echo', 3, '山のこだま', 4, 4, 1, -29.8, 290.9],
  ['echo', 6, 'ふたりの歌', 5, 4, 1, -393.7, -329.3], ['mirror', 0, '光の道', 1, 4, 0, 16.2, -611.9],
  ['mirror', 5, 'はねかえる光', 3, 4, 0, 376.7, 269], ['mirror', 1, 'まよいの鏡', 4, 4, 0, 398.8, -146],
  ['mirror', 2, '朝日の鏡', 3, 4, 1, -42.4, -198.7], ['mirror', 3, '月の鏡', 5, 4, 1, -56, 168.2],
  ['tiles', 0, '光る床', 1, 4, 0, -4.7, -496.8], ['tiles', 2, 'かげのある箱', 2, 4, 0, 81.1, -258.4],
  ['tiles', 6, '雪にしずむ箱', 3, 4, 0, -392.9, -390.7], ['tiles', 4, 'まわる灯り', 4, 4, 1, -212.5, 174.9],
  ['tiles', 5, '雪の下の灯', 5, 4, 1, 351.5, 295.6], ['stroke', 0, '一筆の道', 1, 4, 0, -33.9, -579.7],
  ['stroke', 1, '雪ふみ', 2, 4, 0, 356, -146.7], ['stroke', 6, '一枚の石板', 3, 4, 0, -377, -348.8],
  ['stroke', 2, '雪だるまの庭', 3, 4, 1, 97.4, -234.3], ['stroke', 5, 'ひとふで山', 5, 4, 1, 367.7, 327],
  ['trail', 0, 'だれかの足あと', 1, 4, 0, -64.8, -620], ['trail', 1, 'きつねの宝', 2, 4, 0, 313.9, -197.2],
  ['trail', 2, '湖の足あと', 3, 4, 0, -77.4, -205.6], ['trail', 6, '岬の宝', 4, 4, 0, -250.8, -355.6],
  ['trail', 4, '消えた旅人', 5, 4, 0, -319.7, -83.3], ['count', 0, '数え石', 1, 4, 0, -25, -636.4],
  ['count', 1, '森の数あそび', 2, 4, 0, 292.7, -119.8], ['count', 5, '丘の暗号', 4, 4, 0, 434.8, 268],
  ['count', 2, '湖の番号', 3, 4, 1, 5.8, -277.5], ['count', 6, '岬の影絵', 4, 4, 1, -296.8, -273.2],
  ['scale', 0, 'のこす糸', 1, 4, 0, 69.3, -626], ['scale', 2, '重さくらべ', 2, 4, 0, 39.6, -303.4],
  ['scale', 4, '谷の天びん', 4, 4, 0, -196.8, 100.9], ['scale', 1, 'つりあう石', 3, 4, 1, 281.9, -180.8],
  ['scale', 5, 'ふたりの天びん', 5, 4, 1, 413.8, 334.7], ['star', 0, '石の星座', 1, 4, 0, 72.5, -599.2],
  ['star', 1, 'まわる星空', 3, 4, 0, 371, -180.6], ['star', 6, 'さかさの星', 4, 4, 0, -381.6, -489.5],
  ['star', 3, 'うつし石', 4, 3, 1, 93.1, 223.5], ['star', 4, 'ふたつの星', 5, 3, 1, -192.5, 160.9],
  ['grand', 2, '湖の箱庭', 5, 3, 0, 20, -60], ['grand', -1, '六つの鐘', 4, 4, 0, 0, 0],                 // 61・62 の場所は、かざりから決める
  ['grand', -1, '四つのランタン', 4, 2, 0, 0, 0], ['grand', -1, '島の名まえ', 5, 2, 0, -166, 656],
];
/* 盤の大きさ（m）。r：平らにして、木と岩をどける半径／rim：柱（南東）と、はじめからの石（南西）までの長さ／south：決め石までの長さ（まん中から南へ） */
const SIZE = {
  relay: { r: 40, rim: 3.4 }, snow: { r: 8, rim: 8.8 }, ring: { r: 9, rim: 9.7 }, plates: { r: 11.5, rim: 11.9 }, echo: { r: 6.5, rim: 7 },
    mirror: { r: 9.5, rim: 10.2 },
  tiles: { r: 7, rim: 5.9 }, stroke: { r: 7.5, rim: 8.2 }, count: { r: 8, rim: 8.4, south: 8.4 }, scale: { r: 6.5, rim: 7, south: 6.9 },
    star: { r: 10.5, rim: 11, south: 10.2 }, trail: { r: 18 },
};
// 種類の値とちがう所だけ
const REACH = {
  2: { r: 15, rim: 16.8 }, 5: { r: 60 }, 6: { r: 75 }, 40: { r: 18 }, 41: { r: 20 }, 42: { r: 23 }, 43: { r: 25 }, 44: { r: 27 },
  60: { r: 36, rim: 3.6 }, 61: { r: 3 }, 62: { r: 3 }, 63: { r: 6 }
};
// 見る石（mirror は、灯り台が見る石をかねるので、規則のファイルが決める）
const EYES = { 14: 'ab', 23: 'ab', 24: 'ab', 33: 'a', 34: 'a', 38: 'a', 39: 'a', 48: 'ab', 49: 'a', 53: 'ab', 54: 'ab', 58: 'ab', 59: 'ab' };
const HIDDEN = [33, 49];                                                          // 見る石を、盤から見えない所（尾根の向こう）に置きたい謎
// 運ぶ部品：[もらえる謎, いる謎, 名前, ねむり方（ice 氷づけ・mute だまっている・fog 曇っている）]。順番がセーブの番号（6〜15）
// MARKS：かけらと、その台にほる記号。名前は画面に出さないので、10 個とも、ちがう形にする
const MARKS = ['月', '魚', '山', '波', '渦', '目', '木', '星', '滴', '四角'];
const CHAINS = [
  [3, 27, '鏡のかけら', 'ice'], [15, 31, '床のかけら'], [20, 22, '歌うかけら', 'mute'], [40, 46, '鉄のかぎ', 'ice'], [41, 56, '星の石', 'mute'], [50, 12, '合図の石'],
  [35, 37, '白い石板'], [26, 17, '光る玉', 'fog'], [43, 57, '黒い星', 'ice', 'fog'], [47, 54, 'おもりの石']
];
// 前の版と同じ、部品の出る所（盤と重なる 26・35 と、動かした 41・43 は、下で決めなおす）
const DROPS = { 3: [387.6, -96.1], 15: [-70.5, -580.3], 20: [-55.8, -591], 40: [-47.2, -610.5], 50: [61.5, -621.4], 47: [427.9, 254.4] };
// はじめから置いてある道具：[種類, 名前, x, z]。順番がセーブの番号（0〜5 と 16〜19）
const TOOLS = [
  ['lantern', 'ランタン', 3.6, -582.1], ['lantern', 'ランタン', 353.7, -178.2], ['lantern', 'ランタン', -13.6, 321.4], ['lantern', 'ランタン', 402.1, 305.1],
  ['shovel', 'スコップ', -4.4, -582.7], ['shovel', 'スコップ', -372.8, 99.6]
];
// 謎と関係のない仕掛け：[種類, x, z, 向き, 記号の番号]。場所は前の版のまま（はじめの丸い床だけは、33 の輪の手がかりと思われたので、はなした）
const DECOR = [
  ['bell', -100.7, -375.7, 4.65, 5], ['totem', 326.9, 62.9, 3.33, 7], ['lamp', -379.3, -200.1, 2.31, 7], ['plate', -152, 200, 0.85, 5],
    ['prints', 189.1, -458.3, 1.2, 4], ['slab', 257.2, -166, 2.13, 5],
  ['bell', -14.9, -562.8, 6.04, 3], ['totem', 325.2, -450.1, 4.75, 3], ['lamp', -274.5, -414.6, 2.24, 1], ['plate', -488.3, -163.1, 0.43, 2],
    ['prints', 356.8, 212.7, 1.86, 5], ['slab', 337.8, -55.9, 0.4, 5],
  ['bell', -157.5, -199.2, 6.13, 6], ['totem', 82, -504.2, 3.76, 0], ['lamp', 605.6, -54.6, 4.76, 5], ['plate', 110, -335.6, 3.94, 4],
    ['prints', 191, 152.3, 5.86, 4], ['slab', -57.9, 322.4, 2.93, 4],
  ['bell', 167.9, -81.4, 3.64, 0], ['totem', -146.8, -46.3, 2.22, 0], ['lamp', 210, -218.2, 0.57, 8], ['plate', -201.6, -1.3, 2.86, 8],
    ['prints', 51.4, 117.5, 4.25, 2], ['slab', 378.4, -378, 2.12, 8],
  ['bell', 118.3, -174.8, 5.47, 6], ['totem', -273.7, -171.8, 1.35, 7], ['lamp', 418.3, 152.5, 1.64, 7], ['plate', 224.7, 243, 3.28, 0],
    ['prints', 306.9, -271.3, 3.54, 7], ['slab', 117.4, 150.8, 2.4, 3],
  ['bell', 275.4, -538.7, 0.24, 8], ['totem', 462, -338.6, 1.64, 7], ['lamp', 22, -371.6, 3.15, 0], ['plate', 194, -8.3, 0.91, 4],
    ['prints', 546.8, 173, 4.53, 8], ['slab', -536.8, -247.6, 0.18, 5],
];

const TAU = Math.PI * 2, R1 = v => Math.round(v * 10) / 10, R2 = v => Math.round(v * 100) / 100,
  pt = (x, z, more) => ({ x: R1(x), z: R1(z), ...more }), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// 角度は 0 が北、+ が西まわり（+x が西）
const from = (p, a, d, more) => pt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, more), SE = -Math.PI * 0.75, SW = Math.PI * 0.75, S = Math.PI;
const mulberry = s => () => {
  s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
// 地形の高さを 3m きざみの表にしておく（何百万回も読むので）
const G = 3, W = HALF * 2 / G + 1, T = new Float32Array(W * W);
for (let k = 0, n = 0; k < W; k++) for (let i = 0; i < W; i++, n++) T[n] = exact(i * G - HALF, k * G - HALF);
const shape = (x, z) => {
  const u = Math.max(0, Math.min(W - 1.001, (x + HALF) / G)), v = Math.max(0, Math.min(W - 1.001, (z + HALF) / G)), i = Math.floor(u),
    k = Math.floor(v), a = u - i, b = v - k, n = k * W + i;
  return (T[n] * (1 - a) + T[n + 1] * a) * (1 - b) + (T[n + W] * (1 - a) + T[n + W + 1] * a) * b;
};
const slope = (x, z, e = 2) => Math.hypot(shape(x + e, z) - shape(x - e, z), shape(x, z + e) - shape(x, z - e)) / (2 * e);
const good = (p, max = 0.3) => Math.hypot(p.x, p.z) < HALF * 0.86 && gap(p, LAKE) > LAKE.r + 14 && slope(p.x, p.z) < max && shape(p.x, p.z) > 3
  && shape(p.x, p.z) < 95;
const way = (a, b, max = 0.5) => {
  const n = Math.ceil(gap(a, b) / 2.5);
  for (let i = 1; i <= n; i++) if (!good({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }, max)) return false; return true;
};
// 浜のたき火から、歩いて行ける所
const LAND = new Uint8Array(W * W), id3 = p => Math.round((p.z + HALF) / G) * W + Math.round((p.x + HALF) / G);
{ const ok = n => {
  const i = n % W, k = Math.floor(n / W);
  return i > 1 && k > 1 && i < W - 2 && k < W - 2 && T[n] > 0.8 && Math.hypot(T[n + 1] - T[n - 1], T[n + W] - T[n - W]) < 0.62 * 2 * G;
}; let list = [id3(FIRES[0])]; LAND[list[0]] = 1;
  while (list.length) {
    const next = [];
    for (const n of list) for (const d of [1, -1, W, -W]) if (!LAND[n + d] && ok(n + d) && ok(n + d + 1) && ok(n + d - 1) && ok(n + d + W)
      && ok(n + d - W)) { LAND[n + d] = 1; next.push(n + d); }
    list = next;
  }
  }

// ふさがっている所 [x, z, 半径]。置くたびに足す。own の付いた物は、その謎の物どうしでは見ない（near で別に見る）
const taken = [], take = (p, r, own = -1) => {
  taken.push({ x: p.x, z: p.z, r, own }); return p;
}, clear = (p, r, own = -1) => taken.every(t => (own >= 0 && t.own === own) || gap(t, p) > t.r + r);
/* 目あての向き a・長さ d に、いちばん近い置ける所。test で、ほかの条件を足す */
function seek(c, a, [d0, d1], r, own, test = () => true, max = 0.22, what = '') {
  let best = null, cost = 1e9;
  for (let k = 0; k <= 60; k++) for (const s of k ? [1, -1] : [1]) for (let j = 0; j <= 8; j++) {
    const e = from(c, a + s * k * Math.PI / 60, d0 + (d1 - d0) * j / 8), u = k / 60 + j * 0.03;
    if (u < cost && LAND[id3(e)] && good(e, max) && clear(e, r, own) && test(e)) { best = e; cost = u; }
  }
  if (!best) throw new Error(`置く所がない：${what}`); return best;
}

// wall：石板（幅 2.9 m）
const LISTED = [], add = (p, x, z, r, flat) => p.clear.push(flat ? [R1(x), R1(z), r, flat] : [R1(x), R1(z), r]),
  solid = (p, e, r) => p.solid.push([e.x, e.z, r]),
  wall = (p, e, ry) => { for (const s of [-1, 1]) solid(p, from(e, ry + Math.PI / 2, s * 0.8), 0.68); };
const decor = DECOR.map(([kind, x, z, ry, seed]) => ({ kind, x, z, ry, seed }));
LIST.forEach(([kind, area, name, diff, of, co, x, z], id) => {
  const size = { ...SIZE[kind], ...REACH[id] },
    first = id === 61 ? decor.find(d => d.kind === 'bell') : id === 62 ? decor.find(d => d.kind === 'slab') : { x, z };
  LISTED.push({ id, kind, name, area, diff, of, ...(co && { co: 1 }), x: first.x, z: first.z, r: size.r, ...(kind === 'relay' || kind === 'grand' ? { open: 1 } : {}), ...(id === 2 && { pillars: 1 }), size, clear: [], solid: [] });
});
for (const p of LISTED) if (![2, 61, 62].includes(p.id)) take(p, p.kind === 'relay' ? 5 : p.id === 60 ? 40 : p.r, p.id);
// 後ろは、始める時に立つ所 for (const [j, g] of REGIONS.entries()) if (j && j !== 5) for (const s of [-1, 1]) take({ x: g.x + s * 2.6, z: g.z }, 1);
FIRES.forEach((f, j) => { take(f, 3.5, 200 + j); take({ x: f.x + 1.5, z: f.z - 3 }, 1.1); });
for (const t of TOOLS) take({ x: t[2], z: t[3] }, 1.45);

// 地域の石（id 64〜70）：たき火から 7〜10 m。丸太：たき火の横。スコップ：たき火 1・2・6 のそば（番号は道具の最後）
const STONES = FIRES.map((f, j) => {
  const c = seek(
    f, [1.7, 1.7, 1.7, -3, 1.7, 0, -1.7][j], [7, 10], 3.2, -1, e => LISTED.every(p => p.open || p.id === 2 || gap(p, e) > p.r + 9), 0.45,
    REGIONS[j].name + 'の石'
  );
  take(c, 4);
  return {
    id: 64 + j, kind: 'word', name: '地域の石', area: j, diff: 0, of: 1, ...c, r: 3.6, commit: { ...c }, clear: [[c.x, c.z, 5.5, 4.2]],
    solid: [[c.x, c.z, 0.42]]
  };
});
const LOGS = FIRES.map((f, j) => {
  const c = seek(f, 1.9, [2.5, 2.7], 0.8, 200 + j, undefined, 0.6, '丸太'); return take({ ...c, ry: R2(Math.atan2(f.x - c.x, f.z - c.z)) }, 0.8);
});
const SPADES = [1, 2, 6].map(j => {
  const c = seek(FIRES[j], Math.atan2(4, 3), [4.6, 5.6], 0.8, 200 + j, undefined, 0.3, 'スコップ'); take(c, 0.8); return ['shovel', 'スコップ', c.x, c.z];
});
take(LISTED[2], 15, 2);                                                               // 石の輪は、たき火をかこんでいる。輪の中の物を置いてから、ふさぐ

// 盤のふちに立つ物：柱・はじめからの石・決め石・台・部品の出る所・石板
for (const p of LISTED) {
  const { size, id, kind } = p, rim = size.rim ?? p.r + 1.4, own = [], put = (key, e, r = 0.42) => {
    own.push(e); if (r) solid(p, e, r); take(e, 1, id); p[key] = e; return e;
  }, apart = d => e => own.every(o => gap(o, e) > d);
  if (id === 61 || id === 62) continue; if (id === 63) { add(p, p.x, p.z, 9, 7); continue; }
  if (kind === 'relay') add(p, p.x, p.z, 5, 3); else if (kind === 'trail') add(p, p.x, p.z, p.r + 1.5); else if (id === 2) add(p, p.x, p.z, 18);
  else if (id !== 60) add(p, p.x, p.z, p.r + 3, p.r + 1.5);
  put('post', { ...from(p, SE, rim), ry: R2(S) });
  if (kind !== 'trail') put('reset', from(p, SW, rim)); if (size.south) put('commit', from(p, S, size.south)); if (id === 60) put('commit', from(p, S, rim));
  const slabs = [], slab = (e, ry) => {
    slabs.push({ key: String(slabs.length), x: e.x, z: e.z, ry: R2(ry), ...((f => ({ px: f.x, pz: f.z }))(from(e, ry, 2.1))) }); own.push(e);
    wall(p, e, ry); take(e, 2, id);
  };
  const board = (d, a = S - 0.4, ry = S) => { const e = from(p, a, d); slab(e, ry); if (kind === 'trail') add(p, e.x, e.z, 3.5, 2.6); else add(p, e.x, e.z, 3.5); };
  if (kind === 'trail') board(p.r + 2); if (id === 56) board(13.6); if (kind === 'scale') board(10, S - 1.35); if (kind === 'echo' && !p.co) board(7.2, 0);
  // 輪に背を向ける：裏へ回って読む
  if (kind === 'ring' && !p.co) for (let i = 0; i < 4; i++) {
    const e = seek(
      p, 0.5 + i * Math.PI / 2, id === 2 ? [23, 32] : [15, 24], 4.5, -1, e => way(p, e) && slabs.every(o => gap(o, e) > 13), 0.22,
      `${name(p)} 石板 ${i}`
    );
    slab(e, Math.atan2(e.x - p.x, e.z - p.z)); add(p, e.x, e.z, 4, 2.8);
  }
  if (slabs.length) p.slabs = slabs;
  const chain = CHAINS.find(c => c[1] === id), gift = CHAINS.some(c => c[0] === id);
  if (chain) { put('slot', seek(p, SE + 0.35, [rim, rim + 1.2], 1, id, apart(2.4), 0.35, `${name(p)} 台`), 0.4); p.slot.mark = MARKS[CHAINS.indexOf(chain)]; p.needs = chain[2]; }
  if (gift) {
    const [x, z] = DROPS[id] || [], old = x != null && pt(x, z),
      e = old && apart(1.8)(old) && (gap(old, p) > p.r + 0.8 || p.open) ? old : seek(
        p, SE - 0.4, [rim + 0.4, rim + 3], 1, id, apart(2), 0.35, `${name(p)} 部品`
      );
    take(e, 1, id); own.push(e); p.drop = e; add(p, e.x, e.z, 2.5); if (old && e !== old) console.log(`  ${name(p)}：部品の出る所を動かした`);
  }
}
function name(p) { return `${p.id} ${p.name}`; }
// 見る石 { key, x, z, ry, sx, sz }：立つ所と、その前の石板（盤と反対がわ。ry は石板の向き）。盤から 16〜40 m、2 つは 24 m 以上はなす
const far = ([a, b], id) => a.cost + b.cost + (id === 24 ? 0 : gap(a, b) * 0.05);      // 1 人の時は行き来するので、2 つの間も短いほどよい（24 は、近づけると岬ののろしの坂が変わり、火の秒が合わなくなる）
const height = (e, up) => shape(e.x, e.z) + up, blocked = (a, b) => {
  const A = height(a, 1.5), B = height(b, 1.2), n = Math.ceil(gap(a, b)); let top = -9;
  for (let i = 1; i < n; i++) top = Math.max(top, shape(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) - (A + (B - A) * i / n)); return top;
};
// 火の謎の皿や穴は、盤の外に散らばっている：見る石を、そこから 4.7 m（下の 5.5 − 0.8）の中に置かない
for (const p of LISTED) for (const st of relay[p.id] || []) for (const c of [...st.src, ...st.at, ...(st.hole || []), ...(st.wind?.wall || []), ...(st.rail?.path || []), st.pot, st.cold]) if (c) take({ x: p.x + c[0], z: p.z + c[1] }, -0.8);
for (const p of LISTED) if (EYES[p.id]) {
  const near0 = Math.max(16, p.r + 8), hide = HIDDEN.includes(p.id), list = []; p.eyes = [];
  for (let a = 0; a < 72; a++) for (let d = near0; d <= 40; d += 2) {
    const e = from(p, a / 72 * TAU, d);
    if (LAND[id3(e)] && good(e, 0.2) && clear(e, 5.5)
      && way(p, e, 0.5)) list.push({ ...e, a: a / 72 * TAU, cost: hide ? -Math.min(3, blocked(e, p)) - d / 40 : Math.abs(d - near0 - 4) / 10 + slope(e.x, e.z) * 3 });
  }
  list.sort((a, b) => a.cost - b.cost);
  const pair = EYES[p.id].length === 1 ? [list[0]]
    : list.flatMap((a, i) => list.slice(i + 1).filter(b => gap(a, b) > 26).map(b => [a, b])).reduce((s, t) => far(t, p.id) < far(s, p.id) ? t : s);
  if (!pair?.[0]) throw new Error(`見る石を置けない：${name(p)}`);
  pair.forEach((e, i) => {
    const s = from(e, e.a, 2.3), big = p.kind === 'echo';
    p.eyes.push({ key: 'ab'[i], x: e.x, z: e.z, ry: R2(Math.atan2(e.x - s.x, e.z - s.z)), sx: s.x, sz: s.z }); wall(p, s, e.a);
    add(p, e.x, e.z, big ? 7 : 5.5, big ? 5.5 : 4); take(e, 6, -1);
  });
  if (hide) console.log(`  ${name(p)}：見る石 ${pair.map(e => `${gap(e, p).toFixed(0)} m・地面が視線より ${blocked(e, p).toFixed(1)} m 高い`).join('／')}`);
}
// 足あと（かざり）：でたらめに曲がりながら 9 歩。謎の盤や石は通らない
const rd = mulberry(4649);
for (const d of decor) if (d.kind === 'prints') for (;;) {
  let q = pt(d.x, d.z), h = d.ry; d.path = [q];
  for (let k = 0; k < 9; k++) { h += (rd() - 0.5) * 0.9; const e = from(q, h, 4); if (!good(e, 0.3) || !clear(e, 3)) break; d.path.push(q = e); }
  if (d.path.length > 5) break; d.ry = R2(rd() * TAU);
}

// 44 番は、どのたき火のスコップからも遠い（歩いて 94 秒）ので、野原のふちにも 1 本。木と岩のない所（p.r + 1.5 まで）に置く
{ const p = LISTED[44], e = seek(p, SE + 0.2, [p.r + 1.15, p.r + 1.4], 0.8, 44, e => gap(e, p.post) > 2, 0.35, '44 のスコップ'); SPADES.push(['shovel', 'スコップ', e.x, e.z]); }
const items = [...TOOLS, ...CHAINS, ...SPADES].map(t => typeof t[0] === 'string' ? { kind: t[0], name: t[1], x: t[2], z: t[3] }
  : { kind: 'part', name: t[2], ...LISTED[t[0]].drop, from: t[0], to: t[1], mark: MARKS[CHAINS.indexOf(t)], ...(t[3] && { sleep: t.slice(3) }) });
for (const p of LISTED) delete p.size;
const lines = l => `[\n${l.map(p => '  ' + JSON.stringify(p)).join(',\n')},\n];\n`;
fs.writeFileSync(new URL('../apps/gallery/adventure2-list.js', import.meta.url), `/* もふもふ冒険 2 の場所の一覧。tools/place-adventure2.mjs が書く（手で直さない）。id はセーブに残る番号。単位は m、+x が西・+z が北、ry は 0 が北向き
   LIST  謎 0〜63：area 地域（-1 は島全体）／diff 難しさ／of 段の数／co 2 人用／r 盤の半径／open 盤がない（広い場所に散らばる）／post 柱／reset はじめからの石／commit 決め石
         slabs 石板 { key, x, z, ry, px, pz：読む人の立つ所 }／eyes 見る石 { key, x, z：立つ所, ry, sx, sz：石板 }／slot 台 { x, z, mark：ほった記号 }／drop 部品の出る所／needs いる部品
         clear 木や岩を置かない所 [x, z, 半径, 平らにする半径]／solid ぶつかる円 [x, z, 半径] */
export const LIST = ${lines(LISTED)}/* 地域の石 64〜70（浜・森・湖・山・谷・丘・岬） */\nexport const STONES = ${lines(STONES)}/* たき火の横の丸太 */\nexport const LOGS = ${lines(LOGS)}/* 持ち運ぶ道具：はじめの場所。part は、from の謎を解くと出てきて、to の謎にはめる。sleep は、ねむり方（ice 氷づけ・mute だまっている・fog 曇っている） */\nexport const ITEMS = ${lines(items)}/* 謎と関係のない仕掛け */\nexport const DECOR = ${lines(decor)}`);
console.log(`謎 ${LISTED.length}（2 人用 ${LISTED.filter(p => p.co).length}）・地域の石 ${STONES.length}・道具 ${items.length}・かざり ${decor.length}`);
