/* もふもふ冒険 2：門の庭（plates）の見た目だけ。規則は adventure2-k-plates.js。口の説明は tools/adv2/README.md
   石だたみの部屋を、生け垣（まわりは人より高くて雪をかぶり、中は腰までで緑のまま）と、門で区切る。
   門は 2 つの形：鉄の格子（せり上がる）・平たい石の台（せり上がる。上を歩ける）。閉じた門の上のふちは白く、開いた門は床と同じ高さで暗い。
   つながった石は、真ちゅうのふちと、床にともる細いみぞ。入れかわっている印は、石でも門でも、同じ琥珀の色に光る
   目のある門：印の両わきに、石の目。見られている間は開いていて、動きたいのに動けない時は、門がガタガタふるえる。だれが、どちらを見ているかは、床の光のすじで分かる（自分は青白く、ふくろうは琥珀）
   見られている石は、のっても沈まずに、ガタガタふるえる。体の向きは、足もとの矢。ふくろうの光を体でさえぎっている間は、足もとに輪がともる
   門の上のふくろうは、門が開くと、いっしょに床の下へ沈む。門の印がかくれないように、少しわきにとまる
   赤いひも：2 人の手もとから、通った部屋のまん中を通る、よった毛糸。2 度通った所は 2 本にならぶ。残りの長さは、自分のわきの、まいた輪の数（1 つが部屋 1 つぶん）
   カメラと自分の間の、まわりの高い生け垣は、低く沈む（床の石と印が見えるように。見下ろしている時は、沈まない） */
import { gridAt, STEP } from './adventure2-kit.js?v=5.00';
import { lit } from './adventure2-scene.js?v=5.00';
import { noise } from './adventure2-world.js?v=5.00';
import { SIZE, TOP, RAISE, LOW, SHUT, OPEN, SLAB, ease, field, middle, carries } from './adventure2-k-plates.js?v=5.00';

const TALL = 1.5, GATE = TOP - 0.07, WIDE = SIZE - 0.56;                          // 高い生け垣・閉じた門の高さ／柱の間（m）
const BARS = [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8], RAILS = [0.3, 1.2], PUFF = 10, DOT = 0.34, DOTS = 6, YARN = 170, SPAN = 0.15;   // 格子の、たての棒の場所・横の棒の高さ／床の光のすじの、点の間・部屋 1 つの点の数／ひもの粒の数・間
const toward = (dt, speed) => 1 - Math.exp(-dt * speed);

