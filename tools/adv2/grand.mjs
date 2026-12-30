/* もふもふ冒険 2：大きな謎（grand、60〜63）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
   盤は、島に 1 つしかない（鐘・石板・たき火の場所と、7 つの言葉で決まる）。spec に「えらんだ形」を書き、make は場所と線を計算するだけ。
   えらんだ形が、ただ 1 つの答えになるかは、check が全部の順番・置き方をためして確かめる */
import { assert, bot, room, mulberry, near, SITES } from './walk.mjs';
import { FIRES } from '../../apps/gallery/adventure2-world.js';
import { BELLS, SLABS, BEAST, BEAM, RING, REACH, LETTERS, CREST, spoken, joins, rings, crossing, seat, chime, dial, at, porch, TOTEMS, ISLAND, STAIRS, turns, still, reply, chorus, curtain, voices, vigil } from '../../apps/gallery/adventure2-k-grand.js';
import { makeNotes } from '../../apps/gallery/adventure2-notes.js';

// 7 つの地域の言葉（地域の番号の順：浜 森 湖 山 谷 丘 岬）。word の wordOf と同じでなければならない（check 60 が見る）
const WORDS = ['月目滴波渦', '木魚波渦滴', '魚波渦目星', '木月魚渦山', '滴波星木山', '山渦月木魚', '目魚木渦波'], NAME8 = '木渦星渦木';   // NAME8：島の名まえ（k の ISLAND と同じ。60 では、8 つめの皿の言葉）
const MARK = ['波', '魚', '渦', '渦', '波', '魚', '山'], CHAIN = [0, 3, 6, 2, 5, 4, 1], RIM8 = [...CHAIN, 7];   // 60②③・63：皿の丸の印と、7 つのしりとり（8 つめが入ると、輪になる）
const C = [-39.96, -465], CD = 299.75;                                                // 62：動かさない 2 つのランタン（C と、C から石板 5 の向きへ CD m）
const spec = {
  60: [{ goal: 5, way: [2, 0, 5, 3, 1], mark: ['山', '木', '波', '魚', '山', '渦', null] }, { goal: 7, way: CHAIN, mark: MARK, mirror: true },
    { burn: [32, 60, 120], hand: 30, size: [2, 0, 1, 2, 0, 1, 1, 2], way: RIM8, mark: [...MARK, '木'] }],
  61: [{ wait: [0, 0, 0, 0, 0, 0], ice: [], back: [], meet: [1], way: [6, null, 2, 0, 2, 4] }, { wait: [0, 0, 0, 0, 0, 0], ice: [1, 5], back: [], meet: [0, 1, 2, 3, 4, 5], way: [2, 0, 2, 6, null, 0] },
    { wait: [0, 0, 0, 0, 0, 0], ice: [1, 5], back: [1, 3], meet: [0, 1, 2, 3, 4, 5], way: [null, 0, 4, 4, 2, 0] }, { wait: [3, 0, 0, 5, 2, 6], ice: [0, 1, 2, 3, 4, 5], back: [1, 3], meet: [], at: [148, -504] }],
  // a：C と結ぶ石板・D と結ぶ石板（A、B の順）。のこりの 1 枚は、A と B を結ぶ。moon：見えている線が、うその石板（CD を結ぶ 5 番と、AB を結ぶ 4 番）
  62: [{ a: [[0, 5], [3, 2]], moon: [] }, { a: [[0, 2], [5, 1]], moon: [3, 4] }], 63: [{}, {}]
};
const small = v => Math.round(v * 1e5) / 1e5, dir = (a, b) => { const x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z); return [small(x / d), small(z / d)]; },
  xz = o => [Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10];
const perms = n => { const out = [], go = l => { if (l.length === n) { out.push([...l]); return; } for (let i = 0; i < n; i++) if (!l.includes(i)) { l.push(i);
  go(l); l.pop(); } }; go([]); return out; };
// 62 の 4 つの点と、線の向き
function lanterns(a, moon) {
  const c = { x: C[0], z: C[1] }, f = SLABS[4], u = dir(c, f), d = { x: c.x + u[0] * CD, z: c.z + u[1] * CD },
    meet = ([i, j]) => crossing(c, dir(c, SLABS[i]), d, dir(d, SLABS[j])), A = meet(a[0]), B = meet(a[1]), last = [0, 1, 2, 3, 5].find(i => !a.flat().includes(i));
  const line = SLABS.map((s, i) => i === 4 ? dir(s, d) : i === last ? dir(A, B) : dir(s, i === a[0][0] || i === a[1][0] ? c : d));
  // うその線：4 番は、まちがった方の置き場所（もう 1 組の交わり）を通り、5 番は、正しい置き場所 B を通る。「月の線の上には置かない」と思っても、どちらの組も決まらない
  const fake = { 3: () => crossing(c, dir(c, SLABS[a[0][0]]), d, dir(d, SLABS[a[1][1]])), 4: () => B };
  return { dir: line.map((l, i) => moon.includes(i) ? dir(SLABS[i], fake[i]()) : l), moon, ...(moon.length && { real: line }), at: [c, d, A, B].map(xz) };
}
function make(rnd, cond, site, s) {
  const mini = f => [Math.round(f.x / 2.2) / 10, Math.round((f.z + 60) / 2.2) / 10];   // 島の 1/22（湖の箱庭のまん中から）
  if (site.id === 60) { const { mirror, ...st } = cond, l = [...FIRES, ...(st.burn ? [SITES[63]] : [])].map(f => mini(f));
    return { ...st, at: l.map(([x, z]) => [mirror ? -x || 0 : x, z]), word: st.burn ? [...WORDS, NAME8] : WORDS }; }
  if (site.id === 61) return cond; if (site.id === 62) return lanterns(cond.a, cond.moon);
  const st = { word: WORDS, mark: MARK }; return s ? { ring: CHAIN.map(i => [i, MARK[i]]), mark: '木', ends: [spoken(st, CHAIN[6])[4], spoken(st, CHAIN[0])[0]], name: NAME8 } : { cold: true };
}

// ── 確かめる：作り方とは別に、全部ためす ──
let P7 = null; const perms7 = () => P7 ||= perms(7);
const chains = (st, n) => [...new Set(perms7().filter(o => o.slice(1, n).every((i, k) => joins(st, o[k], i))).map(o => o.slice(0, n).join('')))];
const rounds = st => chains(st, 7).filter(o => joins(st, +o[6], 7) && joins(st, 7, +o[0]));   // 8 つめ（7 番）が入ると輪になる、7 つの順
// 60③：輪の順に、皿から皿まで、氷の上を本当に歩いた秒（はやい人・ゆっくりの人）
let legs = null; const walkTimes = st => legs ||= [1, 0.8].map(pace => st.way.map((i, k) => { const p = SITES[60], a = st.at[i], b = st.at[st.way[(k + 1) % 8]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d],
  t = bot(at(p, [a[0] + u[0] * 1.5, a[1] + u[1] * 1.5]), { dt: 1 / 30 }); t.pace = pace; const t0 = t.t; t.walk(at(p, b), 1.6, 60); return t.t - t0 + 0.4; }));
