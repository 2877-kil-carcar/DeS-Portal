/* 道具・部品の目ざめ・丸太・かざりの検査（描画なし）。node tools/test-adventure2-things.mjs
   ふつうの「持つ・はめる・置く」と文字の道具は tools/test-adventure2-quest.mjs 道具、共通の規則は tools/test-adventure2-base.mjs */
import { bot, room, near, w, assert } from './adv2/walk.mjs';
import { ITEMS, LOGS, LIST } from '../apps/gallery/adventure2-list.js';
import { FIRES } from '../apps/gallery/adventure2-world.js';
import { logTip } from '../apps/gallery/adventure2-things.js';

const ok = t => console.log('ok ' + t), beside = (p, d = 1.5) => ({ x: p.x + d, z: p.z }), slot = i => LIST[ITEMS[i].to].slot;
const start = (i, more = {}) => {                                                     // 部品 i のそばから。もらえる謎は、もう解いてある
  const sent = [], a = bot(beside(ITEMS[i]), { dt: 1 / 30, base: { solved: [ITEMS[i].from], fires: [1, 2, 3, 4, 5, 6], ...more }, out: { flag: k => sent.push(k), item: (n, at) => sent.push([n, at]) } });
  return Object.assign(a, { sent, it: a.q.items[i] });
};
const take = a => { a.act('かけらを持つ'); assert.equal(a.q.hold, a.it.i); };
// 台へ持って行って、はめる
const fit = a => { a.go(slot(a.it.i), 1.9); a.act('はめこむ'); assert(a.sent.includes('k' + a.it.to) && a.q.hold < 0 && !a.q.lies(a.it), 'はまらない'); };

// ── 氷づけ：ねむっている間は、はまらない。火の 3 m 以内に、合わせて 6 秒 ──
{
  const a = start(6), { q, it } = a; assert.equal(q.mood(it), '氷づけ'); take(a); a.go(slot(6), 1.9); a.act('はめこむ');
  assert(a.log.includes('asleep') && q.hold === 6 && !a.sent.includes('k27'), 'ねむったまま、はまった');
  a.go(FIRES[1], 7); assert.equal(q.mood(it), '氷づけ・しずくが落ちている'); a.wait(9); assert.equal(q.asleep(it), 'ice', '遠い火でとけた');
  a.go(FIRES[1], 2.4); a.wait(3); a.go(beside(FIRES[1], 12), 1); a.wait(5); assert.equal(q.asleep(it), 'ice'); a.go(FIRES[1], 2.4); a.wait(4);
  assert.equal(q.asleep(it), ''); assert.equal(q.mood(it), ''); assert.equal(a.sent.filter(k => k === 't6').length, 1); assert(a.log.includes('t6')); fit(a);
  // 火のそばへ置いておいても、とける。火がついていなければ、とけない
  const b = start(9, { fires: [], items: { 9: [FIRES[3].x + 2, FIRES[3].z] } }); b.wait(8); assert.equal(b.q.asleep(b.it), 'ice'); b.me.warp(FIRES[3].x + 3, FIRES[3].z); b.wait(6.5); assert.equal(b.q.asleep(b.it), '');
}
ok('氷づけ');
// ── だまっている：6 m 以内で鐘を鳴らす。遠ければ、ふるえるだけ。まだ出ていない部品は、目ざめない ──
{
  const a = start(8), { q, it } = a, bell = q.toys.filter(t => t.kind === 'bell')[1]; take(a); a.go(beside(bell, 12), 1); assert.equal(q.mood(it), 'だまっている・ふるえている');
  a.back('おく'); a.use(bell, '鐘をならす', 1.6); assert.equal(q.asleep(it), 'mute'); assert(it.shake > 2); a.wait(4); assert(it.shake <= 0);
  a.use(it, 'かけらを持つ'); a.use(bell, '鐘をならす', 1.6); assert.equal(q.asleep(it), ''); assert.deepEqual(a.sent.filter(k => k[0] === 't'), ['t8']); assert.equal(q.asleep(q.items[10]), 'mute');
  const b = start(8, { solved: [] }); Object.assign(b.it, { x: bell.x, z: bell.z + 2 }); b.me.warp(bell.x + 1.5, bell.z); b.tick(); b.act('鐘をならす'); assert.equal(b.q.asleep(b.it), 'mute');
}
ok('だまっている');
// ── 曇っている：低い所でこくなり、高い所で晴れる。黒い星は、氷がとけるまで晴れない。岬のたき火でとけても、まだ晴れない ──
{
  const a = start(13), { q, it } = a; assert.equal(q.mood(it), 'うっすら曇っている'); take(a); a.go(slot(13), 1.9); assert.notEqual(q.mood(it), 'うっすら曇っている'); a.act('はめこむ');
  assert.equal(q.hold, 13); a.go({ x: 387.7, z: 279.2 }, 1); assert.equal(q.asleep(it), ''); fit(a);
  const b = start(14), top = { x: -375.9, z: -305.4 }; assert(w.heightAt(top.x, top.z) >= 55); take(b); b.me.warp(top.x, top.z); b.wait(1); assert.equal(b.q.mood(b.it), '氷づけ');
  b.me.warp(FIRES[6].x + 6, FIRES[6].z); b.go(FIRES[6], 2.4); b.wait(7); assert(b.log.includes('thaw')); assert.equal(b.q.asleep(b.it), 'fog', 'たき火の所で、いっぺんに目ざめた');
  assert(!b.sent.includes('t14')); b.back('おく'); assert.equal(b.sent.at(-1)[1][2], 1); b.use(b.it, 'かけらを持つ'); b.go(top, 1); assert.equal(b.q.asleep(b.it), ''); assert(b.sent.includes('t14'));
}
ok('曇っている・黒い星');
// ── 10 本とも：歩いて、目ざめさせて、台まで。かかる分 ──
{
  const mins = [], HILL = { 13: { x: 387.7, z: 279.2 }, 14: { x: -375.9, z: -305.4 } }, least = (l, p) => l.reduce((a, b) => near(a, p) < near(b, p) ? a : b);
  for (const [i, t] of ITEMS.entries()) if (t.to != null) {
    const a = start(i), s = a.t; take(a);
    for (const how of t.sleep || []) {
      if (how === 'ice') { const f = least(FIRES, a.me); a.go(f, 2.4); a.wait(6.2); } else if (how === 'fog') a.go(HILL[i], 1);
      else a.use(least(a.q.toys.filter(t => t.kind === 'bell'), a.me), '鐘をならす', 1.6);
    }
    assert.equal(a.q.asleep(a.it) || '', '', `${t.name} が目ざめない`); fit(a); mins.push(`${t.name} ${((a.t - s) / 60).toFixed(1)}`);
  }
  ok(`部品 10 本を、目ざめさせて、はめた（分）：${mins.join('・')}`);
}
// ── 台：印の合わない部品は、はまらない。もうはまった台には、何も出ない ──
{
  const a = start(7); take(a); a.me.warp(slot(12).x + 1.5, slot(12).z); a.tick(); a.act('はめこむ'); assert(a.log.includes('wrong')); assert.equal(a.q.hold, 7); assert(!a.sent.some(k => k[0] === 'k'));
  const b = start(7, { placed: [ITEMS[12].to] }); take(b); b.me.warp(slot(12).x + 1.5, slot(12).z); b.tick(); assert.notEqual(b.q.aim(b.me)?.label, 'はめこむ');
}
ok('合わない台');

