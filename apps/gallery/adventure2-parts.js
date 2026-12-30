/* もふもふ冒険 2 の見た目の共通部品：記号の絵・材質・形・たくさん並べる物・石板の絵・炎。
   形と材質は、ここで 1 度だけ作って使い回す。種類の見た目（adventure2-look-<種類>.js）は、makeParts が返す t だけを使って描く。
   場所はワールドの m（+x が西、+z が北）。向き ry は、0 が北向き、π が南向き */
import * as THREE from 'three';
import { lit, plain } from './adventure2-scene.js?v=5.00';
import { noise } from './adventure2-world.js?v=5.00';
import { STAIRS, turns, still } from './adventure2-k-grand.js?v=5.00';

// ── 石にほった記号 64 個。0〜8 は、盤のデータの記号の番号と同じならび ──
export const ICONS = ['月', '魚', '山', '波', '渦', '目', '木', '星', '滴', '二人', '丸', '四角', 'ばつ', '矢', '直角', '棒', '火', '雪', 'はじめ', '決め', '炎', '続く', '上', '下', '鐘', '灯石', 'スコップ',
  ...'0123456789', '点1', '点2', '点3', '点4', '点5', '点6', '狐', '兎', '鳥', '熊', '人', '鹿', '橇', '丸月', '丸魚', '丸山', '丸波', '丸渦', '丸木', '丸目', '紋浜', '紋森',
    '紋湖', '紋山', '紋谷', '紋丘', '紋岬'];
