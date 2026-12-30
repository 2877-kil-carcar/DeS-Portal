/* もふもふ冒険 2 の題の絵と、終わりの場面の 2D の絵。3D の上に重ねる 1 枚の canvas に描く（夜の霧で字がうすくならない・字の大きさを画面に合わせられる）
   題の下の飾り線は、はじめから、島の名まえ（木・うず・星・うず・木）。石の記号とはちがう描き方で、題の画面にだけ出す（地図や手帳に出すと、63 の答えが先に見える）
   秒は、「島を呼ぶ」を押してから。hold の所で止まって、見ている人が 1 字ずつ名まえを呼び、そのあと、絵の中から島の返事（飾り線）をさがしてさわるのを待つ。カメラ・操作・3D の月・音は、adventure2.html の film がする */
import { ISLAND, LETTERS, STAIRS, BEAT, GO, ISLE, turns, still } from './adventure2-k-grand.js?v=5.00';
import { icon, HUE, place } from './adventure2-parts.js?v=5.00';

const FONT = "'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif", TAU = Math.PI * 2, SNOW = '#f2f7ff', PALE = '#c9dbf6', GOLD = '#ffd08a';
const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const t = clamp(v); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, span = (t, a, b) => ease((t - a) / (b - a));
const ink = (c, alpha, draw) => { if (alpha < 0.01) return; c.save(); c.globalAlpha *= clamp(alpha); draw(); c.restore(); }, disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

// ── 終わりの場面の、秒の表 ──
// start 字が飛ぶ（ここから始まる）／arrive カメラが着く／moon 月がのぼりはじめ、空に着く／skip ここから「とばす」が出る／hold 「名もなき」が落ちた所。5 字呼んで、島の返事を見つけるまで、止まって待つ
export const FILM = { start: GO / 10, arrive: 6.3, moon: [14.8, 16.8], skip: 11, hold: 18.2, end: 36.5 };
const HINT = 13;                                                                      // 返事が見つからないまま、この秒がすぎたら、飾り線が少し光る
const SKY = ISLE / 10, BAR = BEAT / 10, HUSH = SKY + BAR * 5, shine = i => 18.4 + (4 - i) * 0.42;   // 空の踊り・1 拍・踊りの終わり・飾り線が光る（島の返事なので、うしろの字から。それでも、同じ名まえになる）
// 音 [秒, 高さ, 大きさ]：空の踊り・島の返事。題に入る字（TUNE）は、呼んだ時に鳴らす。どれも、お祝いと同じ 5 つの音
export const TUNE = ISLAND.map(c => LETTERS.indexOf(c));
const READ = ['き', 'うず', 'ほし', 'うず', 'き'];                                      // 名まえの、読み方
export const CUES = [...TUNE.map((n, i) => [SKY + i * BAR, n, 1]), ...TUNE.map((n, i) => [shine(i) + 0.1, n + 5, 0.4])].sort((a, b) => a[0] - b[0]);

// ── 飾り線：雪をかぶった木・風のうず・きらめき・風のうず・木（−50〜50 のます目）──
const path = d => new Path2D(d), FIR = path('M0,-44 L-16,-18 L-8,-18 L-26,8 L-13,8 L-36,36 L36,36 L13,8 L26,8 L8,-18 L16,-18 Z M0,36 L0,48'),
  CAPS = path('M-9,-29 Q-3,-23 1,-29 Q5,-24 9,-29 M-18,-3 Q-11,4 -5,-3 Q1,4 7,-3 Q12,3 18,-3 M-26,24 Q-18,31 -11,24 Q-3,31 4,24 Q12,31 19,24 Q23,28 26,24'),
  WIND = path('M-50,10 C-26,-12 -4,20 18,4 C38,-10 30,-36 12,-32 C-3,-28 0,-8 14,-12 M-40,30 C-18,14 8,38 40,20'), SPARK = path('M0,-46 Q5,-5 46,0 Q5,5 0,46 Q-5,5 -46,0 Q-5,-5 0,-46 Z');
