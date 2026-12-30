/* もふもふ冒険 2：ころがる箱（tiles）の見た目だけ。規則は adventure2-k-tiles.js。口の説明は tools/adv2/README.md
   床と箱の面には、同じ四角いくぼみがほってある。光る面は、くぼみに琥珀がはまっている。
   箱が来た床に同じ琥珀がともるので、「床は、箱の底を写す」と目で分かる。
   氷の箱はすけていて、すい上げた光が中に見える。30 は、白い石の箱と黒い石の箱。となりの箱から光がつくと、ぱっと明るくなって光の輪がのぼり、消えると、箱ぜんたいの光が一度くらみ、その面だけが暗いまま残る。
   やわらかい雪は、ふち石の中の、ふっくらした雪（箱が沈むと、箱の上の面が床になる。箱の石の色のままなので、自分が置いた床だと分かる）
   輪を回すと、床の琥珀が浮いて、盤のまん中のまわりを 90° 飛び、となりの床に着くか、穴へ落ちる */
import { STEP, gridAt } from './adventure2-kit.js?v=5.00';
import { lit, plain } from './adventure2-scene.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';
import { field, wheel } from './adventure2-k-tiles.js?v=5.00';

const BOX = 1.44, HALF = BOX / 2, TOP = 0.055, PANEL = 1.0, SNOW = 0.11;   // 箱の大きさ／床の高さ／琥珀の大きさ／床にかぶった雪の厚さ（m）
const TILT = 0.11, RIGHT = Math.PI / 2, FLY = 0.7, SPIN = 0.9;                        // 押しはじめに持ち上がる角／転がる角／床のかけらが飛ぶ秒／光が回る秒
const OUT = [[0, -1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];    // 面 0〜5（下 上 北 南 東 西）の向き [東, 上, 北]
const CHIPS = [[-0.45, 0.35, 0.34], [0.4, 0.42, 0.24], [0.32, -0.38, 0.4], [-0.3, -0.42, 0.2]];   // 穴にちらばる、床のくず [x, z, 大きさ]
const clamp = v => Math.max(0, Math.min(1, v)), toward = (dt, speed) => 1 - Math.exp(-dt * speed), has = (l, [c, r]) => !!l?.some(e => e[0] === c && e[1] === r);

// ── 絵と形（島で 1 度だけ作る）──
const canvas = (T, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; let n = 7; draw(c.getContext('2d'), () => (n = n * 16807 % 2147483647) / 2147483647);
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x;
};
// 石の面：まだらな石に、四角いくぼみと、かどのびょう。明るさを、そのまま凹凸にも使う
function carved(c, rnd) {
  const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  c.fillStyle = '#b4b8be'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) dot(rnd() * 256, rnd() * 256, rnd() ** 3 * 9 + 0.6, `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rnd() * 0.07})`);
  c.lineJoin = 'round'; c.fillStyle = 'rgba(24,30,44,0.42)'; c.fillRect(40, 40, 176, 176);
  for (const [at, wide, color] of [[40, 9, 'rgba(14,16,22,0.45)'], [40, 4, 'rgba(14,16,22,0.75)'], [33, 3, 'rgba(235,240,250,0.35)']]) {
    c.lineWidth = wide; c.strokeStyle = color; c.strokeRect(at, at, 256 - at * 2, 256 - at * 2);
  }
  for (const x of [20, 236]) for (const y of [20, 236]) { dot(x, y, 9, '#26282e'); dot(x, y, 6.5, '#a58a58'); }
}
// 琥珀：まん中が明るく、ひびと、ふちの影がある
function amber(c, rnd) {
  const g = c.createRadialGradient(128, 128, 10, 128, 128, 175); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#c9c9c9'); g.addColorStop(1, '#5a5a5a');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    let x = rnd() * 256, y = rnd() * 256, a = rnd() * 7; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) { a += rnd() - 0.5; x += Math.cos(a) * 26; y += Math.sin(a) * 26; c.lineTo(x, y); }
    c.strokeStyle = rnd() > 0.4 ? 'rgba(255,255,255,0.5)' : 'rgba(40,30,20,0.35)'; c.lineWidth = 1 + rnd() * 2.5; c.stroke();
  }
  c.strokeStyle = 'rgba(30,20,12,0.7)'; c.lineWidth = 10; c.strokeRect(3, 3, 250, 250);
}
// 箱の下からもれる光：箱のふち（まん中の 176）で明るく、外へ消える
function leak(c) {
  c.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const e = 40 - i; c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - i / 40) ** 2.4})`;
    c.beginPath(); c.roundRect(e, e, 256 - e * 2, 256 - e * 2, 4 + i); c.stroke();
  }
}
// ふちを丸めた立方体（まん中が原点、1×1×1）。分け目の点をふちへ寄せて、平らな所を広くする
function cube(T) {
  const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4), { position: p, normal: n, uv } = g.attributes, v = new T.Vector3(), flat = new T.Vector3(), soft = 0.035;
  const edge = x => Math.abs(x) === 0.25 ? Math.sign(x) * (0.5 - soft) : x;
  for (let i = 0; i < p.count; i++) {
    v.set(edge(p.getX(i)), edge(p.getY(i)), edge(p.getZ(i))); flat.copy(v).clampScalar(soft - 0.5, 0.5 - soft);
    v.sub(flat).normalize(); n.setXYZ(i, v.x, v.y, v.z); flat.addScaledVector(v, soft); p.setXYZ(i, flat.x, flat.y, flat.z);
    uv.setXY(i, 0.5 + edge(uv.getX(i) - 0.5), 0.5 + edge(uv.getY(i) - 0.5));
  }
  return g;
}
// 輪：右まわりの矢が 2 本。見る石の絵と、1 人用の石の上に、同じ物をかく（まん中 128, 128。r 半径・wide 線の太さ）
function arrows(c, color, r, wide) {
  c.strokeStyle = c.fillStyle = color; c.lineWidth = wide; const e = wide * 1.3 + 7;
  for (const a of [0, Math.PI]) {
    c.beginPath(); c.arc(128, 128, r, a - 1.9, a + 0.4); c.stroke();
    c.save(); c.translate(128, 128); c.rotate(a + 0.4); c.beginPath(); c.moveTo(r - e, -3); c.lineTo(r + e, -3); c.lineTo(r, e * 1.5); c.fill(); c.restore();
  }
}
// 氷の面：白いひびと、くもったふち
function frozen(c, rnd) {
  const g = c.createRadialGradient(128, 128, 40, 128, 128, 180); g.addColorStop(0, '#bcd3de'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 30; i++) {
    let x = rnd() * 256, y = rnd() * 256, a = rnd() * 7; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.6; x += Math.cos(a) * 22; y += Math.sin(a) * 22; c.lineTo(x, y); }
    c.strokeStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`; c.lineWidth = 0.6 + rnd() * 2.2; c.stroke();
  }
  c.strokeStyle = 'rgba(30,80,120,0.7)'; c.lineWidth = 6; c.strokeRect(34, 34, 188, 188); c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(5, 5, 246, 246);
}
const shared = t => t.geo('tiles', () => {
  const T = t.THREE, map = canvas(T, carved), rough = { bumpScale: 2.5, roughness: 0.82 };
  const slab = lit(new T.MeshStandardMaterial({ ...rough, map, bumpMap: map, color: 0xdfe4ee, emissive: 0x182236, emissiveMap: map }));   // 夜も、床の形が見えるくらいに光る
  const skin = {   // 箱の種類ごとの、石の色・すけ方
    石: [{ ...rough, map, bumpMap: map, color: 0xf0e6d8 }, 1],
    白: [{ ...rough, map, bumpMap: map, color: new T.Color(1.5, 1.48, 1.44) }, 1],
    黒: [{ ...rough, map, bumpMap: map, color: 0x4b5262, emissive: 0x182236, emissiveMap: map }, 1],
    氷: [{ map: canvas(T, frozen), color: 0x86c6e6, roughness: 0.08, metalness: 0.1, emissive: 0x1c4a68 }, 0.62],
  };
  return { cube: cube(T), slab, skin, amber: plain({ map: canvas(T, amber) }), leak: canvas(T, leak), dial: canvas(T, c => arrows(c, '#fff', 76, 20)) };
});

