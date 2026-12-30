/* もふもふ冒険 2：切れはしの合図（ring）の見た目だけ。規則は adventure2-k-ring.js。口の説明は tools/adv2/README.md
   雪をかぶった立ち石の輪。まん中の石の床に、皿と、帯をほった黒い石の板。さわった石の光が、皿へ飛ぶ。皿がうまると、本当の帯のふちに火がともる。
   へる皿の段は、皿の列が 1 本のみぞの上にあり、立った所にくつの足あとが光る。帯のわきの 3 つの火皿が、火の大きさ。皿のはずれた所には、丸いあとがのこる。丸い月の石の光は、皿の左どなりの板へ飛ぶ。
   合図の石は、すきとおった氷で、中の記号が変わり続ける。とじる輪では、使える皿が、わきに重ねてある
   青い灯りは、光のとどく所の床が青くなり、その中の石と帯の記号が変わる。2 人用は、見る石の板の上の火皿に、光った帯の数だけ火がともる */
import { icon } from './adventure2-parts.js?v=5.00';
import { lit } from './adventure2-scene.js?v=5.00';
import { NAMES, LIGHT, FIRE, STRIDE, big, place, turnOf, standAt, head as firstOf, layout, round, width } from './adventure2-k-ring.js?v=5.00';

const PI = Math.PI, clamp = v => Math.max(0, Math.min(1, v)), FLY = 0.55, SLATE = 3.7;   // FLY：光が飛ぶ秒／SLATE：石板の高さ

