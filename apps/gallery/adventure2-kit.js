/* もふもふ冒険 2 の盤の計算だけの小道具：マス目・まとめた数・ぶつかり・マスの物を押す動き。描画も通信も含まない。
   図は北が上、右が東（ワールドは +z が北、+x が西）。マスの番号は i = r * w + c。
   マス目 g = { w, h, s }：列の数・行の数・1 マスの長さ（m） */
import { R } from './adventure-world.js?v=4.27';

export const near = (a, b) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };   // 毎コマ何百回も呼ぶ（hypot は遅い）
export const STEP = [[1, 0], [-1, 0], [0, -1], [0, 1]], DIRS = ['東', '西', '北', '南'];   // 向き d = 0〜3 で動く [列, 行]
// 列 c・行 r のまん中（c と r は小数でもよい）／その場所のマス [c, r]（盤の外なら null）
export const gridAt = (p, g, c, r) => ({ x: p.x + ((g.w - 1) / 2 - c) * g.s, z: p.z + ((g.h - 1) / 2 - r) * g.s });
export const cellOf = (p, g, at) => {
  const c = Math.floor((p.x - at.x) / g.s + g.w / 2), r = Math.floor((p.z - at.z) / g.s + g.h / 2);
  return c >= 0 && c < g.w && r >= 0 && r < g.h ? [c, r] : null;
};
// 小さい数の列を、24 ビットずつの数にまとめる（1 つ bits ビット。2 ビットなら 12 個、3 ビットなら 8 個）／もどす（n 個）
export const pack = (list, bits) => {
  const per = Math.floor(24 / bits), out = new Array(Math.ceil(list.length / per)).fill(0);
  list.forEach((v, i) => { out[Math.floor(i / per)] += v * 2 ** (i % per * bits); }); return out;
};
export const unpack = (nums, bits, n) => {
  const per = Math.floor(24 / bits);
  return Array.from({ length: n }, (_, i) => Math.floor(nums[Math.floor(i / per)] / 2 ** (i % per * bits)) % 2 ** bits);
};

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/* 体 me を、壁の外へ押し出す（高さは見ない：跳んでも乗れない）。壁：円 [x, z, 半径] か、箱 { x0, z0, x1, z1 }。grow：せり上がる途中の太さ 0〜1（少しずつ押すので、はじき飛ばされない） */
export function keepOut(me, walls, grow = 1) {
  if (grow <= 0) return; const body = R * grow;
  for (let pass = 0; pass < 2; pass++) for (const b of walls) {                       // 2 回：となりの壁へ押し出された分も直す
    let cx, cz, e = body;
    if (Array.isArray(b)) { [cx, cz] = b; e += b[2] * grow; } else {
      const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, hx = Math.abs(b.x1 - b.x0) / 2 * grow, hz = Math.abs(b.z1 - b.z0) / 2 * grow,
        ox = me.x - mx, oz = me.z - mz;
      if (Math.abs(ox) < hx && Math.abs(oz) < hz) {
        if (hx - Math.abs(ox) < hz - Math.abs(oz)) me.x = mx + (ox < 0 ? -1 : 1) * (hx + body); else me.z = mz + (oz < 0 ? -1 : 1) * (hz + body); continue;
      }
      cx = clamp(me.x, mx - hx, mx + hx); cz = clamp(me.z, mz - hz, mz + hz);
    }
    const dx = me.x - cx, dz = me.z - cz, d = Math.hypot(dx, dz); if (d < e) { me.x = cx + (d ? dx / d : 1) * e; me.z = cz + (d ? dz / d : 0) * e; }
  }
}

/* マスの物（玉・箱）を押す：向かって 0.28 秒歩くと 1 マス。転がる 0.35 秒の間は、どれも押せない。quest.js が毎コマ呼ぶ（種類のファイルは push を書くだけ）。
   spec：{ g マス目, half ぶつかる半分の長さ（round なら半径）, round, cells: [[c, r] | null], go(i, d) → 押せるなら次の本体、だめなら null }
   p.slides[i] = { c, r：いまの場所（小数）, k：動きの進み 0〜1, d：動いた向き（まっすぐでなければ -1）, n：進んだマス, x, z }。1 つも動いていなければ k は全部 1
   p.lean = { i, d, k }：いま押している物・向きと、動きだすまでの進み 0〜1（押していなければ null）。返り値：押せたら { i, d, body } */
export const PUSH = { lean: 0.28, roll: 0.35, more: 0.11 };                            // more：氷などで 2 マス以上すべる時、1 マスごとに足す秒
export function pushStep(p, spec, me, dt, live, grow = 1) {
  const { g, half, round, cells, go } = spec, l = p.slides ||= cells.map(() => null); let busy = false;
  cells.forEach((to, i) => {
    if (!to) { l[i] = null; return; } let m = l[i]; if (!m) m = l[i] = { c: to[0], r: to[1], from: to, to, k: 1, d: -1, n: 0, sec: 1 };
    if (to[0] !== m.to[0] || to[1] !== m.to[1]) {
      const a = to[0] - m.to[0], b = to[1] - m.to[1]; m.from = [m.c, m.r]; m.to = to; m.k = 0; m.n = Math.max(Math.abs(a), Math.abs(b));
      m.d = a && b ? -1 : a > 0 ? 0 : a ? 1 : b < 0 ? 2 : 3; m.sec = PUSH.roll + PUSH.more * (m.d < 0 ? 0 : m.n - 1);
    }
    m.k = Math.min(1, m.k + dt / m.sec); const t = m.k * m.k * (3 - 2 * m.k); m.c = m.from[0] + (to[0] - m.from[0]) * t;
    m.r = m.from[1] + (to[1] - m.from[1]) * t; Object.assign(m, gridAt(p, g, m.c, m.r)); busy ||= m.k < 1;
  });
  // 押す向き：歩く向きにいちばん近い東西南北（40° までのずれはゆるす）。体が、その面のまん中あたりに当たっていること
  const v = Math.hypot(me.hvx, me.hvz), ew = Math.abs(me.hvx) > Math.abs(me.hvz), d = ew ? (me.hvx < 0 ? 0 : 1) : me.hvz > 0 ? 2 : 3,
    ux = -STEP[d][0], uz = -STEP[d][1];
  let hit = -1, side = 0;
  if (live && !busy && v > 0.8 && me.grounded && Math.abs(ew ? me.hvx : me.hvz) > v * 0.77) l.forEach((m, i) => {
    if (!m) return; const ox = m.x - me.x, oz = m.z - me.z, along = ox * ux + oz * uz, off = ew ? oz : ox;
    if (along > 0 && along < half + R + 0.12 && Math.abs(off) < half * 0.8 && (hit < 0 || Math.abs(off) < Math.abs(side))) { hit = i; side = off; }
  });
  let done = null;
  if (hit < 0) p.lean = null; else {
    const s = clamp(side, -0.9 * dt, 0.9 * dt); if (ew) me.z += s; else me.x += s;     // 少しずれて押しても、まん中へ寄って、続けて押せる
    p.leanT = p.lean?.i === hit && p.lean.d === d ? p.leanT + dt : 0; p.lean = { i: hit, d, k: Math.min(1, p.leanT / PUSH.lean) };
    if (p.leanT >= PUSH.lean) { p.leanT = 0; const body = go(hit, d); if (body) done = { i: hit, d, body }; }
  }
  keepOut(me, l.filter(Boolean).map(m => round ? [m.x, m.z, half] : { x0: m.x - half, z0: m.z - half, x1: m.x + half, z1: m.z + half }), grow);
  return done;
}
