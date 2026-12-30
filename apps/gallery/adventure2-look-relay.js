/* もふもふ冒険 2：消える火皿（relay）の見た目だけ。規則は adventure2-k-relay.js。口の説明は tools/adv2/README.md
   石の台にのせた鉄の皿。ふちの石は 5 秒に 1 つずつ暗くなり、炎の高さは、皿の大きさによらず、のこりの秒を表す（同じ高さなら、同じ秒）。皿の横に、赤い布をむすんだ棒：雪原で見つける目じるしで、布は風の向きになびく。布の上には、ふちの石と同じ数の石がならび、いっしょに、下から暗くなる（皿が体にかくれても、遠くからでも、のこりが読める）
   皿の割れた石の台：雪の上の、平たい石。わきに、割れた鉄の皿。火を持って乗ると、ふちの石が、手の火ののこりだけ光る。皿が全部燃えている間は、かすかに、またたく
   元火の皿：石の輪の中の、たきぎをのせた皿。へりはじめるまで、ふちの石は雪の下。へりはじめると、雪がとけて、ほかの皿と同じ石が見える／炉：雪のつもった元火。火をうつすと、もえだす
   樋：高い木の足にのった溝に、黒い油。火が走ったあとは、赤くのこり、油がもどるまで灰色。低い所だけ、手がとどく（鉄の受け皿と、赤い布の棒が目じるし）。わきに、頭に黒い石をのせた石が、火が 5 秒走るごとに 1 つ立つ／火ばち：持ち手のある皿と、丸いくぼみのある石の台
   雪の家：雪のれんがを丸く積んだ家。屋根の穴から、のろしのけむり。戸口の上の石の数は、つながった穴のふちに立つ石の数と同じ／穴：石でかこんだ黒い穴。火をのむと、奥が光る。家の皿に火がつくと、火がふき出す
   風：氷の大きな板と、そのうしろにのびる雪だまり。吹かれる雪の筋は、板のうしろだけ、とぎれる。人の体が、だれかの手の火を風からかくしている間は、その人のうしろにも、小さな雪だまりができる */
import { lit, plain } from './adventure2-scene.js?v=5.00';
import { noise } from './adventure2-world.js?v=5.00';
import { BURN, COAL, HAND, HUT, LEE, at, board, foot, posts as stonesOf, road, sheltered } from './adventure2-k-relay.js?v=5.00';

const BOWL = [[0, 0], [0.34, 0], [0.62, 0.07], [0.88, 0.27], [1, 0.47], [1.05, 0.5], [0.97, 0.51], [0.84, 0.32], [0.58, 0.18], [0, 0.14]];
const RIM = [0.4, 0.58, 0.82], TALL = [0.78, 0.84, 0.92], TOP = 2.75, BEAD = 0.118, PUFF = 11, FLY = 0.8, STREAK = 80,
  ROWS = [[0.12, 0.62], [0.5, 0.6], [0.88, 0.56], [1.22, 0.5]];   // RIM・TALL：皿の半径と高さ／TOP：高い柱の高さ／BEAD：棒の石の間かく／ROWS：雪の家の段 [仰ぐ角, れんがの幅]
const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
// 炎の大きさ：のこりの秒だけで決まる。さいごの 4 秒は、ちらちらする
const flare = (sec, time) => (1.35 * Math.sqrt(Math.min(60, sec) / 60) - 0.35) * (sec < 4 ? 0.8 + 0.35 * Math.sin(time * 23) : 1);

