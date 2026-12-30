/* もふもふ冒険 2：地域の言葉（word）の見た目だけ。規則は adventure2-k-word.js。口の説明は tools/adv2/README.md
   たき火のそばの、大きな立ち石。手前に、段々に高くなる字の石（浜だけ 5 つ）。さわった字は、光になって、立ち石の 5 つのくぼみへ飛ぶ。
   立ち石には上から、くぼみ → 月や波の印・丸・返ってきた列・石の読む文・読める列（石ごとにちがう）→ この段の帯。うまると、合う帯の、左の灯りがともる（森の裏返しの帯は、右の灯り）。
   浜：帯は、決め石で聞くと答える。帯に付いた月は、帯が暗いと光る。はなれた月は、暗い帯へ付いていく。③④は、石の裏にも帯があり、くぼみは、つきぬけた穴（両わきから、青い光がもれる。裏の帯に月が付くと、あたたかい色）。④は、帯の板にも、つきぬけた丸い穴が 1 つずつ／森：たての水ぎわ／湖：氷の中の字の石と、手前に丸い印の石
   山：字の石 5 つと、そのあとの丸。③は、左半分が登り（上）、右半分が下り（下）の列。どちらの 5 行めからも、線が、その下のくぼみへ下りる／丘：棒。解けると、石の読む文が出る／岬：すりへった列。解けると、読める
   開くと、5 つの字が空へ上がって、ずっとうかんでいる（遠くからも読める）。光の輪が雪の上を広がり、立ち石の上に火がともる */
import { lit } from './adventure2-scene.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';
import { GLYPHS, SIZE, ROW, SLAB, CHANGE, spot, facing, stripsOf, stoneAt, feedAt, gapAt, endAt, toolAt } from './adventure2-k-word.js?v=5.00';

const PI = Math.PI, clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const t = clamp(v); return t * t * (3 - 2 * t); }, zero = n => new Array(n).fill(0);
const TALL = 4.72, FACE = SLAB.v - SLAB.deep / 2, REAR = SLAB.v + SLAB.deep / 2, FLY = 0.5, OPEN = 1.1, SLIDE = 0.45;   // 立ち石の高さ・字のある面（m）／光が飛ぶ秒／開いてから、字が石をはなれる秒／印をかけた字が動く秒
export const stepOf = i => 0.44 + i * 0.125;                                          // 字の石の高さ：1 つずつ、同じだけ高い
// 地域ごとの石の色あい（浜の砂・森のこけ・湖の氷・山の白・谷の青・丘の黒・岬の赤さび）
const TINT = [[1.12, 1.02, 0.88], [0.9, 1.06, 0.88], [0.86, 1.02, 1.14], [1.15, 1.15, 1.2], [0.84, 0.94, 1.18], [0.82, 0.82, 0.9], [1.12, 0.94, 0.86]];