// ── 部屋：2 人が同時に目ざめさせる → 札は 1 つ、お祝いも 1 人 1 回。氷だけとけた黒い星は、置けば、あとから来た人にも同じ ──
for (let seed = 1; seed <= 6; seed++) {
  const r = room({ seed, base: { solved: [3, 43] }, dt: 1 / 30 }), a = r.join(beside(ITEMS[6])), b = r.join(beside(ITEMS[6], -1.5)), wake = (e, k) => e.log.filter(x => x === k).length;
  a.act('かけらを持つ'); a.wait(0.5); assert(!b.q.lies(b.q.items[6])); for (const [k, e] of [a, b].entries()) e.me.warp(FIRES[1].x + 2.2, FIRES[1].z + k); a.wait(8);
  for (const e of [a, b]) { assert.equal(e.q.asleep(e.q.items[6]), ''); assert.equal(wake(e, 't6'), 1); } assert(r.db.has('t6'));
  a.back('おく'); a.me.warp(ITEMS[14].x + 1.5, ITEMS[14].z); b.me.warp(ITEMS[14].x - 1.5, ITEMS[14].z); a.wait(0.6); a.act('かけらを持つ');
  for (const [k, e] of [a, b].entries()) e.me.warp(FIRES[6].x + 2.2, FIRES[6].z + k); a.wait(8); a.back('おく'); a.wait(0.6);
  const c = r.join(beside(FIRES[6], 5)); for (const e of [a, b, c]) assert.equal(e.q.asleep(e.q.items[14]), 'fog', `種 ${seed}`);
  assert.equal(c.q.asleep(c.q.items[6]), ''); assert.equal(wake(c, 't6'), 0, '前の目ざめを、もう一度祝った');
}
ok('2 人が同時に目ざめさせる・あとから来る（6 回）');
// ── 部屋：運んでいる人が落ちた → 最後に見えた所に落ちる。知らせるのは 1 人だけ。あとから来た人にも、同じ所。持ち直せる ──
for (let seed = 1; seed <= 6; seed++) {
  const r = room({ seed, base: { solved: [15] }, dt: 1 / 30 }), who = seed % 3, l = [0, 1, 2].map(k => r.join({ x: ITEMS[7].x + 1.2 * (k - 1), z: ITEMS[7].z - 1 })), a = l[who], left = l.filter(e => e !== a);
  a.act('かけらを持つ'); a.wait(0.4); a.go({ x: ITEMS[7].x + 14, z: ITEMS[7].z + 9 }, 1); const at = { x: a.me.x, z: a.me.z }, puts = r.puts; r.ends.splice(who, 1); left[0].wait(1);
  for (const e of left) { assert(e.q.lies(e.q.items[7]), 'なくなった'); assert(near(e.q.items[7], at) < 0.2, `種 ${seed}：前の所へもどった`); } assert.equal(r.puts, puts + 1);
  const c = r.join(beside(at, 4)); assert(near(c.q.items[7], at) < 0.2); c.use(c.q.items[7], 'かけらを持つ'); c.wait(0.4); assert(!left[0].q.lies(left[0].q.items[7]));
  // 置いてから落ちた：動かない。画面を見ていない間（コマが進まず、知らせだけ届く）に置いて落ちても、同じ
  if (seed % 2) { c.back('おく'); c.wait(0.5); } else { c.q.putDown(c.me); for (const e = r.t + 1; r.t < e;) r.pump(); }
  const put = { x: c.q.items[7].x, z: c.q.items[7].z }; r.ends.pop(); left[0].wait(0.5); assert(near(left[0].q.items[7], put) < 0.1, '置いてから落ちた時に、動いた');
}
ok('運んでいる途中で落ちる（6 回）');
// ── 古いセーブ：目ざめ（tuned）がない・もう解けている・もうはめてある・部品を持ち出してある・こわれた番号 ──
{
  const old = { solved: [3, 15, 20, 40, 41, 43, 26, 27], placed: [22, 46], items: { 10: [10, -580], 14: [FIRES[0].x + 2, FIRES[0].z], 7: ['x', 3], 13: [9999, 9999], 6: null } };
  const a = bot(beside(FIRES[0], 5), { base: old }), { q } = a, how = q.items.map(t => q.asleep(t) || ''); assert.deepEqual(a.log, []);
  assert(!q.lies(q.items[6]) && !q.lies(q.items[8]) && !q.lies(q.items[9]), 'もう使った部品が、また出ている'); assert.deepEqual([how[10], how[13], how[14], how[7]], ['mute', 'fog', 'ice', '']);
  assert(near(q.items[10], { x: 10, z: -580 }) < 0.1 && near(q.items[13], ITEMS[13]) < 0.1 && near(q.items[7], ITEMS[7]) < 0.1); a.wait(7); assert.equal(q.asleep(q.items[14]), 'fog');
  const b = bot(FIRES[0], { base: { solved: [3, 43], tuned: [6, 7, 99, -1, 'x', 14] } }); assert.deepEqual([6, 14].map(i => b.q.asleep(b.q.items[i])), ['', '']); assert.deepEqual([...b.q.flags].filter(k => k[0] === 't').sort(), ['t14', 't6']);
  for (const v of [[0, 0, 5], [10, -580, -1], [10, -580, 'length'], [10, -580, 0.5], [NaN, 1, 1], null, 'x']) b.q.setItem(14, v); b.q.setItem(99, [1, 1]); const c = bot(FIRES[0], { base: { solved: [43] } });
  for (const v of [[10, -580, 2], [10, -580, 'length'], [10, -580, null]]) c.q.setItem(14, v); assert.equal(c.q.asleep(c.q.items[14]), 'ice'); c.tick();
}
ok('古いセーブ・でたらめな知らせ');

