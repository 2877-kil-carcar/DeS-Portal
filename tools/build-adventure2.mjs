// もふもふ冒険 2 の島を計算して、apps/gallery/adventure2-island.bin に書く（形・山の影・木と岩の場所・雪と岩の模様）。
// 島の形を変えたら動かし、adventure2.html の ISLAND の ?v= を上げる。使い方：node tools/build-adventure2.mjs
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { CELL, N, HALF, LAKE, CAMP, SUN, REGIONS, FIRES, hash, noise } from '../apps/gallery/adventure2-world.js';
import { LIST, STONES, LOGS, ITEMS, DECOR } from '../apps/gallery/adventure2-list.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const near = (x, z, p) => Math.hypot(x - p.x, z - p.z);
export function fbm(x, z, n, s, wrap = 0) { let v = 0, a = 0.5; for (let i = 0; i < n; i++) { v += noise(x, z, s + i, wrap) * a; x *= 2; z *= 2; wrap *= 2; a /= 2; } return v; }
const ridge = (x, z, n, s) => { let v = 0, a = 0.5, w = 1; for (let i = 0; i < n; i++) { const r = 1 - Math.abs(noise(x, z, s + i)); w = clamp(r * r * w * 1.6, 0, 1); v += w * a; x *= 2.03; z *= 2.03; a /= 2; } return v; };   // とがった尾根

const valley = z => -425 + 55 * Math.sin(z / 85);                                     // こおりの谷の、底のまん中の線
export function shape(x, z) {
  const r = Math.hypot(x, z) / HALF + 0.17 * fbm(x / 380, z / 380, 3, 1), land = smooth(0.95, 0.6, r);
  if (r > 1.12) return -16;
  const wx = x + 45 * noise(x / 240, z / 240, 11), wz = z + 45 * noise(x / 240, z / 240, 12);
  let h = mix(-16, 4, smooth(1.02, 0.86, r)) + land * (13 + 34 * fbm(wx / 330, wz / 330, 4, 20)) + land * (2.2 * noise(x / 46, z / 46, 30) + 0.5 * noise(x / 13, z / 13, 31));
  // しろがね山：まん中の峰と、東西にのびる尾根
  const m = smooth(350, 0, Math.hypot(wx - 10, (wz - 470) * 1.25)), m2 = smooth(230, 0, Math.hypot(wx - 230, wz - 520)), m3 = smooth(240, 0, Math.hypot(wx + 240, wz - 430));
  if (m + m2 + m3 > 0) { const k = ridge(wx / 210, wz / 210, 5, 40); h += m * 45 + Math.pow(m, 1.5) * 190 * k + m2 * 90 * k + m3 * 100 * k; }
  // こおりの谷：高い台地を、曲がりくねった谷が切りさく
  const plate = smooth(215, 120, Math.hypot(wx + 425, (wz - 110) * 0.8));
  if (plate) h = mix(h, 9 + (h - 9) * 0.25, plate) + plate * (48 + 26 * ridge(wx / 90, wz / 90, 4, 50)) * smooth(17, 42, Math.abs(x - valley(z)) + 5 * noise(x / 22, z / 22, 51));
  h += 34 * smooth(125, 45, near(x, z, REGIONS[6]) + 14 * noise(x / 40, z / 40, 52));  // みはりの岬
  h = mix(h, 40, smooth(150, 34, near(x, z, REGIONS[5])));                            // 石の輪の丘：てっぺんは平ら
  h = mix(h, 9.5, smooth(60, 14, near(x, z, CAMP)));                                  // 出発のたき火のまわり
  const d = near(x, z, LAKE) + 16 * noise(x / 60, z / 60, 53);
  h = mix(h, LAKE.y + 2.5, smooth(220, LAKE.r + 8, d)); return mix(h, LAKE.y, smooth(LAKE.r + 9, LAKE.r, d));   // かがみ湖：岸をならしてから、平らな氷にする
}

