/* もふもふ冒険 2：雪玉の庭（snow）の見た目だけ。規則は adventure2-k-snow.js。口の説明は tools/adv2/README.md
   凍った土の床・ふんわりした雪・池の氷・岩・石で囲んだ残り火・石の皿の輪・重し石と、地面からせり上がる鉄の門
   大きさは、数でも見分けられる：玉に巻きついた枯れつるの本数と、皿のまん中の点の数（小 1・中 2・大 3） */
import { STEP, PUSH, gridAt } from './adventure2-kit.js?v=5.00';
import { lit } from './adventure2-scene.js?v=5.00';
import { field } from './adventure2-k-snow.js?v=5.00';

const RAD = [0, 0.44, 0.64, 0.84], TOP = 0.05, SPIKE = 1.25;                           // 玉の半径（大きさ 1〜3）／床の高さ／門の高さ（m）
const clamp = v => Math.max(0, Math.min(1, v)), toward = (dt, speed) => 1 - Math.exp(-dt * speed);

// なめらかな進み 0〜1（ゆっくり出て、ゆっくり止まる）と、その逆
const ease = k => k * k * (3 - 2 * k), late = y => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3);

// ── 絵と形（島で 1 度だけ作る）──
const canvas = (T, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; let n = 11; draw(c.getContext('2d'), () => (n = n * 16807 % 2147483647) / 2147483647);
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x;
};
const dots = (c, rnd, n, big, color) => { for (let i = 0; i < n; i++) { c.fillStyle = color(rnd); c.beginPath();
  c.ellipse(rnd() * 256, rnd() * 256, rnd() ** 2 * big + 0.7, rnd() ** 2 * big * 0.7 + 0.7, rnd() * 3, 0, 7); c.fill(); } };
