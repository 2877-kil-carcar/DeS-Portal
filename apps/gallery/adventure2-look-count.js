/* もふもふ冒険 2：見える数（count）の見た目だけ。規則は adventure2-k-count.js。口の説明は tools/adv2/README.md
   石の柱（段ごとに色のちがう輪切り）・雪のふた（段の数の点）・動かない柱の鉄の輪・ふちの石と、数を立てた小さな板・切り株・鉄の棒でつながった、てこの床と、くさび・敷石の道と、数に入った人の頭の上の輪・雪けむり・月の石・四すみのたいまつ・灯りの取っ手・のこりを立てられる時の、ほのかな輪・壁の絵 */
import { S, UP, FAT, LID, STUMP, rows, cell, stones, edgeAt, lineOf, moonAt, lampAt, handleAt, LOOK_IN } from './adventure2-k-count.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';

const BAND = [[0.8, 0.92, 1.2], [1.15, 1.32, 1.55], [1.65, 1.68, 1.6], [2.2, 1.9, 1.4]];   // 1 段めから 4 段めの色（石の色にかける）
const PUFF = 14;                                                                      // 雪けむり 1 本の、まわる雪のかたまり

// 雪けむり：下から巻き上がる雪の筒。aGlow が 1 に近いほど、中の頭の灯りで明るい／uPeep のぞいている間は、うすく（うしろの柱が見えるように）
const smoke = THREE => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uPeep: { value: 0 } },
  vertexShader: `attribute float aGlow; varying vec2 vU; varying float vG; varying float vF; uniform float uTime;
    void main(){ vU=uv; vG=aGlow; float a=uv.x*6.2832; vec3 p=position; float w=1.+.07*sin(a*3.+uTime*2.6+uv.y*7.)+.05*sin(a*5.-uTime*3.4+uv.y*13.); p.xz*=w;
      vec4 m=modelViewMatrix*instanceMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*vec3(position.x,0.,position.z)); vF=abs(dot(n,normalize(m.xyz))); gl_Position=projectionMatrix*m; }`,
  fragmentShader: `varying vec2 vU; varying float vG,vF; uniform float uTime,uNight,uPeep;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
    void main(){ float x=vU.x*8.; vec2 p=vec2(x+vU.y*5.+uTime*1.5,vU.y*7.-uTime*2.2); float s=n(vec2(mod(p.x,8.),p.y))*.6+n(p*2.3)*.4;
      float r=smoothstep(.22,.8,s), a=smoothstep(1.02,.86-.2*s,vU.y)*smoothstep(-.02,.03,vU.y)*smoothstep(-.1,.4,vF+.3*r); a*=mix(1.,.3+.3*vG,uPeep);
      vec3 c=mix(mix(vec3(.10,.15,.25),vec3(.86,.91,1.),r),mix(vec3(.015,.022,.045),vec3(.10,.13,.20),r),uNight); c=mix(c+vG*vec3(2.4,1.25,.36)*(.35+.65*r),vec3(3.2,1.25,.18)*(.45+.55*r),vG*uPeep*.85); gl_FragColor=vec4(c,clamp(a,0.,1.));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`
});