// ── 絵と形（島で 1 度だけ作る）──
const canvas = (T, size, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = size; let n = 13;
  draw(c.getContext('2d'), () => (n = n * 16807 % 2147483647) / 2147483647, size); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace;
  x.anisotropy = 4; return x;
};
// けむり：ふちのぼけた、むらのある丸
function haze(c, rnd, w) {
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 7, d = rnd() * w * 0.24, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, r = w * (0.12 + rnd() * 0.13),
      l = c.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(255,255,255,0.2)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = l; c.fillRect(0, 0, w, w);
  }
}
// 木：長い木目と、ふし
function grain(c, rnd, w) {
  c.fillStyle = '#6a4c34'; c.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const x = rnd() * w, d = rnd() > 0.6;
    c.strokeStyle = d ? `rgba(214,178,138,${0.05 + rnd() * 0.12})` : `rgba(28,16,10,${0.08 + rnd() * 0.24})`; c.lineWidth = 0.5 + rnd() * 2; c.beginPath();
    c.moveTo(x, 0); c.bezierCurveTo(x + rnd() * 9 - 4, w * 0.3, x + rnd() * 9 - 4, w * 0.7, x + rnd() * 6 - 3, w); c.stroke(); }
  for (let i = 0; i < 4; i++) { const x = rnd() * w, y = rnd() * w; for (let r = 7; r > 1; r -= 1.6) { c.strokeStyle = 'rgba(26,14,8,0.5)'; c.lineWidth = 1;
      c.beginPath(); c.ellipse(x, y, r * 0.6, r, 0, 0, 7); c.stroke(); } }
}
// 氷：下は青く深く、上は霜で白い。白いひび
function frozen(c, rnd, w) {
  const l = c.createLinearGradient(0, 0, 0, w); [[0, '#f3f8fb'], [0.14, '#d3e6ee'], [0.5, '#a3c6d6'], [1, '#7ba6bb']].forEach(([a, b]) => l.addColorStop(a, b));
  c.fillStyle = l; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 900; i++) { const y = rnd() ** 2 * w; c.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.2})`; c.beginPath();
    c.arc(rnd() * w, y, rnd() ** 3 * 7 + 0.6, 0, 7); c.fill(); }
  for (let i = 0; i < 17; i++) { let x = rnd() * w, y = rnd() * w, a = 1.2 + rnd() * 0.9; c.strokeStyle = `rgba(250,254,255,${0.25 + rnd() * 0.45})`;
    c.lineWidth = 0.6 + rnd() * 1.8; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { a += rnd() * 0.9 - 0.45; x += Math.cos(a) * 15;
      y += Math.sin(a) * 15; c.lineTo(x, y); } c.stroke(); }
}
// 欠けた氷の板（1×1×1、底が y 0）
function shard(T) {
  const g = new T.BoxGeometry(1, 1, 1, 7, 7, 2).translate(0, 0.5, 0), { position: p } = g.attributes;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 3.1 + 5, y * 2.7 + z, 61),
    m = noise(x * 5.3, y * 4.9 + z * 3, 62);
    p.setXYZ(i, x * (1 + 0.05 * n - 0.06 * y), y * (1 + (y > 0.8 ? 0.13 * noise(x * 4.3, 3, 63) : 0)), z * (1 - 0.35 * y) + 0.13 * m); } g.computeVertexNormals();
    return g;
}
// 布：むすび目から +z へのびて、先が細い
function cloth(T) {
  const g = new T.PlaneGeometry(1, 0.3, 10, 2).rotateY(-Math.PI / 2).translate(0, 0, 0.5), { position: p } = g.attributes;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, 0.09 * Math.sin(z * 7) * z); p.setY(i, p.getY(i) * (1 - 0.45 * z) - 0.05 * z * z); } g.computeVertexNormals(); return g;
}
const shared = t => t.geo('relay', () => {
  const T = t.THREE, std = o => lit(new T.MeshStandardMaterial(o)), wood = canvas(T, 128, grain), ice = canvas(T, 256, frozen);
  const lathe = (pts, n, turn) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n, 0, turn);
  return {
    // 皿（ふちの半径 1、高さ 0.5）と、割れた皿の 1 かけ／火ばちの持ち手（半円）／けむりの板／棒にむすんだ布（+z へのびる）
    bowl: lathe(BOWL, 28), shell: lathe(BOWL, 9, 2.1),
      arch: new T.TorusGeometry(1, 0.055, 8, 24, Math.PI), puff: new T.PlaneGeometry(1, 1), shard: shard(T), cloth: cloth(T),
    iron: std({ color: 0x3b3d44, roughness: 0.5, metalness: 0.6, emissive: 0x0c1220 }), wood: std({ map: wood, bumpMap: wood, bumpScale: 1.5, roughness: 0.9 }),
      pane: std({ map: ice, roughness: 0.1, emissive: 0x16303e, transparent: true, opacity: 0.64, depthWrite: false }),
    slab: std({ map: ice, bumpMap: ice, bumpScale: 1.2, roughness: 0.22, emissive: 0x101c26 }),
      smoke: plain({ map: canvas(T, 128, haze), transparent: true, depthWrite: false, side: T.DoubleSide })
  };
});


// 盤 st の物を g に作る。炎だけは、段が変わる時にいっしょに沈むように、root に置く
function scene(p, root, g, t, s, st) {
  const { THREE: T, H, INK, mat, form, many, mesh, col } = t, own = shared(t), here = c => { const o = at(p, c); return { ...o, y: H(o.x, o.z) }; }, D = st.at.length, hut = !!st.hut,
    SOOT = col(0.05, 0.05, 0.06), EMBER = col(1.5, 0.28, 0.05), MOON = col(0.55, 0.62, 0.8), fires = [], fire = (...a) => { const f = t.fire(root, ...a); fires.push(f); return f; };
  const stones = [], bowls = [], boxes = [], logs = [], poles = [], M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), Z = new T.Vector3(), rand = i => noise(i * 7.31, i * 3.17, 21);
  // 向きを 2 つ（よこ ry・たて rx）持つ物を、並べた物の i 番めに置く
  const pose = (m, i, x, y, z, sx, sy, sz, ry, rx = 0, rz = 0) => { m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Z.set(sx, sy, sz))); m.instanceMatrix.needsUpdate = true; };
  g.userData.ball.radius = Math.max(g.userData.ball.radius, ...[...st.at, ...st.src].map(c => Math.hypot(...c.slice(0, 2)) + 6));   // まん中から遠い皿も、見える範囲に入れる
  // 元火と、火のない炉と、皿の元火（おなじ形）
  for (const c of [...st.src, ...(st.cold ? [st.cold] : []), ...(st.root != null ? [st.at[st.root]] : [])]) {
    const { x, y, z } = here(c); for (let i = 0; i < 9; i++) { const a = i / 9 * t.TAU; stones.push([x + Math.sin(a) * 0.66, y - 0.08, z + Math.cos(a) * 0.66, 0.34, 0.3 + 0.08 * rand(i), 0.3, a]); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * t.TAU; logs.push([x + Math.sin(a) * 0.2, y + 0.24, z + Math.cos(a) * 0.2, a, -0.95]); }
  }
  const pole = (c, far, n = 0) => { const o = at(p, c), a = Math.atan2(c[0], c[1]) + 0.9, x = o.x + Math.sin(a) * far, z = o.z + Math.cos(a) * far; return poles.push({ x, z, y: H(x, z), n }) - 1; };   // n：棒の石の数
  if (st.cold) pole(st.cold, 1.15);
  // 皿：ふちの高さ top と、まん中。横に、布をむすんだ棒
  const dish = st.at.map((d, i) => {
    const o = here(d), r = RIM[d[2]], high = d[3] && !hut, root = i === st.root, top = high ? TOP : root ? 0.56 : TALL[d[2]], x = o.x, z = o.z;
    if (high) for (let k = 0; k < 4; k++) stones.push([x + 0.03 * rand(k + i), o.y - 0.15 + k * 0.62, z + 0.03 * rand(k + 5), 1.05 - k * 0.09, 0.66, 0.98 - k * 0.09, k * 0.7 + i]);
    else stones.push([x, o.y - 0.12, z, r * 1.75, 0.3, r * 1.75, i * 1.3], [x, o.y + 0.12, z, r * 1.05 + 0.08, top - 0.52, r * 1.05 + 0.08, i * 2.1]);
    bowls.push([x, o.y + top - 0.42, z, r, 0.84, r, 0]);
    const rod = !hut && !high && !root ? pole(d, r + 0.42, BURN[d[2]] / COAL) : null;
    return { rod, x, z, y: o.y + top, r, n: BURN[d[2]] / COAL, fire: fire(x, o.y + top - 0.12, z, 1.5, 15), was: 0, off: 9, on: 9, size: d[2] };
  });
  // 樋：木の溝。底板と、両わきの板と、足。低い所のほかは、人の背より高い
  const { rail } = st, path = rail?.path, way = path && road(path), oil = [], posts = [], marks = path ? stonesOf(rail) : []; let deck = null;
  if (path) {
    let sum = 0; deck = path.map((c, i) => {
      if (i) sum += Math.hypot(c[0] - path[i - 1][0], c[1] - path[i - 1][1]); const o = here(c), out = Math.min(...rail.low.map(k => Math.abs(k * way.L - sum)));
      return { ...o, y: o.y + 0.42 + (TOP - 0.42) * ease(out / 5) };
    });
    for (let i = 0; i < deck.length - 1; i++) {
      const a = deck[i], b = deck[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z), rx = -Math.atan2(b.y - a.y, L), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2,
        long = Math.hypot(L, b.y - a.y) + 0.06, c = Math.cos(ry), n = Math.sin(ry), tall = a.y - H(a.x, a.z); boxes.push([x, y, z, 0.3, 0.045, long, ry, rx]);
      for (const e of [-1, 1]) {
        boxes.push([x + c * 0.16 * e, y + 0.07, z - n * 0.16 * e, 0.045, 0.19, long, ry, rx]); const wide = 0.2 + 0.09 * tall, h = a.y - H(a.x + c * wide * e, a.z - n * wide * e) + 0.16;
        boxes.push([a.x + c * (0.2 + wide) / 2 * e, a.y - h / 2 + 0.1, a.z - n * (0.2 + wide) / 2 * e, 0.075, h + 0.1, 0.075, ry, 0, (wide - 0.2) / h * e]);   // 高い所の足は、すこし開く
      }
      if (tall > 1.4) boxes.push([a.x, a.y - tall * 0.55, a.z, 0.5 + 0.09 * tall, 0.07, 0.06, ry, 0, 0.35 * (i % 2 ? 1 : -1)]);   // すじかい
      const parts = Math.max(1, Math.round(long / 0.55)); for (let k = 0; k < parts; k++) { const f = (k + 0.5) / parts; oil.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f + 0.035, z: a.z + (b.z - a.z) * f, long: long / parts * 0.96, ry, rx }); }
    }
    sum = 0; for (const [i, o] of oil.entries()) { if (i) sum += Math.hypot(o.x - oil[i - 1].x, o.z - oil[i - 1].z); o.k = sum; } for (const o of oil) o.k /= sum || 1;
    for (const k of marks) {
      const c = way.at(k), e = way.at(k + 0.01), L = Math.hypot(e[0] - c[0], e[1] - c[1]), x = p.x + c[0] + (e[1] - c[1]) / L * 0.7, z = p.z + c[1] - (e[0] - c[0]) / L * 0.7, y = H(x, z);
      stones.push([x, y - 0.12, z, 0.36, 0.72, 0.32, k * 40]); posts.push({ x, y: y + 0.62, z, k });
    }
    for (const k of rail.low) {                                                       // 火を入れる所：石の台と、鉄の受け皿。棒は、樋のわきの石と、はんたいがわ
      const c = way.at(k), { x, z } = at(p, c), h = H(x, z); stones.push([x, h - 0.1, z, 0.62, 0.52, 0.62, 0.6]); bowls.push([x, h + 0.36, z, 0.34, 0.7, 0.34, 0]);
      if (!foot(rail)) { const a = way.at(k - 0.01), e = way.at(k + 0.01), L = Math.hypot(e[0] - a[0], e[1] - a[1]), X = x - (e[1] - a[1]) / L * 0.8, Z = z + (e[0] - a[0]) / L * 0.8; poles.push({ x: X, z: Z, y: H(X, Z), n: 0 }); }
    }
  }
  // 火をのむ穴。ふちに立つ高い石の数は、つながった家の、戸口の上の石の数と同じ
  const holes = (st.hole || []).map((r, j) => {
    const o = here(r); for (let i = 0; i < 9; i++) { const a = i / 9 * t.TAU + j, tall = i < r[3] * 2 && i % 2 === 0; stones.push([o.x + Math.sin(a) * 0.72, o.y - 0.12, o.z + Math.cos(a) * 0.72, tall ? 0.36 : 0.48, tall ? 1.35 + 0.1 * rand(i) : 0.3 + 0.08 * rand(i + j), 0.34, a]); }
    return { ...o, was: null, glow: 9, r: 0.42, fire: fire(o.x, o.y + 0.25, o.z, 1.6, 15), on: 9, left: 0 };
  });
  // 雪の家：れんがを丸く積む。戸口は、まん中の反対がわ
  const bricks = [], panes = []; if (hut) st.at.forEach((d, i) => {
    const o = dish[i], y = H(o.x, o.z), door = Math.atan2(d[0], d[1]), gx = Math.sin(door), gz = Math.cos(door), n = st.hole.find(h => h[2] === i)?.[3] || 0; ROWS.forEach(([up, wide], k) => {
      const r = (HUT + 0.12) * Math.cos(up), n = Math.round(t.TAU * r / (wide + 0.05));
      for (let j = 0; j < n; j++) {
        const a = door + (j + 0.5 + k % 2 * 0.5) / n * t.TAU, off = Math.atan2(Math.sin(a - door), Math.cos(a - door)); if (Math.abs(off) < [0.52, 0.5, 0.3, 0][k]) continue;
        bricks.push([o.x + Math.sin(a) * r, y + 0.1 + (HUT + 0.55) * Math.sin(up), o.z + Math.cos(a) * r, wide + 0.05, 0.83, 0.42, a, -up * 0.85]);
      }
    });
    for (const e of [-1, 1]) bricks.push([o.x + gx * (HUT + 0.18) + gz * 0.86 * e, y + 0.5, o.z + gz * (HUT + 0.18) - gx * 0.86 * e, 0.34, 1.25, 0.5, door, 0]);
    bricks.push([o.x + gx * (HUT + 0.1), y + 1.33, o.z + gz * (HUT + 0.1), 2.05, 0.36, 0.5, door, 0]); if (d[3]) panes.push([o.x + gx * (HUT + 0.15), y + 0.55, o.z + gz * (HUT + 0.15), 1.42, 1.25, 0.09, door, 0]);
    for (let k = 0; k < n; k++) { const e = (k - (n - 1) / 2) * 0.5; stones.push([o.x + gx * (HUT + 0.1) + gz * e, y + 1.49, o.z + gz * (HUT + 0.1) - gx * e, 0.32, 0.58 + 0.06 * rand(k), 0.3, door + 0.2 * rand(k)]); }
  });
  // 風：氷の板と、雪だまり
  const wall = st.wind?.wall.map(here) || [], [ux, uz] = st.wind?.to || [0, 0], turn = Math.atan2(ux, uz), slabs = wall.length && many(g, own.shard, own.slab, wall.length * 2), streak = st.wind && many(g, form.box, mat.glow, STREAK, false);
  wall.forEach((o, i) => {
    slabs.put(i * 2, o.x, o.y - 0.3, o.z, LEE.half * 1.32, 2.7 + 0.3 * rand(i), 0.5, turn + 0.05 * rand(i + 3)); const e = rand(i + 9) > 0 ? 1 : -1;
    slabs.put(i * 2 + 1, o.x + uz * 1.05 * e, o.y - 0.3, o.z - ux * 1.05 * e, LEE.half * 0.8, 1.7 + 0.4 * rand(i + 6), 0.62, turn + 0.12 * e);
  });
  // 雪だまり：板の高さの半分から始まって、風下へなだらかに消える。地面にそわせて、全部を 1 つの形にする
  if (wall.length) {
    const pos = [], tri = [], A = 10, B = 18; for (const o of wall) {
      const n = pos.length / 3; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
        const e = i / A * 2 - 1, f = j / B, wide = (LEE.wide + 0.25) * (1 - 0.35 * f * f), a = 0.25 + f * (LEE.long + 0.4), x = o.x + ux * a + uz * e * wide, z = o.z + uz * a - ux * e * wide,
          tall = 0.62 * (1 - f) ** 1.4 * (1 - e * e) ** 1.3 + 0.05 * noise(x * 1.3, z * 1.3, 64) * (1 - f) * (1 - e * e);
        pos.push(x - p.x, H(x, z) - 0.03 + tall + 0.045 * (1 - e ** 6) * (1 - f ** 5), z - p.z); if (i < A && j < B) { const k = n + j * (A + 1) + i; tri.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(tri); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(5) < 0) { geo.setIndex(tri.reverse()); geo.computeVertexNormals(); } g.userData.trash.push(() => geo.dispose()); mesh(g, geo, mat.snow, p.x, 0, p.z);
  }
  // 火ばちと台
  const pot = st.pot && { stand: here(st.pot), x: 0, y: 0, z: 0, set: false, was: 0, off: 9, on: 9, r: RIM[st.pot[2]] * 0.72, n: BURN[st.pot[2]] / COAL, fire: fire(0, 0, 0, 1.35, 15) };
  if (pot) { const { x, y, z } = pot.stand; stones.push([x, y - 0.12, z, 1.0, 0.36, 1.0, 0.4], [x, y + 0.2, z, 0.72, 0.42, 0.72, 1.1]); pole(st.pot, 1.05); }

  // 皿のない石の台
  const man = st.man && { ...here(st.man), r: 0.8, was: 0, on: 9 }; if (man) {
    const { x, y, z } = man, slab = mesh(g, form.disc, mat.stone, x, y, z); slab.scale.set(0.88, 0.16, 0.88); man.y = y + 0.07; man.rod = pole(st.man, 1.3, Math.ceil(HAND / COAL));
    const m = many(g, own.shell, own.iron, 3); [[1.18, 0.2, 0.5, 0.35], [1.5, 0.95, 3.4, 1.05], [1.02, 1.35, 5.2, -0.5]].forEach(([far, a, ry, rx], i) => { const X = x + Math.sin(a - 2) * far, Z = z + Math.cos(a - 2) * far; pose(m, i, X, H(X, Z) + 0.03, Z, 0.5, 0.95, 0.5, ry, rx); });
  }

  // 動かない物は 1 度だけ置く
  const stone = many(g, form.block, mat.stone, stones.length), bowl = many(g, own.bowl, own.iron, bowls.length + (pot ? 1 : 0)); stones.forEach((v, i) => stone.put(i, ...v)); bowls.forEach((v, i) => bowl.put(i, ...v));
  if (logs.length) { const m = many(g, t.geo('relaylog', () => new T.CylinderGeometry(0.075, 0.09, 0.95, 9)), own.wood, logs.length); logs.forEach(([x, y, z, a, k], i) => pose(m, i, x, y, z, 1, 1, 1, a, k)); }
  if (boxes.length) { const m = many(g, form.box, own.wood, boxes.length); boxes.forEach((v, i) => pose(m, i, ...v)); }
  if (bricks.length) { const m = many(g, form.box, mat.snow, bricks.length); bricks.forEach((v, i) => { pose(m, i, ...v); const k = 0.9 + 0.12 * rand(i); m.tint(i, col(k, k, k * 1.02)); }); }
  if (panes.length) { const m = many(g, form.box, own.pane, panes.length, false); panes.forEach((v, i) => pose(m, i, ...v)); }
  const src = [...st.src, ...(st.cold ? [st.cold] : [])].map(c => { const { x, y, z } = here(c); return Object.assign(fire(x, y + 0.02, z, c[2] ? 1.7 : 1.15, 18), { on: true }); }), strip = oil.length && many(g, form.box, mat.glow, oil.length, false),
    balls = path ? Array.from({ length: Math.max(4, rail.low.length * 2) }, () => fire(0, 0, 0, 0.95, 15)) : []; oil.forEach((o, i) => pose(strip, i, o.x, o.y, o.z, 0.2, 0.012, o.long, o.ry, o.rx));
  const mound = st.cold && { ...here(st.cold), m: many(g, form.ball, mat.snow, 7), k: 0, shut: true }, lees = st.wind && { m: many(g, form.ball, mat.snow, 3), l: [0, 1, 2].map(() => ({ k: 0 })) }, rod = poles.length && many(g, form.box, own.wood, poles.length), cloth = poles.length && many(g, own.cloth, mat.red, poles.length * 2);
  const cap = st.root != null && { k: 0, m: many(g, form.ball, mat.snow, 7) };          // 元火の皿の、ふちにつもった雪
  const pit = holes.length && many(g, form.round, mat.glow, holes.length, false), arch = pot && mesh(g, own.arch, own.iron, 0, -99, 0), ring = pot && mesh(g, form.hoop(0.27, 0.03), t.mat.glow.clone(), pot.stand.x, pot.stand.y + 0.635, pot.stand.z, false);
  if (ring) g.userData.trash.push(() => ring.material.dispose());
  const count = dish.map(d => d.n), first = count.map((_, i) => count.slice(0, i).reduce((a, b) => a + b, 0)), all = count.reduce((a, b) => a + b, 0), hung = poles.map((_, i) => poles.slice(0, i).reduce((a, b) => a + b.n, all + (pot ? pot.n : 0) + (man ? 3 : 0))), last = all + (pot ? pot.n : 0) + (man ? 3 : 0) + poles.reduce((a, b) => a + b.n, 0),
    rim = many(g, form.lump, mat.glow, last + posts.length, false),
    sparks = many(g, form.lump, mat.warm, (D + Math.max(4, balls.length)) * 12, false), smoke = many(g, own.puff, own.smoke, D * PUFF + PUFF, false); smoke.renderOrder = 4;
  const tint = col(0, 0, 0), grey = col(0, 0, 0), ASH = col(0.17, 0.165, 0.16), hot = oil.map(() => -99), flown = Array.from({ length: STREAK }, (_, i) => [rand(i) * 18, rand(i + 200) * 20, 0.25 + 1.5 * Math.abs(rand(i + 400)), 0.7 + 0.5 * Math.abs(rand(i + 600))]); let won = 0, gust = 0, blown = 9;

  // ふちの石：のこりの秒の分だけ光る。つぎに消える石は、だんだん暗くなる
  const coals = (from, n, o, left, flash) => { for (let i = 0; i < n; i++) { const a = i / n * t.TAU, k = clamp(left / COAL - i); rim.put(from + i, o.x + Math.sin(a) * o.r * 1.03, o.y + 0.04, o.z + Math.cos(a) * o.r * 1.03, 0.12); rim.tint(from + i, tint.copy(SOOT).lerp(INK.warm, k * (0.75 + flash))); } };
  // 棒の石：上から数えて、のこりの分だけ光る
  const string = (b, from, left, flash) => { for (let i = 0; i < b.n; i++) { rim.put(from + i, b.x, b.y + 2.72 - i * BEAD, b.z, 0.058); rim.tint(from + i, tint.copy(SOOT).lerp(INK.warm, clamp(left / COAL - i) * (0.75 + flash))); } };
  // 火の粉：ついた時は上へはじけ、段が解けた時は、高く舞う
  const burst = (n, o, age, high) => {
    const k = age / (high ? 1.6 : FLY); for (let i = 0; i < 12; i++) {
      if (k >= 1) { sparks.hide(n * 12 + i); continue; } const a = i * 2.4, r = o.r * 0.6 + k * (0.35 + 0.05 * i % 0.4) * (high ? 1.8 : 1);
      sparks.put(n * 12 + i, o.x + Math.sin(a + k) * r, o.y + (0.4 + 0.14 * i) * k * (high ? 2.6 : 1.3) - (high ? 1.2 : 0.7) * k * k, o.z + Math.cos(a + k) * r, 0.036 * (1 - k));
    }
  };
  const puffs = (n, x, y, z, age, night, tall, warm, more = 1) => {                   // けむり：下から上へ、ひろがりながら流れる。age が負なら出さない
    const cam = t.view.camera?.position || { x, z: z - 9 }; for (let i = 0; i < PUFF; i++) {
      const k = more ? (age * 0.16 + i / PUFF) % 1 : age / 1.8 - i * 0.07, j = n * PUFF + i; if (age < 0 || k <= 0 || k >= 1 || (more && k * 6 > age)) { smoke.hide(j); continue; }
      const px = x + Math.sin(i * 2.1 + k * 3) * 0.25 * k * tall / 2 + k * k * tall * 0.16, pz = z + Math.cos(i * 1.7 + k * 2) * 0.2 * k * tall / 2;
      smoke.put(j, px, y + k * tall, pz, (0.7 + k * tall * 0.36) * Math.min(1, k * 8) * Math.min(1, (1 - k) * 3), undefined, 1, Math.atan2(cam.x - px, cam.z - pz));
      grey.setScalar(0.2 + 0.24 * k).lerp(MOON, 0.18).multiplyScalar(1 - 0.72 * night); if (warm) grey.lerp(EMBER, (0.08 + 0.3 * night) * (1 - k) ** 12); smoke.tint(j, grey);
    }
  };
  // 棒と布。風があれば、風の向きへなびく
  const banners = (time, o) => poles.forEach((b, i) => {
    const k = o ? clamp(o.k * 1.2) : 0, wave = Math.sin(time * (2 + 7 * k) + i * 2), tall = 3; pose(rod, i, b.x, b.y + tall / 2 - 0.2, b.z, 0.06, tall, 0.06, i, 0.03 * rand(i));
    for (const e of [0, 1]) pose(cloth, i * 2 + e, b.x, b.y + 2.58 - b.n * BEAD, b.z, 1, 1, 0.95 + 0.25 * k, (o ? Math.atan2(o.d[0], o.d[1]) : i * 1.7 + 0.6) + 0.12 * wave, (1 - k) * 1.32 + 0.09 * wave, e * Math.PI / 2);   // 2 枚を十字に組む：どちらから見ても、布が見える
  });
  return { fires, fit(v, q, time, dt) {
    const over = s < p.v[0] || q.over(p); won = over ? won + dt : 0; const fade = q.night;
    dish.forEach((o, i) => {
      const d = v.at[i], left = d.left ?? 0, seen = d.left != null; if (seen && left > o.was + 1) o.on = 0; if (seen && !left && o.was > 0) o.off = 0; if (seen) o.was = left; o.on += dt; o.off += dt;
      o.fire.on = left > 0; o.fire.k = flare(left, time) + (won ? 0.5 * ease(won * 3) * Math.max(0, 1.6 - won) : 0) + 0.35 * Math.max(0, 1 - o.on * 3); coals(first[i], o.n, o, over ? BURN[o.size] : left, Math.max(0, 1 - o.on * 2));
      burst(i, o, won ? won : o.on, !!won);
      if (hut) puffs(i, o.x, H(o.x, o.z) + 2.1, o.z, d.smoke ? (o.up = (o.up || 0) + dt) + 1 : (o.up = 0, -1), fade, 14, true); else puffs(i, o.x, o.y + 0.1, o.z, o.off < 2.2 ? o.off : -1, fade, 1.8, false, 0);
    });
    src.forEach((f, i) => { f.k = 0.85 + 0.12 * Math.sin(time * 7); f.on = i < v.src.length; });
    if (mound) {                                                                      // 炉の雪：火がつくと、低くなって消える。とける時に、しずくが飛ぶ
      const shut = !!v.cold; mound.k += ((shut ? 1 : 0) - mound.k) * Math.min(1, dt * 4); const { m, k, x, y, z } = mound; if (mound.shut && !shut) mound.age = 0; mound.shut = shut; mound.age = (mound.age ?? 9) + dt;
      if (k < 0.02) m.hide(0); else m.put(0, x, y + 0.2, z, 0.5 * k, 0.26 * k, 0.46 * k);
      for (let i = 1; i < 7; i++) { const e = (time * 1.5 + i * 0.37) % 1, a = i * 1.9; if (mound.age < 1) m.put(i, x + Math.sin(a) * 1.12, y + 0.75 * k + 0.1 - e * e * 0.8, z + Math.cos(a) * 1.05, 0.035); else m.hide(i); }
    }
    if (cap) {                                                                        // 元火の皿がへりはじめると、ふちの雪がとけて、石が出る
      const o = dish[st.root], calm = !!v.at[st.root].calm; cap.k += ((calm ? 1 : 0) - cap.k) * (cap.set ? Math.min(1, dt * 3) : 1); cap.set = true;
      for (let i = 0; i < 7; i++) { const a = i / 7 * t.TAU + 0.4; if (cap.k < 0.03) cap.m.hide(i); else cap.m.put(i, o.x + Math.sin(a) * o.r * 1.02, o.y + 0.02, o.z + Math.cos(a) * o.r * 1.02, 0.2 * cap.k, 0.12 * cap.k, 0.17 * cap.k, a); }
      if (cap.k > 0.5) for (let i = 0; i < o.n; i++) rim.hide(first[st.root] + i);
    }
    if (poles.length) banners(time, v.wind);
    if (man) { const { left } = v.man; if (left > 0 && !man.was) man.on = 0; man.was = left; man.on += dt; coals(all, 3, man, left, Math.max(0, 1 - man.on * 2)); if (v.man.call && !left) for (let i = 0; i < 3; i++) rim.tint(all + i, tint.copy(SOOT).lerp(INK.warm, 0.2 + 0.16 * Math.sin(time * 4))); burst(D, man, won ? won : man.on, !!won); }
    dish.forEach((o, j) => { if (o.rod != null) string(poles[o.rod], hung[o.rod], over ? BURN[o.size] : v.at[j].left ?? 0, Math.max(0, 1 - o.on * 2)); }); if (man) string(poles[man.rod], hung[man.rod], v.man.left, 0);
    if (path) {                                                                       // 樋の上の火と、こぼれる火の粉と、通ったあとの赤い油
      const { fires: l } = v.rail; balls.forEach((f, n) => {
        const k = l[n]?.k; f.on = k != null; for (let i = 0; i < 12; i++) {
          const e = (time * 0.9 + i / 12) % 1, j = (D + n) * 12 + i; if (k == null) sparks.hide(j); else sparks.put(j, f.x + 0.35 * Math.sin(i * 5 + n), f.y + 0.15 - e * e * 2.4, f.z + 0.35 * Math.cos(i * 4 + n), 0.045 * (1 - e));
        }
        if (k == null) return; const o = at(p, way.at(k)); let y = 0, near = 1e9; for (const e of oil) { const d = Math.hypot(e.x - o.x, e.z - o.z); if (d < near) { near = d; y = e.y; } }
        f.x = o.x; f.z = o.z; f.y += (y - f.y) * (Math.abs(y - f.y) > 2 ? 1 : Math.min(1, dt * 9)); f.k = 0.8 + 0.2 * Math.sin(time * 13 + n);
      });
      posts.forEach((o, i) => {                                                       // わきの石：火が通ると光り、油がもどるまで、赤くのこる
        if (l.some(({ k }) => Math.abs(o.k - k) < 0.02)) o.hot = time; const age = time - (o.hot ?? -99); rim.put(last + i, o.x, o.y, o.z, 0.15); rim.tint(last + i, tint.copy(SOOT).lerp(INK.warm, l.length || v.rail.dry > 0 ? Math.max(0.12, 0.9 - age * 0.5) * (age < 90) : 0));
      });
      const bare = l.length > 0 || v.rail.dry > 0; oil.forEach((o, i) => {
        if (l.some(({ k }) => Math.abs(o.k - k) < 0.022)) hot[i] = time; const age = time - hot[i], e = age < 0.8 ? 1 : Math.exp(-(age - 0.8) * 0.5); if (!bare && age > 0.8) hot[i] = Math.min(hot[i], time - 9);
        tint.copy(SOOT).multiplyScalar(0.5); if (bare && hot[i] > 0 && age < 90) tint.lerp(ASH, clamp(age - 1) * (l.length ? 1 : clamp(v.rail.dry / 5))); strip.tint(i, tint.lerp(age < 0.8 ? INK.warm : EMBER, clamp(e)));
      });
    }
    holes.forEach((o, j) => {
      const { k, fire: left } = v.hole[j]; if (k != null && o.was == null) o.glow = 0; if (left > o.left + 1) o.on = 0; o.was = k; o.left = left; o.glow += dt; o.on += dt; pit.put(j, o.x, o.y + 0.1, o.z, 0.62);
      o.fire.on = left > 0; o.fire.k = flare(left, time) + 0.6 * Math.max(0, 1 - o.on * 1.5); pit.tint(j, tint.setRGB(0.004, 0.005, 0.009).lerp(INK.hot, left > 0 ? 0.8 : o.glow < 2 ? Math.max(0, 1 - o.glow / 2) ** 2 : 0));
    });
    if (holes.length) {
      const o = holes.find(h => h.glow < FLY), f = holes.find(h => h.on < 1.6); burst(D, o ? { x: o.x, y: o.y + 0.6 - o.glow * 0.7, z: o.z, r: 0.4 } : holes[0], o ? o.glow : 9, false); burst(D + 1, f || holes[0], f ? f.on : 9, true);
    }
    if (st.wind) {
      const { d, k, blow, gone } = v.wind, me = q.me || p, run = clamp((k - 0.15) / 0.5); gust += dt * (3 + 9 * k); const ry = Math.atan2(d[0], d[1]); blown = gone ? blown + dt : 0;
      flown.forEach(([a, b, h, fast], i) => {
        const side = ((a + 60 + time * 0.3) % 18) - 9 + a * 0.35, along = (((b + gust * fast) % 34) + 34) % 34 - 17, x = me.x + d[1] * side + d[0] * along, z = me.z - d[0] * side + d[1] * along;
        if (run <= 0 || sheltered(p, st, { x: d[0], z: d[1] }, x, z) || v.wind.veil.some(b => { const X = x - p.x - b[0], Z = z - p.z - b[1], e = X * d[0] + Z * d[1]; return e > 0 && e < 3.4 && Math.abs(X * d[1] - Z * d[0]) < 1.35; })) { streak.hide(i); return; } const e = Math.min(1, (17 - Math.abs(along)) / 4);
        streak.put(i, x, H(x, z) + h, z, 0.016 * e, 0.012 * e, (0.4 + 1.1 * fast) * run * e, ry); streak.tint(i, grey.setScalar((1.1 - 0.8 * fade) * (0.55 + 0.3 * run)));
      });
      lees.l.forEach((o, i) => {                                                      // だれかの火を風からかくしている人の、うしろの雪だまり
        const b = v.wind.veil[i]; if (b) Object.assign(o, at(p, b)); o.k += ((b ? 1 : 0) - o.k) * Math.min(1, dt * 5); const x = o.x + d[0] * 1.45, z = o.z + d[1] * 1.45;
        if (o.k < 0.03) lees.m.hide(i); else lees.m.put(i, x, H(x, z) - 0.03, z, 0.72 * o.k, 0.27 * o.k, 1.15 * o.k, ry);
      });
      const torn = gone && blown < 0.9; for (let i = 0; i < 12; i++) {                // 手の火が、風にちぎれる。吹き消された時は、大きく飛び散る
        const e = torn ? blown / 0.9 : (time * 2.4 + i / 12) % 1, j = (D + 1) * 12 + i, far = torn ? 5 : 2.4; if (!blow && !torn) { sparks.hide(j); continue; }
        sparks.put(j, me.x + Math.sin(me.ry) * 0.4 + d[0] * e * far + (torn ? 0.6 : 0.2) * Math.sin(i * 5) * e, me.y + 1 + (torn ? 0.6 : 0.25) * Math.sin(i * 3) * e, me.z + Math.cos(me.ry) * 0.4 + d[1] * e * far + (torn ? 0.6 : 0.2) * Math.cos(i * 4) * e, (torn ? 0.07 : 0.05) * (1 - e));
      }
    }
    if (pot) {
      const b = v.pot, me = q.me, o = b.mine ? { x: me.x + Math.sin(me.ry) * 0.52, y: me.y + 0.62, z: me.z + Math.cos(me.ry) * 0.52 } : b.home ? { ...pot.stand, y: pot.stand.y + 0.62 } : b.c ? (c => ({ ...c, y: c.y + (b.held ? 0.62 : 0) }))(here(b.c)) : null;
      const left = over ? BURN[st.pot[2]] : b.left; if (left > pot.was + 1) pot.on = 0; if (!left && pot.was > 0) pot.off = 0; pot.was = left; pot.on += dt; pot.off += dt;
      if (o) { const e = pot.set && Math.hypot(o.x - pot.x, o.z - pot.z) < 6 ? 1 - Math.exp(-dt * (b.mine ? 30 : 11)) : 1; pot.x += (o.x - pot.x) * e; pot.z += (o.z - pot.z) * e; pot.y = pot.set ? pot.y + (o.y - pot.y) * e : o.y; pot.set = true; }
      const y = pot.set ? pot.y : -99, face = { x: pot.x, y: y + 0.4, z: pot.z, r: pot.r }; bowl.put(bowls.length, pot.x, y, pot.z, pot.r, 0.82, pot.r); arch.position.set(pot.x, y + 0.36, pot.z); arch.scale.set(pot.r, pot.r * 0.95, pot.r); arch.rotation.y = b.mine ? me.ry : 0.5;
      pot.fire.on = left > 0; Object.assign(pot.fire, { x: pot.x, y: y + 0.26, z: pot.z, k: flare(left, time) + 0.35 * Math.max(0, 1 - pot.on * 3) });
      coals(all, pot.n, face, left, Math.max(0, 1 - pot.on * 2)); burst(D, face, won ? won : pot.on, !!won); puffs(D, pot.x, y + 0.5, pot.z, pot.off < 2.2 ? pot.off : -1, fade, 1.8, false, 0);
      ring.material.color.copy(b.home ? SOOT : tint.copy(INK.warm).multiplyScalar(0.35 + 0.3 * Math.sin(time * 3)));   // 台が空いている間は、くぼみがともる
    }
  } };
}

export default {
  build: (p, g, t, s) => {
    const st = p.st[s]; if (!st.solo) return scene(p, g, g, t, s, st).fit; const made = {};
    return (v, q, time, dt) => {                                                      // 1 人の時と 2 人の時で、皿の大きさや板がちがう：はじめて要る時に作って、見せる方を入れかえる
      const alone = q.alone(p), own = made[alone] ||= (sub => { sub.userData = g.userData; g.add(sub); return { sub, ...scene(p, g, sub, t, s, board(st, alone)) }; })(new t.THREE.Group());
      for (const o of Object.values(made)) { o.sub.visible = o === own; if (o !== own) o.fires.forEach(f => { f.on = false; }); } own.fit(v, q, time, dt);
    };
  },
  sketch: () => {}                                                                     // 石板も見る石もない
};
