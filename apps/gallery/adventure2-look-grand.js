/* もふもふ冒険 2：大きな謎（grand、60〜63）の見た目だけ。規則は adventure2-k-grand.js。口の説明は tools/adv2/README.md
   sky：島じゅうに散らばる物と、遠くから見える光（61 の小さい鐘・光の輪・頭の上の印／62 の光の幕／63 の星・終わりの光）。はじめに 1 度だけ作る
   build：その場にある物（60 の皿と火／63 の炉と石の輪）。61・62 は、build では何も作らない
   sketch：石の地図・手帳の絵。上が北、右が東 */
import { FIRES, HALF } from './adventure2-world.js?v=5.00';
import { LIST } from './adventure2-list.js?v=5.00';
import { lit } from './adventure2-scene.js?v=5.00';
import { icon, HUE } from './adventure2-parts.js?v=5.00';
import { TURN } from './adventure2-quest.js?v=5.00';
import { BELLS, SLABS, BEAST, RING, REACH, CREST, LETTERS, ISLAND, STAIRS, BEAT, RISE, GO, ISLE, BACK, HOME, turns, still, swell, seat, chime, dial, ringAt, sign, at } from './adventure2-k-grand.js?v=5.00';

const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const t = clamp(v); return t * t * (3 - 2 * t); }, toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z),
  near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const STAR = 450, WAVE = 100, STEPS = 126;                                            // STAR 明るい星の高さ（m）／WAVE 光の輪 1 本の、きざみの数／STEPS 光の幕の、きざみの数
let coast = [];                                                                       // 海岸の線 [x, z, x, z]（62 の地図にかく）

// 霧にかくれない光：beam と edge は、下が明るい柱と輪、veil は幕
const shared = t => t.geo('grand', () => {
  const T = t.THREE, light = body => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: 'attribute vec3 ink; varying vec2 vU; varying vec3 vC; varying float vD; void main(){ vU=uv; vC=ink; vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelViewMatrix*p; vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vD; uniform float uTime; void main(){ ${body} gl_FragColor=vec4(vC*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`
  });
  const lathe = (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
  return {
    beam: light('float a=pow(1.-vU.y,1.6)*(.2+.8*smoothstep(12.,110.,vD));'), edge: light('float a=pow(1.-vU.y,1.6);'),
      veil: light('float a=pow(1.-vU.y,2.2)*(.62+.38*sin(vU.x*.21+uTime*.9)*sin(vU.x*.083-uTime*.6))*(.06+.94*smoothstep(8.,45.,vD))+1.6*exp(-vU.y*52.)*(.7+.3*sin(vU.x*.9-uTime*3.));'),   // veil：近くでは足もとの光のすじ、遠くでは高い幕
    bell: lathe([[0.05, 1], [0.4, 0.94], [0.55, 0.6], [0.64, 0.22], [0.95, 0], [0.8, 0], [0.5, 0.3]], 12),
      bowl: lathe([[0, 0], [0.34, 0], [0.62, 0.07], [0.88, 0.27], [1, 0.47], [1.05, 0.5], [0.97, 0.51], [0.84, 0.32], [0.58, 0.18], [0, 0.14]], 28),
    wall: new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), iron: lit(new T.MeshStandardMaterial({ color: 0x3b3d44, roughness: 0.5, metalness: 0.6,
      emissive: 0x0c1220 }))
  };
});

