// もふもふ冒険 2 の島を、描画なしで検査する：場所から場所へ歩いて行ける・急な坂は登れない・海へ落ちない・遅い端末のコマ数でも同じ。
// 使い方：node tools/test-adventure2.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from './build-adventure2.mjs';
import { openIsland, makePlayer, REGIONS, STEEP, HALF, LAKE, SUN, N } from '../apps/gallery/adventure2-world.js';

const raw = gunzipSync(fs.readFileSync(new URL('../apps/gallery/adventure2-island.bin', import.meta.url)));
assert(raw.equals(build()), '島のファイルが古い：node tools/build-adventure2.mjs で作りなおす');
const t0 = performance.now(), w = openIsland(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), ms = performance.now() - t0;
assert.deepEqual([w.H.length, w.map.length], [N * N, N * N * 4]);
assert(w.H.every(Number.isFinite));
let land = 0, steep = 0, max = 0;
for (let x = -HALF; x < HALF; x += 10) for (let z = -HALF; z < HALF; z += 10) if (w.heightAt(x, z) > 0) { land++; steep += w.normalAt(x, z)[1] < STEEP; max = Math.max(max, w.heightAt(x, z)); }
console.log(`島を開く時間 ${ms.toFixed(0)}ms／陸 ${(land / 1e4).toFixed(2)}km²／急な坂 ${(steep / land * 100).toFixed(1)}%／いちばん高い所 ${max.toFixed(0)}m／木 ${w.trees.length / 5}・岩 ${w.rocks.length / 5}`);
assert(land / 1e4 > 0.9, '陸が狭すぎる'); assert(w.trees.length / 5 > 2000); assert(Math.abs(Math.hypot(...SUN) - 1) < 1e-9);
for (const g of REGIONS) assert(w.heightAt(g.x, g.z) > 1 && w.normalAt(g.x, g.z)[1] > 0.8, `${g.name} が海か急な坂`);
for (let e = -HALF; e <= HALF; e += 10) for (const [x, z] of [[e, -HALF], [e, HALF], [-HALF, e], [HALF, e]]) assert(w.heightAt(x, z) < -5, '島のはしが海でない');

// 道を探す：10m のマスを、急でない所だけ通ってつなぐ（なければ、歩いて行けない場所がある）
const G = 10, W = 150, id = (i, k) => k * W + i, pos = v => -HALF + (v + 0.5) * G, ok = new Uint8Array(W * W);
for (let k = 0; k < W; k++) for (let i = 0; i < W; i++) { let good = w.heightAt(pos(i), pos(k)) > 0.5; for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) good &&= w.normalAt(pos(i) + a, pos(k) + b)[1] > 0.76; ok[id(i, k)] = good; }
const cell = v => Math.floor((v + HALF) / G);
function route(a, b) {
  const goal = id(cell(b.x), cell(b.z)), from = new Int32Array(W * W).fill(-1), start = id(cell(a.x), cell(a.z)); from[start] = start; let list = [start];
  while (list.length && from[goal] < 0) { const next = []; for (const c of list) for (const d of [1, -1, W, -W]) if ((ok[c + d] || c + d === goal) && from[c + d] < 0) { from[c + d] = c; next.push(c + d); } list = next; }
  if (from[goal] < 0) return null;
  const path = []; for (let c = goal; c !== start; c = from[c]) path.unshift({ x: pos(c % W), z: pos(Math.floor(c / W)) }); return path.concat(b);
}
for (const fps of [60, 20]) {
  const p = makePlayer(w); let at = REGIONS[0], total = 0; p.warp(at.x, at.z);
  for (const g of REGIONS.slice(1)) {
    const path = route(at, g); assert(path, `${at.name} → ${g.name} の道がない`);
    let t = 0, stuck = 0;
    for (const q of path) {
      let u = 0, turn = 0;
      while (Math.hypot(q.x - p.x, q.z - p.z) > (q === g ? 1.6 : 4) && u < 40) {
        const d = Math.hypot(q.x - p.x, q.z - p.z), ox = p.x, oz = p.z, s = Math.sin(turn), c = Math.cos(turn), mx = (q.x - p.x) / d, mz = (q.z - p.z) / d;
        p.step(1 / fps, mx * c + mz * s, mz * c - mx * s); u += 1 / fps;
        stuck = Math.hypot(p.x - ox, p.z - oz) < 0.4 / fps ? stuck + 1 / fps : 0; if (stuck > 0.5) { turn = turn ? -turn * 1.4 : 1; stuck = 0; } else if (turn && u % 1.5 < 1 / fps) turn = 0;   // 木に当たったら、よけて回りこむ
        assert(p.y >= w.heightAt(p.x, p.z) - 1e-3 && p.y > -0.7, '地面の下か海の中');
      }
      assert(u < 40, `${g.name} へ行く途中で止まった (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`); t += u;
    }
    total += t; if (fps === 60) console.log(`${at.name} → ${g.name}：歩いて ${(t / 60).toFixed(1)} 分`); at = g;
  }
  console.log(`${fps}fps：全部まわれた（${(total / 60).toFixed(0)} 分）`);
}
// 急な坂：下から向かって、歩いても跳びつづけても、登りきれない
let tried = 0;
for (let i = 0; i < 4000 && tried < 60; i++) {
  const x = (i * 37 % 1400) - 700, z = (i * 91 % 1400) - 700, n = w.normalAt(x, z); if (w.heightAt(x, z) < 6 || n[1] > 0.55) continue;
  const l = Math.hypot(n[0], n[2]), ux = -n[0] / l, uz = -n[2] / l; let high = true; for (let s = -4; s <= 6; s += 1) high &&= w.normalAt(x + ux * s, z + uz * s)[1] < 0.62;
  if (!high) continue; tried++;
  const p = makePlayer(w); p.warp(x, z); const y = p.y; for (let t = 0; t < 360; t++) { if (t % 20 === 0) p.jump(); p.step(1 / 60, ux, uz); }
  assert(p.y < y + 1.5, `急な坂を登れてしまう (${x}, ${z}) +${(p.y - y).toFixed(1)}m`);
}
assert(tried > 5, '急な坂が見つからない');
// 海へは、腰の深さまでしか入れない（四方へ歩きつづける）
for (let a = 0; a < 16; a++) { const p = makePlayer(w); for (let t = 0; t < 60 * 90; t++) p.step(1 / 30, Math.sin(a / 8 * Math.PI) , Math.cos(a / 8 * Math.PI)); assert(p.y > -0.7 && Math.hypot(p.x, p.z) < HALF * 1.1); }
// 氷の上はすべる
const s = makePlayer(w); s.warp(LAKE.x, LAKE.z); assert(w.iceAt(s.x, s.z)); for (let t = 0; t < 120; t++) s.step(1 / 60, 1, 0); const x0 = s.x; for (let t = 0; t < 60; t++) s.step(1 / 60, 0, 0); assert(s.x - x0 > 0.8, '氷ですべらない');
console.log(`急な坂 ${tried} か所・海・氷：ok`);