// 輪を from 番めから回りつづける人：seven 7 つめで、7 つとも燃えているか／end 8 つとも燃えるのは、何枚めか（だめなら −1）
function around(st, T, from = 0) {
  const when = new Array(8).fill(-1e9), alive = (t, l) => l.every(i => t - when[i] <= st.burn[st.size[i]] - 0.8); let t = 0, seven = false;
  for (let n = 0; n < 24; n++) { const k = (from + n) % 8; when[st.way[k]] = t; if (n === 6) seven = alive(t, st.way.slice(0, 7)); if (alive(t, st.way)) return { seven, end: n + 1, sec: t }; if (T[k] > st.hand - 0.8) return { seven, end: -1, sec: t }; t += T[k]; }
  return { seven, end: -1, sec: t };
}
// 61：鐘 X で 5 つの輪を重ねる時の、鐘ごとの点（だめなら null）。動かない鐘は、いまの点のまま
const late = (st, i, g) => st.back.includes(i) ? REACH - g : g;                       // 輪が、鐘 i から g 点はなれた所へとどくまでの点
function settings(st, X) {
  const all = BELLS.map((_, i) => i).filter(i => i !== X), fixed = all.filter(i => st.ice.includes(i)).map(i => st.wait[i] + late(st, i, rings(i, X))); if (new Set(fixed).size > 1) return null;
  for (let D = fixed[0] ?? 0; D <= (fixed[0] ?? 20); D++) { const l = BELLS.map((_, i) => i === X ? null : D - late(st, i, rings(i, X))); if (all.every(i => l[i] >= 0 && l[i] < 10)) return l; } return null;
}
const spread = (st, o) => { const l = BELLS.map((d, i) => st.wait[i] + late(st, i, near(d, o) / RING)); return Math.max(...l) - Math.min(...l); };
const field = f => { const out = []; for (let x = -700; x < 700; x += 5) for (let z = -700; z < 700; z += 5) { const v = f({ x, z }); if (v != null) out.push({ x, z, v }); } return out; };
// 62：線の交わる所（BEAM の中にかさなる物は 1 つに）と、4 つの置き方。lines [石板の番号, 向き]
function covers(lines, need = () => true) {
  const pts = []; lines.forEach(([i, d], a) => lines.slice(a + 1).forEach(([j, e]) => { const o = crossing(SLABS[i], d, SLABS[j], e);
    if (!o || Math.abs(o.x) > 740 || Math.abs(o.z) > 740) return; const old = pts.find(q => near(q, o) < BEAM);
    if (old) { old.on.add(i); old.on.add(j); } else pts.push({ ...o, on: new Set([i, j]) }); }));
  const out = [], go = (l, k) => { if (l.length === 4) { if (lines.every(([i]) => l.filter(o => o.on.has(i)).length > 1) && need(l)) out.push(l); return;
    } for (let i = k; i < pts.length; i++) go([...l, pts[i]], i + 1); }; go([], 0); return { pts, out };
}
// 石板 i が、置いた灯りのどれか 2 つを結ぶ線の上に立っているか（線の見えない石板・うその石板は、これで決まる）
const between = i => l => l.some((a, k) => l.slice(k + 1).some(b => Math.abs((SLABS[i].x - a.x) * (b.z - a.z) - (SLABS[i].z - a.z) * (b.x - a.x)) / near(a, b) < BEAM)), hits = (st, l) => st.at.every(c => l.some(o => Math.hypot(o.x - c[0], o.z - c[1]) < 3));
async function wordsOK() { const { wordOf } = await import('../../apps/gallery/adventure2-k-word.js?v=5.00'); return WORDS.every((w, i) => [...(wordOf(i) || [])].join('') === w); }
const same = await wordsOK();
/* 63 */
const WORDS5 = () => all5 ||= Array.from({ length: 9 ** 5 }, (_, n) => [0, 1, 2, 3, 4].map(i => LETTERS[Math.floor(n / 9 ** i) % 9])); let all5 = null;
const high = rows => rows.map(r => r.map(o => o[1]).join('')).join(), fits = (a, b) => [...'波魚山渦木'].filter(c => high([turns([c], a)[1]]) === high([b]));   // fits：ならび a が b に変わった時、それに合うことば
// 輪の両わきの筋だけを見て合わせ、のこりは、でたらめに試す人：まん中の人の回数
function strings(st, rnd) {
  const one = () => { let l = null, n = 0; const got = [false, false]; for (;;) { n++; l = [0, 1, 2, 3, 4].map(i => (i === 0 && got[0]) || (i === 3 && got[1]) ? l[i] : LETTERS[Math.floor(rnd() * 9)]); got[0] = l[0] === st.ends[0]; got[1] = l[3] === st.ends[1]; if (l.join('') === st.name) return n; } };
  return Array.from({ length: 301 }, one).sort((a, b) => a - b)[150];
}
// 踊りだけから、字を読む。ならびが変わった拍は、それに合うことば。変わらない拍は、光の形
const readDance = () => { const rows = turns(ISLAND, STAIRS), shape = ISLAND.map(c => still(c) ? c : null); return shape.map((c, n) => c || fits(rows[n], rows[n + 1])[0]); };   // rows と shape が、柱の上で見える物の全部
const spell = (a, p, word) => { word.forEach((c, i) => { a.go(at(p, dial(i, 2.5)), 0.3); while (a.q.view(p).dials[i].letter !== c) { a.act('字を回す'); a.wait(0.2); } }); a.go(p, 1.6); a.act('島を呼ぶ'); };
const poleBy = (a, o) => a.q.list.filter(d => d.post && a.q.solved(d.id)).reduce((b, d) => !b || near(d.post, o) < near(b, o) ? d.post : b, null), toHearth = (a, p) => { a.me.warp(porch(p).x, porch(p).z); a.tick(); };
const upTo = n => Array.from({ length: n }, (_, i) => i), DONE = { fires: upTo(7), words: upTo(7), solved: upTo(63) }, lit63 = v => ({ ...DONE, mid: { 63: [1, 0, ...v] } }), START = [3, 8, 1, 5, 4, 0, 0, 0];
const at63 = (base, more = {}) => { const a = bot(porch(SITES[63]), { base, dt: 1 / 30, ...more }); return [a, a.p(63)]; }, called = (a, p, word) => { a.q.write(p, [...word.map(c => LETTERS.indexOf(c)), ...p.v.slice(7)]); a.go(p, 1.6); a.act('島を呼ぶ'); };
const TRIAL = {
  'まだの時は出ない'() {
    for (const miss of [60, 61, 62]) {
      const [a, p] = at63({ ...DONE, solved: upTo(63).filter(i => i !== miss), day: 676e3 }), q = a.q; q.hold = 0; a.go(p, 1.7);
      const v = q.view(p), { known } = makeNotes({ get: () => ({ quest: q, save: { near: [63] }, me: a.me }) });
      assert(!v.here && !v.open && q.aim(a.me)?.label !== '火をうつす' && q.here(a.me)?.p.id !== 63 && !p.v[9] && !known(SITES[63]) && known(SITES[0]), `${miss} がまだなのに、炉が分かる`);
      assert.equal(v.stars?.length ?? 0, miss === 60 ? 0 : 7); for (const d of TOTEMS) { a.me.warp(seat(d).x, seat(d).z); a.tick(); assert(q.here(a.me)?.p.id !== 63, '目の石のそばで、名前が出る'); }
    }
  },
  '通し（山のたき火から）'() {
    const a = bot({ x: FIRES[3].x + 1.5, z: FIRES[3].z - 3 }, { base: { ...DONE, day: 676e3 }, dt: 1 / 30 }), p = a.p(63); assert.equal(a.q.view(p).stars.length, 8);
    SOLVE[63](a, p); a.settle(p); assert.equal(p.v[0], 1); SOLVE[63](a, p); assert(a.q.solved(63)); assert.equal(readDance().join(''), NAME8);
  },
  '部屋'() {
    const r = room({ seed: 63, base: lit63(START), dt: 1 / 30 }), a = r.join(porch(SITES[63])), b = r.join({ x: FIRES[2].x + 3, z: FIRES[2].z }), p = a.p(63); called(a, p, [...'波滴魚目渦']); a.wait(6.5);
    const [x, y] = [a, b].map(e => chorus(e.q)); assert(x && y && Math.abs(x.f - y.f) < 0.05 && y.word.join('') === '波滴魚目渦', '柱の拍が、そろわない'); called(a, p, ISLAND); a.wait(1); assert(b.q.solved(63));
    assert(Math.abs(curtain(a.q) - curtain(b.q)) < 1, '終わりの 0 秒が、そろわない');
  },
  'しまって開く'() {
    const [a, p] = at63(lit63(START)); called(a, p, [...'波滴魚目渦']); a.wait(7); const [b, o] = at63({ ...DONE, mid: a.q.mid() }), v = b.q.view(o);
    assert.deepEqual([v.back.join(''), v.dials.map(d => d.letter).join(''), chorus(b.q), v.own], ['渦目魚滴波', '波滴魚目渦', null, null]);
    const [c, e] = at63({ ...DONE, solved: upTo(64) }), w = c.q.view(e); assert(c.q.up(e) && w.here && w.fire && w.stones.length === 7 && w.called.join('') === NAME8, '解いたあとに、炉がない');
  },
  '押した時に、正しいと分からない'() {
    const seen = [ISLAND, [...'木渦月渦木'], [...'波渦星目木']].map(word => { const [a, p] = at63(lit63(START)); called(a, p, word); const l = []; for (const t of [0.2, 1, 3]) { a.wait(t - (l.length ? [0.2, 1, 3][l.length - 1] : 0)); const { own, called: c, dials, ...v } = a.q.view(p); l.push([v, own.beat, a.q.aim(a.me)?.label, a.q.back(a.me)?.label]); } return JSON.stringify(l); });
    assert(seen.every(s => s === seen[0]), '名まえの時だけ、見え方がちがう');
  },
  '光がおりてくる'() {
    const a = bot({ x: SITES[63].x, z: SITES[63].z + 299 }, { base: { ...DONE, day: 676e3 }, dt: 1 / 30 }), p = a.p(63), kin = () => a.q.view(p).kin, seen = []; for (const d of [299, 240, 240, 150, 60]) { a.me.warp(p.x, p.z + d); a.wait(1); seen.push(kin().n); } assert.deepEqual(seen, [0, 1, 1, 2, 3]); a.wait(4); assert.deepEqual(kin(), { n: 5, home: false });
    a.me.warp(p.x, p.z + 400); a.wait(1); assert.equal(kin().n, 0, '遠くへ行っても、ついてくる'); a.me.warp(p.x, p.z + 11); a.wait(0.2); assert.deepEqual(kin(), { n: 5, home: true }); a.q.hold = 0; a.go(p, 1.7); a.act('火をうつす'); a.settle(p); assert.equal(kin(), null);
    a.wait(300); assert(!p.own.sung, '炉の光が、早く踊りすぎる'); a.wait(70); assert(p.own.sung > 0, '止まった人の前で、踊らない');
  },
  '分かったあとに呼ぶ'() {
    const r = room({ seed: 64, base: lit63(START), dt: 1 / 30 }), a = r.join(porch(SITES[63])), b = r.join({ x: FIRES[2].x + 3, z: FIRES[2].z }), p = a.p(63), name = e => e.q.back(e.me)?.label; a.me.warp(p.x, p.z + 1.7); a.tick(); assert.equal(name(a), undefined); called(a, p, ISLAND);
    a.wait(1); assert.equal(name(a), undefined, '解けた時に、すぐ分かる'); a.wait(12); assert.equal(name(a), '島を呼ぶ'); assert.equal(chorus(a.q), null); b.me.warp(FIRES[2].x + 2, FIRES[2].z); b.wait(0.5); b.back('島を呼ぶ'); b.wait(1.2);
    const [x, y] = [a, b].map(e => chorus(e.q)); assert(x && y && Math.abs(x.f - y.f) < 0.05 && x.word.join('') === NAME8, '仲間の柱が、踊らない'); assert.equal(name(b), undefined); b.wait(12); assert(!chorus(a.q) && !chorus(b.q) && name(b) === '島を呼ぶ', '1 回で終わらない');
  },
  // 終わりの場面からの、みんなの声：題の 5 字と返事さがしは、部屋で 1 つ → 光は下り階段で待つ → だれかが返すと、のぼり階段。そのあとは、呼べば、島が返す
  'みんなの声'() {
    assert.equal(high([turns(ISLAND, [...STAIRS].reverse()).at(-1)]), high([STAIRS]), '2 度言っても、元にもどらない');
    const r = room({ seed: 65, base: lit63(START), dt: 1 / 30 }), a = r.join(porch(SITES[63])), b = r.join({ x: FIRES[2].x + 2, z: FIRES[2].z }), p = a.p(63), o = b.p(63), both = f => [a, b].map(e => f(e.q)), up = { down: false, f: 0 }, down = { down: true, f: 0 };
    assert.deepEqual(both(vigil), [null, null]); called(a, p, ISLAND); a.wait(12); assert.deepEqual([both(voices), both(vigil)], [[0, 0], [null, null]], '終わりの場面の前に、光が出る');
    for (let n = 1; n < 7; n++) { const [e, s] = n % 2 ? [a, p] : [b, o]; s.k.speak(s, e.q, n); a.wait(0.5); assert.deepEqual(both(voices), [n, n], '声の数が、そろわない'); }
    assert.deepEqual(both(vigil), [down, down]); a.wait(30); assert.deepEqual(both(vigil), [down, down], '返事を待たない'); b.q.hold = 0; assert.equal(b.q.back(b.me)?.label, '島を呼ぶ', 'ランタンを持っていると、呼べない');
    b.q.back(b.me).run(); a.wait(2); assert(both(vigil).every(l => l.down && l.f > 1 && l.f < 3)); a.wait(4); assert.deepEqual([both(voices), both(vigil)], [[7, 7], [up, up]]);
    b.wait(1); b.back('島を呼ぶ'); b.wait(5); assert.deepEqual(both(vigil), [down, down]); b.wait(8); assert.deepEqual([both(voices), both(vigil)], [[9, 9], [up, up]], '島が、返事をしない');
    const [c] = at63({ ...DONE, solved: upTo(64) }); assert.deepEqual(vigil(c.q), up, '解いたセーブで、光がのぼり階段でない');
  },
  '逆に回す'() { const [a, p] = at63(lit63(START)); a.q.hold = 0; a.go(at(p, dial(1, 2.5)), 0.3); a.back('逆に回す'); a.act('字を回す'); a.back('逆に回す'); assert.equal(p.v[3], 7); },
  '終わりの 0 秒'() {
    const [a, p] = at63(lit63(START)); called(a, p, ISLAND); a.wait(1); assert(Math.abs(a.q.now - curtain(a.q) - 1000) < 150); a.wait(20); assert.equal(a.q.now - curtain(a.q), 4300);   // 呼んだ人／20 秒おくれた人
    const [b] = at63(lit63(START)); b.q.raise('s63', false); assert.equal(b.q.now - curtain(b.q), 4300); const [c, o] = at63(lit63(START)); c.q.win(o); assert(c.q.solved(63)); assert.equal(c.q.now - curtain(c.q), 4300);   // 札だけ／おまかせ
  }
};
function check(id, s, st) {
  const v = {}; let ok = true; const want = (name, value, good) => { v[name] = value; ok &&= !!good; };
  if (id === 60 && s < 2) {
    const l = chains(st, st.goal); want('つながり方', l.length, l.length === 1 && l[0] === st.way.join('')); want('言葉', same ? '同じ' : 'ちがう', same);
    want('印を見ない', chains({ ...st, mark: [] }, st.goal).length, !chains({ ...st, mark: [] }, st.goal).length);
    if (!s) { want('出てくる印', [...new Set(st.way.map(i => st.mark[i]))].join(''), new Set(st.way.map(i => st.mark[i]).filter(Boolean)).size === 5); want('2 つの組', chains(st, 2).length, true); } else {
      const old = make(null, spec[60][0], SITES[60], 0).at;                           // ①の並びのままだと思った人：いちばん近い皿の地域だと思う
      const see = st.at.map(c => old.reduce((b, o, i) => Math.hypot(o[0] - c[0], o[1] - c[1]) < Math.hypot(old[b][0] - c[0], old[b][1] - c[1]) ? i : b, 0)),
        wrong = { word: st.at.map((_, i) => st.word[see[i]]), mark: st.mark };
        want('左右を取りちがえた人', chains(wrong, 7).length, !chains(wrong, 7).length && new Set(see).size === 7);
    }
  } else if (id === 60) {
    const [T, slow] = walkTimes(st), [a, b] = [T, slow].map(t => around(st, t)), [c, d] = [T, slow].map(t => around(st, t, 7)); want('8 つの輪', rounds(st).length, rounds(st).join() === st.way.slice(0, 7).join('')); want('印を見ない', rounds({ ...st, mark: [] }).length, !rounds({ ...st, mark: [] }).length);
      want('7 つそろうか', `${a.seven}・ゆっくり ${b.seven}`, a.seven && b.seven); want('8 つ燃えるのは、何枚め', `${a.end}（${a.sec.toFixed(0)} 秒）・ゆっくり ${b.end}`, a.end > 9 && b.end > 9);
    want('8 つめから始めた人', `${c.end}（${c.sec.toFixed(0)} 秒）・ゆっくり ${d.end}`, c.end === 8 && d.end === 8);
  } else if (id === 61 && st.meet.length) {
    const l = BELLS.map((_, X) => X).filter(X => settings(st, X)); want('重ねられる鐘', l.map(i => BEAST[i]).join(''), st.meet.some(X => l.includes(X)) && (s === 0 || l.length === 1));
      const X = st.meet.find(X => l.includes(X)); want('点', settings(st, X).join(), settings(st, X).join() === st.way.join()); if (s) want('①の鐘では', '重ならない', !settings(st, spec[61][0].meet[0])); if (s === 2) want('印を見ない人は', '②と同じ鐘', [0, 1, 2, 3, 4, 5].filter(X => settings({ ...st, back: [] }, X)).join() === '4' && l[0] !== 4);
  } else if (id === 61) {
    const all = field(o => { const v = spread(st, o); return v < 0.5 ? v : null; }), P = { x: st.at[0], z: st.at[1] }; want('重なる所', `${all.length * 25} m²・ずれ ${spread(st, P).toFixed(2)}`, all.length && all.every(o => near(o, P) < 30) && spread(st, P) < 0.2);
      want('鐘のそばのずれ', BELLS.map(d => spread(st, d).toFixed(1)).join('・'), BELLS.every(d => spread(st, d) > 1.5));
  } else if (id === 62) {
    const all = st.dir.map((d, i) => [i, d]), lines = all.filter(([i]) => !st.moon.includes(i)), { out } = covers(lines), got = out.filter(l => st.moon.every(i => between(i)(l)));
      want('置き方', got.length, got.length === 1 && hits(st, got[0])); want('3 本の交わり', covers(all).pts.filter(o => o.on.size === 3).length, true);
    if (s) {
      want('うそでない線だけ', out.length, out.length === 3); const keep = out.filter(l => [0, 1].every(k => l.some(o => Math.hypot(o.x - st.at[k][0], o.z - st.at[k][1]) < 3))); want('①の 2 つを残す', keep.length, keep.length === 2);
      want('見えているうその線をよける置き方', keep.filter(l => st.moon.every(i => l.every(o => Math.abs((o.x - SLABS[i].x) * st.dir[i][1] - (o.z - SLABS[i].z) * st.dir[i][0]) > BEAM))).length, keep.every(l => st.moon.some(i => l.some(o => Math.abs((o.x - SLABS[i].x) * st.dir[i][1] - (o.z - SLABS[i].z) * st.dir[i][0]) < BEAM))));
    } else { const five = covers(all.filter(([i]) => i !== 5)).out.filter(between(5)); want('6 番の線を見ずに', five.length, five.length === 1 && hits(st, five[0])); }
    want('たき火から', st.at.map(([x, z]) => Math.round(Math.min(...FIRES.map(f => near(f, { x, z }))))).join('・') + ' m', true);
  } else if (s) {
    const w = { word: [...WORDS, st.name], mark: [...MARK, st.mark] }, rows = turns(ISLAND, STAIRS), twins = WORDS5().filter(l => high(turns(l, STAIRS)) === high(rows));
    want('輪', RIM8.length, st.ring.map(([i]) => i).join() === CHAIN.join() && RIM8.every((i, k) => joins(w, i, RIM8[(k + 1) % 8])) && rounds(w).length === 1);
    want('名まえ', st.name, st.name === ISLAND.join('') && spoken(w, 7)[0] === st.ends[0] && spoken(w, 7)[4] === st.ends[1] && reply(ISLAND).join('') === st.name);
    want('1 拍ごとに合うことば', rows.slice(1).map((r, n) => fits(rows[n], r).join('') || '−').join('・'), rows.slice(1).every((r, n) => fits(rows[n], r).join('') === (still(ISLAND[n]) ? '' : ISLAND[n])));
    want('お祝いとならびが同じ字', twins.length, twins.length === 4 && twins.every(l => still(l[2]) && l.every((c, i) => i === 2 || c === ISLAND[i])));
    want('返事が逆さでない字', WORDS5().filter(l => reply(l).join('') !== [...l].reverse().join('')).length, WORDS5().every(l => reply(l).join('') === [...l].reverse().join('')));
    const n = strings(st, mulberry(63)); want('筋だけを見る人', `まん中 ${n} 回`, n >= 300);
    for (const [name, f] of Object.entries(TRIAL)) { let e = ''; try { f(); } catch (o) { e = String(o.message).split('\n')[0]; } want(name, e || 'よい', !e); }
  }
  return { ok, values: v };
}