// ── 絵と形（島で 1 度だけ作る）──
const canvas = (T, size, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = size; let n = 11; draw(c.getContext('2d'), () => (n = n * 16807 % 2147483647) / 2147483647, size);
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; x.wrapS = x.wrapT = T.RepeatWrapping; return x;
};
// 生け垣の葉：暗い枝の上に、濃い緑の小さな葉を重ね、上のほうの葉には霜がつく
function leaves(c, rnd, w) {
  c.fillStyle = '#0c150f'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w, y = rnd() * w, k = i / 5200, frost = rnd() < 0.05 + 0.16 * (1 - y / w), g = 34 + k * 62 + rnd() * 26;
    c.fillStyle = frost ? `rgba(206,222,232,${0.35 + rnd() * 0.4})` : `rgb(${g * 0.52 + 4 | 0},${g * 0.74 + 4 | 0},${g * 0.56 + 6 | 0})`;
    c.beginPath(); c.ellipse(x, y, 5 + rnd() * 4, 1.8 + rnd() * 1.6, rnd() * 6.3, 0, 6.3); c.fill();
  }
}
// 石：まだらと、細いひび
function rock(c, rnd, w) {
  c.fillStyle = '#a9adb4'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '10,14,22'},${0.03 + rnd() * 0.08})`; c.beginPath(); c.arc(rnd() * w, rnd() * w, rnd() ** 3 * 10 + 0.6, 0, 7); c.fill(); }
  for (let i = 0; i < 9; i++) {
    let x = rnd() * w, y = rnd() * w, a = rnd() * 7; c.strokeStyle = 'rgba(16,20,30,0.35)'; c.lineWidth = 1 + rnd(); c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += rnd() * 1.4 - 0.7; x += Math.cos(a) * 15; y += Math.sin(a) * 15; c.lineTo(x, y); } c.stroke();
  }
}
// 1×1×1 の、でこぼこした箱（底が y 0）。round：上のかどを丸める強さ
function bush(T, round, rough, seed) {
  const g = new T.BoxGeometry(1, 1, 1, 14, 8, 6).translate(0, 0.5, 0), { position: p } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 5 + y * 3, z * 4 + y * 5, seed) * rough, top = Math.max(0, y - 0.55) / 0.45, in_ = 1 - round * top * top;
    p.setXYZ(i, x * (1 + n * 0.05), y * (1 + (y > 0.9 ? n * 0.12 : 0)) - (Math.abs(z) > 0.3 ? round * 0.12 * top : 0), z * in_ * (1 + n * 0.5));
  }
  g.computeVertexNormals(); return g;
}
// つもった雪：上がなだらかに丸い
function drift(T) {
  const g = new T.BoxGeometry(1, 1, 1, 16, 3, 8).translate(0, 0.5, 0), { position: p } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 2.2 + 3, z * 1.7, 77), top = 1 - 0.75 * Math.abs(z * 2) ** 3 - 0.6 * Math.abs(x * 2) ** 12;
    p.setXYZ(i, x * (1 + 0.02 * n), y * Math.max(0.12, top) * (1 + 0.35 * n), z * (1 + 0.16 * noise(x * 4, y + z * 2, 78)));
  }
  g.computeVertexNormals(); return g;
}
// 石のふくろう i を、at に、向き d へ向けて置く：体・頭・耳 2 つ・つばさ 2 つ・白い顔とむねと、光る目。灰色の柱と見まちがえないように、羽は赤茶（うしろからでも、耳と色で分かる）
const OWL = [[0, 0.32, 0, 0.3, 0.4, 0.27, 1], [0, 0.82, 0.03, 0.29, 0.23, 0.25, 1], [-0.21, 1.03, 0, 0.055, 0.15, 0.06, 0.6], [0.21, 1.03, 0, 0.055, 0.15, 0.06, 0.6], [-0.27, 0.36, -0.03, 0.1, 0.3, 0.2, 0.6], [0.27, 0.36, -0.03, 0.1, 0.3, 0.2, 0.6], [0, 0.83, 0.15, 0.22, 0.18, 0.15, 0], [0, 0.34, 0.12, 0.2, 0.3, 0.18, 0]], OWLS = OWL.length;   // [右, 高さ, 前, 幅, 高さ, 奥ゆき, 羽の色のこさ（0 は白）]
function perch({ d }, i, at, stone, gem, INK, col) {
  const ry = Math.atan2(-STEP[d][0], -STEP[d][1]), put = (r, up, fwd) => [at.x + Math.sin(ry) * fwd + Math.cos(ry) * r, at.y + up, at.z + Math.cos(ry) * fwd - Math.sin(ry) * r];
  OWL.forEach(([r, up, fwd, a, b, c, k], j) => { stone.put(i * OWLS + j, ...put(r, up, fwd), a, b, c, ry); stone.tint(i * OWLS + j, k ? col(0.62 * k, 0.34 * k, 0.22 * k) : col(1.5, 1.4, 1.25)); });
  for (const j of [0, 1]) { gem.put(i * 2 + j, ...put(j ? 0.11 : -0.11, 0.87, 0.27), 0.08, 0.09, 0.05, ry); gem.tint(i * 2 + j, INK.warm); }
}
const shared = t => t.geo('plates', () => {
  const T = t.THREE, leaf = canvas(T, 256, leaves), grey = canvas(T, 256, rock), std = o => lit(new T.MeshStandardMaterial(o));
  return {
    hedge: bush(T, 0.25, 1, 41), cap: drift(T), leaf: std({ map: leaf, bumpMap: leaf, bumpScale: 5, roughness: 0.95 }),
    slab: std({ map: grey, bumpMap: grey, bumpScale: 2, roughness: 0.85, emissive: 0x1c2740, emissiveMap: grey }), iron: std({ color: 0x343a44, roughness: 0.42, metalness: 0.7, emissive: 0x24354f }), yarn: std({ color: 0xc4242e, roughness: 0.95, emissive: 0x5a0d14 }), bead: new T.IcosahedronGeometry(1, 1),
  };
});

export default {
  build: (p, g, t, s) => {
    const { INK, many, mesh, mat, form, col } = t, own = shared(t), PALE = col(1.15, 1.18, 1.25), DEEP = col(0.2, 0.24, 0.34), DULL = col(0.42, 0.46, 0.56), BRASS = col(2.1, 1.35, 0.5), GLOW = col(1.25, 0.72, 0.24), EDGE = col(1.05, 1.2, 1.5), COLD = col(0.95, 1.4, 2.1), f = field(p.st[s]), { w, h } = f.g, y0 = t.H(p.x, p.z);
    const rooms = f.next.map((_, i) => i === f.out ? null : middle(p, f, i)), slab = f.form === 'slab';
    const doors = f.gates.map(e => ({ ...e, ...gridAt(p, f.g, e.c, e.r), ry: e.upright ? Math.PI / 2 : 0 })), aloof = f.owls.map(o => { const e = doors[o.gate]; return e ? { x: -0.42 * Math.cos(e.ry), z: 0.42 * Math.sin(e.ry) } : { x: 0, z: 0 }; }), rows = f.hedges.map(e => ({ ...e, ...gridAt(p, f.g, e.c, e.r), ry: e.upright ? Math.PI / 2 : 0 })), high = rows.filter(e => e.tall);
    const posts = Array.from({ length: (w + 1) * (h + 1) }, (_, i) => {
      const c = i % (w + 1) - 0.5, r = Math.floor(i / (w + 1)) - 0.5, by = [...f.hedges, ...f.gates].filter(e => Math.hypot(e.c - c, e.r - r) < 0.6); return { ...gridAt(p, f.g, c, r), up: by.some(e => e.tall) ? TALL + 0.08 : by.some(e => e.mark) ? TOP - 0.02 : by.length ? LOW + 0.08 : 0.26 };
    });
    const shade = i => { const k = 0.62 + 0.1 * noise(i * 7.3, i * 3.1, 9); return col(k, k * 1.02, k * 1.08); };
    // 動かない物：石だたみ・生け垣・柱・雪・つながった石のみぞ。雪は、高い物だけにつもる（見はらしで、低い生け垣は緑、高い生け垣は白に見える）
    const pairs = f.stones.filter(k => k.end === 1).map(k => [rooms[k.twin], rooms[k.cell]]), links = pairs.flatMap(([a, b]) => { const n = Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 0.3), ry = -Math.atan2(b.z - a.z, b.x - a.x); return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n, ry })); });
    const S = f.out, G = S + f.stones.length * 2, boxes = many(g, form.box, own.slab, G + doors.length * 2), W = links.length + doors.length * 2, sights = f.eye ? 1 + f.owls.length : 0;
    const groove = many(g, form.box, mat.glow, W + sights * 5 * DOTS || 1, false);          // みぞの光・閉じた門の上のふちの線（夜でも分かるように）・目の光のすじ
    rooms.forEach((c, i) => { if (i < f.out) { boxes.put(i, c.x, y0 - 0.03, c.z, SIZE - 0.16, 0.12, SIZE - 0.16); boxes.tint(i, shade(i)); } }); links.forEach((e, i) => { groove.put(i, e.x, y0 + 0.07, e.z, 0.2, 0.03, 0.09, e.ry); groove.tint(i, GLOW); });
    const hedge = many(g, own.hedge, own.leaf, rows.length), snow = many(g, own.cap, mat.snow, high.length + posts.length), pillar = many(g, form.block, mat.stone, posts.length + (slab ? doors.length : 0));
    rows.forEach((e, i) => hedge.put(i, e.x, y0 - 0.04, e.z, WIDE + 0.12, e.tall ? TALL : LOW, e.tall ? 0.56 : 0.44, e.ry)); high.forEach((e, i) => snow.put(i, e.x, y0 + TALL - 0.14, e.z, WIDE + 0.1, 0.2, 0.56, e.ry));
    posts.forEach((e, i) => { pillar.put(i, e.x, y0 - 0.1, e.z, 0.56, e.up + 0.1, 0.56, slab ? 0 : i); if (e.up > TALL) snow.put(high.length + i, e.x, y0 + e.up - 0.05, e.z, 0.54, 0.15, 0.52, i); });
    // 石と門：丸い石は円ばん、角い石は四角いばん。印は、石 1 つずつと、門の上・両がわ
    const disc = many(g, form.disc, own.slab, f.stones.length * 2 || 1), BAR = BARS.length * 2 + RAILS.length, metal = many(g, form.box, own.iron, slab ? 1 : doors.length * BAR || 1);
    const N = f.stones.length, STAR = N + doors.length * 3, EYES = STAR + 1, ARROW = EYES + doors.length * 6, ink = t.signs(g, f.eye ? ARROW + 1 : EYES);
    const ring = many(g, form.hoop(1.02, 0.035), mat.glow, 5 + f.stones.length, false), balls = many(g, form.lump, mat.glow, 4, false), foam = many(g, form.lump, mat.snow, PUFF * (doors.length + 1) + 7), coal = p.co && many(g, form.lump, mat.coal, 6, false);
    const owl = f.owls.length > 0 && many(g, form.lump, mat.stone, f.owls.length * OWLS), gem = f.owls.length > 0 && many(g, form.lump, mat.glow, f.owls.length * 2, false);
    f.owls.forEach((o, i) => perch(o, i, { ...gridAt(p, f.g, o.c, o.r), y: y0 + TALL + 0.02 }, owl, gem, INK, col));
    const yarn = f.rope && many(g, own.bead, own.yarn, YARN), coil = f.rope && many(g, form.hoop(0.2, 0.026), own.yarn, f.rope), cut = high.map(() => 0), near_ = high.map(e => !f.owls.some(o => o.c === e.c && o.r === e.r)); let laid = '';
    const scarf = p.co && mesh(g, form.hoop(0.27, 0.065), mat.red, 0, -99, 0), goal = rooms[f.goal];

    const rise = doors.map(() => null), dust = doors.map(() => 9), sunk = f.stones.map(() => null), flash = {}, tint = col(0, 0, 0), mix = col(0, 0, 0), spot = { doll: null, ball: null }; let won = 0, melt = 0, last = [], hop = 9, call = false, stood = null, glide = 0;   // glide：合図で同時に歩いた雪の人が、すべって行く残りの秒
    // 物（雪の人・玉）が自分と重なる時は、わきへよける
    const aside = (c, me, want) => { const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz), k = Math.max(0, want - d) * 0.8, a = d < 0.02 ? [1, 0] : [dx / d, dz / d]; return { x: c.x + a[0] * k, z: c.z + a[1] * k }; };
    const slide = (key, to, dt, slow) => { const a = spot[key]; if (!a || Math.hypot(a.x - to.x, a.z - to.z) > (slow ? 4 : 1.2)) spot[key] = { ...to }; else { const k = toward(dt, slow ? 6 : 12); a.x += (to.x - a.x) * k; a.z += (to.z - a.z) * k; } return spot[key]; };
    const lift = i => { const j = f.stones.findIndex(k => k.cell === i); return j >= 0 && f.stones[j].kind === 'beam' ? RAISE * (1 - (sunk[j] ?? 1)) : 0; };   // つながった石の上の物は、石といっしょに上がる
    // 赤いひも：手もと → となりとの間 → 通った部屋のまん中 → … → 手もと。形が変わった時だけ、ならべ直す
    const string = ({ rope: { path, end, max, tug }, doll }, q, me, time) => {
      const last = path.length - 1, whose = i => { if (i === end) return me; const c = rooms[path[i ? last : 0]]; if (doll != null && (end >= 0 || i === 1)) return spot.doll || c; return q.others.reduce((b, o) => { const d = Math.hypot(o.x - c.x, o.z - c.z); return d < SIZE && (!b || d < Math.hypot(b.x - c.x, b.z - c.z)) ? o : b; }, null) || c; };
      const hand = o => { const ry = o.ry || 0, up = (o.y ?? y0) + (o === rooms[path[0]] || o === rooms[path[last]] ? 0.1 : 0.52); return new t.THREE.Vector3(o.x + Math.sin(ry) * 0.3, up, o.z + Math.cos(ry) * 0.3); }, a = hand(whose(0)), b = hand(whose(1)), left = max - last, taut = left <= 0;
      for (let i = 0; i < max; i++) if (end < 0 || i >= left) coil.hide(i); else { const ry = me.ry || 0; coil.put(i, me.x - Math.cos(ry) * 0.36, (me.y ?? y0) + 0.26 + i * 0.1, me.z + Math.sin(ry) * 0.36, 1 - i % 2 * 0.16, 1, 1 - i % 2 * 0.16, i); }
      const sign = [path, tug, ...[a, b].flatMap(o => [o.x, o.y, o.z].map(n => n.toFixed(2)))].join(); if (sign === laid && !tug) return; laid = sign;
      const seen = {}, pts = [a], lay = (key, x, z) => { const n = seen[key] = (seen[key] || 0) + 1, o = [0.1, -0.16, 0.36][n - 1] ?? 0; pts.push(new t.THREE.Vector3(x + o, y0 + 0.1, z + o)); };
      if (!last) lay('', (a.x + b.x) / 2, (a.z + b.z) / 2); for (let i = 1; i <= last; i++) { const u = rooms[path[i - 1]], c = rooms[path[i]]; lay([path[i - 1], path[i]].sort().join(), (u.x + c.x) / 2, (u.z + c.z) / 2); if (i < last) lay(path[i], c.x, c.z); } pts.push(b);
      const curve = new t.THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = Math.min(YARN - 1, Math.ceil(curve.getLength() / SPAN)), l = curve.getSpacedPoints(n);
      for (let i = 0; i < YARN; i++) { const c = l[i], d = l[i + 1] || c; if (!c) { yarn.hide(i); continue; } const e = i < n ? d : c, o = i < n ? c : l[i - 1], shiver = tug ? Math.sin(time * 40 + i) * 0.03 : 0; yarn.put(i, c.x + shiver, Math.max(c.y, y0 + 0.07), c.z - shiver, 0.115, 0.055, 0.055, -Math.atan2(e.z - o.z, e.x - o.x) + (i % 2 ? 0.42 : 0.1)); const k = (i % 2 ? 1.25 : 0.85) * (taut ? 1.5 : 1); yarn.tint(i, mix.setRGB(k, k, k)); }
    };
    return (v, q, time, dt) => {
      const me = q.me || p, done = s < p.v[0] || q.over(p); won = done ? won + dt : 0; hop += dt;
      if (q.over(p) && won < 1.5) rows.forEach((e, i) => e.tall || hedge.put(i, e.x, y0 - 0.04 - Math.min(1, won) * (LOW + 0.1), e.z, WIDE + 0.12, LOW, 0.44, e.ry));
      // 手前の高い生け垣を、低くする
      const eye = t.view.camera?.position; if (eye) { const cx = eye.x - me.x, cz = eye.z - me.z, far = Math.hypot(cx, cz) || 1, on = eye.y - me.y < far * 1.1 && Math.max(Math.abs(me.x - p.x) / w, Math.abs(me.z - p.z) / h) < SIZE / 2;
        high.forEach((e, i) => { const x = e.x - me.x, z = e.z - me.z, along = (x * cx + z * cz) / far, want = +(on && near_[i] && along > 0.4 && Math.abs(x * cz - z * cx) / far < 2.2), k = cut[i] + (want - cut[i]) * toward(dt, 9); if (Math.abs(k - cut[i]) < 0.002) return; cut[i] = k; const tall = TALL * (1 - 0.74 * k); hedge.put(rows.indexOf(e), e.x, y0 - 0.04, e.z, WIDE + 0.12, tall, 0.56, e.ry); snow.put(i, e.x, y0 + tall - 0.14, e.z, WIDE + 0.1, 0.2, 0.56, e.ry); }); }
      for (const m of new Set([...last, ...v.marks])) if (last.includes(m) !== v.marks.includes(m)) flash[m] = 1; last = v.marks; for (const m in flash) flash[m] *= 1 - toward(dt, 3.5);
      const color = (m, on = v.marks.includes(m)) => { const k = (flash[m] || 0) * 1.6 + (won ? 0.8 : 0); return on ? tint.copy(INK.warm).multiplyScalar(0.62 + k * 0.7) : tint.copy(COLD).multiplyScalar(1 + k * 1.2); };
      f.stones.forEach((k, i) => {
        const hold = k.kind === 'hold', beam = k.kind === 'beam'; sunk[i] ??= +v.down[i]; sunk[i] += (v.down[i] - sunk[i]) * toward(dt, v.down[i] ? 26 : 9); const jolt = v.gaze?.stuck === i && !won ? Math.sin(time * 31) * 0.035 : 0, c = { x: rooms[k.cell].x + jolt, z: rooms[k.cell].z - jolt }, top = y0 + (beam ? RAISE : hold ? 0.22 : 0.15) * (1 - sunk[i]) + 0.045 + Math.abs(jolt) * 0.6;
        const body = hold ? boxes : disc, n = (hold ? S : 0) + i * 2, wide = hold ? 1.62 : 1.02, tall = beam ? 0.58 : 0.28;
        if (beam) { ring.put(5 + i, c.x, top - 0.02, c.z, 1); ring.tint(5 + i, mix.copy(GLOW).multiplyScalar(0.16 + 0.9 * (1 - sunk[i]))); }   // 上がっている石のふちは、明るい
        body.put(n, c.x, top - tall / 2, c.z, wide, tall, wide); body.tint(n, beam ? mix.copy(BRASS).multiplyScalar(1.15 - 0.8 * sunk[i]) : PALE); body.put(n + 1, c.x, top - tall / 2 + 0.01, c.z, wide * 0.8, tall, wide * 0.8); body.tint(n + 1, DEEP); ink.put(i, k.mark, c.x, top + 0.023, c.z, hold ? 1.12 : 1.2, 0, color(k.mark), true);
      });
      // 門：閉まる時は速く、開く時はゆっくり。上のふちは、閉じると白く、開くと暗い
      doors.forEach((e, i) => {
        const rattle = v.gaze?.shake.includes(i) && !won ? 0.075 * Math.abs(Math.sin(time * 23 + i)) : 0, shut = v.open[i] ? rattle : 1 - rattle; if (rise[i] == null) rise[i] = shut; const was = rise[i]; rise[i] = was < shut ? Math.min(shut, was + dt * SHUT * (p.co && f.sync ? 0.45 : 1)) : Math.max(shut, was - dt * OPEN); if (shut === 1 && was < 0.9 && rise[i] >= 0.9) dust[i] = 0; dust[i] += dt;
        const k = ease(rise[i]), c = Math.cos(e.ry), z = Math.sin(e.ry), at = N + i * 3, m = e.mark, top = y0 + 0.07 + k * GATE, deep = slab ? SLAB * 2 : 0.46;
        for (const j of [0, 1]) if (k > 0.5) { const o = deep / 2 * (j ? 1 : -1); groove.put(links.length + i * 2 + j, e.x + z * o, top + 0.01, e.z + c * o, (WIDE - 0.1) * k, 0.02, 0.065, e.ry); groove.tint(links.length + i * 2 + j, EDGE); } else groove.hide(links.length + i * 2 + j);
        // 上の印：まん中の暗い板の上
        boxes.put(G + i * 2, e.x, top - 0.07, e.z, WIDE, 0.14, slab ? deep : deep - 0.3 * k, e.ry); boxes.tint(G + i * 2, mix.copy(DULL).lerp(PALE, k)); boxes.put(G + i * 2 + 1, e.x, top - 0.065, e.z, f.eye ? 1.74 : 0.86, 0.14, deep * 0.93, e.ry); boxes.tint(G + i * 2 + 1, DEEP); const sat = f.owls.some(o => o.gate === i), by = sat ? 0.24 : 0; ink.put(at, m, e.x + c * by, top + 0.024, e.z - z * by, 0.62, 0, color(m).multiplyScalar(0.55 + 0.45 * k), true);   // ふくろうがとまる門は、印がかくれないように、わきへ
        const face = (n, x, y, zz, ry) => { for (const side of [0, 1]) ink.put(at + 1 + side, m, x + (side ? 1 : -1) * Math.sin(ry) * n, y, zz + (side ? 1 : -1) * Math.cos(ry) * n, 0.62, ry + (side ? 0 : Math.PI), color(m)); };
        // 石の目：上の印の両わきと、格子の両がわ。見られていない時は、とじた目（横の線）
        if (f.eye) {
          const see = v.gaze?.eyes.includes(i), icon = see ? '目' : '棒', shade = see ? tint.copy(INK.warm).multiplyScalar(1.15) : tint.copy(COLD).multiplyScalar(0.45), n = EYES + i * 6;
          for (const j of [0, 1]) { const o = (j ? 0.6 : -0.6) * (sat ? 1.15 : 1); ink.put(n + j, icon, e.x + c * o, top + 0.024, e.z - z * o, see ? 0.44 : 0.34, 0, shade, true); for (const side of [0, 1]) { const b = side ? 0.075 : -0.075; if (k > 0.55) ink.put(n + 2 + j * 2 + side, icon, e.x + c * o + z * b, top - 0.34, e.z - z * o + c * b, see ? 0.5 : 0.4, e.ry + (side ? 0 : Math.PI), shade); else ink.hide(n + 2 + j * 2 + side); } }
        }
        if (!slab) {
          const n = i * BAR; BARS.forEach((x, j) => metal.put(n + j, e.x + c * x, top - 0.1 - GATE / 2, e.z - z * x, 0.075, GATE, 0.075, e.ry)); RAILS.forEach((y, j) => metal.put(n + BARS.length + j, e.x, top - GATE - 0.07 + y, e.z, WIDE - 0.1, 0.1, j ? 0.3 : 0.11, e.ry));
          BARS.forEach((x, j) => { if (k > 0.5 && Math.abs(x) > 0.4) metal.put(n + BARS.length + RAILS.length + j, e.x + c * x, top - 0.03, e.z - z * x, 0.1, 0.07, 0.5, e.ry); else metal.hide(n + BARS.length + RAILS.length + j); });   // 上のよこ木：真上から見ても、鉄の格子に見えるように
        } else pillar.put(posts.length + i, e.x, top - 0.12 - GATE, e.z, WIDE + 0.06, GATE, deep - 0.04, e.ry);
        if (k > 0.55) face(slab ? SLAB + 0.03 : 0.075, e.x, top - (f.eye ? 0.78 : 0.62), e.z, e.ry); else { ink.hide(at + 1); ink.hide(at + 2); }
        for (let j = 0; j < PUFF; j++) { const a = dust[i] / 0.5, x = (j / (PUFF - 1) - 0.5) * WIDE, far = (j % 2 ? 1 : -1) * (deep / 2 + dust[i] * 0.7); if (a > 1) foam.hide(i * PUFF + j); else foam.put(i * PUFF + j, e.x + c * x + z * far, y0 + 0.06 + Math.sin(a * Math.PI) * 0.18, e.z - z * x + c * far, 0.11 * (1 - a)); }
      });
      f.owls.forEach((o, i) => { if (o.gate < 0) return; const k = ease(rise[o.gate]); perch(o, i, { x: doors[o.gate].x + aloof[i].x, z: doors[o.gate].z + aloof[i].z, y: y0 + 0.05 + GATE * k - 1.35 * (1 - k) }, owl, gem, INK, col); });   // 門の上のふくろうは、門といっしょに上がり下がりする
      // 目の光のすじ：部屋の中だけに、点でならべる。人のすじは、足もとから／ふくろうのすじは、人に当たるまで
      const trail = (n, l, d, shade, at, by = { x: 0, z: 0 }) => { for (let j = 0; j < 5 * DOTS; j++) {
        const c = l[Math.floor(j / DOTS)], o = (j % DOTS - (DOTS - 1) / 2) * DOT, i = W + n * 5 * DOTS + j; if (c == null || won) { groove.hide(i); continue; }
        const x = rooms[c].x - STEP[d][0] * o + by.x, z = rooms[c].z - STEP[d][1] * o + by.z, ahead = (at.x - x) * STEP[d][0] + (at.z - z) * STEP[d][1]; if (c === at.c && (n ? ahead > -0.3 : ahead < 0.45)) { groove.hide(i); continue; }
        groove.put(i, x, y0 + (f.stones.some(k => k.cell === c) ? 0.215 : 0.05), z, n ? 0.27 : 0.2, 0.02, n ? 0.17 : 0.07, d < 2 ? 0 : Math.PI / 2); groove.tint(i, mix.copy(shade).multiplyScalar((n ? 0.85 : 0.5) + 0.3 * Math.sin(time * 5 - j * 0.8)));
      } };
      if (v.gaze) {
        const { look, beams } = v.gaze, cell = look == null ? -1 : rooms.reduce((b, c, i) => c && Math.hypot(c.x - me.x, c.z - me.z) < Math.hypot(rooms[b].x - me.x, rooms[b].z - me.z) ? i : b, 0), at = { x: me.x, z: me.z, c: cell };
        if (look == null || won) ink.hide(ARROW); else ink.put(ARROW, '矢', me.x - STEP[look][0] * 0.62, y0 + 0.235, me.z - STEP[look][1] * 0.62, 0.5, [-Math.PI / 2, Math.PI / 2, 0, Math.PI][look], tint.copy(COLD).multiplyScalar(1.3), true);   // 足もとの矢：体の向き
        trail(0, look == null ? [] : [cell, ...f.rays[cell][look].flatMap(e => e.cell ?? [])], look ?? 0, COLD, at);
        f.owls.forEach((o, i) => trail(1 + i, beams[i] == null ? [] : o.ray.slice(0, beams[i] < 0 ? 99 : beams[i] + 1).flatMap(e => e.cell ?? []), o.d, INK.warm, at, aloof[i]));
      }
      // 星の床：2 人用は、星にいる人の数だけ灯りがともる
      const pulse = 0.8 + 0.1 * Math.sin(time * 1.7); ink.put(STAR, '星', goal.x, y0 + 0.06, goal.z, 1.5, 0, tint.copy(INK.warm).multiplyScalar(pulse + (won ? 1 : 0)), true);
      ring.put(0, goal.x, y0 + 0.05, goal.z, 1); ring.tint(0, tint.copy(INK.warm).multiplyScalar(0.45 * pulse + (won ? 0.6 : 0)));
      for (const i of [1, 2, 3]) { const k = (won - i * 0.13) / 0.9; if (k > 0 && k < 1) { ring.put(i, goal.x, y0 + 0.1 + 2.2 * k * (2 - k), goal.z, 1 - k * k * 0.7); ring.tint(i, tint.copy(INK.warm).multiplyScalar(1 - k)); } else ring.hide(i); }
      for (const i of [0, 1]) if (p.co) { const on = i < v.home || won; balls.put(i, goal.x + (i ? -0.36 : 0.36), y0 + 0.13, goal.z + 1, on ? 0.2 : 0.13); balls.tint(i, on ? tint.copy(INK.warm).multiplyScalar(1.7) : tint.setRGB(0.05, 0.07, 0.11)); } else balls.hide(i);
      // 光る玉と、置く所の輪
      const carrier = v.held ? me : q.others.find(o => carries(p, o)), ball = v.ball != null ? slide('ball', aside(rooms[v.ball], me, 0.6), dt) : null, stone = f.stones.findIndex(k => k.cell === v.ball);
      if (carrier) { balls.put(2, carrier.x + Math.sin(carrier.ry || 0) * 0.3, (carrier.y ?? y0) + 0.86, carrier.z + Math.cos(carrier.ry || 0) * 0.3, 0.3); spot.ball = null; } else if (ball) balls.put(2, ball.x, y0 + 0.36 + (stone < 0 ? 0 : 0.02), ball.z, 0.32); else balls.hide(2);
      balls.tint(2, tint.setRGB(2.3, 1.75, 0.95).multiplyScalar(0.8 + 0.12 * Math.sin(time * 2.3)));
      if (v.put != null) { const c = rooms[v.put]; ring.put(4, c.x, y0 + 0.24, c.z, 0.42 + 0.03 * Math.sin(time * 6)); ring.tint(4, INK.warm); } else if (v.gaze && !won && f.owls.some((o, i) => { const c = rooms[o.ray[v.gaze.beams[i] ?? -1]?.cell]; return c && Math.hypot(c.x - me.x, c.z - me.z) < SIZE * 0.7; })) { ring.put(4, me.x, y0 + 0.24, me.z, 0.46); ring.tint(4, INK.warm); } else ring.hide(4);   // ふくろうの光を、体でさえぎっている間も、足もとが光る
      // 雪の人：入れかわった時・手をつないだ時は、雪がまい上がる。手をつないでいる間は、自分のわきを歩く。合図を待つ間は、両手を上げる
      if (!p.co) return; if (f.rope) string(v, q, me, time); const who = v.hand ? 'hand' : v.doll, look = me.ry || 0; if (call && !v.call && stood !== v.doll) glide = 1; call = v.call; stood = v.doll; glide -= dt; if (who !== melt) { melt = who; if (glide <= 0) hop = 0; } const n = doors.length * PUFF, c = v.doll != null && slide('doll', v.hand ? { x: me.x - Math.cos(look) * 0.72, z: me.z + Math.sin(look) * 0.72 } : aside(rooms[v.doll], me, 0.95), dt, glide > 0), ry = c && (v.hand ? look : Math.atan2(me.x - c.x, me.z - c.z)), base = y0 + lift(v.doll), side = (r, up, fwd, wide) => [c.x + Math.sin(ry) * fwd + Math.cos(ry) * r, base + up, c.z + Math.cos(ry) * fwd - Math.sin(ry) * r, wide];
      for (let j = 0; j < PUFF; j++) { const a = hop / 0.6, w = j / PUFF * t.TAU, at = c || me; if (a > 1) foam.hide(n + j); else foam.put(n + j, at.x + Math.cos(w) * (0.4 + hop), y0 + 0.15 + Math.sin(a * Math.PI) * 0.4, at.z + Math.sin(w) * (0.4 + hop), 0.13 * (1 - a)); }
      if (!c) { for (let j = 0; j < 7; j++) foam.hide(n + PUFF + j); for (let j = 0; j < 6; j++) coal.hide(j); scarf.position.y = -99; return; }
      const squash = 1 - 0.18 * Math.exp(-hop * 5) * Math.cos(hop * 18);
      [[0, 0.36, 0, 0.42], [0, 0.92, 0, 0.31], [-0.17, 1.24, -0.02, 0.1], [0.17, 1.24, -0.02, 0.1], [-0.4, 0.5, 0.1, 0.12], [0.4, 0.5, 0.1, 0.12], [0, 0.2, -0.4, 0.13]].forEach(([r, up, fwd, big], j) => { const [x, y, z, wide] = side(r, up * squash + (v.call && (j === 4 || j === 5) ? 0.5 + 0.07 * Math.sin(time * 9 + j) : 0), fwd, big); foam.put(n + PUFF + j, x, y, z, wide, j === 2 || j === 3 ? wide * 1.5 : wide, wide, ry); });
      [[-0.11, 0.98, 0.27, 0.035], [0.11, 0.98, 0.27, 0.035], [0, 0.9, 0.31, 0.04], [0, 0.5, 0.41, 0.035], [0, 0.36, 0.42, 0.035], [0, 0.22, 0.4, 0.035]].forEach(([r, up, fwd, big], j) => coal.put(j, ...side(r, up * squash, fwd, big)));
      scarf.position.set(c.x, base + 0.69 * squash, c.z);
    };
  },
  sketch: () => {},
};
