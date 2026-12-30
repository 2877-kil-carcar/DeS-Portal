/* もふもふ冒険 2 の道具・手に持つ物・たき火・かざりの見た目。規則は adventure2-things.js。
   ねむっている部品：氷づけ＝青い氷の中（火に近いと、とけて、しずくが落ちる）／だまっている＝灰色の記号と、鉄の輪（鐘に近いと、ふるえる）／
   曇っている＝白いもや（高い所ほど、うすい）。どれも、雪にかたむいて、うずまっている。起きた部品は、記号が光って、雪から少し浮く */
import { FIRES } from './adventure2-world.js?v=5.00';
import { LOGS } from './adventure2-list.js?v=5.00';
import { ITEM, MELT, logTip } from './adventure2-things.js?v=5.00';
import { lit } from './adventure2-scene.js?v=5.00';
import { ICONS } from './adventure2-parts.js?v=5.00';

const FAR = 190, SHOW = 1.7;                                                          // 描く長さ（m）／目ざめ・出てきた・はまった時の光が続く秒
const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
export function makeThingLook(t) {
  const { THREE, H, view, INK, mat, form, geo, mesh, many, signs, TAU } = t, scene = view.scene, toys = new Map(), items = [];
  const lathe = (key, pts, n) => geo(key, () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n));
  const pillar = (g, x, z, wide, tall, ry) => {
    const m = mesh(g, form.block, mat.stone, x, H(x, z) - 0.15, z); m.scale.set(wide, tall + 0.15, wide * 0.8); m.rotation.y = ry;
  };
  const face = (g, name, x, y, z, size, ry, deep) => {
    const s = signs(g, 1), put = c => s.put(0, name, x + Math.sin(ry) * deep, y, z + Math.cos(ry) * deep, size, ry, c); put(INK.dim); return put;
  };
  // 足あと：点の列に沿って、左右交互に置く
  const track = path => {
    const at = []; let side = 1, left = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
      for (; left < d; left += 0.62) {
        const k = left / d; at.push([a.x + (b.x - a.x) * k + Math.cos(ry) * 0.12 * side, a.z + (b.z - a.z) * k - Math.sin(ry) * 0.12 * side, ry]);
        side = -side;
      }
      left -= d;
    }
    return at;
  };

  // かざり：形を作って、「毎コマの合わせ方」を返す
  const TOY = {
    bell: (d, g) => {
      const r = new THREE.Group(); r.position.set(d.x, H(d.x, d.z), d.z); r.rotation.y = d.ry; g.add(r);
      for (const s of [-1, 1]) mesh(r, geo('bpost', () => new THREE.BoxGeometry(0.16, 2.2, 0.16)), mat.wood, s * 0.8, 1.05, 0);
      mesh(r, geo('bbar', () => new THREE.BoxGeometry(2, 0.16, 0.2)), mat.wood, 0, 2.15, 0);
      const b = new THREE.Group(); b.position.y = 2.05; r.add(b);
      mesh(
        b, lathe('bell', [[0.02, 0], [0.16, -0.03], [0.22, -0.16], [0.26, -0.42], [0.37, -0.62], [0.33, -0.62], [0.23, -0.42], [0.19, -0.18], [0.1, -0.08], [0, -0.07]], 24),
        mat.metal, 0, -0.05, 0
      );
      mesh(b, form.lump, mat.coal, 0, -0.62, 0).scale.setScalar(0.07);
      return s => { b.rotation.x = s.t < 5 ? Math.sin(s.t * 7) * 0.6 * Math.exp(-s.t * 0.7) : 0; };
    },
    totem: (d, g) => {
      const r = new THREE.Group(); r.position.set(d.x, H(d.x, d.z) - 0.1, d.z); r.rotation.y = d.ry; g.add(r);
      mesh(r, form.block, mat.stone, 0, 0, 0).scale.set(0.95, 2.3, 0.8); const e = signs(g, 2); r.add(e); e.frustumCulled = false;
      const glint = many(g, form.lump, mat.cold, 9, false);                            // 夜：見ている方へ、雪の上に光の点がならぶ
      return (s, time, dt, me) => {
        if (s.see) {
          const a = Math.atan2(s.see.x - d.x, s.see.z - d.z) - r.rotation.y;
          r.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 0.9));
        }
        const night = s.see && s.see !== me, c = night ? INK.cold : s.see ? INK.hot : INK.dim;
        for (let i = 0; i < 9; i++) {
          const l = 1.3 + i * 0.75, x = d.x + Math.sin(r.rotation.y) * l, z = d.z + Math.cos(r.rotation.y) * l, k = 0.6 + 0.4 * Math.sin(time * 2 - i * 0.7);
          if (night) glint.put(i, x, H(x, z) + 0.05, z, 0.075 * k * (1.1 - i * 0.07)); else glint.hide(i);
        } e.put(0, '目', -0.2, 1.75, 0.41, 0.34, 0, c); e.put(1, '目', 0.2, 1.75, 0.41, 0.34, 0, c);
      };
    },
    lamp: (d, g) => {
      pillar(g, d.x, d.z, 0.9, 1.3, d.ry); const put = face(g, ICONS[d.seed], d.x, H(d.x, d.z) + 0.85, d.z, 0.6, d.ry, 0.41);
      return s => put(s.on ? INK.hot : INK.dim);
    },
    plate: (d, g) => {
      const y = H(d.x, d.z); mesh(g, form.disc, mat.stone, d.x, y + 0.01, d.z).scale.set(1.15, 0.14, 1.15);
      const m = mesh(g, form.hoop(0.99), mat.cold, d.x, y + 0.1, d.z, false); return s => { m.material = s.on ? mat.warm : mat.cold; };
    },
    prints: (d, g) => { t.prints(g, track(d.path)); return () => {}; },
    slab: (d, g) => {
      const m = mesh(g, form.block, mat.stone, d.x, H(d.x, d.z) - 0.2, d.z); m.scale.set(1.9, 3, 0.7); m.rotation.y = d.ry;
      face(g, '炎', d.x, H(d.x, d.z) + 1.6, d.z, 1.1, d.ry, 0.42); return () => {};   // 地図のしるしと同じ炎。字をほると、島の名まえ（63）の手がかりに見えてしまう
    },
  };

  const BAND = { bell: 2.62, lamp: 1.72, slab: 3.25 };                                // 帯を浮かべる高さ（m）
  const band = (c, d) => {
    c.band = d.band; c.ribbon ||= signs(c.g, 14);
    for (let i = 0; i < 7; i++) for (const [k, ry] of [d.ry, d.ry + Math.PI].entries()) {
      const n = d.band?.[i], u = (i - ((d.band?.length || 0) - 1) / 2) * 0.46;
      if (n) c.ribbon.put(i * 2 + k, n, d.x + Math.cos(ry) * u, H(d.x, d.z) + BAND[d.kind], d.z - Math.sin(ry) * u, 0.55, ry, INK.warm);
      else c.ribbon.hide(i * 2 + k);
    }
  };

  // 持ち運ぶ道具：ランタン・スコップ。b に入れる
  const TOOL = {
    lantern: b => {
      for (const [r, y] of [[0.13, 0.03], [0.12, 0.36]]) mesh(b, form.disc, mat.metal, 0, y, 0).scale.set(r, 0.05, r);
      for (let i = 0; i < 4; i++) mesh(
        b, geo('bar', () => new THREE.BoxGeometry(0.02, 0.32, 0.02)), mat.metal, Math.sin(i * TAU / 4) * 0.12, 0.2, Math.cos(i * TAU / 4) * 0.12, false
      );
      mesh(b, form.lump, mat.warm, 0, 0.19, 0, false).scale.set(0.07, 0.1, 0.07);
      mesh(b, geo('ring', () => new THREE.TorusGeometry(0.09, 0.012, 8, 32)), mat.metal, 0, 0.47, 0, false);
    },
    shovel: b => {
      mesh(b, geo('shaft', () => new THREE.CylinderGeometry(0.022, 0.022, 1, 8)), mat.wood, 0, 0.62, 0);
      mesh(b, geo('grip', () => new THREE.BoxGeometry(0.2, 0.04, 0.04)), mat.wood, 0, 1.12, 0);
      mesh(b, geo('head', () => new THREE.BoxGeometry(0.24, 0.32, 0.03)), mat.slate, 0, 0.1, 0);
    }
  };
  // 部品：番号 → [形, 材質, 幅, 高さ, 奥ゆき]。どの台の物かは、形でなく記号で見分ける（表と裏に同じ記号）
  const orb = geo('orb', () => new THREE.SphereGeometry(0.5, 28, 20).translate(0, 0.5, 0)),
    drum = geo('drum', () => new THREE.CylinderGeometry(0.46, 0.5, 1, 28).translate(0, 0.5, 0)), spike = geo('spike', () => new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0));
  const PART = {
    6: [form.block, mat.glass, 0.44, 0.56, 0.12], 7: [form.block, mat.slate, 0.5, 0.5, 0.15], 8: [orb, mat.stone, 0.46, 0.5, 0.42], 9: [drum, mat.metal, 0.4, 0.52, 0.34],
    10: [orb, mat.slate, 0.48, 0.48, 0.44], 11: [form.block, mat.stone, 0.36, 0.62, 0.32], 12: [form.block, mat.snow, 0.48, 0.6, 0.12],
    13: [orb, mat.gold, 0.46, 0.46, 0.46], 14: [orb, mat.coal, 0.48, 0.48, 0.48], 15: [drum, mat.stone, 0.46, 0.44, 0.44]
  };
  const iceMat = lit(new THREE.MeshStandardMaterial({ color: 0x8fcbe6, roughness: 0.07, transparent: true, opacity: 0.5, depthWrite: false }));
  let puff = null;                                                                     // もや：ふちのぼけた丸い絵
  const mist = () => {
    if (puff) return puff; const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), l = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    [[0, 0.9], [0.5, 0.45], [1, 0]].forEach(([at, a]) => l.addColorStop(at, `rgba(255,255,255,${a})`));
    x.fillStyle = l; x.fillRect(0, 0, 64, 64); return puff = new THREE.CanvasTexture(c);
  };
  /* ねむりの見た目 { on(k, time, night)：ねむっている間（k は気配 0〜1）, off(k, time, night)：さめていく間（k 0〜1）, hide() }。b に入れる */
  const VEIL = {
    ice: (g, b, it, [, , wide, tall]) => {
      const shell = mesh(b, form.block, iceMat, 0, -0.05, 0, false), bits = many(g, spike, iceMat, 9, false), wet = many(g, form.lump, mat.glass, 4, false);
      b.add(bits, wet); shell.renderOrder = bits.renderOrder = 1;
      return {
        on(k, time) {
          const m = 1 - 0.3 * clamp(it.melt / MELT), r = (wide / 2 + 0.12) * m; shell.visible = bits.visible = true; wet.visible = k > 0;
          shell.scale.set((wide + 0.24) * m, (tall + 0.2) * (0.8 + 0.2 * m), (wide + 0.16) * m);
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4; bits.put(i, Math.sin(a) * r, -0.06, Math.cos(a) * r, 0.055 + i % 3 * 0.02, (0.13 + i * 5 % 7 * 0.035) * m, 0.06, a);
          }
          for (let i = 0; i < 4 && k > 0; i++) {                                      // しずく：火に近いほど、しきりに落ちる
            const f = (time * (0.5 + 1.3 * k) + i * 0.29) % 1, a = i * 1.9 + 0.6;
            wet.put(i, Math.sin(a) * r, tall * 0.7 * (1 - f * f) - 0.02, Math.cos(a) * r, 0.016, 0.028, 0.016);
          }
        },
        off(k) {                                                                       // われて、とびちる
          shell.visible = wet.visible = false;
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4, r = wide / 2 + 0.1 + k * (0.7 + i % 3 * 0.25), l = 1 - k * 0.6;
            bits.put(i, Math.sin(a) * r, tall * (0.2 + i % 4 * 0.22) + k * 1.3 - k * k * 2.1, Math.cos(a) * r, 0.07 * l, 0.2 * l, 0.06, a + k * 5);
          }
        },
        hide() { shell.visible = bits.visible = wet.visible = false; }
      };
    },
    mute: (g, b, it, [, , wide, tall]) => {
      const straps = [0.28, -0.28].map(a => { const m = mesh(b, form.hoop(1, 0.09), mat.coal, 0, tall / 2, 0); m.userData.lean = Math.PI / 2 + a; return m; });
      return {
        on() { for (const m of straps) { m.visible = true; m.material = mat.coal; m.rotation.x = m.userData.lean; m.scale.set(wide * 0.54, wide * 0.5, tall * 0.54); } },
        off(k) {                                                                       // 輪が外れて、鐘の音のように広がる
          const e = ease(k); straps.forEach((m, i) => {
            const r = wide * 0.54 + e * (1.1 + i * 0.5); m.material = mat.warm; m.rotation.x = m.userData.lean * (1 - Math.min(1, e * 2)); m.scale.set(r, 0.25 * (1 - k), r);
          });
        },
        hide() { for (const m of straps) m.visible = false; }
      };
    },
    fog: (g, b, it, [shape_, , wide, tall, deep]) => {
      const m = new THREE.SpriteMaterial({ map: mist(), transparent: true, depthWrite: false });
      const film = lit(new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 1, transparent: true, depthWrite: false }));
      const skin = mesh(b, shape_, film, 0, -0.01, 0, false); skin.scale.set(wide * 1.06, tall * 1.05, deep * 1.06); g.userData.trash.push(() => { m.dispose(); film.dispose(); });
      const puffs = Array.from({ length: 7 }, () => { const s = new THREE.Sprite(m); s.renderOrder = 4; b.add(s); return s; });
      const put = (time, night, out, thick) => {
        skin.visible = true; film.opacity = thick * 0.96; m.opacity = thick; m.color.setRGB(0.92 - 0.87 * night, 0.93 - 0.85 * night, 0.96 - 0.78 * night);
        puffs.forEach((s, i) => {                                                      // 物の外がわをまわす（近いと、物がもやの板をつきぬけて見える）
          const a = i * 0.9 + time * (0.35 + i % 3 * 0.12), r = 0.44 + out; s.visible = true; s.scale.setScalar(0.46 + i % 3 * 0.1 + out * 0.4);
          s.position.set(Math.sin(a) * r, tall * (0.25 + i % 4 * 0.2) + Math.sin(time + i) * 0.03, Math.cos(a) * r);
        });
      };
      return {
        on: (k, time, night) => put(time, night, 0, 0.95 - 0.72 * k), off: (k, time, night) => put(time, night, k * 1.3, 0.23 * (1 - k)),
        hide() { skin.visible = false; for (const s of puffs) s.visible = false; }
      };
    }
  };
  // 1 つ分の見た目：{ g 場所, b かたむき・はねる動き, mark(色), veils ねむり, joy(秒) よろこびの光 }
  const shape = it => {
    const g = t.group(it.x, it.z, 9999), b = new THREE.Group(), c = { g, b, veils: {} }; g.add(b); if (TOOL[it.kind]) { TOOL[it.kind](b); return c; }
    const own = PART[it.i], [f, m, wide, tall, deep] = own, s = signs(g, 2), out = deep / 2 + (f === form.block ? 0.02 : 0.005);
    mesh(b, f, m, 0, 0, 0).scale.set(wide, tall, deep); b.add(s);
    c.mark = v => [0, Math.PI].forEach((ry, i) => s.put(i, it.mark, 0, tall / 2, i ? -out : out, wide * 0.7, ry, v));
    for (const how of it.sleep || []) c.veils[how] = VEIL[how](g, b, it, own);
    const halo = mesh(g, form.hoop(1, 0.02), mat.warm, 0, 0.06, 0, false), dust = many(g, form.lump, mat.warm, 12, false);
    c.joy = sec => {
      const k = sec / SHOW; halo.visible = dust.visible = k < 1; if (k >= 1) return; const r = 0.25 + ease(k * 1.3) * 1.2; halo.scale.set(r, 1 - k, r);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + k * 2, l = 0.3 + i % 4 * 0.12; dust.put(i, Math.sin(a) * l, 0.1 + ease(k) * (0.7 + i % 5 * 0.22), Math.cos(a) * l, 0.028 * (1 - k));
      }
    };
    return c;
  };
  const fires = FIRES.map(f => {
    const m = view.flame(1); m.position.set(f.x, H(f.x, f.z), f.z); return m;
  } ), all = t.group(0, 0, 9999), logs = many(all, geo('log', () => new THREE.CylinderGeometry(0.2, 0.22, 1.5, 12).rotateZ(Math.PI / 2)), mat.wood,
    LOGS.length);
  LOGS.forEach((l, i) => logs.put(i, l.x, H(l.x, l.z) + 0.17, l.z, 1, 1, 1, l.ry));
  // 丸太のまん中に、休む印（月）。湖の言葉のあとは、はしに、道具をよぶ印（スコップ）
  const carve = signs(all, LOGS.length * 2), carved = w2 => LOGS.forEach((l, i) => {
    const y = H(l.x, l.z) + 0.405, e = logTip(l); carve.put(i * 2, '月', l.x, y, l.z, 0.25, l.ry, INK.dim, true);
    if (w2) carve.put(i * 2 + 1, 'スコップ', e.x, y, e.z, 0.25, l.ry, INK.warm, true);
  });
  const hands = Array.from({ length: 4 }, () => {
    const s = mesh(all, geo('stick', () => new THREE.CylinderGeometry(0.028, 0.02, 0.5, 8)), mat.wood, 0, 0, 0),
      r = mesh(all, form.ball, mat.stone, 0, 0, 0);
    s.visible = r.visible = false; r.scale.set(0.3, 0.26, 0.3); return { s, f: view.flame(0.34), r };
  });

  /* people：自分と仲間の手もと [{ x, y, z, ry, torch: 火ののこりの割合（なければ 0）, load: 持っている物の番号, mine }]／lights へ、明かりの候補を足す。build(d)：いま新しい物を作ってよければ true */
  function sync(q, me, time, dt, people, lights, build) {
    const d2 = p => Math.hypot(p.x - me.x, p.z - me.z);
    q.toys.forEach((d, i) => {
      const near = d2(d) < FAR; let c = toys.get(i);
      if (near && !c && build()) { const g = t.group(d.x, d.z, 45); toys.set(i, c = { g, fit: TOY[d.kind](d, g) }); }
      if (c && (c.g.visible = near)) { c.fit(d, time, dt, me); if ((c.band || null) !== d.band) band(c, d); }
    });
    fires.forEach((m, i) => {
      m.visible = q.flags.has('f' + i) && d2(FIRES[i]) < 320;
      if (m.visible) lights.push({ x: FIRES[i].x, y: m.position.y + 0.9, z: FIRES[i].z, fire: true, power: 24, d: d2(FIRES[i]) });
    });
    const held = new Map(); hands.forEach(({ s, f, r }, i) => {
      const h = people[i]; s.visible = f.visible = !!h?.torch; r.visible = !!h && h.load > 0 && h.load < ITEM; if (!h) return;
      if (h.torch) {
        s.position.set(h.x, h.y + 0.12, h.z); f.position.set(h.x, h.y + 0.3, h.z); f.scale.setScalar(0.34 * (0.45 + 0.55 * h.torch));
        lights.push({ x: h.x, y: h.y + 0.5, z: h.z, power: 15, d: h.mine ? -2 : d2(h) });
      }
      if (h.load >= ITEM) held.set(h.load - ITEM, h); else if (h.load) r.position.set(h.x + Math.sin(h.ry) * 0.12, h.y - 0.02, h.z + Math.cos(h.ry) * 0.12);
    });
    carved(q.flags.has('w2'));
    q.items.forEach((it, i) => {
      const c = items[i] ||= { spot: null, how: null, from: new THREE.Vector3(), k: 1, sec: 1, glad: 9, fade: 9 }, h = held.get(i); carry(c, it, h, q, time, dt, d2);
      if (it.kind !== 'lantern' || !c.g?.visible) return; const { x, y, z } = c.g.position;
      const far = q.flags.has('w1') ? 1.6 : 1; lights.push({ x, y: y + 0.45, z, power: 34 * far, wide: 30 * far, d: h?.mine ? -1 : d2(c.g.position) - (h ? 6 : 0) });
    });
  }
  /* 道具 1 つを、いまある所（手 h・地面・台）へ動かす。所が変わった時は、ぱっと消えずに、弧をえがいて飛ぶ（遠くからよばれた時は、空から。出てきた時は、雪の下から）。
     c：spot いまの所（'h'・'台'・'x,z'・'' ない）, from と k と sec 飛ぶ動き, glad うれしい事（出てきた・はまった・目ざめた）からの秒, how と past ねむり方, fade ねむりがさめてからの秒 */
  const DOWN = { lantern: 0.5, shovel: 0.55, part: 0.24 }, SKY = 5, beat = new THREE.Color(), frost = new THREE.Color(1.5, 1.9, 2.4), aim = new THREE.Vector3();
  function carry(c, it, h, q, time, dt, d2) {
    const { kind } = it, part = kind === 'part', set = part && (q.flags.has('k' + it.to) || q.solved(it.to)), at = set ? q.site(it.to).slot : it;
    const spot = h ? 'h' : set ? '台' : q.lies(it) ? it.x + ',' + it.z : '', how = q.asleep(it), was = c.spot; c.glad += dt; c.fade += dt;
    const ahead = part ? 0.16 : 0.06; if (h) aim.set(h.x + Math.sin(h.ry) * ahead, h.y - DOWN[kind], h.z + Math.cos(h.ry) * ahead);
    else aim.set(at.x, H(at.x, at.z) + (set ? 0.66 : 0), at.z);
    if (spot !== was) {
      c.spot = spot; if (was !== null && part && spot && (set || !was)) c.glad = 0;    // null：はじめて見た時（飛ばない・光らない）
      if (was !== null && spot && (c.g || !was)) {
        c.k = 0; c.sec = 0.8; if (!was) c.from.copy(aim).setY(aim.y - 0.7); else if (c.g.position.distanceTo(aim) > SKY) c.from.copy(aim).setY(aim.y + SKY);
        else { c.from.copy(c.g.position); c.sec = set ? 0.5 : 0.3; }
      }
    }
    if (how !== c.how) { if (c.how) { c.past = c.how; c.fade = 0; if (!how) c.glad = 0; } c.how = how; }
    if (!spot || (!h && d2(at) > FAR)) { if (c.g) c.g.visible = false; return; }
    if (!c.g) Object.assign(c, shape(it)); const { g, b } = c; g.visible = true; g.rotation.y = h ? h.ry : set ? Math.PI : it.i * 1.3;
    c.k = Math.min(1, c.k + dt / c.sec); g.position.lerpVectors(c.from, aim, ease(c.k)); g.position.y += Math.sin(c.k * Math.PI) * (set ? 0.45 : 0.15);
    if (kind === 'lantern') { b.rotation.set(h ? Math.sin(time * 3.1) * 0.08 : 0, 0, h ? Math.sin(time * 2.3) * 0.1 : 0); return; }
    if (!part) { b.rotation.set(h ? 0 : 0.18, 0, h ? 0 : 0.12); return; }
    // ねむっている物は、雪にかたむいてうずまる。起きた物は、少し浮いて、ゆっくり向きをかえる。うれしい時は、はねて 1 回まわる
    const lie = how && !h && !set ? 1 : 0, float = !how && !h && !set ? 1 : 0, glad = ease(c.glad), shiver = it.shake > 0 ? 1 : how === 'mute' ? it.stir * 0.35 : 0;
    b.position.set(
      Math.sin(time * 47) * 0.022 * shiver, Math.sin(glad * Math.PI) * 0.4 - lie * 0.1 + float * (0.07 + Math.sin(time * 1.6) * 0.03), Math.cos(time * 53) * 0.016 * shiver
    );
    b.rotation.set(-0.3 * lie, glad * TAU + float * Math.sin(time * 0.5) * 0.5, 0.22 * lie + Math.sin(time * 41) * 0.05 * shiver);
    c.mark(how === 'mute' ? INK.dark : how === 'ice' ? frost : how ? INK.dim : beat.copy(INK.hot).multiplyScalar(0.75 + 0.25 * Math.sin(time * 2.2)));
    for (const [name, v] of Object.entries(c.veils)) {
      if (name === how) v.on(it.stir, time, q.night); else if (name === c.past && c.fade < 1.1) v.off(c.fade / 1.1, time, q.night); else v.hide();
    }
    c.joy(c.glad);
  }
  const reset = () => { for (const c of toys.values()) t.free(c.g); toys.clear(); for (const c of items) if (c.g) t.free(c.g); items.length = 0; };
  return { sync, reset };
}