// ── 解く：見える物だけから考えて、体で歩く ──
const reach = (a, o, stop) => { a.fly(o); a.go(o, stop); }, lamp = t => t.kind === 'lantern', byMe = a => BELLS.reduce((b, d) => near(d, a.me) < near(b, a.me) ? d : b);
const pickUp = (a, o) => { const t = a.q.items.filter(t => lamp(t) && a.q.lies(t) && !o.keep?.(t)).reduce((b, t) => !b || near(t, o) < near(b, o) ? t : b, null);
  reach(a, t, 1.4); a.act('ランタンを持つ'); };
const SOLVE = {
  60(a, p) {
    const s = p.v[0], see = () => a.q.view(p);
    if (s < 2) {
      a.eye(p, 'a'); const v = see(), of = v.plates.map(o => o.crest ? CREST.indexOf(o.crest) : FIRES.reduce((b, f,
        i) => { const d = i => Math.hypot(-FIRES[i].x / 22 - o.c[0], (FIRES[i].z + 60) / 22 - o.c[1]); return d(i) < d(b) ? i : b; }, 0));   // 紋がなければ、左右を逆にした島の形から
      const w = { word: of.map(i => WORDS[i]), mark: v.plates.map(o => o.mark?.[1]) },
        order = perms7().find(o => o.slice(1, v.goal).every((i, k) => joins(w, o[k], i)));
        for (const i of order.slice(0, v.goal)) a.use(at(p, v.plates[i].c), '皿を灯す', 1.4); if (s) a.use(p.commit, '決める', 1.4); return;
    }
    if (near(a.me, p) > 1.8) a.go(p, 1.7); a.act('火をもらう');
    for (let n = 0; n < 20 && !a.q.solved(60); n++) { a.go(at(p, p.st[2].at[RIM8[n % 8]]), 1.5); a.act('火をうつす'); a.tick(); }
  },
  61(a, p) {
    const v = a.q.view(p), st = { wait: v.bells.map(b => b.wait), back: v.bells.flatMap((b, i) => b.mark ? [i] : []), ice: v.bells.flatMap((b, i) => b.ice ? [i] : []) };
    if (!v.mineGoal) {
      const l = v.bells.map((b, i) => b.goal ? settings(st, i) : null).find(Boolean), d = near(byMe(a), a.me) < 40 ? byMe(a) : BELLS[1]; reach(a, seat(d), 1);
      l.forEach((n, j) => { if (n == null) return; for (let k = 0; k < 10 && p.v[2 + j] !== n; k++) { a.go(chime(d, j, 2.4), 0.3); a.act('小さい鐘にさわる'); a.wait(0.24); } });
    } else { const o = field(o => spread(st, o)).reduce((b, o) => o.v < b.v ? o : b); reach(a, byMe(a), 1.7); a.act('鐘をならす'); a.go(o, 2); }
    for (const s = p.v[0], end = a.t + 60; a.t < end && p.v[0] === s && !a.q.solved(61);) a.tick();
  },
  62(a, p) {
    const see = () => a.q.view(p), s = p.v[0]; if (see().slabs.some(o => !o.line)) { pickUp(a, a.me); for (const i of [0, 1, 3, 4, 2]) { reach(a, seat(SLABS[i]), 1);
      a.wait(0.2); } a.back('おく'); }
    const v = see(), known = v.slabs.map((o, i) => [i, o.line]).filter(([i, l]) => l && !v.slabs[i].moon), rest = [0, 1, 2, 3, 4, 5].filter(i => !known.some(([k]) => k === i)), l = covers(known, l => rest.every(i => between(i)(l))).out[0];
    const on = o => a.q.items.some(t => lamp(t) && a.q.lies(t) && near(t, o) < 3), keep = t => l.some(o => near(t, o) < 3);
      for (const o of l) { if (p.v[0] !== s || a.q.solved(62) || on(o)) continue; pickUp(a, { ...o, keep }); reach(a, o, 0.8);
      if (a.q.hold >= 0) a.back('おく'); a.wait(0.3); }
  },
  63(a, p) {
    if (!p.v[0]) { pickUp(a, a.me); reach(a, p, 2); a.act('火をうつす'); a.back('おく'); return; }
    a.go(p, 1.6); a.act('島を呼ぶ'); a.wait(5); reach(a, poleBy(a, FIRES[2]), 3); a.wait(7); assert(p.own.saw, '柱の踊りが、手帳に写らない'); toHearth(a, p); spell(a, p, readDance());   // 呼んで、柱の踊りを見て、読んで、呼ぶ
  }
};