const CREST = { 浜: '滴', 森: '木', 湖: '魚', 山: '山', 谷: '波', 丘: '渦', 岬: '目' }, TAU = Math.PI * 2;
const line = (g, ...p) => {
  g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
}, arc = (g, x, y, r, a = 0, b = 7) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const dot = (g, x, y, r, h = r, a = 0) => { g.beginPath(); g.ellipse(x, y, r, h, a, 0, 7); g.fill(); }, path = d => new Path2D(d), shape = (g, ...p) => {
  g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
};
const FLAME = 'M-4,-44 C2,-24 36,-10 32,18 C28,46 -28,46 -32,18 C-34,4 -22,-2 -20,-16 C-10,-12 -8,-28 -4,-44 Z';
// −44〜44 のます目に描く（上が −y）
const DRAW = {
  月: g => { g.beginPath(); g.arc(0, 0, 40, 0.9, 5.4); g.arc(16, 0, 31, 5.0, 1.3, true); g.closePath(); g.stroke(); },
  魚: g => { g.beginPath(); g.ellipse(-8, 0, 32, 20, 0, 0, 7); g.stroke(); line(g, [22, 0], [42, -20], [42, 20], [22, 0]); arc(g, -24, -4, 3); },
  山: g => line(g, [-44, 32], [-14, -30], [4, 6], [18, -14], [44, 32], [-44, 32]),
  波: g => { for (const y of [-20, 4, 28]) line(g, ...Array.from({ length: 25 }, (_, i) => [-42 + i * 3.5, y + Math.sin(i / 24 * Math.PI * 4) * 9])); },
  渦: g => line(g, ...Array.from({ length: 60 }, (_, i) => [Math.cos(i * 0.27) * i * 0.7, Math.sin(i * 0.27) * i * 0.7])),
  目: g => { g.beginPath(); g.moveTo(-44, 0); g.quadraticCurveTo(0, -48, 44, 0); g.quadraticCurveTo(0, 48, -44, 0); g.stroke(); arc(g, 0, 0, 13); },
  木: g => { line(g, [0, 42], [0, -40]); line(g, [0, 20], [-28, -4]); line(g, [0, 20], [28, -4]); line(g, [0, -4], [-20, -26]); line(g, [0, -4], [20, -26]); },
  星: g => line(g, ...Array.from({ length: 11 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 44; return [Math.cos(a) * r, Math.sin(a) * r];
  })),
  滴: g => {
    g.beginPath(); g.moveTo(0, -44); g.bezierCurveTo(12, -14, 32, 0, 30, 16); g.arc(0, 14, 30, 0, Math.PI); g.bezierCurveTo(-32, 0, -12, -14, 0, -44);
    g.stroke();
  },
  二人: g => { for (const x of [-20, 20]) { arc(g, x, -20, 11); g.beginPath(); g.arc(x, 26, 18, Math.PI, 0); g.closePath(); g.stroke(); } },
  丸: g => arc(g, 0, 0, 40), 四角: g => g.strokeRect(-34, -34, 68, 68), ばつ: g => { line(g, [-20, -20], [20, 20]); line(g, [20, -20], [-20, 20]); },
  矢: g => {
    line(g, [0, 42], [0, -40]); line(g, [-24, -14], [0, -40], [24, -14]);
  }, 直角: g => line(g, [-28, 36], [-28, -28], [36, -28]), 棒: g => line(g, [0, -40], [0, 40]),
  火: g => { g.stroke(path(FLAME)); g.stroke(path('M2,30 C-14,26 -10,8 2,-4 C14,8 18,26 2,30 Z')); },
  雪: g => {
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate(i * Math.PI / 3); line(g, [0, 0], [0, -42]); line(g, [-11, -36], [0, -25], [11, -36]); g.restore();
    }
  },
  はじめ: g => {
    arc(g, 0, 2, 32, -1.15, 3.6); line(g, [-6, -46], [14, -28], [-8, -14]);
  }, 決め: g => { arc(g, 0, 0, 40); arc(g, 0, 0, 18); }, 炎: g => g.stroke(path(FLAME)),
  続く: g => {
    for (const x of [-26, 0, 26]) dot(g, x, 0, 7);
  }, 上: g => shape(g, [0, -30], [34, 28], [-34, 28]), 下: g => shape(g, [0, 30], [34, -28], [-34, -28]),
  鐘: g => { g.stroke(path('M0,-40 C22,-38 20,-8 26,10 C28,18 36,22 36,26 L-36,26 C-36,22 -28,18 -26,10 C-20,-8 -22,-38 0,-40 Z')); dot(g, 0, 36, 8); },
  灯石: g => {
    line(g, [-20, 42], [-16, -8], [16, -8], [20, 42], [-20, 42]); line(g, [0, -22], [0, -42]); line(g, [-20, -20], [-34, -34]);
    line(g, [20, -20], [34, -34]);
  },
  スコップ: g => { line(g, [0, 4], [0, -40]); line(g, [-14, -40], [14, -40]); g.stroke(path('M-18,4 L18,4 L18,24 C16,36 6,42 0,44 C-6,42 -16,36 -18,24 Z')); },
  狐: g => {
    dot(g, 0, 20, 14, 12); for (const [x, y] of [[-22, -4], [-9, -22], [9, -22], [22, -4]]) dot(g, x, y, 6, 10);
  }, 兎: g => { dot(g, -14, -18, 8, 24); dot(g, 14, -18, 8, 24); dot(g, -6, 24, 7); dot(g, 8, 36, 7); },
  鳥: g => { for (const x of [-26, 0, 26]) line(g, [0, 12], [x, -34]); line(g, [0, 12], [0, 38]); }, 熊: g => {
    dot(g, 0, 16, 30, 20); for (const [x, y] of [[-32, -14], [-17, -26], [0, -31], [17, -26], [32, -14]]) dot(g, x, y, 7, 9);
  },
  人: g => { g.fill(path('M-15,9 C-20,-4 -27,-22 -20,-35 C-13,-47 9,-47 17,-34 C24,-21 17,-5 13,9 Z')); g.fill(path('M-14,17 L13,17 C17,31 11,45 -1,45 C-13,45 -17,31 -14,17 Z')); }, 鹿: g => { dot(g, -11, 0, 8, 30, 0.16); dot(g, 11, 0, 8, 30, -0.16); }, 橇: g => {
    line(g, [-22, 42], [-22, -42]); line(g, [22, 42], [22, -42]);
  },
};
const PIPS = [
  [], [[0, 0]], [[-20, 20], [20, -20]], [[-24, 24], [0, 0], [24, -24]], [[-20, -20], [20, -20], [-20, 20], [20, 20]],
  [[-24, -24], [24, -24], [0, 0], [-24, 24], [24, 24]], [[-20, -28], [20, -28], [-20, 0], [20, 0], [-20, 28], [20, 28]]
];
const within = (g, name, k, y) => { g.save(); g.translate(0, y); g.scale(k, k); g.lineWidth /= k; DRAW[name](g); g.restore(); };
function trace(g, name) {
  if (DRAW[name]) DRAW[name](g);
  else if (/^\d$/.test(name)) { g.font = '800 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, 5); }
  else if (name[0] === '点') for (const [x, y] of PIPS[name[1]]) dot(g, x, y, 11);
  else if (name === '丸月') { arc(g, 0, 0, 44); g.beginPath(); g.arc(-3, 0, 29, 0.75, TAU - 0.75); g.arc(13, 0, 21, -1.25, 1.25, true); g.closePath(); g.fill(); }   // 線だけの三日月は、丸の中では C の字に見える
  else if (name[0] === '丸') { arc(g, 0, 0, 44); within(g, name[1], 0.58, 0); } else { g.stroke(path(FLAME)); within(g, CREST[name[1]], 0.42, 14); }
}
/* 2D の絵に、記号を 1 つ描く：まん中 (x, y)・大きさ size。turn は右まわりの角度（ラジアン）。sketch が使う */
export function icon(c, name, x, y, size, color = '#e8f1ff', turn = 0) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(size / 100, size / 100); c.strokeStyle = c.fillStyle = color; c.lineWidth = 8;
  c.lineCap = c.lineJoin = 'round'; trace(c, name); c.restore();
}

