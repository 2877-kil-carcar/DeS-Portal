/* もふもふ冒険 2：光の道（mirror）の見た目だけ。規則は adventure2-k-mirror.js。口の説明は tools/adv2/README.md
   石だたみの庭に、鉄のわくの鏡・氷の珠・石の灯ろう。氷づけの鏡は、足もとが氷に埋まっている。自分の鏡は、灯ろうの横の棚から台へ跳ぶ。
   28 の鏡は、歯車の台にのる。火のない灯ろう（25・27）は、火ぶくろが空。25 は、光が着いた灯ろうに、火が移って大きく燃えあがる。
   盤の中の灯ろう（25）は、両手を前に出した、小さい石の像（石の子）。いない庭には、台座と、足あとだけが残る。手に火のある人の足もとには、光の出る向きの矢。
   灯りをつけると光が走り、当たった鏡がまたたいて、珠がともる。走りおわった光は、石だたみに、うすい残像を残す（光が 2 本なら、残像の上を、同じ早さの粒が、くり返し走る）。
   解けた時は、光の道から、幕のような光が立ちのぼる */
import { STEP, gridAt } from './adventure2-kit.js?v=5.00';
import { lit, plain } from './adventure2-scene.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';
import { field, rackAt, inside, heading, EYES, SYMBOL, GAP } from './adventure2-k-mirror.js?v=5.00';

const BEAM = 1.02, WIDE = 1.5, TALL = 0.98, ORB = 0.47, STEPS = 150, SPUN = 4, COGS = 8;   // 光の高さ／鏡の幅と高さ／珠の半径（m）／描ける光の長さ（マス。合計）／足もとの跡の数／歯車の歯の数
const clamp = v => Math.max(0, Math.min(1, v)), toward = (dt, speed) => 1 - Math.exp(-dt * speed), square = n => /[a-f]/.test(n), same = (a, b) => a.c === b.c && a.r === b.r;
// 珠の印：点の数か、記号
const sign = n => SYMBOL[n] || '点' + (square(n) ? 'abcdef'.indexOf(n) + 1 : n);

// ── 形と材質（島で 1 度だけ作る）──
const shared = t => t.geo('mirror', () => {
  const T = t.THREE, draw = (size, f) => {
    const c = document.createElement('canvas'); c.width = c.height = size; let n = 11; f(c.getContext('2d'), size, () => (n = n * 16807 % 2147483647) / 2147483647);
    const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x;
  };
  // 石だたみ：まだらな石。ふちが欠けて、すみに雪がたまっている
  const slab = draw(256, (c, w, rnd) => {
    const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }; c.fillStyle = '#8b939f'; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 2200; i++) { const color = `rgba(${rnd() > 0.5 ? '255,255,255' : '10,14,24'},${0.03 + rnd() * 0.07})`;
      dot(rnd() * w, rnd() * w, rnd() ** 3 * 10 + 0.6, color); }
    for (let i = 0; i < 260; i++) { const a = rnd() * w, b = rnd() ** 2.6 * 26, [x, y] = [[a, b], [a, w - b], [b, a], [w - b, a]][i % 4],
      color = `rgba(236,243,252,${0.25 + rnd() * 0.5})`; dot(x, y, 2 + rnd() * 8, color); }
  });
  // 光のにじみ：まん中の線が明るく、上下へ消える
  const soft = draw(128, (c, w) => {
    const g = c.createLinearGradient(0, 0, 0, w); for (let i = 0; i <= 16; i++) { const k = 1 - Math.abs(i / 8 - 1); g.addColorStop(i / 16, `rgba(255,255,255,${k ** 2.6})`); }
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  const crystal = new T.OctahedronGeometry(1.28, 0), chip = new T.Shape([[-0.75, -0.42], [-0.6, -0.49], [0.68, -0.49], [0.75, -0.3], [0.72, 0.2], [0.5, 0.49], [0.1, 0.4],
    [-0.34, 0.47], [-0.75, 0.24]].map(p => new T.Vector2(...p)));
  // 丸い鏡：ガラスの円板と、金のわくを、頂点の色で 1 つの形にまとめる（描く命令を 1 回にする）
  const paint = (g, r, k, b) => {
    const e = g.toNonIndexed(), n = e.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, k, b], i * 3);
      e.setAttribute('color', new T.BufferAttribute(c, 3)); return e;
  };
  const parts = [paint(new T.CylinderGeometry(0.62, 0.62, 0.06, 40).rotateX(Math.PI / 2), 0.81, 0.89, 0.95), paint(new T.TorusGeometry(0.66, 0.055, 10, 48), 0.9, 0.62, 0.22)],
    round = new T.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const l = parts.map(g => g.attributes[name].array), a = new Float32Array(l[0].length + l[1].length); a.set(l[0]); a.set(l[1], l[0].length);
      round.setAttribute(name, new T.BufferAttribute(a, size));
  }
  return {
    slab: lit(new T.MeshStandardMaterial({ map: slab, bumpMap: slab, bumpScale: 1.6, roughness: 0.62, color: 0xe6dccb, emissive: 0x141c2c, emissiveMap: slab })), crystal,
      round, plane: new T.PlaneGeometry(1, 1),
    soft: plain({ map: soft, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }),
    shard: new T.ExtrudeGeometry(chip, { depth: 0.09, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -0.045),
    moon: lit(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.1, metalness: 0.92 })),
    eye: lit(new T.MeshStandardMaterial({ color: 0x35597c, roughness: 0.08, metalness: 0.35, emissive: 0x12304e })),
  };
});