// みがいた黒い石：細かい目と、ひび・けずれたふち
function polish(T) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 512; c.width = c.height = N; let n = 11; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#5a6170'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '190,205,230' : '10,14,24'},${0.02 + rnd() * 0.07})`; g.beginPath(); g.arc(rnd() * N, rnd() * N, rnd() ** 3 * 16 + 0.7, 0, 7); g.fill(); }
  g.lineWidth = 1.4; for (let i = 0; i < 9; i++) {
    let x = rnd() * N, y = rnd() * N, a = rnd() * 7; g.strokeStyle = `rgba(8,11,18,${0.3 + rnd() * 0.3})`; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { a += rnd() - 0.5; g.lineTo(x += Math.cos(a) * 13, y += Math.sin(a) * 13); } g.stroke();
  }
  for (let i = 0; i < 420; i++) { const a = rnd() * N, b = rnd() ** 3 * 34, [x, y] = [[a, b], [a, N - b], [b, a], [N - b, a]][i % 4]; g.fillStyle = `rgba(226,236,250,${0.06 + rnd() * 0.3})`; g.beginPath(); g.arc(x, y, 1 + rnd() * 6, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export default {
  build(p, g, t, s) {
    const { many, mesh, mat, form, INK, H, col, THREE: T } = t, st = p.st[s], y0 = H(p.x, p.z), ry = facing(p), flat = ry + PI, strips = stripsOf(p, s), list = strips.map(r => r.cells), N = list.length;
    const own = t.geo('word-own', () => {
      const map = polish(T), beam = new T.CylinderGeometry(0.55, 0.9, 1, 20, 1, true).translate(0, 0.5, 0), c = new Float32Array(beam.attributes.position.count * 3);
      for (let i = 0; i < c.length / 3; i++) { const v = beam.attributes.position.getY(i) > 0.5 ? 0 : 1; c.set([v, v * 0.62, v * 0.28], i * 3); } beam.setAttribute('color', new T.BufferAttribute(c, 3));
      return { beam, plank: lit(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.42 })),
        ray: new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }) };
    });
    // 面の上の所：右へ u・高さ y・手前へ out
    const at = (u, y, out = 0) => ({ ...spot(p, u, FACE - out), y: y0 + y }), feed = st.feed && [...st.feed], gap = st.cut || st.water ? 0.9 : 0.86, cx = i => (i - 2) * gap, ux = i => st.both ? (i - 2) * 0.48 - 1.3 : cx(i), dx = i => (i - 2) * 0.48 + 1.3;   // ux・dx：山の、登りと下りの列
    const rear = n => !!st.behind?.includes(n), side = (n, u, y, out) => rear(n) ? { ...spot(p, -u, REAR + out), y: y0 + y } : at(u, y, out), turn = n => rear(n) ? ry + PI : ry;   // 帯 n のある面（裏なら、裏に立つ人から見た右が u）

    // ── 面のわりつけ：上から順に、高さを取っていく ──
    let top = 4.58; const take = h => (top -= h) + h / 2, Y = {}, lines = [];           // lines：くぼみのほかの、字の行 [高さ]
    if (feed) for (let i = 0; i < (st.both ? 5 : 4); i++) lines.push(take(st.both ? 0.4 : 0.42));
    if (st.both) take(0.12);
    const rows = st.rows || [], tall = 0.5; rows.forEach((_, i) => { if (i < st.at) lines.push(take(0.6)); });
    Y.word = take(0.8); if (st.water) take(0.2); rows.forEach((_, i) => { if (i > st.at) lines.push(take(tall)); }); if (rows.length && st.marks.length === rows.length) take(0.24); if (st.loose || st.cap) Y.tray = take(0.5); if (st.cut) Y.laps = take(0.52); if (st.back) { Y.ring = take(0.52); Y.back = take(0.68); }
    const team = [0, 1].map(b => list.map((_, n) => n).filter(n => rear(n) === !!b)), most = Math.max(...team.map(l => l.length)), cols = most < 4 ? 1 : 2, deep = Math.ceil(most / cols), long = Math.max(...list.map(r => r.length)), pitch = Math.min(0.62, (top - 1.06) / deep), lead = st.through ? 0.72 : st.moon || st.loose || (feed && st.at) ? 0.66 : 0.34, tail = st.through ? 0.28 : st.flip ? 0.32 : 0.08, cell = Math.min(0.5, (5.12 / cols - lead - tail) / long, pitch * 0.94), wide = long * cell + lead + tail;
    const swap = n => !!st.through && rear(n);                                          // 浜④の裏：表の板の真うしろ。だから、列も、穴のあるはしも、左右が逆
    const place = n => { const l = team[+rear(n)], i = l.indexOf(n), d = Math.ceil(l.length / cols); return { u: (cols < 2 ? 0 : i < d !== swap(n) ? -1.32 : 1.32) - wide / 2, y: top - (i % d + 0.5) * pitch }; };   // 帯 n の左はしと高さ
    const hue = col(...TINT[p.area]), pale = col(0.86, 1, 1.24), faint = col(0.34, 0.42, 0.56), dull = col(0.52, 0.62, 0.8), clear = col(1.3, 1.5, 1.85), amber = col(2.7, 0.95, 0.14), mix = col(0, 0, 0), shade = (a, b, u) => mix.copy(a).lerp(b, clamp(u));

    // ── 動かない物 ──
    const rock = many(g, form.block, mat.stone, 28), snow = many(g, form.ball, mat.snow, 22), slab = many(g, form.box, own.plank, 2 + N), slate = col(0.3, 0.3, 0.33); let used = 0;
    const lay = (u, v, y, w, h, d, turn = 0, tone = hue) => { const e = spot(p, u, v); rock.put(used, e.x, y0 + y, e.z, w, h, d, ry + turn); rock.tint(used, tone); return used++; };
    const post = (e, w, h, d, turn = 0, tone = hue) => { rock.put(used, e.x, y0 - 0.1, e.z, w, h + 0.1, d, ry + turn); rock.tint(used, tone); return used++; };
    const letters = feed ? feed.map((c, i) => ({ c, i, e: feedAt(p, i), f: spot(p, (i - 2.25) * 1.24, ROW - 0.29) })) : GLYPHS.map((c, i) => ({ c, i, e: stoneAt(p, i), f: stoneAt(p, i, 0.29) })).filter(o => !p.st[0].has || p.st[0].has.includes(o.c)), tallOf = o => stepOf(GLYPHS.indexOf(o.c));
    letters.forEach((o, i) => post(o.e, 0.6, tallOf(o), 0.52, Math.sin(i * 2.7) * 0.05));
    const ice = st.ice && many(g, form.block, mat.ice, st.ice.length); [...(st.ice || '')].forEach((c, n) => { const i = GLYPHS.indexOf(c), e = stoneAt(p, i); ice.put(n, e.x, y0 - 0.06, e.z, 0.76, stepOf(i) + 0.26, 0.7, ry + 0.06); });
    if (feed) feed.forEach((_, i) => post(gapAt(p, i), 0.6, 0.62, 0.52, Math.sin(i * 1.9) * 0.06));
    if (st.both) for (const d of [-1, 1]) post(endAt(p, d), 0.42, 0.5, 0.38, d * 0.05);
    for (let j = 0; j < (st.tools || '').length; j++) post(toolAt(p, j), 0.72, 1.2, 0.62, j ? -0.05 : 0.05);
    lay(0, ROW, -0.12, 6.95, 0.22, 0.98); lay(0, SLAB.v, -0.25, SLAB.wide, TALL + 0.25, SLAB.deep); lay(0, SLAB.v, TALL - 0.06, SLAB.wide + 0.5, 0.46, SLAB.deep + 0.3, 0.008); lay(0, SLAB.v - 0.12, -0.2, SLAB.wide + 0.6, 0.62, SLAB.deep + 0.5);
    const frame = (u, y, k = 1, e = at(u, y - 0.36 * k, 0.02)) => { rock.put(used, e.x, e.y, e.z, 0.74 * k, 0.72 * k, 0.16, ry); rock.tint(used, hue); return used++; }, five = [0, 1, 2, 3, 4];
    const cups = five.map(i => frame(cx(i), Y.word)); if (st.back) five.forEach(i => frame(cx(i), Y.back, 0.84)); if (st.behind) five.forEach(i => frame(0, 0, 1, { ...spot(p, cx(i), REAR + 0.02), y: y0 + Y.word - 0.36 }));
    const lineOf = i => lines[i > st.at ? i - 1 : i], lost = rows.flatMap((r, i) => r || i === st.at ? [] : [i]);
    for (const n of lost) { const e = at(0, lineOf(n) - 0.23, 0.07); rock.put(used, e.x, e.y, e.z, 4.5, 0.46, 0.13, ry + 0.012); rock.tint(used++, col(0.8, 0.72, 0.7)); }   // すりへった列
    { let n = 0; const drift = (u, v, y, a, h, b) => { const e = spot(p, u, v); snow.put(n++, e.x, y0 + y, e.z, a, h, b, ry); };   // 上につもった雪・根もとの吹きだまり
      for (let i = 0; i < 9; i++) drift((i - 4) * 0.7 + Math.sin(i * 3.1) * 0.12, SLAB.v + 0.12 + Math.sin(i * 1.7) * 0.05, TALL + 0.4, 0.62, 0.13 + 0.06 * Math.sin(i * 2.3), 0.4);
      for (const u of [-3, -2.2, 2.3, 3.05]) drift(u, FACE - 0.18, 0.02, 0.75, 0.34, 0.5); for (let i = 0; i < 8; i++) drift((i - 3.5) * 0.92, ROW + (i % 2 ? 0.5 : -0.5), 0.03, 0.5, 0.1, 0.2); }
    const panel = at(0, 2.83, 0.02); slab.put(0, panel.x, panel.y, panel.z, SLAB.wide - 0.28, 3.54, 0.1, ry); slab.tint(0, col(0.2, 0.2, 0.22));
    list.forEach((_, n) => { const o = place(n), e = side(n, o.u + wide / 2, o.y, 0.1); slab.put(n + 1, e.x, e.y, e.z, wide, pitch * 0.9, 0.07, turn(n)); });
    if (st.behind) { const e = spot(p, 0, REAR + 0.02); slab.put(N + 1, e.x, y0 + 2.83, e.z, SLAB.wide - 0.28, 3.54, 0.1, ry); slab.tint(N + 1, col(0.2, 0.2, 0.22)); }
    const bar = many(g, form.box, mat.glow, st.at ? 14 + (SIZE + N) * 4 : 14, false), dot = many(g, form.lump, mat.glow, N * 3 + 26, false), wave = many(g, form.hoop(1, 0.012), mat.glow, 3, false), beam = mesh(g, own.beam, own.ray, ...(e => [e.x, y0 + TALL + 0.4, e.z])(spot(p, 0, SLAB.v)), false);
    beam.visible = false; let bars = 0; const rod = (u, y, w, h, c = faint, out = 0.09) => { const e = at(u, y, out); bar.put(bars, e.x, e.y, e.z, w, h, 0.02, ry); bar.tint(bars++, c); };
    if (st.water) for (let i = 0; i < 9; i++) rod((st.water - 2.5) * gap + 0.045 * (i % 2 ? 1 : -1), Y.word + 0.44 - i * 0.11, 0.03, 0.12, INK.cold);   // 水ぎわ：たての波の線
    const box = (u, y, out) => { for (const d of [-0.17, 0.17]) { rod(u, y + d, 0.36, 0.02, INK.warm, out); rod(u + d, y, 0.02, 0.36, INK.warm, out); } };   // 山②：点は、四角いわくの中（帯の「…」と、まぎれないように）
    if (feed && st.at) { for (let i = 0; i < SIZE; i++) box(-2.32, i < 4 ? lines[i] : Y.word, 0.12); list.forEach((_, n) => box(place(n).u + 0.46, place(n).y, 0.145)); }
    if (st.back) { st.back.forEach(b => rod(typeof b === 'number' ? cx(b) : 0, (Y.word + Y.ring) / 2 - 0.08, 0.05, 0.42)); if (st.back.length > 1) rod(0, Y.ring, cx(st.back[1]) - cx(st.back[0]) - 0.5, 0.03); }   // くぼみから丸へ下りるみぞ
    const rowY = rows.map((_, i) => i === st.at ? Y.word : lineOf(i)); [...(st.marks || '')].forEach((_, i) => {               // 丸が、どの列とどの列をつなぐか：左のかぎ形の線。いちばん下の丸の先は、書いてない
      const a = rowY[i] - 0.05, b = i + 1 < rowY.length ? rowY[i + 1] + 0.05 : a - 0.26; rod(-2.43, (a + b) / 2, 0.03, a - b, INK.dim); rod(-2.36, a, 0.14, 0.03, INK.dim); if (i + 1 < rowY.length) rod(-2.36, b, 0.14, 0.03, INK.dim);
    });
    if (st.both) { rod(0, (lines[0] + lines[4]) / 2, 0.03, 1.9); for (const d of [-1, 1]) { rod(d * 1.3, lines[4] - 0.24, 2.2, 0.03, INK.warm); rod(d * 1.3, lines[4] - 0.33, 0.03, 0.18, INK.warm); } }   // 登りと下りの、さかい／どちらの 5 行めも、くぼみへ下りる
    const leak = st.behind ? [-1, 1].map(d => { const e = spot(p, d * (SLAB.wide / 2 + 0.34), REAR + 0.1); bar.put(bars, e.x, y0 + 2.25, e.z, 0.1, 4.3, 0.06, ry); return bars++; }) : [];   // 裏からもれる光
    const flames = [-1, 1].map(d => { const e = spot(p, d * (SLAB.wide / 2 + 0.05), SLAB.v); return t.fire(g, e.x, y0 + TALL + 0.36, e.z, 0.95, 16); });


    // ── 記号の番号 ──
    const A = {}; let total = 0; for (const [k, n] of Object.entries({ front: 9, top: 9, gap: 10, slot: 5, line: 25, back: 5, down: 25, ring: 4, water: 1, tray: 10, laps: 24, pip: 5, path: 6, bag: 5, worn: 4, bar: 4, tool: 4, crest: 1, sky: 10, fly: 1, moon: N, strip: N * long })) { A[k] = total; total += n; }
    const ink = t.signs(g, total), crest = at(0, TALL + 0.16, 0.17); ink.put(A.crest, '紋' + '浜森湖山谷丘岬'[p.area], crest.x, crest.y, crest.z, 0.44, ry, INK.dim);
    const tag = (i, name, u, y, size, c, out = 0.12) => { const e = at(u, y, out); ink.put(i, name, e.x, e.y, e.z, size, ry, c); };
    const put = (n, i, name, u, y, size, c, out) => { const e = side(n, u, y, out); ink.put(i, name, e.x, e.y, e.z, size, turn(n), c); };   // 帯 n の板の上
    // 丸でかこんだ字：絵にない物（丸星・丸滴）は、丸と字をかさねる
    const round = (i, m, u, y, size, c) => { const both = /^丸[星滴]$/.test(m); tag(i, both ? '丸' : m, u, y, size * (both ? 0.92 : 1), c); if (both) tag(i + 1, m[1], u, y, size * 0.52, c); else ink.hide(i + 1); };
    [...(st.tools || '')].forEach((c, j) => { const e = toolAt(p, j), f = toolAt(p, j, 0.33); ink.put(A.tool + j * 2, '丸' + c, f.x, y0 + 0.92, f.z, 0.46, ry, INK.dim); ink.put(A.tool + j * 2 + 1, '丸' + c, e.x, y0 + 1.22, e.z, 0.52, flat, INK.dim, true); });
    if (st.cut) [...st.cut, 0].forEach((k, i) => tag(A.bar + i, '棒', (k - 2.5) * gap, Y.word, 0.9, INK.warm, 0.2));                 // 丘：棒
    if (st.water) tag(A.water, '丸波', (st.water - 2.5) * gap, Y.word - 0.56, 0.42, INK.cold);
    if (st.both) [-1, 1].forEach((d, i) => { const e = endAt(p, d), f = endAt(p, d, 0.2); ink.put(A.path + i, '上下'[i], f.x, y0 + 0.3, f.z, 0.34, ry, INK.warm); ink.put(A.path + 2 + i, '上下'[i], e.x, y0 + 0.52, e.z, 0.3, flat, INK.warm, true); tag(A.path + 4 + i, '上下'[i], (i ? dx : ux)(4), lines[0], 0.36, INK.warm); });   // どちらのはしから読む列か
    if (feed && st.at) for (let i = 0; i < SIZE; i++) tag(A.pip + i, '点' + (i + 1), -2.32, i < 4 ? lines[i] : Y.word, 0.3, INK.warm);

    const lamp = zero(N * 2), pop = zero(SIZE), flash = zero(9), look = new Map(); let was = null, flow = 0, full = 0, won = 0, fly = null, from = [0, 1, 2, 3, 4], slide = 99, path = [0, 1, 2, 3, 4];
    // 字が変わったら、少しふくらむ
    const bump = (key, name, dt) => { const o = look.get(key); if (!o) { look.set(key, { name, t: 1 }); return 1; } if (o.name !== name) { o.name = name; o.t = 0; } o.t = Math.min(1, o.t + dt * 4); return 1 + Math.sin(o.t * PI) * 0.35; };

    return (v, q, time, dt) => {
      const soft = r => 1 - Math.exp(-dt * r), jit = Math.sin(time * 46) * 0.035, word = v.bad.includes('word'), loud = v.bad.includes('月'), torn = v.bad.includes('丸'), beat = 0.5 + 0.5 * Math.sin(time * 12);
      const told = v.full && !v.mute; if (!was) { full = told ? 99 : 0; won = v.done ? 99 : 0; pop.fill(1); }
      else if (v.word.join() !== was.word.join()) {
        const now = v.word.filter(Boolean), old = was.word.filter(Boolean), n = now.length, put = !feed && n && (n === 1 || (n === old.length + 1 && old.every((c, i) => c === now[i])));
        if (put) { const i = GLYPHS.indexOf(now[n - 1]); flash[i] = 1; fly = { i, n: n - 1, t: 0 }; pop[n - 1] = -FLY; }
        else if (n === old.length) { const left = [...was.word]; from = v.word.map((c, i) => { const k = left[i] === c ? i : left.indexOf(c); if (k >= 0) left[k] = 0; return k < 0 ? i : k; }); slide = 0; }   // 印がかかった：字が、元の所から動く
        full = 0;
      }
      if (v.back && was?.back?.join() !== v.back.join()) path = v.rings.reduce((l, r) => { const f = r.mark && CHANGE[r.mark[1]]; return f && r.mark !== '丸山' ? f(l) : l; }, [0, 1, 2, 3, 4]);
      was = v; slide += dt; full = told ? full + dt : 0; won = v.done ? won + dt : 0; const out = ease((won - OPEN) / 1.1), rise = ease((won - OPEN - 2.9) / 2.4), read = full - (st.back ? 1.5 : 0.45);

      // 字の石：正面と、頭の上（上から見て読む）。入れた字は、あたたかく光る。開くと、低いほうから順に光る
      letters.forEach((o, i) => {
        const tall = tallOf(o), shut = v.ice?.includes(o.c), lift = shut ? 0.2 : 0; flash[i] *= 1 - soft(4); const away = v.spent?.includes(o.c), run = won && won < 9 ? Math.max(0, 1 - Math.abs(won * 5 - i) * 0.6) : 0, u = Math.max(!feed && !shut && v.word.includes(o.c) ? 0.55 : 0, flash[i], run), f = shut ? stoneAt(p, i, 0.37) : o.f, c = shut ? INK.hot : away ? shade(INK.dark, INK.hot, flash[i]) : shade(pale, INK.hot, u);
        ink.put(A.front + i, o.c, f.x, y0 + tall * 0.56, f.z, Math.min(0.46, tall * 0.72), ry, c); ink.put(A.top + i, o.c, o.e.x, y0 + tall + 0.02 + lift, o.e.z, 0.46, flat, c, true);
      });
      // 山：字のあとの丸・1 字読むごとの列・まだ使っていない印
      if (feed) {
        feed.forEach((_, i) => {
          const m = v.gaps[i] || '丸', e = gapAt(p, i), f = gapAt(p, i, 0.29), k = bump('gap' + i, m, dt), c = v.gaps[i] ? INK.warm : faint;
          ink.put(A.gap + i, m, f.x, y0 + 0.33, f.z, 0.52 * k, ry, c); ink.put(A.gap + 5 + i, m, e.x, y0 + 0.64, e.z, 0.54 * k, flat, c, true);
        });
        // 字が変わった所は、しばらく明るい。②：帯が言っている行だけ明るい。③の 5 行め：くぼみに入った字は、あたたかい色
        const row = (l, r, key, from, x) => { for (let i = 0; i < SIZE; i++) { const c = l[i], n = from + r * SIZE + i; if (!c) { ink.hide(n); continue; } const b = bump(key + r + i, c, dt); tag(n, c, x(i), lines[r], 0.41 * b, r === 4 && v.word[i] ? INK.warm : shade(st.at && !st.at.includes(r + 1) ? dull : clear, INK.hot, (b - 1) * 2)); } };
        lines.forEach((_, r) => row(v.rows[r], r, 'line', A.line, ux)); v.downs?.forEach((l, r) => row(l, r, 'down', A.down, dx));
        for (let i = 0; i < 5; i++) if (v.bag[i]) tag(A.bag + i, v.bag[i], st.both ? i * 0.52 - 2.38 : 2.28 - i * 0.56, st.both ? TALL + 0.16 : lines[0] - 0.1, 0.5, INK.warm, st.both ? 0.18 : 0.12); else ink.hide(A.bag + i);
      }
      // 岬：読める列と、列のあいだの丸
      if (st.rows) {
        v.layers.forEach((l, r) => { if (r === v.at) return; const worn = lost.includes(r); for (let i = 0; i < SIZE; i++) tag(A.line + r * SIZE + i, l ? l[i] : '四角', cx(i), rowY[r], (l ? 0.44 : 0.36), l ? pale : dull, worn ? 0.2 : 0.12); });
        v.worn.forEach((m, i) => tag(A.worn + i, m, -2.2 + (torn ? jit : 0), i + 1 < rowY.length ? (rowY[i] + rowY[i + 1]) / 2 : rowY[i] - tall / 2, 0.46, torn ? shade(INK.warm, INK.hot, beat) : INK.warm, 0.22));
      }
      // 丘：解けると、石の読む順に、光がくぼみをめぐる（輪が 2 つなら、2 つの光）。lap 小さい字の行の、いま読んでいる所／sung その字
      const lap = [], sung = []; if (v.laps) { flow += dt; let k = 1; for (const a of v.laps) { const f = a.flatMap((c, i) => c === '棒' ? [] : [i]), i = f[Math.floor(flow / 0.26) % f.length]; lap.push(k + i); sung.push(a[i]); k += a.length + 2; } }
      // 浜：まだ、どの帯にも付いていない月／湖：あと何回、丸い波を使えるか／丘：石の読む文
      const most = st.loose || st.cap || 0; for (let i = 0; i < most; i++) {
        const u = (i - (most - 1) / 2) * 0.47 + (loud ? jit : 0), c = loud ? shade(INK.warm, INK.hot, beat) : INK.cold; if (i >= (v.loose ?? v.left)) { ink.hide(A.tray + i); ink.hide(A.tray + 5 + i); continue; }
        tag(A.tray + i, st.cap ? '丸波' : '丸月', u, Y.tray, 0.42, c); if (st.behind) { const e = spot(p, u, REAR + 0.13); ink.put(A.tray + 5 + i, '丸月', e.x, y0 + Y.tray, e.z, 0.42, ry + PI, c); }   // 月の穴も、つきぬけている
      }
      if (v.laps) { const l = v.laps.flatMap(a => ['続く', ...a, '続く']), d = Math.min(0.42, 4.9 / l.length); l.forEach((c, i) => tag(A.laps + i, c, (i - (l.length - 1) / 2) * d, Y.laps, d * (c === '棒' ? 1 : 1.1), /棒|続く/.test(c) ? INK.warm : lap.some(k => k === i) ? INK.hot : pale)); }   // 両はしの点：くり返し読む
      // くぼみ：字は、飛んで来た光が着いてから
      for (let i = 0; i < SIZE; i++) {
        const c = v.word[i], shaky = word ? jit : 0, m = ease(slide / SLIDE), far = from[i] - i, e = at(cx(i + far * (1 - m)) + shaky, Y.word + Math.sin(m * PI) * 0.12 * Math.min(2, Math.abs(far)), 0.13 + (far ? Math.sin(m * PI) * 0.12 : 0)); pop[i] = c ? Math.min(1, pop[i] + dt * (pop[i] < 0 ? 1 : 5)) : 0;
        rock.tint(cups[i], word && !c ? shade(hue, INK.cold, beat) : hue); const u = clamp(pop[i]), size = 0.62 * (u + Math.sin(u * PI) * 0.4) * (st.tools || feed ? bump('slot' + i, c, dt) : 1) * (sung.includes(c) ? 1.3 : 1);
        if (u > 0) ink.put(A.slot + i, c, e.x, e.y, e.z, size, ry, shade(word ? INK.cold : INK.warm, INK.hot, won || sung.includes(c) ? 1 : 0)); else ink.hide(A.slot + i);
        if (st.behind) { const f = spot(p, cx(i), REAR + 0.13); if (u > 0) ink.put(A.back + i, c, f.x, y0 + Y.word, f.z, size, ry + PI, INK.cold); else ink.hide(A.back + i);   // 浜③④：穴の向こうに、同じ字。空きの穴からは、向こうの明かりが見える
          for (const b of [0, 1]) { const n = N * 2 + 16 + i + b * 5, h = b ? f : at(cx(i), 0, 0.13); if (c) dot.hide(n); else { dot.put(n, h.x, y0 + Y.word, h.z, 0.075); dot.tint(n, shade(faint, INK.cold, 0.55)); } } }
        // 谷：入れた字が、丸をくぐって、べつの所へ返ってくる
        if (st.back) {
          const f = path[i], m = ease((full - 0.3 - i * 0.1) / 0.75), b = v.back?.[i];
          if (b && m > 0) tag(A.back + i, m < 0.5 ? v.word[f] : b, cx(f + (i - f) * m), Y.word + (Y.back - Y.word) * m, 0.52, shade(INK.warm, pale, m), 0.14 + Math.sin(m * PI) * 0.35); else ink.hide(A.back + i);
        }
      }
      v.rings?.forEach((r, i) => round(A.ring + i * 2, r.mark || '丸', r.from == null ? 0 : cx(r.from), Y.ring, 0.52 * bump('ring' + i, r.mark, dt), r.mark ? r.from == null ? pale : INK.warm : faint));
      if (fly && (fly.t += dt) < FLY) { const m = ease(fly.t / FLY), a = stoneAt(p, fly.i), b = at(cx(fly.n), Y.word, 0.2), h = stepOf(fly.i) + 0.2; ink.put(A.fly, GLYPHS[fly.i], a.x + (b.x - a.x) * m, y0 + h + (Y.word - h) * m + Math.sin(m * PI) * 0.6, a.z + (b.z - a.z) * m, 0.5, ry, INK.hot); } else ink.hide(A.fly);
      // 帯：まだの場所は、字のない板。うまると、上から順に答える
      list.forEach((_, n) => {
        const r = v.strips[n], o = place(n), ready = read > n * 0.07, on = ready ? r.lit : 0, loud = v.bad.includes('帯' + n), shake = loud ? jit : 0, held = r.moon && ready && v.full && !on; let u = 0;
        for (const b of [0, 1]) {
          const k = n + b * N; lamp[k] += ((on >> b & 1) - lamp[k]) * soft(12); u = Math.max(u, lamp[k]); if (b && !st.flip) continue; const e = side(n, (b ? o.u + wide - 0.16 : o.u + 0.16) + shake, o.y, 0.15);
          dot.put(k, e.x, e.y, e.z, 0.055 + lamp[k] * 0.035); dot.tint(k, loud ? shade(INK.cold, INK.hot, beat) : shade(r.cells ? faint : INK.dark, INK.hot, lamp[k]));
        }
        slab.tint(n + 1, r.cells ? shade(slate, INK.warm, u * 0.05) : shade(INK.dark, faint, 0.35)); const m = o.u + (swap(n) ? wide - 0.46 : 0.46) + shake; if (r.moon && (ready || st.moon)) put(n, A.moon + n, '丸月', m, o.y, Math.min(0.42, pitch * 0.94), held ? INK.warm : loud ? shade(INK.warm, INK.hot, beat) : INK.cold, 0.15); else if (st.through) put(n, A.moon + n, '丸', m, o.y, 0.46, INK.cold, 0.15); else if (r.row) tag(A.moon + n, '点' + r.row, o.u + 0.46 + shake, o.y, 0.3, INK.warm, 0.15); else ink.hide(A.moon + n);
        if (st.through) { const e = side(n, m, o.y, 0.13), k = N * 2 + 26 + n; if (r.moon) dot.hide(k); else { dot.put(k, e.x, e.y, e.z, 0.05); dot.tint(k, INK.cold); } }   // 穴の向こうの明かり
        for (let j = 0; j < long; j++) { const c = r.cells?.[j], i = A.strip + n * long + j; if (c) put(n, i, c, o.u + (swap(n) ? tail : lead) + (j + 0.5) * cell + shake, o.y, cell * 1.12, ready && v.full && !on ? dull : shade(clear, INK.hot, u * 0.8), 0.145); else ink.hide(i); }
      });
      const far = v.bad.some(b => b[0] === '帯' && rear(+b.slice(1))), sat = read > 0 && v.strips.some(r => r.behind && r.moon); for (const i of leak) bar.tint(i, far ? shade(INK.dark, INK.cold, beat) : sat ? INK.warm : shade(faint, INK.cold, 0.6 + 0.2 * Math.sin(time * 1.4)));   // もれる光：裏の帯が合わない時は、またたく。裏の帯に月が付いたら、あたたかい色
      // 開いた（b：うしろから読む分）：字が、大きくなって手前へ出て、それから空へ上がる・光の輪・光の柱・火・のぼっていく火の粉
      for (let i = 0; i < SIZE; i++) for (const b of [0, 1]) {
        const c = v.word[i], n = A.sky + b * SIZE + i; if (!out || !c) { ink.hide(n); continue; } const lift = Y.word - 1.45 * out + 3.9 * rise + Math.sin(time * 0.9 + i * 0.7) * 0.09 * out, e = spot(p, (b ? -1 : 1) * (cx(i) + ((i - 2) * (gap + 0.42) - cx(i)) * out + (i - 2) * 0.32 * rise), FACE - 0.2 - 1.5 * out + 1.9 * rise);
        ink.put(n, c, e.x, y0 + lift, e.z, 0.62 + 0.62 * out + 0.4 * rise, ry + b * PI, shade(amber, INK.warm, 0.2 + 0.2 * Math.sin(time * 1.3 + i)));
      }
      beam.visible = won > OPEN; if (beam.visible) { const w = 0.8 + 0.2 * Math.sin(time * 1.1); beam.scale.set(w, 26 * out + 0.01, w); }
      for (let i = 0; i < 3; i++) { const m = (won - OPEN - i * 0.45) / 2.2; if (m > 0 && m < 1) { const r = 1 + 13 * (1 - (1 - m) ** 2); wave.put(i, p.x, y0 + 0.16 + 0.1 * i, p.z, r, (1 - m) * 9, r); wave.tint(i, shade(INK.hot, INK.warm, m)); } else wave.hide(i); }
      flames.forEach(f => { f.on = won > 1; f.k = clamp(won - 1); });
      for (let i = 0; i < 16; i++) { const n = N * 2 + i, m = (time * 0.13 + i / 16) % 1, a = i * 2.4 + time * 0.25; if (!out) { dot.hide(n); continue; } const e = spot(p, Math.sin(a) * (2.4 + i % 3 * 0.5), SLAB.v - 0.5 + Math.cos(a) * 1.3); dot.put(n, e.x, y0 + 0.4 + m * 6.4, e.z, 0.034 * Math.sin(m * PI) * out + 0.001); dot.tint(n, INK.hot); }
    };
  },
  // 手帳の絵：浜③④の、石の裏（つきぬけた穴と、裏の帯）
  sketch(c, v, w) {
    const l = v.strips.filter(r => r.behind); if (!l.length) return; [...v.word].reverse().forEach((n, i) => { const x = w * (0.18 + i * 0.16); c.strokeStyle = 'rgba(170,195,230,0.6)'; c.lineWidth = 2; c.strokeRect(x - 17, 22, 34, 34); if (n) icon(c, n, x, 39, 30, '#9fd0ff'); });
    if (v.through) {                                                                  // ④：2 列。穴は、板の右はし
      l.forEach((r, k) => { const x = k < 2 ? 130 : 6, y = 104 + k % 2 * 66; c.fillStyle = 'rgba(120,150,190,0.16)'; c.fillRect(x, y - 25, 120, 50); icon(c, r.moon ? '丸月' : '丸', x + 104, y, 28, r.moon ? '#ffb35c' : '#9fd0ff'); (r.cells || []).forEach((n, j) => icon(c, n, x + 13 + j * 22, y, 23, v.full && r.lit ? '#ffb35c' : '#e8f1ff')); }); return;
    }
    l.forEach((r, k) => { const y = 92 + k * 52; c.fillStyle = 'rgba(120,150,190,0.16)'; c.fillRect(20, y - 21, w - 40, 42); if (r.moon) icon(c, '丸月', 52, y, 32, '#ffb35c'); const on = v.full && r.lit; c.fillStyle = on ? '#ffb35c' : 'rgba(170,195,230,0.5)'; c.beginPath(); c.arc(24, y, on ? 7 : 4, 0, 7); c.fill(); (r.cells || []).forEach((n, j) => icon(c, n, 88 + j * 36, y, 32, on ? '#ffb35c' : '#e8f1ff')); });
  },
};
