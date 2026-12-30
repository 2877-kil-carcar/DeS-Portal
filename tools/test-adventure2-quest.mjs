/* もふもふ冒険 2 の謎を、全部の種類で検査する。描画も通信もなし。謎ごとに、いくつかのスレッドで並べて走らせる。
     node tools/test-adventure2-quest.mjs               全部の謎と、道具・部品・かざり（パソコンが空いていれば 1 分、混んでいれば 1 分半ほど）
     node tools/test-adventure2-quest.mjs 31 count      番号か種類をしぼる（「道具」は、道具・部品・かざりと、文字の道具だけ）
   謎 1 つにつき：
     ・盤（gate.check）：段の数・別の解き手・片方だけの候補・ヒント
     ・遊べるか（gate.bots）：ボットが 60 コマと 20 コマで解く・answer・はじめから・部屋。考えないボットの時間は、盤を作る時に run.mjs bots で見る
     ・文字の見え方：英語やデータの形がない・名前がかさならない・見る石と石板の中身が、盤の文に出ない
     ・でたらめ：文字の道具（play-adventure2.mjs）で 2 人がでたらめに動いても、故障しない・2 台が同じ形になる・書きこみが止まる
   共通の規則は test-adventure2-base.mjs、場所は test-adventure2.mjs、セーブは test-adventure2-save.mjs。盤がまだない謎も、不合格に数える */
import assert from 'node:assert/strict';
import os from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { LIST, STONES, ITEMS, DECOR } from '../apps/gallery/adventure2-list.js';

const ALL = [...LIST, ...STONES], STOP = 90;                                          // STOP：1 つの謎にかけてよい秒（終わらない解き手で、全部が止まらないように）
if (isMainThread) {
  os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
  const t0 = performance.now(), only = process.argv.slice(2), kinds = [...new Set(ALL.map(p => p.kind))], wrong = only.filter(k => k !== '道具' && !ALL[k] && !kinds.includes(k));
  if (wrong.length) { console.error(`ない番号か種類：${wrong.join(' ')}　種類：${kinds.join(' ')}`); process.exit(2); }
  const ids = ALL.filter(p => !only.length || only.includes(String(p.id)) || only.includes(p.kind)).map(p => p.id), done = new Map();
  // 長くかかる 2 人用とむずかしい謎から始める（終わりをそろえる）
  const hard = id => ALL[id].diff + (ALL[id].co ? 9 : 0), todo = [...(only.length && !only.includes('道具') ? [] : ['道具']), ...ids.toSorted((a, b) => hard(b) - hard(a))];
  const hands = Math.min(todo.length, Math.ceil(os.availableParallelism() * 0.75));
  await Promise.all(Array.from({ length: hands }, async () => {
    let w = null, end = null;
    while (todo.length) {
      const id = todo.shift(), t = performance.now(), r = await new Promise(ok => {
        end = ok; if (!w) {
          w = new Worker(new URL(import.meta.url)); w.on('message', v => end(v));
          w.on('error', e => end({ bad: ['止まった：' + String(e.stack || e).split('\n').slice(0, 3).join(' ')], dead: true }));
        }
        w.postMessage(id); setTimeout(() => ok({ bad: [`${STOP} 秒たっても終わらない`], dead: true }), STOP * 1000);
      });
      done.set(id, { said: [], ...r, sec: (performance.now() - t) / 1000 }); if (r.dead) { w.terminate(); w = null; }
    }
  }));
  let bad = 0; const none = ids.filter(id => done.get(id).none), say = (id, name) => {
    const r = done.get(id); if (r.none) return; bad += r.bad.length > 0; console.log(`${r.bad.length ? '×' : '○'} ${id} ${name}（${r.sec.toFixed(1)} 秒）`);
    if (only.length || id === '道具') r.said.forEach(t => console.log(t)); r.bad.forEach(t => console.log('  × ' + t));
  };
  if (done.has('道具')) say('道具', '・部品・かざり'); for (const p of kinds.flatMap(k => ids.filter(id => ALL[id].kind === k))) say(p, `${ALL[p].kind} ${ALL[p].name}`);
  if (none.length) console.log(`まだ盤がない謎 ${none.length}：${none.join(' ')}`);
  console.log(`合格 ${done.size - none.length - bad}・不合格 ${bad}・まだ ${none.length}（${((performance.now() - t0) / 1000).toFixed(0)} 秒）`);
  process.exit(bad || none.length ? 1 : 0);
}