// ── 五つの光の踊りの、寸法と色 ──
const STEP = 0.62, RUNG = 0.26, SAY = 1.86, TAIL = 14, clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const t = clamp(v); return t * t * (3 - 2 * t); };   // となりとの間・1 段の高さ・言った字の段の高さ（m）／尾の数
export const HUE = [[3.7, 0.8, 0.22], [4.2, 1.6, 0.36], [4.4, 2.5, 0.66], [4.1, 3.2, 1.5], [3.5, 3.5, 3.1]];   // 1 段め（おき火の赤）〜5 段め（白）：高さは、色でも分かる
const hue = h => { const i = Math.max(0, Math.min(3, Math.floor(h - 1))), k = h - 1 - i; return HUE[i].map((v, n) => v + (HUE[i + 1][n] - v) * k); };

/* 踊りの、もとの番 id の物の、f 拍めの場所 [横 m, 高さ m, 段]。rows は、はじめと 1 拍ごとのならび（turns）
   新しいならびの左から順に、少しずつおくれて着く（「何番めを拾ったか」が見える）。右へ行く物は、上をこえる。終わりの場面（adventure2-ending.js）も、これで動かす */
export const place = (rows, id, f) => {
  const n = Math.max(0, Math.min(4, Math.floor(f))), i = rows[n].findIndex(o => o[0] === id), j = rows[n + 1].findIndex(o => o[0] === id),
    go = f >= 5 ? 1 : ease((f - n - j * 0.045) / 0.46), h = rows[n][i][1] + (rows[n + 1][j][1] - rows[n][i][1]) * go;
  return [(i + (j - i) * go - 2) * STEP, h * RUNG + Math.sin(Math.PI * go) * (j > i ? 0.13 : 0.04) * (j - i), h];
};