// ── 考えないボット（1 回ぶん。かかった秒は、歩く長さから）──
const any = (l, rnd) => l[Math.floor(rnd() * l.length)], mix = (l, rnd) => l.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]), HOUR = 3600,
  tries = (sec, rnd, one) => { let t = 0, n = 0; while (t < HOUR) { t += sec; n++; if (one(rnd)) return { win: true, ops: n, sec: t };
  } return { win: false, ops: n, sec: t }; };
const count = (st, o) => o.filter((i, k) => k && joins(st, o[k - 1], i)).length;
const dumb = {
  でたらめ(st, rnd, id, s) {
    if (id === 60 && s === 0) { let l = [], n = 0; while (n < 400) { const i = Math.floor(rnd() * 7); n++;
      l = l.length && joins(st, l.at(-1), i) && !l.includes(i) ? [...l, i] : [i]; if (l.length === st.goal) return { win: true, ops: n, sec: n * 6 };
      } return { win: false, ops: n, sec: n * 6 }; }
    if (id === 60 && s === 1) {                                                       // 印の意味は分からないが、いままでの「つながった数」とは、食いちがわない順だけを試す人
      let left = perms7(), n = 0; while (left.length && n * 90 < HOUR) { const o = any(left, rnd), k = count(st, o); n++; if (k === 6) return { win: true, ops: n * 7, sec: n * 90 };
        const pairs = new Set(o.slice(1).map((i, m) => o[m] * 8 + i)); left = left.filter(l => l !== o && l.slice(1).filter((i, m) => pairs.has(l[m] * 8 + i)).length <= k); } return { win: false, ops: n * 7, sec: HOUR };
    }
    if (id === 60) {                                                                  // 手の火を、行きあたりの皿へ
      const when = new Array(8).fill(-1e9); let t = 0, from = -1, n = 0, held = 0; while (t < HOUR) { const alive = i => t - when[i] < st.burn[st.size[i]], on = st.at.map((_, i) => i).filter(alive); if (on.length === 8) return { win: true, ops: n, sec: t };
        if (t - held > st.hand) { from = on.length ? any(on, rnd) : -1; held = t; } const i = any(st.at.map((_, i) => i).filter(i => i !== from), rnd); n++; t += 8; if (from < 0 ? !on.length : joins(st, from, i)) { when[i] = t; from = i; held = t; } } return { win: false, ops: n, sec: t };
    }
    if (id === 61) return st.meet.length ? tries(30, rnd, r => { const l = st.wait.map((v, i) => st.ice.includes(i) ? v : Math.floor(r() * 10)); return st.meet.some(X => new Set(l.flatMap((v, i) => i === X ? [] : [v + late(st, i, rings(i, X))])).size === 1); }) : tries(45, rnd, r => spread(st, { x: -160 + r() * 440, z: -570 + r() * 490 }) < 0.5);
    if (id === 62) { const { pts } = covers(st.dir.map((d, i) => [i, d])); return tries(240, rnd, r => hits(st, mix(pts, r).slice(0, 4))); }
    return s ? tries(12, rnd, r => [...st.name].every(c => any(LETTERS, r) === c)) : { win: true, ops: 1, sec: 400 };
  },
  // 前の段のやり方を、そのまま使う人
  近道(st, rnd, id, s) {
    const no = { win: false, ops: 1, sec: HOUR }; if (!s) return dumb.でたらめ(st, rnd, id, s);
    if (id === 60) return { ...no, win: s === 1 ? chains({ ...st, mark: [] }, 7).length > 0 : around(st, walkTimes(st)[0]).end === 8 };   // ②：印を見ない／③：はじめの皿から 8 枚で終わりにする
    if (id === 61) return { ...no, win: s === 1 ? !!settings(st, spec[61][0].meet[0]) : s === 2 ? !!settings(st, 4) : BELLS.some(d => spread(st, d) < 0.5) };   // ②：①と同じ鐘／③：②と同じ鐘／④：鐘のそばで待つ
    if (id === 62) return { ...no, win: covers(st.dir.map((d, i) => [i, d])).out.length > 0 };                                          // 見えている線を、全部信じる
    return dumb.でたらめ(st, rnd, id, s);
  }
};