// 石をならべた丸い床の絵：輪ごとに、少しずつずれた敷石。目地と外のふちに、雪がたまっている
function paving(T) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 1024; c.width = c.height = N; let n = 7;
    const rnd = () => (n = n * 16807 % 2147483647) / 2147483647; g.translate(N / 2, N / 2);
  g.fillStyle = '#aab4c4'; g.beginPath(); g.arc(0, 0, N * 0.485, 0, 7); g.fill();
  for (let k = 0, r0 = 0; r0 < N * 0.48; k++) {
    const r1 = r0 + N * (0.075 + 0.012 * (k % 3)), m = Math.max(1, Math.round((r0 + r1) * PI / (N * 0.13))), turn = rnd() * 7;
    for (let i = 0; i < m; i++) {
      const a = turn + (i + 0.02) / m * PI * 2, b = turn + (i + 0.98) / m * PI * 2, v = 62 + rnd() * 26,
        edge = r1 > N * 0.47 ? N * (0.462 + rnd() * 0.02) : r1 - 5; g.fillStyle = `rgb(${v},${v + 6},${v + 17})`; g.beginPath(); g.arc(0, 0, edge, a, b);
        g.arc(0, 0, r0 + 2, b, a, true); g.closePath(); g.fill();
    } r0 = r1;
  }
  for (let i = 0; i < 5200; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * N * 0.47;
    g.fillStyle = `rgba(${rnd() > 0.5 ? '225,235,250' : '8,12,22'},${0.03 + rnd() * 0.09})`; g.beginPath();
    g.arc(Math.cos(a) * r, Math.sin(a) * r, rnd() ** 3 * 13 + 0.8, 0, 7); g.fill(); }
  for (let i = 0; i < 260; i++) { const a = rnd() * 7, r = N * (0.4 + rnd() * 0.1), s = 14 + rnd() * 34, x = Math.cos(a) * r, y = Math.sin(a) * r,
    e = g.createRadialGradient(x, y, 0, x, y, s); e.addColorStop(0, 'rgba(232,240,252,0.55)'); e.addColorStop(1, 'rgba(232,240,252,0)'); g.fillStyle = e;
    g.fillRect(x - s, y - s, s * 2, s * 2); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// 帯の板と皿の石：細かいすじと、けずれたふち（明るさだけの絵。色は tint で付ける）
function grain(T) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 256; c.width = c.height = N; let n = 5;
    const rnd = () => (n = n * 16807 % 2147483647) / 2147483647; g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '40,44,52'},${0.03 + rnd() * 0.1})`;
    g.fillRect(rnd() * N, rnd() * N, 6 + rnd() * 70, 1 + rnd() * 2.5); }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() > 0.55 ? '255,255,255' : '30,34,42'},${0.05 + rnd() * 0.12})`; g.beginPath();
    g.arc(rnd() * N, rnd() * N, rnd() ** 3 * 9 + 0.6, 0, 7); g.fill(); }
  for (let i = 0; i < 260; i++) { const a = rnd() * N, b = rnd() ** 2 * 16, [x, y] = [[a, b], [a, N - b], [b, a], [N - b, a]][i % 4];
    g.fillStyle = `rgba(235,240,250,${0.08 + rnd() * 0.3})`; g.beginPath(); g.arc(x, y, 1 + rnd() * 5, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// 青い光だまり：まん中が明るい、丸い光
function pool(T) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; const e = g.createRadialGradient(64, 64, 4, 64, 64, 63);
  e.addColorStop(0, 'rgba(150,205,255,0.75)'); e.addColorStop(0.55, 'rgba(90,160,255,0.38)'); e.addColorStop(0.93, 'rgba(70,140,255,0.24)');
  e.addColorStop(1, 'rgba(70,140,255,0)'); g.fillStyle = e; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export default {
  build(p, g, t, s) {
    const { many, mesh, mat, form, INK, H, col, THREE: T } = t, st = p.st[s], y0 = H(p.x, p.z), hill = p.r > 10, k = big(p), n = st.sym.length,
      { cell, at, dish, R } = layout(p, st),
      floor = st.strips.map((r, i) => ({ r, i })).filter(e => !e.r.on), eyes = p.eyes || [];
    if (eyes.length) g.userData.ball.radius = Math.max(...eyes.map(e => Math.hypot(e.sx - p.x, e.sz - p.z))) + 6;   // 見る石の所の物も、盤が背中がわにある時に消えないように
    const spots = st.sym.map((_, i) => ({ ...place(p, st, i), a: turnOf(p, i, n), tall: (1.8 + 0.3 * Math.sin(i * 2.4 + p.id)) * k })),
      gapAt = st.sym.indexOf(-1), cups = eyes.length ? st.strips.length : 0;
    const own = t.geo('signs-ring', () => ({ ice: lit(new T.MeshStandardMaterial({ color: 0xa8d8ee, roughness: 0.05, metalness: 0.1, transparent: true,
      opacity: 0.62, emissive: 0x2a5f86, emissiveIntensity: 0.6 })),
      deck: lit(new T.MeshStandardMaterial({ map: paving(T), roughness: 0.88, transparent: true, polygonOffset: true, polygonOffsetFactor: -1,
        polygonOffsetUnits: -1 })),
      plank: (map => lit(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.62 })))(grain(T)),
      pool: new T.MeshBasicMaterial({ map: pool(T), transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true,
        polygonOffsetFactor: -3, polygonOffsetUnits: -3 }) }));
    const F = floor.length, gone = st.feet ? Array.from({ length: st.feet }, (_, i) => 1 + 2 * i).filter(m => m < firstOf(st) || m >= firstOf(st) + 2 * st.L) : [], wicks = st.feet ? F * FIRE : 0;   // gone：皿のはずれた所の目もり／wicks：帯のわきの火皿
    const rock = many(g, form.block, mat.stone, n), cap = many(g, form.lump, mat.snow, n), bowl = many(g, form.disc, own.plank, st.L + n + cups + wicks + gone.length),
      lip = many(g, form.hoop(0.5, 0.035), mat.glow, st.L + 1 + eyes.length + (st.feet ? 4 : 0), false),
      deck = !hill && mesh(g, form.round, own.deck, p.x, y0 + 0.035, p.z), board = floor.length && many(g, form.box, own.plank, floor.length * 2 + 3),
        rim = floor.length && many(g, form.box, mat.glow, floor.length + 3, false);
    const GLOW = n * 4 + cups + 9 + wicks, glow = many(g, form.lump, mat.glow, GLOW, false),
      INKS = n * 4 + st.L + floor.reduce((m, e) => m + e.r.c.length * 2 + 2, 0) + (st.feet ? 4 : 1), ink = t.signs(g, INKS), joker = st.part && mesh(g, form.block, own.ice, 0, 0, 0),
      hole = gapAt >= 0 && !st.part && mesh(g, form.disc, mat.hole, spots[gapAt].x, y0 + 0.01, spots[gapAt].z),
        frame = st.swap && many(g, form.disc, mat.metal, 7), shine = st.swap && mesh(g, form.round, own.pool, p.x, y0, p.z, false);
    if (deck) { deck.scale.set(R + 0.35, 1, R + 0.35); deck.castShadow = false; } if (hole) hole.scale.set(0.75, 0.08, 0.75);
    if (st.loop) mesh(g, form.hoop(3.35, 0.05), mat.slate, p.x, y0 + 0.05, p.z, false); if (shine) { shine.scale.set(LIGHT, 1, LIGHT); shine.renderOrder = 1; }
    const top = y0 + (deck ? 0.04 : 0), off = INK.dark, slate = col(0.24, 0.265, 0.32), pale = col(0.9, 1.05, 1.3),
      blue = col(0.55, 1.35, 3.1), icy = col(0.42, 0.74, 1.05), { warm, hot } = INK, mix = col(0, 0, 0), shade = (a, b, u) => mix.copy(a).lerp(b, clamp(u));
    const head = p.st.some(e => e.moon) && { x: dish[0].x + 1.5, z: dish[0].z };                        // 丸い月がつく、皿の左どなりの板
    if (head) { board.put(F * 2, head.x, top + 0.09, head.z, 1.2, 0.18, 1.2); board.tint(F * 2, slate); }
    if (st.feet) {                                                                      // 皿の列の下の、1 本のみぞと、皿のはずれたあと
      board.put(F * 2, p.x, top + 0.02, p.z, (st.feet + 0.5) * STRIDE, 0.05, 0.62); board.tint(F * 2, shade(slate, off, 0.55));
      gone.forEach((m, i) => { const o = standAt(p, st, m), j = st.L + n + cups + wicks + i; bowl.put(j, o.x, top + 0.03, o.z, 0.72, 0.05, 0.72); bowl.tint(j, shade(slate, off, 0.8)); });
    }
    if (joker && p.slot) { const c = mesh(g, form.block, own.ice, p.slot.x, H(p.slot.x, p.slot.z) + 0.8, p.slot.z); c.scale.set(0.32, 0.46, 0.3); }   // 台にはめた、かけら
    // なめらかに動く値：on 石の光／flash さわった時の光／fire 帯のふちの火／pop 皿の記号の大きさ／turn 輪の皿の向き／cup 見る石の火
    const zero = m => new Array(m).fill(0), on = zero(n), flash = zero(n), fire = zero(F), wick = zero(wicks), pop = zero(st.L),
      turn = new Array(st.L).fill(null), cup = zero(cups), fly = []; let before = null, won = 0;
    return (v, q, time, dt) => {
      const ease = r => 1 - Math.exp(-dt * r), jit = Math.sin(time * 46) * 0.05, order = i => v.picks.findIndex((_, m) => v.picks[m] === v.stones[i].name),
        count = v.picks.length, slots = v.shut ? count : count + 1;
      if (st.loop) dish.forEach((_, i) => { const a = 0.7 + i / slots * PI * 2; turn[i] = turn[i] == null || i >= count ? a : turn[i] + (a - turn[i]) * ease(7);
        dish[i] = round(p, turn[i]); });   // とじるまで、1 つぶん切れた輪
      const shut = before && v.shut && !before.shut;
      const again = before?.full && count === 1, fresh = before && (count > before.picks.length || shut || again);
      if (v.head && before && !before.head) { const i = v.stones.findIndex(e => e.name === '丸月'); flash[i] = 1; fly.push({ a: spots[i], b: head, y: spots[i].tall, t: 0 }); }
      if (fresh) {   // 新しくさわった石：石から皿へ、光が飛ぶ
        const m = shut ? 0 : count - 1, i = v.last, from = i < n ? spots[i] : { ...eyes[i - 12], tall: 0.3 };   // 12 から先は、見る石
        if (i < n) flash[i] = 1; pop[m] = -FLY; fly.push({ a: from, b: dish[m], y: from.tall, t: 0 });
      }
      if (before && v.full && !before.full) for (const e of eyes) fly.push({ a: dish[count - 1], b: { x: e.sx, z: e.sz }, y: 0.4, h: SLATE, t: -0.6,
        slow: 1.1 });   // 皿がうまると、見る石の板へも光が飛ぶ
      won = v.done ? won + dt : 0; let d = 0, m = 0;
      // ── 立ち石 ──
      v.stones.forEach((e, i) => {
        const o = spots[i], wave = won ? Math.max(0, 1 - Math.abs(won * 7 - order(i)) * 0.8) : 0,
          name = e.name === '合図' ? NAMES[Math.floor(time * 2.2 + i) % 7 === 6 ? 8 : Math.floor(time * 2.2 + i) % 7] : e.name;
        on[i] += ((e.n && !e.spent ? 1 : 0) - on[i]) * ease(10); flash[i] *= 1 - ease(3.5);
        const u = Math.max(on[i] * 0.75, flash[i], wave), lift = flash[i] * 0.05;
        if (!name) { rock.hide(i); cap.hide(i); bowl.hide(st.L + i); for (let j = 0; j < 4; j++) ink.hide(i * 4 + j); return; }
        const ry = PI - o.a, dx = Math.sin(ry), dz = Math.cos(ry), W = 1.6 * k, D = 1.42 * k, c = e.spent ? off : shade(e.glow ? blue : pale, hot, u).clone();
        if (e.name === '合図') { joker.position.set(o.x, y0 - 0.1 + lift, o.z); joker.rotation.y = ry; joker.scale.set(W * 0.92, o.tall, D * 0.92); }
        else { rock.put(i, o.x, y0 - 0.15 + lift, o.z, W, o.tall + 0.15, D, ry);
          cap.put(i, o.x - dx * D * 0.42, y0 + o.tall - 0.1 * k + lift, o.z - dz * D * 0.42, W * 0.42, 0.13 * k, D * 0.13, ry); }
        bowl.put(st.L + i, o.x, y0 + o.tall + lift, o.z, 0.66 * k, 0.1, 0.66 * k); const clear = e.name === '合図' && !e.spent;
        bowl.tint(st.L + i, clear ? icy : slate);   // 頭にのせた、みがいた黒い石：上から見て読む記号（合図の石だけ、青い氷）
        ink.put(i * 4, name, o.x + dx * D * 0.53, y0 + o.tall * 0.58, o.z + dz * D * 0.53, 0.98 * k, ry, c);
        ink.put(i * 4 + 1, e.back || name, o.x - dx * D * 0.53, y0 + o.tall * 0.58, o.z - dz * D * 0.53, 0.98 * k, ry + PI, c);
        ink.put(i * 4 + 2, name, o.x, y0 + o.tall + 0.06 + lift, o.z + (e.other ? 0.16 : 0), e.other ? 0.8 : 1.12 * k, 0, clear ? INK.dark : c, true);
        if (e.other) ink.put(i * 4 + 3, e.other, o.x, y0 + o.tall + 0.06 + lift, o.z - 0.4, 0.5, 0, e.glow ? INK.dim : INK.cold, true);
        else ink.hide(i * 4 + 3);   // 小さく、前に見た、もう 1 つの顔
        for (let j = 0; j < 4; j++) if (j < e.n - (e.n < 2 ? 1 : 0)) { glow.put(d, o.x + Math.cos(ry) * (j - (e.n - 1) / 2) * 0.24 + dx * 0.5 * k, y0 + 0.28,
          o.z - Math.sin(ry) * (j - (e.n - 1) / 2) * 0.24 + dz * 0.5 * k, 0.07); glow.tint(d++, warm); }   // 2 回さわった石：根もとの小さな灯り
      });
      // ── 皿 ──
      const base = n * 4, B = hill ? 0.86 : st.feet ? 0.72 : Math.min(0.64, 4.9 / st.L); dish.forEach((o, i) => {
        const cell = firstOf(st) + 2 * i, name = v.row ? v.row[cell] : v.picks[i], here = !!name, step = name === '人'; if (step && before?.row?.[cell] !== name) pop[i] = 0.35; pop[i] = here ? Math.min(1, pop[i] + dt * (pop[i] < 0 ? 1 : 5)) : 0;
        const u = clamp(pop[i]), size = (step ? 1.5 : B * 1.59) * (u + Math.sin(u * PI) * 0.35), wave = won ? Math.max(0, 1 - Math.abs(won * 7 - i) * 0.8) : 0;
        const j = i - count, spare = st.loop && !here && j < v.left, pz = p.z + 2.6 - j * 0.85, py = top + 0.06 + j * 0.05;
        if (spare) bowl.put(i, p.x - 5.7, py, pz, B, 0.13, B); else if (st.loop && !here) bowl.hide(i);   // のこりの皿は、ずらして重ねてある（上からも、数が見える）
        else bowl.put(i, o.x, top + 0.05, o.z, B, 0.13, B); bowl.tint(i, step ? shade(slate, warm, 0.22) : slate);
        if (st.loop && j >= 0) { const e = j ? i : st.L;
          if (spare) { lip.put(e, p.x - 5.7, py + 0.07, pz, B * 1.8, 1, B * 1.8); lip.tint(e, INK.dim); } else lip.hide(e); }
        if (st.loop && !here && (j || !count || v.full)) { if (!j) lip.hide(i); }
        else { lip.put(i, o.x, top + 0.12, o.z, B * 1.9, 1, B * 1.9);
          lip.tint(i, step ? hot : here && !(v.full && !v.done && !i) ? shade(off, hot, 0.35 + wave) : here || st.loop ? shade(off, INK.dim,
            0.5 + 0.5 * Math.sin(time * 4)) : INK.dim); }
        if (u > 0 && here) ink.put(base + i, name === '合図' ? '丸' : name, o.x + (v.bad.length || (p.shake > 0 && v.full && !v.done) ? jit : 0), top + 0.135, o.z,
          size * (1 + wave * 0.25), 0, step ? hot : v.full && !v.done ? pale : shade(warm, hot, wave), true); else ink.hide(base + i);
      });
      if (!st.ring) { lip.put(st.L, dish[0].x, top + 0.1, dish[0].z, B * 2.45, 1, B * 2.45); lip.tint(st.L, INK.dim); }   // はじめの皿だけ、ふちが二重
      eyes.forEach((e, i) => { if (v.gaze?.[i]) { lip.put(st.L + 1 + i, e.x, H(e.x, e.z) + 0.13, e.z, 2, 1, 2); lip.tint(st.L + 1 + i, hot);
        } else lip.hide(st.L + 1 + i); });
      if (head) { rim.put(F + 2, head.x, top + 0.03, head.z, 1.4, 0.1, 1.4); rim.tint(F + 2, v.head ? shade(off, hot, 0.8 + won) : INK.dim); }
      // ── 帯 ──
      m = base + st.L;
      floor.forEach(({ i }, j) => {
        const r = v.strips.find(r => r.i === i), o = at[i], bad = v.bad.includes(i), x = o.x + (bad ? jit : 0),
          marks = r.marks.length, right = marks ? o.w - marks * cell * 1.08 - 0.06 : o.w;
        board.put(j * 2, x - (o.w - right) / 2, top + 0.07, o.z, right, 0.14, cell * 1.02); board.tint(j * 2, slate);
        if (marks) { board.put(j * 2 + 1, x + (right + 0.12) / 2, top + 0.09, o.z, o.w - right - 0.12, 0.18, cell * 1.02); board.tint(j * 2 + 1, slate); }
        else board.hide(j * 2 + 1);
        fire[j] += ((r.lit ? 1 : 0) - fire[j]) * ease(r.lit ? 5 : 9); const beat = bad ? 0.5 + 0.5 * Math.sin(time * 14) : 1;
        rim.put(j, x, top + 0.03, o.z, o.w + 0.2, 0.1, cell * 1.02 + 0.2);
        rim.tint(j, bad && !r.lit ? shade(off, INK.cold, beat * 0.8) : shade(r.glow ? INK.cold : off, hot, fire[j] * (bad ? beat : 0.8 + won)));
        for (let e = 0; e < (wicks && FIRE); e++) {                                     // 帯の右わきの火皿：火の大きさの数だけ、火がともる
          const c = j * FIRE + e, k = st.L + n + cups + c, u = o.x - o.w / 2 - 0.42, z = o.z + (1 - e) * 0.44; wick[c] += ((e < r.burn ? 1 : 0) - wick[c]) * ease(e < r.burn ? 9 : 5);
          bowl.put(k, u, top + 0.06, z, 0.19, 0.12, 0.19); bowl.tint(k, slate); const w = wick[c] * (1 + Math.sin(time * 11 + c * 2) * 0.12);
          if (w > 0.03) { glow.put(d, u, top + 0.13 + 0.17 * w, z, 0.14 * w, 0.27 * w, 0.14 * w); glow.tint(d++, warm); }
        }
        let px = x + o.w / 2 - 0.15; const y = top + 0.2, c = r.lit ? hot : r.burn ? warm : r.glow ? blue : pale;
        for (const w of [...r.marks].reverse()) { ink.put(m++, w, px - cell * 0.54, y + 0.01, o.z, cell * 0.9, 0, c, true); px -= cell * 1.08;
          } if (marks) px -= 0.06;
        r.cells.forEach((name, i) => {
          const w = width(name) * cell, small = !!r.other, box = name === '四角', cx = px - w / 2; px -= w;
          ink.put(m++, name, cx, y - 0.03, o.z + (small ? cell * 0.12 : 0), cell * (box ? 0.62 : 0.78) * (small ? 0.78 : 1), 0,
            box ? INK.dim : c, true);
          if (small && r.other[i] !== name) ink.put(m++, r.other[i], cx, y - 0.03, o.z - cell * 0.33, cell * 0.36, 0, r.glow ? INK.dim : INK.cold, true);   // 小さく、もう 1 つの顔
        });
      });
      if (st.feet) for (let j = 0; j < 4; j++) {                                          // 皿でない所に立った人：くつの足あとと、皿と同じ光るふち
        const e = v.feet.filter(e => !dish.some((_, i) => e === firstOf(st) + 2 * i))[j], k = st.L + 1 + j; if (e == null) { lip.hide(k); continue; }
        const o = standAt(p, st, e); ink.put(m++, '人', o.x, top + 0.09, o.z, 1.1, 0, hot, true); lip.put(k, o.x, top + 0.15, o.z, 1.25, 1, 1.25); lip.tint(k, hot);
      }
      if (v.head) ink.put(m++, '丸月', head.x, top + 0.21, head.z, 1.02, 0, shade(warm, hot, won), true);
      for (; m < INKS; m++) ink.hide(m);
      // ── 青い灯り：鉄のわくに、青い火。持っている時は、手の高さ ──
      if (st.swap) {
        const l = v.lamp, me = l.mine && q.me, x = l.x == null ? 0 : l.x + (me ? Math.sin(me.ry) * 0.42 : 0),
          z = l.x == null ? 0 : l.z + (me ? Math.cos(me.ry) * 0.42 : 0),
          y = l.x == null ? -99 : H(x, z) + (l.held ? (me ? me.y - H(me.x, me.z) : 0) + 0.45 : l.on >= 0 ? 0.18 : 0.04);
        frame.put(0, x, y + 0.04, z, 0.26, 0.08, 0.26); frame.put(1, x, y + 0.72, z, 0.17, 0.05, 0.17); frame.put(2, x, y + 0.79, z, 0.07, 0.12, 0.07);
        for (let j = 0; j < 4; j++) frame.put(3 + j, x + (j % 2 ? 0.15 : -0.15), y + 0.38, z + (j > 1 ? 0.15 : -0.15), 0.018, 0.68, 0.018);
        const f = 1 + Math.sin(time * 9) * 0.07 + Math.sin(time * 23) * 0.04; glow.put(d, x, y + 0.36, z, 0.14, 0.25 * f, 0.14); glow.tint(d++, blue);
        shine.position.set(x, l.x == null ? -99 : y0 + 0.06, z); shine.visible = l.x != null;
      }
      // ── 見る石の板の上の火皿 ──
      let c = 0; (v.fires || []).forEach(f => { const e = eyes.find(e => e.key === f.on); for (let j = 0; j < f.of; j++, c++) {
        const u = (j - (f.of - 1) / 2) * 0.5, x = e.sx + Math.cos(e.ry) * u, z = e.sz - Math.sin(e.ry) * u, y = H(e.sx, e.sz) + SLATE;
        cup[c] += ((j < f.n ? 1 : 0) - cup[c]) * ease(j < f.n ? 2.2 : 9);
        bowl.put(st.L + n + c, x, y + 0.06, z, 0.17, 0.12, 0.17); bowl.tint(st.L + n + c, slate); const w = cup[c] * (1 + Math.sin(time * 11 + c * 2) * 0.12);
        if (w < 0.03) continue; glow.put(d, x, y + 0.14 + 0.16 * w, z, 0.12 * w, 0.24 * w, 0.12 * w); glow.tint(d++, warm);
      } });
      // ── 飛ぶ光 ──
      for (const f of fly) { f.t += dt / (f.slow || FLY); if (f.t <= 0 || f.t >= 1) continue;
        const u = f.t * f.t * (3 - 2 * f.t), h = f.y + ((f.h ?? 0.3) - f.y) * u + Math.sin(u * PI) * 1.6;
        for (let j = 0; j < 2 && d < GLOW;
          j++) { glow.put(d, f.a.x + (f.b.x - f.a.x) * (u - j * 0.04), y0 + h, f.a.z + (f.b.z - f.a.z) * (u - j * 0.04), 0.13 - j * 0.05); glow.tint(d++, hot);
        } }
      while (fly[0]?.t >= 1) fly.shift();
      for (; d < glow.count; d++) glow.hide(d); before = v;
    };
  },
  // 石板（床の帯の写し。5 枚からは 2 列。へる皿の段は、その番の段の皿の数だけの丸）と見る石の絵。上から 1 枚ずつ。いちばん上のはし：相手の板への印／いちばん下のはし：ならんだ皿（はじめの皿だけ、ふちが二重。裏から見る板では、右はし）
  sketch(c, v, w, key) {
    const l = v.strips.filter(r => r.on === (/\d/.test(key) ? '' : key)), b = v.boards?.find(e => e.on === key), ink = '#e8f1ff', hot = '#ffb35c',
      head = b?.mark ? 62 : 14,
      foot = b ? 50 : 14; if (!l.length) return;
    if (v.tally) { const k = v.tally[+key], u = w / 6; for (let i = 0; i < k; i++) icon(c, '丸', w / 2 + (i - (k - 1) / 2) * u, w / 2, u * 0.94, ink); return; }
    if (b?.mark) { icon(c, '二人', w / 2 - 30, 34, 44, hot); icon(c, b.mark, w / 2 + 26, 34, 48, hot); }
    const wide = r => r.cells.reduce((n, c) => n + width(c), 0) + r.marks.length * 1.08,
      cols = l.length > 4 ? 2 : 1, rows = Math.ceil(l.length / cols),
      cell = Math.min((w / cols - 30) / Math.max(...l.map(wide)), (w - head - foot) / rows - 14, 62);
    l.forEach((r, k) => {
      const W = wide(r) * cell, y = head + (w - head - foot) * (Math.floor(k / cols) + 0.5) / rows, mid = w * (k % cols + 0.5) / cols, on = b && r.lit,
        plain = b && v.full && !on ? 'rgba(150,172,205,0.62)' : ink; let x = mid - W / 2;
      c.fillStyle = on ? 'rgba(255,150,60,0.30)' : 'rgba(120,150,190,0.16)';
      c.strokeStyle = v.bad.includes(r.i) ? '#9fd0ff' : on ? hot : 'rgba(170,195,230,0.55)'; c.lineWidth = on || v.bad.includes(r.i) ? 4 : 2;
      for (const m of [...r.marks].reverse()) { icon(c, m, x + cell * 0.54, y, cell * 0.92, plain); x += cell * 1.08; }
      const a = x - 3, z = mid + W / 2 + 3, h = cell * (r.chip != null ? 0.9 : 0.56); c.beginPath();
      if (r.chip === 0) { c.moveTo(a + 26, y - h); c.lineTo(z, y - h); c.lineTo(z, y + h); c.lineTo(a, y + h); c.lineTo(a, y - h + 20);
        c.lineTo(a + 14, y - h + 16); }
      else if (r.chip === 1) { c.moveTo(a, y - h); c.lineTo(z - 26, y - h); c.lineTo(z - 14, y - h + 16); c.lineTo(z, y - h + 20); c.lineTo(z, y + h);
        c.lineTo(a, y + h); } else c.roundRect(a, y - h, z - a, h * 2, 6);
      c.closePath(); c.fill(); c.stroke();
      for (const m of r.slab || r.cells) { const u = width(m) * cell;
        icon(c, m, x + u / 2, y, cell * (m === '四角' ? 0.6 : 0.8), m === '四角' ? 'rgba(170,195,230,0.6)' : on ? '#ffd9a0' : plain); x += u; }
    });
    if (b) for (let i = 0; i < v.L; i++) {
      const x = w / 2 + (b.flip ? -1 : 1) * (i - (v.L - 1) / 2) * 38, y = w - 28; icon(c, '丸', x, y, 34, 'rgba(170,195,230,0.8)');
      if (!i) icon(c, '丸', x, y, 45, 'rgba(170,195,230,0.8)'); if (b.row[i]) icon(c, b.row[i], x, y, 24, '#ffd9a0');
    }
  },
};
