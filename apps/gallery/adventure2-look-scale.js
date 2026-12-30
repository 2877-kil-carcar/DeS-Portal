/* もふもふ冒険 2：いじわる天びん（scale）の見た目だけ。規則は adventure2-k-scale.js。口の説明は tools/adv2/README.md
   北に、狐の顔の石柱と木の腕の天びん・まん中に、記録をほるななめの石・その上のふちに灯・手前に、石と台・決め石の横に、同じ動きをする小さい天びん。
   石の中の光は、逃げたり、追いつめられたりする。石の手前の板には、2 つの見る石で見た物が、2 段にならぶ（上が見る石 1 の青、下が見る石 2 のだいだい）
   2 人用の盤は、皿か台のふちの色が、どちらの目の人の物かを表す。tag は、記録の石の左右に 2 つの目があって、量ったあと、順に開く */
import { MARK, ARM, BACK, DESK, BEAT, homeAt, total } from './adventure2-k-scale.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';

const PIVOT = 3.35, HANG = 1.6, TILT = 0.2, PAN = 1.12;                               // 腕の高さ・皿までの長さ・傾き・皿の半径
// 天びんが迷う秒・光が逃げる秒・追いつめた光が、あばれる秒／石 1 つの記号の数（はじめの 6 つは石と台、つぎの 12 は板の数：青・だいだい・狐）・逃げる光の尾・飛ぶ雪
const THINK = 0.42, FLY = 0.6, TRY = 0.9, INKS = 18, TAIL = 5, PUFF = 14;
const EYE = ['a', 'b'], COL = { a: '#8fd0ff', b: '#ffb066' };                          // 見る石 1 は青、見る石 2 はだいだい
const SEAT = [
  [[0, 0]], [[-0.42, 0], [0.42, 0]], [[-0.45, -0.26], [0.45, -0.26], [0, 0.44]], [[-0.42, -0.4], [0.42, -0.4], [-0.42, 0.4], [0.42, 0.4]]
];                                                                                    // 皿の上のならべ方（4 つまで）
const ring = (k, n) => { const a = k / n * Math.PI * 2; return [Math.sin(a) * 0.72, -Math.cos(a) * 0.72]; };
const seat = (k, n) => SEAT[n - 1]?.[k] || (n < 6 ? ring(k, n) : k < 1 ? [0, 0] : ring(k - 1, n - 1));

const mark = (c, v, i, x, y, size, col) => {
  if (i < v.n) { icon(c, MARK[i], x, y, size, col); return; }
  c.lineWidth = 3; c.strokeStyle = col; c.strokeRect(x - size * 0.36, y - size * 0.36, size * 0.72, size * 0.72); icon(c, String(v.iron), x, y, size * 0.72, col);
};
/* 記録の石の絵（512 × 224 の下地）：1 行に、左の皿の石・天びんの傾き・右の皿の石。まだ量っていない行は、うすい線だけ
   灯をともしなおしたあとは、前に量った、つぎの回の形が、うすく残る */
function ledger(c, v, hide) {
  for (let i = 0; i < v.moon; i++) icon(c, '丸月', 34 + i * 50, 34, 46, '#9fc4ff');
  const old = v.rows.filter(r => r.old).length, n = old + v.k, h = 224 / Math.max(n, 2), a = Math.min(h * 0.86, 62), top = (224 - h * n) / 2, faint = 'rgba(190,210,240,.22)';
  c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const r = i < v.rows.length - hide ? v.rows[i] : null, plan = i === v.rows.length ? v.next : null, y = top + (i + 0.5) * h, col = !r ? faint : r.old ? '#9fb6d6' : '#ffffff';
    c.strokeStyle = c.fillStyle = col; c.lineWidth = r ? 5 : 3; const e = a * 0.42, d = r ? r.t * a * 0.2 : 0;   // d：左の皿が下がる分
    c.beginPath(); c.moveTo(256 - e, y + d); c.lineTo(256 + e, y - d); c.moveTo(256, y); c.lineTo(256, y + a * 0.36); c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); c.arc(256 + s * e, y - s * d + a * 0.07, a * 0.13, 0, Math.PI); c.fill(); }
    const q = r || plan; if (!q) continue; const w = Math.min(a * 0.98, 190 / Math.max(q.l.length, q.r.length, 1)), ink = r ? col : 'rgba(190,210,240,.4)';
    for (const [l, s] of [[q.l, -1], [q.r, 1]]) l.forEach((j, k) => {
      mark(c, v, j, 256 + s * (e + a * 0.3 + (s < 0 ? l.length - 1 - k + 0.5 : k + 0.5) * w), y, Math.min(a, w) * 0.92, ink);
    });
    if (r?.lie) icon(c, '丸月', 256, y - a * 0.02, a * 0.9, '#ffb45c');
  }
}