// 謎の盤や石の下を、まん中の高さで平らにならす（clear は [x, z, 木をよける半径, 平らにする半径]）。となりの盤のならしが入りこんで段差にならないよう、近い所ほど強く混ぜる
const SITES = [...[...LIST, ...STONES].flatMap(p => p.clear), ...LOGS.map(p => [p.x, p.z, 1.6]), ...ITEMS.map(p => [p.x, p.z, 2.5]), ...DECOR.flatMap(p => (p.path || [p]).map(q => [q.x, q.z, 2.5]))].map(([x, z, r, flat]) => ({ x, z, r, flat }));
const PADS = SITES.filter(s => s.flat).map(s => ({ ...s, y: shape(s.x, s.z) }));
function ground(x, z) {
  let keep = 1, sum = 0, all = 0, inside = null, deep = 0;
  for (const s of PADS) { const d = near(x, z, s) - s.flat; if (d >= 6) continue; if (d <= deep) { inside = s; deep = d; } const k = smooth(6, 0, d), g = k / (1 - k + 1e-9); keep *= 1 - k; sum += s.y * g; all += g; }
  return inside ? inside.y : all ? mix(sum / all, shape(x, z), keep) : shape(x, z);
}
function makeIsland() {
  const H = new Float32Array(N * N), map = new Uint8Array(N * N * 4), at = i => -HALF + i * CELL;
  for (let k = 0, n = 0; k < N; k++) for (let i = 0; i < N; i++, n++) H[n] = Math.round(ground(at(i), at(k)) * 100) / 100;
  // 高さは、描く三角形とまったく同じ面で読む：足が浮いたり、もぐったりしない
  const heightAt = (x, z) => {
    const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = Math.floor(u), k = Math.floor(v), fx = u - i, fz = v - k, n = k * N + i;
    return fx + fz < 1 ? H[n] + fx * (H[n + 1] - H[n]) + fz * (H[n + N] - H[n]) : H[n + N + 1] + (1 - fx) * (H[n + N] - H[n + N + 1]) + (1 - fz) * (H[n + 1] - H[n + N + 1]);
  };
  const normalAt = (x, z, e = 1) => { const a = heightAt(x - e, z) - heightAt(x + e, z), b = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; };
  const iceAt = (x, z) => near(x, z, LAKE) < LAKE.r + 24 && Math.abs(heightAt(x, z) - LAKE.y) < 0.02;

  /* 島の地図（1 マス 4 色）：R 日なた／G 氷／B まわりの暗さ／A 海の浅さ。山の影は、太陽のほうから 1 列ずつ「影の高さ」を送って求める（全部の列で 1 回ずつ見るだけ） */
  const top = new Float32Array(N * N), slope = SUN[2] / SUN[0], drop = SUN[1] / Math.hypot(SUN[0], SUN[2]) * CELL * Math.hypot(1, slope);
  for (let i = N - 1; i >= 0; i--) for (let k = 0; k < N; k++) {
    const n = k * N + i; let sh = -99;
    if (i < N - 1) { const v = clamp(k + slope, 0, N - 1.001), j = Math.floor(v), f = v - j; sh = mix(top[j * N + i + 1], top[(j + 1) * N + i + 1], f) - drop; }
    top[n] = Math.max(H[n], sh); map[n * 4] = 255 * (1 - smooth(0, 2.5, sh - H[n]));
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const n = k * N + i, a = Math.max(0, i - 6), b = Math.min(N - 1, i + 6), c = Math.max(0, k - 6) * N, d = Math.min(N - 1, k + 6) * N;
    map[n * 4 + 1] = iceAt(at(i), at(k)) ? 255 : 0;
    map[n * 4 + 2] = 255 * clamp(1 - ((H[k * N + a] + H[k * N + b] + H[c + i] + H[d + i]) / 4 - H[n]) * 0.07, 0.35, 1);
    map[n * 4 + 3] = 255 * clamp(1 + H[n] / 9, 0, 1);
  }

  // ── 置く物：x, y, z, 大きさ, 向き の順にならべる。 ──
  const shade = (x, z, r, dark) => {                                                 // 物の根元のまわりを、地図の上でも暗くする
    const ci = (x + HALF) / CELL, ck = (z + HALF) / CELL, q = r / CELL;
    for (let k = Math.max(0, Math.ceil(ck - q)); k <= Math.min(N - 1, ck + q); k++) for (let i = Math.max(0, Math.ceil(ci - q)); i <= Math.min(N - 1, ci + q); i++) map[(k * N + i) * 4 + 2] *= 1 - dark * Math.max(0, 1 - Math.hypot(i - ci, k - ck) / q);   // 四すみで 1 をこえると、255 からあふれて、雪に黒いしみが出る
  };
  const free = (x, z, r) => FIRES.every(f => near(x, z, f) > 6 + r) && near(x, z, CAMP) > 13 + r && SITES.every(s => near(x, z, s) > s.r + r) && REGIONS.every(g => near(x, z, g) > 9 + r) && near(x, z, REGIONS[5]) > 26 + r;
  const trees = [], rocks = [], stones = [];
  // 石の柱：場所ごとの目印。石の輪の丘は 9 本の輪、ほかは 2 本の門
  const stone = (x, z, h, w, ry) => { stones.push(x, heightAt(x, z) - 0.6, z, h, w, ry); shade(x, z, w * 2.2, 0.5); };
  for (const [j, g] of REGIONS.entries()) {
    if (j === 5) for (let a = 0; a < 9; a++) { const t = a / 9 * Math.PI * 2; stone(g.x + Math.sin(t) * 14, g.z + Math.cos(t) * 14, 4.2 + hash(a, 1, 60) * 2.4, 1.5 + hash(a, 2, 60) * 0.5, t); }
    else if (j) for (const s of [-1, 1]) stone(g.x + s * 2.6, g.z, 4.6 + hash(j, s, 61) * 1.4, 1.35, hash(j, s, 62) * 0.5);
  }
  for (let k = -115; k < 115; k++) for (let i = -115; i < 115; i++) {                 // 木：6.5m のマスに 1 本まで
    const x = (i + 0.15 + hash(i, k, 70) * 0.7) * 6.5, z = (k + 0.15 + hash(i, k, 71) * 0.7) * 6.5, h = heightAt(x, z);
    if (h < 4 || h > 92 + 25 * noise(x / 70, z / 70, 72) || !free(x, z, 1)) continue;
    const wood = smooth(300, 170, near(x, z, REGIONS[1])), p = clamp(fbm(x / 120, z / 120, 3, 73) * 2.6 - 0.2 + wood * 0.75, 0, 0.88) * smooth(118, 80, h);
    if (hash(i, k, 74) > p || normalAt(x, z, 2)[1] < 0.8 || near(x, z, LAKE) < LAKE.r + 26 || (Math.abs(x - valley(z)) < 20 && Math.abs(z - 110) < 230)) continue;
    const s = hash(i, k, 75) < 0.2 ? 0.35 + hash(i, k, 76) * 0.25 : 0.75 + hash(i, k, 76) * 0.7;
    trees.push(x, h - 0.15, z, s, hash(i, k, 77) * 6.283); shade(x, z, 2.2 + 2.6 * s, 0.42);
  }
  for (let k = -62; k < 62; k++) for (let i = -62; i < 62; i++) {                     // 岩：12m のマスに 1 つまで。急な所に多い
    const x = (i + hash(i, k, 80)) * 12, z = (k + hash(i, k, 81)) * 12, h = heightAt(x, z), ny = normalAt(x, z, 3)[1];
    if (h < 0.4 || ny < 0.6 || hash(i, k, 82) > 0.1 + 0.75 * smooth(0.96, 0.78, ny) + 0.35 * smooth(5, 1, h)) continue;
    const s = 0.35 + 2.4 * hash(i, k, 83) ** 3;
    if (!free(x, z, s) || iceAt(x, z) || near(x, z, LAKE) < LAKE.r + 12) continue;
    rocks.push(x, h - 0.28 * s, z, s, hash(i, k, 84) * 6.283); shade(x, z, s * 2.4, 0.45);
  }
  return { H, map, trees, rocks, stones };
}