export default {
  build: (p, g, t, s) => {
    const { THREE: T, INK, many, mat, form } = t, own = shared(t), st = p.st[s], f = field(st), y = t.H(p.x, p.z), at = (c, r) => gridAt(p, f.g, c, r), color = new T.Color(),
      cells = f.g.w * f.g.h;
    // 鏡の番号：盤の物（氷づけ・回せる）→ 自分の鏡 → かけら
    const fixed = f.things.filter(m => m.kind !== 'stand'), n = fixed.length, have = st.have || 0, all = n + have + (st.part || 0), posts = st.dead ? [...st.lamps,
      st.dead] : st.lamps, lamps = posts.length,
      kid = st.pick ? st.lamps.findIndex(e => inside(st, e)) : -1, dotted = !p.co && lamps > 1 && !st.pick, { moon, gear } = f, twins = f.beads.flatMap((b, i) => b.name === 'T' ? [i] : []);
    const HUE = [INK.warm, t.col(0.85, 1.9, 4.6)], GREY = t.col(0.3, 0.38, 0.55), WHITE = t.col(1, 1, 1), FROST = t.col(0.62, 0.86, 1.15);   // 1 つめの光は琥珀、2 つめは青／色をなくした光／氷づけの鏡のわく
    // 石だたみ・鏡の足と珠の台・鉄（足とわく）・氷・ガラス・光る玉・記号・光のしん・光のにじみ・広がる輪・灯ろうの石
    const slabs = many(g, form.box, own.slab, cells), feet = many(g, form.disc, mat.stone, all + f.beads.length + f.stands.length + lamps * 2), iron = many(g, form.box,
      mat.metal, all * 5 + lamps * 6 + (gear ? n * COGS : 0));
    const ice = fixed.some(m => m.kind === 'ice') && many(g, form.block, mat.ice, n), glass = many(g, form.box, mat.glass, n + have || 1), round = moon && many(g, own.round,
      own.moon, n), shard = st.part && many(g, own.shard, own.eye, 1);
    const orbs = many(g, form.lump, own.eye, f.beads.length || 1), gems = f.beads.some(b => square(b.name)) && many(g, own.crystal, own.eye, f.beads.length), dots = many(g,
      form.lump, mat.glow, f.beads.length + lamps * 2 + 4 + twins.length * GAP, false);
    const ink = t.signs(g, f.beads.length * 2 + f.stands.length + lamps * 6 + 1), core = many(g, form.box, mat.glow, STEPS + all, false), haze = many(g, own.plane, own.soft,
      STEPS * 2, false), rings = many(g, form.hoop(0.6, 0.02), mat.glow, all + f.beads.length + n * SPUN + f.stands.length, false);
    const block = many(g, form.block, mat.stone, lamps * 2), doll = kid >= 0 && many(g, form.lump, mat.stone, 8); haze.renderOrder = 4; core.renderOrder = 4;
    for (let r = 0, i = 0; r < f.g.h; r++) for (let c = 0; c < f.g.w; c++, i++) {
      const e = at(c, r), k = 0.86 + ((c * 7 + r * 13) % 5) * 0.045; slabs.put(i, e.x, y - 0.03, e.z, 2.1, 0.14, 2.1, ((c * 3 + r) % 4) * Math.PI / 2);
        slabs.tint(i, color.setRGB(k, k, k));
    }
    if (gear) for (let i = 0; i < feet.size; i++) feet.tint(i, i < n ? color.setRGB(2.1, 1.35, 0.6) : WHITE);   // 歯車の台は、赤がね色
    const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), Z = new T.Vector3(), NONE = new T.Matrix4().makeScale(0, 0, 0);
    // にじみの板：まん中・長さ・幅・向き（盤の横か、たてか）・寝かせるか立てるか
    const veil = (i, x, h, z, long, wide, d, lie, c) => { haze.setMatrixAt(i, M.compose(V.set(x, h, z), Q.setFromEuler(E.set(lie ? -Math.PI / 2 : 0, d < 2 ? 0 : Math.PI / 2, 0,
      'YXZ')), Z.set(long, wide, 1))); haze.setColorAt(i, c); };

    // ── 石の子がいた所：平たい台座に、足あとが 2 つ ──
    const seat = kid >= 0 ? st.lamps[kid] : st.seat; if (seat) { const e = at(...seat); feet.put(all + f.beads.length + f.stands.length + lamps, e.x, y + 0.08, e.z, 0.62, 0.12, 0.62); }
    if (st.seat) {                                                                    // つま先は、石の子が向いていたほう
      const [c, r, d] = st.seat, e = at(c, r), [ux, uz] = [-STEP[d][0], -STEP[d][1]], foot = many(g, form.round, mat.hole, 4, false);
      for (const [i, s, o, wide, long] of [[0, -1, 0.06, 0.07, 0.11], [1, 1, 0.06, 0.07, 0.11], [2, -1, -0.13, 0.05, 0.055], [3, 1, -0.13, 0.05, 0.055]]) foot.put(i, e.x + ux * o - uz * s * 0.15, y + 0.146, e.z + uz * o + ux * s * 0.15, wide, 1, long, Math.atan2(ux, uz));
    }
    // ── 灯ろう：石の柱に、鉄のわくの火ぶくろ。火の出る口（盤のほう）に、向きの矢 ──
    const lamp = posts.map(([c, r, d], k) => {
      const e = at(c, r), [ux, uz] = [-STEP[d][0], -STEP[d][1]], ry = Math.atan2(ux, uz), i = k * 6, h = t.H(e.x, e.z);
      const a = d < 2 ? d ? Math.PI / 2 : -Math.PI / 2 : d === 2 ? 0 : Math.PI, m = f.beads.length * 2 + f.stands.length + k * 6;
        ink.put(m, '矢', e.x + ux * 0.98, y + 0.075, e.z + uz * 0.98, 0.62, a, INK.dim, true);
      if (k === kid) {                                                                // 石の子：からだ・頭・耳・うで・手
        const put = (i, side, up, out, wide, tall, deep) => doll.put(i, e.x + ux * out - uz * side, y + up, e.z + uz * out + ux * side, wide, tall, deep, ry);
        put(0, 0, 0.42, 0, 0.27, 0.34, 0.23); put(1, 0, 0.98, -0.02, 0.32, 0.29, 0.29);
        for (const [j, s] of [[0, -1], [1, 1]]) { put(2 + j, s * 0.2, 1.27, -0.04, 0.1, 0.13, 0.08); put(4 + j, s * 0.24, 0.6, 0.2, 0.085, 0.085, 0.25); put(6 + j, s * 0.12, 0.64, 0.44, 0.13, 0.07, 0.12); }
        for (const [j, s] of [[0, -1], [1, 1]]) iron.put(all * 5 + i + j, e.x + ux * 0.262 - uz * s * 0.11, y + 1.0, e.z + uz * 0.262 + ux * s * 0.11, 0.055, 0.075, 0.03, ry);
        for (let i = 0; i < 8; i++) doll.tint(i, color.setRGB(1.7, 1.72, 1.8));         // 雪をかぶって、床より明るい
        return { ...e, ux, uz, heat: 0, hand: true };
      }
      if (st.pick) feet.put(all + f.beads.length + f.stands.length + k, e.x, h + 0.02, e.z, 0.72, 0.16, 0.72);   // 台石
      block.put(k * 2, e.x, h - 0.2, e.z, 0.72, 0.92, 0.72, ry); block.put(k * 2 + 1, e.x, y + 1.34, e.z, 0.98, 0.2, 0.98, ry);
      for (const [j, [a, b]] of [[-1, -1], [-1, 1], [1, -1], [1, 1]].entries()) iron.put(all * 5 + i + j, e.x + a * 0.27, y + 1.02, e.z + b * 0.27, 0.07, 0.66, 0.07);
      iron.put(all * 5 + i + 4, e.x, y + 0.71, e.z, 0.7, 0.05, 0.7, ry); iron.put(all * 5 + i + 5, e.x + ux * 0.36, y + BEAM, e.z + uz * 0.36, 0.3, 0.3, 0.14, ry);
      const mark = dotted ? ['丸', '四角'][k] : p.co ? '点' + (k + 1) : null; if (mark) {
        const tone = k < st.lamps.length ? HUE[k] : color.copy(HUE[k]).multiplyScalar(0.8); ink.put(m + 1, mark, e.x, y + 1.56, e.z, 0.62, 0, tone, true);
          for (const [j, w] of [[0, 0], [1, Math.PI]]) ink.put(m + 2 + j, mark, e.x + Math.sin(w) * 0.45,
          y + 0.42, e.z + Math.cos(w) * 0.45, 0.42, w, tone);
      }
      let art = null; if (p.co) {                                                     // 灯りの前の、丸目の石と、札
        const b = p.k.eyes(p, s)[k]; feet.put(all + f.beads.length + f.stands.length + k, b.x, t.H(b.x, b.z) + 0.03, b.z, 0.8, 0.14, 0.8);
          ink.put(m + 4, '丸目', b.x, t.H(b.x, b.z) + 0.115, b.z, 1.2, ry, INK.dim, true);
        art = t.picture(g, e.x - ux * 0.4, y + 0.98, e.z - uz * 0.4, 0.62, ry + Math.PI);
      }
      return { ...e, ux, uz, art, heat: 0 };
    });
    // ── 珠：台の上の氷の玉（2 つめの光の分は、角のある水晶）。床と、玉の上に印 ──
    const bead = f.beads.map((b, i) => { const e = at(b.c, b.r); feet.put(all + i, e.x, y + 0.3, e.z, 0.26, 0.56, 0.26); return { ...e, flash: 0, on: 0, born: 9 }; });
    f.stands.forEach((e, i) => { const { x, z } = at(e.c, e.r); feet.put(all + f.beads.length + i, x, y + 0.1, z, 0.5, 0.16, 0.5); });
    // 棚の i 番め：光の向きと平行に、ならべて立ててある
    const home = i => { const { x, z } = rackAt(p, st), wide = lamp[0].ux, k = (i - (all - n - 1) / 2) * 0.27;
      return { x: x + (wide ? 0 : k), z: z + (wide ? k : 0), turn: wide ? 0 : Math.PI / 2 }; };
    const mirror = Array.from({ length: all }, (_, i) => ({ cell: null, turn: null, spin: 0, goal: 0, way: null, x: 0, z: 0, hop: 0, flash: 0, ripple: 9,
      ice: i < n && fixed[i].kind === 'ice' }));
    const beam = [0, 1].map(() => ({ hot: 0, far: 0 })); let won = 0;
    // いま、どの鏡がどこにあるか：盤の物は決まった場所。自分の鏡は、立っている台を覚えて、あいた物から使う
    const settle = v => {
      const put = kind => v.mirrors.filter(m => m.kind === kind), slots = [['mine', n, n + have], ['part', n + have, all]];
      for (const [kind, a, b] of slots) {
        const l = put(kind), mine = mirror.slice(a, b); for (const m of mine) if (m.cell && !l.some(e => same(e, m.cell))) m.cell = null;
        for (const e of l) if (!mine.some(m => m.cell && same(e, m.cell))) { const m = mine.findLast(m => !m.cell); if (m) m.cell = { c: e.c, r: e.r }; }
      }
      const f = v.mirrors.filter(m => m.kind === 'ice' || m.kind === 'turn'); return mirror.map((m, i) => i < n ? f[i] : m.cell && v.mirrors.find(e => same(e, m.cell)));
    };

    return (v, q, time, dt) => {
      won = v.over ? won + dt : 0; const cam = t.view.camera?.position, now = settle(v), quick = Math.min(dt, 0.033);
      // ── 光 ──
      let used = 0, veils = 0;
      v.lights.forEach((l, k) => {
        const b = beam[k]; b.hot += ((l?.now ? 1 : 0) - b.hot) * toward(dt, l?.now ? 14 : 3); const ball = f.beads.length + lamps * 2 + k; dots.hide(ball); dots.hide(ball + 2);
          if (!l) { b.far = 0; return; }
        const { path, far, dull } = l, spot = n => { const i = Math.min(path.length - 2, Math.floor(n)), A = at(path[i][0], path[i][1]), B = at(path[i + 1][0], path[i + 1][1]),
          a = Math.min(1, n - i); return [A.x + (B.x - A.x) * a, y + BEAM, A.z + (B.z - A.z) * a]; };
        for (let i = 0; i < path.length - 1 && i < far && used < STEPS; i++) {
          const A = at(path[i][0], path[i][1]), B = at(path[i + 1][0], path[i + 1][1]), part = Math.min(1, far - i), d = path[i][1] === path[i + 1][1] ? 0 : 2,
            x = A.x + (B.x - A.x) * part / 2, z = A.z + (B.z - A.z) * part / 2, long = 2.2 * part;
          const grey = dull >= 0 && i >= dull, out = path[i + 1][0] < 0 || path[i + 1][1] < 0 || path[i + 1][0] >= v.w || path[i + 1][1] >= v.h,
            head = Math.exp((i - far) / 2.5), wave = v.over ? 0.75 + 0.45 * Math.max(0, Math.sin(time * 5 - i * 0.7)) ** 3 : 1;
          const power = b.hot * (grey ? 0.55 : 1) * (out ? 0.45 : 1) * wave * (0.75 + head * 1.3), base = grey ? GREY : HUE[k], thin = grey ? 0.035 : 0.06;
          if (b.hot > 0.05) { core.put(used, x, y + BEAM, z, d ? thin : long, thin, d ? long : thin); core.tint(used, color.copy(base).lerp(WHITE, 0.15).multiplyScalar(power));
            } else core.hide(used);
          veil(veils++, x, y + 0.062 + k * 0.004, z, long * (l.now ? 1 : 0.8), 0.62 + b.hot * 0.5, d, true,
            color.copy(base).multiplyScalar((grey ? 0.5 : 0.16) + power * 0.34));   // 石だたみにうつる光。残像は、これだけが残る（マスごとに切れ目があり、数えられる）
          const rise = v.over ? clamp((won - i * 0.03) / 0.9) : 0, high = 0.7 + rise * (2.6 + 0.5 * Math.sin(time * 1.7 + i * 0.9));
          if (b.hot > 0.05) veil(veils++, x, y + BEAM, z, long, high, d, false, color.copy(base).multiplyScalar(power * (v.over ? 0.24 - rise * 0.1 : 0.2)));
          used++; if (l.now && path[i + 1][2] && far >= i + 1 && b.far < i + 1) { const m = now.findIndex(m => m && m.c === path[i + 1][0] && m.r === path[i + 1][1]);
            if (m >= 0) mirror[m].flash = 1; }
        }
        b.far = l.now ? far : 0;
        if (l.now && !v.over && far < path.length - 1.01) { dots.put(ball, ...spot(far), 0.17); dots.tint(ball, dull >= 0 ? GREY : color.copy(HUE[k]).multiplyScalar(1.6)); }
        // 残像の上を走る粒：2 本の光の、早い・おそいをくらべられる
        const tick = !l.now && v.lights.every(Boolean) ? time * f.speed % (Math.max(...v.lights.map(l => l.late + l.far)) + 5) - l.late : -1;
          if (tick > 0 && tick < far) { const [x, , z] = spot(tick); dots.put(ball + 2, x, y + 0.16, z, 0.13); dots.tint(ball + 2, color.copy(HUE[k]).multiplyScalar(0.7)); }
      });
      for (let i = used; i < STEPS; i++) core.hide(i); for (let i = veils; i < STEPS * 2; i++) haze.setMatrixAt(i, NONE); haze.instanceMatrix.needsUpdate = true;
        if (haze.instanceColor) haze.instanceColor.needsUpdate = true;

      // ── 鏡：さわると、ばねのようにゆれて 90° 回る。光が当たると、ガラスがまたたく ──
      mirror.forEach((m, i) => {
        const e = now[i], j = i * 5, part = i >= n + have, rack = !e && home(i - n); if (part && v.gone) { feet.hide(i); for (let k = 0; k < 5; k++) iron.hide(j + k);
          core.hide(STEPS + i); shard.hide(0); return; }
        const to = e ? at(e.c, e.r) : rack, way = e ? e.way : 2, want = e ? e.way ? -Math.PI / 4 : Math.PI / 4 : rack.turn;
          if (m.turn == null) Object.assign(m, { turn: want, goal: want, way, x: to.x, z: to.z });
        if (way !== m.way) { m.goal = m.way < 2 && way < 2 ? m.goal + Math.PI / 2 : want + Math.round((m.goal - want) / Math.PI) * Math.PI; m.way = way; if (e) m.ripple = 0;
          } m.spin += ((m.goal - m.turn) * 260 - m.spin * 17) * quick; m.turn += m.spin * quick;
        const far = Math.hypot(to.x - m.x, to.z - m.z), k = toward(dt, 8); if (far > 0.02) { m.x += (to.x - m.x) * k; m.z += (to.z - m.z) * k;
          m.hop = Math.min(1.1, far * 0.35); } else { m.x = to.x; m.z = to.z; m.hop = 0; }
        m.low = (m.low ?? (e ? 0 : 1)) + ((e ? 0 : 1) - (m.low ?? 0)) * k; m.flash *= 1 - toward(dt, 5); m.ripple += dt;
        const { x, z } = m, h = y + m.hop - m.low * 0.42, a = m.turn, ux = Math.cos(a), uz = -Math.sin(a), wide = e?.moon ? 0.72 : WIDE / 2 + 0.04, tall = TALL / 2 + 0.04,
          tone = m.ice ? FROST : WHITE;
        if (i < n) feet.put(i, x, y + 0.1, z, gear ? 0.44 : 0.3, gear ? 0.12 : 0.16, gear ? 0.44 : 0.3); else feet.hide(i);
        if (gear) for (let k = 0; k < COGS; k++) { const w = a * 2 + k * Math.PI * 2 / COGS;
          iron.put(all * 5 + lamps * 6 + i * COGS + k, x + Math.sin(w) * 0.5, y + 0.12, z + Math.cos(w) * 0.5, 0.17, 0.13, 0.2, w); }   // 歯車の台
        iron.put(j, x, h + 0.3, z, 0.09, 0.4, 0.09, a); for (let k = 0; k < 5; k++) iron.tint(j + k, tone);
        if (ice && i < n) { if (m.ice) ice.put(i, x, y - 0.05, z, 1.35, 0.62, 0.62, a + 0.12 * Math.sin(i * 5)); else ice.hide(i); }
        if (e?.moon) {                                                                // 丸い鏡：左右の軸で支えた、まるいわく。おもりが下がる
          for (const k of [0, 1]) iron.put(j + 1 + k, x + ux * wide * (k ? 1 : -1), h + 0.74, z + uz * wide * (k ? 1 : -1), 0.08, 0.6, 0.08, a);
            iron.put(j + 3, x, h + 0.47, z, wide * 2, 0.08, 0.1, a); iron.put(j + 4, x, h + BEAM + 0.68, z, 0.2, 0.2, 0.2, a);
          round.put(i, x, h + BEAM, z, 1, 1, 1, a); glass.hide(i);
        } else {
          for (const k of [0, 1]) iron.put(j + 1 + k, x + ux * wide * (k ? 1 : -1), h + BEAM, z + uz * wide * (k ? 1 : -1), 0.1, TALL + 0.16, 0.12, a);
            for (const k of [0, 1]) iron.put(j + 3 + k, x, h + BEAM + tall * (k ? 1 : -1), z, WIDE + 0.18, k ? 0.1 : 0.08, k ? 0.17 : 0.12, a);
          if (part) { shard.put(0, x, h + BEAM, z, 1, 1, 1, a); shard.tint(0, color.setRGB(1.1 + m.flash * 2, 1.5 + m.flash * 2, 2.4 + m.flash * 2));
            } else { glass.put(i, x, h + BEAM, z, WIDE, TALL, 0.05, a); round && round.hide(i); }
        }
        if (!part) { const k = 1 + m.flash * 2.5; (e?.moon ? round : glass).tint(i, m.ice ? color.setRGB(k * 0.8, k * 0.98, k * 1.15) : color.setRGB(k, k, k)); }
        // わくの上の、うすく光る線：夜も、真上からも、向きが読める。自分の鏡は白く、かけらは青い
        core.put(STEPS + i, x, h + BEAM + (e?.moon ? 0.73 : tall + 0.055), z, e?.moon ? 0.7 : WIDE + 0.1, 0.02, i < n ? 0.07 : 0.11, a);
          core.tint(STEPS + i, color.copy(part ? HUE[1] : i < n ? INK.dim : WHITE).multiplyScalar((part ? 0.45 : i < n ? 0.55 : 1.5) + m.flash * 2));
        const r = m.ripple / 0.45; if (r < 1) { rings.put(i, x, y + 0.07, z, 0.7 + r * 1.1); rings.tint(i, color.copy(INK.cold).multiplyScalar(1 - r * 0.5));
          } else rings.hide(i);
        if (moon && i < n) for (let k = 0; k < SPUN; k++) { const o = all + f.beads.length + i * SPUN + k;
          if (e.spun.length > k) { rings.put(o, x, y + 0.05, z, 0.8 + k * 0.22); rings.tint(o, color.copy(HUE[e.spun[k]]).multiplyScalar(0.4)); } else rings.hide(o); }   // 足もとの、回った跡：通った光の色
      });

      // ── 珠 ──
      v.beads.forEach((b, i) => {
        const e = bead[i], on = b.lit.length, wait = b.half ? 0.35 + 0.3 * Math.sin(time * 26) : 0; if (on > e.on) { e.flash = 1; e.born = 0; } e.on = on;
          e.flash *= 1 - toward(dt, 3.2); e.born += dt;
        const twin = b.name === 'T', k = b.lit.at(-1) ?? (square(b.name) ? 1 : 0), size = ORB * (twin ? 1.12 : 1) * (1 + e.flash * 0.18), body = square(b.name) ? gems : orbs,
          hue = twin ? INK.pair : HUE[k];
        const lift = v.over ? 0.12 + 0.06 * Math.sin(time * 1.6 + i) : 0; body.put(i, e.x + wait * 0.05, y + BEAM + lift, e.z, size, size, size, time * (on ? 0.9 : 0.12) + i);
          (body === orbs ? gems : orbs) && (body === orbs ? gems : orbs).hide(i);
        body.tint(i, on ? color.copy(hue).multiplyScalar(3 + e.flash * 4).addScalar(1) : wait ? color.copy(hue).multiplyScalar(2 * wait).addScalar(1) : color.setRGB(0.9, 1,
          1.15));
        if (on || wait) { dots.put(i, e.x, y + BEAM + lift - (on ? 0 : size * 0.35), e.z, size * 1.03, size * (on ? 1.03 : 0.68), size * 1.03);
          dots.tint(i, color.copy(hue).multiplyScalar(on ? 0.4 + e.flash * 1.6 : wait)); } else dots.hide(i);   // 半分だけともった時は、下の半分が光る
        const c = on ? hue : wait ? color.copy(hue).multiplyScalar(0.6 + wait * 3) : p.co ? twin ? INK.pair : INK.cold : color.copy(HUE[square(b.name) ? 1 : 0]).multiplyScalar(0.42).addScalar(0.18); ink.put(i * 2, square(b.name) ? '四角' : '丸', e.x, y + 0.066, e.z, square(b.name) ? 1.85 : 1.95, 0, c, true);
        // 印は、玉の手前に、いつも見る人のほうを向いて浮かぶ（見はらしで真上から見ても読める）
        ink.put(i * 2 + 1, sign(b.name), e.x, y + BEAM + lift, e.z, 1.02, 0, on ? INK.dark : color.copy(INK.dim).multiplyScalar(1.7));
        if (cam) { V.set(e.x, y + BEAM + lift, e.z); Z.copy(cam).sub(V).normalize(); ink.setMatrixAt(i * 2 + 1, M.compose(V.addScaledVector(Z, size * 1.2),
          t.view.camera.quaternion, Z.setScalar(1.02))); ink.instanceMatrix.needsUpdate = true; }
        const r = e.born / 0.7; if (r < 1) { rings.put(all + i, e.x, y + 0.1 + r * (2 - r) * 1.5, e.z, 0.9 + r * 0.7, 1 - r); rings.tint(all + i, hue);
          } else rings.hide(all + i);
      });
      // ── 台・灯ろう ──
      v.stands.forEach((e, i) => { const { x, z } = at(e.c, e.r), k = f.beads.length * 2 + i, o = all + f.beads.length + n * SPUN + i,
        shy = v.stuck === i ? Math.sin(time * 46) * 0.06 : 0;
        feet.put(all + f.beads.length + i, x + shy, y + 0.1, z, 0.5, 0.16, 0.5); if (e.set) { ink.hide(k); rings.hide(o); return; }
        ink.put(k, '棒', x + shy, y + 0.19, z, 0.95, -Math.PI / 4, shy ? INK.warm : WHITE, true); rings.put(o, x + shy, y + 0.19, z, 0.86);
          rings.tint(o, color.copy(WHITE).multiplyScalar(0.75)); });
      // 手に火のある人：立っているマスの、光が出るほうに、矢
      const way = ink.size - 1; if (v.hand?.length && q.me) { const d = heading(q.me.ry), { x, z } = at(...v.hand);
        ink.put(way, '矢', x - STEP[d][0] * 1.05, y + 0.08, z - STEP[d][1] * 1.05, 1.05, d < 2 ? d ? Math.PI / 2 : -Math.PI / 2 : d === 2 ? 0 : Math.PI, HUE[0], true); } else ink.hide(way);
      // 二人の珠の足もとの点：先に着いた光が、何マスぶん早かったか（先の光の色）
      twins.forEach((b, j) => { const { gap } = v.beads[b], e = bead[b]; for (let k = 0; k < GAP; k++) { const i = f.beads.length + lamps * 2 + 4 + j * GAP + k,
        w = Math.PI + (k - (GAP - 1) / 2) * 0.33;
        if (gap && k < gap.n) { dots.put(i, e.x + Math.sin(w) * 1.02, y + 0.13, e.z + Math.cos(w) * 1.02, 0.14); dots.tint(i, color.copy(HUE[gap.k]).multiplyScalar(1.3));
          } else dots.hide(i); } });
      lamp.forEach((e, k) => {
        const one = v.fire != null, m = f.beads.length * 2 + f.stands.length + k * 6 + 1;
        if (one) { if (k === v.fire) ink.put(m, '炎', e.x, y + (e.hand ? 1.5 : 1.56), e.z, 0.95, 0, HUE[0], true); else ink.hide(m); }   // 真上からも、火のある所が分かる
        const empty = one ? k !== v.fire : k >= st.lamps.length, shy = v.stuck === -2 && empty ? Math.sin(time * 46) * 0.05 : 0, out = e.hand ? 0.46 : 0;   // out：火は、石の子の手の上
        if (!empty && e.empty) e.heat = 2.4; e.empty = empty;                         // 火が移って来た
        if (empty) { e.heat = 0; for (let j = 0; j < 2; j++) dots.hide(f.beads.length + k * 2 + j);
          if (!e.hand) block.put(k * 2 + 1, e.x + shy, y + 1.34, e.z, 0.98, 0.2, 0.98, Math.atan2(e.ux, e.uz)); return; }
        const l = v.lights[one ? 0 : k], hue = HUE[one ? 0 : k], on = l?.now || v.done[k] ? 1 : 0, i = f.beads.length + k * 2; e.heat += (on - e.heat) * toward(dt, on ? 16 : 2.5);
          const w = (one ? 0.8 : 0.32) + 0.05 * Math.sin(time * 7 + k * 2) * Math.sin(time * 3.1) + e.heat * 0.9;
        dots.put(i, e.x + e.ux * out, y + BEAM - (out ? 0.12 : 0.03), e.z + e.uz * out, 0.17 + e.heat * 0.06, 0.24 + e.heat * 0.05, 0.17 + e.heat * 0.06); dots.tint(i, color.copy(hue).multiplyScalar(w));
        dots.put(i + 1, e.x + e.ux * 0.42, y + BEAM, e.z + e.uz * 0.42, 0.1 + e.heat * 0.05); dots.tint(i + 1, color.copy(hue).multiplyScalar(0.25 + e.heat * 1.4));
        if (e.hand) dots.hide(i + 1); if (e.art) { if (v.cards[k]?.length && !v.over) e.art.draw(JSON.stringify(v.cards[k]), (c, w) => list(c, v.cards[k], w, k, w * 0.5, 1.5)); else e.art.visible = false; }
      });
    };
  },
  // 灯りの前で見る絵：上に札（通る順）、下に庭の図と、自分の灯りの光。北が上
  sketch: (c, v, w, key) => {
    const k = EYES.indexOf(key), a = w * 0.76 / (Math.max(v.w, v.h) + 1.3), x0 = w / 2 - (v.w - 1) / 2 * a, y0 = w * 0.61 - (v.h - 1) / 2 * a, X = c => x0 + c * a,
      Y = r => y0 + r * a, tint = ['#ffc76b', '#8fc4ff'];
    if (v.cards[k]?.length) list(c, v.cards[k], w, k, w * 0.12, 1); else if (v.cards[k]) icon(c, '二人', w / 2, w * 0.12, w * 0.15, 'rgba(205,218,242,0.35)');
      c.lineCap = 'round'; for (let r = 0; r < v.h; r++) for (let i = 0; i < v.w;
      i++) { c.fillStyle = 'rgba(150,175,215,0.13)'; c.fillRect(X(i) - a * 0.46, Y(r) - a * 0.46, a * 0.92, a * 0.92); }
    const l = v.lights[k]; if (l) for (let i = 0; i < l.path.length - 1 && i < l.far; i++) {
      const [p, q] = [l.path[i], l.path[i + 1]], m = Math.min(1, l.far - i); c.strokeStyle = l.dull >= 0 && i >= l.dull ? 'rgba(150,165,190,0.75)' : tint[k];
        c.globalAlpha = l.now ? 1 : 0.6; c.lineWidth = w * (l.now ? 0.016 : 0.01);
      c.beginPath(); c.moveTo(X(p[0]), Y(p[1])); c.lineTo(X(p[0] + (q[0] - p[0]) * m), Y(p[1] + (q[1] - p[1]) * m)); c.stroke(); c.globalAlpha = 1;
    }
    for (const m of v.mirrors) {
      const e = a * 0.3, s = m.way ? 1 : -1; c.strokeStyle = '#f2f7ff'; c.lineWidth = w * 0.014; c.beginPath(); c.moveTo(X(m.c) - e, Y(m.r) - e * s);
        c.lineTo(X(m.c) + e, Y(m.r) + e * s); c.stroke();
      if (m.moon) { c.lineWidth = w * 0.006; c.beginPath(); c.arc(X(m.c), Y(m.r), a * 0.4, 0, 7); c.stroke(); }
    }
    for (const b of v.beads) icon(c, sign(b.name), X(b.c), Y(b.r), a * 0.74, b.lit.includes(k) ? tint[k] : b.name === 'T' ? '#e3b8ff' : '#cfe0ff');
      v.lamps.forEach(([x, r, d], i) => icon(c, '上', X(x), Y(r), a * 0.6, i === k ? tint[k] : 'rgba(170,190,220,0.5)', [Math.PI / 2, -Math.PI / 2, 0, Math.PI][d]));
  },
};
// 札：灯り k の光が通る順。左から右へ
function list(c, names, w, k, y, big) {
  const n = names.length, a = Math.min(w * 0.17 * big, w * 0.92 / (n * 1.42 - 0.42)), x0 = w / 2 - (n - 1) * a * 0.71;
  names.forEach((name, i) => { icon(c, name, x0 + i * a * 1.42, y, a, k ? '#a9d2ff' : '#ffd48a');
    if (i) icon(c, '上', x0 + (i - 0.5) * a * 1.42, y, a * 0.3, 'rgba(220,232,250,0.75)', Math.PI / 2); });
}