const FIGURE = { 木: c => { c.stroke(FIR); c.lineWidth *= 0.7; c.stroke(CAPS); }, 渦: c => c.stroke(WIND), 星: c => c.fill(SPARK) };
/* まん中 (x, y)・はば wide。lit 右から光った数（小数。5 をこえてもよい）／letters：光った時に、少しの間、石の記号になる。そのあと、金色の絵にもどる（木・風・星・風・木。岸から岸まで見た、この島） */
function drawOrnament(c, x, y, wide, lit, letters) {
  const s = wide * 0.105, gap = wide / 4.5;
  ISLAND.forEach((name, i) => {
    const k = clamp(lit - (4 - i)), px = x + (i - 2) * gap, sign = letters ? ease((lit - (4 - i)) / 0.8) * ease((5.2 - lit + (4 - i)) / 1.5) : 0;
    ink(c, mix(0.72, 1, k) * (1 - 0.85 * sign), () => {
      c.translate(px, y); c.scale((i === 3 ? -s : s) / 100, s / 100); c.lineWidth = 7; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = k > 0.5 ? GOLD : PALE; FIGURE[name](c);   // うずは、左右で向かい合う
    });
    ink(c, sign, () => icon(c, name, px, y, s * (1.5 - 0.35 * k), '#ffe6b8'));
    if (i < 4) ink(c, 0.55, () => { c.fillStyle = PALE; for (const d of [-1, 0, 1]) disc(c, px + gap / 2 + d * s * 0.19, y, s * (d ? 0.032 : 0.055)); });
  });
}

/* 題「もふもふと／名もなき雪の島」。W × H の中に描く。大きさは、呼ぶ側が scale で変える
   moon 「名」の左上の、丸い月（うそのしるし）の濃さ／lie 「名もなき」の濃さ／name その所に入った、島の名まえの字と、読み方の濃さ [5]／lit・letters 飾り線 */
const W = 300, H = 96, BIG = 35, LEFT = (W - BIG * 7) / 2 + 3, MID = 48, LINE = 83, WIDE = 200, MOON = { x: LEFT - 4, y: MID - 20, size: BIG * 0.42 };
// 丸い月の、月。小さくても「©」に見えないように、ぬりつぶして、少しかたむける
const crescent = (c, x, y, size, color) => { c.save(); c.translate(x, y); c.rotate(-0.65); c.scale(size / 100, size / 100); c.fillStyle = color; c.beginPath(); c.arc(-4, 0, 46, 0.75, 5.53); c.arc(20, 0, 36, 5.0, 1.28, true); c.closePath(); c.fill(); c.restore(); };
const slotAt = i => LEFT + (i + 0.5) * BIG * 4 / 5 - 2;
const row = (c, text, x, y, size) => { c.font = `700 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = SNOW; [...text].forEach((ch, i) => c.fillText(ch, x + (i + 0.5) * size, y)); };
function drawTitle(c, { moon = 1, lie = 1, name = [], lit = 0, letters = 0 }) {
  ink(c, 0.92, () => row(c, 'もふもふと', W / 2 - 35, 15, 14)); ink(c, lie, () => row(c, '名もなき', LEFT, MID, BIG)); row(c, '雪の島', LEFT + BIG * 4, MID, BIG);
  ink(c, moon * 0.9, () => { icon(c, '丸', MOON.x, MOON.y, MOON.size * 1.1, '#d6e4fb'); crescent(c, MOON.x, MOON.y, MOON.size * 0.62, '#d6e4fb'); }); name.forEach((a, i) => ink(c, a, () => { icon(c, ISLAND[i], slotAt(i), MID + 2, 25, GOLD); c.font = `700 8.5px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = GOLD; c.fillText(READ[i], slotAt(i), MID - 17.5); }));
  drawOrnament(c, W / 2, LINE, WIDE, lit, letters);
}
// 題の画面の絵。solved：この端末に、63 まで解いたセーブがある（丸い月はもうなく、「名もなき」の所に、名まえが入る）
export function drawLogo(canvas, solved) {
  const k = Math.min(3, Math.max(2, devicePixelRatio || 1)), c = canvas.getContext('2d'); canvas.width = W * k; canvas.height = H * k; c.scale(k, k); canvas.setAttribute('aria-label', `もふもふと${solved ? READ.join('') : '名もなき'}雪の島`);
  drawTitle(c, solved ? { moon: 0, lie: 0, name: [1, 1, 1, 1, 1], lit: 5 } : {});
}
// 「名もなき」を、雪のつぶ [{ x, y 題の中の場所, r でたらめ, s 大きさ, wait 落ちはじめるまでの秒 }] にする
function crumble() {
  const o = document.createElement('canvas'), g = o.getContext('2d', { willReadFrequently: true }), l = []; o.width = BIG * 8; o.height = BIG * 3; g.scale(2, 2); row(g, '名もなき', 0, BIG * 0.75, BIG);
  const { data } = g.getImageData(0, 0, o.width, o.height);
  for (let y = 0; y < o.height; y += 2.5) for (let x = 0; x < o.width; x += 2.5) if (data[(Math.floor(y) * o.width + Math.floor(x)) * 4 + 3] > 130) {
    const r = Math.random(); l.push({ x: LEFT + x / 2, y: MID + y / 2 - BIG * 0.75, r, s: 0.5 + Math.random() * 0.75, wait: x / o.width * 0.5 + r * 0.6 });
  }
  return l;
}

