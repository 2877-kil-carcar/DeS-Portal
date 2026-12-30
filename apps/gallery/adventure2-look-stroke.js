/* もふもふ冒険 2：一筆の道（stroke）の見た目だけ。規則は adventure2-k-stroke.js。口の説明は tools/adv2/README.md
   雪のつもった敷石を、低い丸太がかこむ。歩いた石には青い氷がはって、光の線でつながる。跳びこえた所は、光の橋になる。
   見る石のある盤では、氷が壁になって立つ（たき火の熱をさえぎる）。丸太の切れ目から外へ出ると、雪の足あとが光る。宙の輪は、光の橋がくぐると、金色に光る。
   水は、となりが氷になるたびに、ふちから霜がのびて、3 方がそろうと白くこおる。丸太の橋は、わたり終わると水にしずみ、線だけが水の下で光る */
import { STEP, gridAt } from './adventure2-kit.js?v=5.00';
import { lit, plain } from './adventure2-scene.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';
import { S, ICE, field, at, around, door, turns, corner } from './adventure2-k-stroke.js?v=5.00';

const TOP = 0.055, HOPS = 5, ARC = 9, TALL = 0.6, PI = Math.PI, SIDE = STEP;
const clamp = v => Math.max(0, Math.min(1, v)), toward = (dt, speed) => 1 - Math.exp(-dt * speed);