function sky(t) {
  const { THREE: T, H, INK, mat, form, many, signs, mesh, col, w } = t, own = shared(t), g = t.group(0, 0, 9999), tint = col(0, 0, 0),
    [p60, , , p63] = [60, 61, 62, 63].map(i => LIST[i]), black = col(0, 0, 0);
  for (let x = -HALF; x < HALF; x += 15) for (let z = -HALF; z < HALF; z += 15) {       // 海岸：高さ 1 m の線
    const c = [[x, z], [x + 15, z], [x + 15, z + 15], [x, z + 15]].map(([a, b]) => [a, b, w.heightAt(a, b) - 1]), l = [];
      c.forEach((a, i) => { const b = c[(i + 1) % 4]; if (a[2] > 0 !== b[2] > 0) { const f = a[2] / (a[2] - b[2]);
      l.push(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); } }); if (l.length === 4) coast.push(l);
  }
  // ── 立って読む所の石の円板（鐘・石板）と、鐘ごとの小さい鐘 6 つ ──
  // ink の番号：0 円板 12・18 鐘の印 12・30 小さい鐘の足あと 36・66 石板の番号 6・72 石板の月 6・82 頭の上の印 6
  const seats = [...BELLS, ...SLABS].map(d => ({ d, o: seat(d) })), plate = many(g, form.disc, mat.stone, 12), ink = signs(g, 88),
    put = (i, name, o, up, size, ry, c, lie) => ink.put(i, name, o.x, H(o.x, o.z) + up, o.z, size, ry, c, lie);
  seats.forEach(({ d, o }, i) => { plate.put(i, o.x, H(o.x, o.z) + 0.02, o.z, 0.85, 0.16, 0.85);
    put(i, i < 6 ? BEAST[i] : '丸目', o, 0.115, 1.15, d.ry + (i < 6 ? 0 : Math.PI), INK.dim, true); });
  const small = BELLS.flatMap((d, i) => BELLS.map((_, j) => ({ i, j, d, o: chime(d, j) }))), pole = many(g, form.box, mat.wood, 108),
    chimes = many(g, own.bell, mat.metal, 36), beads = many(g, form.lump, mat.glow, 54, false), frost = many(g, form.block, mat.ice, 6);
  small.forEach(({ d, o }, n) => { const y = H(o.x, o.z), ry = toward(o, d), a = [Math.sin(ry), Math.cos(ry)];
    pole.put(n * 3, o.x, y + 0.6, o.z, 0.09, 1.3, 0.09, ry); pole.put(n * 3 + 1, o.x + a[0] * 0.16, y + 1.2, o.z + a[1] * 0.16, 0.06, 0.06, 0.4, ry);
    pole.put(n * 3 + 2, o.x + a[0] * 0.06, y + 0.42, o.z + a[1] * 0.06, 0.4, 0.4, 0.05, ry); });
  // ── 鐘の上の小さい灯り 5 つずつと、頭の上の 6 つ／石板の灯りの数（2 つの小さい石）と、線の上のランタンに浮かぶ小さい灯り ──
  const band = many(g, form.box, mat.coal, 1, false), pips = many(g, form.lump, mat.glow, 36, false), eyes = many(g, form.lump, mat.glow, 12, false), motes = many(g, form.lump, mat.warm, 24, false);
  // ── 光：柱（鳴った鐘 6・8 番から、終わりの柱 8）・光の輪・幕・星 ──
  const column = many(g, t.geo('beam', () => new T.CylinderGeometry(0.6, 1, 1, 16, 1, true).translate(0, 0.5, 0)), own.beam, 16, false), wave = many(g, own.wall, own.edge, WAVE * 6, false);
    for (const o of [column, wave]) for (let i = 0; i < o.size; i++) o.tint(i, black);
  const pillar = (i, x, z, thick, tall, c, k) => { if (k > 0.004) { column.put(i, x, H(x, z), z, thick, tall, thick); column.tint(i, tint.copy(c).multiplyScalar(k));
    } else column.hide(i); };
  const pos = new Float32Array(6 * STEPS * 2 * 3), uv = new Float32Array(6 * STEPS * 2 * 2), paint = new Float32Array(6 * STEPS * 2 * 3), tri = [],
    geo = new T.BufferGeometry(), line = SLABS.map(() => null);
  for (let l = 0; l < 6; l++) for (let i = 0; i < STEPS; i++) { const n = (l * STEPS + i) * 2; uv.set([i * 12, 0, i * 12, 1], n * 2);
    if (i < STEPS - 1) tri.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  for (const [k, a, s] of [['position', pos, 3], ['uv', uv, 2], ['ink', paint, 3]]) geo.setAttribute(k, new T.BufferAttribute(a, s)); geo.setIndex(tri);
    geo.boundingSphere = new T.Sphere(new T.Vector3(), 2000); const veil = mesh(g, geo, own.veil, 0, 0, 0, false); veil.visible = false; veil.renderOrder = 5;
  const lay = (l, d) => { for (let i = 0; i < STEPS; i++) { const u = (i - STEPS / 2) * 12, x = SLABS[l].x + d[0] * u, z = SLABS[l].z + d[1] * u,
    y = Math.max(0, H(x, z)), off = Math.abs(x) > HALF || Math.abs(z) > HALF; pos.set([x, off ? -90 : y - 0.15, z, x, off ? -90 : y + 17, z], (l * STEPS + i) * 6);
    } geo.attributes.position.needsUpdate = true; };
  // 線の向きが変わったら、ぐるりと回って移る（段が変わった時と、解けて、うその線が本当の向きに直る時）
  const swing = (l, to, dt) => { const was = line[l]; if (!was) { line[l] = [...to]; lay(l, to); return; } const s = was[0] * to[0] + was[1] * to[1] < 0 ? -1 : 1, dx = to[0] * s - was[0], dz = to[1] * s - was[1], far = Math.hypot(dx, dz);
    if (far < 1e-4) return; const k = Math.min(1, dt * 0.55 / far), x = was[0] + dx * k, z = was[1] + dz * k, n = Math.hypot(x, z); line[l] = [x / n, z / n]; lay(l, line[l]); };
  const sprite = (() => { const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 30);
    [[0, 1], [0.1, 0.95], [0.22, 0.32], [1, 0]].forEach(([a, b]) => r.addColorStop(a, `rgba(255,246,226,${b})`)); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,246,226,0.5)'; x.fillRect(31, 6, 2, 52); x.fillRect(6, 31, 52, 2); return new T.CanvasTexture(c); })();
  const dishes = () => { const st = q60.st[2]; return st.at.map(c => at(p60, c)); }, spots = [...FIRES, p63],
    stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(spots.flatMap(f => [f.x, STAR, f.z]), 3)),
    new T.PointsMaterial({ map: sprite, size: 30, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    blending: T.AdditiveBlending })); stars.frustumCulled = false; g.add(stars);
  // 63 の炉へ近づく人に、8 つめの星が 1 つずつ返す光：空からおりて、低い方から階段の形でならび、少し先を、炉のほうへ進む。炉が見つかると、炉の上で待つ。石の輪が出たあとは、下の last が描く
  const kin = t.dance(g), kinAt = new T.Vector3(), kinTo = new T.Vector3(); let kinN = 0, kinT = -9, kinK = 0.7;
  const escort = (q, p, n, time, dt) => {
    if (!n) { kin.hide(); kinN = 0; return; } const { me } = q, home = p.v[0] || p.v[9]; if (home) kinTo.set(p.x, H(p.x, p.z) + 1.85, p.z); else { const d = near(me, p), x = me.x + (p.x - me.x) / d * 4.5, z = me.z + (p.z - me.z) / d * 4.5; kinTo.set(x, Math.max(H(x, z), me.y - 1) + 1.5, z); }
    if (!kinN || kinAt.distanceTo(kinTo) > 60) kinAt.copy(kinTo); else kinAt.lerp(kinTo, 1 - Math.exp(-dt * (home ? 1.5 : 3)));
    if (n > kinN) { if (!home || kinN) { kinT = time; q.tell('beat', me, { pitch: LETTERS.indexOf(ISLAND[n - 1]) }); } kinN = n; }   // 音は、名まえの節を、1 つずつ
    kin.show({ at: [kinAt.x, kinAt.y + 0.03 * Math.sin(time * 1.7), kinAt.z], k: kinK += ((home ? 1 : 0.7) - kinK) * (1 - Math.exp(-dt * 1.5)), word: ISLAND, f: 0, n, drop: 22 * (1 - clamp((time - kinT) / 1.4)) ** 2, dusk: home ? 0.3 : 0 });
  };
  const done = {}, since = { 60: 99, 61: 99, 62: 99, 63: 99 }; let q60 = null;
    const seen = new T.Vector3(); ink.onBeforeRender = (r, s, camera) => { seen.copy(camera.position); };   // 頭の上の印を、カメラへ向ける
    let glow = SLABS.map(() => 0), dark = 0, map = null, was = null;

  return (q, time, dt) => {
    const [b, l, n] = [61, 62, 63].map(i => q.site(i)), me = q.me; q60 = q.site(60); if (!me || !n.st.length) return; own.veil.uniforms.uTime.value = time;
      dark = q.night;
    if (map !== q) { map = q; was = null; for (const i of [60, 61, 62, 63]) { done[i] = q.solved(i); since[i] = 99; } }                                // 新しく始めた：もう解けている物は、お祝いしない
    for (const i of [60, 61, 62, 63]) { if (q.solved(i) && !done[i]) { done[i] = true; since[i] = 0; } since[i] += dt; }
    const v = q.view(b), u = q.view(l), z = q.view(n), flash = i => since[i] < 9 ? ease(since[i] * 1.2) * ease((9 - since[i]) / 3) : 0, day = 0.55 + 0.45 * (1 - dark);
    const by = seats.some(({ d }) => near(d, me) < 190); plate.visible = by; const nearBell = BELLS.findIndex(d => near(d, me) < 120);
      pole.visible = chimes.visible = beads.visible = nearBell >= 0;
    // 鐘：鳴ったばかりなら、光の柱が立つ。上の小さい灯りは、同時にとどいた輪の数
    const age = i => v.t == null ? -1 : v.t - v.bells[i].wait - (v.bells[i].mark ? REACH : 0);
    v.bells.forEach((o, i) => {
      const d = BELLS[i], y = H(d.x, d.z), a = age(i);
        for (const [s, ry] of [d.ry, d.ry + Math.PI].entries()) if (o.mark && !done[61]) ink.put(18 + i * 2 + s, o.mark, d.x + Math.sin(ry) * 0.12, y + 2.62,
        d.z + Math.cos(ry) * 0.12, 0.62, ry, INK.hot); else ink.hide(18 + i * 2 + s);
      if (was && a >= 0 && !(was[i] >= 0)) q.toys.find(t => t.kind === 'bell' && t.n === i).t = 0;                                                     // 歌の番が来た鐘が、ゆれる
      pillar(i, d.x, d.z, 0.6, 60, INK.warm, Math.max(a >= 0 && a < 1.6 ? 0.42 * (1 - a / 1.6) : 0, o.goal && o.n >= o.goal ? 0.6 : 0, flash(61) * 0.5));
      for (let k = 0; k < 5; k++) if (o.goal && !done[61]) { const f = (k - 2) * 0.3; pips.put(i * 5 + k, d.x + Math.cos(d.ry) * f, y + 3.3, d.z - Math.sin(d.ry) * f, 0.1); pips.tint(i * 5 + k, k < o.n ? INK.warm : INK.dark); } else pips.hide(i * 5 + k);
    }); was = v.bells.map((_, i) => age(i));
    if (nearBell >= 0) small.forEach(({ i, j, d, o }, m) => {
      if (i !== nearBell) { chimes.hide(m); ink.hide(30 + m); return; } const y = H(o.x, o.z), ry = toward(o, d), side = [Math.cos(ry), -Math.sin(ry)], f = v.bells[j], out = [Math.sin(ry), Math.cos(ry)],
        s = q.toys.find(t => t.kind === 'bell' && t.n === j).t;
      chimes.put(m, o.x + out[0] * 0.3, y + 0.78 + (s < 3 ? 0.03 * Math.sin(s * 16) * Math.exp(-s) : 0), o.z + out[1] * 0.3, 0.15, 0.32, 0.15, ry);
      if (f.ice && !done[61]) frost.put(j, o.x + out[0] * 0.28, y + 0.66, o.z + out[1] * 0.28, 0.44, 0.56, 0.4, ry); else frost.hide(j);
      ink.put(30 + m, BEAST[j], o.x + out[0] * 0.06, y + 1.47, o.z + out[1] * 0.06, 0.4, ry, INK.dim);
      for (let k = 0; k < 9; k++) { const a = (k % 3 - 1) * 0.115, up = y + 0.535 - Math.floor(k / 3) * 0.115; beads.put(j * 9 + k, o.x + out[0] * 0.1 - side[0] * a, up, o.z + out[1] * 0.1 - side[1] * a, 0.036); beads.tint(j * 9 + k, k < f.wait ? INK.warm : INK.dark); }
    });
    frost.visible = nearBell >= 0;
    // 光の輪：雪の上を、外へ広がる（丸い波の鐘は、遠くから中へ）
    wave.visible = v.rings.length > 0; if (wave.visible) BELLS.forEach((o, i) => { const r = v.rings.find(r => r[0] === i), R = r ? r[1] * RING : 0;
      for (let k = 0; k < WAVE; k++) { const n = i * WAVE + k; if (R < 2) { wave.hide(n); continue; } const c = k / WAVE * t.TAU, x = o.x + Math.sin(c) * R, y = o.z + Math.cos(c) * R, h = H(x, y);
      if (Math.abs(x) > HALF || Math.abs(y) > HALF) { wave.hide(n); continue; } wave.put(n, x, Math.max(0, h), y, 2 * Math.PI * R / WAVE * 0.8, 1.6 + R * 0.01, 1, c); wave.tint(n, tint.copy(r[2] ? INK.cold : INK.warm).multiplyScalar((r[2] ? 0.8 : 0.4) * day * clamp((REACH - r[1]) / 1.2))); } });
    // 自分の上を通った輪：鐘の足あとが、通った順に、間をあけて頭の上にならぶ（同時なら、上にかさなる）
    const face = toward(me, seen), line2 = [...v.mine].sort((a, b) => a[1] - b[1]), first = line2[0]?.[1] ?? 0, mid = ((line2.at(-1)?.[1] ?? 0) - first) / 2, high = Math.max(0, ...line2.map((m, k) => line2.slice(0, k).filter(o => m[1] - o[1] < 0.6).length));
    if (line2.length) band.put(0, me.x - Math.sin(face) * 0.05, me.y + 2.15 + high * 0.17, me.z - Math.cos(face) * 0.05, mid * 0.6 + 0.56, 0.5 + high * 0.34, 0.02, face); else band.hide(0);
    for (let k = 0; k < 6; k++) { const m = line2[k]; if (!m) { ink.hide(82 + k); continue; } const stack = line2.slice(0, k).filter(o => m[1] - o[1] < 0.6).length, f = (m[1] - first - mid) * 0.3; ink.put(82 + k, BEAST[m[0]], me.x + Math.cos(face) * f, me.y + 2.15 + stack * 0.34, me.z - Math.sin(face) * f, 0.42, face, v.bells[m[0]].mark ? INK.cold : INK.hot); }
    for (let k = 0; k < 6; k++) if (k < v.mineGoal && v.t != null) { const a = time * 0.8 + k * t.TAU / 6; pips.put(30 + k, me.x + Math.sin(a) * 0.42, me.y + 1.85, me.z + Math.cos(a) * 0.42, 0.06); pips.tint(30 + k, k < v.mineN ? INK.warm : INK.dark); } else pips.hide(30 + k);
    // 石板と、光の幕
    u.slabs.forEach((s, i) => {
      const d = SLABS[i], y = H(d.x, d.z), full = s.n > 1, want = done[62] ? 0.05 + 0.5 * flash(62) : s.line ? (full ? 0.42 : 0.2) : 0;
        glow[i] += (want * (0.6 + 0.4 * dark) - glow[i]) * (1 - Math.exp(-dt * 2.2)); if (s.line) swing(i, s.line, dt);
      tint.copy(full ? INK.warm : INK.cold).multiplyScalar(glow[i]);
        if (paint[i * STEPS * 6] !== Math.fround(tint.r)) { for (let k = 0; k < STEPS * 2; k++) paint.set([tint.r, tint.g, tint.b], (i * STEPS * 2 + k) * 3);
        geo.attributes.ink.needsUpdate = true; }
      for (const k of [0, 1]) { eyes.put(i * 2 + k, d.x + Math.cos(d.ry) * (k - 0.5) * 0.6, y + 2.95, d.z - Math.sin(d.ry) * (k - 0.5) * 0.6, 0.11);
        eyes.tint(i * 2 + k, s.n > k || done[62] ? INK.warm : INK.dark); }
      ink.put(66 + i, '点' + (i + 1), d.x + Math.sin(d.ry) * 0.42, y + 0.75, d.z + Math.cos(d.ry) * 0.42, 0.42, d.ry, INK.dim);
        if (s.moon && !done[62]) ink.put(72 + i, '丸月', d.x + Math.sin(d.ry) * 0.42 + Math.cos(d.ry) * 0.55, y + 2.35,
        d.z + Math.cos(d.ry) * 0.42 - Math.sin(d.ry) * 0.55, 0.5, d.ry, INK.hot); else ink.hide(72 + i);
    }); veil.visible = glow.some(k => k > 0.004);
    q.lamps.slice(0, 4).forEach((l, i) => { const up = H(l.x, l.z) + 1.55, n = done[62] ? 0 : u.lamps[i][2];
      for (let k = 0; k < 6; k++) if (k < n) { const a = time * 1.1 + k * t.TAU / n;
      motes.put(i * 6 + k, l.x + Math.sin(a) * 0.34, up + 0.05 * Math.sin(time * 2 + k), l.z + Math.cos(a) * 0.34, 0.075); } else motes.hide(i * 6 + k); });
    escort(q, n, z.kin?.n ?? (n.v[0] && !q.solved(63) && n.rise < TURN[2] ? 5 : 0), time, dt);
    // 60 のあと：星／おわり：8 本の柱。さいごの 1 つが解けた時の光（adventure2-props.js）が、空に着くと、8 つめの星になる
    if (z.stars) stars.geometry.setDrawRange(0, Math.min(since[60], since[61], since[62]) < 7.4 ? 7 : z.stars.length);
    stars.visible = !!z.stars; stars.material.size = (26 + 3 * Math.sin(time * 1.7)) * Math.min(2, t.view.scene.userData.pr || 1.4);
      stars.material.opacity = z.stars ? ease((dark - 0.6) / 0.3) : 0;
    if (since[60] < 9 && q60.st[2]) dishes().forEach((f, i) => pillar(8 + i, f.x, f.z, 0.8, STAR * ease(since[60] / 3), INK.warm, 0.3 * flash(60)));   // 箱庭の 8 つの火が、空へのぼって星になる
    else { const beat = done[63] ? swell(q) : 0;                     // 名まえを呼んだあと：字が山をこえる（GO）まで、空は変えない。そのあと、島の番の 1 拍ごとに太くなる
      for (let i = 0; i < 8; i++) { const f = i < 7 ? FIRES[i] : p63, k = done[63] ? ease((since[63] - GO / 10 - i * 0.12) / 1.5) * (0.24 + 0.5 * beat) * (0.35 + 0.65 * dark) * clamp((near(me, f) - 8) / 60) : i < 7 ? 0.07 * stars.material.opacity : 0;
        pillar(8 + i, f.x, f.z, i < 7 ? 2.6 * (1 + beat) : 0.7, STAR, INK.warm, i < 7 ? k : k * 0.3); } }   // 7 つの星には、たき火からの細い光。8 つめには、ない
  };
}