export default {
  build: (p, g, t, s) => {
    const { THREE: T, INK, many, mesh, mat, form } = t, own = shared(t), st = p.st[s], { g: G, cells, find, kind, spin: turnTo } = field(st), n = cells.length, two = st.boxes.length;
    const spot = cells.map(c => gridAt(p, G, ...c)), y0 = t.H(p.x, p.z), color = new T.Color(), wish = new T.Color(0.9, 1.45, 2.3),
      white = new T.Color(1, 1, 1), bronze = new T.Color(1.5, 1.02, 0.55), sand = new T.Color(1.55, 1.2, 0.82),
      ice = new T.Color(0x86c6e6), honey = new T.Color(0xf2cf8c), cool = new T.Color(0x1c4a68), ember = new T.Color(0xb8741a);
    const mine = m => { g.userData.trash.push(() => m.dispose()); return m; };         // この盤だけの材質（しまう時に消す）
    /* 床（後ろの番号は、穴にちらばる床のくず・やわらかい雪のまわりのふち石・見はらしの時に箱を囲むふち）・琥珀・印の輪・記号（かけらを待つ四角）
       光の輪（後ろの番号は、氷の箱がすい上げる時と、となりの箱から光がつく時の輪）・雪けむり・雪（床にかぶった物か、箱が沈むやわらかい雪） */
    const holes = st.rows.flatMap((l, r) => [...l].flatMap((e, c) => e === '#' ? [[c, r]] : [])), deep = kind.includes(2), rim = n + holes.length * 4, hem = rim + (deep ? n * 4 : 0);
    const slabs = many(g, own.cube, own.slab, hem + 4 * two), lights = many(g, form.top, own.amber, n, false), marks = many(g, form.hoop(0.41, 0.05), mat.glow, n, false), signs = t.signs(g, n);
    const rings = many(g, form.hoop(0.62, 0.035), mat.warm, n + two, false), puff = many(g, form.lump, mat.snow, 12 * two, false), snow = (st.bury || deep) && many(g, form.ball, mat.snow, n, false);
    const over = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 };
    const seams = many(g, form.top, mine(plain({ map: own.leak, ...over })), two, false); seams.renderOrder = 1;   // 箱の下からもれる光
    const chips = st.marks.filter(c => st.rows[c[1]][c[0]] === '#' && !st.hide);   // 印のある穴には、くずをちらさない（見る石からだけ見える印は、ここで分かってはいけない）
    holes.forEach((h, k) => {
      const { x, z } = gridAt(p, G, ...h);
      CHIPS.forEach(([a, b, w], e) => has(chips, h) || slabs.put(n + k * 4 + e, x + a, y0, z + b, w, 0.13, w * 0.8, k + e * 2));
      CHIPS.forEach((_, e) => slabs.tint(n + k * 4 + e, white));
    });
    if (deep) cells.forEach((_, i) => STEP.forEach(([a, b], e) => {                    // やわらかい雪：低いふち石の中に、ふっくらした雪
      slabs.tint(rim + i * 4 + e, white); if (kind[i] === 2) slabs.put(rim + i * 4 + e, spot[i].x - a * 0.7, y0 + 0.02, spot[i].z - b * 0.7, a ? 0.13 : 1.53, 0.16, a ? 1.27 : 0.13);
    }));
    const dark = new T.Color(0.16, 0.1, 0.06); for (let i = 0; i < 4 * two; i++) slabs.tint(hem + i, dark);
    // 箱：石 1 つと、琥珀 6 枚と、琥珀のふち（光る面が向こうがわや下にあっても、となりの面のふちが光って分かる）。琥珀は全部まとめて 1 回で描く。ghost は、押そうとしている箱の、次の形
    const boxes = st.boxes.map(b => {
      const [look, solid] = own.skin[b.ice ? '氷' : !st.touch ? '石' : b.glow.length ? '白' : '黒'], skin = mine(lit(new T.MeshStandardMaterial({ ...look, transparent: true }))), body = mesh(g, own.cube, skin, 0, 0, 0);
      body.matrixAutoUpdate = false; body.renderOrder = 2; return { skin, solid, body, tilt: 0, way: 0, rolling: false, dust: 9, dip: 0, lift: 9, fall: null, hot: null, flare: 0 };
    });
    const EACH = 30, faces = many(g, own.cube, own.amber, EACH * two, false), shade = mine(plain({ ...over, opacity: 0 })), ghost = many(g, own.cube, shade, 6, false); ghost.renderOrder = 4;
    const M = new T.Matrix4(), LOW = new T.Matrix4(), lower = k => LOW.makeScale(1, k, 1).setPosition(0, (y0 + TOP) * (1 - k), 0), Q = new T.Quaternion(), V = new T.Vector3(), Z = new T.Vector3(), UP = new T.Vector3(0, 1, 0), out = OUT.map(([e, u, n]) => new T.Vector3(-e, u, n));
    const plate = out.map(v => new T.Matrix4().compose(V.copy(v).multiplyScalar(HALF), Q.setFromUnitVectors(UP, v), Z.set(PANEL, 0.07, PANEL)));   // 面 i の琥珀の、置き場所と向き
    const edges = out.flatMap((f, i) => out.flatMap((a, k) => k >> 1 === i >> 1 ? [] : [{   // 光る面 i のとなりの面 k の、i に近いふち
      i, k, at: new T.Matrix4().makeBasis(V.crossVectors(a, f), a, f).scale(Z.set(0.84, 0.05, 0.14)).setPosition(f.clone().multiplyScalar(HALF - 0.09).addScaledVector(a, HALF))
    }]));
    const none = new T.Matrix4().makeScale(0, 0, 0), warm = k => color.copy(INK.warm).multiplyScalar(k), fading = (b, k) => color.setRGB(INK.warm.r * b * k, INK.warm.g * b * k * (0.35 + 0.65 * k), INK.warm.b * b * k * k);   // 明るさ b の光が、k（0〜1）まで消えかけた色
    const piece = (i, at, b, k) => { faces.setMatrixAt(i, at || none); faces.tint(i, fading(b, k)); };

    // 輪で回る光と、1 人用の輪の石
    const flying = st.turn && many(g, form.top, own.amber, n, false), dialAt = wheel(p), dial = st.turn && new T.Group(); let round = 1, spun = null, risen = 0, face = null; const left = cells.map(() => false);
    if (dial) {
      dial.position.set(dialAt.x, y0, dialAt.z); g.add(dial); mesh(dial, form.disc, mat.stone, 0, 0.24, 0).scale.set(0.42, 0.5, 0.42);
      face = mesh(dial, form.top, mine(plain({ map: own.dial, color: INK.warm, ...over })), 0, 0.5, 0, false); face.scale.setScalar(0.95); face.renderOrder = 3;
    }

    const heat = cells.map(() => 0), flash = cells.map(() => 0), on = cells.map(() => false), cover = cells.map(() => 0);
    let gone = 0, plug = st.part ? 0 : 1, slab = null, from = null, fly = 1, near = 0, last = '';
    return (v, q, time, dt) => {
      const here = v.boxes.map(b => find(...b.at)), down = v.move.map(m => !m || m.k > 0.96), still = down.every(Boolean), shine = 0.62 + 0.04 * Math.sin(time * 2), wink = 0.65 + 0.35 * Math.sin(time * 7);   // wink：よけいな光の、またたき
      gone = v.done && still ? gone + dt : 0; plug = v.gap ? 0 : plug + (1 - plug) * toward(dt, 5);
      boxes.forEach((b, i) => {
        const { sunk, kind, glow, at } = v.boxes[i];
        // 面ごとの明るさ：自分が動いた時は、すぐ合わせる。となりの箱にふれて変わった時は、その箱が着いてから、ぱっとともるか、箱ぜんたいがくらんで消える（ふれた面は箱と箱の間にかくれるので、ほかの面で知らせる）
        if (!down[i] || !b.hot) b.hot = OUT.map((_, k) => +glow.includes(k));
        else if (still) b.hot.forEach((h, k) => { const on = glow.includes(k); if (on && h < 0.02) { b.flare = 1; b.lift = 0; } if (!on && h > 0.98) b.flare = -0.55; b.hot[k] += (on - h) * toward(dt, on ? 22 : 5); });
        b.flare *= 1 - toward(dt, 3);
        if (down[i] && b.rolling) { b.dust = 0; b.dip = 1; flash[here[i]] = 1; if (kind === '氷' && glow.includes(0) && !has(v.lit, at)) b.lift = 0; }
        b.rolling = !down[i]; b.dust += dt; b.lift += dt; b.dip *= 1 - toward(dt, 9);
        const was = b.fall; b.fall = !sunk ? 0 : was == null ? 1 : down[i] ? Math.min(1, was + dt / 0.45) : 0; if (was < 1 && b.fall === 1 && was != null) { b.dust = 0; flash[here[i]] = 1; }   // 雪に沈む
      });
      const sinking = i => boxes.some((b, k) => v.boxes[k].sunk && b.fall < 1 && here[k] === i);
      // 床のかけら：光ったまま、弧をかいて飛ぶ
      const at = v.slab ? find(...v.slab) : -1; if (at !== slab) { from = slab >= 0 ? slab : null; if (from != null && at >= 0) { fly = 0; heat[at] = heat[from]; } slab = at; } fly = Math.min(1, fly + dt / FLY);

      // 輪を回した：光が浮いて、右へ 90° 回る（もどす・はじめから、の時は、飛ばない）
      if (st.turn) {
        if (spun != null && v.spun === (spun + 1) % 4) { round = 0; on.forEach((e, i) => { left[i] = e; heat[i] = 0; on[i] = false; }); }
        spun = v.spun; const was = round; round = Math.min(1, round + dt / SPIN); const e = round * round * (3 - 2 * round), a = e * RIGHT;
        spot.forEach(({ x, z }, i) => {
          if (round === 1 || !left[i]) { flying.hide(i); return; } const dx = x - p.x, dz = z - p.z, falls = turnTo[i] < 0 ? clamp((e - 0.72) / 0.28) : 0;
          flying.put(i, p.x + dx * Math.cos(a) - dz * Math.sin(a), y0 + TOP + 0.03 + Math.sin(e * Math.PI) * 0.45 - falls * falls * 0.5, p.z + dz * Math.cos(a) + dx * Math.sin(a), PANEL * (1 - falls * 0.8), 1, PANEL * (1 - falls * 0.8), -a);
          flying.tint(i, warm(shine * 1.15 * (1 - falls)));
        });
        if (was < 1 && round === 1) cells.forEach((c, i) => { if (has(v.lit, c)) { on[i] = true; heat[i] = 1; flash[i] = 0.7; } });
        risen += ((v.wheel ? 1 : 0) - risen) * toward(dt, 5); dial.visible = risen > 0.02; dial.position.y = y0 - (1 - risen) * 0.7; face.rotation.y = -a;
      }

      const snowInk = q.night > 0.5 ? wish : INK.dark;                                  // 雪の上の印：昼は暗く、夜は明るく
      // ── 床：箱がつくまで、その床は前のまま。ともる時はぱっと、消える時は炭のように ──
      cells.forEach((c, i) => {
        const box = here.findIndex((h, k) => h === i && !v.boxes[k].sunk), rest = box < 0 || down[box], soft = has(v.soft, c) || sinking(i);
        if (rest) on[i] = has(v.lit, c) && !soft && round === 1; heat[i] += (on[i] - heat[i]) * toward(dt, on[i] ? 22 : 7); flash[i] *= 1 - toward(dt, 6);
        let { x, z } = spot[i], y = y0 + TOP - (box < 0 ? 0 : boxes[box].dip * 0.035);
        const late = gone - Math.hypot(c[0] - v.boxes[0].at[0], c[1] - v.boxes[0].at[1]) * 0.05, rise = late / 1.1, mark = has(v.marks, c), circle = (y, c) => { marks.put(i, x, y, z); marks.tint(i, c); };
        if (mark && rise > 0 && rise < 1) rings.put(i, x, y + 0.05 + 1.7 * rise * (2 - rise), z, 1 - rise * rise); else rings.hide(i);   // 解けた時：光の輪が立ちのぼる
        signs.hide(i); if (!mark) marks.hide(i);
        if (soft) { slabs.hide(i); lights.hide(i); snow.put(i, x, y0 - 0.02, z, 0.62, 0.2, 0.62, i); if (mark) circle(y0 + 0.19, snowInk); return; }
        if (!kind[i] && i !== at) {                                                    // 穴（部品を待っている所は、四角い印がまたたく）
          slabs.hide(i); lights.hide(i); const gap = has(v.gap && [v.gap], c);
          if (gap) { marks.hide(i); signs.put(i, '四角', x, y0 + 0.03, z, 1.35, 0, Math.sin(time * 3) > 0 ? INK.warm : INK.dim, true); } else if (mark) circle(y0 + 0.04, wish); return;
        }
        if (i === at && !kind[i]) {
          y += 0.03 - (1 - plug) * 0.5;
          if (fly < 1 && from != null) { const e = fly * fly * (3 - 2 * fly); x = spot[from].x + (x - spot[from].x) * e; z = spot[from].z + (z - spot[from].z) * e; y += Math.sin(fly * Math.PI) * 0.9; }
        }
        slabs.put(i, x, y - 0.09, z, 1.53, 0.18, 1.53); const sunk = v.boxes.some((b, k) => b.sunk && here[k] === i); slabs.tint(i, sunk ? sand : kind[i] ? white : bronze);
        if (kind[i] === 2) STEP.forEach((_, e) => slabs.tint(rim + i * 4 + e, sunk ? bronze : white));
        const thick = !!st.bury && has(v.snow, c) || (!rest && cover[i] > 0.5);
        cover[i] += (thick - cover[i]) * (thick ? 1 : toward(dt, 14));
        if (snow) { if (cover[i] > 0.03) snow.put(i, x, y - 0.01, z, 0.66, SNOW * cover[i], 0.66, i); else snow.hide(i); }
        const top = y + (cover[i] > 0.03 ? SNOW * cover[i] : 0), below = has(v.buried, c), k = heat[i], b = (shine + flash[i] * 0.9 + (late > 0 ? Math.exp(-late * 4) * 1.6 : 0)) * (has(v.blink, c) ? wink : 1);
        if (below) { lights.put(i, x, top + 0.006, z, 0.62); lights.tint(i, warm(0.34 + 0.05 * Math.sin(time * 2 + i))); }   // 雪の下の光（見る石に立つ人にだけ、ぼんやり見える）
        else { if (k < 0.02) lights.hide(i); else lights.put(i, x, y + 0.004, z, PANEL * 1.04); lights.tint(i, fading(b, k)); }
        if (mark) circle(top + 0.012, cover[i] > 0.5 ? snowInk : on[i] ? INK.dark : wish);
      });
      const eye = t.view.camera?.position, above = at => eye ? clamp((Math.atan2(eye.y - y0, Math.hypot(eye.x - at.x, eye.z - at.z)) - 0.85) / 0.2) : 0;   // 0〜1：見はらし（真上に近い向き）で見ているか
      // ── 箱：押すと向こうのふちで持ち上がり、90° たおれる。押しても動かない時は、がたがたゆれる。「はじめから」などで遠くへ動く時は、とんで行く ──
      boxes.forEach((b, i) => {
        const to = spot[here[i]], m = v.move[i], turns = !!m && m.d >= 0 && m.n === 1, lean = v.lean?.i === i ? v.lean : null, { kind, glow, sunk } = v.boxes[i]; if (lean) b.way = lean.d;
        if (turns) { b.way = m.d; b.tilt = TILT; } else b.tilt += ((lean && !m ? lean.k * TILT : 0) - b.tilt) * toward(dt, 26);
        const a = turns ? b.tilt + (RIGHT - b.tilt) * m.k ** 1.7 : sunk ? 0 : b.tilt, ux = -STEP[b.way][0], uz = -STEP[b.way][1], hop = m && !turns ? Math.sin(m.k * Math.PI) * 0.6 : 0;
        const from = turns ? { x: to.x - ux * G.s, z: to.z - uz * G.s } : m ? gridAt(p, G, m.c, m.r) : to, go = HALF * (1 - Math.cos(a) + Math.sin(a)) + (turns ? a / RIGHT * (G.s - BOX) : 0);
        b.body.visible = b.fall < 1;
        // 見はらしの間は、箱を低くして（下の床とずれて見えないように）、すかして、下の床を見せる
        const clear = above(to), flat = b.flat = 1 - 0.6 * clear;
        b.body.position.set(from.x + ux * go, y0 + TOP + HALF * (Math.sin(a) + Math.cos(a)) + hop - b.dip * 0.035 - BOX * b.fall * b.fall, from.z + uz * go);
        // 光る面が上の箱と、光った床を見分けるふち
        STEP.forEach(([a, c], e) => {
          if (clear < 0.05 || b.fall === 1) slabs.hide(hem + i * 4 + e);
          else slabs.put(hem + i * 4 + e, b.body.position.x + a * 0.8, y0 + TOP + 0.05, b.body.position.z + c * 0.8, a ? 0.16 * clear : 1.76, 0.1, a ? 1.76 : 0.16 * clear);
        });
        b.body.quaternion.setFromAxisAngle(V.set(uz, 0, -ux), turns ? a - RIGHT : a); M.compose(b.body.position, b.body.quaternion, Z.setScalar(1)).premultiply(lower(flat));
        b.body.matrix.copy(M).scale(Z.setScalar(BOX)); b.body.matrixWorldNeedsUpdate = true;
        const heatUp = (kind === '氷' ? 1.9 : 1) * shine + (gone ? 0.4 : 0), hidden = b.fall === 1;
        // 氷の箱が光を取りかえるのは、床についてから：それまで底の面は、床に写る前の形（＝ついたあとの床と同じ）
        const bright = k => hidden ? 0 : k || !turns || kind !== '氷' ? b.hot[k] : +has(v.lit, v.boxes[i].at), burst = 1 + b.flare * 1.6;
        plate.forEach((at, k) => piece(i * EACH + k, bright(k) > 0.02 && at.clone().premultiply(M), heatUp * burst + (b.lift < 0.5 && !k ? 1.2 * (1 - b.lift * 2) : 0), bright(k)));
        edges.forEach((e, k) => piece(i * EACH + 6 + k, bright(e.i) > 0.02 && bright(e.k) < 0.5 && e.at.clone().premultiply(M), heatUp * 1.25 * burst, bright(e.i)));
        b.skin.opacity = b.solid * (1 - (b.solid < 1 ? 0.2 : 0.62) * clear); b.skin.depthWrite = b.solid === 1 && clear < 0.05;
        if (kind === '氷') { const k = Math.min(1, glow.length * 0.5); b.skin.emissive.lerpColors(cool, ember, k); b.skin.color.lerpColors(ice, honey, k); }   // 中の光が、氷ににじむ
        const spill = down[i] && !sunk ? heat[here[i]] : 0; if (spill > 0.03) seams.put(i, to.x, y0 + TOP + 0.01, to.z, BOX * 256 / 176); else seams.hide(i); seams.tint(i, warm(0.5 * (spill + flash[here[i]])));
        const up = b.lift / 0.55; if (up < 1) rings.put(n + i, to.x, y0 + 0.1 + up * 1.1, to.z, 1.75 - up * 1.1); else rings.hide(n + i);   // すい上げた時・となりから光がついた時：光の輪が、せまくなりながらのぼる
        for (let k = 0; k < 12; k++) {                                                // 床についた時の、雪けむり（沈んだ時は、大きく）
          const w = k / 12 * t.TAU, big = sunk ? 2 : 1, far = 0.78 + b.dust * 1.5, e = b.dust / (0.45 * big); if (e > 1) { puff.hide(i * 12 + k); continue; }
          puff.put(i * 12 + k, to.x + Math.cos(w) * far, y0 + 0.05 + Math.sin(e * Math.PI) * 0.16 * big * big, to.z + Math.sin(w) * far, 0.09 * big * (1 - e));
        }
      });
      faces.instanceMatrix.needsUpdate = true;

      // ── 次の影：箱のすぐ横に立つと、押した先の箱と、その光る面が、うすく見える ──
      const [i, d] = v.by || [], next = still && !v.done && v.boxes[i]?.glow.length ? v.soon?.[i][d] : null;
      const aim = next ? `${i}${d}${here[i]}` : ''; near = aim && aim === last ? near + (1 - near) * toward(dt, 9) : 0; last = aim;
      shade.opacity = 0.55 * near; ghost.visible = near > 0.03;
      if (next) {
        const c = v.boxes[i].at, to = gridAt(p, G, c[0] + STEP[d][0], c[1] + STEP[d][1]); M.makeTranslation(to.x, y0 + TOP + HALF, to.z).premultiply(lower(boxes[i].flat));
        plate.forEach((at, k) => { ghost.setMatrixAt(k, at.clone().premultiply(M));
          ghost.tint(k, next.includes(k) ? color.setRGB(2.2, 0.72, 0.06).multiplyScalar(next.length > 3 ? 0.3 : 1) : color.setRGB(0.3, 0.4, 0.6)); });
        ghost.instanceMatrix.needsUpdate = true;
      }
    };
  },
  /* 見る石の絵：そこから見たままの形（見る石は、盤の西）。上が東、右が南。33 は印、34 は雪の下の光。柱と「はじめから」の石も、見える所にかく。
     輪のある段は、まわりに輪が付き、いまの床の光も出る（回した人に、何が動いたか見えるように） */
  sketch: (c, v, w) => {
    const D = 34, W = v.rows[0].length, H = v.rows.length, put = (col, r) => [128 + (r - (H - 1) / 2) * D, 128 - (col - (W - 1) / 2) * D]; c.scale(w / 256, w / 256); c.lineWidth = 3; c.lineJoin = 'round';
    v.rows.forEach((l, r) => [...l].forEach((e, k) => {
      const [x, y] = put(k, r), light = has(v.buried, [k, r]) || (v.spin && has(v.lit, [k, r]));
      if (e !== '#') {
        c.beginPath(); c.roundRect(x - 15, y - 15, 30, 30, 4); c.fillStyle = light ? 'rgba(255,190,80,0.9)' : 'rgba(140,165,205,0.22)'; c.fill(); c.strokeStyle = light ? '#fff0c8' : 'rgba(160,185,220,0.6)'; c.stroke();
      }
      if (!v.snow && has(v.marks, [k, r])) icon(c, '丸', x, y, 25, light ? '#3a2408' : '#ffcf6b');
    }));
    const far = 4.2 / 1.6 * D; icon(c, 'はじめ', 128 + far, 128 + far, 26, '#9fb6d6'); c.fillStyle = '#9fb6d6'; c.fillRect(128 + far - 7, 128 - far - 15, 14, 30);
    if (v.spin) arrows(c, '#ffcf6b', 108, 5);
  },
};