export default {
  build(p, g, t, s) {
    const b = p.st[s], N = b.n * rows(b), ring = stones(b), y = t.H(p.x, p.z), col = l => t.col(...l), at = Array.from({ length: N }, (_, i) => cell(p, b, i)), mist = b.mist || [];
    const tile = t.many(g, t.form.box, t.mat.slate, N, false), drum = t.many(g, t.form.disc, t.mat.stone, N * b.n), lid = t.many(g, t.form.disc, t.mat.snow, N + (b.stump?.length || 0));
    const stone = t.many(g, t.form.disc, t.mat.slate, ring.length), moons = b.lie ? b.lie * 3 : 0, over = N + ring.length * 3 + moons + 1, ink = t.signs(g, over + (b.me == null ? 0 : ring.length * 2));
    const plate = !b.wall && ring.length && t.many(g, t.form.block, t.mat.stone, ring.length);   // 数の石の外がわに立つ、小さな板：遠くからも、数が読めるように
    const give = b.give || [], iron = give.length && t.many(g, t.form.hoop(0.6, 0.055), t.mat.metal, give.length * 2), torch = b.light == null ? [] : [0, 1, 2, 3].map(c => {
      const e = lampAt(p, b, c), h = t.H(e.x, e.z); t.mesh(g, t.form.block, t.mat.stone, e.x, h - 0.2, e.z).scale.set(0.5, 1.5, 0.5); return t.fire(g, e.x, h + 1.32, e.z, 0.5, 16);
    });
    const halo = rows(b) > 2 && t.many(g, t.form.hoop(0.62, 0.03), t.mat.warm, N + 1, false);   // のこりが決まった台と、決め石の足もと
    let wheel = null; if (b.turn) { const e = handleAt(p), h = t.H(e.x, e.z); t.mesh(g, t.form.block, t.mat.stone, e.x, h - 0.2, e.z).scale.set(0.42, 1.05, 0.42); wheel = t.mesh(g, t.form.hoop(0.34, 0.05), t.mat.metal, e.x, h + 0.93, e.z); for (const a of [0, Math.PI / 2]) { const k = t.mesh(wheel, t.form.box, t.mat.metal, 0, 0, 0); k.scale.set(0.66, 0.05, 0.06); k.rotation.y = a; } }
    const band = BAND.map(col), dim = BAND.map(l => col(l.map(v => v * 0.22))), white = col([1, 1, 1]), grey = col([0.25, 0.27, 0.32]), mix = t.col(0, 0, 0);
    const shiny = col([6, 6.6, 8.5]), pale = col([1.25, 1.6, 2.2]), gold = col([1.7, 1.12, 0.42]), red = col([1.5, 0.6, 0.3]), sun = col([4.2, 2.6, 0.9]), more = N + ring.length * 3, brown = col([1.5, 1.2, 0.85]), slab = at.map((_, i) => { const k = 1 + 0.2 * Math.sin(i * 7.3 + s * 2.1), w = 0.08 * Math.sin(i * 4.7); return col([(k + w) * 1.55, k * 1.22, (k - w) * 0.86]); });   // slab：1 まいずつ、少し色のちがう石の床（雪の青い影とまぎれないよう、あたたかい色）
    // 切り株：年輪の見える切り口。てこの床：段の少ないほうが、太い鉄の柱でせり上がる
    const wood = b.stump && t.many(g, t.form.disc, t.mat.wood, b.stump.length * 5);
    const plant = (i, k) => {
      const e = at[i], h = STUMP * UP; lid.put(N + k, e.x, y + h - 0.035, e.z, 0.76, 0.07, 0.76);
      wood.put(k * 5, e.x, y + h / 2 - 0.03, e.z, 0.7, h, 0.7); wood.tint(k * 5, col([0.8, 0.72, 0.66]));   // ふちに、雪が少し
      for (const [j, r] of [0.655, 0.6, 0.545, 0.49].entries()) { wood.put(k * 5 + 1 + j, e.x, y + h - 0.02 + j * 0.006, e.z, r, 0.03, r); wood.tint(k * 5 + 1 + j, col(j % 2 ? [1.15, 1.2, 1.2] : [2.1, 2.5, 2.9])); }
    };
    if (wood) b.stump.forEach(plant);
    const base = i => b.stump?.includes(i) ? STUMP * UP : 0, floor = b.beam && t.many(g, t.form.box, t.mat.metal, 8);
    // 2 まいの床をつなぐ鉄の棒は、台の間のすきまを通って、1 回まがる（まがり角 bend）。止められる盤では、そこに、くさびと輪
    let bend = null, wedge = null; if (floor) {
      const [u, w] = b.beam.map(i => at[i]), q = S / 2, gx = u.x + (w.x < u.x ? -q : q), gz = w.z + (u.z < w.z ? -q : q); bend = { x: gx, z: gz };
      [[u.x, u.z, gx, u.z], [gx, u.z, gx, gz], [gx, gz, w.x, gz], [w.x, gz, w.x, w.z]].forEach(([x0, z0, x1, z1], k) => floor.put(4 + k, (x0 + x1) / 2, y + 0.05, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.2, 0.15, Math.abs(z1 - z0) + 0.2));
      if (b.lock) { wedge = t.mesh(g, t.form.box, t.mat.wood, gx, y, gz); wedge.scale.set(0.34, 0.62, 0.34); wedge.rotation.set(0, Math.PI / 4, 0); }
    }
    const ringOn = wedge && t.mesh(g, t.form.hoop(0.42, 0.035), t.mat.warm, bend.x, y + 0.16, bend.z, false);   // くさびが はまっている間だけ光る輪
    // 敷石の道：それぞれの列から、まっすぐ南へ、決め石の横まで、とび石がならぶ（自分がのっている道は、明るい）。輪：石に見えている人の、頭の上に浮かぶ
    let shine = null; if (b.me != null) {
      const z0 = p.z - rows(b) * S / 2 - 0.1, n = Math.round((z0 - p.commit.z + 0.9) / 0.98), step = (z0 - p.commit.z + 0.9) / n, path = t.many(g, t.form.disc, t.mat.stone, n * 3, false), hue = [];
      for (let k = 0; k < n * 3; k++) {
        const c = k % 3, w = Math.sin(k * 5.3 + 1), x = p.x + (1 - c) * S + w * 0.07, z = z0 - (Math.floor(k / 3) + 0.5) * step; path.put(k, x, t.H(x, z), z, 0.46 + w * 0.05, 0.09, 0.4 - w * 0.03, k * 1.7); hue.push([1.25 + w * 0.15, 1.15 + w * 0.12, 1.05 + w * 0.08]);
      }
      shine = on => hue.forEach((c, k) => path.tint(k, col(c.map(v => v * (k % 3 === on ? 2 : 1)))));
    }
    const crown = b.me != null && t.many(g, t.form.hoop(0.3, 0.035), t.mat.warm, 4, false);
    let moon = null;                                                                  // 月の石
    if (b.lie) {
      const m = moonAt(p), h = t.H(m.x, m.z), wide = Math.min(4, b.lie), line = Math.ceil(b.lie / wide); t.mesh(g, t.form.block, t.mat.stone, m.x, h - 0.15, m.z).scale.set(1.35, 0.95, 0.62);
      const big = b.lie < 3 ? 0.54 : 0.29;                                            // 月 1 つの大きさ（m）
      moon = (k, c, beat) => {                                                        // k 番めの月：南と北の面、それと、上の面。beat：ふるえる大きさ
        const r = Math.floor(k / wide), n = r < line - 1 ? wide : b.lie - wide * (line - 1), x = (k % wide - (n - 1) / 2) * big, up = (line - 1) / 2 - r, size = big * (1.03 + beat), slip = beat * 0.12;
        ink.put(more + k * 3, '丸月', m.x - x + slip, h + 0.42 + up * big, m.z - 0.34, size, Math.PI, c);
        ink.put(more + k * 3 + 1, '丸月', m.x + x + slip, h + 0.42 + up * big, m.z + 0.34, size, 0, c);
        ink.put(more + k * 3 + 2, '丸月', m.x - x + slip, h + 0.84, m.z + up * 0.27, size * 0.94, 0, c, true);
      };
    }
    // 雪けむりの筒と、まわる雪・足もとの雪だまり
    const foam = mist.length && smoke(t.THREE), tube = foam && new t.THREE.CylinderGeometry(0.8, 0.56, 1, 32, 8, true).translate(0, 0.5, 0), glow = foam && new t.THREE.InstancedBufferAttribute(new Float32Array(mist.length), 1);
    const veil = foam && (tube.setAttribute('aGlow', glow), g.userData.trash.push(() => { tube.dispose(); foam.dispose(); }), t.many(g, tube, foam, mist.length, false)), puff = foam && t.many(g, t.form.lump, t.mat.snow, mist.length * (PUFF + 2), false);
    if (veil) { veil.renderOrder = 2; for (let k = 0; k < mist.length * (PUFF + 2); k++) puff.tint(k, white); }   // 色を 1 つでも付けると、ほかは黒になる
    // now：いま見えている高さ（のびる・沈むとちゅうは小数）／hot：のびきった時の光／lift：床の上がりぐあい／won：解けてからの秒／fade：雪けむりのこさ
    const now = new Array(N).fill(0), hot = new Array(N).fill(0), lift = new Array(N).fill(0); let first = true, won = 0, was = '', fade = 1, turned = 0, slack = 0, lane = null;
    // deep 夜の深さ：深いほど、床と柱を明るくする（雪との区別がつくように。てこの床は、とくに）
    return (v, q, time, dt) => {
      torch.forEach((h, c) => { h.on = v.lamp === c; h.k = v.flick ? 0.25 + 0.75 * Math.abs(Math.sin(time * 9)) : 1; });
      if (wheel) { turned += (Math.round(turned) + (v.lamp - Math.round(turned) % 4 + 4) % 4 - turned) * Math.min(1, dt * 6); wheel.rotation.y = -turned * Math.PI / 2; }
      const done = s < p.v[0] || q.over(p), dark = q.night > 0.5, deep = Math.round(Math.max(0, q.night * 2 - 1) ** 2 * 10) / 10, bright = 1 + 3 * deep, sign = JSON.stringify([v, done, dark, deep]), moving = b.beam?.some(i => lift[i] !== +(v.up === i)) || wedge && slack !== v.pin;
      if (veil) {
        foam.uniforms.uTime.value = time; foam.uniforms.uNight.value = q.night; foam.uniforms.uPeep.value = v.peep ? 1 : 0;
        fade = done ? Math.max(0, fade - dt * 1.6) : 1;
        const look = v.peep && lineOf(b, ...v.peep).filter(i => mist.includes(i));
        mist.forEach((i, k) => {
          const e = at[i], lit = v.lit.includes(i) ? 1 : 0, a = glow.array, bad = v.bad.includes('c' + i), h = (b.n * UP + 0.35) * (0.4 + 0.6 * fade);
          a[k] += (lit - a[k]) * Math.min(1, dt * 8); glow.needsUpdate = true;
          const n = look ? look.indexOf(i) : 0, thin = look && look.length > 1, off = thin ? ((look.length - 1) / 2 - n) * (look.length > 3 ? 0.78 : 0.95) : 0, [dx, dz] = v.peep ? LOOK_IN[v.peep[0]] : [0, 0], y1 = y + lift[i] * STUMP * UP;
          const wide = thin ? 0.52 : 1, x = e.x + (bad ? Math.sin(time * 42) * 0.14 : 0) + dz * off, z = e.z - dx * off;
          if (fade && n >= 0) veil.put(k, x, y1, z, wide, h, wide, time * 0.6 + k); else veil.hide(k);
          const j0 = k * (PUFF + 2), cap = 0.56 * fade * (v.peep ? 0 : 1);             // 足もとの雪だまりと、真上から見た時に中をかくす雪
          puff.put(j0 + PUFF, e.x, y1 + 0.02, e.z, 0.8, 0.16, 0.8, k);
          if (cap) puff.put(j0 + PUFF + 1, e.x, y1 + b.n * UP * 0.8, e.z, cap, 0.34, cap, time * 1.8 + k);
          else if (look && n >= 0) puff.put(j0 + PUFF + 1, x, y1 + b.n * UP + 0.5, z, 0.13); else puff.hide(j0 + PUFF + 1);
          puff.tint(j0 + PUFF + 1, look ? lit ? sun : grey : white);                   // 雪けむりの上の、灯の玉：何本光っているか、数えられるように
          for (let j = 0; j < PUFF; j++) {
            const f = (time * 0.22 + j / PUFF + k * 0.37) % 1, w = time * 2.4 + j * 2.4 + k, r = 0.62 + 0.3 * f + 0.12 * Math.sin(j * 5.1), z = 0.085 * Math.sin(f * Math.PI) * (0.6 + 0.4 * Math.sin(j * 3.3)) * fade;
            if (z > 0.004 && !look) puff.put(j0 + j, e.x + Math.cos(w) * r, y1 + 0.1 + f * (b.n * UP + 0.1), e.z + Math.sin(w) * r, z); else puff.hide(j0 + j);
          }
        });
      }
      mix.copy(white).lerp(shiny, Math.max(0, q.night * 2 - 1) ** 2); if (floor) for (let k = 0; k < 8; k++) floor.tint(k, mix);   // 夜も、上がっている床が見えるように
      if (shine && v.lane !== lane) shine(lane = v.lane);
      if (crown) for (let k = 0; k < 4; k++) { const o = v.crowd[k]; if (o) crown.put(k, o.x, t.H(o.x, o.z) + 1.72 + 0.04 * Math.sin(time * 3), o.z); else crown.hide(k); }
      if (sign === was && !v.bad.length && !moving && (!done || won > 2) && now.every((h, i) => h === (v.h[i] || 0)) && hot.every(k => !k)) return;
      was = sign; won = done ? won + dt : 0; const shake = Math.sin(time * 42) * 0.05, line = v.peep && lineOf(b, ...v.peep);
      if (wedge) { slack = first ? v.pin : Math.max(0, Math.min(1, slack + (v.pin ? dt : -dt) * 4)); wedge.position.y = y + 0.62 - slack * 0.4; wedge.rotation.x = (1 - slack) * 0.5; ringOn.visible = slack === 1; }
      if (floor) b.beam.forEach((i, k) => {
        const e = at[i], to = +(v.up === i), f = lift[i] = first ? to : to > lift[i] ? Math.min(to, lift[i] + dt * 2.2) : Math.max(to, lift[i] - dt * 3), h = f * STUMP * UP;
        floor.put(k * 2, e.x, y + h - 0.035, e.z, 1.74, 0.14, 1.74); if (f) floor.put(k * 2 + 1, e.x, y + h / 2 - 0.05, e.z, 0.8, h, 0.8); else floor.hide(k * 2 + 1);
      });
      // のぞいている列の、かくれた柱は出さない（うすくした雪けむりを通して、見えてしまわないように）
      at.forEach((e, i) => {
        const to = v.h[i] || 0, d = to - now[i]; if (first || mist.includes(i)) now[i] = to;
        else if (d) { now[i] = d > 0 ? Math.min(to, now[i] + dt * 5) : Math.max(to, now[i] - dt * 11); hot[i] = +(now[i] === to && d > 0); }
        else hot[i] = Math.max(0, hot[i] - dt * 2.2);
        const bad = v.bad.includes('c' + i), x = e.x + (bad && now[i] ? shake : 0), h = line?.includes(i) && !v.heads.includes(i) ? 0 : now[i], low = y + base(i) + lift[i] * STUMP * UP, top = low + h * UP, off = line && !line.includes(i), head = v.heads?.includes(i), wave = done && won > (e.x - p.x + e.z - p.z) * 0.02 + 0.2;
        tile.put(i, e.x, low - (b.stump?.includes(i) ? 0.72 : 0.02), e.z, b.beam?.includes(i) ? 1.42 : 1.62, 0.1 + (b.beam?.includes(i) ? 0.05 : 0), b.beam?.includes(i) ? 1.42 : 1.62);
        for (let k = 0; k < b.n; k++) {
          const f = Math.max(0, Math.min(1, h - k)), n = i * b.n + k; if (!f) { drum.hide(n); continue; }
          drum.put(n, x, low + (k + f / 2) * UP, e.z, FAT, UP * f * 0.985, FAT); drum.tint(n, off ? dim[k] : mix.copy(band[k]).multiplyScalar(line ? 0.72 ** line.indexOf(i) : bright));   // のぞいている間は、奥の柱ほど暗く
        }
        tile.tint(i, mix.copy(bad ? red : give.includes(i) ? brown : slab[i]).multiplyScalar(bright * (1 + deep * (b.beam?.includes(i) ? 4 : 1)))); const own = give.indexOf(i); if (halo) if (v.rest.includes(i)) halo.put(i, e.x, low + 0.06, e.z); else halo.hide(i);
        if (own >= 0) { iron.put(own * 2, e.x, low + 0.07, e.z, 1.02); iron.put(own * 2 + 1, x, low + h * UP * 0.5, e.z, 0.69, 1.6, 0.69); } lid.tint(i, bad ? red : wave ? gold : v.dark || off ? grey : head ? sun : line ? grey : mix.copy(white).lerp(gold, hot[i]));
        if (h) lid.put(i, x, top + LID[1] / 2, e.z, LID[0], LID[1], LID[0]); else lid.hide(i);
        if (h) ink.put(i, '点' + Math.max(1, Math.round(h)), x, top + LID[1] + 0.012, e.z, 0.95, 0, dark ? t.INK.cold : t.INK.dark, true); else ink.hide(i);
      });
      if (halo) if (v.rest.length) halo.put(N, p.commit.x, t.H(p.commit.x, p.commit.z) + 0.1, p.commit.z, 1.25, 1, 1.25); else halo.hide(N);
      // 数の合わない石は、はねる（同じ高さの柱は、横にゆれる）
      ring.forEach(([d, j], i) => {
        const e = edgeAt(p, b, d, j), name = `k${d}${j}`, bad = v.bad.includes(name), h = t.H(e.x, e.z) + (bad ? Math.abs(Math.sin(time * 11)) * 0.16 : 0), n = !v.wall && v.stones[i].n;
        const up = N + ring.length + i * 2, sign = v.liar.includes(name) ? '丸月' : String(n), c = bad ? t.INK.hot : done ? t.INK.warm : pale;
        // 道のある盤：はねる間、その石がいま数えた数が、石の上に浮かんで光る（決め石の所からも見える高さ）
        const say = v.stones[i].say; if (b.me != null) for (const k of [0, 1]) if (say != null) ink.put(over + i * 2 + k, String(say), e.x, t.H(e.x, e.z) + 2.35, e.z + (k ? 0.02 : -0.02), 1.25, k ? 0 : Math.PI, t.INK.warm); else ink.hide(over + i * 2 + k);
        stone.put(i, e.x, h + 0.03, e.z, 0.62, 0.12, 0.62); if (n) ink.put(N + i, sign, e.x, h + 0.105, e.z, 1.2, 0, c, true); else ink.hide(N + i);
        if (!n || v.peep) { ink.hide(up); ink.hide(up + 1); plate?.hide?.(i); return; }
        const [dx, dz] = LOOK_IN[d], x = e.x - dx * 0.82, z = e.z - dz * 0.82; plate.put(i, x, h - 0.12, z, 0.86, 1.04, 0.26);
        for (const k of [0, 1]) ink.put(up + k, sign, x, h + 0.46, z + (k ? 0.155 : -0.155), 0.84, k ? 0 : Math.PI, c);
      });
      if (moon) { const bad = v.bad.includes('m'); for (let k = 0; k < b.lie; k++) moon(k, bad ? t.INK.hot : done ? t.INK.warm : t.INK.cold, bad ? Math.sin(time * 26 + k) * 0.22 : 0); }
      // のぞいている間だけ、その石の数が、列の手前に浮かぶ
      const k = v.peep && !v.wall && v.stones.find(k => k.d === v.peep[0] && k.i === v.peep[1])?.n; first = false; if (!k) { ink.hide(more + moons); return; }
      const e = edgeAt(p, b, ...v.peep), [dx, dz] = LOOK_IN[v.peep[0]]; ink.put(more + moons, String(k), e.x, y + b.n * UP + 0.85, e.z, 0.9, Math.atan2(-dx, -dz), t.INK.warm);
    };
  },
  // 壁の絵。数の壁：盤のわくと、まわりの数（下が南。⟲ と ◎ の石のある側）。影の壁：明るい雪の面にうつる黒い影と、ほってある線
  sketch(c, v, w, key) {
    const ink = '#cfe3ff';
    if (v.sky) {
      const { now, line } = v.sky, a = w * 0.82 / now.length, tall = w * 0.66, up = tall * 0.92 / v.n, x0 = w * 0.09, y0 = w * 0.85, bad = v.bad.includes('s'), slip = bad ? w * 0.012 : 0;
      c.fillStyle = 'rgba(206,222,244,.92)'; c.fillRect(x0 - w * 0.03, y0 - tall - w * 0.02, w * 0.88, tall + w * 0.035);
      // 線が雪にうもれた所：壁のふちから、たれ下がる雪（影は、その上にうつる）
      c.fillStyle = '#ffffff'; (line || []).forEach((h, u) => {
        if (h == null) for (let k = 0; k < 4; k++) { const x = x0 + (u + (k + 0.5) / 4) * a, d = tall * (0.3 + 0.1 * Math.sin(u * 2.3 + k * 1.9)), r = a * 0.21; c.fillRect(x - r, y0 - tall - w * 0.02, r * 2, d); c.beginPath(); c.arc(x, y0 - tall - w * 0.02 + d, r, 0, 7); c.fill(); }
      });
      c.fillStyle = bad ? '#7a2f22' : '#18202f'; now.forEach((h, u) => { if (h) c.fillRect(x0 + u * a - 0.5 + slip, y0 - h * up, a + 1, h * up); });
      c.fillRect(x0 - w * 0.03, y0, w * 0.88, w * 0.015);
      c.strokeStyle = 'rgba(110,132,168,.75)'; c.lineWidth = w / 256; c.beginPath();   // 1 段ごと・山ごとの、うすい目もり
      for (let k = 1; k <= v.n; k++) { c.moveTo(x0, y0 - k * up); c.lineTo(x0 + now.length * a, y0 - k * up); } for (let u = 1; u < now.length; u++) { c.moveTo(x0 + u * a, y0); c.lineTo(x0 + u * a, y0 - tall * 0.95); } c.stroke();
      if (!line) return;
      c.strokeStyle = '#d9772b'; c.lineWidth = w / 50; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x0, y0);
      line.forEach((h, u) => { if (h == null) return; c[u && line[u - 1] == null ? 'moveTo' : 'lineTo'](x0 + u * a, y0 - h * up); c.lineTo(x0 + (u + 1) * a, y0 - h * up); });
      if (line.at(-1) != null) c.lineTo(x0 + line.length * a, y0);
      c.stroke();
      return;
    }
    const put = (n, x, y, size, color, sum, live) => {                                 // 数 1 つ（sum 四角つき・live 火のように光る）
      const l = [...String(n)]; if (live) { c.shadowColor = '#ff7a18'; c.shadowBlur = w * 0.05; } if (sum) icon(c, '四角', x, y, size * 1.2, color);
      l.forEach((t, k) => icon(c, t, x + (k - (l.length - 1) / 2) * size * 0.42, y, sum ? size * 0.72 : size, color)); c.shadowBlur = 0;
    };
    if (v.loose.length) { v.loose.forEach((k, i) => { const x = w * (0.5 + (i - (v.loose.length - 1) / 2) * 0.29); put(k.n, x, w * 0.33, w * 0.2, v.bad.includes('l' + i) ? '#ffb070' : '#ffffff', 1); put(k.now, x, w * 0.64, w * 0.2, '#ff9a3c', 1, 1); }); return; }
    const a = w * 0.6 / Math.max(v.n, 3), x0 = (w - a * v.n) / 2, y0 = w * 0.45 - a * v.rows / 2, eye = key === 'a' || key === 'b';
    c.strokeStyle = 'rgba(190,215,255,.45)'; c.lineWidth = w / 128; c.beginPath();
    for (let i = 0; i <= v.n; i++) { c.moveTo(x0 + i * a, y0); c.lineTo(x0 + i * a, y0 + a * v.rows); }
    for (let i = 0; i <= v.rows; i++) { c.moveTo(x0, y0 + i * a); c.lineTo(x0 + a * v.n, y0 + i * a); } c.stroke();
    if (!eye) v.h.forEach((h, i) => { const x = x0 + (i % v.n + 0.5) * a, y = y0 + (Math.floor(i / v.n) + 0.5) * a; if (h) icon(c, '点' + h, x, y, a * 0.9, ink); else if (h == null) icon(c, '雪', x, y, a * 0.6, ink); });   // 石板はないので、手帳の絵
    for (const { d, i, n, sum, live } of [...v.stones, ...v.gauge.map(k => ({ ...k, live: 1 }))]) {
      const off = w * 0.085, pair = d < 2 && v.gauge.some(k => k.d === d && k.i === i) && v.stones.some(k => k.d === d && k.i === i) ? live ? 0.1 : -0.1 : 0;   // 合わせる数の下に、いまの数
      const x = d < 2 ? d ? x0 + a * v.n + off : x0 - off : x0 + (i + 0.5) * a, y = d < 2 ? y0 + (i + 0.5) * a + pair * w : d === 2 ? y0 - off : y0 + a * v.rows + off, size = w * 0.14;
      if (!n && !live) { if (!eye) icon(c, '丸', x, y, w * 0.05, 'rgba(190,215,255,.6)'); continue; } put(n, x, y, size, v.bad.includes(`k${d}${i}`) ? '#ffb070' : live ? '#ff9a3c' : '#ffffff', sum, live);
    }
    icon(c, '決め', w / 2, w * 0.935, w * 0.085, ink); icon(c, 'はじめ', x0 - w * 0.075, w * 0.935, w * 0.085, ink);
  },
};