// ── 60 湖の箱庭 ──
// 並びかわったあとの j 番めの字が、もとは何番めにあったか（丸い山で変わった、はじめの字は、その場で変わる）
const home = o => { const l = o.word.map(c => o.raw.indexOf(c)), left = [0, 1, 2, 3, 4].find(i => !l.includes(i)); return l.map(i => i < 0 ? left : i); };
function garden(p, g, t, s) {
  const { H, INK, mat, form, many, signs, mesh, col, TAU } = t, st = p.st[s], own = shared(t), y = H(p.x, p.z), here = c => ({ ...at(p, c), y }),
    tint = col(0, 0, 0), seen = new t.THREE.Vector3(p.x, 0, p.z - 1e4), watch = o => { o.onBeforeRender = (r, s, camera) => { seen.copy(camera.position); }; };   // seen：浮かぶ字を、カメラへ向ける
    g.userData.ball.radius = 90;
  if (s < 2) {
    const v0 = p.k.view(p, s, p.k.begin(p, s), () => false, { over: () => false, flags: new Set(), clock: 0 }).plates, n = v0.length,
      disc = many(g, form.disc, mat.stone, n + 1), lamp = v0.map(() => 99), band = many(g, form.box, mat.coal, n + 1, false), rim = many(g, form.hoop(1, 0.035), mat.glow, n + 1, false), rock = many(g, form.block, mat.stone, n),
      ink = signs(g, n * 3 + 1 + n * 5 + 7 + n), pips = many(g, form.lump, mat.glow, st.goal, false), beads = many(g, form.lump, mat.glow, 7 * 26, false); watch(ink);
    v0.forEach((o, i) => { const a = here(o.c), b = here(sign(o.c)); disc.put(i, a.x, y + 0.04, a.z, 1.15, 0.2, 1.15);
      rock.put(i, b.x, y - 0.1, b.z, 0.85, 1.5, 0.5, toward(b, p)); }); disc.put(n, p.x, y + 0.06, p.z, 1.3, 0.24, 1.3); rim.put(n, p.x, y + 0.19, p.z, 1.18);
      rim.tint(n, INK.dim); ink.put(n * 3, '丸目', p.x, y + 0.2, p.z, 1.5, Math.PI, INK.dim, true);
    return (v, q, time, dt) => {
      const over = s < p.v[0] || q.over(p);
      v.plates.forEach((o, i) => {
        const a = here(o.c), b = here(sign(o.c)), ry = toward(b, p), on = o.n > 0,
          c = tint.copy(on || over ? INK.warm : INK.dim), name = o.crest ? '紋' + o.crest : o.mark, face = toward(a, seen), low = o.crest && o.mark ? 1.05 : 0.85;
        rim.put(i, a.x, y + 0.15, a.z, 1.02); rim.tint(i, c);
          if (name) { ink.put(i * 2, name, b.x + Math.sin(ry) * 0.29, y + low, b.z + Math.cos(ry) * 0.29, o.crest ? 0.62 : 0.74, ry, c);
          if (o.crest && o.mark) ink.put(i * 2 + 1, o.mark, b.x + Math.sin(ry) * 0.29, y + 0.48, b.z + Math.cos(ry) * 0.29, 0.5, ry, INK.hot); else ink.put(i * 2 + 1, name, b.x - Math.sin(ry) * 0.29, y + low, b.z - Math.cos(ry) * 0.29, 0.74, ry + Math.PI, c);
          ink.put(n * 2 + i, name, a.x, y + 0.16, a.z, 1.25, 0, c, true); }
        // 灯すと、その地域の言葉が浮かび、1 秒あとに、丸の印のとおりに字が動く
        lamp[i] = !o.word ? 99 : lamp[i] > 98 ? 0 : Math.min(9, lamp[i] + dt); const move = ease((lamp[i] - 1) / 1.1), from = o.word && home(o);
        if (o.word) band.put(i, a.x - Math.sin(face) * 0.06, y + 2.18, a.z - Math.cos(face) * 0.06, 3.5, 0.92, 0.03, face); else band.hide(i);
        for (let j = 0; j < 5; j++) if (o.word) { const x = (from[j] + (j - from[j]) * move - 2) * 0.62, up = Math.sin(move * Math.PI) * (j - from[j]) * 0.16;
          ink.put(n * 3 + 1 + i * 5 + j, move < 0.5 ? o.raw[from[j]] : o.word[j], a.x + Math.cos(face) * x, y + 2.15 + up + 0.05 * Math.sin(time * 1.6 + j), a.z - Math.sin(face) * x, 0.62, face,
          move > 0.9 && ((j === 0 && o.n > 1) || (j === 4 && o.n && o.n < v.lit)) ? INK.hot : INK.dim); } else ink.hide(n * 3 + 1 + i * 5 + j);
        if (o.word && o.mark && move < 1) ink.put(n * 8 + 8 + i, o.mark, a.x, y + 2.95, a.z, 0.62, face, INK.hot); else ink.hide(n * 8 + 8 + i);
      });
      for (let i = 0; i < st.goal; i++) { const a = (i - (st.goal - 1) / 2) * 0.3 + Math.PI;
        pips.put(i, p.x + Math.sin(a) * 1.02, y + 0.24, p.z + Math.cos(a) * 1.02, 0.09); pips.tint(i, i < v.lit || over ? INK.warm : INK.dark); }
      const wide = v.heard ? 6 : 0, turn = toward(p, seen); if (wide) band.put(n, p.x - Math.sin(turn) * 0.06, y + 1.75, p.z - Math.cos(turn) * 0.06, wide * 0.66 + 0.3, 0.9, 0.03, turn); else band.hide(n);
      for (let l = 0; l < 7; l++) { const e = v.links[l], a = e && here(v.plates[e[0]].c), b = e && here(v.plates[e[1]].c);
        for (let i = 0; i < 26; i++) { const f = (i + time * 1.4 % 1) / 26, m = l * 26 + i;
        if (e) { beads.put(m, a.x + (b.x - a.x) * f, y + 0.06, a.z + (b.z - a.z) * f, 0.11, 0.05, 0.11); beads.tint(m, INK.warm); } else beads.hide(m);
        } const m = n * 8 + 1 + l, h = v.heard?.[l]; if (h) { const x = (l - (wide - 1) / 2) * 0.66; ink.put(m, h, p.x + Math.cos(turn) * x, y + 1.75, p.z - Math.sin(turn) * x, 0.66, turn, INK.hot); } else if (e?.[2]) { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
        ink.put(m, e[2], x, y + 1.2 + 0.06 * Math.sin(time * 2), z, 1.1, toward({ x, z }, seen), INK.hot); } else ink.hide(m); }
    };
  }
  // ③：火。皿の大きさは relay と同じ見分け方（大きいほど、長くもつ）
  const D = st.at.length, hand = signs(g, 1 + D * 2), tag = many(g, form.box, mat.coal, D + 1, false), RIM = [0.42, 0.62, 0.9], stones = [], bowls = many(g, own.bowl, own.iron, D), rock = many(g, form.block, mat.stone, D * 2 + 9),
    coal = many(g, form.lump, mat.glow, D * 24, false), ink = signs(g, D), beads = many(g, form.lump, mat.glow, 7 * 30, false),
    ice = mesh(g, form.block, mat.ice, 0, -99, 0), halo = mesh(g, form.hoop(1.5, 0.05), mat.cold, 0, -99, 0, false),
    src = Object.assign(t.fire(g, p.x, y + 0.02, p.z, 1.15, 18), { on: true });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; stones.push([p.x + Math.sin(a) * 0.66, y - 0.08, p.z + Math.cos(a) * 0.66, 0.34, 0.36, 0.3, a]);
    } stones.forEach((o, i) => rock.put(D * 2 + i, ...o));
  const fires = st.at.map((c, i) => { const o = here(c); return t.fire(g, o.x, y + 0.66, o.z, 1.5, 15); }); let rise = 0; watch(hand);
  return (v, q, time, dt) => {
    rise = clamp(rise + (v.dishes.length > 7 ? dt / 1.6 : -9)); const top = i => i < 7 ? 1 : ease(rise);
    for (let i = 0; i < D; i++) {
      const d = v.dishes[i], o = here(st.at[i]), r = RIM[st.size[i]], sec = st.burn[st.size[i]], h = d ? top(i) : 0, up = y - 1.1 * (1 - h), left = d ? d.left : 0,
        n = [6, 12, 24][st.size[i]]; fires[i].on = left > 0; fires[i].k = left > 0 ? (1.35 * Math.sqrt(Math.min(60,
        left) / 60) - 0.35) * (left < 4 ? 0.8 + 0.35 * Math.sin(time * 23) : 1) : 0;
      if (!d) { bowls.hide(i); rock.hide(i * 2); rock.hide(i * 2 + 1); } else { rock.put(i * 2, o.x, up - 0.12, o.z, r * 1.75, 0.3, r * 1.75, i * 1.3);
        rock.put(i * 2 + 1, o.x, up + 0.1, o.z, r * 1.05 + 0.08, 0.34, r * 1.05 + 0.08, i * 2.1); bowls.put(i, o.x, up + 0.36, o.z, r, 0.84, r); }
      for (let j = 0; j < 24; j++) { const a = j / n * TAU, k = clamp(left / 5 - j);
        if (d && j < n) { coal.put(i * 24 + j, o.x + Math.sin(a) * r * 1.02, up + 0.81, o.z + Math.cos(a) * r * 1.02, 0.07);
        coal.tint(i * 24 + j, tint.setRGB(0.05, 0.05, 0.06).lerp(INK.warm, k)); } else coal.hide(i * 24 + j); }
      if (d) { const ry = toward(o, p); ink.put(i, d.crest ? '紋' + d.crest : '丸', o.x + Math.sin(ry) * (r * 0.9 + 0.08), up + 0.24,
        o.z + Math.cos(ry) * (r * 0.9 + 0.08), 0.34, ry, left > 0 ? INK.warm : INK.dim); } else ink.hide(i);
      // 皿の上の札：紋と丸の印。合わない火を近づけた時は、はじめの字だけが、ゆれて出る
      const face = toward(o, seen), high = up + (left > 0 ? 2.5 : 1.75), signsOf = !d ? [] : d.first ? [d.first] : [d.crest && '紋' + d.crest, d.mark].filter(Boolean), side = f => [o.x + Math.cos(face) * f, high, o.z - Math.sin(face) * f], jolt = d?.first ? 0.05 * Math.sin(time * 34) : 0;
      if (signsOf.length) tag.put(i, o.x + Math.cos(face) * jolt - Math.sin(face) * 0.05, high, o.z - Math.sin(face) * jolt - Math.cos(face) * 0.05, signsOf.length * 0.78 + 0.12, 0.88, 0.03, face); else tag.hide(i);
      for (const k of [0, 1]) if (signsOf[k]) hand.put(1 + i * 2 + k, signsOf[k], ...side((k - (signsOf.length - 1) / 2) * 0.76 + jolt), 0.68, face, d.first || left > 0 ? INK.hot : INK.dim); else hand.hide(1 + i * 2 + k);
    }
    src.on = v.fire; src.k = 0.85 + 0.12 * Math.sin(time * 7); if (v.torch && q.me) { const face = toward(q.me, seen); hand.put(0, v.torch, q.me.x, q.me.y + 2.3, q.me.z, 0.6, face, INK.hot); tag.put(D, q.me.x - Math.sin(face) * 0.05, q.me.y + 2.3, q.me.z - Math.cos(face) * 0.05, 0.76, 0.76, 0.03, face); } else { hand.hide(0); tag.hide(D); } const e = here(st.at[7]);
      for (let l = 0; l < 7; l++) for (let i = 0; i < 30; i++) { const a = here(st.at[l]), f = (i + time * 2 % 1) / 30, m = l * 30 + i;
      if (v.glow) { beads.put(m, a.x + (e.x - a.x) * f, y + 0.05, a.z + (e.z - a.z) * f, 0.15, 0.05, 0.15); beads.tint(m, INK.cold); } else beads.hide(m); }
    if (v.dishes.length > 7 && !(v.dishes[7].left > 0)) ice.position.set(e.x, y - 0.3, e.z); else ice.position.y = -99; ice.scale.set(2.6, 0.36, 2.6);
      halo.position.set(e.x, v.dishes.length > 7 ? y + 0.12 : -99, e.z); halo.scale.setScalar(1 + 0.05 * Math.sin(time * 3));
  };
}