// 光の色：踊りの 5 つの段（adventure2-parts.js の HUE）を、画面の色に
const TONE = HUE.map(l => l.map(v => Math.round(255 * Math.min(1, 0.32 + v / 5.4))).join()), WARM = '255,196,110', MILK = '206,224,255';
const HIGH = 0.57;                                                                    // 題のまん中の高さ（画面の高さとの割合）

/* 終わりの場面。draw(秒, 止まって待っていた秒, [題に呼んだ字ごとの、呼んでからの秒], 返事をさがす人が、ちがう所にさわって足した秒, その所 { x, y, age }★) を毎コマ呼ぶ。hit(x, y)：画面のその点が、飾り線の上か。project()：空の月の [横, 縦, 半径]（画面の px）／people()：呼んだ人の名前の列 */
export function makeEnding(canvas, { project, people }) {
  const c = canvas.getContext('2d'), rows = turns(ISLAND, STAIRS), glows = {}; let w = 0, h = 0, k = 1, flakes = null;
  const ball = tone => {
    const o = document.createElement('canvas'), g = o.getContext('2d'), f = g.createRadialGradient(48, 48, 0, 48, 48, 48); o.width = o.height = 96;
    for (const [at, a] of [[0, 1], [0.25, 0.42], [1, 0]]) f.addColorStop(at, `rgba(${tone},${a})`); g.fillStyle = f; g.fillRect(0, 0, 96, 96); return o;
  }, glow = (tone, x, y, r, a) => ink(c, a, () => { c.globalCompositeOperation = 'lighter'; c.drawImage(glows[tone] ||= ball(tone), x - r, y - r, r * 2, r * 2); });
  const titleAt = (x, y) => [w / 2 + (x - W / 2) * k, h * HIGH + (y - H / 2) * k], star = i => [w / 2 + (i - 2.15) * h * 0.13, h * (0.12 + 0.025 * Math.abs(i - 2))];   // 題の中の場所 → 画面／踊り終わった字が、星になって待つ所
  const words = (text, y, size, a, color = SNOW) => ink(c, a, () => { c.font = `600 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.shadowColor = 'rgba(4,8,20,0.9)'; c.shadowBlur = 8; c.fillText(text, w / 2, y); });

  // 湖の上の空で、島の名まえに、島の名まえをかける：4 回くずれて、5 拍めに、もとの形にもどる → 静かに光る → 5 つの星になって、待つ
  function sing(t, said) {
    const f = (t - SKY) / BAR, n = Math.max(0, Math.min(4, Math.floor(f))), part = f - n, on = f >= 0 && f < 5, beat = on ? Math.exp(-5 * part) : 0, open = on && still(ISLAND[n]) ? ease(part / 0.22) * ease((1 - part) / 0.2) : 0;
    const born = span(t, SKY - 0.9, SKY - 0.1), hush = span(t, HUSH, HUSH + 0.5) * (1 - span(t, HUSH + 1.1, HUSH + 1.7)), u = h * 0.25;                       // u：踊りの 1 m
    for (let id = 1; id <= 5; id++) {
      const [x, up, high] = place(rows, id, Math.max(0, f)), i = rows[f >= 5 ? 5 : 0].findIndex(o => o[0] === id); if (i < said.length) continue; const gone = span(t, HUSH + 1 + i * 0.12, HUSH + 1.9 + i * 0.12), [sx, sy] = star(i), tone = TONE[Math.max(0, Math.min(4, Math.round(high) - 1))];
      const px = mix(w / 2 + x * u * 1.12, sx, gone), py = mix(h * 0.5 - up * u * 0.72 + (1 - born) * h * 0.1, sy, gone), size = h * 0.15 * (1 + 0.06 * beat + 0.08 * hush) * mix(1, 0.05, gone);
      glow(tone, px, py, size * (0.95 + 0.5 * beat + 0.5 * hush) + h * 0.02 * gone, born * mix(0.55 + 0.35 * beat + 0.3 * hush, 0.9, gone));
      ink(c, born * (1 - gone), () => { c.translate(px, py); c.scale(Math.max(0.06, Math.abs(1 - 2 * open)), 1); icon(c, open > 0.5 ? ISLAND[n] : ISLAND[id - 1], 0, 0, size, `rgb(${tone})`); });
      if (gone > 0.97) glow(MILK, px, py, h * (0.022 + 0.006 * Math.sin(t * 5 + id * 2)), 1);
    }
  }
  // 題の丸い月：丸がほどける → 月だけが、空へのぼる → 空の月（3D）に、かさなって消える
  function moonrise(t) {
    const [from, to] = FILM.moon, e = span(t, from, to), [x0, y0] = titleAt(MOON.x, MOON.y), [x1, y1, r1] = project(), size = MOON.size * k, un = span(t, 14, 14.8), a = 1 - span(t, to, to + 0.7), full = span(e, 0.45, 1);
    const x = mix(x0, x1, e) - Math.sin(Math.PI * e) * w * 0.1, y = mix(y0, y1, e) - Math.sin(Math.PI * e) * h * 0.04, wide = mix(size * 0.58, r1 * 2, e);
    ink(c, 0.9 * (1 - un * un), () => { c.strokeStyle = '#d6e4fb'; c.lineWidth = size * 0.08; c.lineCap = 'round'; c.beginPath(); c.arc(x0, y0, size * 0.44 * (1 + 0.5 * un), -Math.PI / 2 + un * TAU * 0.98, 1.5 * Math.PI); c.stroke(); });
    glow(MILK, x, y, wide * (1.2 + 2.2 * e), a * (0.35 + 0.5 * e)); ink(c, a * (1 - full), () => crescent(c, x, y, wide * 1.07, '#e6efff')); ink(c, a * full, () => { c.fillStyle = '#eef4ff'; disc(c, x, y, wide / 2); });
    if (t > to) glow(MILK, x1, y1, h * (0.25 + 0.5 * (t - to)), 0.5 * Math.exp(-1.6 * (t - to)));
  }
  // 「名もなき」が、雪になって落ちる
  function fall(t) {
    flakes ||= crumble(); c.fillStyle = SNOW;
    for (const p of flakes) {
      const s = Math.max(0, t - 17.05 - p.wait), [x, y] = titleAt(p.x + Math.sin(s * 2.4 + p.r * 9) * 4 * s + s * s * 2.5 * (p.r - 0.2), p.y + s * s * (9 + 9 * p.r)); ink(c, 1.6 - s * 0.85, () => disc(c, x, y, p.s * k * 0.95));
    }
  }
  // 1 字呼ぶたびに、空で待っていた星が、題の空いた所へおりて、字になる。5 字がそろうと、飾り線が、右から光る（島の返事）
  const land = (t, said, seek) => ISLAND.forEach((_, i) => {
    const e = (said[i] ?? -1) / 0.5, [tx, ty] = titleAt(slotAt(i), MID), [sx, sy] = star(i), [lx, ly] = titleAt(W / 2 + (i - 2) * WIDE / 4.5, LINE), hit = (said[i] ?? -1) - 0.45, lit = t - shine(i);
    if (seek > HINT) glow(WARM, lx, ly, 17 * k, 0.55 * clamp(seek - HINT) * Math.max(0, Math.sin(seek * 1.9 - (4 - i) * 0.55)) ** 6);   // 止まっている人には、右から、かすかに
    if (e > 0 && e < 1) for (let j = 0; j < 6; j++) { const b = Math.max(0, e * e - j * 0.05); glow(WARM, mix(sx, tx, b), mix(sy, ty, b), h * 0.035 * (1 - j / 8), 0.8 - j * 0.12); }
    if (hit > 0) glow(WARM, tx, ty, 25 * k * (0.7 + 0.8 * hit), 0.8 * Math.exp(-2.6 * hit)); if (lit > 0) glow(WARM, lx, ly, 16 * k * (0.7 + 0.5 * lit), 0.75 * Math.exp(-2 * lit));
  });

  return {
    hit(x, y) { const [mx, my] = titleAt(W / 2, LINE); return Math.abs(x - mx) < (WIDE / 2 + 16) * k && Math.abs(y - my) < 15 * k; },
    draw(t, late, said, miss = 0, poke = null) {
      const T = t + late, d = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; k = Math.min(w / 400, h / 212); const seek = said.length > 4 && t <= FILM.hold ? said[4] - 1.4 + miss : 0;   // seek 返事をさがしている秒
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); const show = span(t, 11, 12.2), bar = h * 0.055 * span(t, FILM.start, 5.6); c.fillStyle = '#02040a'; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
      ink(c, show, () => {                                                            // 題のうしろの、うす暗いかげ
        c.translate(w / 2, h * 0.64); c.scale(w * 0.5, h * 0.4); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [at, a] of [[0, 0.62], [0.55, 0.4], [1, 0]]) g.addColorStop(at, `rgba(5,10,26,${a})`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
      });
      if (t < 19) sing(T, said);
      if (show) {
        ink(c, show, () => {
          c.translate(w / 2, h * HIGH); c.scale(k, k); c.translate(-W / 2, -H / 2);
          drawTitle(c, { moon: +(t < 14), lie: 1 - span(t, 17, 17.25), name: ISLAND.map((_, i) => span(said[i] ?? 0, 0.35, 0.55)), lit: Math.max(0, (t - shine(4)) / 0.42), letters: 1 });
        });
        if (t >= 14 && T < 20) moonrise(T); if (t > 17 && T < 21) fall(T); land(t, said, seek);
        const size = Math.max(12, Math.min(h * 0.045, w * 0.04)), y = h * HIGH + H * k / 2 + size * 0.95, n = said.length, ask = span(T, FILM.hold + 0.3, FILM.hold + 1.2) * (t > FILM.hold ? 0 : 1), names = people(), two = (a, b, from, to) => { const out = 1 - span(t, to - 0.5, to); words(a, y, size, span(t, from, from + 0.8) * out); words(b, y + size * 1.5, size, span(t, from + 1, from + 1.8) * out); };
        if (ask && n < 5) {                                                             // つぎに呼ぶ字の、空いた所
          const [x, Y] = titleAt(slotAt(n), MID), beat = 0.5 + 0.5 * Math.sin(T * 5); glow(WARM, x, Y, 21 * k, ask * (0.3 + 0.35 * beat)); ink(c, ask * (0.55 + 0.45 * beat), () => { c.strokeStyle = GOLD; c.lineWidth = 1.6 * k; c.beginPath(); c.arc(x, Y, 11.5 * k, 0, TAU); c.stroke(); });
          for (let i = n + 1; i < 5; i++) { const [x, Y] = titleAt(slotAt(i), MID); ink(c, ask * 0.4, () => { c.fillStyle = PALE; disc(c, x, Y, 1.8 * k); }); }
          words('さわって、名まえを 1 字ずつ 呼ぶ', y + size * 0.3, size, ask * (n ? 0.55 : 1), GOLD);
        }
        if (seek > 0) {                                                               // 返事をさがす。ちがう所にさわると、小さい輪が広がるだけ
          const a = span(seek, 0, 0.8); words('……島の返事は、もう ここにある', y, size, a, GOLD); words('さがして、さわってみよう', y + size * 1.5, size * 0.9, a * 0.8, PALE);
          if (poke && poke.age < 0.8) ink(c, 0.6 * (1 - poke.age / 0.8), () => { c.strokeStyle = PALE; c.lineWidth = 1.5; c.beginPath(); c.arc(poke.x, poke.y, 6 + 26 * poke.age, 0, TAU); c.stroke(); });
        }
        two('木があって、風が うずまいて、まん中に 星。', 'どちらの岸から 呼んでも、おなじ名まえ。', 21.2, 26.2); two('島は、ずっと名のっていた。', 'あなたは、きょう、はじめて名まえで呼んだ。', 26.4, 31.4);
        words(names.length > 1 ? '島も、みんなの名まえを呼んだ。' : names.length ? '島も、あなたの名まえを呼んだ。' : '島も、あなたを呼んだ。', y, size, span(t, 31.7, 32.5)); words(names.join('・'), y + size * 1.5, size * 1.25, span(t, 32.6, 33.4), GOLD);
      }
      ink(c, 0.75 * span(t, FILM.skip, FILM.skip + 1) * (1 - span(t, 34.5, 35)), () => { c.font = `600 ${Math.max(12, Math.min(h * 0.036, w * 0.03))}px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = PALE; c.fillText('とばす ›', w - 16, h * 0.1); });
      ink(c, span(t, 35.5, 36.4), () => { c.fillStyle = '#02040a'; c.fillRect(0, 0, w, h); });
    }
  };
}
