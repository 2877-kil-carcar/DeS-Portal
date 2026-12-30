/* もふもふ冒険 2：足あとの前後（trail）の見た目だけ。規則は adventure2-k-trail.js。口の説明は tools/adv2/README.md
   足あとは、雪にあいたくぼみ：形の絵から高さを作り、くぼみの影・ふちにもり上がった雪・光の当たり方（法線）を、1 度だけ計算して、1 枚の絵にならべる。
   ならべた順に上へ重なるので、「あとから踏んだほうが上」が、そのまま絵になる（交わる所は、あとの者がふみ荒らした雪が、先の足あとをうめる）。
   遊ぶ人の足あとも、この野原には残る（だんだん消える）：人の道を踏むと、自分の足あとが上になる */
import { lit } from './adventure2-scene.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';
import { path, along, nearest, beside, runs, stake, tale, post, FIELD, GAP, RACK, TALE } from './adventure2-k-trail.js?v=5.00';

const HALF = 0.5, TILE = 96, COLS = 8, ROWS = 4, PLAIN = 0, OLD = 8, DEEP = 16;                     // 絵の 1 ますの大きさ（点）・ならび／ふつう・雪をかぶった・深い足あとの段
const WHO = ['狐', '兎', '鳥', '熊', '人', '鹿', '橇', '自分'], WET = 15, SNOW = 24, HOLE = 25, EARTH = 26, PATH = { [PLAIN]: 27, [OLD]: 28, [DEEP]: 29 },
  TIP = { [PLAIN]: 30, [OLD]: 31, [DEEP]: 23 };   // ふみ荒らした雪・穴・掘りかえした土・歩いた所のみぞ（遠くからも、道の形が見える）と、そのはし
// 足あとの歩はば・左右のはば・大きさ [横, たて]（m）。見はらしでも形が分かるよう、本物より少し大きい
const GAIT = { 狐: [0.4, 0.05, 0.36, 0.4], 兎: [1.0, 0, 0.56, 0.7], 鳥: [0.36, 0.09, 0.4, 0.42], 熊: [0.66, 0.21, 0.66, 0.66], 人: [0.52, 0.13, 0.4, 0.56],
  鹿: [0.52, 0.08, 0.4, 0.42], 橇: [0.4, 0, 0.9, 0.415] };
// 答え合わせの、光の影：まるい玉の集まり [右, 上, 前, 半径 3 つ]（m）。LOAD は、荷を持っている時の 1 つ
const legs = (x, z, y, r) => [[-x, y, -z], [x, y, -z], [-x, y, z], [x, y, z]].map(e => [...e, r, y, r]), BODY = {
  狐: [[0, 0.36, 0, 0.13, 0.12, 0.29], [0, 0.5, 0.32, 0.11, 0.1, 0.12], [0, 0.46, 0.45, 0.04, 0.04, 0.08], [-0.07, 0.63, 0.29, 0.03, 0.08, 0.03],
    [0.07, 0.63, 0.29, 0.03, 0.08, 0.03], [0, 0.42, -0.42, 0.08, 0.08, 0.24], ...legs(0.07, 0.17, 0.13, 0.03)],
  兎: [[0, 0.2, -0.04, 0.13, 0.15, 0.19], [0, 0.35, 0.17, 0.09, 0.09, 0.1], [-0.04, 0.54, 0.12, 0.024, 0.14, 0.035], [0.04, 0.54, 0.12, 0.024, 0.14, 0.035],
    [0, 0.2, -0.25, 0.05, 0.05, 0.05]],
  鳥: [[0, 0.2, 0, 0.08, 0.08, 0.13], [0, 0.32, 0.1, 0.055, 0.055, 0.06], [0, 0.31, 0.18, 0.018, 0.018, 0.05], [0, 0.22, -0.17, 0.04, 0.02, 0.09]],
  熊: [[0, 0.6, -0.05, 0.31, 0.3, 0.52], [0, 0.78, 0.55, 0.19, 0.18, 0.2], [0, 0.73, 0.74, 0.08, 0.07, 0.09], [-0.14, 0.95, 0.5, 0.06, 0.07, 0.04],
    [0.14, 0.95, 0.5, 0.06, 0.07, 0.04], ...legs(0.18, 0.32, 0.2, 0.09)],
  人: [[0, 0.72, 0, 0.17, 0.34, 0.13], [0, 1.2, 0, 0.14, 0.15, 0.14], [-0.08, 0.2, 0, 0.06, 0.21, 0.07], [0.08, 0.2, 0, 0.06, 0.21, 0.07],
    [-0.2, 0.75, 0, 0.045, 0.22, 0.05], [0.2, 0.75, 0, 0.045, 0.22, 0.05]],
  鹿: [[0, 0.8, 0, 0.15, 0.16, 0.38], [0, 1.08, 0.4, 0.07, 0.22, 0.09], [0, 1.3, 0.5, 0.065, 0.07, 0.14], [-0.13, 1.5, 0.42, 0.02, 0.18, 0.05],
    [0.13, 1.5, 0.42, 0.02, 0.18, 0.05], ...legs(0.09, 0.26, 0.32, 0.03)],
  橇: [[0, 0.22, 0, 0.27, 0.04, 0.55], [-0.24, 0.08, 0, 0.025, 0.05, 0.6], [0.24, 0.08, 0, 0.025, 0.05, 0.6]],
}, LOAD = { 橇: [0, 0.44, -0.08, 0.22, 0.2, 0.32], 人: [0, 0.85, -0.27, 0.19, 0.24, 0.15], 狐: [0, 0.4, 0.56, 0.1, 0.09, 0.09] }, PARTS = 11;
const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const k = clamp(v); return k * k * (3 - 2 * k); },
  hash = (a, b) => { const v = Math.sin(a * 91.7 + b * 37.3) * 4375.5; return v - Math.floor(v); };