// ── 63 島の名まえ ──
/* 炉の北に立つ人から見て：手前に火、火の上に五つの光（呼ぶのを待つ間は、階段の形で、動かない。お祝いの踊りは、ここでは見せない。思い出すのは、遊ぶ人）、向こうに字の石 5 つ、その向こうに山の斜面
   呼ぶと：字の石から字が 1 つずつ火の上へ上がり、光が動く（RISE〜GO）→ 5 つの字が南の斜面をのぼって消える（〜ISLE）→ 火が 5 回大きくなる（〜BACK）→ 字が逆の順で帰り、上の段に残る（HOME） */
const TOP = 2.5, LOW = 1.86;                                                         // 光の足もとから、帰った字・呼んだ字の段までの高さ
function last(p, g, t, s) {
  const { H, INK, mat, form, many, signs, TAU } = t, here = c => { const o = at(p, c); return { ...o, y: H(o.x, o.z) }; }, y = H(p.x, p.z),
    hearth = many(g, form.block, mat.stone, 11), wood = many(g, form.box, mat.wood, 6), cap = many(g, form.ball, mat.snow, 3),
    fire = t.fire(g, p.x, y + 0.05, p.z, 1, 26);
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; hearth.put(i, p.x + Math.sin(a) * 0.86, y - 0.1, p.z + Math.cos(a) * 0.86, 0.42, 0.42 + i % 3 * 0.06, 0.36,
    a); } for (let i = 0; i < 6; i++) wood.put(i, p.x + Math.sin(i * 1.05) * 0.16, y + 0.12 + i * 0.05, p.z + Math.cos(i * 1.05) * 0.16, 0.13, 0.13, 1.05, i * 1.05);
  const u = p.st[1], stones = s && many(g, form.block, mat.stone, 17), ink = signs(g, s ? 36 : 1), beads = s && many(g, form.lump, mat.glow, 8 * 9, false), lights = s && t.dance(g),
    foot = [p.x, y + 1.85, p.z], stand = [0, 1, 2, 3, 4].map(i => here(dial(i))), far = { x: p.x, z: p.z - 60 }; const crown = new t.THREE.Vector3(); let rung = -1, sung = 0, low = 0;   // low 呼んだ字・帰った字の段が、画面の上へ何 m はみ出すか（1 まで）／rung 何拍めまで音を出したか／sung 音を出した、ひとりでの踊りの時刻
  if (s) { u.ring.forEach((_, i) => { const o = here(ringAt(i)); stones.put(i, o.x, o.y - 0.15, o.z, 0.84, 1.75, 0.46, toward(o, p)); });
    stand.forEach((o, i) => { stones.put(7 + i, o.x, o.y - 0.15, o.z, 0.98, 1.66, 0.46, toward(o, p)); stones.put(12 + i, o.x, o.y + 1.42, o.z, 1.42, 0.7, 0.52, toward(o, p)); }); }
  return (v, q, time, dt) => {
    if (!(g.visible = v.open)) return; const since = s && p.v[8] ? q.now / 100 - p.v[8] : 1e9, age = since < -50 ? 1e9 : Math.max(0, since), isle = (age - ISLE) / BEAT;   // age：呼んでからの 0.1 秒
    for (const m of [hearth, wood, cap]) m.position.y = -g.position.y; fire.y = y + 0.05 - g.position.y;   // 段が変わる時、沈むのは石の輪だけ。炉と火は、そのまま
    fire.on = v.fire; fire.k = 0.9 + 0.1 * Math.sin(time * 6) + (isle >= 0 && isle < 5 ? 0.6 * Math.exp(-4 * (isle % 1)) : 0);
    for (let i = 0; i < 3; i++) if (v.fire) cap.hide(i); else cap.put(i, p.x + (i - 1) * 0.3, y + 0.36, p.z + (i % 2 - 0.4) * 0.3, 0.42, 0.2, 0.36, i); if (!s) return;
    const eye = t.view.camera ? t.view.camera.position : { x: p.x, z: p.z + 9 }, ry = toward(p, eye), side = [Math.cos(ry), -Math.sin(ry)], turn = (age - RISE) / BEAT, slot = i => (i - 2) * 0.62;
    v.stones.forEach((o, i) => { const a = here(o.c), r = toward(a, p), f = [Math.sin(r) * 0.27, Math.cos(r) * 0.27];
      ink.put(i, '紋' + o.crest, a.x + f[0], a.y + 1.12, a.z + f[1], 0.72, r, INK.warm);
      if (o.mark) ink.put(7 + i, o.mark, a.x + f[0], a.y + 0.45, a.z + f[1], 0.46, r, INK.dim); });
    v.dials.forEach((o, i) => { const a = stand[i], r = toward(a, p), lit = turn > i - 0.5 && turn < i + 0.7; ink.put(14 + i, o.letter, a.x + Math.sin(r) * 0.27, a.y + 0.78, a.z + Math.cos(r) * 0.27, lit ? 0.96 : 0.82, r, lit ? INK.hot : INK.warm); });
    // 石の字は、むこうがわからも読める：島のほう（南）から読むと、順が逆になる。だから、島の返事は、いつも逆さ
    v.dials.forEach((o, i) => { const a = stand[i], r = toward(a, p); ink.put(30 + i, o.letter, a.x - Math.sin(r) * 0.27, a.y + 0.78, a.z - Math.cos(r) * 0.27, 0.82, r + Math.PI, INK.warm); });
    for (const k of [1, -1]) ink.put(k > 0 ? 19 : 35, v.mark, stand[2].x, stand[2].y + 1.77, stand[2].z + 0.29 * k, 0.62, k > 0 ? 0 : Math.PI, INK.hot);   // 長い石の、丸の印
    // 五つの光：階段の形で待つ → 自分の番 → 小さくなって、階段の形にもどる。長く止まっている人の前では、待ちくたびれて、ひとりでに 1 回だけ、お祝いと同じに踊る（own.sung）
    const gone = p.own.sung ? (q.now - p.own.sung) / 1000 : 99, cheer = gone < 5.6 && age > HOME; if (cheer && sung !== p.own.sung) { sung = p.own.sung; q.tell('solve', { x: p.x, z: p.z }); } const f0 = cheer ? (gone - 0.5) / 0.8 : age < 1e8 ? turn : 0, f = f0 > 5.62 ? Math.min(0, f0 - 6.24) : cheer ? f0 : Math.max(0, f0);
    const word = v.called, n = age < GO ? Math.floor(turn) : isle >= 0 && isle < 5 ? 10 + Math.floor(isle) : -1; if (n !== rung) { rung = n; if (n >= 0 && word && v.here && n < 15 && (n < 5 || n > 9)) q.tell('beat', n < 5 ? p : { x: p.x, z: p.z - 90 }, { pitch: n < 5 ? LETTERS.indexOf(word[n]) : 0 }); }   // 自分の番は、字ごとの高さ。島の番は、遠くで、どの拍も同じ音
    const lines = !word || age < GO ? [] : [{ word, y: LOW, a: () => 1 - 0.5 * clamp((age - GO) / 5) * clamp((HOME - age) / 5) }, ...(v.back ? [{ word: v.back, y: TOP, c: [3.6, 1.9, 0.6], a: i => ease((age - HOME - i * 1.5 + 1) / 2) }] : [])];
    // 呼んだ字・帰った字の段が、画面の上のボタンにかからないように：高すぎる時は、少し小さくして、下げる（下げるだけだと、字の石の字にかさなる）
    let over = 0; if (v.called && t.view.camera) { crown.set(p.x, foot[1] + (v.back ? TOP : LOW) + 0.4, p.z).project(t.view.camera); if (crown.z < 1) over = Math.min(1, Math.max(0, crown.y - 0.7) * near(p, eye) * 0.58); } low += (over - low) * (1 - Math.exp(-dt * 4));
    if (p.rise < TURN[2] || v.rest) lights.hide(); else lights.show({ at: [foot[0], foot[1] - 0.3 * low + 0.03 * Math.sin(time * 1.7), foot[2]], k: 1 - 0.3 * low, word: cheer || !word ? ISLAND : word, f, say: !cheer && age < GO, lines, dusk: 0.7 - 0.4 * q.night });
    // 飛ぶ字：20〜24 字の石 → 火の上／25〜29 南の斜面をのぼって消え、逆の順で帰る（地面から 4 m ほど上を通る）
    for (let i = 0; i < 5; i++) {
      const up = clamp((turn - i + 0.5) / 0.5), a = stand[i]; if (word && up > 0 && up < 1 && age < GO) { const e = ease(up); ink.put(20 + i, word[i], a.x + (p.x + side[0] * slot(i) - a.x) * e, a.y + 0.78 + (foot[1] + LOW - a.y - 0.78) * e + 0.5 * Math.sin(Math.PI * e), a.z + (p.z + side[1] * slot(i) - a.z) * e, 0.82 - 0.26 * e, ry, INK.hot); } else ink.hide(20 + i);
      const out = (age - GO - 1.5 - i * 0.5) / (ISLE - GO - 3), back = 1 - (age - BACK - i * 0.5) / (HOME - BACK - 2), k = age < ISLE ? out : back, name = age < ISLE ? word?.[i] : word && word[4 - i];
      if (!name || age < GO || age > HOME + 6 || k <= 0 || k >= 1) { ink.hide(25 + i); continue; } const e = k * k * (2 - k), x = p.x + side[0] * slot(i) * (1 + 2 * e), z = p.z + side[1] * slot(i) + (far.z - p.z) * e;
      ink.put(25 + i, name, x, H(x, z) + foot[1] - y + (age < ISLE ? LOW : TOP) + 2 * e, z, 0.6 + 1.6 * e * (1 - e), ry, INK.hot);
    }
    // となりどうしをつなぐ光の筋：7 本めと 8 本めは、字の石の両わき（呼んだあと、つながれば流れ、ちがえば、とちゅうで切れる）
    const way = [...u.ring.slice(1).map((_, l) => [ringAt(l), ringAt(l + 1), 1]), [ringAt(6), dial(0), v.ends && (v.ends[0] ? 1 : 0.4)], [dial(4), ringAt(0), v.ends && (v.ends[1] ? 1 : 0.4)]];
    way.forEach(([c, d, far], l) => { const a = here(c), b = here(d);
      for (let i = 0; i < 9; i++) { const f = (i + time * 0.9 % 1) / 9, x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, on = far === 1 || (l === 6 ? f < 0.4 : f > 0.6); if (!far || !on) { beads.hide(l * 9 + i); continue; }
      beads.put(l * 9 + i, x, H(x, z) + 0.1, z, 0.06); beads.tint(l * 9 + i, far < 1 ? INK.cold : INK.warm); } });
  };
}

