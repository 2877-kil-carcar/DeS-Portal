// もふもふ冒険を、でたらめな操作で長時間動かして「はまって動けなくなる」「数値がこわれる」場所を探す。
// 各ステージの各セーブ地点から始め、歩く・跳ぶ・つかむ・放す（ハンドルがあれば、それを回す・放す）を乱数で混ぜる。見つけたら場所を出して失敗する。
// そのあと、上下に動く床のすぐ横に立たせて、床にはさまれても歩いて出られることを確かめる。
// 最後に「雪の遊び場」：ゆきだまと、うすい氷を、小さな広場ででたらめに動かす（ステージに置かれる前でも検査する）。
// 「回るものの検査場」：かんらんしゃ・メリーゴーラウンドを、仲間がふみ板で回したり止めたりする中で、でたらめに動かす。
// 使い方：node tools/fuzz-adventure.mjs [回数=40] [ステージ番号か、つないだステージの文字 …]（乱数の種は固定なので、同じ結果を再現できる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kit, makeWorld, makePlayer, HANG } from '../apps/gallery/adventure-world.js';

let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const [runsArg, ...onlyArgs] = process.argv.slice(2);
const runs = +runsArg || 40, DT = 1 / 30;
const dir = new URL('../apps/gallery/adventure-stages/', import.meta.url);
const all = fs.readdirSync(dir).map(f => /^(s\d+|[a-z])\.js$/.exec(f)?.[1]).filter(Boolean).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));   // sN.js と、つないだステージ a.js〜
const only = onlyArgs.map(a => /^\d+$/.test(a) ? 's' + a : a);
let total = 0;
for (const n of only.length ? only : all) {
  const st = (await import(new URL(`${n}.js`, dir).href)).default(kit);
  for (let cp = 0; cp < st.cps.length; cp++) for (let run = 0; run < runs; run++) {
    const realRandom = Math.random; Math.random = rnd;                    // やり直しの落下位置も同じ乱数にそろえる
    const w = makeWorld(st), p = makePlayer(w);
    p.cp = cp; p.respawn();
    let now = rnd() * 20000, mx = 0, mz = 1, stuckT = 0, ghost = [];
    for (let i = 0; i < 30 * 45; i++) {                                  // 45 秒ぶん
      if (i % 20 === 0) { const a = rnd() * Math.PI * 2, go = rnd() < 0.85; mx = go ? Math.sin(a) : 0; mz = go ? Math.cos(a) : 0; }
      if (i % 20 === 0 && st.handles?.length) ghost = rnd() < 0.3 ? [Math.floor(rnd() * st.handles.length)] : [];   // ハンドルがあれば、いることにした仲間が、でたらめに回したり放したりする
      if (i % 20 === 0) for (const r of w.ropes) r.others = rnd() < 0.2 ? [[r.at[0], r.at[1] - HANG, r.at[2]]] : [];   // とって・ロープ・ふうせんは、いることにした仲間が、でたらめにつかんだり放したりする（つかまっている点の足にぶら下がる・仲間が放して落ちる）
      if (i % 60 === 0) for (const c of w.crates) if (c.torch && !c.held && rnd() < 0.3) { Object.assign(c, { x: p.x + 1, y: p.y, z: p.z, vy: 0 }); w.fit(c); }   // たいまつは、いることにした仲間が、でたらめに自分のそばへ置きなおす（そばの氷の壁がとけ、頭の上のつららが落ちてくる）
      if (rnd() < 0.03) p.jump();
      if (rnd() < 0.02) p.grabStart(); else if (rnd() < 0.03) p.grabEnd();
      const x0 = p.x, z0 = p.z;
      now += 1000 * DT; w.step(DT, now, [[p.x, p.y, p.z, p.carry && !p.carry.heavy && !p.carry.ball ? 2 : 1]], p.crank != null ? [...ghost, p.crank] : ghost); p.step(DT, mx, mz);   // 軽い箱を持っている間は、2 人ぶんの重さ。自分が回しているハンドルも渡す
      p.events.length = 0; total++;
      const at = `ステージ ${n}「${st.name}」 セーブ地点 ${cp} / ${run} 回目 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
      assert.ok([p.x, p.y, p.z, p.vy, p.hvx, p.hvz].every(Number.isFinite), `数値がこわれた ${at}`);
      for (const c of w.crates) assert.ok([c.x, c.y, c.z].every(Number.isFinite), `箱の数値がこわれた ${at}`);
      for (const r of w.ropes) assert.ok(r.at.every(Number.isFinite), `とって・ロープ・ふうせんの数値がこわれた ${at}`);
      // はまり：地面に立ち、何もつかまず、歩こうとしているのに動けない状態が続き、しかも 8 方向どこへも出られない
      const trying = (mx || mz) && p.grounded && !p.hang && !p.carry?.heavy;
      stuckT = trying && Math.hypot(p.x - x0, p.z - z0) < 1e-5 ? stuckT + DT : 0;
      if (stuckT > 1.5) {
        const free = [0, 1, 2, 3, 4, 5, 6, 7].some(k => !w.blocked(p.x + Math.sin(k * Math.PI / 4) * 0.1, p.z + Math.cos(k * Math.PI / 4) * 0.1, p.y));
        assert.ok(free, `はまって動けない ${at}`);
        stuckT = 0;
      }
    }
    Math.random = realRandom;
  }
  // 上下に動く床のすぐ横（縁から 0.2m 外。体の半径ぶん、床に重なる）に立っていても、はさまって動けなくならない。
  // 床を動かすふみ板と、乗ると動く床・てんびん・はねシーソーの皿には「いることにした体」を 8 秒乗せ、床が行って帰る間、1 秒ごとに外へ歩けるかを確かめる
  for (const [mi, m0] of st.movers.entries()) if (m0.to?.[1] && m0.mode !== 'crumble' && !m0.water) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const w = makeWorld(st), p = makePlayer(w), m = w.movers[mi], b = m0.b;
    const x = (b.x0 + b.x1) / 2 + sx * ((b.x1 - b.x0) / 2 + 0.2), z = (b.z0 + b.z1) / 2 + sz * ((b.z1 - b.z0) / 2 + 0.2), y = w.floorY(x, z, Math.max(b.y1, b.y1 + m0.to[1]));
    if (y < -90) continue;                                                // そこには足場がない
    const signals = (m.on || []).map(i => w.plates[i]), ends = signals.filter(k => k.kind === 'rail');
    const ghosts = () => signals.filter(k => !k.kind).map(k => [k.x, k.y, k.z, 2])
      .concat(w.movers.filter(k => ['ride', 'scale', 'seesaw'].includes(k.mode)).map(k => [(k.box.x0 + k.box.x1) / 2, k.box.y1, (k.box.z0 + k.box.z1) / 2, 2]));
    // ハンドルで巻き上げる床は、その 8 秒の間ハンドルを回し、放してから戻りきるまで（hold ＋ down 秒）続ける。レバーで動く床は、つまみをその端へ寄せ、8 秒たったら反対の端へ寄せる
    for (let i = 0; i < 30 * (16 + (m.mode === 'crank' ? (m.hold ?? 12) + (m.down ?? 8) : 0)); i++) {
      const t = i % 30, walk = t >= 18, out = i < 30 * 8;                 // 毎秒：元の場所に置きなおして 0.6 秒じっとし、0.4 秒だけ外へ歩く
      if (!t) Object.assign(p, { x, y, z, vy: 0, hvx: 0, hvz: 0, grounded: true, hang: null });
      if (out) for (const k of signals) if (k.kind === 'target') w.hit(w.plates.indexOf(k), (i + 1) * 1000 * DT);   // 的は、その 8 秒の間、球が当たりつづけたことにする
      for (const k of ends) {
        const c = w.crates[k.crate], r = c.main || c.rail;
        if (k.at === 'fork') { c[r.axis] = c.fork.at; c[c.side.axis] = out ? c.side.at : c.side.line; }   // ポイントつき台車：支線の行き止まりへ／分かれ目へ
        else c[r.axis] = out === (k.at === 'max') ? r.max : r.min;
        w.fit(c);
      }
      w.step(DT, (i + 1) * 1000 * DT, [[p.x, p.y, p.z], ...(out ? ghosts() : [])], out ? m.handles || [] : []); p.step(DT, walk ? sx : 0, walk ? sz : 0);
      p.events.length = 0; total++;
      if (t === 29) assert.ok(Math.hypot(p.x - x, p.z - z) > 0.3 || w.blocked(p.x, p.z, p.y)?.m !== m,
        `動く床 ${mi} の横で、はさまって動けない ステージ ${n}「${st.name}」 (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) ${i / 30 | 0} 秒め`);
    }
  }
}
/* まとあて・バンパーの検査場（この 2 つを使うステージができる前から、でたらめな操作を当てておく）：広場に、球 2 個・軽い箱・的 2 つ（当たったまま／3 秒で戻る）・的で上がる床・
   バンパー 4 本（縁のそば・2 本ならび・広場のまん中）。いることにした仲間 3 人が、バンパーのまわりをでたらめに動く（体の箱も入れる）。毎秒 20・30・60 コマ。
   見るもの：数値がこわれない／はまらない／バンパーで上へ登っていかない（5m より上で、上がっていくことはない）／球は、持っていなければ、止まってから BALL_BACK 秒で置き場に戻っている */
{
  const { B, CP, P, cell, ball, target, bumper } = kit, { BALL_BACK } = await import('../apps/gallery/adventure-world.js');
  const st = { name: 'あそびの検査場', kill: -12, boxes: [B(0, 0, 0, 20, 20, 1), bumper(0, 0, 0), bumper(8.5, 0, 0, 9), bumper(-4, 0, 5, 5), bumper(-4, 0, 7.2, 11), B(0, 6, -9, 6, 1, 6)],
    plates: [target(0, 2, -8), target(6, 1.5, 6, 3), P(-7, 0, -7)], movers: [{ b: B(5, 0, -5, 2, 2, 0.4, 3), to: [0, 2, 0], mode: 'hold', on: [0, 1], any: true }],
    crates: [ball(3, 0, -3), ball(-6, 0, 0), cell(3, 0, 3)], cps: [CP(0, 0, -5)], goal: { x: 99, y: 0, z: 99 } };
  for (const fps of [20, 30, 60]) for (let run = 0; run < Math.max(4, runs / 4); run++) {
    const realRandom = Math.random; Math.random = rnd;
    const w = makeWorld(st), p = makePlayer(w), dt = 1 / fps, friends = [[1.2, 0, 0, 1], [-4, 0, 6.1, 1], [7, 0, 0, 1]];
    let now = rnd() * 20000, mx = 0, mz = 1, stuckT = 0;
    for (let i = 0; i < fps * 60; i++) {
      if (i % (fps / 2 | 0) === 0) {                                     // 半秒ごとに向きを決める：3 回に 2 回は、球・箱・バンパー・的のどれかのほうへ（でたらめに歩くだけでは、めったにふれない）
        const spots = [...w.crates, ...w.bumpers.map(b => ({ x: b.x0 + 0.3, z: b.z0 + 0.3 })), ...w.plates], k = spots[Math.floor(rnd() * spots.length)];
        const a = rnd() < 0.67 ? Math.atan2(k.x - p.x, k.z - p.z) + (rnd() - 0.5) * 0.3 : rnd() * Math.PI * 2, go = rnd() < 0.9; mx = go ? Math.sin(a) : 0; mz = go ? Math.cos(a) : 0;
        for (const f of friends) if (rnd() < 0.3) { f[0] += (rnd() - 0.5) * 2; f[2] += (rnd() - 0.5) * 2; }
      }
      if (rnd() < (p.carry?.ball ? 0.7 : 2) / fps) p.jump();             // 球を持っていれば、投げる（向きが変わるまで、少し待つ）
      const near = !p.carry && p.grounded && w.crates.find(c => c.ball && !c.held && Math.hypot(c.x - p.x, c.z - p.z) < 1.1);
      if (near && rnd() < 10 / fps) { p.grabEnd(); p.ry = Math.atan2(near.x - p.x, near.z - p.z); p.grabStart(); }   // 球のそばでは、球のほうを向いてつかむ
      if (rnd() < 2 / fps) p.grabStart(); else if (rnd() < 1 / fps) p.grabEnd();
      const x0 = p.x, z0 = p.z;
      w.extra = friends.map(q => ({ x0: q[0] - 0.25, x1: q[0] + 0.25, z0: q[2] - 0.25, z1: q[2] + 0.25, y0: q[1], y1: q[1] + 1.3, friend: true }));
      now += 1000 * dt; w.step(dt, now, [[p.x, p.y, p.z, 1], ...friends]); p.step(dt, mx, mz); w.struck.length = 0; p.events.length = 0; total++;
      const at = `あそびの検査場 ${fps} コマ / ${run} 回目 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
      assert.ok([p.x, p.y, p.z, p.vy, p.hvx, p.hvz, p.kvx, p.kvz].every(Number.isFinite), `数値がこわれた ${at}`);
      assert.ok(!(p.y > 5 && p.vy > 0), `バンパーで上へ登っていく ${at}`);            // 上がった床（2m）の上で跳んでも、5m には届かない
      for (const c of w.crates) {
        assert.ok([c.x, c.y, c.z, c.vy].every(Number.isFinite), `箱の数値がこわれた ${at}`);
        if (c.ball) assert.ok(c.held || !(c.rest > BALL_BACK + 2 * dt), `球が、置き場に戻らない ${at}`);
      }
      const trying = (mx || mz) && p.grounded && !p.hang && !p.carry?.heavy;
      stuckT = trying && Math.hypot(p.x - x0, p.z - z0) < 1e-5 ? stuckT + dt : 0;
      if (stuckT > 1.5) { assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some(k => !w.blocked(p.x + Math.sin(k * Math.PI / 4) * 0.1, p.z + Math.cos(k * Math.PI / 4) * 0.1, p.y)), `はまって動けない ${at}`); stuckT = 0; }
    }
    Math.random = realRandom;
  }
}
/* たいまつ・氷の壁・つららの検査場（これらを使うステージができる前から、でたらめな操作を当てておく）：広場に、たいまつ 2 個・氷の壁 2 つ（1 つは、上に乗れる低い台）・
   天井からさがるつらら 5 本（広場のまん中・おもさ板の上・崖のふち・1.2m 四方の穴の上・細いもの）。いることにした仲間 3 人が、つららの下あたりをでたらめに動く（体の箱も入れる）。
   仲間は、6 秒ごとに、たいまつを、つららのすぐ横と、氷の壁のすぐ横へ置きなおす。操作している人は、6 割がた、そのつららの真下へ歩く。毎秒 20・30・60 コマ。
   見るもの：数値がこわれない／はまらない／つららは真下にしか動かない／つららに重なった体は、1.5 秒より長く中に残らない／とけた氷の壁は戻らない */
{
  const { B, CP, WP, torch, frozen, icicle } = kit, { HEAT_T } = await import('../apps/gallery/adventure-world.js');
  const hole = [B(-6.3, 0, 0, 11.4, 24, 3), B(6.3, 0, 0, 11.4, 24, 3), B(0, 0, 6.3, 1.2, 11.4, 3), B(0, 0, -6.3, 1.2, 11.4, 3), B(0, -1.5, 0, 1.2, 1.2, 1.5)];   // 広場（上面 0）のまん中に、1.2m 四方・深さ 1.5 の穴
  const st = { name: '熱の検査場', kill: -12, boxes: [...hole, B(0, 6, 0, 3, 3, 1), B(4, 6, 5, 8, 4, 1), B(11, 6, -5, 3, 4, 1), frozen(B(-6, 2.5, 4, 1, 5, 2.5)), frozen(B(-6, 1, -5, 3, 3, 1))],
    plates: [WP(2, 0, 5, 2)], movers: [],
    crates: [torch(-3, 0, 0), torch(8, 0, 0), icicle(0, 5, 0, 3), icicle(2, 5, 5, 3.2), icicle(6, 5, 5, 2.7), icicle(11.5, 5, -5, 3), icicle(4, 5, 6.4, 3, 0.7), { x: 4, y: 0, z: -4, s: 0.8 }],
    cps: [CP(-3, 0, -8)], goal: { x: 99, y: 0, z: 99 } };
  for (const fps of [20, 30, 60]) for (let run = 0; run < Math.max(4, runs / 4); run++) {
    const realRandom = Math.random; Math.random = rnd;
    const w = makeWorld(st), p = makePlayer(w), dt = 1 / fps, friends = [[1, 0, 5, 1], [5.5, 0, 5.5, 1], [0.8, 0, 0.9, 1]];
    let now = rnd() * 20000, mx = 0, mz = 1, stuckT = 0, inT = 0, gone = 0, aim = 0;
    for (let i = 0; i < fps * 60; i++) {
      if (i % (fps / 2 | 0) === 0) { const a = rnd() * Math.PI * 2, go = rnd() < 0.85; mx = go ? Math.sin(a) : 0; mz = go ? Math.cos(a) : 0; for (const f of friends) if (rnd() < 0.3) { f[0] += (rnd() - 0.5) * 2; f[2] += (rnd() - 0.5) * 2; } }
      if (i % (fps * 6) === 0) {                                          // 6 秒ごと：仲間が、たいまつ 0 を、次にねらうつららのすぐ横へ、たいまつ 1 を、氷の壁のすぐ横へ置きなおす（持たれている間は、そのまま）
        aim = Math.floor(rnd() * w.icicles.length); const g = w.icicles[aim].home, [a, b] = w.crates, k = i / (fps * 6) % 2;
        if (!a.held) { Object.assign(a, { x: g.x - 0.9, y: 0, z: g.z, vy: 0 }); w.fit(a); }
        if (!b.held) { Object.assign(b, { x: k ? -3.9 : -4.8, y: 0, z: k ? -5 : 4, vy: 0 }); w.fit(b); }
      }
      if (i % (fps / 2 | 0) === 0 && rnd() < 0.6) { const g = w.icicles[aim], a = Math.atan2(g.x - p.x, g.z - p.z); mx = Math.sin(a); mz = Math.cos(a); }   // 6 割は、ねらっているつららの真下へ歩く（落ちてくる所にいる）
      if (rnd() < 2 / fps) p.jump();
      if (rnd() < 2 / fps) p.grabStart(); else if (rnd() < 1 / fps) p.grabEnd();
      const x0 = p.x, z0 = p.z;
      w.extra = friends.map(q => ({ x0: q[0] - 0.25, x1: q[0] + 0.25, z0: q[2] - 0.25, z1: q[2] + 0.25, y0: q[1], y1: q[1] + 1.3, friend: true }));
      now += 1000 * dt; w.step(dt, now, [[p.x, p.y, p.z, p.carry && !p.carry.heavy ? 2 : 1], ...friends]); p.step(dt, mx, mz); if (p.carry) w.fit(p.carry); p.events.length = 0; total++;
      const at = `熱の検査場 ${fps} コマ / ${run} 回目 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
      assert.ok([p.x, p.y, p.z, p.vy, p.hvx, p.hvz].every(Number.isFinite), `数値がこわれた ${at}`);
      for (const c of w.crates) assert.ok([c.x, c.y, c.z, c.vy].every(Number.isFinite), `箱の数値がこわれた ${at}`);
      for (const f of w.frost) assert.ok(f.t >= 0 && f.t <= HEAT_T + dt, `氷の壁のとけぐあいがこわれた ${at}`);
      assert.ok(w.broken.size >= gone, `とけた氷の壁が戻った ${at}`); gone = w.broken.size;
      let over = false;
      for (const c of w.icicles) {
        assert.ok(c.x === c.home.x && c.z === c.home.z && c.y <= c.home.y + 1e-9 && c.y >= st.kill && (c.fell || c.y === c.home.y), `つららが、真下でない所へ動いた ${at}`);
        const b = c.box; over ||= p.x > b.x0 - 0.3 && p.x < b.x1 + 0.3 && p.z > b.z0 - 0.3 && p.z < b.z1 + 0.3 && b.y1 > p.y + 0.35 && b.y0 < p.y + 1.4;
      }
      inT = over ? inT + dt : 0; assert.ok(inT < 1.5, `つららに重なったまま、押し出されない ${at}`);
      const trying = (mx || mz) && p.grounded && !p.hang && !p.carry?.heavy;
      stuckT = trying && Math.hypot(p.x - x0, p.z - z0) < 1e-5 ? stuckT + dt : 0;
      if (stuckT > 1.5) { assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some(k => !w.blocked(p.x + Math.sin(k * Math.PI / 4) * 0.1, p.z + Math.cos(k * Math.PI / 4) * 0.1, p.y)), `はまって動けない ${at}`); stuckT = 0; }
    }
    Math.random = realRandom;
  }
}
/* ── 雪の遊び場：ゆきだまと、うすい氷を、でたらめに動かす（ステージに置かれる前でも、ここで動かす） ──
   雪の床（x -8〜8）・石の床（西）・幅 1.2m の通路と板張り・うすい氷（x 8〜12。下は空）・向こう岸・おもさ板のある広場で、ゆきだまのそばから始めて、
   つかむ・押す・引く・放す・跳ぶを乱数で混ぜる。いることにした仲間 2 人は、でたらめな場所（氷の上・玉の上・自分の頭の上・玉のとなり）に現れては消える。
   見るもの：数がこわれない／玉の大きさは 0.6〜1.8m で、元の場所へ戻ったとき以外は小さくならない／玉が壁に重なったままにならない／
   氷は「ひび 0.8 秒 → 割れている間は当たりがない → 4.8 秒で戻る」のとおりで、だれもいなくなれば必ず戻る／人がはまって動けなくならない */
import { SNOWBALL, THIN } from '../apps/gallery/adventure-world.js';
{
  const { B, CP, WP, planks, snow, snowball, thinIce } = kit;
  const st = { name: '雪の遊び場', kill: -12, goal: { x: 99, y: 0, z: 99 }, cps: [CP(-4, 0, -4)], plates: [WP(-6, 0, 6, 3)],
    boxes: [snow(B(0, 0, 0, 16, 16, 1)), B(-12, 0, 0, 8, 16, 1), B(3, 3, 3.1, 8, 1, 3), B(3, 3, 5.3, 8, 1, 3), planks(B(7.3, 3, 4.2, 0.6, 1.2, 3)), B(14, 0, 0, 4, 16, 1)],
    movers: [thinIce(10, 0, 0, 4, 16)], crates: [snowball(-2, 0, 0), snowball(0, 0, 4.2), { x: -3, y: 0, z: -4, s: 0.8 }] };
  for (let run = 0; run < runs; run++) {
    const realRandom = Math.random; Math.random = rnd;
    const w = makeWorld(st), p = makePlayer(w), ice = w.movers[0], balls = w.crates.filter(c => c.snowball), size = balls.map(c => c.s), inWall = balls.map(() => 0);
    const first = balls[run % 2];
    if (run % 4 === 2) w.resize(first, SNOWBALL.min + rnd() * 1.2);                   // 4 回に 1 回は、広い所の玉を、はじめから太らせておく（大きな玉で氷を割る・落として戻す、も起きるように）
    Object.assign(p, { x: first.x - first.s / 2 - 0.6, y: 0, z: first.z, ry: Math.PI / 2, vy: 0, grounded: true }); p.grabStart();
    let now = rnd() * 20000, mx = 1, mz = 0, stuckT = 0, friends = [];
    for (let i = 0; i < 30 * 40; i++) {                                    // 40 秒ぶん。最後の 8 秒は、手を放して仲間も消し、氷が戻るのを待つ
      const calm = i >= 30 * 32, drive = i < 30 * 12;                       // はじめの 12 秒は、つかんだまま東（うすい氷・板張りのほう）へ押す
      if (i % 20 === 0) {
        const a = drive ? Math.PI / 2 + (rnd() - 0.5) * 0.3 : rnd() * Math.PI * 2, go = drive || rnd() < 0.9, c = balls[Math.floor(rnd() * balls.length)];
        mx = go && !calm ? Math.sin(a) : 0; mz = go && !calm ? Math.cos(a) : 0;
        friends = calm ? [] : [[8 + rnd() * 4, rnd() < 0.5 ? 0 : 1.3, rnd() * 6 - 3, 1 + (rnd() < 0.3)], [[c.x, c.y + c.s, c.z, 1], [p.x, p.y + 1.3, p.z, 1], [c.x, c.y, c.z + c.s / 2 + 0.3, 1], [99, 0, 99, 1]][Math.floor(rnd() * 4)]];
      }
      if (calm) p.grabEnd();
      else if (!drive) { if (rnd() < 0.02) p.jump(); if (rnd() < 0.06) p.grabStart(); else if (rnd() < 0.01) p.grabEnd(); }
      else if (!p.carry && first.on && i % 20 === 0) { p.grabEnd(); Object.assign(p, { x: first.x - first.s / 2 - 0.6, y: first.y, z: first.z, ry: Math.PI / 2, vy: 0, grounded: true }); p.grabStart(); }   // 手が離れたら、玉の西へ立ちなおして、つかみなおす
      const x0 = p.x, z0 = p.z;
      w.extra = friends.map(q => ({ x0: q[0] - 0.25, x1: q[0] + 0.25, z0: q[2] - 0.25, z1: q[2] + 0.25, y0: q[1], y1: q[1] + 1.3, friend: true }));
      now += 1000 * DT; w.step(DT, now, [[p.x, p.y, p.z, p.carry && !p.carry.heavy ? 2 : 1], ...friends]); p.step(DT, mx, mz);
      p.events.length = 0; total++;
      const at = `雪の遊び場 ${run} 回目・${(i / 30).toFixed(1)} 秒 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
      assert.ok([p.x, p.y, p.z, p.vy, p.hvx, p.hvz, ice.clock, ice.wt].every(Number.isFinite), `数値がこわれた ${at}`);
      balls.forEach((c, k) => {
        assert.ok([c.x, c.y, c.z, c.s].every(Number.isFinite) && c.s >= SNOWBALL.min && c.s <= SNOWBALL.max, `ゆきだまの数値がこわれた (${c.s}) ${at}`);
        assert.ok(c.s >= size[k] || c.s === SNOWBALL.min && c.x === c.home.x && c.z === c.home.z, `ゆきだまが、元の場所へ戻らずに小さくなった (${size[k]} → ${c.s}) ${at}`);
        size[k] = c.s;
        inWall[k] = w.wall(c.x, c.z, c.y, c.box, c.s / 2, c.s) ? inWall[k] + DT : 0;
        assert.ok(inWall[k] < 1, `ゆきだまが、壁に重なったまま ${at}`);
      });
      assert.ok(ice.clock >= 0 && ice.clock < THIN.back && ice.gone === ice.clock > THIN.warn && w.list.includes(ice.box) === !ice.gone, `うすい氷の様子がおかしい (clock ${ice.clock}, gone ${ice.gone}) ${at}`);
      const trying = (mx || mz) && p.grounded && !p.hang && !p.carry?.heavy;
      stuckT = trying && Math.hypot(p.x - x0, p.z - z0) < 1e-5 ? stuckT + DT : 0;
      if (stuckT > 1.5) {                                                   // 仲間の体（頭の上に乗っている）は、歩くじゃまにならないので数えない
        const hit = k => w.blocked(p.x + Math.sin(k * Math.PI / 4) * 0.1, p.z + Math.cos(k * Math.PI / 4) * 0.1, p.y);
        assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some(k => !hit(k) || hit(k).friend), `はまって動けない ${at}`); stuckT = 0;
      }
    }
    assert.ok(!ice.gone && ice.clock === 0, `だれもいなくなったのに、うすい氷が戻らない（雪の遊び場 ${run} 回目。clock ${ice.clock}）`);
    Math.random = realRandom;
  }
}
/* かんらんしゃ・メリーゴーラウンドの検査場（これらを使うステージができる前から、でたらめな操作を当てておく）：広場に、いつも回る輪と横の乗り場・ふみ板で回る輪（axis 'x'。逆回り）・
   広場より一段高いメリーゴーラウンド 2 つ（いつも回る／ふみ板で回る逆回り）・高さ 2 の回る太鼓・軽い箱 2 個（1 個は、はじめから回る床の上）・重い箱（回る床の上）。
   いることにした仲間 2 人が、でたらめにふみ板を踏み（輪と床が、回ったり止まったりする）、もう 1 人が、メリーゴーラウンドの上で一緒に回る（体の箱も入れる）。毎秒 20・30・60 コマ。
   見るもの：数値がこわれない／はまらない／回る床・ゴンドラに立っている間、その床の中へ沈まない／箱が、地面の下へ抜けない（落ちたら元の場所へ戻る） */
{
  const { B, CP, P, wheel, turntable } = kit;
  const st = { name: '回るものの検査場', kill: -12, boxes: [B(0, 0, 0, 30, 30, 1), B(-3.2, 1, 6, 3, 3, 1)], plates: [P(-12, 0, -12), P(12, 0, -12)],
    movers: [...wheel(0, 1, 6, 4, 4), ...wheel(-8, 0.8, -6, 3, 3, { axis: 'x', on: [0], period: -9000 }), turntable(7, 0.2, -5, 3), turntable(7, 0.25, 4, 2.5, { on: [1], period: -5000 }), turntable(-8, 2, 6, 2, { h: 2, period: 6000 })],
    crates: [{ x: 7, y: 0.2, z: -3.5, s: 0.8 }, { x: 3, y: 0, z: -9, s: 0.8 }, { x: 8.5, y: 0.2, z: -5, s: 1.4, heavy: true, solo: true }], cps: [CP(0, 0, -9)], goal: { x: 99, y: 0, z: 99 } };
  for (const fps of [20, 30, 60]) for (let run = 0; run < Math.max(4, runs / 4); run++) {
    const realRandom = Math.random; Math.random = rnd;
    const w = makeWorld(st), p = makePlayer(w), dt = 1 / fps, rider = [5.5, 0.2, -5, 1];
    let now = rnd() * 20000, mx = 0, mz = 1, stuckT = 0, press = [];
    for (let i = 0; i < fps * 60; i++) {
      if (i % (fps / 2 | 0) === 0) {                                     // 半秒ごとに向きを決める：3 回に 2 回は、ゴンドラ・回る床・箱のどれかのほうへ（でたらめに歩くだけでは、めったに乗らない）
        const spots = [...w.movers.map(m => ({ x: (m.box.x0 + m.box.x1) / 2, z: (m.box.z0 + m.box.z1) / 2 })), ...w.crates], k = spots[Math.floor(rnd() * spots.length)];
        const a = rnd() < 0.67 ? Math.atan2(k.x - p.x, k.z - p.z) + (rnd() - 0.5) * 0.3 : rnd() * Math.PI * 2, go = rnd() < 0.9; mx = go ? Math.sin(a) : 0; mz = go ? Math.cos(a) : 0;
      }
      if (i % (fps * 2) === 0) press = st.plates.filter(() => rnd() < 0.5).map(k => [k.x, k.y, k.z, 1]);   // 2 秒ごとに、仲間がふみ板に乗ったり下りたりする
      if (rnd() < 1 / fps) p.jump();
      if (rnd() < 1 / fps) p.grabStart(); else if (rnd() < 1 / fps) p.grabEnd();
      const x0 = p.x, z0 = p.z;
      w.extra = [{ x0: rider[0] - 0.25, x1: rider[0] + 0.25, z0: rider[2] - 0.25, z1: rider[2] + 0.25, y0: rider[1], y1: rider[1] + 1.3, friend: true }];
      now += 1000 * dt; w.step(dt, now, [[p.x, p.y, p.z, p.carry && !p.carry.heavy ? 2 : 1], rider, ...press]);
      [rider[0], rider[2]] = w.spun(w.movers[7], rider[0], rider[2]);                    // メリーゴーラウンドの上の仲間は、床と一緒に回る
      p.step(dt, mx, mz); p.events.length = 0; total++;
      const at = `回るものの検査場 ${fps} コマ / ${run} 回目 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
      assert.ok([p.x, p.y, p.z, p.vy, p.hvx, p.hvz, p.ry, ...rider].every(Number.isFinite), `数値がこわれた ${at}`);
      for (const m of w.movers) assert.ok([...m.o, m.a, m.da].every(Number.isFinite), `回るものの数値がこわれた ${at}`);
      for (const c of w.crates) assert.ok([c.x, c.y, c.z, c.vy].every(Number.isFinite) && c.y > st.kill - 1, `箱の数値がこわれた・下へ抜けた ${at}`);
      if (p.on?.m?.lead) assert.ok(p.y > p.on.y1 - 1e-6, `回る床・ゴンドラの中へ沈んだ ${at}`);
      const trying = (mx || mz) && p.grounded && !p.hang && !p.carry?.heavy;
      stuckT = trying && Math.hypot(p.x - x0, p.z - z0) < 1e-5 ? stuckT + dt : 0;
      if (stuckT > 1.5) { assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some(k => !w.blocked(p.x + Math.sin(k * Math.PI / 4) * 0.1, p.z + Math.cos(k * Math.PI / 4) * 0.1, p.y)), `はまって動けない ${at}`); stuckT = 0; }
    }
    Math.random = realRandom;
  }
}
console.log(`PASS fuzz: ${total} frames of random play, no stuck spots and no broken numbers`);