// ── 絵（島で 1 度だけ作る）──
function blur(a, r) {                                                                  // たて横に 2 回ずつならす
  let from = a; const k = 1 / (2 * r + 1);
  for (const [step, line] of [[1, TILE], [TILE, 1], [1, TILE], [TILE, 1]]) {
    const to = new Float32Array(TILE * TILE);
    for (let i = 0; i < TILE; i++) {
      const o = i * line; let sum = 0; for (let j = 0; j < r; j++) sum += from[o + j * step];
      for (let j = 0; j < TILE; j++) { if (j + r < TILE) sum += from[o + (j + r) * step]; if (j > r) sum -= from[o + (j - r - 1) * step]; to[o + j * step] = sum * k; }
    }
    from = to;
  }
  return from;
}
let pad = null; const mask = draw => {
  if (!pad) { const c = document.createElement('canvas'); c.width = c.height = TILE; pad = c.getContext('2d', { willReadFrequently: true }); }
  pad.clearRect(0, 0, TILE, TILE); pad.save(); pad.translate(TILE / 2, TILE / 2); draw(pad); pad.restore();
  const { data } = pad.getImageData(0, 0, TILE, TILE), o = new Float32Array(TILE * TILE); for (let i = 0; i < o.length; i++) o[i] = data[i * 4 + 3] / 255; return o;
};
const foot = (who, big) => c => {
  if (who === '自分') { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 20 * big, 28 * big, 0, 0, 7); c.fill(); return; }
  if (who === '橇') { c.fillStyle = '#fff'; for (const x of [-1, 1]) c.fillRect(x * 27 - 5 * big, -TILE, 10 * big, TILE * 2); return; }
  icon(c, who, 0, 0, TILE * 0.8 * big, '#fff');
};
function sheet(T) {
  const W = TILE * COLS, map = new Uint8Array(W * TILE * ROWS * 4), bump = new Uint8Array(W * TILE * ROWS * 4);
  // height 高さ・dark くぼみの暗さ・alpha 見える濃さ・earth 土の色 を、k 番めのますに書く（スマホで止まらないよう、数の計算だけで書く）
  const byte = v => v < 0 ? 0 : v > 1 ? 255 : v * 255, put = (k, height, dark, alpha, earth, ice = 0) => {
    const X = k % COLS * TILE, Y = (ROWS - 1 - Math.floor(k / COLS)) * TILE, end = TILE - 1;
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {                    // 絵は、下の行から
      const i = y * TILE + x, o = ((Y + end - y) * W + X + x) * 4, d = clamp(dark[i]), e = earth ? clamp(earth[i]) : 0, r = 232 - 140 * d, g = 238 - 122 * d,
        b = 247 - 79 * d;
      const nx = height[x ? i - 1 : i] - height[x < end ? i + 1 : i], ny = height[y < end ? i + TILE : i] - height[y ? i - TILE : i],
        l = 0.5 / Math.sqrt(nx * nx + ny * ny + 0.25);
      map[o] = r + (84 - r) * e - 70 * ice; map[o + 1] = g + (62 - g) * e - 6 * ice; map[o + 2] = b + (46 - b) * e + 6 * ice; map[o + 3] = byte(alpha[i]);
      bump[o] = 127.5 + 255 * nx * l; bump[o + 1] = 127.5 + 255 * ny * l; bump[o + 2] = 127.5 + 127.5 * l; bump[o + 3] = 255;
    }
  };
  // 1〜3 枚の数の絵から、1 枚を作る（1 枚だけの時、2 つめに来るのは点の番号）
  const mix = (...l) => { const f = l.pop(), [a, b, c] = l, o = new Float32Array(TILE * TILE);
    for (let i = 0; i < o.length; i++) o[i] = f(a[i], b ? b[i] : i, c ? c[i] : 0); return o; };
  WHO.forEach((who, k) => [[PLAIN, 1, 2, 1], [OLD, 1.04, 4, 0.55], [DEEP, 1.16, 2, 1.5]].forEach(([row, big, soft, deep]) => {
    if (row && who === '自分') return; const m = mask(foot(who, big)),
      smooth = (a, r) => who === '橇' ? blur(a, r).map((_, i, l) => l[TILE * (TILE / 2) + i % TILE]) : blur(a, r),   // そりの跡は、つなぎ目が出ないように、どの行も同じ
      pit = smooth(m, soft), wide = smooth(m, who === '橇' ? 4 : 6 + (row === DEEP ? 2 : 0));
    put(row + k, mix(pit, wide, (p, w) => (-p + Math.max(0, w * 1.7 - p) * 0.55) * deep), mix(pit, p => p * (row === OLD ? 0.64 : row === DEEP ? 1.12 : 0.86)),
      mix(pit, wide, (p, w) => row === OLD ? p * 1.9 : p * 1.7 + w * 1.1));
  }));
  // ふみ荒らした雪：先の足あとをうめる、でこぼこの雪。ふちは、まわりの雪にとける
  const lumps = (n, seed, size) => blur(mask(c => { c.fillStyle = '#fff';
    for (let i = 0; i < n; i++) { c.beginPath(); c.ellipse((hash(i, seed) - 0.5) * TILE, (hash(i, seed + 1) - 0.5) * TILE, 3 + hash(i, seed + 2) * size,
    2 + hash(i, seed + 3) * size, i, 0, 7); c.fill(); } }), 2);
  const edge = blur(mask(c => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-34, -36, 68, 72, 18); c.fill(); }), 5), rough = lumps(34, 3, 6);
    put(SNOW, mix(rough, edge, (r, e) => r * 0.6 * e), mix(rough, r => 0.13 - r * 0.13), mix(edge, e => e * 1.4));
  // ぬれて、こおった雪：青い、つるつるの氷のしみ
  const pool = blur(mask(c => { c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { c.beginPath();
    c.ellipse((hash(i, 60) - 0.5) * 34, (hash(i, 61) - 0.5) * 34, 12 + hash(i, 62) * 9, 10 + hash(i, 63) * 9, i, 0, 7); c.fill(); } }), 2);
  put(WET, mix(pool, rough, (p, r) => -p * 0.5 + r * 0.05), mix(pool, rough, (p, r) => 0.24 + r * 0.12 * p), mix(pool, p => p * 0.9), null, 1);
  // 穴：暗い底と、ふちの土／小山のまわりの、掘りかえした土のくず
  const ring = blur(mask(c => { c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, r = 25 + hash(i % 24, 9) * 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); }), 2),
    far = blur(ring, 5);
  put(HOLE, mix(ring, far, (p, w) => -p * 2.4 + Math.max(0, w * 1.6 - p) * 0.8), mix(ring, p => p * 1.4), mix(ring, far, (p, w) => p * 1.6 + w * 0.8),
    mix(ring, far, lumps(40, 20, 3), (p, w, r) => p * 0.72 + Math.max(0, w - p) * r * 1.6));
  const crumbs = mask(c => { c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { const a = hash(i, 40) * 6.283, r = 15 + hash(i, 41) ** 1.6 * 28; c.beginPath();
    c.ellipse(Math.cos(a) * r, Math.sin(a) * r, 0.9 + hash(i, 42) * 2.6, 0.8 + hash(i, 43) * 1.8, a, 0, 7); c.fill(); } });
  const claws = blur(mask(c => { c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 11; i++) { const a = i * 0.571 + hash(i, 50) * 0.3; c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
    c.lineTo(Math.cos(a) * (34 + hash(i, 51) * 9), Math.sin(a) * (34 + hash(i, 51) * 9)); c.stroke(); } }), 1);
  put(EARTH, mix(claws, crumbs, (a, b) => b * 0.8 - a), mix(claws, a => a * 0.7), mix(claws, crumbs, (a, b) => Math.max(a * 0.9, b)), crumbs);
  const groove = blur(mask(c => { c.fillStyle = '#fff'; c.fillRect(-30, -TILE, 60, TILE * 2); }), 8),
    strip = Float32Array.from(groove, (_, i) => groove[TILE * (TILE / 2) + i % TILE]);
  for (const [row, dark] of [[PLAIN, 0.55], [OLD, 0.32], [DEEP, 0.95]]) {
    put(PATH[row], mix(strip, a => -a * dark * 0.6), mix(strip, a => a * dark), mix(strip, a => a * (0.35 + dark * 0.5)));
    put(TIP[row], mix(strip, a => -a * dark * 0.6), mix(strip, a => a * dark), mix(strip, (a, i) => a * (0.35 + dark * 0.5) * clamp(Math.floor(i / TILE) / TILE * 1.1)));
  }
  const tex = (data, color) => { const x = new T.DataTexture(data, W, TILE * ROWS); if (color) x.colorSpace = T.SRGBColorSpace; x.magFilter = T.LinearFilter;
    x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x; };
  const m = lit(new T.MeshStandardMaterial({ map: tex(map, true), normalMap: tex(bump), roughness: 0.7, transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), before = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'adv2-trail'; m.onBeforeCompile = s => {
    before(s); const cut = `(uv+vec2(mod(floor(aTile),${COLS}.),${ROWS - 1}.-floor(aTile/${COLS}.)))/vec2(${COLS}.,${ROWS}.)`;
    // 上から見る時（見はらし）だけ、足あとを大きく・こくして、1 つおきに消す：小さい画面でも、形とつま先の向きが読める
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTile; varying float vUp;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv=${cut}; vNormalMapUv=vMapUv;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      float kind=floor(aTile), up=smoothstep(8.,17.,cameraPosition.y-(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).y);
        vUp=up*(kind==${WET}.?0.:kind<8.?.75:kind<16.?.3:kind<23.?1.15:kind==23.||kind==29.?.5:0.);
      if(kind==${WET}.) transformed.xz*=1.+.6*up;
      if(kind<23.&&mod(kind,${COLS}.)<6.) transformed.xz*=fract(aTile)>.2?1.-up:1.+(kind>=16.?1.15:.8)*up;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),vec3(.42,.5,.7),vUp);');
  };
  return m;
}
/* 雪の上の絵を n 枚（描く命令は 1 回。番号の順に、上へ重なる）。put(番号, 絵, x, z, 向き, 横, たて)／hide(番号) */
function decals(t, g, n, order) {
  const { THREE: T } = t, geo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), tile = new T.InstancedBufferAttribute(new Float32Array(n), 1);
    geo.setAttribute('aTile', tile);
  const o = t.many(g, geo, t.geo('trailMat', () => sheet(T)), n, false), { put } = o; o.receiveShadow = true; o.renderOrder = order;
    g.userData.trash.push(() => geo.dispose());
  const M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), N = new T.Vector3(), V = new T.Vector3(), Z = new T.Vector3();
  // 地面の坂に、ぴったりはりつける
  o.put = (i, k, x, z, ry, w, l) => {
    o.show(i, 1);
    if (tile.array[i] !== k) { tile.array[i] = k; tile.needsUpdate = true;
      } M.compose(V.set(x, t.H(x, z) + 0.015, z), Q.setFromUnitVectors(UP, N.set(...t.w.normalAt(x, z, 0.5))).multiply(Y.setFromAxisAngle(UP, ry + Math.PI)),
      Z.set(w, 1, l));
    const a = o.instanceMatrix.array, e = M.elements; for (let j = 0; j < 16; j++) if (a[i * 16 + j] !== Math.fround(e[j])) { M.toArray(a, i * 16);
      o.instanceMatrix.needsUpdate = true; break; }
  };
  o.hide = i => put(i, 0, -99, 0, 0); return o;
}
/* 風にならされた、静かな雪：地面と同じ 2 m の網に、うすくかぶせる（まわりの雪の強いでこぼこに、足あとがまぎれない） */
function calm(t, g, x0, z0, r) {
  const { THREE: T, H } = t, a = Math.floor((x0 - r) / 2) * 2, b = Math.floor((z0 - r) / 2) * 2, n = Math.ceil(r) + 2, pos = [], normal = [], color = [], index = [];
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const x = a + i * 2, z = b + k * 2, e = clamp((r - Math.hypot(x - x0, z - z0)) / 4); pos.push(x, H(x, z) + 0.01, z); normal.push(...t.w.normalAt(x, z, 3));
      color.push(1, 1, 1, e * e * (3 - 2 * e) * 0.95);
    if (i + 1 < n && k + 1 < n) { const o = k * n + i; index.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
  }
  const geo = new T.BufferGeometry(); for (const [key, l, size] of [['position', pos, 3], ['normal', normal, 3], ['color', color, 4]]) geo.setAttribute(key,
    new T.Float32BufferAttribute(l, size)); geo.setIndex(index); g.userData.trash.push(() => geo.dispose());
  const m = t.geo('trailCalm', () => lit(new T.MeshStandardMaterial({ color: new T.Color(0.80, 0.84, 0.91), vertexColors: true, transparent: true, roughness: 0.62,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  const o = t.mesh(g, geo, m, 0, 0, 0, false); o.receiveShadow = true; o.renderOrder = 0; return o;
}
// こんもりした雪の小山（半径 1、高さ 1 ほど）
const dome = T => {
  const g = new T.SphereGeometry(1, 22, 10, 0, 6.2832, 0, Math.PI / 2), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i),
    k = 1 + 0.12 * Math.sin(x * 5 + 1) * Math.cos(z * 4 + 2) + 0.05 * Math.sin(x * 13 + z * 11); a.setXYZ(i, x * k, y ** 1.5 * k, z * k); } g.computeVertexNormals();
    return g;
};
// 落ち葉：まん中で少し折れた、先のとがった葉と、軸（長さ 1）
const fallen = T => {
  const s = new T.Shape(); s.moveTo(0.02, -0.5); s.lineTo(0.03, -0.3); s.bezierCurveTo(0.38, -0.26, 0.4, 0.16, 0, 0.5);
  s.bezierCurveTo(-0.4, 0.16, -0.38, -0.26, -0.03, -0.3); s.lineTo(-0.02, -0.5);
  const g = new T.ShapeGeometry(s, 10).rotateX(-Math.PI / 2), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, Math.abs(a.getX(i)) * 0.22 + a.getZ(i) ** 2 * 0.35); g.computeVertexNormals(); return g;
};
// 凍った水たまり：青黒い氷に、白いひびと泡
const frozen = T => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), f = x.createRadialGradient(128, 128, 20, 128, 128, 128);
    f.addColorStop(0, '#2c6488'); f.addColorStop(0.7, '#5593b4'); f.addColorStop(1, '#a5cde0'); x.fillStyle = f; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(235,250,255,${0.08 + hash(i, 3) * 0.2})`; x.beginPath();
    x.arc(hash(i, 1) * 256, hash(i, 2) * 256, 0.8 + hash(i, 4) ** 3 * 6, 0, 7); x.fill(); }
  for (let i = 0; i < 10; i++) { let u = hash(i, 5) * 256, v = hash(i, 6) * 256, a = hash(i, 7) * 7; x.beginPath(); x.moveTo(u, v);
    for (let k = 0; k < 6; k++) { a += (hash(i, 8 + k) - 0.5) * 1.2; u += Math.cos(a) * 26; v += Math.sin(a) * 26; x.lineTo(u, v);
    } x.strokeStyle = `rgba(240,252,255,${0.3 + hash(i, 20) * 0.4})`; x.lineWidth = 0.7 + hash(i, 21) * 1.8; x.stroke(); }
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 4;
    // 静かな雪のあとに描く（先に描くと、雪が氷の上にかぶる）
    return lit(new T.MeshStandardMaterial({ map: m, roughness: 0.14, metalness: 0.1, transparent: true, polygonOffset: true, polygonOffsetFactor: -3,
      polygonOffsetUnits: -3 }));
};

/* 雪の上の絵を、下から順にならべる：[絵, x, z, 向き, 横, たて]。x と z は、野原のまん中から。絵の番号に HALF を足した物は、上から見ると消える */
function lay(st, reach) {
  const out = [], cuts = st.trails.map(() => []), tops = [];
  for (const [a, sa, b, sb, mark] of st.over) {
    if (mark === 1) { cuts[a].push([sa, 0.6]); cuts[b].push([sb, 0.6]); continue; }                 // 小山の下の交わり：どちらも、小山の手前で切れる
    cuts[b].push([sb, GAIT[st.trails[a].who][2] * 0.5 + 0.42]); tops.push([a, sa, b, sb, mark]);
  }
  const within = (r, s) => !!r && s >= r[0] - 0.01 && s <= r[1] + 0.01, row = (t, s) => within(t.soft, s) ? OLD : within(t.deep, s) ? DEEP : PLAIN;
  const step = (t, i, s, n, to, k = 1) => {
    const [, wide, w, l] = GAIT[t.who], { x, z, ry } = along(t.line, s), side = n % 2 ? 1 : -1;
    const X = x + Math.cos(ry) * wide * side, Z = z - Math.sin(ry) * wide * side,
      tile = WHO.indexOf(t.who) + row(t, Math.max(0, Math.min(path(t.line).len, s))) + (n % 2 ? HALF : 0),
      turn = t.who === '橇' ? ry : ry + (hash(n, i) - 0.5) * 0.14 + side * wide * 0.5;
    if (within(t.twin, s)) to.push([tile, X - Math.sin(ry) * 0.24 + Math.cos(ry) * 0.2 * side, Z - Math.cos(ry) * 0.24 - Math.sin(ry) * 0.2 * side, turn + 0.25 * side,
      w * k, l * k]);
    to.push([tile, X, Z, turn, w * k, l * k]); if (within(t.pads,
      s) && s > t.pads[0] + 0.2 && s < t.pads[1] - 0.2) to.push([WHO.indexOf(t.pads[2]) + DEEP + (n % 2 ? HALF : 0), X, Z,
      ry + (t.pads[3] < 0 ? Math.PI : 0), 0.42, 0.44]);
  };
  // みぞ：a から b まで。踏まれた所と、両はしは、雪にとける
  const groove = (t, i, a, b) => {
    const { len } = path(t.line), n = Math.max(1, Math.round((b - a) / 0.5)), gap = (b - a) / n,
      on = s => s > a && s < b && !cuts[i].some(([c, w]) => Math.abs(s - c) < w);
    for (let j = 0; j < n; j++) {
      const s = a + (j + 0.5) * gap; if (!on(s)) continue; const { x, z, ry } = along(t.line, s), k = 1 - Math.max(0, -s, s - len) / reach,
        at = row(t, Math.max(0, Math.min(len, s))), back = !on(s - gap);
      if (k > 0.08) out.push([(back || !on(s + gap) ? TIP : PATH)[at], x, z, back ? ry + Math.PI : ry,
        GAIT[t.who][2] * (within(t.twin, s) ? 2.9 : within(t.deep, s) ? 2.1 : 1.5) * k ** 0.5, gap + 0.02]);
    }
  };
  st.trails.forEach((t, i) => groove(t, i, t.ends[0] === 'はし' ? -reach : 0, path(t.line).len + (t.ends[1] === 'はし' ? reach : 0)));
  for (const t of st.trails) if (t.wet) for (let s = 0.2; s < t.wet[1]; s += 0.42) { const { x, z } = along(t.line, s), k = 1 - 0.5 * s / t.wet[1];
    out.push([WET, x, z, s * 9, 1.25 * k, 1.1 * k]); }
  st.trails.forEach((t, i) => {
    const [gap] = GAIT[t.who], { len } = path(t.line), a = t.ends[0] === 'はし' ? -reach : gap * 0.4, b = t.ends[1] === 'はし' ? len + reach : len - gap * 0.4;
    for (let s = a, n = 0; s <= b; s += gap, n++) { const k = s < 0 ? 1 + s / reach : s > len ? 1 - (s - len) / reach : 1;
      if (k > 0.12 && !cuts[i].some(([c, w]) => Math.abs(s - c) < w)) step(t, i, s, n, out, k ** 0.6); }
  });
  for (const [a, sa, b, sb, twice] of tops) {
    const t = st.trails[a], [gap, , w] = GAIT[t.who], { len } = path(t.line), e = along(t.line, sa),
      long = Math.min(2.3, 2 * Math.min(sa + (t.ends[0] === 'はし' ? 2 : 0), len - sa + (t.ends[1] === 'はし' ? 2 : 0)) + 1.2);
    out.push([SNOW, e.x, e.z, e.ry, w + 0.75, long]); groove(t, a, Math.max(t.ends[0] === 'はし' ? -9 : 0, sa - long / 2),
      Math.min(t.ends[1] === 'はし' ? 99 : len, sa + long / 2)); const first = t.ends[0] === 'はし' ? -reach : gap * 0.4;
    for (let s = first, n = 0; s <= len; s += gap, n++) if (Math.abs(s - sa) < long / 2 - 0.1 && !cuts[a].some(([c, w]) => Math.abs(s - c) < w)) step(t, a, s, n, out);
    if (twice) { const o = st.trails[b], [gap] = GAIT[o.who], m = along(o.line, sb); out.push([SNOW, m.x, m.z, m.ry, 0.62, 1.25]);
      step({ ...o, twin: null }, b, sb - gap / 2, 0, out); step({ ...o, twin: null }, b, sb + gap / 2, 1, out); }
  }
  return out;
}

const OWN = 34, LIFE = 16, PUFF = 14, STUMP = 14, COINS = 9;                                      // 遊ぶ人の足あとの数・残る秒／掘った時に飛ぶ雪の数／切り株 1 つの、木の数／宝箱の中身
// 光の影や石の像を 1 つ置く：o 玉を並べる物／n 何番めから／who 者／load 荷を持っているか／k 大きさ
const figure = (o, n, who, x, y, z, ry, k, load) => { const c = Math.cos(ry), s = Math.sin(ry), l = k > 0.01 ? [...BODY[who], ...(load && LOAD[who] ? [LOAD[who]] : [])] : [];
  for (let j = 0; j < PARTS; j++) { const e = l[j]; if (!e) { o.hide(n + j); continue; } const [a, h, b, w, u, d] = e;
    o.put(n + j, x + (a * c + b * s) * k, y + h * k, z + (b * c - a * s) * k, w * k, u * k, d * k, ry); } };
// 自分の足あと：下の足あとを、上からふむ。top の n 番めから。on が false の間は、新しく付けない
const treads = (p, top, n) => { const steps = []; let step = null; return (me, dt, on = true) => {
  if (me && on && me.grounded && Math.hypot(me.x - p.x, me.z - p.z) < FIELD + 2 && (!step || Math.hypot(me.x - step.x, me.z - step.z) > 0.42)) {
    const side = step?.side === 1 ? -1 : 1; if (step && Math.hypot(me.x - step.x, me.z - step.z) < 2) {
      steps.push({ x: me.x + Math.cos(me.ry) * 0.1 * side, z: me.z - Math.sin(me.ry) * 0.1 * side, ry: me.ry, t: 0 }); if (steps.length > OWN) steps.shift(); }
    step = { x: me.x, z: me.z, side };
  }
  for (let i = 0; i < OWN; i++) { const e = steps[i], a = n + i * 2; if (!e || (e.t += dt) > LIFE) { top.hide(a); top.hide(a + 1); continue; } const k = clamp((LIFE - e.t) / 3) ** 0.5;
    top.put(a, SNOW, e.x, e.z, e.ry, 0.44 * k, 0.5 * k); top.put(a + 1, 7, e.x, e.z, e.ry, 0.36 * k, 0.4 * k); }
}; };

/* ── 足あとを、作る盤（40）──
   はじめは、うすい道だけ。光の動物（か、台に立った人）が通った所まで、足あとが付く。交わる所は、両方が通ったあとで、下の足あとを切り、上の者がふみ荒らした雪をのせる
   描く命令は 9 回（静かな雪・足あと 2・石の台・像・光の動物・記号・灯った輪・道にもどる輪） */
function making(p, g, t, s) {
  const { INK, mat, form, H } = t, st = p.st[s], T = st.trails, h = T.findIndex(e => e.who === '人'), n = st.over.length, at = ([x, z]) => [p.x + x, p.z + z], marks = [];
  T.forEach((e, i) => { const { len } = path(e.line), wide = GAIT[e.who][2] * 1.5; for (let a = 0; a < len - 0.3; a += 0.5) { const { x, z, ry } = along(e.line, a + 0.25); marks.push({ i, s: a + 0.25, x, z, ry, w: wide, l: 0.52, dig: true }); } });
  const snow = marks.length; st.over.forEach(() => marks.push(null));
  T.forEach((e, i) => { const [gap, side, w, l] = GAIT[e.who], { len } = path(e.line); for (let a = gap * 0.4, k = 0; a < len; a += gap, k++) { const { x, z, ry } = along(e.line, a), o = k % 2 ? side : -side;
    marks.push({ i, s: a, x: x + Math.cos(ry) * o, z: z - Math.sin(ry) * o, ry: ry + (hash(k, i) - 0.5) * 0.14 + o * 0.5, w, l, tile: WHO.indexOf(e.who) + (k % 2 ? HALF : 0) }); } });
  const field = calm(t, g, p.x, p.z, FIELD + 4), prints = decals(t, g, marks.length, 1), top = decals(t, g, OWN * 2, 2), mine = treads(p, top, 0), was = new Int8Array(marks.length).fill(-1);
  const beasts = T.length - (h >= 0 ? 1 : 0), discs = t.many(g, form.disc, mat.slate, beasts + 1 + n * 2), statues = t.many(g, form.lump, mat.stone, (beasts + 1) * PARTS), ghosts = t.many(g, form.lump, mat.warm, beasts * PARTS, false),
    signs = t.signs(g, beasts + 1 + n * 2), halo = t.many(g, form.hoop(1, 0.045), mat.glow, n, false), ring = t.mesh(g, form.hoop(0.95, 0.05), mat.warm, 0, -99, 0, false);
  const seat = (i, [x, z]) => { discs.put(i, x, H(x, z) + 0.07, z, 0.6, 0.3, 0.6); return [x, H(x, z) + 0.22, z]; }, seats = T.slice(0, beasts).map((e, i) => seat(i, at(post(e)))), empty = seat(beasts, at(st.stand));
  T.slice(0, beasts).forEach((e, i) => { const { ry } = along(e.line, 0), [x, , z] = seats[i], X = x + Math.cos(ry) * 1.05, Z = z - Math.sin(ry) * 1.05; signs.put(i, e.who, X, H(X, Z) + 0.06, Z, 0.7, 0, INK.dark, true); });
  signs.put(beasts, '人', empty[0], empty[1] + 0.012, empty[2], 0.72, 0, INK.dim, true);
  // しるしの石：2 だんに重ねた石。上の石と、下の石に、足の形が 1 つずつ
  const plates = st.over.map((e, c) => { const [x, z] = at(e[4]), y = H(x, z); discs.put(beasts + 1 + c * 2, x, y + 0.03, z, 0.92, 0.2, 0.92); discs.put(beasts + 2 + c * 2, x, y + 0.2, z + 0.38, 0.62, 0.16, 0.62); return [x, y, z]; });
  const gone = seats.map(() => 0); let rise = 0, fade = 0;
  return (v, q, time, dt) => {
    fade = v.wrong ? fade + dt : 0; const show = clamp(1 + g.position.y / 3); field.material.opacity = top.material.opacity = show; prints.material.opacity = show * (1 - 0.75 * clamp((fade - 1.4) / 0.9));
    for (const o of [field, prints, top]) o.position.y = -g.position.y;
    const cut = v.over.flatMap(([a, sa, u, su, on]) => on < 0 ? [] : [on === a ? { i: u, s: su, w: GAIT[T[a].who][2] * 0.5 + 0.42 } : { i: a, s: sa, w: GAIT[T[u].who][2] * 0.5 + 0.42 }]);
    marks.forEach((m, k) => {
      if (!m) { const [a, sa, u, su, on] = v.over[k - snow], to = on < 0 ? 0 : on === a ? 1 : 2; if (was[k] === to) return; was[k] = to; if (!to) { prints.hide(k); return; }
        const e = to === 1 ? along(T[a].line, sa) : along(T[u].line, su); prints.put(k, SNOW, p.x + e.x, p.z + e.z, e.ry, GAIT[T[on].who][2] + 0.75, 2.1); return; }
      const e = v.trails[m.i], to = cut.some(c => c.i === m.i && Math.abs(c.s - m.s) < c.w) ? 0 : e.on && m.s <= e.s ? 2 : m.dig ? 1 : 0; if (was[k] === to) return; was[k] = to;
      if (!to) prints.hide(k); else prints.put(k, m.dig ? PATH[PLAIN] : m.tile, p.x + m.x, p.z + m.z, m.ry, m.dig && to === 1 ? m.w * 0.6 : m.w, m.l);
    });
    seats.forEach(([x, y, z], i) => { const e = v.trails[i], { ry } = along(T[i].line, 0); gone[i] = clamp(gone[i] + (e.on ? dt : -dt) / 0.4); figure(statues, i * PARTS, T[i].who, x, y, z, ry, 1.05 * (1 - ease(gone[i])));
      const w = along(T[i].line, e.s), on = e.on && e.s < e.len, [X, Z] = at([w.x, w.z]), k = on ? 1.2 * ease(e.s / 1.2) * ease((e.len - e.s) / 1.2) : 0, hop = GAIT[T[i].who][0] * 2;
      figure(ghosts, i * PARTS, T[i].who, X, H(X, Z) + (e.go ? Math.abs(Math.sin(e.s / hop * Math.PI)) * (T[i].who === '兎' ? 0.3 : 0.06) : 0), Z, w.ry, k); });
    // さいごに、何ものっていなかった台に、人の像が立つ
    rise = clamp(rise + (v.self ? dt : -dt) / 1.2); figure(statues, beasts * PARTS, '人', empty[0], empty[1], empty[2], 0, 0.95 * ease(rise));
    v.stones.forEach((e, c) => { const [x, y, z] = plates[c], shake = e.lit === 2 ? Math.sin(time * 38 + c) * 0.06 : 0, ink = e.lit === 1 ? INK.warm : e.lit === 2 ? INK.cold : INK.dim;
      signs.put(beasts + 1 + c * 2, e.down, x + shake, y + 0.145, z - 0.54, 0.82, 0, ink, true); signs.put(beasts + 2 + c * 2, e.up, x + shake, y + 0.295, z + 0.38, 1.08, 0, ink, true);
      if (e.lit) { halo.put(c, x, y + 0.08, z, 1, 1, 1); halo.tint(c, ink); } else halo.hide(c); });
    if ((ring.visible = v.mine && v.away)) { const [x, z] = at(v.trails[h].at); ring.position.set(x, H(x, z) + 0.12, z); ring.scale.setScalar(1 + Math.sin(time * 6) * 0.08); }
    mine(q.me, dt, !(v.mine && !v.away));
  };
}

export default {
  // 描く命令は、多くて 14 回（静かな雪・足あと 2・小山・宝・数・飛ぶ雪・光の影・氷・氷のふち・木の物・雪だまり・青い輪・落ち葉。氷・灯り・落ち葉のうち、2 つがある盤はない）
  build: (p, g, t, s) => {
    if (p.st[s].walk) return making(p, g, t, s); const { THREE: T, INK, mat, form, H } = t, st = p.st[s], n = st.spots.length, last = s === p.st.length - 1, at = ([x, z]) => [p.x + x, p.z + z];
    const field = calm(t, g, p.x, p.z, FIELD + 4), flat = lay(st, Math.min(6, p.r - 0.5 - FIELD)), prints = decals(t, g, flat.length, 1);
      flat.forEach(([k, x, z, ry, w, l], i) => prints.put(i, k, p.x + x, p.z + z, ry, w, l));
    const top = decals(t, g, n + 1 + OWN * 2, 2), hills = t.many(g, t.geo('trailHill', () => dome(T)), mat.snow, n * 2),
      gems = t.many(g, form.lump, mat.gold, n * 2 + COINS),
      pips = t.signs(g, n * 2), puff = t.many(g, form.lump, mat.snow, PUFF, false), walk = runs(st),
        ghosts = t.many(g, form.lump, mat.warm, (walk.length + 2) * PARTS, false);
    if (st.ice) {
      const [x, z, r] = st.ice, [X0, Z0] = at([x, z]), disc = new T.RingGeometry(0.01, r, 44, 5).rotateX(-Math.PI / 2).translate(X0, 0, Z0), a = disc.attributes.position;
        for (let i = 0; i < a.count; i++) a.setY(i, H(a.getX(i), a.getZ(i)) + 0.03);
      g.userData.trash.push(() => disc.dispose()); const o = t.mesh(g, disc, t.geo('trailIce', () => frozen(T)), 0, 0, 0, false); o.receiveShadow = true;
        o.renderOrder = 0.5;
      const bank = t.many(g, form.lump, mat.snow, 46); for (let i = 0; i < 46; i++) { const a = i / 46 * t.TAU + hash(i, 1) * 0.1, d = r + 0.02 + hash(i, 2) * 0.12,
        [X, Z] = at([x + Math.sin(a) * d, z + Math.cos(a) * d]);
        bank.put(i, X, H(X, Z), Z, 0.5 + hash(i, 3) * 0.3, 0.035 + hash(i, 4) * 0.04, 0.2 + hash(i, 5) * 0.16, a); }
    }
    // 人が、まだそこにいる所：掘ると、雪あなの中に、灯りが見える
    const camp = st.home && t.fire(g, ...(([x, z]) => [x, H(x, z) - 0.05, z])(at(st.home)), 0.4, 8);
    // スコップ立て：低い雪だまりに、木のスコップが 2 本（柄・にぎり・さじ）
    const stumps = st.stumps || [], hidden = st.spots.filter(e => e[2]).length, chest = 6 + n + stumps.length * STUMP,
      rack = t.many(g, form.box, mat.wood, chest + hidden * 2), heap = t.many(g, form.lump, mat.snow, 2), [X0, Z0] = at(RACK), base = H(X0, Z0);
    [[-0.34, 0.12, 0.5], [0.36, -0.06, -0.35]].forEach(([dx, dz, ry], i) => { const x = X0 + dx, z = Z0 + dz;
      rack.put(i * 3, x, base + 0.82, z, 0.05, 1.0, 0.05, ry); rack.put(i * 3 + 1, x, base + 1.33, z, 0.27, 0.05, 0.06, ry);
        rack.put(i * 3 + 2, x, base + 0.3, z, 0.34, 0.42, 0.05, ry); heap.put(i, x, base - 0.04, z, 0.46, 0.2, 0.36, ry); });
    // 化けていた狐がもどった所の、落ち葉
    if (st.leaf) { const [x, z] = at(st.leaf), o = t.many(g, t.geo('trailLeaf', () => fallen(T)), mat.red, 1);
      o.put(0, x + 0.36, H(x, z) + 0.03, z + 0.1, 0.66, 0.66, 0.66, 0.8); o.tint(0, new T.Color(1.7, 7, 0.7)); }
    // 数の木ぐい：石板の点の数と同じ。掘りあてた数だけ、頭に灯りがつく
    const posts = st.spots.map((_, i) => { const [x, z] = at(stake(n, i)); rack.put(6 + i, x, H(x, z) + 0.32, z, 0.13, 0.9, 0.13, hash(i, 80)); return [x, H(x, z), z];
      });
    // 切り株：ふとい幹（箱を 30 度ずつ回して重ねる）・白い切り口・木のくず（置いていった物には、くずがない）
    const pale = new T.Color(5.2, 7.8, 10), tan = new T.Color(3, 3.6, 4), plain = new T.Color(1, 1, 1), warm = new T.Color(2.6, 1.9, 1.4);
    for (let i = 0; i < chest + hidden * 2; i++) rack.tint(i, i < chest ? plain : warm);
    stumps.map(at).forEach(([x, z], i) => { const o = 6 + n + i * STUMP, y = H(x, z); for (let j = 0; j < STUMP; j++) {
      const a = j * 0.785 + hash(j, 81), d = 0.46 + hash(j, 82) * 0.5; if (j < 3) rack.put(o + j, x, y + 0.14, z, 0.52, 0.44, 0.52, j * 0.524);
      else if (j < 6) rack.put(o + j, x, y + 0.37, z, 0.46, 0.025, 0.46, j * 0.524);
        else if (!stumps[i][2]) { const X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; rack.put(o + j, X, H(X, Z) + 0.05, Z, 0.2, 0.04, 0.09, a * 3); }
      if (j > 2) rack.tint(o + j, j < 6 ? pale : j % 2 ? tan : plain); } });
    const ring = t.mesh(g, form.hoop(0.95, 0.05), mat.cold, 0, -99, 0, false);          // 掘った順と合わない交わり
    // うめた所ごとの、変わらない事：hid 目に見えない・old 雪をかぶっている
    const kind = Object.fromEntries(st.spots.map(([x, z, hid]) => [`${x},${z}`,
      { hid, old: st.trails.some(e => { const { s, d } = nearest(e.line, x, z); return e.soft && d < 0.4 && s >= e.soft[0] && s <= e.soft[1]; }) }]));
    const buried = Object.fromEntries(tale(st).filter(e => e.what === '埋').map(e => [st.spots[e.spot].slice(0, 2).join(), e.t])),
      knots = walk.flatMap(e => e.c.map(c => c[1])), from = Math.min(...knots), all = Math.max(...knots) - from;
    const came = st.home ? walk.filter(({ i, c }) => { const e = along(st.trails[i].line, c.at(-1)[0]); return Math.hypot(e.x - st.home[0], e.z - st.home[1]) < 0.6;
      }) : [];   // 灯りの所へ、着いた人
    const ghost = (...a) => figure(ghosts, ...a), mine = treads(p, top, n + 1);
    // 人に化けた所・狐にもどった所：答え合わせで、けむりが上がる
    const swaps = tale(st).filter(e => e.what === '去' && e.end === 'なし'
      && st.trails.some(o => o.who !== st.trails[e.i].who && o.ends[0] === 'なし' && Math.hypot(o.line[0][0] - e.at[0], o.line[0][1] - e.at[1]) < 0.6));
    // くずのない切り株（かぶせ物）と、それをどける向き
    const lure = stumps.findIndex(e => e[2]), away = lure < 0 ? null : (([x, z]) => { const { line } = st.trails[beside(st, [x, z])], { s, d } = nearest(line, x, z), w = along(line, s);
      return [(x - w.x) / d * 1.1, (z - w.z) / d * 1.1]; })(stumps[lure]);
    const open = {}, dug = {}; let was = 0, since = 0, burst = null, missed = '';
    return (v, q, time, dt) => {
      // 段が変わる時：雪の上の絵は、地面にもぐらせずに、うすくして消す（材質は、足あとの謎どうしで同じ物。見える所に、2 つはない）
      const show = clamp(1 + g.position.y / 3); for (const o of [field, prints, top]) { o.position.y = -g.position.y; o.material.opacity = show; }
      // 答え合わせの時 now（歩いた時の数え方）。さいごの段は、解けたあとも、ずっとくり返す
      since = v.done ? since + dt : 0; const now = from + all * (last ? since / TALE % 1.2 : Math.min(1.2, since / TALE * 1.08)); let boxes = 0, loot = 0;
      for (const e of swaps) if (v.done && was < e.t && now >= e.t) burst = { at: at(e.at), t: 0 }; was = now;
      // ── 小山・穴・宝 ──
      for (const m of v.marks) { if (m.no && !dug[m.at] && dug.seen) burst = { at: at(m.at), t: 0 }; dug[m.at] = m.no; } dug.seen = true;
      const lost = v.miss ? v.miss.join() : ''; if (lost && lost !== missed) burst = { at: at(v.miss), t: 0 }; missed = lost;
      for (let i = 0; i < n; i++) {
        const m = v.marks[i]; if (!m) { hills.hide(i * 2); hills.hide(i * 2 + 1); gems.hide(i); pips.hide(i); top.hide(i); continue; }
        const [x, z] = at(m.at), y = H(x, z), key = m.at.join(), { hid, old } = kind[key]; open[key] = clamp((open[key] ?? (m.no ? 1 : 0)) + (m.no ? dt : -dt) / 0.45);
        const k = ease(open[key]), turn = hash(i, 7) * 6;
        if (hid) hills.hide(i * 2); else hills.put(i * 2, x, y - 0.03, z, 0.52 * (1 - k * 0.9), 0.32 * (1 - k), 0.52 * (1 - k * 0.9), turn);
          hills.put(i * 2 + 1, x - 0.72, y - 0.03, z + 0.3, 0.38 * k, 0.22 * k, 0.32 * k, turn);
        if (k > 0.02) top.put(i, HOLE, x, z, turn, 1.6 * k, 1.6 * k); else if (!old && !hid) top.put(i, EARTH, x, z, turn, 1.75, 1.75); else top.hide(i);
        const shake = v.wrong ? Math.sin(time * 38 + i) * 0.06 : 0, told = v.done ? ease((now - buried[key]) / all * 14) : 0,
          up = 0.32 + Math.sin(time * 2.2 + i) * 0.04 + 0.4 * told, big = 0.15 * (1 + 0.6 * told);
        if (m.what === '宝') {                                                          // かぶせてあった切り株を、わきへどけると、ふたの開いた宝箱
          const o = chest + boxes++ * 2, up = 0.46 * k, c = Math.cos(turn), n2 = Math.sin(turn); loot = k;
          rack.put(o, x + shake, y - 0.36 + up, z, 0.9, 0.44, 0.6, turn);
          rack.put(o + 1, x + shake - n2 * 0.34, y + 0.1 + up * 1.2, z - c * 0.34, 0.96, 0.46, 0.1, turn);
          for (let j = 0; j < COINS; j++) { const a = (hash(j, 90) - 0.5) * 0.7, b = (hash(j, 91) - 0.5) * 0.36, r = 0.09 + hash(j, 92) * 0.05;
            gems.put(n * 2 + j, x + shake + a * c + b * n2, y - 0.14 + up + hash(j, 93) * 0.08, z - a * n2 + b * c, r, r * 0.7, r, j); }
        }
        if (m.what === '箱') { const o = chest + boxes++ * 2, lift = 0.3 * k; rack.put(o, x + shake, y - 0.22 + lift, z, 0.62, 0.32, 0.42, turn);
          rack.put(o + 1, x + shake, y + 0.02 + lift + 0.16 * told, z, 0.68, 0.09, 0.48, turn); }
        if (m.no) { if (m.what === '人' || m.what === '二人' || m.what === '宝') gems.hide(i);
          else gems.put(i, x + shake, y - 0.2 + (up + 0.2) * k, z, big, big * 1.33, big, time * 1.4 + i);
          pips.put(i, `点${m.no}`, x, y + 0.06, z - 1.05, 0.95, 0, v.wrong ? INK.cold : INK.warm, true); }
        else if (k > 0.01) { gems.put(i, x, y - 0.4 + 0.6 * k, z, 0.15 * k, 0.2 * k, 0.15 * k); pips.hide(i); } else { gems.hide(i); pips.hide(i); }
      }
      if (away) { const [x, z] = at(stumps[lure]), y = H(x, z) + Math.sin(loot * Math.PI) * 0.4;
        for (let j = 0; j < 6; j++) { const w = j < 3 ? 0.52 : 0.46;
          rack.put(6 + n + lure * STUMP + j, x + away[0] * loot, y + (j < 3 ? 0.14 : 0.37), z + away[1] * loot, w, j < 3 ? 0.44 : 0.025, w, j * 0.524); }
        if (!loot) for (let j = 0; j < COINS; j++) gems.hide(n * 2 + j); }
      while (boxes < hidden) { rack.hide(chest + boxes * 2); rack.hide(chest + boxes++ * 2 + 1); }
      const count = v.marks.filter(m => m.no).length; posts.forEach(([x, y, z], i) => {
        if (i < count) gems.put(n + i, x, y + 0.86, z, 0.1, 0.13, 0.1, time + i); else gems.hide(n + i);
          pips.put(n + i, `点${i + 1}`, x + 0.75, y + 0.06, z, 0.8, 0, i < count ? INK.warm : INK.dim, true); });
      if ((ring.visible = !!v.clash || v.lead)) { const [x, z] = at(v.clash || RACK); ring.position.set(x, H(x, z) + 0.12, z);
        ring.scale.setScalar(1 + Math.sin(time * 9) * 0.08); }
      if (v.miss) { const [x, z] = at(v.miss); top.put(n, HOLE, x, z, 1, 0.95, 0.95); } else top.hide(n);
      if (camp) camp.on = v.marks.some(m => m.no && Math.hypot(m.at[0] - st.home[0], m.at[1] - st.home[1]) < 0.5);
      // 掘った時に飛ぶ雪
      if (burst && (burst.t += dt) < 0.75) for (let i = 0; i < PUFF; i++) { const a = i / PUFF * t.TAU + hash(i, 1), d = (0.5 + hash(i, 2) * 0.9) * burst.t * 1.6,
        h = (1.7 + hash(i, 3) * 1.4) * burst.t - 4.2 * burst.t ** 2, [x, z] = burst.at;
        puff.put(i, x + Math.cos(a) * d, H(x, z) + Math.max(0.02, h), z + Math.sin(a) * d, 0.05 + hash(i, 4) * 0.06); }
      else if (burst) { burst = null; for (let i = 0; i < PUFF; i++) puff.hide(i); }
      mine(q.me, dt);
      // ── 答え合わせ：光の影が、足あとの上を、本当に歩いた順に歩く（荷は、おろした所で消え、のせた所で出る）──
      walk.forEach(({ i, c }, n) => {
        const e = st.trails[i], j = c.findIndex((b, h) => h && now >= c[h - 1][1] && now <= b[1]);
          if (!v.done || j < 0) { ghost(n * PARTS, e.who, 0, 0, 0, 0, 0); return; }
        const [a, b] = [c[j - 1], c[j]], s = a[0] + (b[0] - a[0]) * (now - a[1]) / Math.max(1e-6, b[1] - a[1]), w = along(e.line, s), [X, Z] = at([w.x, w.z]),
          hop = GAIT[e.who][0] * 2,
          back = e.who === '橇' && c.at(-1)[0] < c[0][0], k = 1.25 * ease((now - c[0][1]) / all * 40) * ease((c.at(-1)[1] - now) / all * 40);
        ghost(n * PARTS, e.who, X, H(X, Z) + (e.who === '橇' ? 0.02 : Math.abs(Math.sin(s / hop * Math.PI)) * (e.who === '兎' ? 0.3 : 0.06)), Z,
          w.ry + (back ? Math.PI : 0), k, !!e.deep && s >= e.deep[0] && s <= e.deep[1]);
      });
      // 灯りのそばに、すわっている人
      for (let n = 0; n < 2; n++) { const man = camp?.on && came[n] && (!v.done || now >= came[n].c.at(-1)[1]), [X, Z] = st.home ? at(st.home) : [0, 0],
        w = n ? -0.62 : 0.62; ghost((walk.length + n) * PARTS, '人', X + w, H(X, Z) - 0.24, Z + 0.1, w > 0 ? -1.4 : 1.4, man ? 0.8 : 0); }
    };
  },
  // 石板：右へ歩く足あとと、点の数がふえる小山。上にスコップ
  sketch: (c, v, w) => {
    const u = w / 256; if (v.walk) {                                                    // 40：足あとが全部付いた野原を、真上から見た絵
      const k = 9.4 * u, X = e => 128 * u - e[0] * k, Y = e => 128 * u - e[1] * k; for (const e of [...v.trails.filter(e => e.who !== '人').map(e => e.from), v.stand]) { c.strokeStyle = '#7f93b5'; c.lineWidth = 2.5 * u; c.beginPath(); c.arc(X(e), Y(e), 8 * u, 0, 7); c.stroke(); }
      v.trails.forEach((e, i) => { for (let s = 1; s < e.way.length - 1; s += e.who === '兎' ? 2 : 1.5) { if (v.over.some(o => o[2] === i && Math.abs(o[3] - s) < 1.4)) continue; const f = Math.floor(s), a = e.way[f], b = e.way[f + 1], m = [a[0] + (b[0] - a[0]) * (s - f), a[1] + (b[1] - a[1]) * (s - f)];
        icon(c, e.who, X(m), Y(m), 14 * u, '#e8f1ff', -Math.atan2(b[0] - a[0], b[1] - a[1])); } }); return;
    }
    const each = Math.min(58, 236 / v.n), x0 = 128 - each * (v.n - 1) / 2, y = 142, dug = v.marks.filter(m => m.no).length;
      icon(c, 'スコップ', 128 * u, 46 * u, 58 * u, '#e8f1ff');
    for (let i = 0; i < v.n; i++) {
      const x = x0 + each * i, on = i < dug, r = each * 0.3; c.fillStyle = on ? '#ffc56b' : '#dfe9f8'; c.beginPath();
        c.ellipse(x * u, y * u, r * u, r * 0.85 * u, 0, Math.PI, 0); c.fill();
      icon(c, `点${i + 1}`, x * u, (y + 26) * u, 34 * u, on ? '#ffc56b' : '#e8f1ff');
        if (i) for (const k of [-0.09, 0.09]) icon(c, '狐', (x - each * (0.5 - k)) * u, (y - 6 + (k > 0 ? 5 : -5)) * u, 11 * u, '#a9bddb', Math.PI / 2);
    }
  },
};