// ── 文字での見え方 ──
const NAME = { 狐: 'きつね', 兎: 'うさぎ', 鳥: 'とり', 熊: 'くま', 鹿: 'しか', 人: 'ひと' }, who = i => NAME[BEAST[i]], bell = i => who(i) + 'の鐘', pips = (n, of) => '●'.repeat(Math.min(n, of)) + '○'.repeat(Math.max(0, of - n)),
  n1 = v => Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v)),
  home = (id, [x, z]) => where([x + SITES[id].x - FIRES[0].x, z + SITES[id].z - FIRES[0].z]),
  where = ([x, z]) => `${x > 0 ? '西' : '東'}へ ${n1(x)} m・${z < 0 ? '南' : '北'}へ ${n1(z)} m`;
const turn = ([x, z]) => { const d = (Math.round(Math.atan2(-x, z) * 180 / Math.PI) + 360) % 180;
  return d <= 90 ? `北から東へ ${d}°（と、その反対）` : `北から西へ ${180 - d}°（と、その反対）`; }, side = k => k ? 'abcdefghijklm'.indexOf(k) : -1;
// 上から見た図：1 字が step m。物 { c, name 1 字 }
const picture = (list, step) => { const xs = list.map(o => -o.c[0]), zs = list.map(o => o.c[1]), x0 = Math.min(...xs), z1 = Math.max(...zs),
  W = Math.round((Math.max(...xs) - x0) / step) + 1, H = Math.round((z1 - Math.min(...zs)) / step) + 1, m = Array.from({ length: H }, () => new Array(W).fill('・'));
  list.forEach(o => { m[Math.round((z1 - o.c[1]) / step)][Math.round((-o.c[0] - x0) / step)] = o.name; }); return m.map(r => r.join('')).join('\n'); };