// つなぎ目なしにくり返せる模様：赤と緑は面のかたむき、青は高さ、透明度は線（ひび）。at(u, v) は 0〜1 の場所から [高さ, 線] を返す
function tile(size, bumpy, at) {
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4); let lo = 9, hi = -9;
  for (let v = 0, n = 0; v < size; v++) for (let u = 0; u < size; u++, n++) { const [a, b] = at(u / size, v / size); h[n] = a; out[n * 4 + 3] = 255 * clamp(b, 0, 1); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  for (let v = 0, n = 0; v < size; v++) for (let u = 0; u < size; u++, n++) {
    const dx = h[v * size + (u + size - 1) % size] - h[v * size + (u + 1) % size], dy = h[((v + size - 1) % size) * size + u] - h[((v + 1) % size) * size + u], k = bumpy / Math.hypot(1, dx * bumpy, dy * bumpy);
    out[n * 4] = 127.5 + 127.5 * dx * k; out[n * 4 + 1] = 127.5 + 127.5 * dy * k; out[n * 4 + 2] = 255 * (h[n] - lo) / (hi - lo);
  }
  return out;
}
const crack = (u, v, n) => {                                                          // ひび：いちばん近い点と 2 番目に近い点の、ちょうど間の線
  const x = u * n, y = v * n, i = Math.floor(x), k = Math.floor(y); let a = 9, b = 9;
  for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const I = (i + p + n) % n, K = (k + q + n) % n, d = Math.hypot(i + p + hash(I, K, 90) - x, k + q + hash(I, K, 91) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
};

export function build() {
  const w = makeIsland(), cells = N * N, h = new Int16Array(cells), map = new Uint8Array(cells * 4), cm = n => Math.round(w.H[n] * 100);
  for (let n = 0; n < cells; n++) { h[n] = cm(n) - (n % N ? cm(n - 1) : 0); for (let c = 0; c < 4; c++) map[c * cells + n] = w.map[n * 4 + c] - (n % N ? w.map[n * 4 - 4 + c] : 0); }
  const snow = tile(256, 14, (u, v) => [fbm(u * 6, v * 6, 5, 100, 6) + 0.3 * noise(u * 6 + 0.4 * noise(u * 4, v * 4, 106, 4), v * 22, 105, 6, 22), 0]);
  const rock = tile(512, 26, (u, v) => { const c = crack(u, v, 7), k = crack(u, v, 19); return [0.8 * fbm(u * 5, v * 5, 6, 110, 5) - 0.35 * Math.abs(noise(u * 4 + 0.5 * noise(u * 6, v * 6, 118, 6), v * 7, 117, 4, 7)) + 0.07 * Math.min(0.35, c) + 0.05 * Math.min(0.3, k), 1 - c / 0.045]; });
  const lists = [w.trees, w.rocks, w.stones]; return Buffer.concat([h, map, snow, rock, new Uint32Array(lists.map(a => a.length)), ...lists.map(a => new Float32Array(a))].map(a => Buffer.from(a.buffer)));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const raw = build(), gz = gzipSync(raw, { level: 9 }); fs.writeFileSync(new URL('../apps/gallery/adventure2-island.bin', import.meta.url), gz); console.log(`${(raw.length / 1e6).toFixed(1)}MB → ${(gz.length / 1e6).toFixed(2)}MB`); }