// ── 丸太：夜まで・朝まで。湖の言葉のあとは、道具をよべる（全部のたき火で、手がとどく所へ来る） ──
{
  for (const [i, l] of LOGS.entries()) {
    const sent = [], from = { x: FIRES[i].x + 1.5, z: FIRES[i].z - 3 }, a = bot(from, { dt: 1 / 30, out: { rest: s => sent.push(s), item: (n, at) => sent.push([n, at]) } }), { q } = a;
    const at = tip => { a.go(tip ? end(l) : front(l), 0.6); return q.aim(a.me)?.label; }; assert.equal(at(false), '夜まで休む', `丸太 ${i}`);
    const was = q.clock; a.act('夜まで休む'); assert(q.night > 0.98 && q.clock - was < 3); a.act('朝まで休む'); assert(q.night < 0.02); assert.equal(sent.length, 2); assert.notEqual(at(true), '道具をよぶ', '言葉の前から、よべる');
    q.raise('w2'); for (const t of q.items) if (t.to == null && near(t, l) < 8) Object.assign(t, { x: 0, z: -400 }); assert.notEqual(at(false), '道具をよぶ'); at(true); a.act('道具をよぶ');
    const came = q.items.filter(t => t.to == null && near(t, l) < 8); assert.deepEqual(came.map(t => t.kind).sort(), ['lantern', 'shovel']); assert.equal(sent.length, 4); assert.notEqual(q.aim(a.me)?.label, '道具をよぶ');
    for (const t of came) { a.go(t, 1); a.act(`${t.name}を持つ`); a.me.warp(0, -400); a.tick(); a.back('おく'); a.me.warp(from.x, from.z); }
  }
}
// 立つ所：丸太のまん中の前（たき火の側）／道具をよぶはしの外がわ
function front(l) { const f = FIRES.reduce((a, b) => near(a, l) < near(b, l) ? a : b), n = near(l, f); return { x: l.x + (f.x - l.x) / n, z: l.z + (f.z - l.z) / n }; }
function end(l) { const e = logTip(l); return { x: l.x + (e.x - l.x) * 2.3, z: l.z + (e.z - l.z) * 2.3 }; }
ok('丸太で休む・道具をよぶ（7 か所）');
{                                                                                     // 四つのランタンの謎：置いたランタンを、うばわずに、4 つともよべる。人が持っている物は来ない
  const r = room({ seed: 3, base: { words: [2] }, dt: 1 / 30 }), a = r.join(FIRES[2]), b = r.join(beside(ITEMS[0], 1)), l = LOGS[2], q = a.q; b.act('ランタンを持つ'); a.wait(0.4); const far = [];
  for (let n = 0; n < 3; n++) {
    a.me.warp(...Object.values(end(l))); a.tick(); a.act('道具をよぶ'); const t = q.items.find(t => t.kind === 'lantern' && near(t, l) < 4 && q.lies(t)); assert(t && t.i !== 0 && !far.includes(t), 'うばった');
    a.go(t, 1); a.act('ランタンを持つ'); a.me.warp(-111 + n * 40, -96); a.tick(); a.back('おく'); far.push(t);
  }
  assert.equal(new Set(far).size, 3); a.wait(0.5); for (const t of far) assert(near(b.q.items[t.i], t) < 0.1);
}
ok('ランタンを 4 つ集める');