// ── ここから下は、スレッドの中 ──
const { bot, near, reached, KIND, BOARD, mulberry } = await import('./adv2/walk.mjs'), gate = await import('./adv2/gate.mjs');
const { open, tidy } = await import('./play-adventure2.mjs');
const { nightAt, FIRES, CYCLE } = await import('../apps/gallery/adventure2-world.js');
const first = e => String(e?.stack || e).split('\n').filter(l => !/node:internal/.test(l)).slice(0, 2).map(t => t.trim()).join(' ').slice(0, 260);
const ugly = t => /[a-z]{2,}|NaN|[{}"[\]]{2}/.exec(t)?.[0];                           // 文に、英語か、データの形がまじっていないか

// 文字の見え方：どの段でも、はじめの形の文が読めて、よけいな物が出ない
function words(kit, id) {
  const bad = [], a = bot({ x: ALL[id].x, z: ALL[id].z - 60 }, { base: kit.base?.(ALL[id]) }), q = a.q, p = q.site(id), k = p.k;
  p.st.forEach((_, s) => {
    const no = t => bad.push(`文字・段 ${s + 1}：${t}`), b = k.begin(p, s), view = key => k.view(p, s, b, v => key != null && (v === key || v === 'lit'), q);
    p.v = [s, 0, ...b]; const none = view(null), text = kit.text(none); if (typeof text !== 'string' || !text.trim()) { no('盤の文がない'); return; }
    if (ugly(text)) no(`英語か、データの形「${ugly(text)}」`);
    for (const { key } of [...(p.slabs || []), ...q.eyes(p)]) {
      const own = view(key), t = String(kit.text(own, key) || '').trim(), eye = !/\d/.test(key), shut = String(kit.text(none, key) || '').trim();
      if (ugly(t)) no(`板 ${key} に、英語か、データの形「${ugly(t)}」`); if (!eye && !t) no(`石板 ${key} の文がない`); if (t && text.includes(t)) no(`板 ${key} に書いてある事が、盤の文にも出ている`);
      if (eye && JSON.stringify(own) !== JSON.stringify(none) && t === shut && kit.text(own) === text) no(`見る石 ${key} に立っても、文が変わらない`);
    }
    const l = kit.acts(none), names = l.map(m => m.name), twice = names.find((t, i) => !t || names.indexOf(t) !== i), odd = names.find(ugly), g = kit.grid?.(none);
    if (twice != null) no(`acts に、同じ名前か空の名前「${twice}」`); if (odd) no(`acts の名前に英語「${odd}」`); if (l.some(m => !m.act)) no('act のない acts');
    if (!l.length && !kit.grid) no('acts も grid もない'); if (g && !(g.w > 0 && g.w < 13 && g.h > 0 && g.h < 13 && g.s > 0.5)) no('grid の形がおかしい');
  });
  return bad;
}
// でたらめ：2 人が、文字の道具で、でたらめに動く
const ANY = ['北へ 3 m', '南西へ 4 m', '柱へ行く', 'はじめから', 'もどす', '決め石にさわる', 'さわる', 'おく', '待つ 3 秒', '見る石 1 を見る', '見る石 2 へ', '石板を見る', '石板 2 を見る',
  '手帳', '仲間へ行く', 'B2 へ行く', '東へ 1 マス', '跳ぶ', 'ヒント', '台へ行く', 'はめこむ', '火をもらう', '浜のたき火へ飛ぶ', '柱を見る', 'さわる ×3', '北へ 1 m ×2', 'もう一度あそぶ'];
async function monkey(kit, id) {
  const rnd = mulberry(id * 7 + 3), any = l => l[Math.floor(rnd() * l.length)], g = await open({ id, pair: true, part: true }), [a, b] = g.users, said = [];
  for (let n = 0; n < 16; n++) {
    const u = any(g.users), own = u.q.live(u.p) ? kit.acts(u.q.view(u.p)).map(m => m.name) : [], acts = [0, 1].map(() => own.length && rnd() < 0.7 ? any(own) : any(ANY));
    try { said.push(...g.run({ who: u.name, later: rnd() < 0.2, acts })); } catch (e) { return [`でたらめ：「${acts.join('」「')}」で故障 ${first(e)}`]; }
  }
  const bad = [], odd = said.map(t => t && ugly(t)).find(Boolean); if (odd) bad.push(`でたらめ：文に「${odd}」`); for (const u of g.users) { u.queue = []; u.a.send([]); }
  a.a.wait(4); const over = a.q.solved(id), [v, o] = [a, b].map(u => JSON.stringify(u.p.v)), puts = g.puts();
  if (over !== b.q.solved(id) || (!over && v !== o)) bad.push(`でたらめ：2 台がそろわない ${v} ${o}`);

  a.a.wait(3); if (g.puts() !== puts) bad.push('でたらめ：だれも動いていないのに、書きこみが続く'); return bad;
}
async function one(id) {
  const { kind } = ALL[id], bad = [], said = []; if (!(BOARD[kind][id] || []).some(Boolean)) return { none: true }; let kit;
  try { kit = (await import(`./adv2/${kind}.mjs`)).default; } catch (e) { return { bad: ['道具の import が通らない：' + first(e)] }; }
  const parts = {
    盤: () => gate.check(kit, kind, id), 体: () => gate.bots({ ...kit, dumb: {} }, kind, id),
    文字: () => ({ bad: words(kit, id) }), でたらめ: async () => ({ bad: await monkey(kit, id) })
  }, cost = [];
  for (const [name, f] of Object.entries(parts)) {
    const t = performance.now(); try { const r = await f(); bad.push(...r.bad); said.push(...(r.said || [])); } catch (e) { bad.push(first(e)); }
    cost.push(`${name} ${((performance.now() - t) / 1000).toFixed(1)}`);
  }
  said.push('  かかった秒：' + cost.join('・'));
  return { bad, said };
}

// ── 道具・部品・かざり・昼と夜 ──
async function tools() {
  const bad = [], said = [], ok = async (name, f) => { try { await f(); } catch (e) { bad.push(`${name}：${first(e)}`); } };
  const take = (a, it) => { a.me.warp(it.x + 3, it.z); a.tick(); a.use(it, /を持つ$/, 1.4); assert.equal(a.q.hold, it.i); assert(!a.q.lies(it)); };
  // 部品：もらえる謎を解くと出てくる → 持って歩く → 台にはめる → その段が遊べる
  const legs = []; for (const t of ITEMS.filter(t => t.kind === 'part')) ok(`部品 ${ALL[t.from].name}→${ALL[t.to].name}`, () => {
    const at = { x: t.x + 4, z: t.z }, i = ITEMS.indexOf(t), early = bot(at).q, sent = []; assert(!early.lies(early.items[i]), '解く前から部品がある');
    const a = bot(at, { dt: 1 / 30, base: { solved: [t.from], tuned: [i] }, out: { flag: k => sent.push(k) } }), p = a.p(t.to), it = a.q.items[i];
    assert(a.q.lies(it), '解いたのに、部品がない'); take(a, it); const s = a.t; a.go(p.slot, 1.9); legs.push((a.t - s) / 60); a.act('はめこむ');
    assert(sent.includes('k' + t.to) && a.q.hold === -1 && !a.q.lies(it)); const n = p.st.findIndex(s => s.part); if (n < 0) return;
    a.q.setState(p.id, [n, 9, ...p.k.begin(p, n)]); a.settle(p); assert(!a.q.needs(p), 'はめたのに、遊べない');
  });
  said.push(`  部品 ${legs.length} 本：歩いて ${legs.map(m => m.toFixed(1)).join('・')} 分`);
  // スコップ：足あとの謎まで、持って歩ける。近い 2 本の、早いほう
  const digs = LIST.filter(p => p.kind === 'trail').map(d => {
    const near2 = ITEMS.map((t, i) => ({ ...t, i })).filter(t => t.kind === 'shovel').sort((p, q) => near(p, d) - near(q, d)).slice(0, 2);
    return Math.min(...near2.map(t => {
      const a = bot(d, { dt: 1 / 30 }); take(a, a.q.items[t.i]); const s = a.t; return a.walk(d, d.r, 150) && a.q.hold === t.i ? a.t - s : 1e9;
    }));
  });
  if (digs.some(t => t > 1e8)) bad.push('スコップを持って行けない足あとの謎がある'); said.push(`  スコップ：足あとの謎まで ${digs.map(t => t.toFixed(0)).join('・')} 秒`);
  ok('ランタン', () => {                                                              // 手には 1 つだけ。置いた場所は、セーブに残る。おかしな場所は使わない
    const sent = [], a = bot(FIRES[0], { out: { item: (i, at) => sent.push([i, at]) } }), t = a.q.items[0];
    a.use(t, 'ランタンを持つ', 1.4); assert.notEqual(a.q.aim(a.me)?.label, '火をもらう');
    a.go({ x: t.x + 20, z: t.z + 9 }, 1); a.back('おく'); assert(a.q.lies(t) && near(t, a.me) < 1.2 && sent[0][0] === 0);
    const b = bot(FIRES[0], { base: { items: { 0: sent[0][1] } } }), o = b.q.items[0]; assert(near(o, t) < 0.2); b.q.setItem(0, [9999, 9999]); assert(near(o, t) < 0.2);
  });
  await ok('文字の道具', async () => {                                                  // 盤の中身によらない所だけ：ボタンの言葉・くり返し・飛ぶ・遠くの台・押す動きをためる・文のととのえ
    const part = ITEMS.find(t => t.to === 54), fire = `${'浜森湖山谷丘岬'[LIST[part.from].area]}のたき火へ飛ぶ`, g = await open({ id: part.to, fires: true }), { q, me } = g.users[0], go = (...acts) => g.run({ who: 'A', acts }).join('\n');
    assert(/1 回めで/.test(go('ない動き ×2'))); assert(!/つめ/.test(go(fire, '待つ 1 秒 ×3'))); assert(near(me, FIRES[LIST[part.from].area]) < 5); assert(!/つめ/.test(go('かけらを持つ', '浜のたき火へ飛ぶ')));
    assert(near(me, FIRES[0]) < 5 && q.hold >= 0, 'かけらを持って飛べない'); go(fire); assert(!/つめ/.test(go('台へ行く'))); assert(near(me, q.site(part.to).slot) < 1.5); assert(!/つめ/.test(go('はめこむ')) && q.flags.has('k' + part.to));
    assert.deepEqual([g.log().押した回数, g.log().動き], [2, 10]); q.flags.delete('f0'); assert(/まだ火がついていない/.test(go('浜のたき火へ飛ぶ'))); q.torch = 9; assert(/飛べない/.test(go(fire)));
    const r = await open({ id: LIST.find(p => p.co && p.kind === 'tiles').id, pair: true }), [{ p, q: o }] = r.users, was = p.v, push = (await import('./adv2/tiles.mjs')).default.acts(o.view(p))[0].name;
    r.run({ who: 'B', later: true, acts: [push] }); r.run({ who: 'A', acts: ['待つ 9 秒'] }); assert(p.v !== was, 'ためた「押す」で、盤が変わらない');
    assert.equal(tidy('    A B\n2 | _ 3 | 1   1\n1 | _ _ | 2   2\n（_ は、まだ立っていない台。まわりは石の数。？は見えない石）'), '       A B\n1  2 | _ 3 | 1\n2  1 | _ _ | 2\n（_ は、まだ立っていない台。まわりは石の数。）');
    assert.equal(tidy('1  □ [○]\n□ 消えた床　■ 光る床　[ ] 箱　○ 印\n光：A1 → B2'), '1  □ [○]\n□ 消えた床　[ ] 箱　○ 印\n光：A1 → B2');
  });
  ok('昼と夜', () => {
    assert.deepEqual([0, 599e3, 800e3, CYCLE * 1000 + 5].map(nightAt), [0, 0, 1, 0]);
    for (let t = 0; t < CYCLE * 2; t++) assert(Math.abs(nightAt(t * 1000) - nightAt(t * 1000 + 1000)) < 0.04);
  });
  ok('かざり', () => {                                                                // 歩いて行ける。さわっても、部屋へ知らせない・謎が解けない
    const sent = [], out = { flag: k => sent.push(k), state: i => sent.push(i), item: i => sent.push(i) }, a = bot(FIRES[0], { out }), seen = new Set();
    for (const t of a.q.toys) {
      assert(reached(t), `${t.kind} へ歩いて行けない`); a.me.warp(t.x + 1.6, t.z); a.tick(); seen.add(t.kind);
      if (t.kind === 'bell' || t.kind === 'lamp') { const k = a.q.aim(a.me); assert(k, t.kind + ' にさわれない'); k.run(); a.tick(); }
      if (t.kind === 'plate') { a.me.warp(t.x, t.z); a.tick(); assert(t.on); }
    }
    assert.deepEqual([seen.size, a.q.toys.length, a.q.count()], [6, DECOR.length, 0]); assert.deepEqual(sent.filter(k => !/^(f|61$)/.test(k)), [], '部屋へ知らせた');   // 鐘は、六つの鐘（61）の歌を始める
  });
  return { bad, said };
}
parentPort.on('message', async id => { let r; try { r = id === '道具' ? await tools() : await one(id); } catch (e) { r = { bad: [first(e)] }; } parentPort.postMessage(r); });