export function makeParts(view, w) {
  const { stone, block } = view, H = (x, z) => w.heightAt(x, z), col = (r, g, b) => new THREE.Color(r, g, b), shapes = {},
    geo = (key, make) => shapes[key] ||= make();
  const sheet = document.createElement('canvas'); sheet.width = sheet.height = 1024;
  { const c = sheet.getContext('2d'); ICONS.forEach((n, i) => icon(c, n, 64 + i % 8 * 128, 64 + Math.floor(i / 8) * 128, 100, '#fff')); }
  const atlas = new THREE.CanvasTexture(sheet); atlas.anisotropy = 4;
  const std = (color, roughness, more) => lit(new THREE.MeshStandardMaterial({ color, roughness, ...more })),
    over = n => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  // 光る色：INK は、記号と glow（光る小さな物）に付ける
  const INK = {
    dim: col(0.62, 0.80, 1.05), hot: col(5, 2.6, 0.9), cold: col(0.5, 0.9, 1.7), warm: col(4.2, 2.1, 0.7), dark: col(0.07, 0.09, 0.13),
    pair: col(1.5, 0.7, 2.2), off: col(0, 0, 0)
  };
  const mat = {
    stone, snow: std(col(0.80, 0.835, 0.90), 0.62), wood: std(0x5a3d28, 0.9), metal: std(0x8d7440, 0.35, { metalness: 0.85 }),
      glass: std(0xcfe2f2, 0.06, { metalness: 0.95 }), ice: std(0x9cc6da, 0.08), red: std(0xb03238, 0.8, { side: THREE.DoubleSide }),
    coal: std(0x1a1a1e, 0.7), slate: std(0x59616e, 0.55), gold: std(0xe0b25a, 0.4, { emissive: 0xb56a18, emissiveIntensity: 1.6 }),
      hole: std(0x2a2624, 1), leaf: std(0x33473a, 0.95), trace: std(0x2b3a57, 1, { transparent: true, opacity: 0.5, depthWrite: false, ...over(4) }),
    glow: plain({ color: col(1, 1, 1) }), warm: plain({ color: INK.warm }), cold: plain({ color: INK.cold }), dark: plain({ color: INK.dark }),
      ray: plain({ color: col(5.5, 4.6, 3) }), pair: plain({ color: INK.pair }),
  };
  // 記号の材質：1 枚の絵から、並べた物ごとに aIcon 番めのますを切り出す
  const ink = plain({ map: atlas, transparent: true, depthWrite: false, ...over(4) }), night = ink.onBeforeCompile;
  ink.customProgramCacheKey = () => 'adv2-icon';
  ink.onBeforeCompile = s => {
    night(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aIcon;').replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv+vec2(mod(aIcon,8.),7.-floor(aIcon/8.)))/8.;'
    );
  };

  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Z = new THREE.Vector3(),
    UP = new THREE.Vector3(0, 1, 0), LIE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  // 物の入れ物。(x, z) から r の中におさまる物は、まとめて見える・見えないを決める
  const group = (x, z, r) => {
    const g = new THREE.Group(); g.userData = { trash: [], ball: new THREE.Sphere(new THREE.Vector3(x, H(x, z), z), r + 6) }; view.scene.add(g);
    return g;
  };
  const free = g => { view.scene.remove(g); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); g.userData.trash.forEach(f => f()); g.userData.trash = []; };
  // 遠い盤の、丸い物の面を減らす：くわしい形は userData に、あらい形 far と、入れかえる遠さ reach（m）を持つ。そこまではなれれば、ちがいは 1 画素ほど。d：盤のふちまでの長さ
  const coarse = (g, d) => { for (const o of g.userData.fine || []) { const { far, reach } = o.near.userData, want = d > reach ? far : o.near; if (o.geometry !== want) o.geometry = want; } };
  // 並べた物の色：はじめから白で用意する。同じ材質を、色のある物・ない物・1 つだけの物で使い回すと、three が、描くたびに描き方を選び直して遅くなる
  const white = n => new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  const mesh = (g, geometry, m, x, y, z, shadow = true) => {
    const o = m.isShaderMaterial ? new THREE.Mesh(geometry, m) : new THREE.InstancedMesh(geometry, m, 1); if (o.isInstancedMesh) { o.setMatrixAt(0, M.identity()); o.instanceColor = white(1); o.boundingSphere = undefined; }   // 1 つだけの物も「並べた物」として描く。画面に入るかどうかは、形の大きさで決める
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = shadow; g.add(o); return o;
  };
  // 値が変わった時だけ書いて、送り直す（種類の見た目は、同じ物を毎コマ put してよい）
  const store = (at, i, v) => {
    const a = at.array, k = i * v.length; for (let j = 0; j < v.length; j++) if (a[k + j] !== Math.fround(v[j])) { a.set(v, k); at.needsUpdate = true; return; }
  };
  /* 同じ形を n 個（描く命令は 1 回）。put(i, x, y, z, 幅, 高さ, 奥ゆき, ry)／hide(i)／tint(i, 色)。size は用意した数（count は、いま描いている数） */
  const many = (g, geometry, m, n, shadow = true) => {
    const o = new THREE.InstancedMesh(geometry, m, n); o.castShadow = o.receiveShadow = shadow; o.boundingSphere = g.userData.ball; o.instanceColor = white(n); g.add(o); let bare = true; if (geometry.userData.far) { o.near = geometry; (g.userData.fine ||= []).push(o); }
    // 見えている、いちばん後ろの物までしか描かない（かくした物にも、三角形の手間がかかるため）
    const on = new Uint8Array(n), set = o.setMatrixAt.bind(o); o.size = n; o.count = 0; o.show = (i, v) => { on[i] = v; if (v) o.count = Math.max(o.count, i + 1); else while (o.count && !on[o.count - 1]) o.count--; };
    o.setMatrixAt = (i, m) => { o.show(i, 1); set(i, m); };
    o.put = (i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => { o.show(i, sx || sy || sz ? 1 : 0); store(o.instanceMatrix, i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, ry), Z.set(sx, sy, sz)).elements); };
    o.hide = i => o.put(i, 0, -99, 0, 0);
    // 1 つでも色を付けたら、付けていない物は黒（setColorAt と同じ）
    o.tint = (i, c) => { if (bare) { bare = false; o.instanceColor.array.fill(0); o.instanceColor.needsUpdate = true; } store(o.instanceColor, i, [c.r, c.g, c.b]); }; for (let i = 0; i < n; i++) o.hide(i); return o;
  };
  /* 記号を n 個（描く命令は 1 回）。put(i, 名前, x, y, z, 大きさ, ry, 色, 地面に寝かせるか)。寝かせた時は、ry 0 で上が北 */
  const signs = (g, n) => {
    const p = new THREE.PlaneGeometry(1, 1), at = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); p.setAttribute('aIcon', at);
    g.userData.trash.push(() => p.dispose()); const o = many(g, p, ink, n, false); o.renderOrder = 3;
    o.put = (i, name, x, y, z, size, ry, color, flat = false) => {
      const k = ICONS.indexOf(name); if (k < 0) throw new Error('ない記号：' + name); o.show(i, 1); store(at, i, [k]);
      Q.setFromAxisAngle(UP, flat ? Math.PI + ry : ry); if (flat) Q.multiply(LIE); store(o.instanceMatrix, i, M.compose(V.set(x, y, z), Q, Z.setScalar(size)).elements);
      o.tint(i, color);
    };
    o.hide = i => { o.show(i, 0); store(o.instanceMatrix, i, M.makeScale(0, 0, 0).elements); }; return o;
  };
  /* 2D の絵を貼った板（256×256。まん中 (x, y, z)・幅 wide m・向き ry）。draw(印, 描く関数) は、印が変わった時だけ描き直す */
  const picture = (g, x, y, z, wide, ry) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = plain({ map: tex, transparent: true, depthWrite: false, color: col(1.3, 1.3, 1.35), ...over(6) }),
      o = mesh(g, geo('pic', () => new THREE.PlaneGeometry(1, 1)), m, x, y, z, false);
    o.scale.setScalar(wide); o.rotation.y = ry; o.renderOrder = 3; o.visible = false; g.userData.trash.push(() => { tex.dispose(); m.dispose(); });
    let last = null;
    o.draw = (sign, paint) => {
      o.visible = true; if (sign === last) return; last = sign; ctx.clearRect(0, 0, 256, 256); ctx.fillStyle = 'rgba(14,22,36,0.62)'; ctx.beginPath();
      ctx.roundRect(3, 3, 250, 250, 16); ctx.fill(); ctx.save(); paint(ctx, 256); ctx.restore(); tex.needsUpdate = true;
    };
    return o;
  };
  /* 五つの光の踊り（島のことば）：字を 1 つ言うたびに、低い方から 1〜5 の段にならんだ五つの物が、ならびかわる。いつもカメラのほうを向く
     show：at 足もとのまん中 [x, y, z]／k 大きさ／word 言っている字の列／f 何拍めか（−0.6〜0 で出て、0〜5 で踊り、5.1〜5.6 で消える）／what 光のかわりに踊る字の列／down 下り階段から始める（のぼり階段で終わる）
       say 言っている字も、上に出す／lines 上にならべて残す字の段 { word, y, a(i) 濃さ, c 色 }／gather 1 つに集まる 0〜1／dusk うしろのもやの濃さ／front 前の物にかくれない／n 光の数／drop いちばん新しい光が、まだ何 m 上にいるか（空からおりてくる間）
     板を 1 回の命令で、うしろから順に重ねる：うす暗いもや（昼の雪の上でも、光が見える）→ 光の足（高さが読める）→ 通った跡 → 光 → 字 */
  const dance = g => {
    const N = 60 + 5 * TAIL, flat = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry(); geometry.index = flat.index;
    for (const k of ['position', 'uv']) geometry.setAttribute(k, flat.attributes[k]);
    const [box, tone, kind] = [4, 4, 1].map(n => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n));
    geometry.setAttribute('aBox', box); geometry.setAttribute('aInk', tone); geometry.setAttribute('aWhat', kind);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: atlas } },
      vertexShader: 'attribute vec4 aBox,aInk; attribute float aWhat; varying vec2 vU; varying vec4 vC; varying float vK; void main(){ vU=uv; vC=aInk; vK=aWhat; gl_Position=projectionMatrix*modelViewMatrix*vec4(aBox.xy+position.xy*aBox.zw,0.,1.); }',
      fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec4 vC; varying float vK;