// ── 絵と形（島で 1 度だけ作る）──
const canvas = (T, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; let n = 11; draw(c.getContext('2d'), () => (n = n * 16807 % 2147483647) / 2147483647);
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x;
};
const blot = (c, x, y, r, color) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const crack = (c, rnd, x, y, long, wide, color) => {
  let a = rnd() * 7; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < long; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 17; y += Math.sin(a) * 17;
    c.lineTo(x, y); } c.strokeStyle = color; c.lineWidth = wide; c.stroke();
};
// 敷石：まだらな石に、ひびと、ふちにたまった雪
function flag(c, rnd) {
  c.fillStyle = '#9aa1ad'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) { c.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '10,16,30'},${0.03 + rnd() * 0.08})`; c.beginPath();
    c.arc(rnd() * 256, rnd() * 256, rnd() ** 3 * 10 + 0.7, 0, 7); c.fill(); }
  for (let i = 0; i < 5; i++) crack(c, rnd, rnd() * 256, rnd() * 256, 7, 1.4, 'rgba(20,26,40,0.45)');
  for (let i = 0; i < 90; i++) { const a = rnd() * 256, b = rnd() ** 2 * 26, [x, y] = [[a, b], [a, 256 - b], [b, a], [256 - b, a]][i % 4];
    blot(c, x, y, 10 + rnd() * 18, 'rgba(240,246,255,0.5)'); }
  c.strokeStyle = 'rgba(30,38,56,0.55)'; c.lineWidth = 5; c.strokeRect(1, 1, 254, 254);
}
// 歩いた所にはる氷：ふちが白く、ひびが入って、まん中がすける
function frost(c, rnd) {
  c.fillStyle = 'rgba(38,112,200,0.74)'; c.beginPath(); c.roundRect(4, 4, 248, 248, 26); c.fill();
  for (let i = 0; i < 26; i++) { const a = rnd() * 256, b = rnd() * 16, [x, y] = [[a, b], [a, 256 - b], [b, a], [256 - b, a]][i % 4];
    blot(c, x, y, 18 + rnd() * 20, 'rgba(215,238,255,0.4)'); }
  for (let i = 0; i < 12; i++) crack(c, rnd, rnd() * 256, rnd() * 256, 5, 1 + rnd() * 1.8, 'rgba(240,250,255,0.65)');
  c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(6, 6, 244, 244, 30); c.fill();
}
// 氷の壁の面：青い氷に、ひびと、白いふち
function rime(c, rnd) {
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#a9dcf5'); g.addColorStop(1, '#3f8cc8'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { const a = rnd() * 256, b = rnd() * 14, [x, y] = [[a, b], [a, 256 - b], [b, a], [256 - b, a]][i % 4];
    blot(c, x, y, 16 + rnd() * 26, 'rgba(240,250,255,0.6)'); }
  for (let i = 0; i < 9; i++) crack(c, rnd, rnd() * 256, rnd() * 256, 6, 1 + rnd() * 2.4, 'rgba(245,252,255,0.6)');
}
// 右まわりの矢：下から上へまわりこむ 1 本の太い弧と、大きな矢じり。左まわりは、その裏返し（色が分からなくても、開いた所と矢じりの場所でちがいが分かる）
export function swirl(c, x, y, size, color, left) {
  c.save(); c.translate(x, y); c.scale(left ? -size / 100 : size / 100, size / 100); c.strokeStyle = c.fillStyle = color; c.lineWidth = 12; c.lineCap = 'round';
  c.beginPath(); c.arc(0, 0, 29, 2.2, 5.9); c.stroke(); c.translate(29 * Math.cos(6.1), 29 * Math.sin(6.1)); c.rotate(-0.1);
  c.beginPath(); c.moveTo(0, 30); c.lineTo(-23, -7); c.lineTo(23, -7); c.closePath(); c.fill(); c.restore();
}
const glowing = c => { c.fillStyle = '#fff'; for (let i = 0; i < 24; i++) { c.globalAlpha = 0.09; c.beginPath();
  c.roundRect(4 + i * 3.6, 4 + i * 3.6, 248 - i * 7.2, 248 - i * 7.2, 60 - i); c.fill(); } };
// 丸太：上がわに雪がのる（色は頂点に持つ）
function log(T) {
  const g = new T.CylinderGeometry(1, 1, 1, 18, 14).rotateZ(PI / 2), p = g.attributes.position, l = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), bump = 1 + 0.09 * Math.sin(x * 17 + z * 5) + (y > 0.3 ? 0.16 : 0); p.setXYZ(i, x, y * bump, z * bump);
    const end = Math.abs(p.getX(i)) > 0.49 && Math.hypot(y, z) < 0.5;
    l.push(...y > 0.72 + 0.4 * Math.sin(x * 9 + z * 2) ? [0.8, 0.85, 0.94] : end ? [0.55, 0.4, 0.25] : [0.3 + 0.08 * Math.sin(x * 40 + z * 9), 0.19, 0.12]);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(l, 3)); g.computeVertexNormals(); return g;
}
const shared = t => t.geo('stroke', () => {
  const T = t.THREE, map = canvas(T, flag),
    over = n => ({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  return {
    log: log(T), slab: new T.BoxGeometry(1, 1, 1, 1, 1, 1),
      stone: lit(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 0.85, emissive: 0x101a2c, emissiveMap: map })),
    bark: lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })),
      paint: lit(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 })),
    frost: lit(new T.MeshStandardMaterial({ map: canvas(T, frost), roughness: 0.12, emissive: 0x2a78c0, emissiveIntensity: 0.45, ...over(1) })),
    arrow: plain({ map: canvas(T, c => swirl(c, 128, 128, 250, '#fff')), side: T.DoubleSide, ...over(7) }),
      warm: plain({ map: canvas(T, glowing), blending: T.AdditiveBlending, ...over(5) }),
    ice: lit(new T.MeshStandardMaterial({ color: 0x9ad4ee, roughness: 0.06, transparent: true, opacity: 0.5, depthWrite: false })),
      marble: lit(new T.MeshStandardMaterial({ color: 0xf4f6fb, roughness: 0.3, emissive: 0x2a3448 })),
    wall: lit(new T.MeshStandardMaterial({ map: canvas(T, rime), roughness: 0.1, emissive: 0x2a78c0, emissiveIntensity: 0.28, transparent: true, opacity: 0.9 })),
    hoop: new T.TorusGeometry(0.52, 0.055, 10, 36), glint: new T.TorusGeometry(0.455, 0.022, 6, 36),
      iron: lit(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.75 })),
    foot: new T.CircleGeometry(1, 14).rotateX(-PI / 2), deep: lit(new T.MeshStandardMaterial({ color: 0x16304a, roughness: 0.04, metalness: 0.25 })),
  };
});

export default {
  build: (p, g, t, s) => {
    const { THREE: T, INK, many, mesh, mat, form, H, TAU } = t, own = shared(t), st = p.st[s], f = field(st), { w, h } = f.g, n = f.n, y0 = H(p.x, p.z),
      y = y0 + TOP;
    const all = f.floor.map((_, i) => i), spot = all.map(i => at(p, f, i)), of = re => all.filter(i => re.test(f.floor[i])), gate = i => f.gate[i], rings = st.ring || [],
      outer = st.outer || [], FEET = outer.length ? 128 : 64;
    const stones = of(/[1-4]/), fires = of(/F/), men = of(/W/), buds = of(/I/), marks = of(/[RL]/), beads = of(/o/), ends = of(/[SG]/), holes = of(/[#B]/), decks = of(/B/), hidden = /[FK]/.test((st.hide || []).join('')), PLANK = 6,
      soft = men.length + buds.length;
    const { col } = t, mix = col(0, 0, 0), white = col(2.3, 2.5, 2.7), violet = col(0.95, 1.05, 2.4), honey = col(2.2, 1.25, 0.4), trod = col(0.35, 1.1, 2.4),
      pale = col(1.16, 1.14, 1.1),
      dusk = col(0.4, 0.5, 0.74), amber = col(2.6, 1.35, 0.42), gold = col(3.6, 2.3, 0.9), off = col(0.06, 0.075, 0.1), bronze = col(0.55, 0.36, 0.2), hot = INK.hot;
    const orange = col(1, 0.34, 0.06), red = col(0.62, 0.05, 0.06), twig = col(0.13, 0.08, 0.05), navy = col(0.1, 0.12, 0.2), green = col(0.1, 0.3, 0.12),
      yolk = col(1, 0.75, 0.2);
    // 敷石（明るい石と暗い石が、かわるがわる）・丸太・氷・光の線・小さな灯り・記号・道の先の輪・外の足あと
    const tile = many(g, own.slab, own.stone, n + outer.length), wood = many(g, own.log, own.bark, 2 * (w + h) + fires.length * 4 + decks.length * PLANK),
      ice = many(g, form.top, own.frost, n, false);
    const line = many(g, form.box, mat.glow, n * 2 + 5, false), arc = !f.tall && many(g, form.lump, mat.glow, HOPS * ARC, false), berg = f.tall
      && many(g, own.slab, own.wall, n);
    const light = many(g, form.lump, mat.glow, beads.length + stones.length * 4 + ends.length * 4, false);
    const ink = t.signs(g, 1 + ends.length + stones.length * 5), tips = (f.turned ? [0, 1] : [0]).map(() => mesh(g, form.hoop(0.5, 0.045), mat.cold, 0, -99, 0, false)),
      foot = (st.gate || []).length > 1 && many(g, own.foot, mat.cold, FEET, false);
    // その盤にある物だけ：曲がる印・石・暗い水・石板・熱の光・雪だるまの体・顔と花・氷・しずく
    const arrow = marks.length + outer.length && many(g, form.top, own.arrow, marks.length + outer.length, false), hoop = rings.length && many(g, own.hoop, own.iron, rings.length),
      glint = rings.length && many(g, own.glint, mat.glow, rings.length, false);
    const rock = stones.length && many(g, form.block, mat.slate, stones.length);
    const pool = holes.length && many(g, own.slab, own.deep, holes.length, false), chill = holes.length && !f.tall && many(g, form.top, own.frost, holes.length * 4, false), slab = st.part && mesh(g, own.slab, own.marble, 0, -99, 0);
    const warm = (fires.length || hidden) && many(g, form.top, own.warm, n, false), ball = men.length && many(g, form.ball, mat.snow, men.length * 3);
    const bits = soft && many(g, form.lump, own.paint, men.length * 11 + buds.length * 9), drop = soft && many(g, form.lump, mat.glass, soft * 3, false);
    const cold = buds.length && many(g, form.block, own.ice, buds.length, false);

    // 外の矢は、盤の角の外の雪にうまった、平たい石にほってある
    const far = outer.map(([m], j) => { const c = corner(p, f, m), two = outer.filter(o => o[0] === m).length > 1 ? (j * 2 - 1) * 0.95 / Math.hypot(c.x - p.x, c.z - p.z) : 0,
      e = { x: c.x - (c.z - p.z) * two, z: c.z + (c.x - p.x) * two }, y = H(e.x, e.z); tile.put(n + j, e.x, y - 0.06, e.z, 1.5, 0.2, 1.5, 0.35 - j * 0.6); tile.tint(n + j, dusk); return { ...e, y: y + 0.045 }; });
    // 丸太：切れ目には置かない。はじめの床のほかの切れ目では、外にころがっている
    let logs = 0;
    for (const i of all) SIDE.forEach(([a, b], d) => {
      const open = gate(i) === d, far = open ? 1.05 : 0.6, slip = open ? 0.5 : 0; if (f.next[i][d] >= 0 || open && i === f.start) return;
      const e = gridAt(p, f.g, i % w + a * far + b * slip, Math.floor(i / w) + b * far + a * slip);
      wood.put(logs++, e.x, H(e.x, e.z) + 0.07, e.z, S * 0.97, 0.115, 0.115, (d > 1 ? 0 : PI / 2) + slip * 1.5);
    });
    for (const i of fires) {
      for (let k = 0; k < 4; k++) { const a = k * 1.7;
        wood.put(logs++, spot[i].x + Math.cos(a) * 0.1, y + 0.1 + k % 2 * 0.1, spot[i].z + Math.sin(a) * 0.1, 0.95, 0.085, 0.085, k * PI / 4 + 0.3); }
      t.fire(g, spot[i].x, y + 0.12, spot[i].z, 0.62).on = true;
    }

    // マスごとの、なめらかに動く値：grow 氷のはりぐあい／flash 通った時の光／glow 熱の光／got 玉が氷に入る／turn 印の角度／sink 石のしずみ／melt とけぐあい／dark はしの灯りの消え／rise 氷の壁の高さ／fell 橋のしずみ／firm 水のこおりぐあい／frost 水のふちの霜
    const [grow, flash, glow, got, turn, sink, melt, dark, rise, fell, firm] = Array.from({ length: 11 }, () => all.map(() => 0)), frost = holes.map(() => [0, 0, 0, 0]),
      slide = (l, i, to, k) => { l[i] += (to - l[i]) * k; return l[i]; };
    const stand = p.slot && { x: p.slot.x, z: p.slot.z, y: H(p.slot.x, p.slot.z) + 0.93, k: 0.46 }, spin = outer.map(() => 0), lit = rings.map(() => 0);
    let won = 0, first = true, home = -1, fly = 1, from = stand, walked = '', prints = [];
    return (v, q, time, dt) => {
      const step = new Array(n).fill(-1), bad = i => v.bad.includes(i), shake = Math.sin(time * 44) * 0.045, head = v.path.at(-1), way = turns(f, v),
        out = k => v.outs.some(o => o.k === k);
      v.path.forEach((i, k) => { step[i] = k; }); const high = i => rise[i] * TALL,
        jumps = v.path.map((i, k) => k > 0 && !out(k) && f.next[v.path[k - 1]].indexOf(i) < 0);   // jumps[k]：k 番めの床へは、跳んで来た
      won = v.done ? won + dt : 0; const wave = k => { const e = won - k * 0.035; return won && e > 0 ? Math.exp(-e * 3.2) : 0; };   // 解けた時：はじめからおわりへ、光が走る

      // ── 床・氷・光の線・熱 ──
      for (const i of all) {
        const { x, z } = spot[i], k = step[i], on = k >= 0, down = v.fallen.includes(i); if (on && !down && grow[i] < 0.05) flash[i] = 1; flash[i] *= 1 - toward(dt, 4.5);
        const G = slide(grow, i, +(on && !down || v.from.includes(i)), first ? 1 : toward(dt, on ? 11 : 16));
        if (!/[#B]/.test(f.floor[i])) {
          const c = (i % w + Math.floor(i / w)) % 2 ? dusk : pale; tile.put(i, x, y - 0.09 - G * 0.012, z, 1.62, 0.18, 1.62);
          tile.tint(i, bad(i) ? mix.copy(c).lerp(amber, 0.25 + 0.2 * Math.sin(time * 20)) : c);
        }
        if (warm) {                                                                   // 熱は、火の近くから順にひろがり、道ができると、すっと引く
          const d = v.warm?.[i] || 0, e = slide(glow, i, d && 1 - (d - 1) * 0.27, toward(dt, d ? 5 - d : 9)); if (e < 0.02) warm.hide(i);
          else { warm.put(i, x, y + 0.012, z, 1.7); warm.tint(i, mix.setRGB(1.25, 0.46, 0.1).multiplyScalar(e * (0.5 + 0.14 * Math.sin(time * 3.2 - d * 1.3))));
            }
        }
        if (berg) {                                                                   // 氷の壁：いる床と、1 つ前の床では、ひくい
          const e = slide(rise, i, +(on && (k < v.path.length - 2 || v.done)), first ? 1 : toward(dt, 8)); if (e < 0.02) berg.hide(i);
          else berg.put(i, x, y + (TALL * e - 0.08) / 2, z, ICE * 2, TALL * e, ICE * 2, 0.05 * (i % 3 - 1));
        }
        if (G < 0.02 && !down) { ice.hide(i); line.hide(i * 2); line.hide(i * 2 + 1); continue; }
        const next = on && !jumps[k + 1] && !out(k + 1) ? v.path[k + 1] : null, to = next != null ? spot[next] : null;   // 次の床まで、線をひく
        if (G < 0.02) ice.hide(i); else ice.put(i, x, y + 0.012, z, 0.78 + 0.78 * G); const wide = down ? 0.8 : G;   // しずんだ橋の上の線は、水の下で、うすく光る
        mix.copy(white).multiplyScalar((down ? 0.16 : 0.5 + flash[i] * 1.6 + wave(k) * 3) * wide); line.put(i * 2, x, y + 0.03 + high(i), z, 0.3 * wide, 0.034, 0.3 * wide, PI / 4); line.tint(i * 2, mix);
        if (!to) { line.hide(i * 2 + 1); continue; }
        line.put(i * 2 + 1, (x + to.x) / 2, y + 0.028 + Math.min(high(i), high(next)), (z + to.z) / 2, Math.abs(to.x - x) + 0.13, 0.03,
          Math.abs(to.z - z) + 0.13); line.tint(i * 2 + 1, mix);
      }
      // 水：となりが氷になった側から霜がのび、3 方がそろうと、白くこおる。橋：わたり終わると、丸太がばらけてしずむ
      holes.forEach((i, j) => {
        const { x, z } = spot[i], e = slide(firm, i, +v.ice.includes(i), first ? 1 : toward(dt, 5)); pool.put(j, x, y0 - 0.03 + e * 0.045, z, 1.66, 0.1, 1.66); pool.tint(j, mix.setRGB(1 + e * 58, 1 + e * 31, 1 + e * 19));
        if (chill) for (let d = 0; d < 4; d++) {
          const o = f.next[i][d], l = frost[j]; l[d] += (+(step[o] >= 0 && !v.fallen.includes(o) && v.slab !== i) - l[d]) * (first ? 1 : toward(dt, 6)); if (l[d] < 0.02) { chill.hide(j * 4 + d); continue; }
          const [a, b] = STEP[d], deep = (0.42 - e * 0.08) * l[d]; chill.put(j * 4 + d, x - a * (0.83 - deep / 2), y0 + 0.025 + e * 0.045 + d * 0.002, z - b * (0.83 - deep / 2), a ? deep : 1.5, 1, b ? deep : 1.5);
        }
      });
      decks.forEach((i, j) => {
        const e = slide(fell, i, +(v.fallen.includes(i) || v.slab === i), first ? 1 : toward(dt, 4)), { x, z } = spot[i];
        for (let k = 0; k < PLANK; k++) { const o = logs + j * PLANK + k, u = (k + 0.5) / PLANK - 0.5; if (e > 0.96) { wood.hide(o); continue; }
          wood.put(o, x + (k % 2 - 0.5) * e * 0.5, y0 + 0.05 - e * 0.5 * (1 + k % 3 * 0.4), z + u * 1.62 * (1 + e * 0.3), 1.56, 0.06, 0.125, (k % 2 ? 0.5 : -0.7) * e + (k * 7 % 5 - 2) * 0.015); }
      });
      for (let k = 0; k < 4; k++) {                                                   // 外へ出る床と、外から入った床からは、切れ目まで
        const o = v.outs[k >> 1], i = o && v.path[o.k - 1 + k % 2]; if (i == null) { line.hide(n * 2 + 1 + k); continue; } const { x, z } = spot[i], e = door(p, f, i, 0.56);
        line.put(n * 2 + 1 + k, (x + e.x) / 2, y + 0.028, (z + e.z) / 2, Math.abs(e.x - x) + 0.13, 0.03, Math.abs(e.z - z) + 0.13);
        line.tint(n * 2 + 1 + k, mix.copy(white).multiplyScalar(0.5 + flash[i] * 1.6 + wave(o.k) * 3));
      }
      if (arc) for (let h = 0, k = 1; h < HOPS; h++) {                                // 跳びこえた所：氷の上にかかる、光の橋
        while (k < v.path.length && !jumps[k]) k++; const a = spot[v.path[k - 1]], b = spot[v.path[k]];
        for (let d = 0; d < ARC; d++) {
          const e = (d + 0.5) / ARC, o = h * ARC + d; if (!b) { arc.hide(o); continue; } const up = Math.sin(e * PI) * 0.62, r = 0.1 + 0.06 * flash[v.path[k]];
          arc.put(o, a.x + (b.x - a.x) * e, y + 0.05 + up, a.z + (b.z - a.z) * e, r, r, r);
          arc.tint(o, mix.copy(white).multiplyScalar(0.5 + flash[v.path[k]] * 1.6 + wave(k) * 3 + 0.25 * Math.sin(time * 5 - e * 6)));
        }
        k++;
      }
      if (v.snap) {                                                                   // 切れた線：その向きへ、短く火花がちって消える
        const [a, b] = STEP[v.snap.d], e = (v.away ? 0.42 : 0.28) * S, long = S * (0.5 + 0.12 * Math.sin(time * 60)), { x, z } = spot[v.snap.i];
        line.put(n * 2, x - a * e, y + 0.06, z - b * e, a ? long : 0.1, 0.05, b ? long : 0.1); line.tint(n * 2, Math.sin(time * 47) > 0 ? hot : amber);
      } else line.hide(n * 2);
      // 青い輪：線の先。まだ歩き始めていない時は、歩き始められる床の全部に立つ
      const heads = v.from.length ? v.from : v.done || v.away || v.path.length > 1 && ends.includes(head) ? [] : [head];
      tips.forEach((tip, j) => {
        tip.visible = j < heads.length; if (!tip.visible) return; tip.position.set(spot[heads[j]].x, y + 0.05, spot[heads[j]].z);
        tip.scale.setScalar((v.rest ? 0.55 : 1 + 0.12 * Math.sin(time * 4)) * (heads[j] === f.goal ? 1.35 : 1)); tip.material = v.rest ? mat.warm : mat.cold;
      });
      const route = JSON.stringify([v.trips, v.path.length && v.trips.map(o => [v.path[o.k - 1], v.path[o.k]])]);
      if (route !== walked) { walked = route; prints = v.trips.map(o => around(p, f, v.path[o.k - 1], v.path[o.k], o.way)); }
      const steps = [...prints, ...v.away ? [v.trail || [0.8, 1.1].map(e => door(p, f, head, e))] : []].flatMap(l => l.map((e, i) => [e, l[i + 1] || l[i - 1], !!l[i + 1]]));
      for (let i = 0; foot && i < FEET; i++) {                                        // 外の雪の足あと
        const [e, o, on] = steps[i] || []; if (!e || !o) { foot.hide(i); continue; }
        const back = on ? 1 : -1, ry = Math.atan2((o.x - e.x) * back, (o.z - e.z) * back), side = i % 2 ? 0.16 : -0.16;
        foot.put(i, e.x + Math.cos(ry) * side, H(e.x, e.z) + 0.025, e.z - Math.sin(ry) * side, 0.13, 1, 0.22, ry);
        foot.tint(i, mix.copy(trod).multiplyScalar(0.8 + 0.4 * Math.sin(time * 4 - i * 0.6) + wave(4) * 3));
      }

      // ── はじめとおわりの印・玉・曲がる印 ──
      const s0 = spot[f.start]; let k = 0; ink.put(0, '人', s0.x, y + 0.02, s0.z, 1.05, 0, step[f.start] >= 0 && v.path.length > 1 ? INK.dim : INK.cold, true);
      const lamp = (x, up, z, a, b, c) => { light.put(k, x, y + up, z, a, b, a); light.tint(k++, c); };
      ends.forEach((i, j) => {
        const { x, z } = spot[i], e = 1 - 0.9 * slide(dark, i, +(v.dark && head === i), toward(dt, 9)), up = 0.1 + wave(v.path.length) * 0.5;
        if (i === f.start) ink.hide(1 + j); else ink.put(1 + j, '決め', x, y + 0.02, z, 1.25, 0,
          mix.copy(INK.warm).multiplyScalar(e * (0.55 + 0.12 * Math.sin(time * 2.4))), true); mix.copy(gold).multiplyScalar(e * 0.6);
        for (const a of [-0.68, 0.68]) for (const b of [-0.68, 0.68]) lamp(x + a, up, z + b, 0.04, 0.15, mix);
      });
      beads.forEach((i, j) => {                                                       // 玉：通ると、氷の中の小さな星になる。だめな時は、はねる
        const e = slide(got, i, +(step[i] >= 0), toward(dt, 10)), hop = bad(i) ? Math.abs(Math.sin(time * 9 + j)) * 0.55 : 0,
          size = 0.17 - e * 0.075 + wave(step[i]) * 0.08;
        lamp(spot[i].x, 0.09 + (1 - e) * (0.36 + 0.05 * Math.sin(time * 2 + i)) + hop + wave(step[i]) * 0.9 + flash[i] * 0.35, spot[i].z, size, size,
          bad(i) ? hot : mix.copy(amber).lerp(gold, e));
      });
      // 曲がる印（床と、外の石）：通った人が曲がった向きへ、いっしょに回る。だめな時は、矢の向きへ速く回る
      const swing = (j, l, i, m, went, wrong, e, glow) => {
        const left = m === 'L', to = { R: 1, L: -1 }[went] || 0; if (wrong) l[i] += dt * (left ? -9 : 9); else if (to) l[i] += dt * to * (0.7 + glow * 8);
        else l[i] -= Math.atan2(Math.sin(l[i]), Math.cos(l[i])) * toward(dt, 6);
        arrow.put(j, e.x, e.y, e.z, left ? -1.32 : 1.32, 1, 1.32, PI - l[i]); arrow.tint(j, wrong ? hot : mix.copy(left ? violet : honey).multiplyScalar(0.8 + glow * 2));
      };
      marks.forEach((i, j) => swing(j, turn, i, f.floor[i], way[i], bad(i), { ...spot[i], y: y + 0.024 }, wave(step[i])));
      v.outer.forEach((o, j) => swing(marks.length + j, spin, j, o.m, o.way, o.bad, far[j], wave(5)));
      v.ring.forEach((o, j) => {                                                      // 宙の輪：光の橋がくぐると、金色に光る。だめな時は、ぶるぶるふるえる
        const e = slide(lit, j, +o.on, toward(dt, 9)), up = y + 0.74 + 0.03 * Math.sin(time * 1.7 + j * 2),
          ry = (o.axis ? 0 : PI / 2) + (o.bad ? Math.sin(time * 40) * 0.12 : 0) + (v.done ? won * 2.4 * Math.exp(-won * 0.7) : 0), { x, z } = spot[o.i];
        hoop.put(j, x, up, z, 1, 1, 1, ry); hoop.tint(j, mix.copy(o.bad ? amber : bronze).lerp(gold, e * 0.35)); glint.put(j, x, up, z, 1, 1, 1, ry);
        glint.tint(j, o.bad ? hot : mix.copy(off).lerp(gold, 0.16 + e * (0.84 + wave(4) * 1.5)));
      });

      // ── 数の石：通った側のふちに、灯りがともる。石板をかぶせると、おされて、ゆっくりしずむ ──
      stones.forEach((i, j) => {
        const x = spot[i].x + (bad(i) ? shake : 0), { z } = spot[i],
          e = slide(sink, i, +(v.slab === i && fly >= 1), first ? 1 : toward(dt, v.slab === i ? 3.2 : 7)), y1 = y0 - e * 1.05, seen = e < 0.6,
          name = '点' + f.floor[i], no = 1 + ends.length + j * 5;
        const c = bad(i) ? hot : v.done ? INK.warm : INK.cold; rock.put(j, x, y1 - 0.12, z, 1.06, 0.86, 1.06, i * 1.3 % 0.2);
        if (seen) ink.put(no, name, x, y1 + 0.79, z, 1.2, 0, c, true); else ink.hide(no);
        for (let d = 0; d < 4; d++) {
          const a = d * PI / 2, o = f.next[i][d], on = step[o] >= 0 && !v.fallen.includes(o);
          if (seen) ink.put(no + 1 + d, name, x + Math.sin(a) * 0.535, y1 + 0.42, z + Math.cos(a) * 0.535, 0.6, a, c);
          else ink.hide(no + 1 + d);
          if (o < 0 || !seen) light.hide(k++); else lamp(x - SIDE[d][0] * 0.6, 0.07, z - SIDE[d][1] * 0.6, on ? 0.135 : 0.09, on ? 0.095 : 0.05,
            on ? bad(i) ? hot : gold : off);
        }
      });
      if (slab && v.slab != null) {                                                   // 白い石板：台の上 ⇔ 穴や石の上へ、弧をえがいて飛ぶ
        if (v.slab !== home) { home = v.slab; fly = first ? 1 : 0; from = slab.visible && !first ? { ...slab.position, k: slab.scale.x / 1.6 } : stand;
          } fly = Math.min(1, fly + dt / 0.45);
        const to = home >= 0 ? { ...spot[home], y: y - 0.07 + (stones.includes(home) ? (1 - sink[home]) * 0.82 : 0), k: 1 } : stand,
          e = fly * fly * (3 - 2 * fly), go = key => from[key] + (to[key] - from[key]) * e, size = 1.6 * go('k');
        slab.position.set(go('x'), go('y') + Math.sin(fly * PI) * 1.3, go('z')); slab.scale.set(size, 0.16, size); slab.rotation.y = (1 - e) * 2;
        slab.visible = home >= 0 || fly < 1;
      }

      // ── 雪だるまと、氷づけの花。熱がとどくと、とけてしずくが落ちる ──
      let b = 0, wet = 0; const piece = (x, y, z, a, h, c, color) => { bits.put(b, x, y, z, a, h, c); bits.tint(b++, color); };
      const drip = (i, tall, r, on) => {
        for (let d = 0; d < 3; d++) { const u = (time * 0.9 + d * 0.37) % 1, a = d * 2.3 + i;
          if (on) drop.put(wet++, spot[i].x + Math.sin(a) * r, y + tall * (1 - u * u), spot[i].z + Math.cos(a) * r, 0.022, 0.036, 0.022); else drop.hide(wet++);
          }
      };
      men.forEach((i, j) => {
        const wetNow = v.hot.includes(i), m = slide(melt, i, bad(i) ? 1 : wetNow ? 0.3 : 0, toward(dt, bad(i) ? 5 : 2.5)), tall = 1 - m * 0.55,
          wide = 1 + m * 0.32,
          lean = m * 0.12 * Math.sin(i);
        const joy = v.done ? Math.abs(Math.sin(won * 7)) * 0.32 * Math.exp(-won * 0.8) : 0, { z } = spot[i], x = spot[i].x + lean * 2,
          up = u => y + joy + u * tall;
        // 解けた時は、はねてよろこぶ
        [[0.32, 0.4], [0.86, 0.29], [1.27, 0.21]].forEach(([u, r], d) => ball.put(j * 3 + d, spot[i].x + lean * d, up(u), z, r * wide, r * (tall * 0.6 + 0.4), r * wide));
        for (const e of [-1, 1]) { piece(x + e * 0.075, up(1.32), z - 0.185, 0.026, 0.03, 0.02, off);
          piece(x + e * 0.42 * wide, up(0.98), z, 0.2, 0.018, 0.018, twig);
          }   // 顔は、入口のある南へ向ける
        for (const u of [0.78, 0.93]) piece(x, up(u), z - 0.285 * wide, 0.028, 0.028, 0.02, off); piece(x, up(1.265), z - 0.26, 0.028, 0.028, 0.1, orange);
        piece(x, up(1.06), z, 0.25 * wide, 0.06, 0.25 * wide, red); piece(x + 0.12, up(0.93), z - 0.27, 0.055, 0.14, 0.035, red);
        piece(x, up(1.5), z, 0.17, 0.1, 0.17, navy);
        piece(x, up(1.44), z, 0.24, 0.022, 0.24, navy);
        drip(i, 0.9, 0.36, wetNow);
      });
      buds.forEach((i, j) => {
        const wetNow = v.hot.includes(i), open = v.done ? clamp(won / 0.6) : 0, x = spot[i].x + (bad(i) ? shake : 0), { z } = spot[i],
          m = Math.max(slide(melt, i, wetNow ? 0.35 : 0, toward(dt, 2.5)), open);
        const wide = 1.02 * (1 - m * 0.3), r = 0.1 + 0.13 * open + melt[i] * 0.05, leaf = 0.07 + open * 0.06, top = y + 0.55 + open * 0.2;
        if (open > 0.97) cold.hide(j); else cold.put(j, x, y - 0.04, z, wide, 1.08 * (1 - m * 0.75 * (open || 0.4)), wide, 0.3);
        piece(x, y + 0.28, z, 0.02, 0.3 + open * 0.1, 0.02, green); for (const e of [-0.1, 0.1]) piece(x + e, y + 0.24, z, 0.1, 0.02, 0.045, green);
        piece(x, top + 0.02, z, 0.06 + open * 0.03, 0.06 + open * 0.03, 0.06 + open * 0.03, yolk);
        for (let d = 0; d < 5; d++) { const a = d * TAU / 5 + time * 0.2 * open;
          piece(x + Math.sin(a) * r, top, z + Math.cos(a) * r, leaf, 0.03, leaf, mix.setRGB(0.95, 0.32 + 0.1 * open, 0.5)); }
        drip(i, 0.8, 0.46, wetNow && !v.done);
      });
      first = false;
    };
  },
  // 見る石の絵：見えるままの向き。どちらが北かは、かかない。ずれた絵では、線が片方のふちで切れて、反対のふちからつづく
  sketch: (c, v, w) => {
    const o = v.wall; if (!o) return; const a = w * 0.88 / Math.max(v.w, v.h), x0 = (w - a * v.w) / 2, y0 = (w - a * v.h) / 2,
      mid = i => [x0 + (i % v.w + 0.5) * a, y0 + (Math.floor(i / v.w) + 0.5) * a];
    const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r * a, 0, 7); c.fill(); }, bad = i => o.bad.includes(i);
    o.marks.forEach((m, i) => {
      const [x, y] = mid(i), d = o.warm?.[i] || 0, paint = color => { c.fillStyle = color; c.fill(); }; c.beginPath();
      c.roundRect(x - a * 0.46, y - a * 0.46, a * 0.92, a * 0.92, a * 0.1);
      paint(d ? `rgba(255,${130 + d * 22},${30 + d * 22},${0.86 - d * 0.17})` : 'rgba(150,180,225,0.17)');
      if (/[1-4FWI]/.test(m)) paint(bad(i) ? 'rgba(200,90,40,0.9)' : 'rgba(96,108,130,0.95)');
      if (o.path.includes(i)) paint('rgba(90,180,255,0.4)');
    });
    c.save(); c.beginPath(); c.rect(x0, y0, a * v.w, a * v.h); c.clip(); c.strokeStyle = '#8fdcff'; c.lineWidth = a * 0.2; c.lineCap = 'round'; c.beginPath();
    o.steps.forEach(([d, n], k) => { const [x, y] = mid(o.path[k]), [X, Y] = mid(o.path[k + 1]), dx = STEP[d][0] * n * a,
      dy = STEP[d][1] * n * a; c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.moveTo(X - dx, Y - dy); c.lineTo(X, Y); });
    c.stroke(); c.restore(); dot(...mid(o.path.at(-1)), 0.2, '#d8f4ff');
    if (o.fox?.at < 0) { const [x, y] = mid(o.fox.from); for (let k = 0; k < 4; k++) dot(x + Math.sin(k * 2.2) * a * 0.09, y - a * (0.1 + k * 0.11), 0.06 + k * 0.022, `rgba(214,220,236,${0.75 - k * 0.15})`); }   // 消えた所のけむり
    const SIGN = { S: ['人', '#9fe0ff'], G: ['決め', '#ffcf6b'], F: ['火', '#ffb347'] };
    o.marks.forEach((m, i) => {
      const [x, y] = mid(i);
      if (m === 'K') {                                                                // きつね火：来たほうへ、光のすじをひく
        const [X, Y] = mid(o.fox.from); for (const e of [0.75, 0.5, 0.25]) if (o.fox.from !== i) dot(x + (X - x) * e, y + (Y - y) * e, 0.06 + (1 - e) * 0.07, `rgba(226,176,255,${1 - e})`); icon(c, '火', x, y, a * 0.82, '#e2b0ff');
      }
      if (SIGN[m]) icon(c, SIGN[m][0], x, y, a * 0.82, SIGN[m][1]);
      if (+m) {                                                                       // 数の石：線が通った側のふちに、灯りがともる（床の石と同じ）
        icon(c, '点' + m, x, y, a * 0.85, bad(i) ? '#ffb070' : '#f2f7ff'); const on = o.lit.find(e => e[0] === i)[1];
        STEP.forEach(([p, q], d) => dot(x + p * a * 0.42, y + q * a * 0.42, on.includes(d) ? 0.11 : 0.06, on.includes(d) ? '#ffd87a' : '#26303f'));
      }
      if (m === 'o') { dot(x, y, 0.24, '#fff3cf'); dot(x, y, 0.19, bad(i) ? '#ff8a3c' : '#ffc860');
        } if (m === 'R' || m === 'L') swirl(c, x, y, a * 0.92, m === 'L' ? '#a9c4ff' : '#ffc46b', m === 'L');
      if (m === 'W') {
        const color = o.hot.includes(i) ? '#ffd2b0' : '#ffffff'; dot(x, y + 0.16 * a, 0.24, color); dot(x, y - 0.17 * a, 0.17, color); c.fillStyle = '#c0323a';
        c.fillRect(x - a * 0.17, y - a * 0.07, a * 0.34, a * 0.08);
        for (const e of [-0.06, 0.06]) dot(x + e * a, y - a * 0.2, 0.03, '#20242c');
      }
      if (m === 'I') {                                                                // 凍っている間は、白い氷の中のうすい花。熱がとどくと、氷がうすくなって、花が赤く見える。線が上を通ると、まっ白に厚く凍る
        const hot = o.hot.includes(i), iced = o.path.includes(i), e = a * (hot ? 0.23 : iced ? 0.42 : 0.3);
        c.fillStyle = hot ? 'rgba(150,215,245,0.18)' : iced ? 'rgba(225,243,255,0.96)' : 'rgba(190,228,250,0.75)';
        c.fillRect(x - e, y - e, e * 2, e * 2);
        c.strokeStyle = bad(i) ? '#ff8a3c' : hot ? 'rgba(191,234,255,0.6)' : '#ffffff'; c.lineWidth = a * (hot ? 0.035 : 0.07);
        c.strokeRect(x - e, y - e, e * 2, e * 2);
        for (let k = 0; k < 5; k++) dot(x + Math.sin(k * 1.257) * a * 0.1, y - Math.cos(k * 1.257) * a * 0.1, hot ? 0.09 : 0.07, hot ? '#ff7fa6' : '#a893b8');
      }
      if (o.hot.includes(i)) for (const e of [-0.16, 0.02, 0.2]) dot(x + e * a, y + a * (0.36 + e % 0.05), 0.045, '#8fdcff');   // しずく
    });
  },
};
