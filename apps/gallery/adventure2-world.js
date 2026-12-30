/* もふもふ冒険 2 の「島」：地形・木と岩の場所・坂を歩く動き。描画も通信も含まない（adventure2.html が描き、tools/test-adventure2.mjs がこのまま動かす）。
   島の形は tools/build-adventure2.mjs が前もって計算し、adventure2-island.bin に入れてある。どの端末も同じファイルを読むので、地形は通信しない。形を変えたら、作りなおす。
   向き：+z が北、+x が西（北を向いたときの左）。単位は m。
   shortcut: 地面は「場所ごとに高さ 1 つ」だけ。洞窟・橋・オーバーハングは作れない。要るときは、足場の箱（adventure-world.js）を重ねる */
import { R, GRAV, JUMP, SPEED } from './adventure-world.js?v=4.27';
import { LIST, STONES, LOGS, DECOR } from './adventure2-list.js?v=5.00';

export const SIZE = 1500, CELL = 2, N = SIZE / CELL + 1, HALF = SIZE / 2;
export const LAKE = { x: 20, z: -60, y: 9, r: 108 }, CAMP = { x: 0, z: -585 };
const S = [0.86, 0.36, 0.30], SL = Math.hypot(...S);
export const SUN = S.map(v => v / SL);                                                // 太陽のある向き（北西の低い空）
export const REGIONS = [
  { name: 'はじまりの浜', x: 0, z: -585 }, { name: 'ささやきの森', x: 350, z: -170 }, { name: 'かがみ湖', x: 20, z: -190 }, { name: 'しろがね山', x: -10, z: 330 },
  { name: 'こおりの谷', x: -372, z: 110 }, { name: '石の輪の丘', x: 400, z: 300 }, { name: 'みはりの岬', x: -390, z: -360 },
];

// たき火（1 つめは、はじめからついている）。謎の場所は adventure2-list.js（木や岩をよけ、地面をならすのは tools/build-adventure2.mjs）。段で変わる壁・玉・箱は、adventure2-quest.js がその場でぶつける
export const FIRES = REGIONS.map((g, j) => j === 0 ? { x: CAMP.x, z: CAMP.z } : j === 5 ? { x: g.x, z: g.z } : { x: g.x, z: g.z - 5.5 });

/* 昼と夜：昼 10 分 → 夕方 → 夜 5 分 → 朝。ms は、遊びはじめ（部屋では、部屋ができたとき）からの時間。0 が昼、1 が夜 */
const DAY = 600, DUSK = 75, NIGHT = 300; export const CYCLE = DAY + NIGHT + DUSK * 2;
export const nightAt = ms => { const t = (ms / 1000 % CYCLE + CYCLE) % CYCLE; return t < DAY ? 0 : t < DAY + DUSK ? smooth(0, 1, (t - DAY) / DUSK) : t < CYCLE - DUSK ? 1 : smooth(1, 0, (t - CYCLE + DUSK) / DUSK); };

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bits = (x, z, s) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
export const hash = (x, z, s) => bits(x, z, s) / 4294967296;                          // 0〜1
const GX = [1, -1, 0, 0, 0.7071, -0.7071, 0.7071, -0.7071], GZ = [0, 0, 1, -1, 0.7071, 0.7071, -0.7071, -0.7071];
// なめらかな凹凸（-1〜1 ほど）。wrap（縦だけ別なら wrapZ）を渡すと、その幅でくり返す（つなぎ目のない模様を作るとき）
export function noise(x, z, s, wrap = 0, wrapZ = wrap) {
  let i = Math.floor(x), k = Math.floor(z); const fx = x - i, fz = z - k, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  let I = i + 1, K = k + 1; if (wrap) { i = ((i % wrap) + wrap) % wrap; I = (i + 1) % wrap; k = ((k % wrapZ) + wrapZ) % wrapZ; K = (k + 1) % wrapZ; }
  const a = bits(i, k, s) & 7, b = bits(I, k, s) & 7, c = bits(i, K, s) & 7, d = bits(I, K, s) & 7;
  const n0 = GX[a] * fx + GZ[a] * fz, n1 = GX[b] * (fx - 1) + GZ[b] * fz, n2 = GX[c] * fx + GZ[c] * (fz - 1), n3 = GX[d] * (fx - 1) + GZ[d] * (fz - 1);
  const p = n0 + (n1 - n0) * u; return (p + (n2 + (n3 - n2) * u - p) * v) * 1.5;
}