void main(){ vec2 p=vU-.5; float d=length(p)*2.,a=0.,m=1.,halo=pow(max(1.-d,0.),2.6); vec3 c;
  if(vK<-3.5) c=vC.rgb*halo*.42; else if(vK<-2.5){ a=smoothstep(.33,.24,d); c=vC.rgb*(a*1.3+halo*.5); } else if(vK<-1.5) c=vC.rgb*(.06+.4*pow(vU.y,2.))*(1.-abs(p.x)*2.);
  else if(vK<-.5){ a=pow(max(1.-d*d,0.),1.6); m=a; c=vec3(.020,.034,.085); } else { float k=floor(vK+.5); a=texture2D(map,(vU+vec2(mod(k,8.),7.-floor(k/8.)))/8.).a; m=a; c=vC.rgb; }
  gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*m,a)*vC.a; }`
    }), o = new THREE.Mesh(geometry, m); o.frustumCulled = o.visible = false; g.add(o); g.userData.trash.push(() => { geometry.dispose(); m.dispose(); });
    const HALO = -4, LIGHT = -3, FOOT = -2, DUSK = -1, bright = c => c.map(v => v * 0.6); let rows = null, said = '', layer = null;
    const put = (what, x, y, wide, tall, c, a = 1) => layer[what === DUSK ? 0 : what === FOOT ? 1 : what < 0 ? 2 : 3].push([what, x, y, wide, tall, ...c, a]),
      sign = (name, x, y, size, c, a, turn = 1) => { put(DUSK, x, y, size * 1.9, size * 1.9, [0, 0, 0], a * 0.72); put(ICONS.indexOf(name), x, y, size * turn, size, c, a); };   // 字のうしろも、うす暗く
    return {
      hide() { o.visible = false; },
      show({ at, k = 1, word, f, what = null, down = false, say = false, lines = [], gather = 0, dusk = 0.62, front = false, n = 5, drop = 0 }) {
        if (said !== word.join() + down) { said = word.join() + down; rows = turns(word, down ? [...STAIRS].reverse() : STAIRS); } layer = [[], [], [], []]; o.visible = true; o.position.set(...at); o.scale.setScalar(k);
        if (view.camera) o.quaternion.copy(view.camera.quaternion); m.depthTest = !front; o.renderOrder = front ? 91 : 6;
        const b = Math.max(0, Math.min(4, Math.floor(f))), c = word[b], part = f - b, on = f >= 0 && f < 5, open = on && still(c) ? ease(part / 0.22) * ease((1 - part) / 0.2) : 0,
          out = ease((f - 5.1) / 0.5), pull = ease(gather), l = [];
        for (let id = 1; id <= n; id++) {
          const born = f < 0 ? ease((f + 0.62 - id * 0.08) / 0.22) : 1, [x, y, h] = place(rows, id, f), live = born * (1 - out); if (live < 0.01) continue;
          l.push({ id, x: x * (1 - pull), y: (y * born * (1 - out) - 0.1 * out) * (1 - pull) + 0.85 * pull + (id === n ? drop : 0), live, c: hue(h) });
        }
        const all = Math.max(0, ...l.map(o => o.live), ...lines.map(l => l.a(4))) * (1 - pull);
        const high = lines.length > 1 ? 2.8 : say || lines.length ? 2.2 : 1.45; if (dusk) put(DUSK, 0, high / 2, 4.7, high + 1.7, [0, 0, 0], dusk * all);
        if (pull < 1) for (const o of l) if (o.id < n || drop < 0.05) { const tall = Math.max(0.01, o.y - (what ? 0.3 : 0.32 * open)); put(FOOT, o.x, tall / 2, 0.085, tall, o.c, o.live * (1 - pull)); }
        if (on && !what) for (const o of l) for (let j = TAIL; j > 0; j--) {
          const [x, y] = place(rows, o.id, Math.max(b, f - j * 0.02)), s = 0.62 * (1 - j / (TAIL + 2)); if (Math.hypot(x - o.x, y - o.y) > 0.03) put(LIGHT, x, y, s, s, o.c, 0.32 * (1 - j / (TAIL + 1)));
        }
        if (drop > 0.05) for (let j = 1; j < 24; j++) { const o = l.at(-1), s = 0.7 * (1 - j / 26); if (o) put(LIGHT, o.x, o.y + j * 0.16 * Math.min(1, drop), s, s, o.c, 0.45 * (1 - j / 24)); }   // おりてくる光の尾
        for (const o of l) {
          const size = 0.8 * (1 - 0.25 * pull) * (0.4 + 0.6 * o.live) * (1 - 0.75 * open), show = what || open > 0.02;
          if (!what && open < 0.98) put(LIGHT, o.x, o.y, size, size, o.c, o.live * (1 - 0.6 * pull));
          if (show) { const s = what ? 1.1 : 1.3 * open; put(HALO, o.x, o.y, s, s, o.c, o.live * 0.5); }
          if (what) sign(open > 0.5 ? c : what[o.id - 1], o.x, o.y, open > 0.5 ? 0.76 : 0.58, bright(o.c), o.live, Math.max(0.06, Math.abs(1 - 2 * open))); else if (show) sign(c, o.x, o.y, 0.84 * open, bright(o.c), o.live);
        }
        if (say && f >= 0) for (let i = 0; i <= b; i++) {                               // 言った字が、左から 1 つずつならぶ。いまの字は大きく、ことばになる字は丸に入る
          const c = word[i], now = i === b && on, pop = now ? ease(part / 0.12) * ease((1 - part) / 0.12) : 0, born = i < b ? 1 : ease(part / 0.12), x = (i - 2) * STEP;
          if (pop > 0.02) put(HALO, x, SAY, 1.5, 1.5, HUE[2], pop * 0.35); if (pop > 0.3 && !still(c)) sign('丸' + c, x, SAY, 0.56 + 0.44 * pop, [3.2, 1.9, 0.8], born); else sign(c, x, SAY, (0.56 + (still(c) ? 0.24 * pop : 0)) * (0.5 + 0.5 * born), [2.4, 1.6, 0.85], born * (1 - out));
        }
        for (const l of lines) l.word.forEach((c, i) => { const a = l.a(i); if (a > 0.01) sign(c, (i - 2) * STEP, l.y, 0.66, l.c || [2.4, 1.6, 0.85], a); });
        const list = layer.flat(); geometry.instanceCount = list.length; list.forEach(([what, x, y, wide, tall, r, g, b, a], i) => { box.setXYZW(i, x, y, wide, tall); tone.setXYZW(i, r, g, b, a); kind.setX(i, what); });
        for (const a of [box, tone, kind]) a.needsUpdate = true;
      }
    };
  };
  // 炎。{ on 燃えているか, k 大きさ 0〜1 }。まわりを照らす。scene の炎は消せないので、使い終わった物を取っておいて使い回す
  const spare = [], fires = [], fire = (g, x, y, z, size = 0.66, power = 13) => {
    const m = spare.pop() || view.flame(1), h = { m, g, x, y, z, size, power, on: false, k: 1 }; fires.push(h);
    g.userData.trash.push(() => { fires.splice(fires.indexOf(h), 1); m.visible = false; spare.push(m); }); return h;
  };
  // 足あと [x, z, 向き] の列。size は [横, たて] の半分（m）
  const prints = (g, list, size = [0.11, 0.17], geometry = geo('foot', () => new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2))) => {
    const o = many(g, geometry, mat.trace, list.length, false);
    list.forEach(([x, z, ry], i) => o.setMatrixAt(i, M.compose(V.set(x, H(x, z) + 0.02, z), Q.setFromUnitVectors(UP, Z.set(...w.normalAt(x, z, 0.5))).multiply(Q2.setFromAxisAngle(UP, ry)), Z.set(size[0], 1, size[1]))));
    o.receiveShadow = true; o.renderOrder = 1; return o;
  };
  // よく使う形（どれも、使う側で大きさを変える）
  const rugged = detail => {
    const ball = new THREE.IcosahedronGeometry(1, detail), p = ball.attributes.position; for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i),
      k = 1 + 0.05 * noise(x * 3 + 7, y * 3 + z * 2.3, 160) + 0.02 * noise(x * 9 + z * 5, y * 9, 161), n = 1 / Math.hypot(x, y, z);
    p.setXYZ(i, x * k, y * k, z * k);
    ball.attributes.normal.setXYZ(
      i, x * n + 0.18 * noise(x * 7, y * 7 + z * 6, 162), y * n + 0.18 * noise(y * 7, z * 7 + x * 6, 163),
      z * n + 0.18 * noise(z * 7, x * 7 + y * 6, 164)
    );
    } return ball;
  }, layered = (near, far) => { Object.assign(near.userData, { far, reach: 15 }); return near; };
  const form = {
    block, ball: layered(rugged(6), rugged(4)), lump: layered(new THREE.IcosahedronGeometry(1, 3), new THREE.IcosahedronGeometry(1, 2)), box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CylinderGeometry(1, 1.08, 1, 32),
      top: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), round: new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
    cup: new THREE.LatheGeometry(
      [
        [0, 0], [0.36, 0], [0.34, 0.1], [0.17, 0.2], [0.14, 0.62], [0.24, 0.74], [0.44, 0.92], [0.47, 1.0], [0.4, 1.0], [0.3, 0.88], [0, 0.84]
      ].map(p => new THREE.Vector2(...p)),
      20
    ),
    hoop: (r, thick = 0.03) => geo(`hoop${r}_${thick}`, () => layered(...[[5, 48], [4, 28]].map(l => new THREE.TorusGeometry(r, thick, ...l).rotateX(Math.PI / 2)))),
  };
  return { THREE, w, H, view, INK, mat, form, geo, col, group, free, coarse, mesh, many, signs, picture, dance, fire, fires, prints, TAU };
}