// 凍った土：小石・枯れ草・霜。ふちは少し暗い（マスの切れ目）
function soil(c, rnd) {
  c.fillStyle = '#6f6259'; c.fillRect(0, 0, 256, 256); dots(c, rnd, 900, 9, r => `rgba(${r() > 0.5 ? '30,22,18' : '150,136,122'},${0.08 + r() * 0.16})`);
  dots(c, rnd, 70, 6, r => `rgba(${r() > 0.4 ? '176,170,166' : '58,50,48'},0.75)`);
  for (let i = 0; i < 46; i++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * 7; c.strokeStyle = `rgba(178,150,96,${0.25 + rnd() * 0.35})`; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); c.stroke(); }
  dots(c, rnd, 260, 3, r => `rgba(226,236,250,${0.15 + r() * 0.4})`); c.strokeStyle = 'rgba(24,18,16,0.5)'; c.lineWidth = 7; c.strokeRect(1, 1, 254, 254);
}
// 池の氷：深い青に、白いひびと泡。ふちに、うすいマスの線
function frozen(c, rnd) {
  const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#6fb0cf'); g.addColorStop(0.5, '#8cc8e0'); g.addColorStop(1, '#5f9fc2'); c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  dots(c, rnd, 90, 5, r => `rgba(235,250,255,${0.12 + r() * 0.3})`);
  for (let i = 0; i < 9; i++) { let x = rnd() * 256, y = rnd() * 256, a = rnd() * 7; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6;
    k++) { a += (rnd() - 0.5) * 1.3; x += Math.cos(a) * 30; y += Math.sin(a) * 30; c.lineTo(x, y); } c.strokeStyle = `rgba(240,252,255,${0.25 + rnd() * 0.4})`;
    c.lineWidth = 0.8 + rnd() * 2; c.stroke(); }
  c.strokeStyle = 'rgba(214,240,252,0.5)'; c.lineWidth = 3; c.strokeRect(0, 0, 256, 256);
}
// 雪玉：ころがっているのが見えるように、灰色のすじと、ついた小枝がある
function rolled(c, rnd) {
  c.fillStyle = '#eef3fb'; c.fillRect(0, 0, 256, 256); dots(c, rnd, 260, 16, r => `rgba(${r() > 0.5 ? '255,255,255' : '176,192,216'},${0.1 + r() * 0.22})`);
  for (let i = 0; i < 26; i++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * 7, l = 8 + rnd() * 16;
    c.strokeStyle = rnd() > 0.45 ? 'rgba(120,108,100,0.5)' : 'rgba(150,170,200,0.6)'; c.lineWidth = 1.5 + rnd() * 3; c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.6) * l * 2, y + Math.sin(a + 0.6) * l * 2); c.stroke(); }
}
// ふんわりした雪の 1 マス（1×1、高さ 1 ほど）：まん中が高く、ふちで地面にとける
function pillow(T) {
  const g = new T.PlaneGeometry(1, 1, 14, 14).rotateX(-Math.PI / 2), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), z = a.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)) * 2, round = Math.max(e, Math.hypot(x, z) * 1.62), k = clamp((1 - round) / 0.34);
    a.setY(i, Math.sqrt(1 - (1 - k) ** 2) * (0.86 + 0.16 * Math.sin(x * 9 + 1) * Math.cos(z * 8 + 2)));
  }
  g.computeVertexNormals(); return g;
}
/* 雪だるまの顔・えりまき・うで。玉の半径を 1 とした大きさで、−z を向く。頭のまん中は HEAD の高さ（頭の玉は、雪玉といっしょに描く） */
const HEAD = 1.42, FACE = 0.6;
// 色のついた部品を、1 つの形にまとめる：make(put)。put(形, 色, x, y, z, 回し方)
function carve(T, make) {
  const l = [], put = (g, color, x, y, z, turn) => {
    const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3)); if (turn) turn(g); g.translate(x, y, z); l.push(g.index ? g.toNonIndexed() : g);
  };
  make(put); const out = new T.BufferGeometry(); for (const [key, n] of [['position', 3], ['normal', 3], ['color', 3]]) {
    const all = new Float32Array(l.reduce((s, g) => s + g.attributes[key].array.length, 0)); let at = 0; for (const g of l) { all.set(g.attributes[key].array, at);
      at += g.attributes[key].array.length; }
    out.setAttribute(key, new T.BufferAttribute(all, n));
  }
  l.forEach(g => g.dispose()); return out;
}
const face = T => carve(T, put => {
  for (const s of [-1, 1]) {
    put(new T.SphereGeometry(0.085, 10, 8), 0x17171b, s * 0.2, HEAD + 0.13, -FACE * 0.9); put(new T.CylinderGeometry(0.022, 0.045, 1.05, 6), 0x5a3d28, s * 1.25, 0.62,
      0, g => g.rotateZ(-s * 0.95));
    put(new T.CylinderGeometry(0.015, 0.025, 0.36, 5), 0x5a3d28, s * 1.6, 1.0, 0, g => g.rotateZ(s * 0.15));
  }
  for (const x of [-0.22, -0.11, 0, 0.11, 0.22]) put(new T.SphereGeometry(0.042, 8, 6), 0x17171b, x, HEAD - 0.3 + x * x * 1.6, -FACE * 0.86);
  put(new T.ConeGeometry(0.09, 0.46, 10), 0xd9681d, 0, HEAD, -FACE - 0.16, g => g.rotateX(-Math.PI / 2));
  put(new T.TorusGeometry(0.47, 0.115, 10, 28), 0xa8282f, 0, 0.96, 0, g => g.rotateX(Math.PI / 2));
  put(new T.BoxGeometry(0.2, 0.56, 0.09), 0xa8282f, 0.3, 0.68, -0.72, g => g.rotateX(0.42));
});
// かかし：わらの体・麻ぶくろの頭・ふちの広い帽子・青いえりまき。足もとが y 0、−z を向く
const straw = T => carve(T, put => {
  const cone = (a, b, h) => new T.CylinderGeometry(a, b, h, 14), wood = 0x5a4030, hay = 0xb8913f, cloth = 0x3d6a86;
  put(cone(0.05, 0.06, 1.5), wood, 0, 0.75, 0); put(cone(0.045, 0.045, 1.5), wood, 0, 1.12, 0, g => g.rotateZ(Math.PI / 2)); put(cone(0.17, 0.36, 0.86), hay, 0, 0.72, 0); put(cone(0.2, 0.18, 0.12), 0x6b4a2a, 0, 0.86, 0);
  for (const s of [-1, 1]) { put(cone(0.09, 0.15, 0.52), cloth, s * 0.36, 1.12, 0, g => g.rotateZ(s * Math.PI / 2)); put(cone(0.06, 0.13, 0.24), hay, s * 0.72, 1.12, 0, g => g.rotateZ(s * Math.PI / 2));
    put(new T.SphereGeometry(0.03, 8, 6), 0x17171b, s * 0.08, 1.52, -0.2); }
  put(new T.SphereGeometry(0.22, 16, 12), 0xd8c49a, 0, 1.47, 0); put(new T.TorusGeometry(0.17, 0.07, 8, 20), cloth, 0, 1.27, 0, g => g.rotateX(Math.PI / 2)); put(new T.BoxGeometry(0.12, 0.34, 0.06), cloth, 0.12, 1.08, -0.2);
  put(cone(0.42, 0.44, 0.04), 0x7a5a2c, 0, 1.6, 0); put(cone(0.16, 0.23, 0.24), 0x7a5a2c, 0, 1.73, 0);
});
const shared = t => t.geo('snow', () => {
  const T = t.THREE, std = (map, more) => lit(new T.MeshStandardMaterial({ map, roughness: 0.95, emissiveMap: map, ...more })), [earth, ice, white] = [soil, frozen,
    rolled].map(f => canvas(T, f));
  return {
    soil: std(earth, { bumpMap: earth, bumpScale: 2, emissive: 0x4a5276 }), ice: std(ice, { roughness: 0.12, metalness: 0.1, emissive: 0x14304a }), ball: std(white,
      { roughness: 0.6, bumpMap: white, bumpScale: 1.5, emissive: 0x3a4766 }), pillow: pillow(T), iron: lit(new T.MeshStandardMaterial({ color: 0xa9b4c0,
      roughness: 0.45, metalness: 0.6 })),
    face: face(T), straw: straw(T), paint: lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0x10141f })), vine: lit(new T.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.95 })),
    spike: new T.LatheGeometry([[0, 1], [0.028, 0.86], [0.06, 0.8], [0.034, 0.74], [0.04, 0.4], [0.055, 0.37], [0.04, 0.34], [0.04, 0]].map(e => new T.Vector2(...e)).reverse(), 10),
  };
});