// ── 2D の絵 ──
const line = (c, l, color, wide, dash = []) => { c.strokeStyle = color; c.lineWidth = wide; c.setLineDash(dash); c.beginPath();
  l.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); }, dot = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath();
  c.arc(x, y, r, 0, 7); c.fill(); };
// 島の一部を、w × w の絵にする：まん中 (x, z)・はしまで half m
const frame = (w, x, z, half) => o => [w / 2 - (o.x - x) * w / 2 / half, w / 2 - (o.z - z) * w / 2 / half], WARM = '#ffc078', COLD = '#9fc4ff',
  PALE = 'rgba(200,220,255,0.42)';
const fires = (c, f, w, size) => FIRES.forEach((o, i) => { const [x, y] = f(o); if (x > 0 && y > 0 && x < w && y < w) icon(c, '紋' + CREST[i], x, y, size, PALE); });
const SKETCH = {
  60(c, v, w) {
    if (v.dishes) return; const f = o => [w / 2 - o.c[0] * w / 54, w / 2 - o.c[1] * w / 54], l = v.plates.map(f); dot(c, w / 2, w / 2, 4, COLD);
      icon(c, '上', w - 16, 18, 16, PALE);
    v.links.forEach(([a, b]) => line(c, [l[a], l[b]], WARM, 3));
      v.plates.forEach((o, i) => { const [x, y] = l[i]; dot(c, x, y, 15, 'rgba(18,28,46,0.95)'); c.strokeStyle = o.n ? WARM : COLD; c.lineWidth = o.n ? 3.5 : 2;
      c.beginPath(); c.arc(x, y, 15, 0, 7); c.stroke(); const n = o.crest ? '紋' + o.crest : o.mark; if (n) icon(c, n, x, y, 22, o.n ? WARM : '#e8f1ff'); });
  },
  /* 鐘のそば：足あと・印・5 つの灯り・小さい鐘の点。下の横の線は、この鐘に輪がとどいた時（左のはしが、歌の頭。1 目もりが 1 点） */
  61(c, v, w, key) {
    const s = LIST[61], f = frame(w, 10, -290, 370), own = 'abcdef'.indexOf(key), l = v.bells.map(b => f(at(s, b.c))), up = o => [o[0], o[1] - 16]; fires(c, f, w, 15);
    if (!v.mineGoal) for (const [i, k, back] of v.rings) { const [x, y] = up(l[i]); c.strokeStyle = back ? 'rgba(159,196,255,0.75)' : 'rgba(255,192,120,0.75)'; c.lineWidth = 1.7; c.setLineDash(back ? [5, 4] : []); c.beginPath(); c.arc(x, y, k * RING * w / 740, 0, 7); c.stroke(); c.setLineDash([]); }
    v.bells.forEach((b, i) => {
      const [x, y] = up(l[i]), side = x > w * 0.62 ? -1 : 1; dot(c, x, y, 12, b.n > 4 && b.goal ? '#6b3d12' : 'rgba(18,28,46,0.95)'); if (i === own) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 13.5, 0, 7); c.stroke(); }
      if (b.ice) { c.fillStyle = 'rgba(150,205,235,0.35)'; c.fillRect(x - 13, y - 13, 26, 26); c.strokeStyle = COLD; c.lineWidth = 1.5; c.strokeRect(x - 13, y - 13, 26, 26); }
      icon(c, BEAST[i], x, y, 19, '#e8f1ff'); if (b.mark) icon(c, b.mark, x + side * 23, y - 9, 18, COLD);
      for (let k = 0; k < b.wait; k++) dot(c, x + side * (19 + k % 5 * 6), y + 6 + Math.floor(k / 5) * 6, 2.2, WARM);
      if (b.goal) for (let k = 0; k < 5; k++) dot(c, x - 12 + k * 6, y - 18, 2.5, k < b.n ? WARM : 'rgba(150,170,200,0.45)');
    });
    if (v.mineGoal) { const [x, y] = up(f(at(s, v.at))); c.fillStyle = '#ff7a2c'; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 5, y + 5); c.lineTo(x - 5, y + 5); c.closePath(); c.fill(); for (let k = 0; k < 6; k++) dot(c, x - 15 + k * 6, y - 13, 2.5, k < v.mineN ? WARM : 'rgba(150,170,200,0.45)'); }
    const y0 = w - 14, X = a => 16 + a * (w - 30) / 21; c.fillStyle = 'rgba(12,20,36,0.88)'; c.fillRect(0, w - 42, w, 42); line(c, [[X(0), y0], [X(21), y0]], PALE, 1.5); for (let a = 0; a < 22; a++) line(c, [[X(a), y0 - (a % 5 ? 3 : 6)], [X(a), y0 + 3]], PALE, 1);
    if (v.t != null) line(c, [[X(Math.min(21, v.t)), y0 - 26], [X(Math.min(21, v.t)), y0 + 4]], '#fff', 1); const here = own >= 0 ? v.bells[own].heard : []; here.forEach(([i, a], k) => { const same = here.slice(0, k).filter(o => o[1] === a).length; icon(c, BEAST[i], X(a), y0 - 11 - same * 5, 14, v.bells[i].mark ? COLD : WARM); dot(c, X(a), y0, 2.4, WARM); });
    icon(c, '上', w - 14, 16, 15, PALE);
  },
  62(c, v, w) {
    const s = LIST[62], f = frame(w, 0, 0, 690); if (!v.slabs.some(o => o.line)) { line(c, [[w * 0.5, w * 0.2], [w * 0.5, w * 0.8]], '#e8f1ff', 5);
      icon(c, '火', w * 0.28, w * 0.5, 62, PALE); return; }
    c.strokeStyle = 'rgba(170,200,240,0.35)'; c.lineWidth = 1.2; c.beginPath(); for (const [x, z, X, Z] of coast) { c.moveTo(...f({ x, z }));
      c.lineTo(...f({ x: X, z: Z })); } c.stroke(); fires(c, f, w, 16); icon(c, '上', w - 14, 16, 15, PALE);
    v.slabs.forEach((o, i) => { if (!o.line) return; const a = at(s, o.c), e = k => f({ x: a.x + o.line[0] * k, z: a.z + o.line[1] * k });
      line(c, [e(-1600), e(1600)], o.n > 1 ? WARM : COLD, o.n > 1 ? 2.4 : 1.5); });
    v.slabs.forEach((o, i) => { if (!o.known) return; const [x, y] = f(at(s, o.c)); c.fillStyle = 'rgba(18,28,46,0.95)'; c.fillRect(x - 7, y - 8, 14, 16);
      c.strokeStyle = '#e8f1ff'; c.lineWidth = 1.2; c.strokeRect(x - 7, y - 8, 14, 16); icon(c, '点' + (i + 1), x, y, 15, '#e8f1ff');
      if (o.moon) icon(c, '丸月', x + 15, y - 7, 15, WARM); for (const k of [0, 1]) dot(c, x - 4 + k * 8, y + 13, 2.4, o.n > k ? WARM : 'rgba(150,170,200,0.4)'); });
    v.lamps.forEach(l => { const [x, y] = f(at(s, l)); dot(c, x, y, 5.5, 'rgba(255,170,70,0.35)'); dot(c, x, y, 2.6, '#ffd9a0'); });
  },
  /* 踊りを写した絵：上から 6 段（はじめと、1 拍ごと）。ならびを動かさない拍は、光が、その字の形になっている
     b 柱の踊り（字は書かない）／c〜e 呼んだ言葉：左に、その拍に呼んだ字。いちばん下に、帰った字 */
  63(c, v, w, key) {
    const name = key === 'b', word = name ? ISLAND : v.called, rgb = h => `rgb(${HUE[h - 1].map(v => Math.round(255 * Math.min(1, 0.3 + v / 5.2))).join()})`; if (!word) return;
    turns(word, STAIRS).forEach((row, n) => {
      const y = 35 + n * 35 + (name ? 14 : 0), said = n && word[n - 1], X = i => (name ? 56 : 84) + i * 36; line(c, [[X(0) - 14, y + 1], [X(4) + 14, y + 1]], 'rgba(170,195,235,0.28)', 1);
      if (said && !name) icon(c, still(said) ? said : '丸' + said, 32, y - 13, still(said) ? 21 : 29, WARM);
      row.forEach(([, h], i) => { line(c, [[X(i), y], [X(i), y - h * 5]], rgb(h).replace('rgb', 'rgba').replace(')', ',0.45)'), 2); if (said && still(said)) icon(c, said, X(i), y - h * 5, 16, rgb(h)); else dot(c, X(i), y - h * 5, 4.6, rgb(h)); });
    });
    if (!name && v.back) { line(c, [[12, 219], [w - 12, 219]], 'rgba(170,195,235,0.5)', 1.5); icon(c, '矢', 32, 237, 22, COLD, Math.PI); v.back.forEach((o, i) => icon(c, o, 84 + i * 36, 237, 25, COLD)); }
  }
};
export default {
  build: (p, g, t, s) => p.id === 60 ? garden(p, g, t, s) : p.id === 63 ? last(p, g, t, s) : () => {}, sky,
  sketch: (c, v, w, key) => SKETCH[v.plates || v.dishes ? 60 : v.bells ? 61 : v.slabs ? 62 : 63](c, v, w, key)
};
