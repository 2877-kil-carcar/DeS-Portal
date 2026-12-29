/* もふもふ冒険 2 の謎・道具・かざりの見た目。ルールは adventure2-quest.js。ここは、その状態を毎コマ見て、形と光を合わせるだけ。
   近づいた謎から 1 コマに 1 つずつ作り、遠い謎は描かない（FAR）。形と材質は、同じ種類どうしで使い回す */
import * as THREE from 'three';
import { lit, plain } from './adventure2-scene.js?v=4.33';
import { FIRES, noise } from './adventure2-world.js?v=4.33';
import { sequence, beam, cellAt, ITEM } from './adventure2-quest.js?v=4.33';

const FAR = 190, TAU = Math.PI * 2, ICONS = 13;
// 石にほった記号：0〜8 が合図の記号（月・魚・山・波・うず・目・木・星・しずく）、9 が 2 人、10〜12 が数える物（雪だるま・石の塔・旗）。4×4 に並べた 1 枚の絵
const glyphTexture = () => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round';
  const line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, arc = (x, y, r, a = 0, b = 7) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  [() => { g.beginPath(); g.arc(0, 0, 40, 0.9, 5.4); g.arc(16, 0, 31, 5.0, 1.3, true); g.closePath(); g.stroke(); },
    () => { g.beginPath(); g.ellipse(-8, 0, 32, 20, 0, 0, 7); g.stroke(); line([22, 0], [42, -20], [42, 20], [22, 0]); arc(-24, -4, 3); },
    () => line([-44, 32], [-14, -30], [4, 6], [18, -14], [44, 32], [-44, 32]),
    () => { for (const y of [-20, 4, 28]) line(...Array.from({ length: 25 }, (_, i) => [-42 + i * 3.5, y + Math.sin(i / 24 * Math.PI * 4) * 9])); },
    () => line(...Array.from({ length: 60 }, (_, i) => [Math.cos(i * 0.27) * i * 0.7, Math.sin(i * 0.27) * i * 0.7])),
    () => { g.beginPath(); g.moveTo(-44, 0); g.quadraticCurveTo(0, -48, 44, 0); g.quadraticCurveTo(0, 48, -44, 0); g.stroke(); arc(0, 0, 13); },
    () => { line([0, 42], [0, -40]); line([0, 20], [-28, -4]); line([0, 20], [28, -4]); line([0, -4], [-20, -26]); line([0, -4], [20, -26]); },
    () => line(...Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 44; return [Math.cos(a) * r, Math.sin(a) * r]; })),
    () => { g.beginPath(); g.moveTo(0, -44); g.bezierCurveTo(12, -14, 32, 0, 30, 16); g.arc(0, 14, 30, 0, Math.PI); g.bezierCurveTo(-32, 0, -12, -14, 0, -44); g.stroke(); },
    () => { for (const x of [-20, 20]) { arc(x, -20, 11); g.beginPath(); g.arc(x, 26, 18, Math.PI, 0); g.closePath(); g.stroke(); } },
    () => { arc(0, 18, 23); arc(0, -22, 15); },
    () => { for (const [y, r] of [[28, 34], [4, 25], [-18, 16]]) { g.beginPath(); g.ellipse(0, y, r, 10, 0, 0, 7); g.stroke(); } },
    () => { line([-22, 44], [-22, -42], [30, -24], [-22, -6]); },
  ].forEach((draw, i) => { g.save(); g.translate(64 + i % 4 * 128, 64 + Math.floor(i / 4) * 128); draw(); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
};

export function makeProps(view, w) {
  const { scene, stone, block } = view, H = (x, z) => w.heightAt(x, z), up = new THREE.Vector3(0, 1, 0), geo = {}, once = (key, make) => geo[key] ||= make();
  const tex = glyphTexture(), col = (r, g, b) => new THREE.Color(r, g, b), ink = c => plain({ map: tex, transparent: true, depthWrite: false, color: c, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const dim = ink(col(0.62, 0.80, 1.05)), hot = ink(col(5, 2.6, 0.9)), cold = plain({ color: col(0.5, 0.9, 1.7) }), warm = plain({ color: col(4.2, 2.1, 0.7) }), dark = plain({ color: col(0.07, 0.09, 0.13) }), ray = plain({ color: col(5.5, 4.6, 3) }), pair = plain({ color: col(1.5, 0.7, 2.2) });
  const std = (color, roughness, more) => lit(new THREE.MeshStandardMaterial({ color, roughness, ...more })), snowMat = std(col(0.80, 0.835, 0.90), 0.62), wood = std(0x5a3d28, 0.9), metal = std(0x8d7440, 0.35, { metalness: 0.85 }), glass = std(0xcfe2f2, 0.06, { metalness: 0.95 }), red = std(0xb03238, 0.8, { side: THREE.DoubleSide }), coal = std(0x1a1a1e, 0.7), carrot = std(0xd8742a, 0.7), slate = std(0x59616e, 0.55), gold = std(0xe0b25a, 0.4, { emissive: 0xb56a18, emissiveIntensity: 1.6 }), hole = std(0x2a2624, 1), trace = std(0x2b3a57, 1, { transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = (g, geometry, mat, x, y, z, shadow = true) => { const m = new THREE.Mesh(geometry, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; g.add(m); return m; };
  const glyph = (g, i, size, mat, x, y, z, ry) => { const m = mesh(g, once(`g${i}_${size}`, () => { const p = new THREE.PlaneGeometry(size, size), u = p.attributes.uv; for (let n = 0; n < 4; n++) u.setXY(n, (i % 4 + u.getX(n)) / 4, (3 - Math.floor(i / 4) + u.getY(n)) / 4); return p; }), mat, x, y, z, false); m.rotation.y = ry; m.renderOrder = 3; return m; };
  // 数字の札：いつもカメラのほうを向く
  const texts = {}, faces = [], sign = (g, size, x, y, z) => { const m = mesh(g, once('sign' + size, () => new THREE.PlaneGeometry(size * 1.6, size)), null, x, y, z, false); m.renderOrder = 4; m.write = (t, on = true) => { const k = t + (on ? '+' : '-'); if (m.text === k) return; m.text = k; m.material = texts[k] ||= plain({ transparent: true, depthWrite: false, color: on ? col(3.2, 2.1, 1) : col(1.1, 1.25, 1.5), map: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 80; const q = c.getContext('2d'); q.fillStyle = 'rgb(16,22,34)'; q.beginPath(); q.roundRect(14, 4, 100, 72, 18); q.fill(); q.fillStyle = '#fff'; q.font = '800 60px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, 64, 43); return new THREE.CanvasTexture(c); })() }); }; faces.push(m); return m; };
  const hoop = (r, t = 0.03) => once(`h${r}_${t}`, () => new THREE.TorusGeometry(r, t, 8, 48)), flatHoop = (r, t = 0.03) => once(`f${r}_${t}`, () => new THREE.TorusGeometry(r, t, 8, 48).rotateX(Math.PI / 2)), disc = (r, h) => once(`d${r}_${h}`, () => new THREE.CylinderGeometry(r, r * 1.08, h, 32));
  const pillar = (g, x, z, wide, tall, ry, deep = 0.8) => { const m = mesh(g, block, stone, x, H(x, z) - 0.15, z); m.scale.set(wide, tall + 0.15, wide * deep); m.rotation.y = ry; return m; };
  const pad = (g, x, z, r, mat) => { const y = H(x, z); mesh(g, disc(r, 0.14), stone, x, y + 0.01, z); return mesh(g, flatHoop(r * 0.86), mat, x, y + 0.1, z, false); };
  const ballGeo = new THREE.IcosahedronGeometry(1, 9); { const p = ballGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.05 * noise(x * 3 + 7, y * 3 + z * 2.3, 160) + 0.02 * noise(x * 9 + z * 5, y * 9, 161), n = 1 / Math.hypot(x, y, z); p.setXYZ(i, x * k, y * k, z * k); ballGeo.attributes.normal.setXYZ(i, x * n + 0.18 * noise(x * 7, y * 7 + z * 6, 162), y * n + 0.18 * noise(y * 7, z * 7 + x * 6, 163), z * n + 0.18 * noise(z * 7, x * 7 + y * 6, 164)); } }
  const lump = once('lump', () => new THREE.IcosahedronGeometry(1, 3)), cup = new THREE.LatheGeometry([[0, 0], [0.36, 0], [0.34, 0.1], [0.17, 0.2], [0.14, 0.62], [0.24, 0.74], [0.44, 0.92], [0.47, 1.0], [0.4, 1.0], [0.3, 0.88], [0, 0.84]].map(p => new THREE.Vector2(...p)), 20);
  const heats = [], bowl = (g, b) => { const y = H(b.x, b.z); mesh(g, cup, stone, b.x, y - 0.06, b.z); const m = view.flame(0.66); m.position.set(b.x, y + 0.8, b.z); const h = { m, x: b.x, y: y + 1.3, z: b.z, group: g }; heats.push(h); return h; };
  // 足あと：点の列に沿って、左右交互に置く
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), tracks = (g, path) => {
    const at = []; let side = 1, left = 0; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z); for (; left < d; left += 0.62) { const t = left / d; at.push([a.x + (b.x - a.x) * t + Math.cos(ry) * 0.12 * side, a.z + (b.z - a.z) * t - Math.sin(ry) * 0.12 * side, ry]); side = -side; } left -= d; }
    const m = new THREE.InstancedMesh(once('foot', () => new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2)), trace, at.length); at.forEach(([x, z, ry], i) => m.setMatrixAt(i, M.compose(V.set(x, H(x, z) + 0.02, z), Q.setFromUnitVectors(up, S.set(...w.normalAt(x, z, 0.5))).multiply(Q2.setFromAxisAngle(up, ry)), S.set(0.11, 1, 0.17)))); m.receiveShadow = true; m.renderOrder = 1; m.frustumCulled = false; g.add(m); };
  const tablet = (g, t, wide = 1.9) => { const m = mesh(g, block, stone, t.x, H(t.x, t.z) - 0.2, t.z); m.scale.set(wide, 3, 0.7); m.rotation.y = t.ry; return [t.x + Math.sin(t.ry) * 0.42, H(t.x, t.z) + 1.6, t.z + Math.cos(t.ry) * 0.42]; };

  /* 種類ごとの形。作って、「毎コマの合わせ方」を返す */
  const LOOK = {
    relay: (p, g) => { if (p.source) bowl(g, p.source).always = true; const l = p.bowls.map(b => bowl(g, b)); return q => l.forEach((h, i) => { h.on = q.flags.has(`l${p.id}_${i}`); }); },
    snow: (p, g) => {
      if (p.source) bowl(g, p.source).always = true; const heap = mesh(g, ballGeo, snowMat, p.mound.x, H(p.mound.x, p.mound.z) - 0.1, p.mound.z); heap.scale.set(1.4, 0.75, 1.2); const balls = p.dishes.map(() => mesh(g, ballGeo, snowMat, 0, 0, 0)), was = balls.map(() => new THREE.Vector3(1e9, 0, 0)), axis = new THREE.Vector3();
      const rings = p.dishes.map(d => { const y = H(d.x, d.z); mesh(g, disc(1.1, 0.2), stone, d.x, y + 0.02, d.z); return mesh(g, hoop(d.show, 0.022), cold, d.x, y + 0.12 + d.show, d.z, false); });
      return (q, time) => { p.balls.forEach((b, i) => { const m = balls[i], dx = b.x - was[i].x, dz = b.z - was[i].z, d = Math.hypot(dx, dz); if (d > 1e-5 && d < 2) m.quaternion.premultiply(Q.setFromAxisAngle(axis.set(dz / d, 0, -dx / d), d / b.r)); was[i].set(b.x, 0, b.z); m.scale.setScalar(b.r); m.position.set(b.x, H(b.x, b.z) + b.r * 0.93 + (p.seat.includes(i) ? 0.1 : 0), b.z); }); rings.forEach((m, k) => { m.material = p.seat[k] >= 0 ? warm : p.power ? cold : dark; m.rotation.y = time * 0.5; }); };
    },
    ring: (p, g) => {
      const marks = p.stones.map((s, a) => { const d = Math.hypot(p.x - s.x, p.z - s.z), dx = (p.x - s.x) / d, dz = (p.z - s.z) / d; let wide = 1.25; if (p.pillars) { for (let n = 0; n < w.stones.length; n += 6) if (Math.hypot(w.stones[n] - s.x, w.stones[n + 2] - s.z) < 0.1) wide = w.stones[n + 4]; } else pillar(g, s.x, s.z, wide, 2 + (a * 7 % 5) * 0.16, Math.atan2(dx, dz)); const k = wide * 0.44 + 0.03; return glyph(g, a, p.pillars ? 0.95 : 0.8, dim, s.x + dx * k, H(s.x, s.z) + 1.3, s.z + dz * k, Math.atan2(dx, dz)); });
      const at = tablet(g, p.tell), tells = p.stones.map((_, a) => glyph(g, a, 1.25, hot, ...at, p.tell.ry)), step = pad(g, p.tell.px, p.tell.pz, 1.25, cold);
      return q => { const on = q.solved(p.id) ? null : sequence(p.v[0], p.stones.length, p.len).slice(0, p.v[1]); marks.forEach((m, a) => { m.material = !on || on.includes(a) ? hot : dim; }); tells.forEach((m, a) => { m.visible = p.show === a; }); step.material = p.t > 0 || !on ? warm : p.power ? cold : dark; };
    },
    plates: (p, g) => { const l = p.plates.map(s => pad(g, s.x, s.z, 1.15, cold)); return q => l.forEach((m, i) => { const t = q.solved(p.id) ? 1 : p.left[i]; m.material = t > 0 ? warm : cold; const k = q.solved(p.id) || !p.hold ? 1 : t > 0 ? 0.25 + 0.75 * Math.min(1, t / p.hold) : 1; m.scale.set(k, 1, k); }); },
    echo: (p, g) => { pillar(g, p.x, p.z, 0.95, 1.1, 0.4); const core = mesh(g, lump, gold, p.x, H(p.x, p.z) + 1.35, p.z); core.scale.setScalar(0.24); const l = p.stones.map((s, a) => { const ry = Math.atan2(p.x - s.x, p.z - s.z); pillar(g, s.x, s.z, 0.95, 1.5, ry); return glyph(g, a, 0.62, dim, s.x + Math.sin(ry) * 0.43, H(s.x, s.z) + 0.95, s.z + Math.cos(ry) * 0.43, ry); }); return (q, time) => { l.forEach((m, a) => { const on = p.show === a || q.solved(p.id); m.material = on ? hot : dim; m.scale.setScalar(on ? 1.12 : 1); }); core.position.y = H(p.x, p.z) + 1.4 + Math.sin(time * 2) * 0.05; core.visible = p.power; }; },
    mirror: (p, g) => {
      const y = H(p.x, p.z), first = cellAt(p, p.src * p.w), end = cellAt(p, p.goal), sx = first.x - p.s; pillar(g, sx, first.z, 0.8, 0.8, 0); const lamp = mesh(g, lump, gold, sx, y + 1.05, first.z); lamp.scale.setScalar(0.2); pillar(g, end.x, end.z, 0.8, 0.7, 0); const orb = mesh(g, lump, slate, end.x, y + 1.05, end.z); orb.scale.setScalar(0.32);
      const pane = once('pane', () => new THREE.BoxGeometry(1.35, 0.95, 0.05)), rim = once('rim', () => new THREE.BoxGeometry(1.47, 1.07, 0.035)), l = p.at.map((c, i) => { const s = cellAt(p, c), b = new THREE.Group(); b.position.set(s.x, y + 1.02, s.z); g.add(b); mesh(b, rim, wood, 0, 0, 0); mesh(b, pane, glass, 0, 0, 0); mesh(g, disc(0.4, 0.44), stone, s.x, y + 0.2, s.z); b.rotation.y = p.v[i] ? -Math.PI / 4 : Math.PI / 4; return b; });
      const rays = Array.from({ length: 16 }, () => mesh(g, once('ray', () => new THREE.BoxGeometry(1, 0.045, 0.045)), ray, 0, 0, 0, false)), xz = ([a, b]) => [p.x + (a - (p.w - 1) / 2) * p.s, p.z + (b - (p.w - 1) / 2) * p.s];
      return (q, time, dt) => { l.forEach((b, i) => { b.rotation.y += ((p.v[i] ? -1 : 1) * Math.PI / 4 - b.rotation.y) * (1 - Math.exp(-dt * 12)); }); const [path, ok] = beam(p, p.v); rays.forEach((m, i) => { m.visible = p.power && i < path.length - 1; if (!m.visible) return; const a = xz(path[i]), b = xz(path[i + 1]); m.position.set((a[0] + b[0]) / 2, y + 1.05, (a[1] + b[1]) / 2); m.scale.x = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1])); m.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]); }); lamp.visible = p.power; orb.material = ok && p.power ? gold : slate; };
    },
    tiles: (p, g) => { const y = H(p.x, p.z), t = once('tile' + p.s, () => new THREE.BoxGeometry(p.s * 0.92, 0.12, p.s * 0.92)), l = p.v.map((_, i) => { const c = cellAt(p, i); return mesh(g, t, slate, c.x, y + 0.02, c.z); }), tops = p.v.map((_, i) => { const c = cellAt(p, i); return mesh(g, once('top' + p.s, () => new THREE.PlaneGeometry(p.s * 0.8, p.s * 0.8).rotateX(-Math.PI / 2)), glowTile, c.x, y + 0.085, c.z, false); }); return () => { l.forEach(m => { m.position.y = y + 0.02; }); tops.forEach((m, i) => { m.visible = !!p.v[i] && (p.power || !p.why); }); }; },
    stroke: (p, g) => { const y = H(p.x, p.z), l = p.on.map((on, i) => { if (!on) return null; const c = cellAt(p, i); mesh(g, once('tile' + p.s, () => new THREE.BoxGeometry(p.s * 0.92, 0.12, p.s * 0.92)), slate, c.x, y + 0.02, c.z); return mesh(g, once('top' + p.s, () => new THREE.PlaneGeometry(p.s * 0.8, p.s * 0.8).rotateX(-Math.PI / 2)), glowTile, c.x, y + 0.085, c.z, false); }); return () => l.forEach((m, i) => { if (m) m.visible = !!p.v[i]; }); },
    trail: (p, g) => {
      pillar(g, p.x, p.z, 0.7, 1.2, 0.3); glyph(g, 5, 0.5, dim, p.x + Math.sin(0.3) * 0.33, H(p.x, p.z) + 0.8, p.z + Math.cos(0.3) * 0.33, 0.3); p.trails.forEach(t => tracks(g, t)); const e = p.ends[p.real], y = H(e.x, e.z), box = new THREE.Group(); box.position.set(e.x, y, e.z); box.rotation.y = 0.6; g.add(box); mesh(box, once('chest', () => new THREE.BoxGeometry(0.8, 0.42, 0.52)), wood, 0, 0.2, 0); const lid = mesh(box, once('lid', () => new THREE.CylinderGeometry(0.26, 0.26, 0.8, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)), wood, 0, 0.42, -0.1); lid.rotation.x = -0.7; mesh(box, lump, gold, 0, 0.4, 0).scale.set(0.3, 0.12, 0.18);
      const pits = Array.from({ length: 6 }, () => { const m = mesh(g, once('pit', () => new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2)), hole, 0, 0, 0, false); m.visible = false; return m; }); return q => { box.visible = q.solved(p.id); pits.forEach((m, i) => { const d = p.dug?.[i]; m.visible = !!d; if (d) m.position.set(d.x, H(d.x, d.z) + 0.03, d.z); }); };
    },
    count: (p, g) => {
      const SHAPE = [c => { const y = H(c.x, c.z); for (const [h, r] of [[0.36, 0.42], [0.98, 0.3], [1.4, 0.2]]) mesh(g, ballGeo, snowMat, c.x, y + h, c.z).scale.setScalar(r); const a = (c.x * 7 + c.z * 3) % TAU; for (const s of [-1, 1]) mesh(g, lump, coal, c.x + Math.sin(a + s * 0.35) * 0.19, y + 1.45, c.z + Math.cos(a + s * 0.35) * 0.19, false).scale.setScalar(0.028); const n = mesh(g, once('nose', () => new THREE.ConeGeometry(0.035, 0.2, 8).rotateX(Math.PI / 2)), carrot, c.x + Math.sin(a) * 0.27, y + 1.39, c.z + Math.cos(a) * 0.27); n.rotation.y = a; }, c => { const y = H(c.x, c.z); [[0.13, 0.46], [0.4, 0.36], [0.63, 0.27], [0.82, 0.18]].forEach(([h, r], i) => { const m = mesh(g, ballGeo, stone, c.x + (i % 2) * 0.03, y + h, c.z); m.scale.set(r, r * 0.42, r * 0.9); m.rotation.y = i * 1.7 + c.x; }); }, c => { const y = H(c.x, c.z); mesh(g, once('pole', () => new THREE.CylinderGeometry(0.03, 0.04, 2.3, 8)), wood, c.x, y + 1.1, c.z); mesh(g, once('cloth', () => new THREE.PlaneGeometry(0.8, 0.5).translate(0.42, 0, 0)), red, c.x, y + 1.95, c.z).rotation.y = c.x + c.z; }];
      p.groups.forEach((l, i) => l.forEach(SHAPE[i])); const back = p.ry + Math.PI, l = p.dials.map((d, i) => { pillar(g, d.x, d.z, 0.85, 1.1, back); glyph(g, 10 + i, 0.56, dim, d.x + Math.sin(back) * 0.4, H(d.x, d.z) + 0.62, d.z + Math.cos(back) * 0.4, back); return sign(g, 0.62, d.x, H(d.x, d.z) + 1.55, d.z); }); return q => l.forEach((m, i) => m.write(String(p.v[i]), q.solved(p.id)));
    },
    scale: (p, g) => {
      const y = H(p.x, p.z); mesh(g, disc(1.05, 0.9), stone, p.x, y + 0.4, p.z); const goal = sign(g, 0.95, p.x, y + 2.75, p.z), sum = sign(g, 0.6, p.x, y + 1.95, p.z), l = p.stones.map(s => { const m = mesh(g, ballGeo, stone, s.x, 0, s.z), r = 0.2 + s.w * 0.022; m.scale.set(r, r * 0.85, r); const t = sign(g, 0.44, s.x, 0, s.z); t.write(String(s.w), false); return { m, t, r }; });
      return q => { goal.write(String(p.target)); sum.write(String(p.stones.reduce((n, s, i) => n + (p.v[i] ? s.w : 0), 0)), q.solved(p.id)); l.forEach(({ m, t, r }, i) => { const s = p.stones[i], a = i / l.length * TAU, up_ = p.v[i], x = up_ ? p.x + Math.sin(a) * 0.62 : s.x, z = up_ ? p.z + Math.cos(a) * 0.62 : s.z; m.visible = t.visible = !(q.load?.id === p.id && q.load.i === i) && !q.taken(p.id, i); m.position.set(x, (up_ ? y + 0.86 : H(x, z)) + r * 0.7, z); t.position.set(x, m.position.y + r + 0.27, z); }); };
    },
    star: (p, g) => {
      const at = tablet(g, p.tell, p.w > 3 ? 2.4 : 2), dot = once('dot', () => new THREE.CircleGeometry(0.1, 20)), s = 0.42, rows = 3; for (let i = 0; i < p.w * rows; i++) { const x = (i % p.w - (p.w - 1) / 2) * s, h = (1 - Math.floor(i / p.w)) * s, m = mesh(g, i ? dot : once('dot0', () => new THREE.RingGeometry(0.12, 0.17, 24)), p.key.includes(i) ? warm : i ? dark : cold, at[0] - x, at[1] + h, at[2] - 0.02, false); m.rotation.y = Math.PI; m.renderOrder = 3; }
      const l = p.stones.map((c, i) => { const tall = i === p.map[0] ? 1.45 : 0.55; pillar(g, c.x, c.z, 0.78, tall, 0, 1); const m = mesh(g, once('cap', () => new THREE.CircleGeometry(0.24, 24).rotateX(-Math.PI / 2)), dark, c.x, H(c.x, c.z) + tall + 0.06, c.z, false); m.renderOrder = 3; return m; }); return () => l.forEach((m, i) => { m.material = p.v[i] ? warm : dark; m.visible = true; });
    },
  };
  const glowTile = plain({ color: col(3.2, 1.9, 0.75) });
  // かざり：謎と関係のない仕掛け
  const TOY = {
    bell: (d, g) => { const y = H(d.x, d.z), r = new THREE.Group(); r.position.set(d.x, y, d.z); r.rotation.y = d.ry; g.add(r); for (const s of [-1, 1]) mesh(r, once('bpost', () => new THREE.BoxGeometry(0.16, 2.2, 0.16)), wood, s * 0.8, 1.05, 0); mesh(r, once('bbar', () => new THREE.BoxGeometry(2, 0.16, 0.2)), wood, 0, 2.15, 0); const b = new THREE.Group(); b.position.y = 2.05; r.add(b); mesh(b, once('bell', () => new THREE.LatheGeometry([[0.02, 0], [0.16, -0.03], [0.22, -0.16], [0.26, -0.42], [0.37, -0.62], [0.33, -0.62], [0.2, -0.4], [0, -0.1]].map(p => new THREE.Vector2(...p)), 24)), metal, 0, -0.05, 0); return t => { b.rotation.x = t.t < 5 ? Math.sin(t.t * 7) * 0.6 * Math.exp(-t.t * 0.7) : 0; }; },
    totem: (d, g) => { const r = new THREE.Group(); r.position.set(d.x, H(d.x, d.z) - 0.1, d.z); r.rotation.y = d.ry; g.add(r); mesh(r, block, stone, 0, 0, 0).scale.set(0.95, 2.3, 0.8); const e = [-1, 1].map(s => glyph(r, 5, 0.34, dim, s * 0.2, 1.75, 0.41, 0)); glyph(r, 3, 0.4, dim, 0, 1.25, 0.43, 0); return (t, time, dt, me) => { if (t.see) { const a = Math.atan2(me.x - d.x, me.z - d.z) - r.rotation.y; r.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 0.9)); } e.forEach(m => { m.material = t.see ? hot : dim; }); }; },
    lamp: (d, g) => { pillar(g, d.x, d.z, 0.9, 1.3, d.ry); const m = glyph(g, d.seed, 0.6, dim, d.x + Math.sin(d.ry) * 0.41, H(d.x, d.z) + 0.85, d.z + Math.cos(d.ry) * 0.41, d.ry); return t => { m.material = t.on ? hot : dim; }; },
    plate: (d, g) => { const m = pad(g, d.x, d.z, 1.15, cold); return t => { m.material = t.on ? warm : cold; }; },
    prints: (d, g) => { tracks(g, d.path); return () => {}; },
    slab: (d, g) => { const at = tablet(g, d); glyph(g, d.seed, 1.1, dim, ...at, d.ry); return () => {}; },
  };

  // ── 持ち運ぶ道具：ランタン・スコップ・部品（記号のついた小さな石）──
  const items = [], itemShape = it => {
    const g = new THREE.Group(); scene.add(g);
    if (it.kind === 'lantern') { mesh(g, disc(0.13, 0.05), metal, 0, 0.03, 0); mesh(g, disc(0.12, 0.05), metal, 0, 0.36, 0); for (let i = 0; i < 4; i++) mesh(g, once('bar', () => new THREE.BoxGeometry(0.02, 0.32, 0.02)), metal, Math.sin(i * TAU / 4) * 0.12, 0.2, Math.cos(i * TAU / 4) * 0.12, false); mesh(g, lump, once('core', () => plain({ color: col(6, 3.6, 1.3) })), 0, 0.19, 0, false).scale.set(0.07, 0.1, 0.07); mesh(g, hoop(0.09, 0.012), metal, 0, 0.47, 0, false); }
    else if (it.kind === 'shovel') { const s = mesh(g, once('shaft', () => new THREE.CylinderGeometry(0.022, 0.022, 1, 8)), wood, 0, 0.62, 0); mesh(g, once('grip', () => new THREE.BoxGeometry(0.2, 0.04, 0.04)), wood, 0, 1.12, 0); mesh(g, once('head', () => new THREE.BoxGeometry(0.24, 0.32, 0.03)), slate, 0, 0.1, 0); s.castShadow = true; }
    else { const k = it.to % 9, m = mesh(g, block, stone, 0, 0, 0); m.scale.set(0.42, 0.5, 0.3); glyph(g, k, 0.3, hot, 0, 0.26, 0.17, 0); glyph(g, k, 0.3, hot, 0, 0.26, -0.17, Math.PI); }
    return g;
  };
  const slots = new Map(), ringAt = mesh(scene, flatHoop(0.62, 0.02), warm, 0, -99, 0, false), beamGeo = new THREE.CylinderGeometry(0.35, 0.7, 45, 16, 1, true).translate(0, 22, 0), beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; void main(){ float a=pow(1.-vU.y,1.7)*.20; gl_FragColor=vec4(vec3(1.5,1.05,.55)*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const fires = FIRES.map(f => { const m = view.flame(1); m.position.set(f.x, H(f.x, f.z), f.z); return m; }), stickGeo = new THREE.CylinderGeometry(0.028, 0.02, 0.5, 8), hands = Array.from({ length: 4 }, () => { const s = new THREE.Mesh(stickGeo, wood), f = view.flame(0.34), r = new THREE.Mesh(ballGeo, stone); s.castShadow = r.castShadow = true; s.visible = r.visible = false; scene.add(s, r); return { s, f, r }; });
  const cells = new Map(), toys = new Map();

  /* q：謎の状態／me：自分／people：自分と仲間の手もと [{ x, y, z, ry, torch: 火ののこりの割合（なければ 0）, load: 持っている物の番号, mine }]／aim：いまさわれる物 */
  function sync(q, me, time, dt, people, aim) {
    const d2 = p => Math.hypot(p.x - me.x, p.z - me.z), lights = []; let built = false;
    for (const p of q.list) {
      const near = d2(p) - p.r < FAR; let c = cells.get(p.id); if (near && !c && !built) { built = true; const g = new THREE.Group(); scene.add(g); c = { g, fit: LOOK[p.kind](p, g) }; cells.set(p.id, c); if (p.guard) { c.guard = pad(g, p.guard.x, p.guard.z, 1.15, pair); const m = glyph(g, 9, 1.1, dim, p.guard.x, H(p.guard.x, p.guard.z) + 0.1, p.guard.z, 0); m.rotation.x = -Math.PI / 2; } if (p.slot) { pillar(g, p.slot.x, p.slot.z, 0.75, 0.75, 0.2, 1); c.slot = mesh(g, flatHoop(0.3, 0.025), cold, p.slot.x, H(p.slot.x, p.slot.z) + 0.82, p.slot.z, false); c.part = itemShape({ to: p.id }); c.part.removeFromParent(); g.add(c.part); c.part.position.set(p.slot.x, H(p.slot.x, p.slot.z) + 0.76, p.slot.z); } const b = new THREE.Mesh(beamGeo, beamMat); b.position.set(p.x, H(p.x, p.z), p.z); b.frustumCulled = false; g.add(b); c.beam = b; }
      if (!c) continue; if (!(c.g.visible = near)) continue; c.fit(q, time, dt); c.beam.visible = q.solved(p.id); if (c.guard) c.guard.material = p.why === 'guard' ? pair : warm; if (c.slot) { const set = q.flags.has('k' + p.id) || q.solved(p.id); c.part.visible = set; c.slot.material = set ? warm : cold; }
    }
    for (const t of q.toys) { const i = q.toys.indexOf(t), near = d2(t) < FAR; let c = toys.get(i); if (near && !c && !built) { built = true; const g = new THREE.Group(); scene.add(g); toys.set(i, c = { g, fit: TOY[t.kind](t, g) }); } if (c && (c.g.visible = near)) c.fit(t, time, dt, me); }
    // 火：近いものから、明かりを置く候補にする
    fires.forEach((m, i) => { m.visible = q.flags.has('f' + i) && d2(FIRES[i]) < 320; if (m.visible) lights.push({ x: FIRES[i].x, y: m.position.y + 0.9, z: FIRES[i].z, fire: true, power: 24, d: d2(FIRES[i]) }); });
    for (const h of heats) { h.m.visible = h.group.visible && (h.always || h.on) && d2(h) < FAR; if (h.m.visible) lights.push({ ...h, m: null, group: null, power: 13, d: d2(h) }); }
    // 手に持っている物
    const inHand = new Map(); hands.forEach(({ s, f, r }, i) => {
      const h = people[i]; s.visible = f.visible = !!(h?.torch); r.visible = false; if (!h) return;
      if (h.torch) { s.position.set(h.x, h.y + 0.12, h.z); f.position.set(h.x, h.y + 0.3, h.z); f.scale.setScalar(0.34 * (0.45 + 0.55 * h.torch)); lights.push({ x: h.x, y: h.y + 0.5, z: h.z, power: 15, d: h.mine ? -2 : d2(h) }); }
      if (h.load >= ITEM) inHand.set(h.load - ITEM, h); else if (h.load) { const p = q.list[Math.floor((h.load - 1) / 16)], c = p?.stones?.[(h.load - 1) % 16]; if (c?.w) { const k = 0.2 + c.w * 0.022; r.visible = true; r.scale.set(k, k * 0.85, k); r.position.set(h.x + Math.sin(h.ry) * 0.12, h.y - 0.02, h.z + Math.cos(h.ry) * 0.12); } }
    });
    q.items.forEach((it, i) => {
      const g = items[i] ||= itemShape(it), h = inHand.get(i); g.visible = !!h || (q.lies(it) && d2(it) < FAR); if (!g.visible) return;
      if (h) { g.position.set(h.x + Math.sin(h.ry) * 0.06, h.y - (it.kind === 'lantern' ? 0.5 : it.kind === 'shovel' ? 0.55 : 0.2), h.z + Math.cos(h.ry) * 0.06); g.rotation.set(it.kind === 'lantern' ? Math.sin(time * 3.1) * 0.08 : 0, h.ry, it.kind === 'lantern' ? Math.sin(time * 2.3) * 0.1 : 0); } else { g.position.set(it.x, H(it.x, it.z), it.z); g.rotation.set(it.kind === 'shovel' ? 0.18 : 0, i * 1.3, it.kind === 'shovel' ? 0.12 : 0); }
      if (it.kind === 'lantern') lights.push({ x: g.position.x, y: g.position.y + 0.45, z: g.position.z, power: 34, wide: 30, d: h?.mine ? -1 : d2(g.position) - (h ? 6 : 0) });
    });
    const at = aim?.at; ringAt.visible = !!at; if (at) { ringAt.position.set(at.x, H(at.x, at.z) + 0.09, at.z); ringAt.scale.setScalar(1 + Math.sin(time * 5) * 0.06); }
    const cam = view.camera; if (cam) for (const m of faces) if (m.parent.visible) m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z);
    view.warm(lights.filter(l => l.d < 70).sort((a, b) => a.d - b.d).slice(0, 2));
  }
  function reset() { for (const m of [cells, toys]) { for (const c of m.values()) { c.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); scene.remove(c.g); } m.clear(); } for (const h of heats) scene.remove(h.m); heats.length = faces.length = 0; items.forEach(g => scene.remove(g)); items.length = 0; }
  return { sync, reset, get built() { return cells.size; } };
}
