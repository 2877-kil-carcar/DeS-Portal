/* もふもふ冒険 2：星石（star）の見た目だけ。規則は adventure2-k-star.js。口の説明は tools/adv2/README.md
   石の床（囲みごとに、少し色のちがう石。光がかかると、あたたかい色）・囲みの線（床のすき間を走る光）と、囲みごとの小さい玉（星がちょうど 1 つ立つと、ともる）
   高い石と雪のふた・星と、走る光・まわりの明かり・×の印・黒い星と 4 つの面・星の石と、空の中心の輪・空の絵の丸い印・ふちの石・空をまわす鉄の輪 */
import { S, cell, crank, spin, dots } from './adventure2-k-star.js?v=5.00';
import { STEP } from './adventure2-kit.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';

const UP = 1.05, TURN = 0.75;                                                         // 高い石の高さ（m）・空が 1 回まわる秒
// 床の石の色（となりの囲みとは、かならずちがう）・線の色 [赤, 緑, 青]：0 決まった色のない線・b その 2 枚め（むらさき）・1 赤・3 青。星の色は、1 色の盤だけ 0
const STONE = [[0.72, 0.84, 1.2], [1.12, 0.92, 0.78], [0.5, 0.56, 0.78], [0.78, 1.06, 0.98], [1.02, 0.78, 1.06]];
const LINE = { 0: [0.5, 1.12, 1.95], b: [1.75, 0.8, 2.3], 1: [2.9, 0.2, 0.16], 3: [0.42, 1.15, 4.2] }, RED = [4.6, 0.85, 0.5];
const STAR = { 0: [4.4, 2.5, 0.85], 1: [3.8, 0.24, 0.2], 3: [0.4, 1.3, 5] };

const nums = rows => [...rows].map(c => c === '.' ? -1 : c.charCodeAt(0) - 97);
// 囲みの境の線 [列 のまん中から, 行 のまん中から, 横向きか, かこむ番号 2 つ]。of はマスごとの番号（-1 はない）
const borders = (w, h, of) => {
  const at = (c, r) => c < 0 || r < 0 || c >= w || r >= h ? -1 : of[r * w + c], l = [];
  for (let r = 0; r <= h; r++) for (let c = 0; c <= w; c++) {
    const o = at(c, r), u = at(c, r - 1), k = at(c - 1, r); if (c < w && o !== u) l.push([c, r - 0.5, 1, o, u]);
      if (r < h && o !== k) l.push([c - 0.5, r, 0, o, k]);
  }
  return l;
};
// となりどうしがちがう色になるように、囲みに 0〜4 をふる
const dye = (w, h, of) => {
  const near = {}, out = {};
  of.forEach((o, i) => {
    if (o < 0) return; near[o] ||= new Set();
    for (const [dx, dy] of STEP) {
      const c = i % w + dx, r = Math.floor(i / w) + dy, e = c < 0 || r < 0 || c >= w || r >= h ? -1 : of[r * w + c]; if (e >= 0 && e !== o) near[o].add(e);
    }
  });
  for (const o of Object.keys(near).sort((a, b) => near[b].size - near[a].size)) { let k = 0; while ([...near[o]].some(e => out[e] === k)) k++; out[o] = k % 5;
    }
  return out;
};
// 囲みごとの、玉を置くマス：物の立っていない、北西のほうのマス
const seat = (of, full) => { const l = {}; of.forEach((o, i) => { if (o >= 0 && (l[o] == null || full.includes(l[o]) && !full.includes(i))) l[o] = i; });
  return l; };