// ── かざり：鐘と灯る石は、種類の touched を呼ぶ。目の石は、昼は人を、夜は 6 つとも同じ 1 点を見る。札も盤も動かない ──
{
  const a = bot(FIRES[0]), { q } = a, got = [], p = q.list.find(p => p.st.length); p.k = { ...p.k, touched: (_, __, what, i) => got.push(what + i) };
  for (const t of q.toys) if (t.kind === 'bell' || t.kind === 'lamp') { a.me.warp(t.x + 1.5, t.z); a.tick(); q.aim(a.me).run(); a.tick(); }
  assert.deepEqual(got.sort(), [0, 1, 2, 3, 4, 5].flatMap(i => ['bell' + i, 'lamp' + i]).sort());
  const eyes = q.toys.filter(t => t.kind === 'totem'), t = eyes[2]; a.me.warp(t.x + 5, t.z); a.tick(); assert.equal(q.mood(t), 'こちらを見ている'); assert.equal(q.mood(eyes[0]), '');
  q.rest(1); a.tick(); const goal = LIST[63], lines = eyes.map(t => { const m = /^北から(東|西)へ (\d+)° のほうを見ている$/.exec(q.mood(t)); return { t, a: (m[1] === '西' ? 1 : -1) * m[2] * Math.PI / 180 }; });
  // 文の角度（1° きざみ）で線を 2 本引いて、交わる所が、その場所の近く
  let best = 1e9; for (const u of lines) for (const v of lines) {
    const d = Math.sin(u.a - v.a); if (Math.abs(d) < 0.4) continue; const x = v.t.x - u.t.x, z = v.t.z - u.t.z, k = (z * Math.sin(-v.a) + x * Math.cos(v.a)) / d;
    best = Math.min(best, near({ x: u.t.x + Math.sin(u.a) * k, z: u.t.z + Math.cos(u.a) * k }, goal));
  }
  assert(best < 25, `交わる所が ${best.toFixed(0)} m ずれる`); q.rest(0); a.tick(); assert.equal(q.mood(eyes[0]), ''); assert.equal(q.count(), 0);
}
ok('かざり');
console.log('道具とかざり：全部 ok');
