/* もふもふ冒険 2：歌をかえる石（echo）の見た目だけ。規則は adventure2-k-echo.js。口の説明は tools/adv2/README.md
   歌＝六角の石の柱（海べの岩のように、段ごとに割れ目がある）。目あては、うしろの台に立つ氷の柱。石にさわると、柱が雪の上を歩いて、場所をかえる
   雪玉の盤：はじめに、氷の柱が歌ってみせる。つぎに、西の高い台から、雪玉が柱の上を転がる。乗った柱が鳴るたびに、光る玉が 1 つ、氷の柱の前に、鳴った高さでともる（ちがえば赤い）
     となりが高いと、当たって止まり、その柱にのって運ばれる。氷の歌を、おわりまで歌えたら、氷がもう一度、通して歌う
   前の歌と、その前の歌は、手前の低い石に残る。どの柱がどこへ行ったかは、雪の上のすじで分かる
   雪をかぶった柱は、ゆっくり息をしている。歌うかけらは、雪をかぶせた柱の上に、のっている
   2 つの歌がある盤：まん中の柱は雪の中。見る石に立つ人にだけ、その歌の雪が落ちて見える。同じにする盤では、向かいあう柱が、みぞでつながっている
   こだまの時は、鳴った石が、順に光る。いっしょに鳴る石（「二人」の印）は、相手を待つ間、光って輪を出しつづける */
import { near } from './adventure2-kit.js?v=5.00';
import { lit } from './adventure2-scene.js?v=5.00';
import { icon } from './adventure2-parts.js?v=5.00';
import { ROW, DUO, LAMPS, SING, LEAD, pillarAt, stonesOf, slope } from './adventure2-k-echo.js?v=5.00';

const UP = 0.34, FAT = 0.5, LOW = 0.1, BENCH = 1.25, HIDDEN = 3;                       // 1 段の高さ／柱の半径／足もとの石の厚さ／氷の柱の台の高さ／雪の中の柱の、見かけの段
const SMALL = [0.37, 0.075], WALK = 0.46, BALL = 0.3, LEAN = 0.4;  // 前の歌の石 [半径, 1 段]／柱が歩く秒／雪玉の半径・止まった玉が、東へ寄る長さ
const CARRY = 0.8, HURRY = [0.42, 0.24], TUNE = 2.2, STOP = 6;                         // 雪玉をのせた柱が歩く秒（ゆっくり、よく見えるように）／段が解けた時：盤がしずむ前に、さいごの音までを見せる／全部解けてから、氷が通して歌うまでの秒／東の止め石の高さ（段）
const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { const u = clamp(v); return u * u * (3 - 2 * u); }, toward = (dt, k) => 1 - Math.exp(-dt * k);
const hex = T => { const g = new T.LatheGeometry([[0, 0], [0.95, 0], [1, 0.07], [1, 0.93], [0.95, 1], [0, 1]].map(p => new T.Vector2(...p)),
    6).rotateY(Math.PI / 6).toNonIndexed(); g.computeVertexNormals(); return g; };