const near = (x, z, p) => Math.hypot(x - p.x, z - p.z);
/* 島を開く：tools/build-adventure2.mjs が前もって計算したファイル adventure2-island.bin（gzip をほどいた中身）を読む。スマホでは、形も模様も計算しない。
   ならび：高さ（1cm きざみ。左どなりとの差）／地図の 4 色（1 色ずつ、左どなりとの差）／雪の模様／岩の模様／木・岩・石の数／木・岩・石 */
export function openIsland(buf) {
  const cells = N * N, H = new Float32Array(cells), map = new Uint8Array(cells * 4), dh = new Int16Array(buf, 0, cells); let o = cells * 2;
  for (let n = 0, v = 0; n < cells; n++) { v = n % N ? v + dh[n] : dh[n]; H[n] = v / 100; }
  for (let c = 0; c < 4; c++) { const d = new Uint8Array(buf, o, cells); o += cells; for (let n = 0, v = 0; n < cells; n++) { v = n % N ? v + d[n] & 255 : d[n]; map[n * 4 + c] = v; } }
  const snow = new Uint8Array(buf, o, 256 * 256 * 4), rock = new Uint8Array(buf, o += snow.length, 512 * 512 * 4); o += rock.length;
  const count = new Uint32Array(buf.slice(o, o + 12)); o += 12; const [trees, rocks, stones] = [...count].map(n => { const a = new Float32Array(buf.slice(o, o + n * 4)); o += n * 4; return a; });
  // 高さは、描く三角形とまったく同じ面で読む：足が浮いたり、もぐったりしない
  const heightAt = (x, z) => {
    const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = Math.floor(u), k = Math.floor(v), fx = u - i, fz = v - k, n = k * N + i;
    return fx + fz < 1 ? H[n] + fx * (H[n + 1] - H[n]) + fz * (H[n + N] - H[n]) : H[n + N + 1] + (1 - fx) * (H[n + N] - H[n + N + 1]) + (1 - fz) * (H[n + 1] - H[n + N + 1]);
  };
  const normalAt = (x, z, e = 1) => { const a = heightAt(x - e, z) - heightAt(x + e, z), b = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; };
  const iceAt = (x, z) => near(x, z, LAKE) < LAKE.r + 24 && Math.abs(heightAt(x, z) - LAKE.y) < 0.02;

  // ぶつかる円（x, z, 半径）を、8m のマスごとに分けておく
  const bump = new Map(), key = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
  const solid = (x, z, r) => { for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let k = Math.floor((z - r) / 8); k <= Math.floor((z + r) / 8); k++) { const q = i * 4096 + k; if (!bump.has(q)) bump.set(q, []); bump.get(q).push([x, z, r]); } };
  for (let n = 0; n < trees.length; n += 5) solid(trees[n], trees[n + 2], 0.12 + 0.2 * trees[n + 3]);
  for (let n = 0; n < rocks.length; n += 5) if (rocks[n + 3] > 0.5) solid(rocks[n], rocks[n + 2], rocks[n + 3] * 0.82);
  for (let n = 0; n < stones.length; n += 6) solid(stones[n], stones[n + 2], stones[n + 4] * 0.62);
  const none = [], hits = (x, z) => bump.get(key(x, z)) || none;
  for (const f of FIRES) solid(f.x, f.z, 0.8); for (const p of [...LIST, ...STONES]) for (const [x, z, r] of p.solid) solid(x, z, r); for (const l of LOGS) solid(l.x, l.z, 0.45); for (const d of DECOR) if (d.kind !== 'plate' && d.kind !== 'prints') solid(d.x, d.z, 0.5);
  // 謎の盤と野原の上か（草と、歩いた人の足あとを付けない）
  const boards = [...LIST.filter(p => !p.open), ...STONES], onBoard = (x, z) => boards.some(p => near(x, z, p) < p.r);
  return { H, map, snow, rock, heightAt, normalAt, iceAt, onBoard, hits, trees, rocks, stones };
}

