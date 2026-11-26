// もふもふ冒険のステージの「作りまちがい」を、動かす前に点検する（自動操縦 tools/test-adventure.mjs より先に走らせる）。
// 見るもの：当たりのある箱は 200 個まで／条件・ハンドル・レールの端が指す番号があるか／巻き上げる床の up・down は 0 より大きいか／てんびん・はねシーソーは A と B の 2 枚で 1 組か／
//           カタパルトを動かすおもさ板は、台から 2m 以上離れているか／止まっている動く床から、歩いて出られるか（出られないなら kill より下に止めてあるか）／
//           箱の置き場所に床があるか（レールの箱は、レールの中にあるか。ポイントの分かれ目は本線の中にあるか）／
//           錠が見るソケットの数だけ、でんちがあるか／板張りを割れる重い箱があり、はじめからふれていないか／セーブ地点の真上（3m 四方・高さ 14m）を箱や動く床が通らないか、2.5m 以内をのこぎりが通らないか、
//           ほかのセーブ地点と 6m 以上離れているか／とって・ロープ・ふうせんに、地面から手が届くか。ジップラインとロープにつかまった体が、通り道で壁にぶつからないか／乗ると動く床・てんびんの上下の速さは毎秒 1m までか／乗ると動く床の行き先から、その床なしで帰れるか
//           雪：ゆきだまがあるなら、雪の床があるか／うすい氷の下 2.2m 以内に、動かない箱がないか
//           氷の壁・つららをあたためるたいまつがあるか、はじめから熱がとどいていないか。つららは天井からさがり、真下に着く足場があるか
//           回るもの：かんらんしゃのゴンドラが、回る途中で動かない箱の中を通らないか・輪の先頭から続けて書いてあるか／メリーゴーラウンドの上面と同じ高さの動かない箱が、円の中に重なっていないか／period が 0 でないか
//           まとあて・バンパー：的に当てる球があるか、的に球が届く足場があるか、的が箱の中にないか／球の置き場が、動く床の上やバンパーのそばにないか／バンパーの真下に床があり、1.6m 以内に壁がなく、セーブ地点から離れているか
// 使い方：node tools/lint-adventure.mjs          … 全ステージ
//         node tools/lint-adventure.mjs 3 5 c    … ステージ 3 と 5 と、つないだステージ c だけ
// 見つけたら「NG stage 番号「名前」: 内容」を出して、失敗（終了コード 1）で終わる
import fs from 'node:fs';
import path from 'node:path';
import { kit, makeWorld, makePlayer, STEP, BODY, HANG } from '../apps/gallery/adventure-world.js';

import { THROW, GRAV } from '../apps/gallery/adventure-world.js';                   // まとあて：投げた球の道すじ
// 動く床がいることのある場所：道のり（回る床は 1 周）を 48 に刻んだ箱の列
const sweep = m => Array.from({ length: 49 }, (_, k) => {
  const f = k / 48, a = f * Math.PI * 2, r = m.orbit, s = m.b;
  const o = !r ? m.to.map(v => v * f) : m.plane === 'zy' ? [0, -r * Math.cos(a), r * Math.sin(a)] : m.plane === 'xy' ? [r * Math.sin(a), -r * Math.cos(a), 0] : [r * Math.cos(a), 0, r * Math.sin(a)];
  return { ...s, x0: s.x0 + o[0], x1: s.x1 + o[0], y0: s.y0 + o[1], y1: s.y1 + o[1], z0: s.z0 + o[2], z1: s.z1 + o[2] };
});
// 2 つの箱の、水平のすき間（重なっていれば 0）
const gap = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1));