// まん中のふくらんだ星。n 本の角。少しかたむけてあるので、回るとゆらゆらする
const starShape = (T, n, inner) => {
  const v = [], rim = Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, r = i % 2 ? inner : 1; return [Math.sin(a) * r, 0, Math.cos(a) * r];
    });
  rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length]; v.push(0, 0.3, 0, ...a, ...b, 0, -0.3, 0, ...b, ...a); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.rotateX(0.26); g.computeVertexNormals(); return g;
};
// 走る光と、まわりの明かり。帯は uv.y のほうへうすれ、丸は、ふちでうすれる
const shine = (T, round) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec2 vU; varying vec3 vC; void main(){ vU=uv; vC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vU; varying vec3 vC; uniform float uTime; void main(){ ${round ? 'float d=length(vU-.5)*2.; float a=smoothstep(1.,.15,d)*.3;'
    : 'float x=abs(vU.x-.5)*2.; float a=(exp(-x*x*26.)*.8+exp(-x*x*3.)*.16*(1.-x))*(1.-.5*vU.y)*(.88+.12*sin(vU.y*9.-uTime*5.));'}
    gl_FragColor=vec4(vC*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`
});

export default {
  build(p, g, t, s) {
    const b = p.st[s], { w, h } = b, N = w * h, T = t.THREE, y = t.H(p.x, p.z), at = Array.from({ length: N }, (_, i) => cell(p, b, i)), col = l => t.col(...l),
      mix = t.col(0, 0, 0);
    const own = (make, ...a) => { const m = make(T, ...a); g.userData.trash.push(() => m.dispose()); return m; }, high = i => b.tall.includes(i);
    const nd = (b.dark?.length || 0) + (b.mine != null ? 1 : 0), give = b.give || [], halves = b.two ? 2 : 1, wide = (S - 0.15) / halves, spots = dots(b);
    const floor = t.many(g, t.form.box, t.mat.slate, N * halves + 1, false), tall = b.tall.length && t.many(g, t.form.block, t.mat.stone, b.tall.length);
    const lid = b.tall.length && t.many(g, t.form.disc, t.mat.snow, b.tall.length), star5 = t.geo('star5', () => starShape(T, 5, 0.42));
    const star = t.many(g, star5, t.mat.glow, N, false), blue = b.two && t.many(g, t.geo('star4', () => starShape(T, 4, 0.34)), t.mat.glow, N, false);
    const rayMat = own(shine, false), rayForm = t.geo('starray', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5));
    const rays = t.many(g, rayForm, rayMat, b.sol.length * 4 + 24, false), glow = t.many(g, t.form.top, own(shine, true), N, false);
      rays.renderOrder = glow.renderOrder = 2;
    // 石：ふちのならび・はじめから立っている星の台・鉄の輪の台・黒い星と星の石の台
    const edge = 2 * (w + h) + 4, base = edge + give.length + 1, ink = t.signs(g, N), rock = t.many(g, t.form.block, t.mat.stone, base + nd + 1);
    for (let i = 0, k = 0; k < 4; k++) for (let j = 0, n = k < 2 ? w : h; j <= n; j++, i++) {
      const q = 0.5 + 0.5 * Math.sin(i * 12.9 + s), long = (n * S + 0.5) / (n + 1), a = (j - n / 2) * long + (q - 0.5) * 0.06,
        out = (k < 2 ? h : w) * S / 2 + 0.17 + (q - 0.5) * 0.05;
      rock.put(i, p.x + (k < 2 ? a : k === 2 ? out : -out), y - 0.1, p.z + (k < 2 ? (k ? out : -out) : a), k < 2 ? long * 0.95 : 0.3, 0.22 + q * 0.07,
        k < 2 ? 0.3 : long * 0.95);
    }
    give.forEach(([i], k) => rock.put(edge + k, at[i].x, y - 0.02, at[i].z, 0.95, 0.2, 0.95, 0.5));
    floor.put(N * halves, p.x, y - 0.01, p.z, w * S + 0.12, 0.1, h * S + 0.12); floor.tint(N * halves, col([0.16, 0.17, 0.22]));   // 床の下の、暗い石：囲みの境でないすき間は、暗いまま
    // 囲みの線。空の絵の線と玉は、まとめて回るように、別の入れ物に入れる
    const sky = b.sky && new T.Group(), lines = (w + 1) * h + w * (h + 1); if (sky) { sky.userData = g.userData; g.add(sky); }
    const line = [0, 1].map(k => (k ? b.a : true) && t.many(sky || g, t.form.box, t.mat.glow, lines * (k ? 2 : 1), false));
    const pearl = t.many(sky || g, t.form.lump, t.mat.glow, 26, false), aura = t.many(sky || g, t.form.top, own(shine, true), 26, false); aura.renderOrder = 2;
    if (sky) for (const o of [line[0], pearl, aura]) o.frustumCulled = false;
    const night = nd && t.many(g, star5, t.mat.glow, nd, false), face = nd && t.many(g, t.form.lump, t.mat.glow, nd * 4, false);
    // 空の丸い印と、星の石の下の輪（空の中心）。星の石のない盤は、まん中の石に、鉄のびょう
    const ring = b.sky && t.many(g, t.form.hoop(0.74, 0.05), t.mat.glow, spots.length + 1, false); let wheel = null, spoke = null;
    if (b.sky) {
      const e = crank(p, b); rock.put(edge + give.length, e.x, y - 0.15, e.z, 0.46, 0.95, 0.46);
        wheel = t.mesh(g, t.form.hoop(0.36, 0.05), t.mat.metal, e.x, y + 0.9, e.z);
      spoke = t.many(g, t.form.box, t.mat.metal, 3); if (b.pole == null) spoke.put(2, p.x, y + 0.09, p.z, 0.2, 0.1, 0.2, 0.78);
    }
    const slab = STONE.map(col), dim = col(b.two ? [0.66, 0.62, 0.56] : [0.42, 0.45, 0.56]), white = col([1, 1, 1]), gold = col([2.6, 1.7, 0.7]),
      red = col(b.two ? [5, 4.4, 3.4] : RED);
    const lineC = { 0: col(LINE[0]), b: col(LINE.b), 1: col(LINE[1]), 3: col(LINE[3]) }, starC = { 1: col(STAR[b.two ? 1 : 0]), 3: col(STAR[3]) };
    const rayC = b.two ? { 1: col([2.3, 0.2, 0.14]), 3: col([0.16, 0.55, 2.5]) } : { 1: col([2.7, 1.5, 0.5]) }, faint = col([0.3, 0.33, 0.4]), off = col([0.05,
      0.05,
      0.08]);
    const sleep = col([0.34, 0.24, 0.52]), violet = col([0.05, 0.028, 0.1]), warm = col([2.1, 1.3, 0.55]), tileC = [col([2.7, 0.3, 0.24]), col([0.16, 0.66,
      3])],
      ash = col([0.2, 0.25, 0.37]), ghost = col([1.5, 2.6, 4.4]);                        // ghost：すがたの見えた、見えない星（青白い）
    const grow = new Array(N).fill(0); let won = 0, was = null, turn = null;          // grow：星のともりぐあい

    return (v, q, time, dt) => {
      const done = s < p.v[0] || q.over(p), bad = k => v.bad.includes(k), beat = 0.5 + 0.5 * Math.sin(time * 15), shake = Math.sin(time * 42) * 0.05;
      won = done ? won + dt : 0; rayMat.uniforms.uTime.value = time;
      const wave = i => done ? Math.max(0, 1 - Math.abs(won - 0.15 - (i % w + Math.floor(i / w)) * 0.07) * 2.6) : 0,
        hop = bad('m') ? Math.abs(Math.sin(time * 11)) : 0;
      // 空：1 回まわる時は、中心（星の石か、盤のまん中）のまわりを、弧をえがいて動く
      if (sky) {
        const k = v.sky, now = [k.turn, k.x, k.y].join();
        if (now !== was) {
          const old = was?.split(',').map(Number), mid = v.mine < 0 || !v.pole ? [0, 0] : [v.mine % w - (w - 1) / 2, Math.floor(v.mine / w) - (h - 1) / 2];
          const e = old && spin(old[1] - mid[0], old[2] - mid[1], 1); was = now;
          turn = e && (old[0] + 1) % 4 === k.turn && mid[0] + e[0] === k.x && mid[1] + e[1] === k.y ? { t: 0, mid, from: old } : null;
        }
        if (turn && (turn.t += dt / TURN) >= 1) turn = null; const f = turn ? turn.t * turn.t * (3 - 2 * turn.t) : 1;
        const a = (turn ? turn.from[0] + f : k.turn) * Math.PI / 2, whole = a + b.sky.t * Math.PI / 2; let x = k.x, z = k.y;
        if (turn) {
          const u = turn.from[1] - turn.mid[0], d = turn.from[2] - turn.mid[1], r = f * Math.PI / 2;
          x = turn.mid[0] + u * Math.cos(r) - d * Math.sin(r); z = turn.mid[1] + u * Math.sin(r) + d * Math.cos(r);
        }
        sky.position.set(p.x - x * S, y, p.z - z * S); sky.rotation.y = -whole; const c = crank(p, b), slip = v.slip ? Math.sin(time * 30) * 0.12 : 0;
          wheel.rotation.y = slip - a;
        for (const k of [0, 1]) spoke.put(k, c.x, y + 0.9, c.z, 0.7, 0.05, 0.06, slip - a + k * Math.PI / 2);
        spots.forEach((i, n) => {
          const u = i % w - (w - 1) / 2, d = Math.floor(i / w) - (h - 1) / 2, C = Math.cos(whole), D = Math.sin(whole);
          ring.put(n, p.x - (x + u * C - d * D) * S, y + 0.13 + hop * 0.3, p.z - (z + u * D + d * C) * S); ring.tint(n, hop ? red : done ? gold : lineC[0]);
        });
        const hub = v.pole && v.mine >= 0 && !v.held && !v.hit.includes(v.mine) ? at[v.mine] : null, big = turn ? 1.3 - 0.45 * turn.t : 0.85;
        if (hub) { ring.put(spots.length, hub.x, y + 0.1, hub.z, big, 1, big); ring.tint(spots.length, turn ? gold : starC[1]); } else ring.hide(spots.length);
      }
      const layers = sky ? [{ ...v.maps[0], of: nums(b.of) }] : v.maps, tint = v.maps[0]?.key === '0' ? dye(w, h, v.maps[0].of) : null,
        both = layers.length > 1;
      const cx = sky ? 0 : p.x, cz = sky ? 0 : p.z, cy = sky ? 0.02 : y + 0.02, full = [...b.tall, ...v.dark]; let beads = 0;
      line.forEach((o, n) => {                                                        // n 0：地面の線か、見る石 1 の線。1：見る石 2 の線（点線）
        if (!o) return; const l = layers.find(l => l.key === (n ? 'b' : v.maps[0]?.key === '0' ? '0' : 'a')); let i = 0;
        for (const [c, r, flat, one, two] of l ? borders(w, h, l.of) : []) {
          const x = cx + ((w - 1) / 2 - c) * S, z = cz + ((h - 1) / 2 - r) * S, hot = [one, two].some(e => e >= 0 && bad(l.key + e)),
            side = both ? (n ? 0.085 : -0.085) : 0;
          const thick = (hot ? 0.13 + 0.07 * beat : 0.105) + wave(Math.max(0, Math.min(N - 1, Math.floor(r) * w + Math.floor(c)))) * 0.05;
          for (let d = 0; d < (n ? 2 : 1); d++) {
            const len = n ? S * 0.32 : S + 0.02, e = n ? (d ? 0.25 : -0.25) * S : 0;
            o.put(i, x + (flat ? e : side), cy + 0.075 + (hot ? 0.03 : 0), z + (flat ? side : e), flat ? len : thick, 0.05, flat ? thick : len);
            o.tint(i++, hot ? red : done ? gold : lineC[l.k || (n ? 'b' : 0)]);
          }
        }
        for (; i < o.count; i++) o.hide(i);
        // 囲みの玉：1 枚めは北西の角、2 枚めは北東の角
        for (const [name, c] of Object.entries(l ? seat(l.of, sky ? b.tall : full) : {})) {
          const on = l.glow.includes(+name), hot = bad(l.key + name), size = (on ? 0.22 + 0.015 * Math.sin(time * 3 + c) : 0.13) + (hot ? 0.06 * beat : 0);
          const x = cx + ((w - 1) / 2 - c % w) * S + (n ? -1 : 1) * 0.6, z = cz + ((h - 1) / 2 - Math.floor(c / w)) * S + 0.6;
            pearl.put(beads, x, cy + 0.14, z, size, size, size);
          mix.copy(hot ? red : done ? gold : lineC[l.k || (n ? 'b' : 0)]); if (on) { aura.put(beads, x, cy + 0.13, z, 1.7, 1, 1.7); aura.tint(beads, mix);
            } else aura.hide(beads);
          pearl.tint(beads++, hot ? red : on ? mix.multiplyScalar(2.2) : ash);
        }
      });
      for (; beads < pearl.count; beads++) { pearl.hide(beads); aura.hide(beads); }
      at.forEach((e, i) => {
        const o = tint ? v.maps[0].of[i] : -1, lit = v.lit[i], k = wave(i);
        for (let n = 0; n < halves; n++) {                                            // 2 色の盤は、西の半分が赤い光、東の半分が青い光
          mix.copy(o >= 0 ? slab[tint[o]] : dim); if (!high(i) && (b.two ? lit >> n & 1 : lit)) mix.lerp(b.two ? tileC[n] : warm, b.two ? 0.8 : 0.62);
            if (k) mix.lerp(gold, k * 0.7);
          floor.put(i * halves + n, e.x + (b.two ? (n ? -0.5 : 0.5) * wide : 0), y + 0.01 + k * 0.12, e.z, wide, 0.12, S - 0.15);
            floor.tint(i * halves + n, mix);
        }
        const m = v.m[i], on = m % 2 === 1 && !(v.pole && i === v.mine && v.held), fade = v.hit.includes(i), use = m === 3 ? blue : star,
          rest = m === 3 ? star : blue;
        const low = y + (high(i) ? UP + 0.12 : 0) + (v.pole && i === v.mine ? 0.42 : 0); grow[i] = on ? Math.min(1, grow[i] + dt * 4.5) : 0;
          if (rest) rest.hide(i);
        if (!on) star.hide(i); else {
          const j = 1 + Math.sin(grow[i] * Math.PI) * 0.45, size = (fade ? 0.33 : 0.5) * j * Math.min(1, grow[i] * 2) + (done ? 0.1 * Math.min(1, won * 2) : 0);
          const lift = (fade ? 0.34 : 0.52 + 0.04 * Math.sin(time * 1.7 + i)) + (done ? Math.min(0.5, won * 0.6) : 0);
          use.put(i, e.x + (bad('s' + i) ? shake * 2 : 0), low + lift, e.z, size, size, size, time * (done ? 2.6 : 0.5) + i);
          use.tint(i, bad('s' + i) ? red : fade ? faint : v.blind ? mix.copy(starC[m]).multiplyScalar(0.12 + 0.2 * beat) : v.found.includes(i) ? ghost : starC[m]);
        }
        if (on && !fade && !v.blind) { const big = S * 2.7 * Math.min(1, grow[i] * 1.5); glow.put(i, e.x, low + 0.1, e.z, big, 1, big); glow.tint(i, rayC[m]);
          } else glow.hide(i);
        if (m === 2) ink.put(i, 'ばつ', e.x, high(i) ? y + UP + 0.13 : y + 0.085, e.z, 1.15, 0, high(i) ? t.INK.dark : t.INK.dim, true); else ink.hide(i);
      });
      // 走る光：とどくマスまで。だめだった時は、ゆれている 2 つの間だけが、赤く強い
      const two = v.bad.length === 2 && v.bad.every(k => k[0] === 's') ? v.bad.map(k => +k.slice(1)) : null; let n = 0;
      for (const [i, d, far, k, top] of v.rays) {
        const mine = v.pole && i === v.mine, [dx, dy] = STEP[d], e = at[i], hot = two?.includes(i) && v.hit.includes(i); if (n >= rays.size) break;
          if (!grow[i] || mine && v.held) continue;
        rays.put(n, e.x, y + (top ? UP + 0.42 : mine ? 0.34 : 0.3), e.z, hot ? 0.95 + 0.3 * beat : 0.6, 1, (far + 0.42) * S * Math.min(1, grow[i] * 1.3),
          Math.atan2(dx,
          dy));
        rays.tint(n++, hot ? red : v.blind ? off : v.hit.includes(i) ? mix.copy(rayC[k]).multiplyScalar(0.4) : rayC[k]);
      }
      for (; n < rays.count; n++) rays.hide(n);
      b.tall.forEach((i, k) => {
        const e = at[i], j = hop * 0.16, r = 0.98 + 0.1 * Math.sin(i * 4.7); tall.put(k, e.x, y - 0.1 + j, e.z, r, UP + 0.1, r * 0.94, i * 1.9 % 0.5 - 0.25);
        lid.put(k, e.x, y + UP + j + 0.04, e.z, 0.5, 0.12, 0.48); mix.copy(white); if (v.lit[i]) mix.lerp(gold, 0.75); if (wave(i)) mix.lerp(gold, wave(i));
          lid.tint(k, mix);
      });
      // 黒い星：光の当たっている面だけがともる。4 つともともると、うかび上がる。低い石の上では、高い光のとどかない、低い所にいる
      for (let k = 0; k < nd; k++) {
        const i = v.dark[k]; if (i == null || i === v.mine && v.held) { night.hide(k); rock.hide(base + k); for (let d = 0; d < 4; d++) face.hide(k * 4 + d);
          continue; }
        const e = at[i], f = v.faces[k], glad = f.every(n => n), low = y + (high(i) ? UP + 0.06 : 0), x = e.x + (bad('d' + i) ? shake * 1.6 : 0),
          size = 0.6 + (glad ? 0.05 * Math.sin(time * 3) + 0.05 : 0);
        rock.put(base + k, e.x, low - 0.06, e.z, 0.62, high(i) ? 0.22 : 0.3, 0.62); night.tint(k, violet);
        night.put(k, x, low + (high(i) ? 0.58 : 0.64) + (glad ? 0.1 : 0), e.z, size, size, size, time * (glad ? 1.4 : 0.15) + 0.3);
        STEP.forEach(([dx, dy], d) => {
          const on = f[d]; face.put(k * 4 + d, x - dx * 0.44, low + (high(i) ? 0.18 : 0.26), e.z - dy * 0.44, on ? 0.16 : 0.12);
          face.tint(k * 4 + d, on ? starC[on] : bad('d' + i) ? mix.copy(red).multiplyScalar(0.25 + 0.75 * beat) : sleep);
        });
      }
      if (v.pole && v.mine >= 0 && !v.held) rock.put(base + nd, at[v.mine].x, y - 0.06, at[v.mine].z, 0.56, 0.5, 0.56, time * 0.1); else rock.hide(base + nd);
    };
  },
  // 石板・見る石・手帳の絵：上が北。囲みの線と玉・いまの星。さかさの絵は、明るい紙に、くらい線
  sketch(c, v, W, key) {
    const l = v.maps.find(l => l.key === key), sky = v.sky && key === '0', n = Math.max(v.w, v.h), a = W * 0.84 / n, ox = (W - a * v.w) / 2,
      oy = (W - a * v.h) / 2,
      of = new Array(v.w * v.h).fill(-1);
    const cells = sky ? v.cover : (l?.of || of).map((o, i) => [i % v.w, Math.floor(i / v.w), o]), x0 = Math.min(...cells.map(e => e[0])),
      y0 = Math.min(...cells.map(e => e[1]));
    for (const [i, r, o] of cells) of[(r - y0) * v.w + i - x0] = o;
      const flip = !!l?.anti, shade = dye(v.w, v.h, of), mid = (i, r) => [ox + (i + 0.5) * a, oy + (r + 0.5) * a];
    const ink = flip ? '#1b2434' : { 0: '#cfe3ff', b: '#d9b3ff', 1: '#ff8f78', 3: '#7fb4ff' }[l?.k || (key === 'b' ? 'b' : 0)];
    const fill = ['rgba(150,190,240,.10)', 'rgba(240,205,150,.20)', 'rgba(20,34,60,.45)', 'rgba(160,230,195,.17)', 'rgba(230,170,215,.18)'];
    if (flip) { c.fillStyle = '#dbe7f5'; c.beginPath(); c.roundRect(W * 0.025, W * 0.025, W * 0.95, W * 0.95, W * 0.05); c.fill(); }
    else if (key === '0') of.forEach((o, i) => { if (o >= 0) { c.fillStyle = fill[shade[o]]; c.fillRect(ox + i % v.w * a, oy + Math.floor(i / v.w) * a, a, a);
      } });   // 色分けは、1 枚だけの絵に
    else if (l) of.forEach((o, i) => { if (o < 0) { c.fillStyle = 'rgba(205,225,250,.3)'; c.fillRect(ox + i % v.w * a, oy + Math.floor(i / v.w) * a, a, a);
      } });    // 囲みの外は、白くぬける
    const draw = (color, wide, list) => { c.strokeStyle = color; c.lineWidth = wide; c.lineCap = 'round'; c.beginPath();
      for (const [x, y, X, Y] of list) { c.moveTo(x, y); c.lineTo(X, Y); } c.stroke(); };
    draw(flip ? 'rgba(30,45,75,.3)' : 'rgba(190,215,255,.28)', W / 256, [
      ...Array.from({ length: v.w + 1 }, (_, i) => [ox + i * a, oy, ox + i * a, oy + a * v.h]), ...Array.from({ length: v.h + 1 }, (_, i) => [ox, oy + i * a,
        ox + a * v.w, oy + i * a])]);
    draw(ink, W / 52, borders(v.w, v.h, of).map(([i, r, flat]) => { const [x, y] = mid(i, r), k = a / 2;
      return flat ? [x - k, y, x + k, y] : [x, y - k, x, y + k]; }));
    if (sky) { for (const [i, r] of v.points) icon(c, '丸', ...mid(i - x0, r - y0), a * 0.8, '#ffe2b8'); return; }
    for (const [o, i] of Object.entries(seat(of, [...v.tall, ...v.dark]))) {
      const [x, y] = mid(i % v.w, Math.floor(i / v.w)), on = l.glow.includes(+o); c.beginPath(); c.arc(x - a * 0.3, y - a * 0.3, a * (on ? 0.15 : 0.09), 0, 7);
        c.lineWidth = W / 128; c.strokeStyle = ink;
      if (on) { c.fillStyle = flip ? '#d9721c' : '#ffd98a'; c.fill(); } c.stroke();
    }
    v.m.forEach((m, i) => {
      const [x, y] = mid(i % v.w, Math.floor(i / v.w)); if (v.tall.includes(i)) icon(c, '四角', x, y, a * 0.5, 'rgba(207,227,255,.55)');
      if (m % 2) icon(c, '星', x, y, a * 0.62,
        v.hit.includes(i) ? 'rgba(140,155,180,.5)' : m === 3 ? '#7fb4ff' : v.two ? '#ff9a80' : flip ? '#b05a10' : v.found.includes(i) ? '#a9d4ff' : '#ffd98a');
      else if (v.dark.includes(i)) icon(c, '星', x, y, a * 0.7, '#0a0d14');
    });
  },
};