/* キャラの動き：平らな所の歩きは、今の冒険と同じ速さ・同じ滑り出し。上り坂はゆっくり、下り坂は少し速い。
   STEEP より急な坂では踏んばれず、ずり落ちる（跳んでも登れない）。海は腰の深さまでしか入れない */
export const STEEP = 0.7;                                                             // 坂の法線の上向き成分。0.7 で約 45°
export function makePlayer(w, x = CAMP.x, z = CAMP.z - 5) {
  const p = { x, z, y: w.heightAt(x, z), ry: 0, vy: 0, hvx: 0, hvz: 0, grounded: true, slide: false, falling: false };
  p.jump = () => { if (p.grounded && !p.slide) { p.vy = JUMP; p.grounded = false; } };
  p.warp = (x, z) => Object.assign(p, { x, z, y: w.heightAt(x, z), vy: 0, hvx: 0, hvz: 0, grounded: true, slide: false });
  p.step = (dt, mx, mz) => {
    const len = Math.hypot(mx, mz), input = len > 0.05, n = w.normalAt(p.x, p.z), side = Math.hypot(n[0], n[2]) || 1, dx = n[0] / side, dz = n[2] / side;   // dx, dz：坂の下の向き
    p.slide = p.grounded && n[1] < STEEP;
    if (input) { let d = Math.atan2(mx, mz) - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); p.ry += d * Math.min(1, dt * 4.5); }
    const grade = p.grounded && input ? -(mx * dx + mz * dz) / len * side / n[1] : 0;  // 進む向きの上り坂（1m 進むと何 m 上がるか）
    const speed = SPEED * clamp(1 - grade * 0.55, 0.5, 1.2), ice = p.grounded && w.iceAt(p.x, p.z), ease = 1 - Math.exp(-dt * (p.slide ? 1.6 : ice ? (input ? 1.2 : 0.4) : input ? 4 : 5));
    const k = p.slide ? 0.25 : 1;
    p.hvx += ((input ? mx * speed * k : 0) + (p.slide ? dx * 6.5 : 0) - p.hvx) * ease; p.hvz += ((input ? mz * speed * k : 0) + (p.slide ? dz * 6.5 : 0) - p.hvz) * ease;
    // 跳んでいる間に急な坂へ当たったら、登る向きの勢いを消す（跳ねながら崖を登れない）
    if (n[1] < STEEP && p.y - w.heightAt(p.x, p.z) < 0.5) { const up = p.hvx * dx + p.hvz * dz; if (up < 0) { p.hvx -= dx * up; p.hvz -= dz * up; } }
    for (const axis of [0, 1]) { const nx = p.x + (axis ? 0 : p.hvx * dt), nz = p.z + (axis ? p.hvz * dt : 0); if (w.heightAt(nx, nz) > -0.65) { p.x = nx; p.z = nz; } }
    for (const [cx, cz, r] of w.hits(p.x, p.z)) {                                     // 木・岩・柱：円の外へ押し出す（こすりながら回りこめる）
      const ox = p.x - cx, oz = p.z - cz, d = Math.hypot(ox, oz), e = r + R; if (d < e) { p.x = cx + (d ? ox / d : 1) * e; p.z = cz + (d ? oz / d : 0) * e; }
    }
    const gy = w.heightAt(p.x, p.z);
    if (p.grounded && p.vy <= 0 && p.y - gy < 0.3 + Math.hypot(p.hvx, p.hvz) * dt * 2) p.y = gy;   // 下り坂で足が離れない
    else { p.vy -= GRAV * dt; p.y += p.vy * dt; p.grounded = p.y <= gy; if (p.grounded) { p.y = gy; p.vy = 0; } }
    p.falling = !p.grounded && p.vy < -8;
  };
  return p;
}