// ステージ 1 つを点検して、見つけたまちがいの文を返す（なければ空）
export function lint(stage) {
  const out = [], need = (ok, text) => { if (!ok) out.push(text); };
  const { boxes, plates, movers, crates, cps } = stage, handles = stage.handles || [], w = makeWorld(stage);
  need(w.list.length <= 200, `当たりのある箱が ${w.list.length} 個ある（200 個まで）`);

  // 足場 A から足場 B へ「行ける」：すき間 1.5m 以内で、上がる高さが 2.4m まで（トランポリンからは 5.2m まで。あみは何 m でも。下りるのは何 m でも）
  const walk = (A, B) => A.at.some(a => B.at.some(b => gap(a, b) <= 1.5 && (b.y1 - a.y1 <= (a.bounce ? 5.2 : 2.4) || b.climb)));

  // 番号：条件（動く床・風・カタパルトのねらい・objective）、ハンドル、レールの端
  const conds = [...movers.map((m, i) => [`動く床 ${i}`, m]), ...(stage.winds || []).map((k, i) => [`風 ${i}`, k]),
    ...boxes.flatMap((b, i) => (b.launch?.aims || []).map((a, j) => [`箱 ${i}（カタパルト）のねらい ${j}`, a])), ...(stage.objective ? [['objective', stage.objective]] : []),
    ...(stage.parts || []).flatMap((k, i) => k.objective ? [[`部分 ${i} の objective`, k.objective]] : []),
    ...crates.flatMap((c, i) => c.fork ? [[`箱 ${i}（ポイント）`, c.fork]] : [])];
  for (const [name, c] of conds) {
    const sockets = {};                                                              // この錠が見ているソケットの数（入れる箱の種類ごと）
    for (const i of c.on || []) { need(plates[i], `${name} の条件が、ない信号 ${i} を指している`); const tag = plates[i]?.needs; if (tag) sockets[tag] = (sockets[tag] || 0) + 1; }
    for (const tag in sockets) { const have = crates.filter(k => k.tag === tag).length; need(have >= sockets[tag], `${name} の錠はソケットを ${sockets[tag]} 個見ているのに、入れる箱（${tag}）が ${have} 個しかない`); }
  }
  movers.forEach((m, i) => {
    // 水・帆のいかだ：いかだは、まん中の真下に水がいる（ないと、水の外へ出るのを止められない）
    if (m.mode === 'raft') need(movers.some(k => k.water && (m.b.x0 + m.b.x1) / 2 > k.b.x0 && (m.b.x0 + m.b.x1) / 2 < k.b.x1 && (m.b.z0 + m.b.z1) / 2 > k.b.z0 && (m.b.z0 + m.b.z1) / 2 < k.b.z1), `動く床 ${i}（いかだ）の真下に、水がない`);
    if (m.mode === 'crank') need(m.handles?.length, `動く床 ${i}（crank）に、ハンドルがない`);
    if (m.mode === 'crank') need((m.up ?? 4) > 0 && (m.down ?? 8) > 0, `動く床 ${i}（crank）の up と down は、0 より大きくする（0 だと、位置が数でなくなる）`);
    if (m.mode === 'scale' || m.mode === 'seesaw') need(['AB', 'BA'].includes(movers.filter(k => k.mode === m.mode && k.pair === m.pair).map(k => k.side).join('')), `動く床 ${i}（${m.mode}）の組 ${m.pair} が、A と B の 2 枚で 1 組になっていない`);
    // 止まっている場所（かぎの橋を下に止めた所など）に落ちた箱や人が、歩いて出られるか。出られないなら、kill より下に止める（落ちたものが、元の場所へ戻る）
    if (m.to && !['always', 'crumble', 'raft', 'still', 'thin'].includes(m.mode) && !m.water) need(m.b.y1 < stage.kill || boxes.some(b => walk({ at: [m.b] }, { at: [b], ...b })),
      `動く床 ${i} は、止まっている場所（上面 ${m.b.y1}）から歩いて出られる足場がなく、落とした箱や人が上に残る。上面を kill（${stage.kill}）より下にする`);
    for (const h of m.handles || []) need(handles[h], `動く床 ${i} が、ないハンドル ${h} を指している`);
    const speed = m.speed || { ride: 2.5, scale: 0.8 }[m.mode];                      // 乗ると動く床・てんびんは、人を乗せて上下する（速いと、足が床から離れる）
    if (m.mode === 'ride' || m.mode === 'scale') need(speed * Math.abs(m.to[1]) / Math.hypot(...m.to) <= 1 + 1e-9, `動く床 ${i}（${m.mode}）の上下の速さが、毎秒 1m をこえている`);
  });
  handles.forEach((h, i) => need(h.ride == null || movers[h.ride], `ハンドル ${i} が、ない動く床 ${h.ride} に付いている`));
  // ── 回るもの（かんらんしゃ・メリーゴーラウンド） ──
  movers.forEach((m, i) => {
    if (!m.orbit && m.mode !== 'spin') return;
    need(m.period, `動く床 ${i}（回るもの）の period が 0 か、書かれていない`);
    if (m.ring != null) {                                                            // かんらんしゃ：ゴンドラは、輪の先頭（ring 0）から続けて書く。1 周（2 度きざみ）のどこでも、動かない箱に重ならない（割るまで通れない板張りも、動かない箱）
      need(movers[i - m.ring]?.ring === 0 && movers[i - m.ring].orbit === m.orbit, `動く床 ${i}（かんらんしゃのゴンドラ）が、輪の先頭から続けて書かれていない（...wheel(…) を、そのまま movers にならべる）`);
      const s = m.b, r = m.orbit, at = Array.from({ length: 180 }, (_, k) => { const a = k / 180 * Math.PI * 2, u = r * Math.sin(a), v = -r * Math.cos(a), [dx, dz] = m.plane === 'xy' ? [u, 0] : [0, u]; return { x0: s.x0 + dx, x1: s.x1 + dx, y0: s.y0 + v, y1: s.y1 + v, z0: s.z0 + dz, z1: s.z1 + dz }; });
      const hit = boxes.findIndex(b => at.some(g => ['x', 'y', 'z'].every(k => g[k + '0'] < b[k + '1'] - 0.01 && g[k + '1'] > b[k + '0'] + 0.01)));
      need(hit < 0, `動く床 ${i}（かんらんしゃのゴンドラ）が、回る途中で箱 ${hit} の中を通る（乗り場は、輪の横か、輪の向きの 3 時・9 時の高さに、ゴンドラの外へ置く）`);
    }
    if (m.mode === 'spin') {                                                         // メリーゴーラウンド：同じ高さの動かない箱が円の中（縁から 0.15m より中）に重なると、そこでは箱のほうが足元になり、回らない
      const cx = (m.b.x0 + m.b.x1) / 2, cz = (m.b.z0 + m.b.z1) / 2;
      need(m.b.round > 0, `動く床 ${i}（メリーゴーラウンド）に、半径 round がない（turntable(…) で作る）`);
      const same = boxes.findIndex(b => Math.abs(b.y1 - m.b.y1) < 0.05 && Math.hypot(Math.max(0, b.x0 - cx, cx - b.x1), Math.max(0, b.z0 - cz, cz - b.z1)) < m.b.round - 0.15);
      need(same < 0, `動く床 ${i}（メリーゴーラウンド）の上面と同じ高さの箱 ${same} が、円の中に重なっている（その上では回らない。広場の中に置くなら、メリーゴーラウンドを 0.1〜0.3 高くする）`);
    }
  });
  /* つかまって動く点：はじめの場所に、立って手が届くか（足場の縁から横 0.9m 以内・足場の上面から 1.5〜2.4m 上）。
     ジップラインは線の上、ロープは元の角度から反対がわの同じ角度まで、つかまった体（足は点の HANG 下）が動かない箱にぶつからないか */
  const open = makeWorld(stage); boxes.forEach((b, i) => { if (b.planks || b.frozen) open.smash(i); });   // 通り道の板張りは、割ったあとで見る（割るまで通れないのは、ステージの仕掛け）
  w.ropes.forEach((r, i) => {
    const [x, y, z] = r.at, name = { zip: 'ジップライン', swing: 'ロープ', balloon: 'ふうせん' }[r.kind];
    need(name, `点 ${i} の kind ${r.kind} は、zip・swing・balloon のどれでもない`);
    need(boxes.some(b => x > b.x0 - 0.9 && x < b.x1 + 0.9 && z > b.z0 - 0.9 && z < b.z1 + 0.9 && y - b.y1 >= 1.5 && y - b.y1 <= 2.4), `${name} ${i} (${x}, ${y}, ${z}) に、立って手が届く足場がない（横 0.9m 以内・1.5〜2.4m 下）`);
    if (r.kind === 'swing') need(Math.abs(r.rest) <= 1.3, `ロープ ${i} の元の角度 ${r.rest} が大きすぎる（1.3 まで）`);
    if (r.kind === 'balloon') need(r.top > r.y, `ふうせん ${i} の top が、元の高さより低い`);
    const path = r.kind === 'zip' ? Array.from({ length: 41 }, (_, k) => r.to.map((v, j) => [r.x, r.y, r.z][j] + v * k / 40))
      : r.kind === 'swing' ? Array.from({ length: 41 }, (_, k) => { const a = r.rest * (1 - k / 20); return [r.x + (r.axis === 'x' ? Math.sin(a) * r.len : 0), r.y - Math.cos(a) * r.len, r.z + (r.axis === 'x' ? 0 : Math.sin(a) * r.len)]; }) : [];
    const hit = path.find(q => open.wall(q[0], q[2], q[1] - HANG));
    need(!hit, `${name} ${i} につかまった体が、(${hit?.map(v => v.toFixed(1))}) で壁にぶつかる（そこで止まる）`);
  });
  // おもさ板（と load: n の条件）は、下りてから 0.4 秒は押されたまま。台に近いと、1 人で板を走りぬけて飛べてしまう
  boxes.forEach((b, i) => (b.launch?.aims || []).forEach(a => (a.on || []).forEach(k => { const p = plates[k]; if (p?.w && (p.need || a.load)) need(gap(b, { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 }) >= 2, `箱 ${i}（カタパルト）と、それを動かす信号 ${k} が、2m より近い`); })));
  plates.forEach((p, i) => { if (p.kind === 'rail') need(crates[p.crate]?.rail && ['min', 'max', ...(crates[p.crate].fork ? ['fork'] : [])].includes(p.at), `信号 ${i}（レールの端）が、レールの箱でない箱 ${p.crate} か、'min'・'max'（ポイントつき台車は 'fork' も）でない端を指している`); });
  // ポイントつき台車：分かれ目が本線の中にあるか（外にあると、支線へ入れない）
  crates.forEach((c, i) => { if (c.fork) need(c.fork.at >= c.rail.min && c.fork.at <= c.rail.max, `箱 ${i} のポイントの分かれ目 ${c.fork.at} が、本線（${c.rail.min}〜${c.rail.max}）の外にある`); });
  // クレーン：x・z・y の [番号, …] が、レールの箱を指しているか。鉄球：引ける長さ pull が、ふりこの長さ（len＋0.5）の 0.6 倍までか（玉の下に床がなくてもよい）
  (stage.cranes || []).forEach((k, i) => ['x', 'z', 'y'].forEach(a => { const v = k[a]; need(Array.isArray(v) ? crates[v[0]]?.rail && v.length === 3 : Number.isFinite(v), `クレーン ${i} の ${a} が、数か [レールの箱の番号, はじめ, 終わり] になっていない`); }));
  crates.forEach((c, i) => { if (c.pend) need((c.rail.max - c.rail.min) / 2 <= (c.pend.len + 0.5) * 0.6, `箱 ${i}（鉄球）の引ける長さが、ふりこの長さ（len＋0.5）${c.pend.len + 0.5} の 0.6 倍より長い（玉が高く上がりすぎ、つかんだ手が離れる）`); });

  /* まとあて・バンパー。
     球：置き場が、動かない床の上にあるか（動く床の上だと、戻ってきた球が宙に出る）。バンパーから 1.6m より離れているか（近いと、戻るたびに飛ばされる）。
     的：当てる球がステージにあるか。hold は 0 より大きいか。まん中が箱の中にないか。どれかの足場（箱・動く床のはじめの場所・かんらんしゃのゴンドラは 1 周のどこか）の上から投げた球が届くか
         （足場の上の、的から d m の所に立って投げた球のまん中が、的のまん中の高さから上下 0.7m 以内を通る d があるか。途中の壁は見ない）。
     バンパー：速さ bump は 3〜13 か。真下に床があるか。まん中から 1.6m 以内に、体をさえぎる動かない箱（ほかのバンパーも）がないか（あると、はね飛ばされた体が外へ出られず、
         その場ではねつづける）。セーブ地点から 2.5m より離れているか（やり直しで落ちてきた体が、すぐ飛ばされる）。shortcut: 動く床・門がバンパーのそばを通るかは見ない */
  const bumps = boxes.filter(b => b.bump), mid = b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], spot = (x, z) => ({ x0: x, x1: x, z0: z, z1: z });
  const arc = d => { const t = (d - 0.75) / THROW[0]; return 0.8 + THROW[1] * t - GRAV / 2 * t * t; };   // 足元から d m 先での、投げた球のまん中の高さ（足元から）
  w.crates.forEach((c, i) => {
    if (!c.ball) return;
    need(!movers.some(m => !m.water && c.x > m.b.x0 - 0.15 && c.x < m.b.x1 + 0.15 && c.z > m.b.z0 - 0.15 && c.z < m.b.z1 + 0.15 && Math.abs(m.b.y1 - c.y) < 0.05), `箱 ${i}（球）の置き場が、動く床の上にある（戻ってきた球が、宙に出る）`);
    need(!bumps.some(b => Math.hypot(c.x - mid(b)[0], c.z - mid(b)[1]) < 1.6), `箱 ${i}（球）の置き場が、バンパーから 1.6m 以内にある（戻るたびに飛ばされる）`);
  });
  plates.forEach((p, i) => {
    if (p.kind !== 'target') return;
    need(crates.some(c => c.ball), `信号 ${i}（的）に当てる球が、ステージにない`);
    need(p.hold == null || p.hold > 0, `信号 ${i}（的）の hold ${p.hold} は、0 より大きい秒数にする（省くと、当たったまま）`);
    need(!boxes.some(b => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1), `信号 ${i}（的）のまん中が、箱の中にある（球が当たらない）`);
    const reach = b => { const g = gap(b, spot(p.x, p.z)), far = g + Math.hypot(b.x1 - b.x0, b.z1 - b.z0); for (let d = Math.max(g, 0.6); d <= Math.min(far, 14); d += 0.2) if (Math.abs(arc(d) - (p.y - b.y1)) <= 0.7) return true; };
    need(boxes.concat(movers.filter(m => !m.water).flatMap(m => m.ring != null ? sweep(m) : [m.b])).some(reach), `信号 ${i}（的）(${p.x}, ${p.y}, ${p.z}) に、球が届く足場がない（的は、足場の上面から 3.2m 上まで）`);
  });
  bumps.forEach(b => {
    const i = boxes.indexOf(b), [x, z] = mid(b), near = boxes.find(k => k !== b && gap(k, spot(x, z)) < 1.6 && k.y1 > b.y0 + STEP && k.y0 < b.y0 + BODY);
    need(b.bump >= 3 && b.bump <= 13, `箱 ${i}（バンパー）の速さ ${b.bump} が、3〜13 でない`);
    need(boxes.some(k => k !== b && Math.abs(k.y1 - b.y0) < 0.01 && x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1), `箱 ${i}（バンパー）の真下に、床がない`);
    need(!near, `箱 ${i}（バンパー）のまん中から 1.6m 以内に、体をさえぎる箱 ${boxes.indexOf(near)} がある（はね飛ばされた体が外へ出られず、その場ではねつづける）`);
    cps.forEach((c, j) => need(Math.hypot(c.x - x, c.z - z) >= 2.5 || Math.abs(c.y - b.y0) > 3, `箱 ${i}（バンパー）が、セーブ地点 ${j} から 2.5m 以内にある`));
  });

  // 板張り：割れる重い箱（1m 以上）があるか。はじめから重い箱にふれていないか（ステージを始めたとたんに割れる）
  const heavy = w.crates.filter(c => c.heavy && (c.s >= 1 || c.snowball));   // ゆきだまは、太れば割れる
  boxes.forEach((b, i) => {
    if (!b.planks) return;
    need(heavy.length, `箱 ${i}（板張り）を割れる重い箱（1m 以上）が、ステージにない`);
    need(!heavy.some(c => !c.pend && ['x', 'y', 'z'].every(a => c.box[a + '0'] < b[a + '1'] + 0.1 && c.box[a + '1'] > b[a + '0'] - 0.1)), `箱 ${i}（板張り）が、はじめから重い箱にふれている`);
  });

  // 雪：ゆきだまがあるなら、雪の床があるか（なければ、ずっと小さいまま）。うすい氷の下 2.2m 以内に、動かない箱がないか（戻ってきた氷が、下に立つ人の頭や、落ちた大きなゆきだまに重なる）
  need(!crates.some(c => c.snowball) || boxes.some(b => b.snow), 'ゆきだまがあるのに、雪の床（snow）がない');
  movers.forEach((m, i) => { if (m.mode === 'thin') need(!boxes.some(b => b.x0 < m.b.x1 - 1e-6 && b.x1 > m.b.x0 + 1e-6 && b.z0 < m.b.z1 - 1e-6 && b.z1 > m.b.z0 + 1e-6 && b.y1 > m.b.y1 - 2.2 && b.y0 < m.b.y1),
    `動く床 ${i}（うすい氷）の下 2.2m 以内に、箱がある（下は、穴か水か、2.2m より下の床にする）`); });

  /* たいまつ・氷の壁・つらら：あたためるたいまつが、ステージにあるか。だれもさわらないのに、始めて 2.5 秒でとける・落ちる所に置いていないか（はじめから熱がとどいている）。
     つららは、動かない箱（板張り・氷の壁はのぞく）の下面からさがっているか／箱にめり込んでいないか／真下に着く足場（箱か動く床）があるか／落ちる途中で、ほかの箱のはしにかからないか */
  if (boxes.some(b => b.frozen) || crates.some(c => c.icicle)) {
    const hot = makeWorld(stage), cut = (c, b, e) => c.box.x0 < b.x1 - e && c.box.x1 > b.x0 + e && c.box.z0 < b.z1 - e && c.box.z1 > b.z0 + e;   // つららの太さぶんの柱が、箱 b に重なる
    for (let k = 0; k < 75; k++) hot.step(1 / 30, k * 1000 / 30, []);
    need(crates.some(c => c.torch), `氷の壁・つららをあたためる、たいまつ（torch）が、ステージにない`);
    boxes.forEach((b, i) => { if (b.frozen) need(!hot.broken.has(i), `箱 ${i}（氷の壁）に、はじめから、たいまつの熱がとどいている（だれもさわらないのに、とける）`); });
    w.crates.forEach((c, i) => {
      if (!c.icicle) return;
      const name = `箱 ${i}（つらら）`, top = c.y + c.h, fixed = boxes.filter(b => !b.planks && !b.frozen), under = b => c.x > b.x0 && c.x < b.x1 && c.z > b.z0 && c.z < b.z1 && b.y1 <= c.y + 1e-6;
      need(c.h > 0 && c.s > 0, `${name} の長さ・太さが、0 より大きくない`);
      need(!hot.crates[i].fell, `${name} に、はじめから、たいまつの熱がとどいている（だれもさわらないのに、落ちる）`);
      need(fixed.some(b => Math.abs(b.y0 - top) < 0.05 && c.x > b.x0 && c.x < b.x1 && c.z > b.z0 && c.z < b.z1), `${name} の上（高さ ${top}）に、さがる天井（動かない箱の下面）がない`);
      need(!boxes.some(b => cut(c, b, 0.01) && b.y0 < top - 0.05 && b.y1 > c.y + 0.01), `${name} が、さがっている場所で、箱にめり込んでいる`);
      const land = fixed.filter(under).sort((a, b) => b.y1 - a.y1)[0];
      need(land && land.y1 > stage.kill || movers.some(m => !m.water && sweep(m).some(under)), `${name} の真下に、着く足場がない（落ちても、元の場所にさがりなおすだけ）`);
      if (land) need(!boxes.some(b => b !== land && !b.planks && cut(c, b, 0.01) && b.y1 > land.y1 + 0.01 && b.y0 < c.y), `${name} が、落ちる途中で、ほかの箱のはしにかかる（真下は、つららの太さぶん、あけておく）`);
    });
  }
  // 箱：置き場所の真下に床があるか（なければ、落ちては戻るのをくり返す）。レールの箱は、レールの中にあるか（外にあると、二度と動かせない）
  w.crates.forEach((c, i) => {
    const g = w.groundBox(c.x, c.z, c.y, c.box), r = c.rail;
    need(c.pend || c.icicle || g && Math.abs(g.y1 - c.y) < 0.05, `箱 ${i} (${c.x}, ${c.y}, ${c.z}) の真下に、床がない`);
    if (r) need(['x', 'z'].includes(r.axis) && c[r.axis] >= r.min && c[r.axis] <= r.max, `箱 ${i} が、自分のレール（${r.axis} の ${r.min}〜${r.max}）の外に置いてある`);
  });

  // セーブ地点：やり直しは真上 14m から落ちてくる。その通り道と着地点が、いつも空いているか
  const solid = [...boxes.map((b, i) => [b, `箱 ${i}`]), ...movers.flatMap((m, i) => sweep(m).map(b => [b, `動く床 ${i}`]))];
  cps.forEach((c, i) => {
    const column = ([b]) => b.x1 > c.x - 1.5 && b.x0 < c.x + 1.5 && b.z1 > c.z - 1.5 && b.z0 < c.z + 1.5 && b.y1 > c.y + STEP && b.y0 < c.y + 14 + BODY;
    const near = ([b]) => b.hurt && gap(b, { x0: c.x, x1: c.x, z0: c.z, z1: c.z }) < 2.5 && b.y1 > c.y && b.y0 < c.y + 14 + BODY;
    need(!solid.some(column), `セーブ地点 ${i} (${c.x}, ${c.y}, ${c.z}) の真上（3m 四方・高さ 14m）に、${solid.find(column)?.[1]} が入る`);
    need(!solid.some(near), `セーブ地点 ${i} (${c.x}, ${c.y}, ${c.z}) から 2.5m 以内に、のこぎり（${solid.find(near)?.[1]}）が来る`);
    cps.forEach((k, j) => need(j <= i || Math.hypot(k.x - c.x, k.y - c.y, k.z - c.z) >= 6, `セーブ地点 ${i} と ${j} が、6m より近い`));
  });

  /* 乗ると動く床（ride）は、空になると出発点へ帰る。だから行き先には、その床を使わない帰り道がいる。
     足場（箱・動く床）から足場へ「行ける」とみなすのは：すき間 1.5m 以内で、上がる高さが 2.4m まで（トランポリンからは 5.2m まで。あみは何 m でも。下りるのは何 m でも）／
     ほかの乗ると動く床は、出発点から行き先へだけ／大砲台・カタパルトは、実際に飛ばして着いた足場へ。錠や時間は見ない（開けられるものとして数える）
     shortcut: 風・ワープ・せんぷうき箱・箱の踏み台は帰り道に数えない。それを帰り道にするステージができたら、ここに足す */
  const nodes = [...boxes.map(b => ({ at: [b], b })), ...movers.flatMap((m, i) => m.water ? [] : m.mode === 'ride' ? [{ at: [m.b], b: m.b, m: i }, { at: [sweep(m)[48]], b: m.b, far: i }] : [{ at: sweep(m), b: m.b, m: i }])];
  const fly = (from, v) => {                                                         // 箱 from の上から速さ v で飛んだ先の足場
    const p = makePlayer(w);
    Object.assign(p, { x: (from.x0 + from.x1) / 2, y: from.y1 + 0.01, z: (from.z0 + from.z1) / 2, vy: v[1], kvx: v[0], kvz: v[2], grounded: false });
    for (let i = 0; i < 900 && !p.grounded && !p.events.length; i++) p.step(1 / 60, 0, 0);
    const g = p.grounded && w.groundBox(p.x, p.z, p.y);
    return g && (g.m ? nodes.find(n => n.m === w.movers.indexOf(g.m)) : nodes[boxes.indexOf(g)]);
  };
  for (const n of nodes) n.shots = [n.b.fling, ...(n.b.launch?.aims || []).map(a => a.v)].filter(Boolean).map(v => fly(n.at[0], v));
  movers.forEach((m, i) => {
    if (m.mode !== 'ride') return;
    const seen = new Set([nodes.find(n => n.far === i)]);                            // 行き先に着いた床から、たどれる足場を広げていく
    for (const A of seen) for (const B of nodes) if (B.far == null ? walk(A, B) || A.shots.includes(B) : A.m === B.far) seen.add(B);
    need([...seen].some(n => n.m === i), `乗ると動く床 ${i} の行き先から、その床を使わずに出発点へ帰る道がない`);
  });
  return out;
}

// ここから下は、このファイルを直接動かしたときだけ（tools/test-adventure-mechanics.mjs は lint だけを借りる）
const dir = new URL('../apps/gallery/adventure-stages/', import.meta.url);
const all = fs.readdirSync(dir).map(f => /^(s\d+|[a-z])\.js$/.exec(f)?.[1]).filter(Boolean).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));   // sN.js と、つないだステージ a.js〜
const only = process.argv.slice(2).map(a => /^\d+$/.test(a) ? 's' + a : a);
for (const n of path.basename(process.argv[1] || '') !== 'lint-adventure.mjs' ? [] : only.length ? only : all) {
  const stage = (await import(new URL(`${n}.js`, dir).href)).default(kit), found = lint(stage);
  for (const text of found) console.log(`NG stage ${n} 「${stage.name}」: ${text}`);
  if (found.length) process.exitCode = 1; else console.log(`PASS stage ${n} 「${stage.name}」 has no authoring mistakes`);
}