export default {
  build(p, g, t, s) {
    const b = p.st[s], N = total(b), y = t.H(p.x, p.z), { THREE, INK } = t, col = l => t.col(...l);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), [V, W, UP] = [0, 0, 1].map(y => new THREE.Vector3(0, y, 0));
    const X = p.x, Z = p.z, zb = Z + BACK, home = Array.from({ length: N }, (_, i) => homeAt(p, b, i)), [dw, d0, d1] = DESK, f = t.form, m = t.mat;
    const block = t.many(g, f.block, m.stone, 10 + b.k), rock = t.many(g, f.ball, m.stone, b.n + 3), wood = t.many(g, f.box, m.wood, 9), pan = t.many(g, f.disc, m.wood, 4);
    const rim = t.many(g, f.hoop(1, 0.035), m.metal, 4), rod = t.many(g, f.box, m.metal, 8), base = t.many(g, f.disc, m.slate, N + b.n + 2, false), ink = t.signs(g, N * INKS + 3);
    const shell = b.hollow ? t.many(g, f.ball, m.ice, b.n) : rock;                       // 石の体。空っぽの石は、氷の玉
    const glow = t.many(g, f.lump, m.glow, 8 + N * TAIL + 10, false), halo = t.many(g, f.hoop(0.62, 0.035), m.glow, 2, false), snow = t.many(g, f.lump, m.snow, 7 + PUFF);
    const pairs = b.ice || [], nail = b.nail ?? -1, cool = b.kind === 'level' && !!b.eyes;   // cool：氷の中で止まっている石がある
    const two = cool || b.kind === 'tag', plate = pairs.length + (nail < 0 ? 0 : 1), blocks = plate + (two ? b.n : 0), ice = blocks && t.many(g, f.block, m.ice, blocks);
    const iron = b.iron && t.many(g, f.disc, m.metal, 2);
    // ななめにも置ける put／2 つの点をむすぶ棒
    const set = (o, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      o.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), W.set(sx, sy, sz))); o.instanceMatrix.needsUpdate = true;
    };
    const line = (o, i, a, c, thick) => {
      V.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const len = V.length(); Q.setFromUnitVectors(UP, V.divideScalar(len));
      o.setMatrixAt(i, M.compose(V.set((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2), Q, W.set(thick, len, thick))); o.instanceMatrix.needsUpdate = true;
    };
    // 石柱・狐の耳・記録の石・灯の台
    block.put(0, X, y - 0.2, zb, 1.9, 0.5, 1.4); block.put(1, X, y + 0.2, zb, 1.25, 0.35, 0.95);
    block.put(2, X, y + 0.4, zb, 0.62, PIVOT - 0.35, 0.56); block.put(3, X, y + PIVOT - 0.18, zb, 0.86, 0.34, 0.74);
    const ear = t.many(g, t.geo('scaleEar', () => new THREE.ConeGeometry(0.21, 0.62, 5).translate(0, 0.31, 0)), m.stone, 2);
    const slope = Math.atan2(1.35, d1 - d0), len = Math.hypot(1.35, d1 - d0), dz = Z + (d0 + d1) / 2; set(block, 7, X, y + 0.72, dz, dw * 2, 0.3, len, -slope);
    block.put(8, X, y - 0.2, dz + 0.42, dw * 1.9, 0.95, 1.1); block.put(9, X, y - 0.2, dz - 0.45, dw * 1.92, 0.5, 0.9);
    const lampX = k => X - (k - (b.k - 1) / 2) * 0.62; for (let k = 0; k < b.k; k++) block.put(10 + k, lampX(k), y + 1.35, Z + d1 - 0.1, 0.36, 0.34, 0.34);
    const page = t.picture(g, X, y + 0.72 + 0.31 * Math.cos(slope), dz - 0.31 * Math.sin(slope), 1, Math.PI), sheet = page.material.map.image;
    page.rotation.set(Math.PI / 2 - slope, Math.PI, 0); page.scale.set(dw * 1.94, len * 0.94, 1);
    sheet.width = 1024; sheet.height = 448; sheet.getContext('2d').scale(4, 1.75);      // 横長の、こまかい絵にする（描く側は 256 × 256 のまま）
    [
      [X, y + PIVOT + 0.98, zb + 0.08, 0.36, 0.1, 0.32], [X - 0.72, y + 0.27, zb - 0.45, 0.4, 0.13, 0.32], [X + 0.7, y + 0.27, zb + 0.4, 0.44, 0.15, 0.34],
      [X - dw + 0.35, y + 1.5, Z + d1 + 0.08, 0.5, 0.13, 0.2], [X + dw - 0.5, y + 1.5, Z + d1 + 0.08, 0.62, 0.14, 0.2],
      [X - dw, y + 0.02, dz - 0.3, 0.4, 0.2, 0.9], [X + dw, y + 0.02, dz + 0.1, 0.42, 0.22, 1]
    ].forEach((q, i) => { snow.put(i, ...q); });
    const goal = [b.goal ?? []].flat(); home.forEach((e, i) => { const r = goal.includes(i) ? 0.78 : 0.5; if (i !== nail) base.put(i, e.x, y + 0.02, e.z, r, 0.1, r); });
    const tint = Array.from({ length: b.n }, (_, i) => { const k = 0.95 + 0.22 * Math.sin(i * 5.1 + s), w = 0.09 * Math.sin(i * 3.3 + 1); return col([k + w, k, k - w * 0.8]); });
    const blue = col([0.35, 1.05, 2.4]), orange = col([2.6, 1.05, 0.25]), white = col([1, 1, 1]), amber = col([2.6, 1.7, 0.75]), frost = col([0.9, 1.7, 2.7]), bright = col([2.3, 2.7, 3.3]), sun = col([4.2, 2.6, 0.9]), sky = col([1.1, 2.7, 4.6]);
    const sight = { a: col([0.85, 2, 3.6]), b: col([3.6, 1.8, 0.6]) }, fresh = { a: sky, b: sun };   // 見る石 1・2 の色／いま変わった所
    const ember = col([3.4, 2.1, 0.8]), gold = col([4, 2.1, 0.45]), pale = col([0.3, 0.75, 1.7]);   // まだ光の入れる石の台／糸：のこす物・いらない物
    const eyeAt = [1, -1].map(d => [X + d * (dw + 0.85), Z - 0.2]); if (b.kind === 'tag') eyeAt.forEach(([x, z], k) => { base.put(N + b.n + k, x, y + 0.04, z, 0.66, 0.12, 0.66); base.tint(N + b.n + k, k ? orange : blue); });
    // 2 人用：level は、左の皿のふちが青・右がだいだい。tag は、台のふちが、その数を知っている目の色
    if (b.kind === 'level') { rim.tint(0, blue); rim.tint(1, orange); }
    if (b.kind === 'tag') for (let i = 0; i < b.n; i++) base.tint(i, b.own.includes(i) ? blue : orange);
    [white, col([1.7, 1.75, 1.85]), col([0.12, 0.13, 0.16])].forEach((c, i) => rock.tint(b.n + i, c));   // 狐の頭・白い鼻すじ・黒い鼻先
    const { warm, cold: eyes } = INK;
    // at 石ごとのいまの場所と、動きだした所／lean 腕の傾き・speed／think 迷っている残り秒／prop つっかえ棒の出ぐあい
    // flee 光が動きはじめてからの秒・runs その [から, へ]／fell だめだった時からの秒／won 解けてからの秒
    const at = home.map(e => ({ x: e.x, y, z: e.z, k: 1, from: null, to: -1 }));
    let first = true, lean = 0, speed = 0, think = 0, prop = 1, rows = 0, sign = '', flee = 9, runs = [], was = [], won = 0, grin = 0, fell = 0;
    return (v, q, time, dt) => {
      const late = THINK + (v.wave.length - 1) * BEAT, done = v.over && (v.kind !== 'tag' || first || flee > late), one = v.kind === 'heavy' || v.kind === 'odd', shine = v.air ? sky : sun, lost = v.wrong || v.miss && v.lits.length > 0 && !v.rest.length;
      if (first) { rows = v.rows.length; lean = v.tilt == null ? 0 : v.tilt * TILT; prop = v.tilt == null ? 1 : 0; }
      if (v.rows.length > rows) { think = v.tie ? THINK * 3 : THINK; if (v.kind === 'tag') flee = 0; } rows = v.rows.length; think = Math.max(0, think - dt); won = done ? first ? 9 : won + dt : 0; fell = lost ? fell + dt : 0;
      const free = v.tilt != null, want = free && !think ? v.tilt * TILT : think ? Math.sin(time * 21) * 0.075 : 0, h = Math.min(dt, 0.03);
      speed += ((want - lean) * 130 - speed * 13) * h; lean += speed * h; prop += ((free ? 0 : 1) - prop) * Math.min(1, dt * 12);
      // 光が動いたら、飛ばす：見えている光・逃げた光・2 つの目に見える物（量った時だけ）
      const now = v.to >= 0 ? v.pick + '>' + v.to : v.lits.length ? 'l' + v.lits.join() + v.air : v.plain ? 'p' + v.pick : 'e' + v.rows.length + JSON.stringify(v.shift);
      if (now !== sign) {
        const gone = was.filter(i => !v.lits.includes(i)), came = v.lits.filter(i => !was.includes(i));
        runs = first ? [] : v.to >= 0 ? [[v.pick, v.to, sun]] : v.lits.length ? gone.slice(0, came.length).map((i, k) => [i, came[k], shine])
          : EYE.flatMap(e => v.kind === 'level' ? v.shift[e].map(r => [...r, fresh[e]]) : []); sign = now; flee = first ? 9 : 0;
      }
      was = v.lits; flee += dt; grin = v.laugh && (v.kind !== 'tag' || v.wake && flee > late) ? grin + dt : 0; const flying = runs.length > 0 && flee < FLY;
      // 腕・皿・くさり・つっかえ棒
      set(wood, 0, X, y + PIVOT, zb - 0.02, ARM * 2 + 0.34, 0.2, 0.24, 0, 0, -lean);
      const ends = [1, -1].map(k => [X + k * ARM * Math.cos(lean), y + PIVOT - k * ARM * Math.sin(lean)]), low = ends.map(e => e[1] - HANG);
      ends.forEach(([ex, ey], k) => {
        pan.put(k, ex, low[k], zb, PAN, 0.08, PAN); rim.put(k, ex, low[k] + 0.05, zb, PAN, 1.3, PAN); rim.put(2 + k, ex, ey - 0.02, zb, 0.1);
        for (const j of [0, 1, 2]) {
          const a = j * 2.094 + 0.52; line(rod, k * 3 + j, [ex, ey, zb], [ex + Math.sin(a) * PAN * 0.97, low[k] + 0.05, zb + Math.cos(a) * PAN * 0.97], 0.045);
        }
        for (const j of [0, 1]) {
          const h = (low[k] - y) * prop; if (prop > 0.03) wood.put(1 + k * 2 + j, ex + (j ? 0.45 : -0.45), y + h / 2, zb, 0.15, h, 0.15); else wood.hide(1 + k * 2 + j);
        }
      });
      // 狐：いつもは、顔を左の皿（+x）のほうへ少し向けている。tag では、ねむっているか（正直に傾くので）、まっすぐ前を見ている。迷っている間は、顔が左右にうごく。わらう時は、頭をゆらして、目が細くなる。負けると、耳がたれる（droop）
      const bob = grin && grin < 1.6 ? Math.abs(Math.sin(grin * 11)) * 0.07 : 0, look = think ? Math.sign(Math.sin(time * 16)) * 0.3 : b.kind === 'tag' ? 0 : 0.5, hy = y + PIVOT + 0.56 + bob;
      const face = (x, z) => [X + x * Math.cos(look) - z * Math.sin(look), zb + x * Math.sin(look) + z * Math.cos(look)];   // 顔の上の所（x 横・z 前がマイナス）を、look だけ左へまわす
      const nap = v.kind === 'tag' && !v.wake, droop = nap ? 0 : Math.min(1, Math.max(0, (won - (one ? TRY : 0.2)) * 3));
      rock.put(b.n, X, hy, zb, 0.62, 0.48, 0.54, 0.4); const [nx, nz] = face(0, -0.56), [tx, tz] = face(0, -0.96);   // 鼻先を長く：真上からでも、向きが分かる
      rock.put(b.n + 1, nx, hy - 0.1, nz, 0.22, 0.19, 0.42, -look); rock.put(b.n + 2, tx, hy - 0.04, tz, 0.08);
      for (const k of [-1, 1]) set(ear, +(k > 0), X + k * 0.36, hy + 0.27, zb + 0.04, 1.3, 1.25, 0.8, -0.1, 0, -k * (0.3 + 0.95 * droop));
      for (const k of [0, 1]) {
        const [ex, ez] = face(k ? 0.27 : -0.27, -0.47), s = 1 / Math.hypot((ex - X) / 0.62, (ez - zb) / 0.54, 0.22);   // s：頭の面の上へ出す
        glow.put(k, X + (ex - X) * s, hy + 0.1, zb + (ez - zb) * s, 0.1, done || nap ? 0.008 : grin ? 0.02 : 0.05, 0.03); glow.tint(k, grin ? warm : eyes);
      }
      // 灯：のこりの分だけ、光る
      for (let k = 0; k < 4; k++) {
        if (k >= v.k) { glow.hide(2 + k); continue; } const on = k < v.left, r = on ? 0.15 : 0.12;
        glow.put(2 + k, lampX(k), y + 1.84, Z + d1 - 0.1, r, on ? 0.23 + Math.sin(time * 9 + k * 2) * 0.02 : 0.09, r); glow.tint(2 + k, on ? warm : INK.dark);
      }
      // 石：台か皿へ、弧をえがいて動く。光を追いつめた石・逃げた先の石は、しずむか、浮く
      const turn = Math.max(0, Math.floor((flee - THINK) / BEAT)), now0 = turn < v.wave.length - 1 ? v.wave[turn] : null;   // tag：目が考えている間は、その回の数（now0）を見せる
      // tag の 2 つの目：分かった目は、大きく開いて光る。まよっている目は、小さく暗い
      if (v.kind === 'tag') eyeAt.forEach(([x, z], k) => {
        const seen = v.wave.length && flee < late + 0.45 ? v.wave[Math.floor((flee - THINK - 0.45) / BEAT)]?.open[k] : v.open[k];
        ink.put(N * INKS + 1 + k, '目', x, y + 0.13, z, seen ? 1.35 + 0.06 * Math.sin(time * 5) : 0.72, 0, seen ? fresh[EYE[k]] : INK.dim, true);
      });
      const on = [1, 2].map(d => v.now.flatMap((n, i) => n === d ? [i] : [])), dark = q.night > 0.5;
      for (let i = 0; i < N; i++) {
        const a = at[i], d = v.now[i], l = d && on[d - 1], [ox, oz] = d ? seat(l.indexOf(i), l.length) : [0, 0], key = d + ':' + (l ? l.join() : '');
        const x = d ? ends[d - 1][0] - ox : home[i].x, z = d ? zb + oz : home[i].z, h = d ? low[d - 1] + 0.05 : y + 0.04;
        if (a.to !== key) { a.from = first ? null : [a.x, a.y, a.z]; a.far = !first && a.to[0] !== key[0]; a.to = key; a.k = first ? 1 : 0; }
        a.k = Math.min(1, a.k + dt / (a.far ? 0.42 : 0.2)); const e = a.k * a.k * (3 - 2 * a.k), f = a.from || [x, h, z];
        a.x = f[0] + (x - f[0]) * e; a.z = f[2] + (z - f[2]) * e; a.y = f[1] + (h - f[1]) * e;
        const own = v.lits.includes(i), hit = i === v.to ? flee - FLY : own && lost ? fell - 0.3 : own && done ? won - TRY : -1;
        const sink = hit <= 0 ? 0 : (v.air ? 0.45 * (1 + Math.sin(time * 3) * 0.1) : -0.17) * Math.min(1, hit * 6);
        const stir = v.kind === 'tag' && EYE.some(e => v.shift[e].flat().includes(i)) || v.plain && v.pick === i;
        const jump = stir && flee < 0.6 ? Math.sin(flee / 0.6 * Math.PI) * 0.3 : 0;
        const size = d ? 0.36 : 0.43, py = a.y + (a.far ? Math.sin(a.k * Math.PI) * 0.9 : 0) + sink + jump, held = own && !flying && !v.over && v.to < 0;
        const lit = held || hit > 0 || v.to >= 0 && i === v.pick && flee < FLY * 0.4 || done && !one;
        const tone = lit ? shine : dark ? INK.cold : bright, sy = i < b.n ? size * 0.62 : 0.36;
        const put = (j, ...o) => ink.put(i * INKS + j, ...o), hide = j => ink.hide(i * INKS + j);
        if (v.gap && i === b.n) { iron.hide(0); iron.hide(1); for (let j = 0; j < INKS; j++) hide(j); continue; }   // おもりは、台にはめるまで、ない
        if (i < b.n) { shell.put(i, a.x, py + sy * 0.86, a.z, size, sy, size * 0.94, i * 1.7); shell.tint(i, held || hit > 0 ? v.air ? frost : amber : tint[i]); }
        else { iron.put(0, a.x, py + 0.19, a.z, 0.33, 0.38, 0.33); iron.put(1, a.x, py + 0.45, a.z, 0.13, 0.16, 0.13); }
        // 石の記号：上に寝かせた字と、手前の字。真上からも、ななめからも読める
        const name = i < b.n ? MARK[i] : String(b.iron); put(0, name, a.x, py + sy * (i < b.n ? 1.9 : 1.5) + 0.015, a.z, size * 1.85, 0, tone, true);
        put(1, name, a.x, py + sy * 0.95, a.z - size * (i < b.n ? 0.99 : 0.8), size * 1.3, Math.PI, tone);
        // 台の手前の板：2 つの見る石で見た、光のつぶか、数の札。量って変わった所は、しばらく明るい
        if (i < b.n) if (EYE.some(e => v.eyes[e])) {
          const still = v.still.includes(i), more = v.wake ? 0.26 : 0; base.put(N + i, home[i].x, y + (still ? 0.09 : 0.03), home[i].z - 0.94 - more, 0.4, 0.1, 0.57 + more);
          if (still) ice.put(plate + i, home[i].x, y - 0.04, home[i].z - 0.94 - more, 1.02, 0.14, 1.36 + more * 2);   // 黒い板は、氷のわくの上（点が、氷の色にまぎれないように）
        } else { base.hide(N + i); if (two) ice.hide(plate + i); }
        [...EYE, ...(v.wake ? ['fox'] : [])].forEach((e, k) => {
          const l = i < b.n && (now0 ? now0[e] : k > 1 ? v.fox : v.eyes[e])?.[i] || [], z = home[i].z - 0.68 - k * 0.52, still = v.still.includes(i), dot = v.kind === 'level';
          const hot = k < 2 && v.shift[e].flat().includes(i) && Math.sin(time * 7) > -0.4, tone = k > 1 ? bright : v.shut[e] ? INK.dark : hot ? fresh[e] : sight[e], sway = dot && !still ? Math.sin(time * 2.6 + i * 2 + k) * 0.06 : 0;
          for (let j = 0; j < 4; j++) {                                                // ありえる数がいくつもあれば、小さく 2 列にならべる
            const n = l[j], o = 6 + k * 4 + j; if (!n) { hide(o); continue; }
            const many = l.length > 1, dx = many ? (j % 2 ? -0.15 : 0.15) : 0, dz = l.length > 2 ? (j > 1 ? -0.11 : 0.11) : 0;
            put(o, dot ? '点' + n : String(n), home[i].x + sway + dx, y + (still ? 0.16 : 0.1), z + dz, dot ? 0.95 : many ? 0.42 : 0.68, 0, tone, true);
          }
        });
        // 皿へ行った石の台：石の記号と、どちらの皿へ行ったか
        if (d && i !== nail) {
          const way = d === 1 ? 1 : -1; put(2, name, home[i].x, y + 0.085, home[i].z, 0.72, 0, INK.dim, true);
          put(4, '矢', home[i].x + way * 0.6, y + 0.12, home[i].z, 0.62, way * Math.PI / 2, INK.dark, true);
        } else { hide(2); hide(4); }
        if (goal.includes(i)) put(5, '決め', a.x, a.y + 0.1, a.z, d ? 1.2 : 1.62, 0, INK.hot, true); else hide(5);
      }
      pairs.forEach(([i, j], k) => {
        const a = at[i], c = at[j], up = a.far ? Math.sin(a.k * Math.PI) * 0.9 : 0;
        ice.put(k, (a.x + c.x) / 2, Math.min(a.y, c.y) - 0.02 + up, (a.z + c.z) / 2, Math.hypot(a.x - c.x, a.z - c.z) + 0.95, 0.3, 0.9, Math.atan2(c.z - a.z, a.x - c.x));
      });
      if (nail >= 0) ice.put(pairs.length, at[nail].x, low[0] - 0.05, at[nail].z, 0.98, 0.34, 0.92, 0.4);
      // まだ光の入れる石：台のふちが明るい。光が 2 つなら、入れる組の台を、糸でむすぶ：のこす物は太い金、いらない物は細い青。切れた金の糸は、暗いあとになる
      const web = v.keep.length > 0, can = new Set(v.may.flat()), has = (l, r) => l.some(o => o.join() === r.join()), lines = web ? [...v.may, ...v.keep.filter(r => !has(v.may, r))] : [];
      if (one) for (let i = 0; i < b.n; i++) if (i !== nail) base.tint(i, can.has(i) && !web ? ember : white);
      for (let k = 0; k < 10; k++) {
        const r = lines[k], j = 8 + N * TAIL + k; if (!r) { glow.hide(j); continue; } const [a, c] = r.map(i => home[i]), dx = c.x - a.x, dz = c.z - a.z, lost = k >= v.may.length;
        const own = has(v.keep, r), thick = lost ? 0.03 : own ? 0.075 + (done ? 0.03 + 0.02 * Math.sin(time * 6) : 0) : 0.035;
        set(glow, j, (a.x + c.x) / 2, y + (own ? 0.16 : 0.13), (a.z + c.z) / 2, thick, 0.04, Math.hypot(dx, dz) / 2, 0, Math.atan2(dx, dz)); glow.tint(j, lost ? INK.dark : own ? gold : pale);
      }
      // 逃げる光
      for (let k = 0; k < N * TAIL; k++) {
        const r = runs[Math.floor(k / TAIL)], j = k % TAIL, f = flee / FLY - j * 0.06; if (!r || f < 0 || flee > FLY) { glow.hide(8 + k); continue; }
        const a = at[r[0]], c = at[r[1]], e = f * f * (3 - 2 * f); glow.tint(8 + k, r[2]);
        glow.put(8 + k, a.x + (c.x - a.x) * e, a.y + 0.45 + Math.sin(f * Math.PI) * 1.2, a.z + (c.z - a.z) * e, 0.17 * (1 - j * 0.17) + 0.03 * Math.sin(time * 40));
      }
      // 石に宿っている光（2 つまで）：石の上で、ゆれる。逃げ場が残ると、石から石へ、とび回る（hop）
      // 追いつめられると、2 回とび出そうとして、もどってくる（out）
      for (const j of [0, 1]) {
        const { length: n } = v.rest, i = (Math.floor(time * 2.2) + j) % n, a = at[n ? v.rest[i] : v.lits[j]], c = n ? at[v.rest[(i + 1) % n]] : a;
        if (!a || flying || v.to >= 0 || j >= v.lits.length) { glow.hide(6 + j); continue; }
        const hop = n ? time * 2.2 % 1 : 0, f = done ? Math.min(won, TRY) / TRY * 2 : 2, out = f < 2 ? Math.sin(f % 1 * Math.PI) : 0, flick = 0.02 * Math.sin(time * 13);
        const high = (done && won > TRY ? 0.3 : 0.62) + out * 0.55 + Math.sin(hop * Math.PI) * 0.5 + Math.sin(time * 5 + j) * 0.03 + (v.air ? 0.08 : 0);
        glow.put(6 + j, a.x + (c.x - a.x) * hop + (f < 1 ? 0.75 : -0.75) * out, a.y + (c.y - a.y) * hop + high, a.z + (c.z - a.z) * hop + 0.3, 0.13 + flick, 0.17 + flick, 0.13);
        glow.tint(6 + j, shine);
      }
      // 光のある石：足もとの輪と、しずんだ時に飛ぶ雪。つりあわせた・札を守りきった時は、皿のふちが光る
      const hot = v.to >= 0 ? [v.to] : lost || done && one ? v.lits : [], hit = !hot.length ? -1 : v.to >= 0 ? flee - FLY : lost ? fell - 0.3 : won - TRY;
      for (const j of [0, 1]) {
        const a = at[hot[j]]; halo.tint(j, shine);
        if (a && hit > 0) halo.put(j, a.x, a.y + 0.12, a.z, 1 + 0.25 * Math.exp(-hit * 5) + 0.05 * Math.sin(time * 6));
        else if (done && !one) halo.put(j, ends[j][0], low[j] + 0.09, zb, PAN / 0.62 * (1.04 + 0.5 * Math.exp(-won * 4)), 1.5); else halo.hide(j);
      }
      for (let j = 0; j < PUFF; j++) {
        const a = at[hot[j % Math.max(1, hot.length)]], f = hit / 0.7, w = j * 2.4, r = 0.45 + f * (0.7 + 0.3 * Math.sin(j * 5));
        if (!a || hit <= 0 || f >= 1 || v.air) { snow.hide(7 + j); continue; }
        snow.put(7 + j, a.x + Math.cos(w) * r, a.y + 0.1 + Math.sin(f * Math.PI) * (0.55 + 0.25 * Math.sin(j * 3.1)), a.z + Math.sin(w) * r, 0.12 * (1 - f));
      }
      // 額の月：うそだった回が分かると、光が消えて、記録の石へうつる
      const spent = v.rows.some(r => r.lie), moon = grin ? INK.hot : spent ? INK.dark : INK.cold;
      if (v.moon) ink.put(N * INKS, '丸月', X, y + PIVOT - 0.85, zb - 0.34, 1.05, Math.PI, moon);
      // 決め石の横の小さい天びん：大きい天びんと同じ動き。背を向けていても、傾きが分かる
      const mx = p.commit.x - 1.25, mz = p.commit.z + 0.1, my = t.H(mx, mz), arm = 0.55, tilt = lean * 1.5;
      wood.put(7, mx, my + 0.6, mz, 0.12, 1.3, 0.12); set(wood, 8, mx, my + 1.25, mz, arm * 2.1, 0.07, 0.08, 0, 0, -tilt);
      for (const j of [0, 1]) {
        const e = j ? -arm : arm, ex = mx + e * Math.cos(tilt), ey = my + 1.25 - e * Math.sin(tilt); pan.put(2 + j, ex, ey - 0.42, mz, 0.27, 0.04, 0.27);
        line(rod, 6 + j, [ex, ey, mz], [ex, ey - 0.42, mz], 0.03);
      }
      const hide = think ? 1 : 0; page.draw(JSON.stringify([v.rows, v.next, hide]), c => { c.scale(0.5, 256 / 224); ledger(c, v, hide); }); first = false;
    };
  },
  sketch(c, v, w, key) {
    const ink = '#cfe3ff', gold = '#ffc46b', soft = 'rgba(207,227,255,.55)';
    const egg = (x, y, r, fill) => { c.beginPath(); c.ellipse(x, y, r, r * 0.72, 0, 0, 7); c.fillStyle = fill; c.fill(); };
    const beam = (x, y, e, d, half) => {                                               // まっすぐな天びん
      c.strokeStyle = ink; c.lineWidth = w / 50; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - e, y); c.lineTo(x + e, y); c.moveTo(x, y); c.lineTo(x, y + d * 1.5); c.stroke();
      for (const s of [-1, 1]) {
        const px = x + s * e; c.lineWidth = w / 110; c.beginPath(); c.moveTo(px - half, y + d); c.lineTo(px, y); c.lineTo(px + half, y + d); c.stroke();
        c.lineWidth = w / 50; c.beginPath(); c.moveTo(px - half * 1.13, y + d); c.lineTo(px + half * 1.13, y + d); c.stroke();
      }
    };
    // 見る石：台のならびに、その目に見える、光のつぶ（level）か、札の数（tag）
    if (EYE.includes(key)) {
      const l = v.eyes[key]; if (!l) return; const a = w * 0.92 / Math.max(3, Math.max(...v.lay.map(k => k[0])) * 2 + 1), two = v.lay.some(k => k[1] !== v.lay[0][1]);
      v.lay.forEach(([x, r], i) => {
        const px = w * 0.5 + x * a, py = w * 0.5 + (two ? Math.sign(r) * w * 0.22 : 0), hot = v.shift[key].flat().includes(i);
        egg(px, py, a * 0.47, 'rgba(150,175,215,.35)'); icon(c, MARK[i], px, py - a * 0.36 - w * 0.045, a * 0.5, ink);
        const col = v.shut[key] ? soft : hot ? '#ffffff' : COL[key]; 
        if (l[i].length < 2) { icon(c, (v.kind === 'level' ? '点' : '') + l[i][0], px, py + a * 0.03, a * 0.86, col); return; }
        l[i].forEach((n, j) => icon(c, String(n), px + (j % 2 ? 0.17 : -0.17) * a, py + a * 0.03 + (l[i].length > 2 ? (j > 1 ? 0.15 : -0.15) * a : 0), a * 0.42, col));
      });
      return;
    }
    // 糸の盤：盤と同じならびの石と、のこす糸だけ
    if (v.keep.length) {
      const [x, y] = [0, 1].map(k => i => w * (0.5 + (v.lay[i][k] - (k ? 0.06 : 0)) * (v.n > 4 ? 0.27 : 0.37))), line = ([i, j]) => { c.beginPath(); c.moveTo(x(i), y(i)); c.lineTo(x(j), y(j)); c.stroke(); };
      c.lineCap = 'round'; c.strokeStyle = gold; c.lineWidth = w / 26; v.keep.forEach(line);
      v.lay.forEach((_, i) => { egg(x(i), y(i), w * 0.1, '#33445e'); egg(x(i), y(i), w * 0.09, '#5d7596'); icon(c, MARK[i], x(i), y(i), w * 0.13, '#ffffff'); }); return;
    }
    if (v.kind === 'heavy' || v.kind === 'odd') {
      const n = v.n, a = w * 0.88 / n, r = Math.min(a * 0.42, w * 0.13), own = [Math.floor(n / 2)];
      const scene = (y, d) => {                                                       // d：1 しずむ・−1 浮く
        c.strokeStyle = soft; c.lineWidth = w / 80; c.beginPath(); c.moveTo(w * 0.05, y); c.lineTo(w * 0.95, y); c.stroke();
        for (let i = 0; i < n; i++) {
          const x = w * 0.06 + (i + 0.5) * a, mine = own.includes(i), py = y - r * 0.6 + (mine ? d * r * 1.1 : 0);
          egg(x, py, r, !mine ? ink : d > 0 ? gold : '#8fd0ff'); if (!mine) continue;
          if (v.goal.length) icon(c, '決め', x, d > 0 ? y + r * 0.45 : py, r * 4.4, '#ff9a3c'); if (d < 0) continue;
          c.fillStyle = 'rgba(14,22,36,.75)'; c.fillRect(x - r * 1.1, y + w * 0.006, r * 2.2, r * 1.5); egg(x, py, r * 0.98, 'rgba(255,196,107,.55)');
          c.strokeStyle = gold; c.lineWidth = w / 100;
          for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 1.15, y); c.lineTo(x + s * r * 1.45, y + r * 0.5); c.stroke(); }
        }
      };
      if (v.up) scene(w * 0.58, -1); else if (v.kind === 'heavy') scene(w * (v.moon ? 0.3 : 0.55), 1);
      else {
        scene(w * 0.3, 1); c.strokeStyle = 'rgba(207,227,255,.3)'; c.setLineDash([w / 40, w / 40]);
        c.beginPath(); c.moveTo(w * 0.1, w * 0.52); c.lineTo(w * 0.9, w * 0.52); c.stroke();
        c.setLineDash([]); scene(w * 0.82, -1);
      }
      // 灯の輪：この段で量る回の分だけあって、そのうち 1 つだけが月（うそ）。順番に見えないように、輪にする
      const l = v.moon ? v.rows.filter(r => r.old).length + v.k : 0;
      for (let i = 0; i < l; i++) {
        const turn = (i / l + 0.09) * Math.PI * 2, r = w * 0.15;
        icon(c, i ? '火' : '丸月', w * 0.5 + Math.sin(turn) * r, w * 0.75 - Math.cos(turn) * r * 0.85, w * 0.15, i ? gold : '#9fc4ff');
      }
      return;
    }
    // 見る石の目が 2 つ。level：同じ天びんを見ている（皿の石は、重さの大きさ）
    if (v.kind === 'level') {
      for (const [x, e] of [[0.2, 'a'], [0.8, 'b']]) {
        icon(c, '目', w * x, w * 0.83, w * 0.27, COL[e]); if (v.still.length === v.n) icon(c, '雪', w * x, w * 0.63, w * 0.15, '#dff1ff');
      }
      const y = w * 0.2, e = w * 0.25, d = w * 0.26, l = [...v.set].sort((a, b) => b - a), n = Math.ceil(l.length / 2);
      beam(w / 2, y, e, d, w * 0.15); l.forEach((k, i) => {
        const s = i % 2 ? 1 : -1, j = i >> 1, m = s < 0 ? n : l.length - n, x = w / 2 + s * e + (j % 2 - (Math.min(m, 2) - 1) / 2) * w * 0.12;
        egg(x, y + d - w * 0.045 - (j >> 1) * w * 0.075, w * (0.02 + 0.014 * k), k === l[0] ? gold : ink);
      });
      c.strokeStyle = soft; c.lineWidth = w / 110; c.setLineDash([w / 50, w / 40]);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w * (0.5 + s * 0.24), w * 0.74); c.lineTo(w * (0.5 + s * 0.08), w * 0.52); c.stroke(); }
      c.setLineDash([]); return;
    }
    // tag：上は、半分とじた目と、しるしの重なった石。天びんの下では、どちらの目も開いて、みんな 1 つずつ。狐が起きている段は、いちばん下に、しるしが重なったままの狐
    const n = v.n, a = w * 0.42 / Math.min(n, 4), rows = Math.ceil(n / 4), order = [...v.own, ...v.now.flatMap((_, i) => i < n && !v.own.includes(i) ? [i] : [])], fox = v.wake;
    const stone = (x, y, one, col) => {
      egg(x, y, a * 0.44, 'rgba(150,175,215,.3)'); if (one) egg(x, y, a * 0.2, col); else for (const [u, h] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) egg(x + u * a * 0.17, y + h * a * 0.13, a * 0.1, col);
    };
    for (const [y0, last] of [[0.02, false], [fox ? 0.5 : 0.66, true]]) for (const [x0, e] of [[0.04, 'a'], [0.54, 'b']]) {
      const ex = w * (x0 + 0.21), ey = w * (y0 + 0.07); icon(c, '目', ex, ey, w * (last ? 0.19 : 0.14), last ? COL[e] : soft);
      if (!last) { c.fillStyle = '#1b2537'; c.fillRect(ex - w * 0.08, ey - w * 0.075, w * 0.16, w * 0.07); c.strokeStyle = soft; c.lineWidth = w / 90; c.beginPath(); c.moveTo(ex - w * 0.06, ey - w * 0.004); c.lineTo(ex + w * 0.06, ey - w * 0.004); c.stroke(); }
      order.forEach((id, i) => stone(w * x0 + (i % 4 + 0.5) * a, w * (y0 + (rows > 1 ? 0.17 : 0.2)) + Math.floor(i / 4) * w * 0.1, last || v.own.includes(id) === (e === 'a'), COL[e]));
    }
    beam(w / 2, w * (fox ? 0.36 : 0.46), w * 0.13, w * (fox ? 0.06 : 0.09), w * 0.07);
    if (fox) {                                                                        // 狐の顔（記号の「狐」は足あとなので、ここでかく）：耳 2 つ・ほお・とがった鼻・目
      const at = (x, y) => [w * (0.2 + x * 0.1), w * (0.87 + y * 0.1)]; c.fillStyle = ink; c.beginPath();
      [[-0.95, -0.95], [-0.3, -0.5], [0.3, -0.5], [0.95, -0.95], [0.8, 0.1], [0, 0.95], [-0.8, 0.1]].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...at(...q))); c.fill();
      for (const x of [-0.36, 0.36]) { c.fillStyle = '#1b2537'; c.beginPath(); c.arc(...at(x, -0.05), w * 0.015, 0, 7); c.fill(); } order.forEach((_, i) => stone(w * 0.4 + (i + 0.5) * a * 1.25, w * 0.88, false, ink));
    }
  },
};