const LIMBS = 9;                                                                       // 門 1 つの鉄の棒の数
export default {
  // 描く命令は、いちばん多い盤（門のある盤）で 13 回・火のある盤で 13 回と炎
  build: (p, g, t, s) => {
    const { THREE: T, INK, mat, form } = t, many = (g, form, m, n, shadow) => n && t.many(g, form, m, n, shadow), own = shared(t), st = p.st[s], f = field(st),
      { g: G } = f, n = f.t.length, y0 = t.H(p.x, p.z);
    const cells = [...f.t].map((e, i) => ({ e, c: i % G.w, r: Math.floor(i / G.w), ...gridAt(p, G, i % G.w, Math.floor(i / G.w)) })),
      all = e => cells.filter(o => o.e === e), at = ([c, r]) => cells[r * G.w + c];
    const rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 37.3 + p.id * 7) * 4375.5; return v - Math.floor(v); }, edge = (G.w + G.h) * 2;
    const fires = all('^'), gates = f.gates.map(i => cells[i]), plates = f.plates.map(i => cells[i]), rocks = all('#'), dishes = st.dishes.map((d, i) => ({ ...at(d), size: d[2], i }));

    // ── 動かない物：床・ふちの石・岩・火のまわりの石 ──
    const floor = many(g, form.box, own.soil, n, false), pond = many(g, form.box, own.ice, all('~').length, false),
      stone = many(g, form.block, mat.stone, edge + rocks.length + fires.length * 8);
    let k = 0;
    cells.forEach((o, i) => { if (o.e === '~') pond.put(k++, o.x, y0 + TOP - 0.08, o.z, 2, 0.16, 2); else floor.put(i, o.x, y0 + TOP - 0.08, o.z, 1.98, 0.16, 1.98); });
    k = 0; const curb = (c, r, ry) => { const e = gridAt(p, G, c, r); stone.put(k, e.x, y0 - 0.1, e.z, 1.86, 0.27 + rnd(k, 1) * 0.07, 0.34, ry + (rnd(k,
      2) > 0.5 ? Math.PI : 0)); k++; };
    for (let c = 0; c < G.w; c++) for (const r of [-0.62, G.h - 0.38]) curb(c, r, 0);
    for (let r = 0; r < G.h; r++) for (const c of [-0.62, G.w - 0.38]) curb(c, r, Math.PI / 2);
    // 岩には雪をのせない（真上から見た時に、床の雪とまちがえないように）
    const snow = many(g, own.pillow, mat.snow, all('*').length && n);
    rocks.forEach((o, i) => stone.put(k++, o.x, y0 - 0.05, o.z, 1.66, 0.72 + rnd(i, 3) * 0.3, 1.6, Math.floor(rnd(i, 4) * 4) * Math.PI / 2 + rnd(i, 5) * 0.3));
    const coals = many(g, form.lump, mat.coal, fires.length * 6, false), embers = many(g, form.round, mat.glow, fires.length, false),
      flames = fires.map(o => t.fire(g, o.x, y0 + 0.05, o.z, 0.8, 10));
    fires.forEach((o, i) => {
      for (let j = 0; j < 8; j++) {
        const a = j / 8 * t.TAU + rnd(j, 6) * 0.2; stone.put(k++, o.x + Math.cos(a) * 0.76, y0, o.z + Math.sin(a) * 0.76, 0.36, 0.2 + rnd(i * 8 + j, 7) * 0.07, 0.3, -a + 1.57);
      }
      for (let j = 0; j < 6; j++) {
        const a = j / 6 * t.TAU + i, d = j ? 0.36 : 0; coals.put(i * 6 + j, o.x + Math.cos(a) * d, y0 + 0.08, o.z + Math.sin(a) * d, 0.2 + rnd(j, 8) * 0.08, 0.1, 0.17, a);
      }
    });

    // ── 動く物：石の皿と重し石・光る輪・記号・玉・門・みぞの光・雪けむり ──
    const discs = many(g, form.disc, mat.slate, dishes.length * 2, false), slabs = many(g, form.box, mat.slate, plates.length, false), 
      rings = many(g, form.hoop(1, 0.075), mat.glow, dishes.length * 3, false), signs = t.signs(g, dishes.length * 7 + plates.length * 2);
    // 玉は 3 つと、雪だるまの頭 3 つ。つるは、玉 1 つに 3 本まで
    const balls = many(g, form.ball, own.ball, 6), vines = many(g, form.hoop(0.985, 0.05), own.vine, 9), faces = many(g, own.face, own.paint, 3), spikes = many(g,
      own.spike, own.iron, gates.length * LIMBS), 
      lines = many(g, form.box, mat.glow, (plates.length * gates.length + gates.length + plates.length) * 4, false), puff = many(g, form.lump, mat.snow, 24, false);
    const M = new T.Matrix4(), V = new T.Vector3(), Z = new T.Vector3(), spin = new T.Quaternion(), BAND = [[], [0], [-0.32, 0.32], [-0.55, 0, 0.55]],
      color = new T.Color(), cold = new T.Color(0.7, 1.05, 1.6),
      low = new T.Color(0.3, 0.45, 0.7), grey = new T.Color(0.1, 0.13, 0.2);
    // みぞ：重し石から門へ。マスの切れ目を通る
    const trail = plates.flatMap(a => gates.map(b => {
      const side = Math.sign(b.c - a.c) || 1, up = Math.sign(b.r - a.r) || 1, c = a.c + side / 2, r = b.r - up / 2,
        l = [[a.c, a.r], [c, a.r], [c, r], [b.c, r], [b.c, b.r]].map(e => gridAt(p, G, ...e));
      return { a, l: l.slice(1).map((e, i) => [l[i], e]) };
    }));

    // 四角いわくの光（重し石と門）。n 番めの物、half まん中からの長さ
    const frame = (n, o, y, half, c) => {
      for (let j = 0; j < 4; j++) {
        const side = j < 2, k2 = trail.length * 4 + n * 4 + j, s = j % 2 ? half : -half, long = half * 2 + 0.09;
        lines.put(k2, o.x + (side ? s : 0), y, o.z + (side ? 0 : s), side ? 0.09 : long, 0.03, side ? long : 0.09); lines.tint(k2, c);
      }
    };
    dishes.forEach((o, i) => { discs.tint(i, new T.Color(1, 1, 1)); discs.tint(dishes.length + i, new T.Color(0.3, 0.32, 0.38)); });
    const heap = cells.map(o => o.e === '*' ? 1 : 0), look = [0, 1, 2].map(i => ({ x: 0, z: 0, r: 0, q: new T.Quaternion().setFromEuler(new T.Euler(0.5, i * 2.1,
      0.35)), on: false, melt: 0, d: 0, cell: null, go: null, head: 0, ry: 0 })),
      glow = dishes.map(() => 0), pop = dishes.map(() => 9);
    const doll = p.co && t.mesh(g, own.straw, own.paint, 0, y0, 0, true), stood = { x: 0, z: 0, k: 0 }; let jammed = null, shoved = false;
    let gate = gates.length ? 0 : 1, sink = plates.map(() => 0), blow = 0, won = 0, first = true; const smoke = Array.from({ length: 24 }, () => ({ t: 9 }));
    // けむり：雪が舞う（up 小）か、湯気（up 大）
    const burst = (o, n, up) => {
      for (let i = 0; i < n; i++) { const a = i / n * t.TAU + rnd(blow, 1); Object.assign(smoke[blow++ % 24], { t: -i * up * 0.05, x: o.x + Math.cos(a) * 0.4,
        z: o.z + Math.sin(a) * 0.4, a, up }); }
    };
    return (v, q, time, dt) => {
      const rest = i => !look[i].go, sits = o => v.balls.findIndex((b, i) => b && b[0] === o.c && b[1] === o.r && rest(i));   // 止まっているか／その所に止まっている玉
      // i 番めの玉が、まだ来るとちゅうのマス o（終わりのマスか、すべって通るマス）
      const due = (o, i) => { const b = v.balls[i]; if (!b || rest(i)) return false; const end = at(b), l = look[i], x = end.x - l.x, z = end.z - l.z, k = (o.x - l.x) * x + (o.z - l.z) * z;
        return Math.hypot(o.x - l.x, o.z - l.z) > 1 && k > 0 && k < x * x + z * z + 0.1 && Math.abs((o.x - l.x) * z - (o.z - l.z) * x) < 0.1 * Math.hypot(x, z); };

      // ── 玉：ころがる向きに回る。雪にのり上げてから太る。火に入った玉は、ころがりこんで、とけていく ──
      // 動きはじめ。前にいて押された玉は、うしろの玉がとどくまで待つ
      const hops = v.balls.map((b, i) => {
        const o = look[i], a = b && o.cell ? [b[0] - o.cell[0], b[1] - o.cell[1]] : [0,
          0]; return { d: STEP.findIndex(e => e[0] === Math.sign(a[0]) && e[1] === Math.sign(a[1])), n: Math.max(...a.map(Math.abs)), from: o.cell };
      });
      hops.forEach(({ d, n, from }, i) => {
        const o = look[i], b = v.balls[i]; o.cell = b; if (!b) o.go = null; if (!n || first || !o.on) return;
        // 間にはさまって動かない玉があれば、いきおいは、その玉を通りぬけてくる
        const along = e => (from[0] - e[0]) * STEP[d][0] + (from[1] - e[1]) * STEP[d][1], still = hops.filter((e, j) => !e.n && v.balls[j] && e.from && (STEP[d]?.[0] ? e.from[1] === from[1] : e.from[0] === from[0])).map(e => along(e.from));
        const back = d < 0 ? null : hops.map((e, j) => { const gap = e.from && e.d === d && j !== i ? along(e.from) - 1 : 0; return { n: e.n, gap: gap - still.filter(a => a > 0 && a <= gap).length, e, o: look[j] }; })
          .find(e => e.gap > 0 && e.gap <= e.n);
        // すべってきた玉に当てられた時：当てた玉は、ゆるめずにぶつかって止まり、当てられた玉は、いきおいよく出る
        const hit = back?.gap === back?.n && back; if (hit) hit.e.hard = true;
        o.go = { t: 0, wait: back ? (hit ? 1 : late(back.gap / back.n)) * (PUSH.roll + PUSH.more * (back.n - 1)) : 0, sec: PUSH.roll + PUSH.more * (n - 1), x: o.x, z: o.z, hit };
      });
      look.forEach((o, i) => {
        const b = v.balls[i]; if (hops[i].hard && o.go) o.go.hard = true;
        if (b) {
          const end = at(b); let to = end; if (o.go) {
            o.go.t += dt; const { hit, wait } = o.go; if (hit && o.go.t >= wait && o.go.t - dt < wait) burst({ x: (o.x + hit.o.x) / 2, z: (o.z + hit.o.z) / 2 }, 6, 0.1);
            const w = clamp((o.go.t - wait) / o.go.sec), e = o.go.hard ? w ** 1.5 : o.go.hit ? w * (2 - w) : ease(w); to = { x: o.go.x + (end.x - o.go.x) * e, z: o.go.z + (end.z - o.go.z) * e };
            if (w >= 1) o.go = null;
          }
          const dx = to.x - o.x, dz = to.z - o.z, d = Math.hypot(dx, dz);
          if (!o.on || first) { o.r = o.on ? o.r : first ? RAD[b[2]] : 0; o.x = to.x; o.z = to.z; o.on = true; o.melt = 0; }
          else if (d > 1e-4) { o.q.premultiply(spin.setFromAxisAngle(V.set(dz / d, 0, -dx / d), d / Math.max(0.3, o.r))); o.x = to.x; o.z = to.z; }
          // 太る・やせるのは、その床にのってから。雪を通りこす時は、雪のマスで太る
          const wait = o.go && cells.some((e, j) => e.e === '*' && heap[j] > 0.9 && v.rows[e.r][e.c] !== '*' && due(e, i)); if (wait) o.go.eats = true;
          if (!wait && (o.go?.eats || Math.hypot(end.x - to.x, end.z - to.z) < 0.9)) o.r += (RAD[b[2]] - o.r) * toward(dt, 9);
          if (v.lean?.i === i) o.d = v.lean.d;
        } else if (o.on) {
          const far = e => Math.hypot(e.x - o.x, e.z - o.z), pit = fires.filter(e => v.rows[e.r][e.c] === 'x').sort((a, b) => far(a) - far(b))[0];
          if (!pit) { o.on = false; o.r = 0; } else {
            const dx = pit.x - o.x, dz = pit.z - o.z, d = far(pit), go = Math.min(d, dt * 5);
            if (d > 0.03) { o.q.premultiply(spin.setFromAxisAngle(V.set(dz / d, 0, -dx / d), go / 0.44)); o.x += dx / d * go; o.z += dz / d * go; }
            else { if (!o.melt) burst(pit, 12, 1); o.melt += dt; o.r = RAD[1] * clamp(1 - o.melt / 0.7); if (o.melt > 0.7) o.on = false; }
          }
        }
        // 押されて、少しかたむく。となりの大きい玉に押されて動けない玉は、ぶるっとゆれる（同じ大きさか、大きい玉は、びくともしない）
        const by = v.lean && v.balls[v.lean.i], next = b && by && i !== v.lean.i && by[0] + STEP[v.lean.d][0] === b[0] && by[1] + STEP[v.lean.d][1] === b[1] && by[2] > b[2]; if (next) o.d = v.lean.d;
        const push = v.lean?.i === i && b && rest(i) ? v.lean.k * 0.07 : next && rest(i) ? Math.sin(time * 38) * 0.025 * v.lean.k : 0, [a, c] = STEP[o.d],
          hop = won && b ? Math.abs(Math.sin(Math.max(0,
          won - i * 0.12) * 7)) * 0.22 * Math.max(0, 1 - won) : 0, x = o.x - a * push, z = o.z - c * push, y = y0 + TOP + o.r * 0.97 + hop;
        balls.setMatrixAt(i, o.on && o.r > 0.02 ? M.compose(V.set(x, y, z), o.q, Z.setScalar(o.r)) : M.makeScale(0, 0, 0));
        for (let j = 0; j < 3; j++) {                                                  // つるは、平行に大きさの数だけ：どこから見ても、本数が数えられる
          const h = BAND[b?.[2] ?? 1][j], thin = Math.sqrt(1 - h * h); if (!o.on || o.r <= 0.02 || h == null) { vines.setMatrixAt(i * 3 + j, M.makeScale(0, 0, 0)); continue; }
          const mid = V.set(0, h * o.r * 0.985, 0).applyQuaternion(o.q); mid.set(mid.x + x, mid.y + y, mid.z + z);
          vines.setMatrixAt(i * 3 + j, M.compose(mid, o.q, Z.set(o.r * thin, o.r, o.r * thin)));
        }
        // 段が解けたら、皿の玉が雪だるまになる：頭がぽんとのって、見ている人のほうを向く
        const dish = won && b && dishes.some(e => e.c === b[0] && e.r === b[1]); if (!dish) { o.head = 0; balls.hide(3 + i); faces.hide(i); return; }
        if (!o.head) o.ry = Math.atan2(o.x - q.me.x, o.z - q.me.z); o.head += dt; const w = clamp((o.head - 0.12 - i * 0.1) / 0.32),
          s = w < 1 ? w * (1 + 0.9 * w * (1 - w) * 2) : 1, drop = (1 - w) ** 2 * 0.9;
        if (w > 0) { balls.put(3 + i, x, y + o.r * (HEAD + drop), z, o.r * FACE * s, o.r * FACE * s, o.r * FACE * s, o.ry);
          faces.put(i, x, y + o.r * drop, z, o.r * s, o.r * s, o.r * s, o.ry); }
      });
      balls.instanceMatrix.needsUpdate = vines.instanceMatrix.needsUpdate = true;

      // ── 押して動かない時：つかえた所で、雪がはじける／人が押しのけられた時も ──
      if (v.stuck && jammed !== v.stuck.at.join()) { const [a, c] = STEP[v.stuck.d]; burst(gridAt(p, G, v.stuck.at[0] - a * 0.5, v.stuck.at[1] - c * 0.5), 6, 0.1); } jammed = v.stuck && v.stuck.at.join();
      if (v.shoved && !shoved) for (const b of q.bodies(p)) if (Math.hypot(b.x - p.x, b.z - p.z) < p.r) burst(b, 6, 0.15); shoved = v.shoved;
      // ── かかし（1 人の時だけ）：沈んで、立てた所にせり上がる。使わない時は、入口のわき ──
      if (doll) {
        const o = v.doll?.length ? at(v.doll) : { x: p.x + 2.6, z: p.z - 6.7 }, here = v.doll && Math.hypot(o.x - stood.x, o.z - stood.z) < 0.1;
        stood.k = clamp(stood.k + (here ? 1 : -1) * dt * 5); if (v.doll && !here && stood.k === 0) { stood.x = o.x; stood.z = o.z; } doll.visible = stood.k > 0;
        doll.position.set(stood.x, (v.doll?.length ? y0 + TOP : t.H(stood.x, stood.z)) - 1.9 * (1 - ease(stood.k)), stood.z); doll.rotation.y = Math.sin(time * 1.3) * 0.04;
      }

      // ── 雪：玉がのったら、つぶれて消える ──
      cells.forEach((o, i) => {
        if (o.e !== '*') return; const here = v.rows[o.r][o.c] === '*' || look.some((_, j) => due(o, j)), was = heap[i];
        heap[i] = here ? was + (1 - was) * toward(dt, 5) : Math.max(0, was - dt * 5); if (!here && was === 1 && !first) burst(o, 7, 0.15);
        if (heap[i] > 0.01) snow.put(i, o.x, y0 + TOP - 0.02, o.z, 1.5 + 0.42 * heap[i], 0.36 * heap[i], 1.5 + 0.42 * heap[i], Math.floor(rnd(i,
          9) * 4) * Math.PI / 2); else snow.hide(i);
      });
      // ── 残り火：玉がとけると、消えて黒い炭になる ──
      fires.forEach((o, i) => {
        const on = v.rows[o.r][o.c] === '^' || look.some((e, j) => e.on && !e.melt && !v.balls[j] && Math.hypot(e.x - o.x, e.z - o.z) < 2.1),
          hot = 0.75 + 0.25 * Math.sin(time * 3.1 + i * 2) * Math.sin(time * 1.7), sat = v.balls.some(b => b && b[0] === o.c && b[1] === o.r);
        flames[i].on = on && !sat; flames[i].k = 0.85 + 0.15 * hot; embers.put(i, o.x, y0 + TOP + 0.02, o.z, 0.62);
        embers.tint(i, on ? color.setRGB(3.2 * hot, 0.75 * hot, 0.12) : color.setRGB(0.02, 0.02, 0.025));
      });

      // ── 皿：輪は、のっている玉と同じ大きさなら灯る。ちがう大きさの玉がいる間は、ゆっくりまたたく ──
      const done = v.set.every((ok, i) => ok && v.balls.every((b, j) => !b || b[0] !== dishes[i].c || b[1] !== dishes[i].r || rest(j))); won = done ? won + dt : 0;
      dishes.forEach((o, i) => {
        const sat = sits(o), ok = v.set[i] && sat >= 0;
        if (ok && glow[i] < 0.02 && !first) pop[i] = 0; pop[i] += dt; glow[i] += ((ok ? 1 : 0) - glow[i]) * toward(dt, ok ? 14 : 6);
        const r = RAD[o.size] + 0.09, y = y0 + TOP; discs.put(i, o.x, y + 0.005, o.z, r + 0.14, 0.05, r + 0.14);
        discs.put(dishes.length + i, o.x, y + 0.008, o.z, r * 0.8, 0.05, r * 0.8);
        color.copy(sat >= 0 && !ok ? low : cold).multiplyScalar(sat >= 0 && !ok ? 0.75 + 0.5 * Math.sin(time * 5) : 1).lerp(INK.warm, glow[i]);
        rings.put(i, o.x, y + 0.045, o.z, r, 1, r); rings.tint(i, color);
        // 皿のまん中の点：1〜3 つ。真上の遠くからでも、数で大きさが分かる
        signs.put(plates.length * 2 + dishes.length * 6 + i, '点' + o.size, o.x, y + 0.04, o.z, 0.55 + o.size * 0.22, 0, color, true);
        for (const [n, late] of [[1, 0], [2, 0.22]]) {                                  // そろった時：光の輪が立ちのぼる。全部そろえば、もう 1 回、大きく
          const w = done ? (won - late - i * 0.1) / 1.2 : n === 1 ? pop[i] / 0.7 : 1, k2 = dishes.length * n + i;
          if (w > 0 && w < 1) { const fat = r * (1 + w * (done ? 0.5 : 0.25)); rings.put(k2, o.x, y + 0.1 + (done ? 2.3 : 1) * w * (2 - w), o.z, fat, 1 - w * w, fat);
            rings.tint(k2, color.copy(INK.warm).multiplyScalar(1 - w * w)); } else rings.hide(k2);
        }
        for (let j = 0; j < 6; j++) {                                                 // 雪の結晶が、輪のまわりから舞い上がる
          const w = done ? (won - 0.15 - j * 0.07) / 1.5 : 1, a = j / 6 * t.TAU + w * 2.4, k2 = plates.length * 2 + i * 6 + j; if (w <= 0 || w >= 1) { signs.hide(k2); continue; }
          signs.put(k2, '雪', o.x + Math.cos(a) * (r + 0.2 + w * 0.5), y + 0.3 + w * 2.2, o.z + Math.sin(a) * (r + 0.2 + w * 0.5), 0.4 * Math.sin(w * Math.PI), a, INK.warm);
        }
      });

      // ── 重し石と門：しずんだ重し石から、みぞの光が門へとどく。全部とどくと、鉄の棒が地面に沈む ──
      plates.forEach((o, i) => {
        const on = v.down.some(([c, r]) => c === o.c && r === o.r); sink[i] += ((on ? 1 : 0) - sink[i]) * toward(dt, 10); const y = y0 + TOP + 0.11 * (1 - sink[i]);
        slabs.put(i, o.x, y - 0.06, o.z, 1.8, 0.13, 1.8); frame(gates.length + i, o, y + 0.01, 0.82, color.copy(low).lerp(INK.warm, sink[i]));
        for (const j of [0, 1]) signs.put(i * 2 + j, '人', o.x + (j - 0.5) * 0.44, y + 0.012, o.z + (j - 0.5) * 0.16, 0.8, 0, on ? INK.warm : cold, true);   // 足あと 2 つ
      });
      trail.forEach(({ a, l }, i) => l.forEach(([b, c], j) => {
        const x = Math.abs(b.x - c.x), z = Math.abs(b.z - c.z); lines.put(i * 4 + j, (b.x + c.x) / 2, y0 + TOP + 0.006, (b.z + c.z) / 2, x + 0.09, 0.02, z + 0.09);
        lines.tint(i * 4 + j, color.copy(grey).lerp(INK.warm, sink[plates.indexOf(a)] * 0.7));
      }));
      gate += ((v.open ? 1 : 0) - gate) * toward(dt, v.open ? 7 : 12);
      gates.forEach((o, i) => {
        const held = v.balls.some(b => b && b[0] === o.c && b[1] === o.r) ? 1 : gate, y = y0 + TOP + 0.05 - held * (SPIKE + 0.02);
        for (let j = 0; j < LIMBS; j++) spikes.put(i * LIMBS + j, o.x + (j % 3 - 1) * 0.52, y, o.z + (Math.floor(j / 3) - 1) * 0.52, 1.35, SPIKE, 1.35);
        frame(i, o, y0 + TOP + 0.01, 0.86, color.copy(low).lerp(INK.warm, gate));
      });

      smoke.forEach((o, i) => {
        o.t += dt; const w = o.t / (0.5 + o.up); if (w <= 0 || w >= 1) { puff.hide(i); return; } const far = 0.35 + w * (0.75 - o.up * 0.5);
        puff.put(i, o.x + Math.cos(o.a) * far, y0 + 0.12 + (o.up * 2.4 * w + Math.sin(w * Math.PI) * 0.3), o.z + Math.sin(o.a) * far, (0.1 + o.up * 0.16 * w) * (1 - w * w));
      });
      first = false;
    };
  },
  sketch: () => {},
};