const order = l => [...l].sort((a, b) => a[1] - b[1]).map(([i, a]) => `${who(i)} ${a}`).join('・');
// 五つの光（か、字）の踊りを、見たままの文に。heights 左からの高さ／dance 1 行で。what 光のかわりに踊る字／rowsOf 手帳の表（1 段ずつ。named：拍ごとの字も）
const heights = r => r.map(o => o[1]).join('・');
export const dance = (word = ISLAND, what, down) => turns(word, down ? [...STAIRS].reverse() : STAIRS).map((r, n) => (n ? still(word[n - 1]) ? ` →（ならびはそのまま、${what ? '字' : '光'}が、どれも「${word[n - 1]}」の形になって、もどる）` : ' → ' : '') + (n && still(word[n - 1]) ? '' : r.map(o => what ? what[o[0] - 1] : o[1]).join(''))).join('');
const rowsOf = (word, named) => turns(word, STAIRS).flatMap((r, n) => { const c = word[n - 1], stay = n && still(c); return [...(n ? [`　↓${named ? stay ? `　字「${c}」（丸に入らない）` : `　字「${c}」が丸に入る` : ''}${stay ? `　どれも「${c}」の形になって、もどる` : ''}`] : []), r.map(o => o[1]).join('')]; });
// 柱のお祝いの、ひと目の見え方（1 拍ずつの形は、柱のそばで、よく見た人にだけ、dance で出す）
export const GLANCE = '色のちがう五つの光が、階段の形でうかび、1 拍ごとに場所を入れかえておどった。まん中の拍で、どれも星の形に開いてもどり、さいごは、逆向きの階段になって消えた（5 拍・4 秒）';
export const sang = v => `字の石が 1 つずつ光り、字が火の上へ上がって、五つの光が動いた（左からの高さ。1 がいちばん低い）\n${rowsOf(v.called, true).join('\n')}\n5 つの字は、南の斜面をのぼって飛んでいき、小さくなって消えた`;
const FULL = '０１２３４５６７８９', TEXT = {
  60(v, key) {
    if (v.dishes) return [`まん中の元火：${v.fire ? '燃えている' : '消えている'}　皿は ${v.dishes.length} 枚：`, ...v.dishes.map((d,
      i) => `皿 ${i + 1}（${d.crest ? '紋 ' + d.crest : '紋なし'}・${d.mark ? '印 ' + d.mark : '印なし'}・${'小中大'[d.size]}・${where(d.c)}）${d.left ? `燃えている。炎は あと ${Math.ceil(d.left)} 秒ぶん` : '消えている'}${d.first ? `　火が、うつらなかった。皿の上に、字「${d.first}」が浮かんだ` : ''}`),
      v.torch ? `手の火の上に、字「${v.torch}」が浮かんでいる` : '', v.glow ? '氷の下を、7 つの皿から光が走っている。北の、箱庭の外れの、紋のない皿に集まっている' : ''].filter(Boolean).join('\n');
    if (key) return `氷にほった、上から見た図（上が北。番号は皿）\n${picture([...v.plates.map((o, i) => ({ c: o.c, name: FULL[i + 1] })), { c: [0, 0], name: '◎' }], 3.5)}`;
    return [`氷の上に、丸い石の皿が ${v.plates.length} 枚。まん中の石の小さい灯り：${pips(v.lit, v.goal)}`,
      ...v.plates.map((o, i) => `皿 ${i + 1}（${where(o.c)}）${o.crest ? `　紋 ${o.crest}` : ''}${o.mark ? `　印 ${o.mark}` : '　印なし'}${o.n ? `　灯した ${o.n} 番め` : ''}${o.word ? `　上に浮かぶ字 ${o.raw.join('')}${o.mark ? ` が動いて ${o.word.join('')}` : ''}` : ''}`),
      ...v.links.map(([a, b, c]) => `光の筋：皿 ${a + 1} → 皿 ${b + 1}（まん中に「${c}」）`),
        v.heard ? `この並びで決めた時：まん中の石の上に、字が ${v.heard.length} つ浮かんだ${v.heard.length ? `「${v.heard.join('」「')}」` : ''}（6 つ分の場所のうち、のこりは暗い）` : ''].filter(Boolean).join('\n');
  },
  61(v, key) {
    const i = side(key), still = v.t == null, mine = v.mine.length ? `あなたの上を通った光の輪（歌の頭から何点めか）：${order(v.mine)}` : '';
    if (i >= 0) return [`石の地図（1 字が 50 m。きつね・うさぎ・とり・くま・しか・ひと）`, picture(v.bells.map((b, j) => ({ c: b.c, name: who(j)[0] })), 50),
      ...v.bells.map((b, j) => `${bell(j)}（${home(61, b.c)}）　${b.mark ? `印 ${b.mark}　` : ''}小さい鐘の点 ${b.wait ? '●'.repeat(b.wait) : 'なし'}${b.ice ? '　氷づけ' : ''}${b.goal ? `　小さい灯り ${pips(b.n, b.goal)}` : ''}`),
      still ? '' : v.mineGoal ? `地図に、輪は出ていない。いまの自分の所に、小さい灯り ${pips(v.mineN, v.mineGoal)}` : `地図の上の光の輪（歌の頭から ${v.t} 点）：${v.rings.map(([j, k, back]) => `${bell(j)}から ${k} 点ぶんの大きさ${back ? '（中へ、ちぢんでいく）' : ''}`).join('・') || 'まだない'}`,
      still ? '' : `地図の下の、横の線（この ${bell(i)}に、輪がとどいた点）：${order(v.bells[i].heard) || 'まだない'}`, `そばに、足あとの印の小さい鐘が 6 つ${v.bells.some(b => b.ice) ? `（${v.bells.flatMap((b, j) => b.ice ? [who(j)] : []).join('・')}は氷づけで、動かない）` : ''}と、大きい鐘`].filter(Boolean).join('\n');
    return [`島に、大きい鐘が 6 つ：${v.bells.map((b, j) => `${bell(j)}（${home(61, b.c)}）${b.mark ? `印 ${b.mark} ` : ''}${b.goal ? `小さい灯り ${pips(b.n, b.goal)}` : ''}`).join('／')}`, still ? '鐘は、どれも静か' : `鐘の歌がつづいている（頭から ${v.t} 点）。雪の上の光の輪：${v.rings.map(([j, , back]) => who(j) + (back ? '（遠くから中へ）' : '')).join('・') || 'まだない'}`,
      mine, !still && v.mineGoal ? `あなたの頭の上の小さい灯り ${pips(v.mineN, v.mineGoal)}` : ''].filter(Boolean).join('\n');
  },
  62(v, key) {
    const on = v.slabs.map((o, i) => ({ ...o, i })).filter(o => o.line), name = o => `石板 ${o.i + 1}`;
    if (key) return on.length ? [`地図（光の線が ${on.length} 本）。6 つの四角は石板：${v.slabs.map((o, i) => `${i + 1}（${home(62, o.c)}）${o.moon ? '印 丸月' : ''}${pips(o.n, 2)}`).join('・')}\n線と線の交わる所：`,
      ...on.flatMap((a, k) => on.slice(k + 1).map(b => { const o = crossing({ x: a.c[0], z: a.c[1] }, a.line, { x: b.c[0], z: b.c[1] }, b.line);
      return o && Math.abs(o.x + SITES[62].x) < 740 && Math.abs(o.z + SITES[62].z) < 740 ? `線 ${a.i + 1} と 線 ${b.i + 1}（${home(62, [o.x, o.z])}）` : '';
      })).filter(Boolean)].join('\n') : '石板に、細い切れ目が 1 本。そばに、灯りの絵';
    return [...v.slabs.map((o, i) => ({ ...o, i })).filter(o => o.known).map(o => `${name(o)}（${home(62, o.c)}）${o.moon ? '　印 丸月' : ''}　${o.line ? `光の線 ${o.i + 1}：${turn(o.line)}　石の上の灯り ${pips(o.n, 2)}` : '暗い'}`), `ランタンのある所：${v.lamps.map(c => home(62, c) + (c[2] ? `（上に、小さい灯りが ${c[2]} つ浮かぶ）` : '')).join('／')}`].join('\n');
  },
  63(v, key) {
    if (key) return key === 'b' ? `左からの高さ（1 がいちばん低い）\n${rowsOf(ISLAND).join('\n')}` : v.called ? `左からの高さ（1 がいちばん低い）と、呼んだ字\n${rowsOf(v.called, true).join('\n')}${v.back ? `\n帰った字「${v.back.join('')}」` : ''}` : '';
    const kin = v.kin?.home ? '。その上に、五つの光が、階段の形で、動かずに浮かんでいる' : v.kin?.n ? `少し先に、小さい光が ${v.kin.n} つ、浮かんでいる${v.kin.n > 1 ? `（左からの高さ ${heights(STAIRS.slice(0, v.kin.n))}。1 がいちばん低い）` : ''}` : '';
    if (!v.here) return kin || 'まわりに、それらしい物は見えない'; const last = v.stones.at(-1), tie = ok => ok ? '光の筋がつながっている' : '光の筋が、とちゅうで切れている';
    if (!v.stones.length) return v.fire ? '石でかこんだ炉に、火が燃えている' : ['石でかこんだ炉。火はない。まきは、雪をかぶって冷たい' + (v.kin?.home ? kin : ''), v.kin?.home ? '' : kin].filter(Boolean).join('\n');
    return ['石でかこんだ炉に、火が燃えている', `火をかこんで、石の輪。南に「字の石」5 つ（炉の北に立つと、左から 1〜5。5 つにわたした長い石に、印 ${v.mark}。字も印も、石のむこうがわ、南からも読める）、そこから右まわりに 7 つの石（となりどうしは、光の筋でつながっている。字の石の両わきだけ、筋がない）：${v.stones.map((o, i) => `${i + 1} 紋 ${o.crest}${o.mark ? '・印 ' + o.mark : '・印なし'}`).join('　')}`,
      `字の石：${v.dials.map((o, i) => `${i + 1}「${o.letter}」`).join('　')}`, v.rest ? '' : v.own ? `火の上の五つの光は、いま、左から高さ ${heights(v.own.rows.at(-1))}` : `火の上に、五つの光が、動かずに浮かんでいる。左から高さ ${heights(STAIRS)}（1 がいちばん低い）の、階段の形`,
      v.rest ? '' : v.back ? `その上に、字が 2 段でならんでいる。上が、帰ってきた字「${v.back.join('')}」、下が、呼んだ字「${v.called.join('')}」` : v.called && !v.own ? '呼んだ 5 つの字は、南の尾根のほうへ飛んでいって、いまは見えない' : '',
      v.ends ? `石の輪の、紋 ${last.crest} の石と 字の石 1 のあいだは、${tie(v.ends[0])}。字の石 5 と 紋 ${v.stones[0].crest} の石のあいだは、${tie(v.ends[1])}` : ''].filter(Boolean).join('\n');
  }
};
const kindOf = v => v.dials ? 63 : v.slabs ? 62 : v.bells ? 61 : 60;
const ACTS = {
  60: v => v.dishes ? v.dishes.map((d, i) => ({ name: `皿 ${i + 1} に火をうつす`, act: (a, p) => { if (!(a.q.torch > 0)) return '手に、火がない'; a.go(at(p, d.c), 1.6);
    if (a.q.aim(a.me)?.label !== '火をうつす') return false; a.act('火をうつす'); } })) : v.plates.map((o,
    i) => ({ name: `皿 ${i + 1} をさわる`, act: (a, p) => { a.go(at(p, o.c), 1.4); a.act(/^(皿を灯す|灯りをもどす)$/); } })),
  61: v => [...v.bells.map((b, i) => ({ name: `${bell(i)}へ行く`, act: a => reach(a, seat(BELLS[i]), 0.5) })), { name: '大きい鐘を鳴らす', act: a => { reach(a, byMe(a), 1.7); a.act('鐘をならす'); } },
    ...v.bells.flatMap((b, j) => b.ice ? [] : [{ name: `小さい鐘「${who(j)}」にさわる`, act: a => { const d = byMe(a); if (near(d, a.me) > 30) a.fly(d); a.go(chime(d, j, 2.4), 0.3); a.act('小さい鐘にさわる'); } }])],
  62: v => { const on = v.slabs.map((o, i) => ({ ...o, i })).filter(o => o.line);
    return [...on.flatMap((a, k) => on.slice(k + 1).map(b => ({ a, b, o: crossing({ x: a.c[0], z: a.c[1] }, a.line, { x: b.c[0], z: b.c[1] },
    b.line) }))).filter(({ o }) => o && Math.abs(o.x + SITES[62].x) < 740 && Math.abs(o.z + SITES[62].z) < 740).map(({ a, b,
    o }) => ({ name: `線 ${a.i + 1} と 線 ${b.i + 1} の交わる所へ行く`, act: (t, p) => reach(t, at(p, [o.x, o.z]), 0.8) })),
    ...v.slabs.map((o, i) => ({ o, i })).filter(({ o }) => o.known).map(({ i }) => ({ name: `石板 ${i + 1} へ行く`, act: t => reach(t, seat(SLABS[i]), 0.6) }))]; },
  63: v => !v.here ? [] : v.dials.length ? [...v.dials.map((o, i) => ({ name: `字の石 ${i + 1} を回す`, act: (a, p) => { a.go(at(p, dial(i, 2.5)), 0.3); a.act('字を回す'); } })),
    ...v.dials.map((o, i) => ({ name: `字の石 ${i + 1} を逆に回す`, act: (a, p) => { a.go(at(p, dial(i, 2.5)), 0.3); a.back('逆に回す'); } })), { name: '島を呼ぶ', act: (a, p) => { a.go({ x: p.x, z: p.z + 2.1 }, 0.4); a.act('島を呼ぶ'); a.wait(4.4); } }]
    : [{ name: '炉へ行く', act: (a, p) => a.go(p, 1.8) }]
};
const deg = ([x, z]) => { const d = Math.round(Math.atan2(-x, z) * 180 / Math.PI); return !d ? '真北' : `北から${d > 0 ? '東' : '西'}へ ${Math.abs(d)}°`; };
export default {
  // ここまで来た人の進み：たき火は全部ついている（飛べる）・地域の言葉は 7 つとも・63 は、ほかを全部解いたあと（柱の踊りを見に行く）
  base: p => p.id === 63 ? DONE : { ...DONE, solved: [] },
  // 63 から始める人に、ここまでの 20 時間で知っている事
  story: p => p.id === 63 ? `これまでのあらすじ（20 時間あそんで、知っている事）
・7 つの地域の言葉は、手帳に書いてある
・丸でかこんだ記号は、ならびを変える。波＝逆さ、山＝先頭の字を 1 つ進める（月魚山波渦目木星滴 の順。滴の次は月）、渦＝先頭を最後へ、魚＝両はしを入れかえ、木＝ひとつおきに拾う（1・3・5・2・4 番め）。丸い月は、うそのしるし
・丸のない字は、ただの字
・謎を解くと、柱に帯が出た。帯の字を石に入れて、地域の言葉を見つけた
・湖の箱庭では、7 つの言葉をしりとりでつないだ。順は、浜・山・岬・湖・丘・谷・森。箱庭の外に、8 つめの皿が出て、輪になった
・六つの鐘、四つのランタンも解いた。さいごに、光が北の空へ飛んでいった
・目の石は、夜になると、6 つとも同じ方を向く
・ランタンは、火を消さずに運べる。持ったまま、地図から飛べる。山頂へも飛べる` : '',
  spec, make, check, dumb, solve: (a, p) => SOLVE[p.id](a, p), text: (v, key) => TEXT[kindOf(v)](v, key), acts: v => ACTS[kindOf(v)](v),
  // 見る石（この種類では、かざりの前の立つ所）の名前。まだ見つけていない物は ''
  side(v, key) { const i = side(key), k = kindOf(v); return k === 60 ? 'まん中の石' : k === 61 ? `石の地図（${bell(i)}）` : k === 62 ? v.slabs[i].known ? `石板 ${i + 1}` : '' : key === 'b' ? '柱の踊り' : `呼んだ言葉 ${i - 1}`; },
  // 遠くから見える物（空の星・光の柱）。c：いまの人の場所（謎のまん中から [西, 北]）、high：足もとの高さ、lights：火のついた柱のある地域、song：島の番の踊り（chorus）
  sky(v, c, high, lights, song) {
    if (kindOf(v) !== 63) return ''; const to = o => [o[0] - c[0], o[1] - c[1]], far = o => Math.round(Math.hypot(...to(o))), low = FIRES.map((f, i) => ({ c: [f.x - SITES[63].x, f.z - SITES[63].z], i })).filter(o => lights.includes(o.i));
    return [v.stars ? `夜空に、とくべつ明るい星が ${v.stars.length} つ：${v.stars.map(o => `${deg(to(o))}・高さ ${Math.round(Math.atan2(450 - high, far(o)) * 180 / Math.PI)}°`).join('／')}` : '', low.length ? `遠くの、たき火の光の柱：${low.map(o => `${CREST[o.i]} ${deg(to(o.c))}`).join('／')}${song ? `。どの柱も、そろって、${song.word.map((_, n) => still(ISLAND[n]) ? 'そのまま' : '太くなってもどる').join('・')}、をくり返している` : ''}` : ''].filter(Boolean).join('\n');
  }
};