export default {
  build(p, g, t, s) {
    const { THREE: T, H, INK, mat, form } = t, st = p.st[s], duo = st.from.length > 1, { duet } = st, same = duo && !st.to,
      len = st.from.map(l => l.length),
      most = Math.max(...len), far = duo ? most : st.to[0].length, y = H(p.x, p.z),        // far：氷の柱の数
      bench = st.ball ? 1.8 : BENCH;                                                  // 雪玉の盤では、低い氷も、手前の柱と玉にかくれない高さ
    if (duo) g.userData.ball.radius += 45;                                             // 見る石のまわりの石も、同じ命令で描く
    const col = l => t.col(...l), shape = t.geo('echo-hex', () => hex(T)), rowZ = k => duo ? DUO[k] : ROW.now, spots = stonesOf(p, st), wee = duo ? 0.82 : 1,
      all = len.reduce((a, b) => a + b, 0);
    const clear = t.geo('echo-ice', () => lit(new T.MeshStandardMaterial({ color: col([0.42, 0.72, 0.92]), roughness: 0.12, metalness: 0.15,
        emissive: col([0.03, 0.09, 0.15]), transparent: true, opacity: 0.86 })));
    const rock = t.many(g, shape, mat.stone, all * 5 + (st.ball ? 5 + STOP : 0)), ice = duo ? null : t.many(g, shape, clear, far * 5), bed = t.many(g, form.box, mat.stone, 4),
      cap = t.many(g, form.ball, mat.snow, all * 3);
    const old = duo ? null : t.many(g, shape, mat.slate, most * 2 + 2), way = duo && !same ? null : t.many(g, form.top, mat.trace, most * 2, false),
      plate = t.many(g, form.disc, mat.stone, spots.length), rim = t.many(g, form.disc, mat.snow, spots.length);
    const eyes = duo ? p.eyes : [], beads = t.many(g, form.lump, mat.glow, st.breath * (1 + eyes.length) + (same ? most : 0) + (st.ball ? far + 2 : 0), false),
      ink = t.signs(g, all * 2 + far * 2 + most * 2 + 2 + spots.length * 2), ring = t.mesh(g, form.hoop(1, 0.009), mat.cold, p.x, -99, p.z, false);
    const gem = st.part && [t.mesh(g, t.geo('echo-gem', () => new T.OctahedronGeometry(1, 0)), clear, p.x, -99, p.z),
        t.mesh(g, t.geo('echo-gem', () => 0), mat.cold, p.x, -99, p.z, false)];
    const ends = st.ball && slope(p, st), ball = st.ball && t.mesh(g, form.lump, t.geo('echo-ball', () => lit(new T.MeshStandardMaterial({
      color: col([1, 0.9, 0.72]), roughness: 0.8, emissive: col([0.75, 0.36, 0.08]) }))), ends[0].x, y + 3, ends[0].z);   // 中に灯りのある雪玉（白いだけだと、雪にまぎれる）
    const at = (k, i) => pillarAt(p, len[k], i, rowZ(k)), white = col([1, 1, 1]),
      tone = [[1.15, 1.25, 1.45], [1.3, 1.38, 1.55], [1.5, 1.55, 1.68], [1.75, 1.76, 1.8], [2.15, 2.1, 2.0]].map(col), frost = col([2.0, 2.3, 2.7]),
      red = col([2.4, 1.0, 0.5]), wrong = col([2.2, 0.22, 0.1]), bright = col([2.4, 2.6, 3.0]), gold = col([4.6, 3.0, 1.3]), sun = col([3.4, 1.9, 0.7]), mix = t.col(0, 0, 0);
    // 足もとの石と、氷の柱の台
    if (duo) st.from.forEach((l, k) => bed.put(k, p.x, y + LOW / 2 - 0.02, p.z + DUO[k], l.length * 1.35 + 0.3, LOW, 1.5));
    if (same) for (let i = 0; i < most; i++) way.put(i, at(0, i).x, y + 0.025, p.z + (DUO[0] + DUO[1]) / 2, 0.16, 1, DUO[0] - DUO[1] - 1.6);
    if (same) bed.put(2, p.x, y + 0.98, p.z + LAMPS, most * 0.5 + 0.5, 1.96, 0.55);   // 灯りの台
    if (!duo) {
      bed.put(0, p.x, y + LOW / 2 - 0.02, p.z + ROW.now, most * 1.35 + 0.3, LOW, 1.5);
      bed.put(1, p.x, y + bench / 2 - 0.02, p.z + ROW.goal, far * 1.35 + 0.2, bench, 1.3); bed.tint(0, white); bed.tint(1, col([0.45, 0.5, 0.6]));   // 柱より暗くして、手前の柱を目立たせる
      if (ball) for (let j = 0; j < 5 + STOP; j++) {                                  // 雪玉の出る高い台と、それより高い、東の止め石
        const e = ends[+(j > 4)]; rock.put(all * 5 + j, e.x, y + LOW - 0.02 + (j > 4 ? j - 5 : j) * UP, e.z, FAT * 1.12, UP, FAT * 1.12); rock.tint(all * 5 + j, col([0.42, 0.5, 0.66]));
      }
    }
    spots.forEach((e, i) => {
      const h = H(e.x, e.z), r = 0.64 * wee; plate.put(i, e.x, h + 0.09, e.z, r, 0.16, r); rim.put(i, e.x, h + 0.02, e.z, r + 0.16, 0.07, r + 0.16);
    });
    // 柱 1 本：[もとの番] ごとの、いまの場所（小数の番）・ずれ・高さ
    const song = len.map(n => Array.from({ length: n }, (_, i) => ({ from: i, to: i, x: i, z: 0, h: 0, snow: 0, glow: 0 })));
    let sign = null, list = [], step = 0, wait = 0, still = 0, count = 0, wave = 9, src = null, won = 0, first = true, sang = false, lamp = spots.map(() => 0),
      rung = [], from = null, rode = 0; const float = { x: p.x, y: y + 1, z: p.z + ROW.now };

    // 段ごとに割れた柱：上から h 段ぶんだけ、足もとの石の上に出る
    const pillar = (o, n, x, base, z, h, fat, tint) => {
      for (let j = 0; j < 5; j++) {
        const top = h - j, low = Math.max(0, top - 1), w = fat * (1 - 0.018 * ((j + Math.floor(n / 5) * 3) % 3)); if (top <= 0.01) { o.hide(n + j); continue; }
        o.put(n + j, x, base + low * UP, z, w, (top - low) * UP, w); o.tint(n + j, tint(j));
      }
    };
    // 段の数の点：上の面と、南の面
    const dots = (n, h, x, top, z, fat, color) => {
      const name = '点' + Math.max(1, Math.min(5, Math.round(h)));
      ink.put(n, name, x, top + 0.012, z, fat * 1.62, 0, color, true); ink.put(n + 1, name, x, top - UP * 0.5, z - fat * 0.868 - 0.012, UP * 1.25, Math.PI, color);
    };

    return (v, q, time, dt) => {
      const night = q.night > 0.5, key = v.touched.map(e => e.c).join() + '|' + v.songs.map(e => e.now ? e.id : '-').join('/'), done = v.done,
        pale = night ? INK.cold : bright;
      // 新しい手：ことばが 1 つかかるたびの形を、順にたどる。もどした時や、はじめは、まっすぐ行く
      if (key !== sign) {
        const more = v.touched.length === count + 1, c = v.touched.at(-1)?.c; sign = key; list = v.songs.map(e => e.now ? more ? e.via : [e] : null);
          step = 0; wait = 0;
        still = 0; count = v.touched.length; rung = more && c < 9 ? v.rang : [];
        if (ball) { from = more ? null : ball.position.clone(); rode = more || !count ? v.rode : v.ball; }   // もどした時は、玉も、もとの柱へ、とんで帰る
        if (more && c < 9 && !first) { const l = spots.filter(e => e.c === c); src = l.reduce((a, b) => near(b, q.me || p) < near(a, q.me || p) ? b : a); wave = 0; }
        if (!first) begin();
        else list.forEach((l, k) => l && song[k].forEach((o, i) => { const to = l.at(-1).id.indexOf(i);
          Object.assign(o, { from: to, to, x: to, h: l.at(-1).now[to] }); }));
      }
      if (v.hum && wave > 1.5) { wave = 0; src = spots.find(e => e.c === v.hum); }
      // lead：はじめに、氷が歌ってみせる間、雪玉は台の上で待つ
      const hurry = done && s < p.st.length - 1, lead = ball && !v.touched.length ? LEAD(far) : 0, [rest, beatSec] = hurry ? HURRY : [SING[0] + lead, SING[1]], steps = Math.max(...list.map(l => l?.length || 1)),
        sec = ball ? hurry ? HURRY[0] : CARRY : Math.min(WALK, 0.85 / steps); wait += dt; still = ball && !done && !q.ready(p) ? 0 : still + dt; wave += dt;
      if (wait > sec && step < steps - 1) { step++; wait = 0; begin(); } won = done ? won + dt : 0;
      if (first) sang = done; if (ball && done && !hurry && !sang && won > TUNE) { sang = true; q.tell('song', p, { song: v.songs[0].goal.map(h => h - 1) }); }   // さいごに、通して 1 度
      const pulse = (at, i) => clamp(1 - Math.abs((at / SING[1]) - i - 0.35) * 1.3), run = ball ? (still - rest) / beatSec : 0, go = ball ? v.ball - rode : 0,   // 玉が、これから乗り移る柱の数
        rolled = Math.max(0, Math.min(go, Math.floor(run + 0.35))), heard = ball ? v.sung.length - go + rolled : 0, shake = i => v.bad.some(b => b[1] === i);   // もう鳴った音の数
      const bad = (k, i) => !ball && v.bad.some(b => b[0] === k && b[1] === i), slip = Math.sin(time * 42) * 0.06;
      let n = 0;
      v.songs.forEach((e, k) => {
        const u = ease(wait / sec), seen = !!e.now, last = list[k]?.[Math.min(step, list[k].length - 1)];
        song[k].forEach((o, id) => {
          const to = last ? last.id.indexOf(id) : id, high = last ? last.now[to] : HIDDEN, far = to - o.from; if (!last) o.from = to; o.to = to;
          o.x = o.from + (to - o.from) * u; o.z = -Math.sin(Math.PI * u) * Math.sign(far) * Math.min(1.05, 0.2 + 0.27 * Math.abs(far));
          o.h += (high - o.h) * toward(dt, first ? 1e3 : 11);
          const asleep = duo ? !seen : v.snow.includes(to), i = to; o.snow += (+asleep - o.snow) * toward(dt, asleep ? 7 : 12);
          // 歌：手を止めると、西から順に光る。解けた時は、大きく波になって光る
          const beat = ball ? i >= rode && i < v.ball ? 1 - Math.abs(run - i + rode - 0.75) * 1.3 : 0 : seen && still > SING[0] ? 1 - Math.abs((still - SING[0]) / SING[1] - i - 0.4) * 1.3 : 0,
            shine = done ? 0.55 + 0.45 * Math.sin(won * 5 - i * 0.9) : clamp(beat); o.glow += (shine - o.glow) * toward(dt, 14);
          const w = at(k, 0), x = w.x - o.x * 1.35 + (bad(k, i) ? slip : 0), z = w.z + o.z, base = y + LOW - 0.02,
            hop = done ? Math.max(0, Math.sin(won * 5 - i * 0.9)) * 0.05 : 0, top = base + o.h * UP + hop, j = n * 5;
          const own = l => o.snow > 0.5 ? frost : tone[Math.max(0, Math.min(4, Math.round(o.h) - 1 - l))];
          pillar(rock, j, x, base + hop, z, o.h, FAT, l => bad(k, i) ? red : mix.copy(own(l)).lerp(gold, o.glow * (done ? 0.75 : 0.4) / (l + 1)));
          if (seen || o.snow < 0.3) dots(n * 2, o.h, x, top, z, FAT, mix.copy(bad(k, i) ? INK.hot : pale).lerp(INK.warm, o.glow));
          else { ink.hide(n * 2); ink.hide(n * 2 + 1); }
          const breath = 1 + 0.07 * Math.sin(time * 1.7 + i), c = o.snow;
          if (c > 0.02) {
            cap.put(n * 3, x, top - 0.02, z, 0.56 * c, (duo ? 0.42 : 0.3) * c * breath, 0.55 * c, i);
            cap.put(n * 3 + 1, x + 0.16, top + 0.12 * c, z - 0.1, 0.34 * c, 0.26 * c * breath, 0.32 * c, i * 2);
            cap.put(n * 3 + 2, x - 0.05, base + 0.05, z - 0.34, 0.5 * c, 0.17 * c, 0.36 * c, i);
          } else for (let m = 0; m < 3; m++) cap.hide(n * 3 + m);
          n++;
        });
      });
      const [now] = v.songs; let m = all * 2;
      if (!duo) {
        now.goal?.forEach((h, i) => {
          // 雪玉の盤：歌ってみせる時と、さいごに通して歌う時に、順に光る。玉が合った音を鳴らした所は、光ったまま
          const e = pillarAt(p, far, i, ROW.goal), sing = ball ? Math.max(lead && !done ? pulse(still - SING[0], i) : 0, done && !hurry ? pulse(won - TUNE, i) : 0) : 0, b = y + bench - 0.02 + sing * 0.14,
            f = Math.max(sing, ball ? (i < heard && v.sung[i] === h ? 0.45 : 0) : done ? 0.55 + 0.45 * Math.sin(won * 5 - i * 0.9) : 0), x = e.x + (ball && shake(i) ? slip : 0);
          pillar(ice, i * 5, x, b, e.z, h, FAT * 0.94, () => mix.copy(white).lerp(sun, f * 0.8));
          dots(m + i * 2, h, x, b + h * UP, e.z, FAT * 0.94, mix.copy(INK.cold).lerp(INK.warm, f));
        });
        if (ball) for (let i = 0; i < far + 2; i++) {                                  // 鳴った音：氷の柱の前に、鳴った高さで、玉がともる（氷より多ければ、東へはみ出す）
          const n = st.breath + i, h = v.sung[i], e = pillarAt(p, far, i, ROW.goal), ok = h === now.goal[i], r = (ok ? 0.15 : 0.2) + 0.1 * pulse((run - v.sung.length + go + 0.25) * SING[1], i - v.sung.length + go);
          if (i < heard) { beads.put(n, e.x + (shake(i) ? slip : 0), y + bench - 0.02 + h * UP, e.z - FAT - 0.06, r, r, r); beads.tint(n, ok ? gold : wrong); } else beads.hide(n);
        }
        m += far * 2;
        // 前の歌（低い石）と、柱が動いたすじ
        for (const r of [0, 1]) {
          const e = now.past[r], z = ROW.past[r], next = r ? now.past[0] : now, zn = r ? ROW.past[0] - SMALL[0] : ROW.now - 0.72;
          for (let i = 0; i < most; i++) {
            const a = pillarAt(p, most, i, z), o = r * most + i; if (!e) { old.hide(o); way.hide(o); ink.hide(m + o); continue; }
            const h = LOW * 0.4 + e.now[i] * SMALL[1], b = pillarAt(p, most, next.id.indexOf(e.id[i]), zn), za = a.z + SMALL[0], dx = b.x - a.x, dz = b.z - za,
              snow = e.snow.includes(i);
            old.put(o, a.x, y, a.z, SMALL[0], h, SMALL[0]); old.tint(o, snow ? frost : r ? tone[0] : tone[3]);
            ink.put(m + o, '点' + e.now[i], a.x, y + h + 0.01, a.z, 0.56, 0, r ? INK.cold : pale, true);
            way.put(o, (a.x + b.x) / 2, y + 0.025, (za + b.z) / 2, 0.08, 1, Math.hypot(dx, dz), Math.atan2(dx, dz));
          }
          // その間にさわった石の印：雪の上だと読めないので、黒い石にほる
          const x = p.x + (most / 2 + 0.22) * 1.35, k = p.z + (z + zn) / 2; if (!e) { old.hide(most * 2 + r); ink.hide(m + most * 2 + r); continue; }
          old.put(most * 2 + r, x, y, k, 0.5, 0.12, 0.5); old.tint(most * 2 + r, tone[0]);
          ink.put(m + most * 2 + r, v.stones[next.by[0].c - 1]?.w || '雪', x, y + 0.13, k, 0.86, 0, r ? INK.cold : INK.warm, true);
        }
      }
      m = all * 2 + far * 2 + most * 2 + 2;
      // さわる石：さわると、音の輪が広がる。息がなくなると、暗くなる
      // こだまや、いっしょに鳴る時は、鳴った石が順に光る。相手を待つ石は、光りつづける
      if (rung[step]) { for (const c of rung[step]) spots.forEach((e, i) => { if (e.c === c) lamp[i] = 1; }); rung = rung.map((l, i) => i === step ? null : l); }
      spots.forEach((e, i) => {
        const h = H(e.x, e.z), tap = src && e.c === src.c ? clamp(1 - wave / 0.7) : 0,
          hit = e.c === v.hum ? 0.7 + 0.3 * Math.sin(time * 6) : Math.max(tap, lamp[i]), dead = !v.left && !done;
        lamp[i] = Math.max(0, lamp[i] - dt * 2.2); const tone = dead && !hit ? INK.dark : mix.copy(dead ? INK.dark : INK.dim).lerp(INK.hot, hit);
        ink.put(m + i, v.stones[e.c - 1].w, e.x, h + 0.182, e.z, 1.06 * wee * (1 + hit * 0.12), e.turn, tone, true);
        if (duet) { const eye = p.eyes.find(o => o.key === e.key), a = Math.atan2(e.x - eye.x, e.z - eye.z);
          ink.put(m + spots.length + i, '二人', e.x + Math.sin(a) * 0.8, H(e.x + Math.sin(a) * 0.8, e.z + Math.cos(a) * 0.8) + 0.03, e.z + Math.cos(a) * 0.8,
          0.52, e.turn, tone, true); }
      });
      if (src && wave < 0.8) { ring.position.set(src.x, H(src.x, src.z) + 0.12 + wave * 0.5, src.z); ring.scale.set(0.5 + wave * 5.5, 1 - wave, 0.5 + wave * 5.5);
          } else ring.position.y = -99;
      // のこりの息：まん中と、見る石の板の足もとの、小さい炎（柱の点とまちがえないように、たて長）
      const bead = (n, x, h, z, on, size = 0.1) => { beads.put(n, x, h + size, z, size * 0.85, size * (on ? 1.75 + 0.2 * Math.sin(time * 7 + n * 2) : 0.7),
        size * 0.85);
          beads.tint(n, on ? INK.warm : INK.dark); };
      for (let i = 0; i < st.breath; i++) {
        const o = (i - (st.breath - 1) / 2) * 0.42, on = i < v.left; bead(i, p.x - o, y, p.z + (duo ? -2.75 : ROW.breath), on);
        eyes.forEach((e, k) => { const a = Math.atan2(e.sx - e.x, e.sz - e.z), x = e.sx - Math.sin(a) * 0.72 - Math.cos(a) * o,
            z = e.sz - Math.cos(a) * 0.72 + Math.sin(a) * o; bead(st.breath * (k + 1) + i, x, H(x, z), z, on); });
      }
      if (same) for (let i = 0; i < most; i++) bead(st.breath * 3 + i, p.x - (i - (most - 1) / 2) * 0.5, y + 1.94, p.z + LAMPS, i < v.lit, 0.17);
      // 雪玉：のっている柱といっしょに歩いてから、歌に合わせて、東へ 1 本ずつ転がる。となりが高いと、当たって、少しもどって止まる
      if (ball) {
        const spot = j => { const o = song[0].find(o => o.to === j - 1); return o ? { x: at(0, o.x).x - LEAN, z: o.z, h: o.h } : { x: ends[0].x, z: 0, h: 5 }; };
        const u = Math.max(0, run), j = Math.min(v.ball, rode + Math.floor(u)), f = j < v.ball ? u % 1 : 0,
          a = spot(j), b = spot(Math.min(v.ball, j + 1)), hit = j === v.ball ? Math.sin(Math.PI * clamp((u - j + rode) / 0.5)) * 0.24 : 0,
          hop = done && !hurry ? Math.max(...v.sung.map((_, i) => pulse(won - TUNE, i))) * 0.3 : 0,      // 通して歌う間、玉は、その場ではねる
          x = a.x + (b.x - a.x) * ease(f) + hit, h = y + LOW - 0.02 + (a.h + (b.h - a.h) * clamp((f - 0.15) / 0.5) ** 2) * UP + BALL * 0.94 + hop,
          old = from || { x, y: h }, k = from ? ease(still / 0.55) : 1;
        ball.position.set(old.x + (x - old.x) * k, old.y + (h - old.y) * k + Math.sin(Math.PI * k) * 0.9, ends[0].z + a.z);
        ball.scale.setScalar(BALL); ball.rotation.z = (x - ends[0].x) / BALL;
      }
      if (gem) {
        const k = v.snow[0], e = k == null ? { x: p.x + (most / 2 + 0.35) * 1.35, z: p.z + ROW.now } : pillarAt(p, most, k),
          up = k == null ? 1.15 : LOW + now.now[k] * UP + 0.72, f = toward(dt, first ? 1e3 : 6);
        float.x += (e.x - float.x) * f; float.z += (e.z - float.z) * f; float.y += (y + up - float.y) * f;
        for (const [j, o] of gem.entries()) { o.visible = v.shard; o.position.set(float.x, float.y + Math.sin(time * 2.1) * 0.06, float.z);
          o.rotation.y = time * 0.9;
            const b = j ? 0.09 + 0.02 * Math.sin(time * 6) : 0.2; o.scale.set(b, b * 1.9, b); }
      }
      first = false;
    };
    // つぎの形へ、いまいる所から歩きだす
    function begin() { song.forEach(l => l.forEach(o => { o.from = o.x; })); }
  },
  /* 石板：この段の歌を、はじめから全部。見る石の板：上に、氷の柱と、いまの柱。下に、前の歌 */
  sketch(c, v, w, key) {
    const eye = key === 'a' || key === 'b', e = v.songs[key === 'b' ? 1 : 0]; if (!e?.now) return;
    const ink = '#dfeaff', cold = v.done ? '#ffe9b0' : '#8fd0ff', warm = v.done ? '#ffc04d' : '#ffd9a0', soft = 'rgba(190,212,245,.55)';
    // 柱の列：まん中 x・底 y・1 本の幅 a・1 段の高さ u
    const bars = (l, x, y, a, u, color, bad = []) => l.forEach((h, i) => { const at = x + (i - (l.length - 1) / 2) * a;
        for (let k = 0; k < h; k++) { c.fillStyle = bad.includes(i) ? '#ff9a5c' : color; c.fillRect(at - a * 0.36, y - (k + 1) * u + 1, a * 0.72, u - 1.6); } });
    const snow = (l, song, x, y, a, u) => l.forEach(i => { c.fillStyle = '#ffffff'; c.beginPath();
        c.ellipse(x + (i - (song.length - 1) / 2) * a, y - song[i] * u - 1, a * 0.42, u * 0.7, 0, 0, 7); c.fill(); });
    const rows = [...[...e.past].reverse(), e], name = t => v.stones[t.c - 1]?.w || '雪';
    // 前の歌：1 行に 1 つ。左に、さわった石。すじは、どの柱がどこへ行ったか
    const table = (list, y0, tall, x, a) => {
      const d = tall / list.length, u = Math.min(5, d * 0.62 / 5);
      list.forEach(({ row: o, n }, i) => {
        const y = y0 + d * (i + 1) - 3, now = o === e; bars(o.now, x, y, a, u, now ? warm : i % 2 ? '#b9c9e6' : ink); snow(o.snow, o.now, x, y, a, u);
        if (o.ball != null) {                                                         // 雪玉と、その手で鳴った柱
          bars(o.now.map((h, i) => i >= o.rode && i < o.ball ? h : 0), x, y, a, u, '#ffc04d'); c.fillStyle = '#ffffff'; c.beginPath();
          c.arc(x + (o.ball - 1 - (o.now.length - 1) / 2) * a, y - o.now[o.ball - 1] * u - a * 0.2, a * 0.2, 0, 7); c.fill();
        }
        // その形にした手。こだまの下には、続けて鳴った石の印が、小さくならぶ
        o.by.forEach((t, j) => {
          const z = Math.min(26, d * 0.85) * (t.rang?.length ? 0.72 : 1), q = o.by.length > 1 ? w * (0.09 + j * 0.105) : w * 0.14, tint = now ? warm : cold;
          icon(c, name(t), q, y - d * (t.rang?.length ? 0.5 : 0.3), z, tint);
          t.rang?.forEach((r, k) => { const a = Math.min(11, w * 0.23 / t.rang.length);
            icon(c, '丸' + r, q + (k - (t.rang.length - 1) / 2) * a, y - d * 0.06, a * 0.95, tint); });
        });
        const p = i && list[i - 1].row; if (p) { c.strokeStyle = soft; c.lineWidth = 1.3;
            p.id.forEach((id, j) => { const to = o.id.indexOf(id), X = k => x + (k - (o.now.length - 1) / 2) * a;
            if (to !== j) { c.beginPath(); c.moveTo(X(j), y - d + 1); c.lineTo(X(to), y - o.now[to] * u - 2); c.stroke(); } }); }
      });
    };
    const all = rows.map((row, n) => ({ row, n }));
    if (!eye) {                                                                       // 板は、歌の数だけの高さにする（下のあいた所は消して、うしろの柱をかくさない）
      const tall = Math.min(w * 0.94, all.length * w * 0.17); c.clearRect(0, tall + w * 0.05, w, w); table(all, w * 0.02, tall, w * 0.57, w * 0.12); return;
    }
    const a = Math.min(w * 0.13, w * 0.8 / Math.max(e.n, e.goal?.length || 0)), u = w * 0.036;
    if (v.done) { c.shadowColor = '#ffb347'; c.shadowBlur = w * 0.09; } if (e.goal) bars(e.goal, w / 2, w * 0.235, a, u, cold);
    const y = e.goal ? w * 0.475 : w * 0.36, k = key === 'b' ? 1 : 0;
    bars(e.now, w / 2, y, a, e.goal ? u : u * 1.5, warm, v.bad.filter(b => b[0] === k).map(b => b[1])); c.shadowBlur = 0;
    c.strokeStyle = soft; c.lineWidth = 1.5; c.beginPath(); c.moveTo(w * 0.08, y + 7); c.lineTo(w * 0.92, y + 7); c.stroke();
    if (e.past.length) table(all.slice(-3), y + 10, w * 0.86 - y - 10, w * 0.55, w * 0.1);
    // いちばん下：息の数だけ、ならぶ。使った所には、さわった石の印が、古い順に入る（こだまは、はじめから全部をくり返すので）
    for (let i = 0; i < v.breath; i++) {
      const x = w / 2 + (i - (v.breath - 1) / 2) * w * 0.105 + (v.duet ? (i % 2 ? -1 : 1) * w * 0.012 : 0), k = v.touched[i];   // いっしょに鳴る盤では、2 つずつ、よせる
      if (k) icon(c, name(k), x, w * 0.93, w * 0.085, v.hum && i === v.touched.length - 1 ? '#ff8a3c' : warm); else { c.fillStyle = '#ffb45c';
        c.beginPath(); c.arc(x, w * 0.93, w * 0.016, 0, 7); c.fill(); }
    }
  },
};
