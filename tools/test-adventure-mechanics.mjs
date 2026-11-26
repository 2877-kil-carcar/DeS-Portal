// もふもふ冒険の「しくみ」を 1 つずつ、小さな検査用ステージで確かめる（ステージの中身には依存しない）。
// めり込みからの脱出・プレス機・セーブ地点・信号と条件・空中でつかむ・でんちとソケット・おもさ板・乗ると動く床・せんぷうき箱・あみ・てんびん・はねシーソー・カタパルト・レールの箱・まきあげハンドル。
// そのあとに、見直しで見つかった不具合の検査：動く床と壁の間からの脱出・あみを遠めからつかむ・ハンドルから手が離れる距離・「放した」知らせの合わせ方（w.release）・
// 重い箱をつかんだままのカタパルト・load: n の猶予・乗ると動く床とてんびんの「行ったり来たりしない」「あとから入った端末」・箱の上のせんぷうき箱・跳んでつかむ（hoist）。
// 見直し（2 回め）の検査：仲間の頭の上のせんぷうき箱・動く床が人や箱を動かない箱の中へ運ばない・遠ざかった重い箱から手が離れる・同じハンドルを 2 人で回す・
// となり合うソケット・あみの真下からつかまない・うすい壁ごしに箱を置かない・となりの岸に立つ人は乗っていない扱い・遅れて見える仲間とリフト・レールの箱の c.on・いることにした仲間。
// 公開後の見直しの検査：となり合う 2 つの箱の境目からの脱出・段から押し落とした重い箱・のこぎりの上の箱・壁に張りついたまま跳ぶ・飛んでいる間の舵。
// 板張り（重い箱で割れる戸口・床のふた。部屋の知らせで割る w.smash）。
// 水・水門・帆のいかだ（ファイルの最後。浮かぶ箱・沈む人・いかだの向きと止まる所・あとから入った端末）。
// 雪：ゆきだま・雪の床・うすい氷（「── 雪 ──」の印から。FPS の指定によらず、検査の中で毎秒 60・30・20 コマをまわす。2 つの端末・あとから入った端末・2〜4 人も）。
// 最後に、ステージの点検（tools/lint-adventure.mjs）が、わざと入れたまちがいを見つけることも確かめる。
// たいまつ・氷の壁・つらら（熱で、とける・落ちる。部屋の知らせ・あとから入った端末・2〜4 人のいたずら・点検）。
// かんらんしゃ・メリーゴーラウンド（回るもの。「── かんらんしゃ・メリーゴーラウンド」の印から 9 つ：乗り降り・箱・条件と部屋の知らせ・あとから入った端末・2〜4 人のいたずら・点検）。
// ステージ 7・8 の見直しの検査（ファイルの最後の 5 つ：ベルトの上で重なった箱・回る床の上での体の向き・乗り場の縁とゴンドラ・ななめに転がすゆきだま・さがっているつららの重さ）。
// 使い方：node tools/test-adventure-mechanics.mjs          … 毎秒 60 コマで
//         FPS=20 node tools/test-adventure-mechanics.mjs   … 遅い端末のコマ数で
import assert from 'node:assert/strict';
import { kit, makeWorld, REACH } from '../apps/gallery/adventure-world.js';
import { makeBot } from './test-adventure.mjs';
import { lint } from './lint-adventure.mjs';
import { join } from '../apps/gallery/adventure-join.js';
const { B, P, CP, wind, gust, saw, cannon, cell, socket, WP, fan, net, launcher, lever, cart, railEnd, seesaw, planks } = kit;
const FPS = +process.env.FPS || 60;

let seed = 7;
Math.random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;      // やり直しの落下位置を、毎回同じにする
const floor = B(0, 0, 0, 24, 24, 1);                                               // 検査用の広場（x・z とも -12〜12、上面の高さ 0）
const bot = o => makeBot({ name: 'しくみの検査', kill: -12, boxes: [floor], plates: [], movers: [], crates: [], cps: [CP(0, 0, 0)], goal: { x: 99, y: 0, z: 99 }, ...o });
const run = (b, seconds, mx = 0, mz = 0) => { for (let i = 0; i < seconds * FPS; i++) b.tick(mx, mz); };
// スティックを (mx, mz) へ倒したまま、条件が合うまで進める
const hold = (b, what, mx, mz, pred, seconds = 4) => { for (let i = 0; !pred(); i++) { assert.ok(i < seconds * FPS, `「${what}」にならない ${b.where()}`); b.tick(mx, mz); } };
const near = (a, v, eps = 0.02) => Math.abs(a - v) < eps;
const move = (c, x, y, z) => Object.assign(c, { x, y, z, vy: 0 });                 // 検査のために、箱をその場所へ置く
const group = (name, check) => { check(); console.log(`PASS ${name}`); };

group('めり込みからの脱出：近い面へ向かえば歩いて出られる。奥へは進めない', () => {
  const wall = B(0, 3, 5, 4, 2, 3);                                                // x -2〜2、z 4〜6
  const lift = { b: B(6, 0, -5, 3, 3, 0.5, 3), to: [0, 1.5, 0], mode: 'hold', on: [0] };   // x 4.5〜7.5。上がりきると、体の高さに止まる
  const b = bot({ boxes: [floor, wall], plates: [P(-9, 0, -9)], movers: [lift] }), { p, w } = b;
  b.place(0, 0, 3.9);                                                              // 壁の南の面に 0.1m めり込んでいる
  assert.equal(w.blocked(p.x, p.z, p.y), wall);
  run(b, 0.5, 0, 1); assert.ok(p.z <= 3.9 + 1e-9, `壁の奥へ進めてしまう (z=${p.z})`);
  run(b, 0.5, 0, -1); assert.ok(p.z < 3.6 && !w.blocked(p.x, p.z, p.y), `壁から出られない (z=${p.z})`);
  b.place(1.6, 0, 5);                                                              // 壁のまん中（東の面がいちばん近い）
  run(b, 0.5, -1, 0); assert.ok(p.x >= 1.6 - 1e-9, `遠い面へ向かって進めてしまう (x=${p.x})`);
  run(b, 1.5, 1, 0); assert.ok(p.x > 2.3 && !w.blocked(p.x, p.z, p.y), `近い面から出られない (x=${p.x})`);
  // 上がってくる床の縁から 0.2m 外に立っていても、はさまって動けなくならない
  b.place(4.3, 0, -5); b.friend = [-9, 0, -9, 1];
  b.wait('床が上がりきる', () => w.movers[0].f === 1, 3);
  assert.equal(w.blocked(p.x, p.z, p.y), w.movers[0].box, '検査の前提：上がった床が体に重なっている');
  run(b, 0.5, -1, 0); assert.ok(p.x < 4.0 && !w.blocked(p.x, p.z, p.y), `上がった床の横から動けない (x=${p.x})`);
  assert.equal(b.falls, 0);
});

group('プレス機：crush: true の動く床だけがつぶす。ほかの動く床は体をすり抜け、壁へ押しこまない', () => {
  const press = crush => ({ b: B(0, 4.5, 5, 3, 3, 2.5, 4), to: [0, -1.9, 0], mode: 'hold', on: [0], crush });   // 下りると、地面から 0.1m 上まで来る
  const pan = { b: B(-6, 3, 5, 3, 3, 0.4, 3), to: [0, -2.9, 0], mode: 'hold', on: [0] };                       // うすい床：下りきると上面が 0.1
  const wall = B(8, 3, -5, 1, 6, 3);                                                                            // x 7.5〜8.5
  const pusher = { b: B(3, 2, -5, 2, 1.2, 2, 4), to: [5, 0, 0], mode: 'hold', on: [0], speed: 9 };              // 東へ 5m。壁を通りぬけて止まる
  const make = crush => bot({ boxes: [floor, wall], plates: [P(-9, 0, -9)], movers: [press(crush), pan, pusher] });

  let b = make(false), { p, w } = b;
  b.place(1, 0, 5); b.friend = [-9, 0, -9, 1]; run(b, 2);
  assert.equal(b.falls, 0, 'crush のない床につぶされた');
  assert.equal(w.blocked(p.x, p.z, p.y), w.movers[0].box, '検査の前提：下りた床が体に重なっている');
  run(b, 1.5, 1, 0); assert.ok(p.x > 1.8 && !w.blocked(p.x, p.z, p.y), `下りた床の中から出られない (x=${p.x})`);

  b = make(false); ({ p, w } = b);
  b.place(-6, 0, 5); b.friend = [-9, 0, -9, 1]; run(b, 2);
  assert.ok(b.falls === 0 && near(p.y, 0.1) && p.on === w.movers[1].box, `下りてきたうすい床の上に乗れていない (y=${p.y})`);

  b = make(false); ({ p, w } = b);
  b.place(5.5, 0, -5); b.friend = [-9, 0, -9, 1];
  for (let i = 0; i < 2 * FPS; i++) { b.tick(); assert.ok(w.blocked(p.x, p.z, p.y) !== wall && p.x <= 7.2 + 1e-9, `押し出し壁に、壁の中へ押しこまれた (x=${p.x})`); }
  assert.equal(w.movers[2].f, 1); assert.equal(b.falls, 0);
  run(b, 1.5, -1, 0); assert.ok(p.x < 6.7 && !w.blocked(p.x, p.z, p.y), `押し出し壁と壁の間から出られない (x=${p.x})`);

  b = make(true);
  b.place(1, 0, 5); b.friend = [-9, 0, -9, 1]; run(b, 2);
  assert.equal(b.falls, 1, 'crush: true のプレス機につぶされない');
});

group('セーブ地点：最後にふれた地点が、やり直しの場所になる', () => {
  const b = bot({ cps: [CP(0, 0, 0, 'a'), CP(7, 0, 0, 'b'), CP(-7, 0, 0, 'c', 1)] }), { p } = b;
  let caught = 0; const push = p.events.push.bind(p.events); p.events.push = e => { caught += e === 'cp'; return push(e); };
  assert.deepEqual([p.cp, p.near, [...p.seen], caught], [0, 0, [0], 0], '出発点に下りただけで「セーブ」になる');
  b.go([3.5, 0]); assert.deepEqual([p.cp, p.near, caught], [0, -1, 0]);              // どの地点の外でもない
  b.go([7, 0]); assert.deepEqual([p.cp, p.near, [...p.seen], caught], [1, 1, [0, 1], 1]);
  p.jump(); run(b, 2); assert.equal(caught, 1, '地点の中で跳ぶたびに「セーブ」になる');
  b.go([0, 0]); assert.deepEqual([p.cp, p.near, caught], [0, 0, 2], '前の地点へ戻っても、そこがやり直しの場所にならない');
  b.go([-5.5, 0]); assert.deepEqual([p.cp, p.near], [0, -1], '半径 1 の地点に、1.5m 手前でふれたことになる');
  b.go([-6.5, 0]); assert.deepEqual([p.cp, p.near, [...p.seen].sort(), caught], [2, 2, [0, 1, 2], 3]);
  b.go([-3, 0]); b.go([-6.5, 0]); assert.deepEqual([p.cp, caught], [2, 3], 'いまの地点に入りなおしただけで「セーブ」になる');
  b.place(-7, -13, 0); b.tick();                                                    // 落ちた
  assert.ok(b.falls === 1 && p.y > 10 && Math.hypot(p.x + 7, p.z) < 1, `最後にふれた地点の真上に戻っていない ${b.where()}`);
});

group('信号と条件：w.test（全部・どれか・need 個・重さ・not）と、w.step の体の重さ', () => {
  const gate = extra => ({ b: B(11, 0, 0, 1, 1, 0.5, 4), to: [0, 2, 0], mode: 'hold', on: [0, 1], ...extra });
  const b = bot({ plates: [P(-9, 0, -9), P(-6, 0, -9), P(-3, 0, -9)], movers: [gate(), gate({ any: true })], winds: [wind(9, 9, 2, 2, 0, 3, [1, 2])],
    objective: { label: 'でんち', on: [0, 1], need: 2 }, yaw: 1, deco: [B(0, 9, 0, 1, 1, 1), { beacon: [3, 0, 3], color: '#ff0000' }] });   // 見た目だけの項目は、あっても動きに関わらない
  const { w } = b, on = (...i) => i.map(k => [w.plates[k].x, 0, w.plates[k].z]);
  const step = bodies => { for (let i = 0; i < FPS; i++) w.step(1 / FPS, 0, bodies); };
  assert.equal(w.list.length, 3, '見た目だけの deco が、当たりのある箱に入っている');
  step(on(0));                                                                      // 重さを省いた体は 1。grips も省ける
  assert.deepEqual(w.plates.map(k => [k.down, k.load]), [[true, 1], [false, 0], [false, 0]]);
  assert.deepEqual([w.test({}), w.test({ not: true }), w.test({ on: [0, 1] }), w.test({ on: [0, 1], any: true }), w.test({ on: [0, 1, 2], need: 1 }), w.test({ on: [0, 1, 2], need: 2 })],
    [true, true, false, true, true, false]);
  assert.deepEqual([w.test({ on: [0, 1], not: true }), w.test({ on: [0], not: true }), w.test({ on: [0], load: 2 }), w.test({ on: [1, 2], any: true })], [true, false, false, false]);
  assert.deepEqual([w.movers[0].f, w.movers[1].f, w.winds[0].active], [0, 1, false], '「全部」の門が 1 枚で開く／「どれか」の門が開かない');
  step([[-9, 0, -9, 2], [-3, 0, -9]]);                                              // 軽い箱を持った人（重さ 2）と、もう 1 人
  assert.deepEqual([w.test({ on: [0], load: 2 }), w.test({ on: [0, 2], load: 2 }), w.test({ on: [0, 2], load: 2, any: true }), w.test({ on: [0, 1, 2], need: 2 }), w.test({ on: [0, 1, 2], need: 2, not: true })],
    [true, false, true, true, false]);
  assert.equal(w.winds[0].active, true, 'kit.wind の on は「どれか 1 枚」のはず');
  step(on(0, 1)); assert.equal(w.movers[0].f, 1, '「全部」の門が、2 枚押しても開かない');
});

group('空中でつかむ：押している間ずっと、縁に届いたとたんにつかまる', () => {
  const ledge = B(0, 2.4, 8, 6, 4, 3.4), b = bot({ boxes: [floor, ledge], crates: [{ x: 5, y: 0, z: 0, s: 0.8 }] }), { p } = b;
  b.place(0, 0, 5.69); p.ry = 0; p.jump(); p.grabStart();                           // 跳んだ直後に押す（縁にはまだ届かない）
  assert.equal(p.hang, null, '空中で、ふつうの壁に張りついた');
  hold(b, '押したまま前へ倒して、縁をよじ登る', 0, 1, () => p.grounded && !p.hang && near(p.y, 2.4));
  p.grabEnd(); b.place(0, 0, 5.69); p.ry = 0; p.jump(); run(b, 1.5, 0, 1);
  assert.ok(!p.hang && near(p.y, 0), '「つかむ」を押していないのに、ぶら下がった');
  p.grabStart(); assert.ok(p.hang?.flat && !p.hang.climb, '地面からは、届かない壁に張りつくはず'); p.grabEnd();
  b.grab(0); b.go([0, 5.2]); p.ry = 0; p.jump();                                    // 箱を持っている間は、手がふさがっている
  for (let i = 0; i < FPS; i++) { b.tick(0, 1); assert.equal(p.hang, null, '箱を持ったまま、縁につかまった'); }
});

group('でんちとソケット：でんちだけが入り、かぞえ錠は need 個で開く', () => {
  const lock = (z, extra) => ({ b: B(11, 0, z, 1, 3, 0.5, 3), to: [0, 2, 0], mode: 'hold', on: [0, 1, 2], ...extra });
  const b = bot({ plates: [socket(-4, 0, 5), socket(0, 0, 5), socket(4, 0, 5), P(7, 0, -5)], movers: [lock(-4, { need: 2 }), lock(0, { need: 3 }), lock(4, { need: 2, not: true })],
    crates: [cell(-4, 0, -3), cell(0, 0, -3), cell(4, 0, -3), { x: -7, y: 0, z: -3, s: 0.8 }] });
  const { w, p } = b, [k0, k1] = w.plates, [m2, m3, mNot] = w.movers, [c0, c1, c2, box] = w.crates;
  b.go([-4, 5]); run(b, 0.5); assert.ok(!k0.down && k0.load === 0, '体でソケットが押された');
  b.grab(3); b.put(-4, 5); run(b, 1); assert.ok(!k0.down && Math.hypot(box.x + 4, box.z - 5) < 0.5, 'ふつうの箱でソケットが押された');
  b.grab(3); b.put(-9, 2);
  b.carry(0, 0); c0.moved = false; run(b, 2);
  assert.ok(Math.hypot(c0.x + 4, c0.z - 5) < 0.01 && !c0.moved, `でんちがソケットのまん中へ寄っていない (${c0.x}, ${c0.z})`);
  assert.deepEqual([m2.f, m3.f, mNot.f], [0, 0, 1], '2 個いる錠が、でんち 1 個で動いた');
  b.carry(1, 1); b.wait('2 個めで錠が開く', () => m2.f === 1 && mNot.f === 0, 4); assert.equal(m3.f, 0, '3 個いる錠が、2 個で動いた');
  b.grab(2); b.put(0, 5); run(b, 1);                                                // 入っているソケットへ、もう 1 個を置こうとする（上に積まれるか、横に置かれる）
  assert.ok(Math.max(Math.abs(c2.x - c1.x), Math.abs(c2.y - c1.y), Math.abs(c2.z - c1.z)) >= 0.8 - 1e-6 && k1.load === 1 && Math.hypot(c1.x, c1.z - 5) < 0.01, '入っているソケットに、でんちが重なって入った');
  b.grab(0); b.tick(); assert.ok(!k0.down, 'でんちを持ち上げても、ソケットが押されたまま');
  move(c2, 4, 0, -3); p.grabEnd(); move(c0, 0.85, 0, 5); run(b, 1);                 // となりにぴったり置いても、まん中の 1 個に重なるまでは寄らない
  assert.ok(c0.x - c1.x >= 0.8 - 1e-6, `ソケットの中のでんちに、もう 1 個が重なった (${c0.x - c1.x})`);
  b.wait('1 個に減ると錠が戻る', () => m2.f === 0 && mNot.f === 1, 4);
  b.grab(0, [1.8, 4]); b.put(7, -5); b.wait('でんちは、ふつうのふみ板も押せる', () => w.plates[3].down, 3);
  move(c2, 4, -13, -3); b.tick(); assert.deepEqual([c2.x, c2.y, c2.z], [4, 0, -3], '落としたでんちが、元の場所へ戻らない');
  b.carry(0, 0); b.carry(2, 2); b.wait('3 個で、3 個いる錠が開く', () => m3.f === 1, 4);
});

group('おもさ板：重さの合計が need 以上で押され、足りなくなっても 0.4 秒は押されたまま', () => {
  const b = bot({ boxes: [floor, B(-6, 1, 6.6, 3, 1, 1)], plates: [WP(0, 0, 5, 2), WP(-6, 0, 5, 2), P(6, 0, 5), WP(7, 0, -7, 2)],
    crates: [{ x: 3, y: 0, z: -3, s: 0.8 }, { x: 5, y: 0, z: -3, s: 0.8 }, { x: -6, y: 0, z: 1, s: 1.4, heavy: true }, { x: 7, y: 0, z: -7, s: 0.8, mass: 2 }] });
  const { w, p } = b, [wp, wpHeavy, plain, wpMass] = w.plates;
  assert.deepEqual([wp.down, wpHeavy.down, plain.down, wpMass.down, wpMass.load], [false, false, false, true, 2], 'mass: 2 の箱 1 個で押されるはず');
  b.go([0, 5]); run(b, 0.5); assert.deepEqual([wp.down, wp.load], [false, 1], '1 人で押された');
  b.go([0, 1]);
  b.friend = [0, 0, 5, 2]; b.tick(); assert.ok(wp.down, '重さ 2 の体で押されない');
  b.friend = null; b.tick(); b.friend = [0, 0, 5, 2]; run(b, 0.2); assert.ok(wp.down, '1 コマ外れただけで、ちらついた');
  b.friend = null; run(b, 0.3); assert.ok(wp.down && wp.load === 0, '0.4 秒たつ前に戻った');
  run(b, 0.2); assert.ok(!wp.down, '0.5 秒たっても押されたまま');
  b.friend = [6, 0, 5, 1]; b.tick(); assert.ok(plain.down); b.friend = null; b.tick(); assert.ok(!plain.down, 'ふつうのふみ板まで、押されたままになる');
  b.grab(0); b.go([0, 5]); run(b, 0.2); assert.deepEqual([wp.down, wp.load], [true, 2], '箱を持って乗っても押されない');
  b.go([0, 2.5]); b.put(-0.7, 5); b.go([0, 2.5]); run(b, 0.6); assert.deepEqual([wp.down, wp.load], [false, 1], '軽い箱 1 個で押された');
  b.grab(1); b.put(0.7, 5); b.go([0, 2.5]); run(b, 0.2); assert.deepEqual([wp.down, wp.load], [true, 2], '軽い箱 2 個で押されない');
  assert.deepEqual([w.test({ on: [0], load: 2 }), w.test({ on: [0], load: 3 })], [true, false]);
  b.grab(1); b.go([0, 2.5]); run(b, 0.6); assert.deepEqual([wp.down, wp.load], [false, 1], '持ち上げた箱が、まだ数えられている'); p.grabEnd();
  b.push(2, [-6, -0.3], 0, 1); b.go([-6, 2]); run(b, 0.6); assert.deepEqual([wpHeavy.down, wpHeavy.load], [true, 2], `重い箱 1 個で押されない (z=${w.crates[2].z})`);
});

group('乗ると動く床：乗ると行き先へ、だれもいなくなると出発点へ帰る', () => {
  const tram = { b: B(7.5, 0, 0, 3, 3, 0.5, 3), to: [4, 0, 0], mode: 'ride' };                       // 西の島（x 〜6）から東の島（x 13〜）へ
  const lift = { b: B(0, 0.3, 5, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'ride', need: 2, speed: 1 };    // 2 人ぶんの重さで上がるリフト（地面の上に置いてある）
  const make = () => bot({ boxes: [B(-2, 0, 0, 16, 16, 1), B(18, 0, 0, 10, 10, 1)], movers: [tram, lift], crates: [{ x: -3, y: 0, z: -3, s: 0.8 }] });
  let b = make(), { w, p } = b, [t, l] = w.movers, c = w.crates[0];
  b.place(5.6, 0, 0); run(b, 2); assert.equal(t.f, 0, 'そばに立っただけで動き出した（乗る前に逃げてしまう）');   // 床の縁（x 6）の 0.4m 手前
  b.tram(0, [15, 0]); assert.ok(p.x > 13 && t.f < 0.03 && b.falls === 0);
  b.place(0, 0, -3);
  b.grab(0); b.put(6.55, 0); run(b, 3); assert.ok(c.on === t.box && t.f === 0, '箱だけで動き出した');
  b.go([5.6, 1.1]); b.go([7.5, 1.1]); b.wait('箱を乗せたまま向こう岸へ', () => t.f === 1, 4); assert.ok(near(c.x, 10.55, 0.4) && c.on === t.box);
  b.go([15, 1.1]); b.wait('箱を乗せたまま帰る', () => t.f === 0, 6); assert.ok(near(c.x, 6.55, 0.4) && c.on === t.box, `置いていった箱が、床と一緒に帰らない (x=${c.x})`);

  b.place(0, 0, 2); b.go([0, 5]); run(b, 3); assert.ok(l.f === 0 && l.wt === 1, '手ぶらの 1 人で、2 人ぶんのリフトが動いた');
  b.grab(0, [5.6, 0]); b.go([0, 5]); b.wait('箱を持って乗ると上がる', () => l.f === 1, 5); assert.ok(near(p.y, 3.3));
  p.grabEnd(); b.wait('箱を置くと 1 人ぶんに戻り、下りはじめる', () => l.f < 0.5, 6);
  b.friend = [0, l.box.y1, 5, 1]; b.tick(); assert.ok(l.rise, '2 人で乗っても上がらない'); b.friend = null;

  b = make(); ({ w, p } = b); [t, l] = w.movers;                                    // 遅れて見える仲間：床の後ろへ 0.5m はみ出ていても、乗っている扱い
  b.friend = [7.5, 0, 0, 1]; b.tick();
  for (let i = 0; t.f < 1; i++) { assert.ok(i < 4 * FPS, '少しはみ出た仲間を、乗っていない扱いにした'); b.friend = [t.box.x0 - 0.5, 0, 0, 1]; b.tick(); }
  b.friend = null; run(b, 1.4); assert.equal(t.f, 1, 'だれもいなくなって 1.5 秒たつ前に帰りはじめた');
  run(b, 0.3); assert.ok(t.f < 1, '1.5 秒たっても帰らない');
  b.wait('出発点へ帰る', () => t.f === 0, 4);
  b.friend = [0, 0.3, 5, 2]; b.wait('リフトが上がる', () => { b.friend[1] = l.box.y1; return l.f === 1; }, 5);
  b.go([0, 5]); b.friend = null;                                                    // 上がったリフトの真下に立つ
  b.wait('下りてきたリフトは体をすり抜け、体は上に乗る', () => l.f === 0, 8);
  assert.ok(b.falls === 0 && near(p.y, 0.3) && p.on === l.box, `下りてきたリフトの上に乗れていない ${b.where()}`);
});

group('せんぷうき箱：置いてある間だけ真上に風。持っている間は浮かない。つかまなければ 6.5m の段には届かない', () => {
  const low = B(-8, 4, 6, 6, 6, 5), high = B(8, 6.5, 6, 6, 6, 7.5);                 // 風で上がれる段（4m）と、上がれない段（6.5m）。どちらも南の面が z 3
  const make = () => bot({ boxes: [floor, low, high], crates: [fan(0, 0, -4), { x: 3, y: 0, z: -4, s: 0.8 }] });
  let b = make(), { w, p } = b, [f, box] = w.crates, zone = w.winds[0];
  assert.deepEqual([zone.active, zone.x0, zone.x1, zone.z0, zone.z1, zone.y0, zone.y1], [true, -1, 1, -5, -3, 0.9, 4.3]);
  b.place(0.85, 0, -4); run(b, 1); assert.ok(p.grounded && p.y === 0, '箱の横の地面に立っているだけで浮いた');
  p.jump(); let top = 0, dip = 99;
  for (let i = 0; i < 12 * FPS; i++) { b.tick(Math.sign(-p.x) * (Math.abs(p.x) > 0.05), 0); top = Math.max(top, p.y); if (i > 4 * FPS) dip = Math.min(dip, p.y); }
  assert.ok(top > 5.0 && top < 5.7 && dip > 3.5, `風で浮く高さがちがう（いちばん上 ${top}、浮いている間のいちばん下 ${dip}）`);
  b.go([-3, -4]);
  move(box, 0, 0.8, -4); run(b, 2); assert.deepEqual([box.y, f.y, box.on], [0.8, 0, f.box], '風で、箱が浮いた');
  move(box, 3, 0, -4); run(b, 0.1);
  b.go([-3, -2]); b.grab(1, [3, -2.95]); b.place(0.9, 0, -4); p.jump(); b.wait('ほかの箱を持ったままでも浮く', () => p.y > 3 && p.carry === box, 3);
  b.go([3, -4]); p.grabEnd(); b.go([3, -2]); b.go([-1.5, -2]);
  b.grab(0); assert.equal(zone.active, true); b.tick(); assert.equal(zone.active, false, '持っている間も風が出ている');
  p.jump(); top = 0; for (let i = 0; i < 1.5 * FPS; i++) { b.tick(); top = Math.max(top, p.y); }
  assert.ok(top < 1.3, `せんぷうき箱を持ったまま浮いた (${top})`);
  p.grabEnd(); run(b, 0.5); assert.equal(zone.active, true);
  move(f, f.x, 6, f.z); run(b, 0.2); assert.equal(zone.active, false, '落ちている間も風が出ている');
  run(b, 2); assert.ok(zone.active && near(zone.y0, 0.9));
  move(f, f.x, -13, f.z); b.tick(); b.tick(); assert.deepEqual([f.x, f.y, f.z, zone.x0, zone.z0], [0, 0, -4, -1, -5], '落とした箱が元の場所へ戻らない');
  b.fanUp(0, [-8, 2], 4, [-8, 5]); assert.ok(near(p.y, 4) && b.falls === 0, `風で 4m の段に上がれない ${b.where()}`);

  for (const cargo of [false, true]) {                                             // 6.5m の段：つかまなければ（荷物を持っていれば、つかめない）届かない
    b = make(); ({ w, p } = b); [f, box] = w.crates;
    b.grab(0); b.put(8, 2); if (cargo) b.grab(1);
    b.go([f.x, f.z - 0.95]); b.face(f.x, f.z); run(b, 0.3); p.jump(); top = 0;
    for (let i = 0; i < 20 * FPS; i++) { b.tick(Math.sign(8 - p.x) * (Math.abs(8 - p.x) > 0.05), 1); top = Math.max(top, p.y); assert.ok(!(p.grounded && p.y > 6), '風で 6.5m の段に乗れてしまう'); }
    assert.ok(top > 5 && top < 6.5 - 0.35 && (!cargo || p.carry === box), `6.5m の段に届く高さまで浮いた (${top})`);
  }
});

group('あみ：手ぶらで登れる。てっぺんの近くで、ふつうのぶら下がりに変わる', () => {
  const north = net(B(0, 5, 9, 6, 4, 6)), west = net(B(-9, 5, 0, 2, 6, 6), 'e'), plain = B(9, 5, 0, 2, 6, 6), hung = net(B(0, 5, -9, 6, 2, 3));   // hung は下の端が地面から 2m 上
  const panel = net(B(10.1, 5, 0, 0.2, 2, 6)), low = net(B(8, 1.5, 9, 4, 4, 2.5));  // あみのない壁の東の面に重ねた、うすいあみの板（壁より先に書く）と、手の届く高さのあみ
  const b = bot({ boxes: [floor, north, west, panel, plain, hung, low], crates: [{ x: 4, y: 0, z: 0, s: 0.8 }] }), { p } = b;
  b.place(8, 0, 6.69); p.ry = 0; p.grabStart();
  assert.ok(p.hang?.b === low && !p.hang.flat && !p.hang.climb, 'てっぺんに手が届くあみは、ふつうにぶら下がるはず'); p.grabEnd();
  b.place(0.5, 0, 6.6); p.ry = 0.4; p.grabStart();
  assert.ok(p.hang?.climb && p.hang.b === north && p.ry === 0, 'あみをつかめない／あみにまっすぐ向いていない');
  run(b, 1, 0, 1); assert.ok(near(p.y, 1.2, 0.1) && near(p.x, 0.5), `登る速さがちがう (y=${p.y})`);
  run(b, 1, 1, 0); assert.ok(near(p.x, 1.5, 0.1) && near(p.y, 1.2, 0.1), `横へ動く速さがちがう (x=${p.x})`);
  hold(b, '下りきると、地面に立つ', 0, -1, () => !p.hang); b.tick();
  assert.ok(p.grounded && p.y === 0);
  p.grabEnd(); p.grabStart(); run(b, 1, 0, 1);
  hold(b, '横へ外れると、手が放れる', 1, 0, () => !p.hang);
  assert.ok(p.x >= 3.3 && p.y > 1, `あみの横の端より先まで張りついている ${b.where()}`);
  hold(b, '「つかむ」を押したままでも、地面まで落ちる', 1, 0, () => p.grounded && p.y === 0, 1.5); p.grabEnd();
  b.place(0, 0, 6.69); p.ry = 0; p.grabStart(); let swap = null;                    // てっぺんの近くで、ふつうのぶら下がりに変わる高さ
  for (let i = 0; i < 8 * FPS && (p.hang || p.y < 5); i++) { b.tick(0, 1); if (swap == null && p.hang && !p.hang.flat) swap = p.y; }
  assert.ok(near(swap, 5 - REACH, 0.1) && p.grounded && p.y === 5, `ぶら下がりに変わる高さがちがう (${swap})／登りきれない ${b.where()}`);
  p.grabEnd();

  b.place(0, 0, 5.3); p.ry = 0; p.jump(); p.grabStart(); assert.equal(p.hang, null);   // 空中で押したまま近づくと、あみにつかまる
  hold(b, '空中であみにつかまる', 0, 1, () => p.hang, 1);
  assert.ok(p.hang.climb && p.y > 0.1); p.grabEnd(); b.wait('着地', () => p.grounded, 2);

  b.grab(0); b.go([0, 6.69]); b.face(0, 9);
  assert.ok(p.grabStart() === null && !p.hang, '箱を持ったまま、あみをつかめた');
  p.jump(); for (let i = 0; i < FPS; i++) { b.tick(0, 1); assert.equal(p.hang, null, '箱を持ったまま、空中であみにつかまった'); }
  b.go([0, 3]); p.grabEnd();

  b.go([7.69, 0]); assert.throws(() => b.go([9, 0], null, 4), 'あみのない同じ高さの壁を、登れてしまう');
  b.place(7.69, 0, 0); p.ry = Math.PI / 2; p.grabStart(); run(b, 1, 1, 0);
  assert.ok(p.hang?.flat && !p.hang.climb && p.y === 0, 'あみのない壁を登れた'); p.grabEnd();
  b.place(-9, 0, -3.31); p.ry = 0; p.grabStart();                                   // climbFaces: 'e' の箱の、南の面
  assert.ok(p.hang?.flat && !p.hang.climb, '登れる面をしぼったのに、ほかの面も登れる'); p.grabEnd();
  b.place(0, 0, 0); b.climb([-7.69, 0], [-9, 0]); assert.ok(p.grounded && p.y === 5 && b.falls === 0, `あみを登りきれない ${b.where()}`);
  b.place(11.4, 0, 0); b.climb([10.51, 0], [9, 0]); assert.ok(p.grounded && p.y === 5 && b.falls === 0, `壁に重ねたあみの板を登りきれない ${b.where()}`);

  b.place(0, 0, -7.69); p.ry = Math.PI; p.grabStart(); assert.equal(p.hang, null, '手の届かない高さのあみを、地面からつかめた');
  p.grabEnd(); p.jump(); p.grabStart(); b.wait('跳べば、下の端に届く', () => p.hang, 1);
  assert.ok(p.hang.climb && p.hang.b === hung && Math.abs(Math.sin(p.ry)) < 1e-9 && Math.cos(p.ry) === -1);
  hold(b, '下の端から外れると、「つかむ」を押したままでも地面まで落ちる', 0, 1, () => p.grounded && p.y === 0, 1.5);
});

group('てんびん：A に荷があり、B がそれ以上に重いと A が上がる（同じ重さなら上がる）。A が空になると元へ戻る', () => {
  const H = 2.95, deck = B(-7, 3, 0, 6, 8, 4), stopper = B(-2.25, 4.2, 0, 0.3, 3, 1.2, 1), upper = B(4.8, 3, 0, 6, 8, 0.5);   // 上の台（x -10〜-4）・B の皿の先の止め・A の皿の東の上段
  const panA = { b: B(1, 0.05, 0, 1.6, 3, 0.4, 3), to: [0, H, 0], mode: 'scale', pair: 'q', side: 'A' };
  const panB = { b: B(-3.2, 3, 0, 1.6, 3, 0.4, 3), to: [0, -H, 0], mode: 'scale', pair: 'q', side: 'B' };
  const make = () => {
    const b = bot({ boxes: [floor, deck, stopper, upper], movers: [panA, panB], crates: [cell(5, 0, -6), { x: -7, y: 3, z: 0, s: 1.4, heavy: true }, { x: 5, y: 0, z: 6, s: 0.8 }] });
    const step = b.w.step; b.w.step = (...a) => { step(...a); assert.equal(b.w.movers[0].f, b.w.movers[1].f, '2 枚の皿の動きがずれた'); };
    return b;
  };
  let b = make(), { w, p } = b, [A, Bp] = w.movers, [c, block, box] = w.crates;
  run(b, 1); assert.equal(A.f, 0);
  b.grab(0); b.put(1, 0); b.go([5, -6]); run(b, 2);
  assert.ok(c.on === A.box && A.wt === 1 && A.f === 0, 'B が空なのに A が上がった');
  b.place(-8.3, 3, 0); b.push(1, [-8.3, 0], 1, 0);
  assert.ok(near(block.x, -3.1, 0.05) && block.on === Bp.box, `重い箱が、止めの手前で皿のまん中に止まらない (x=${block.x})`);
  b.wait('B が沈み、A がでんちを乗せて上がる', () => A.f === 1, 6);
  assert.ok(near(c.y, 3) && near(block.y, 0.05), `でんちが上の高さに着いていない (y=${c.y})`);
  b.place(4, 3, 0); b.go([1.6, 0.9]); run(b, 1.5); assert.deepEqual([A.wt, Bp.wt, A.f], [2, 2, 1], '同じ重さ（2 対 2）で A が下がった');
  b.face(c.x, c.z); assert.equal(p.grabStart(), c); run(b, 1.5); assert.deepEqual([A.wt, A.f], [2, 1], 'でんちを持ち上げたら A が下がった');
  b.go([4, 0]); b.wait('A が空になると元へ戻る', () => A.f === 0, 8);
  assert.ok(near(block.y, 3) && block.on === Bp.box && b.falls === 0, `重い箱が上の台の高さに戻っていない (y=${block.y})`);
  run(b, 2); assert.equal(A.f, 0, 'A が空なのに動いた');

  b = make(); ({ w, p } = b); [A, Bp] = w.movers; [c, block, box] = w.crates;
  const onB = wt => [-3.2, Bp.box.y1, 0, wt];
  b.go([1, 0.9]); b.friend = onB(1); b.tick(); run(b, 1);                          // 1 対 1：同じ重さなら上がる。速さは毎秒 0.8m
  assert.ok(near(A.f, 0.8 / H, 0.03) && near(p.y, 0.05 + A.f * H), `上がる速さがちがう (f=${A.f})`);
  b.friend = null; const f0 = A.f; run(b, 0.5); assert.ok(A.f > f0, 'B が軽くなって 0.6 秒たつ前に下がりはじめた');
  run(b, 0.3); const f1 = A.f; run(b, 0.2); assert.ok(A.f < f1, 'B が軽くなって 0.6 秒たっても上がりつづける');
  b.wait('元へ戻る', () => A.f === 0, 4);
  b.grab(2, [5, 5.05]); b.go([1, 0.9]); b.friend = onB(1); run(b, 2);               // 2 対 1：A のほうが重いと上がらない
  assert.deepEqual([A.wt, Bp.wt, A.f], [2, 1, 0], 'A のほうが重いのに上がった');
  b.go([4, 0.9]); p.grabEnd(); run(b, 1);
  move(c, 1, 0.05, 0); b.friend = onB(2); b.wait('でんちだけを乗せた A が上がる', () => { b.friend = onB(2); return A.f === 1; }, 6);
  b.go([1, 1]); b.friend = null;                                                    // 上がった A の真下に立つ
  b.wait('下りてきた皿は体をすり抜け、体は上に乗る', () => A.f === 0, 8);
  assert.ok(b.falls === 0 && near(p.y, 0.05) && p.on === A.box, `下りてきた皿の上に乗れていない ${b.where()}`);
});

group('はねシーソー：B に荷があり A 以上に重いと、B が沈み A がはね上がる。上がっていく A の上の人と箱は飛ぶ。上がりきった A は、ただの床', () => {
  const ground = B(0, 0, 0, 16, 8, 1), isle = B(0, 0, 14, 8, 8, 1), step = B(6.75, 1.1, 0, 2.5, 3, 1.1);   // 広場（z -4〜4）・北の島（z 10〜18）・B の横の段
  const make = (boxes = [ground, isle, step]) => bot({ boxes, movers: seesaw(B(0, 0.05, 0, 3, 3, 0.4), B(4, 1.1, 0, 3, 3, 0.4), 1.05, [0, 13, 5], 's'),
    crates: [{ x: -4, y: 0, z: -2, s: 0.8 }], cps: [CP(-3, 0, -2)] });
  let b = make(), { w, p } = b, [A, Bp] = w.movers, c = w.crates[0];
  const onB = wt => [4, Bp.box.y1, 0, wt];
  b.go([0, 0]); run(b, 1); assert.ok(p.grounded && A.f === 0 && !A.box.fling, 'B が空なのに、A が動いた');
  // 1 人で：箱を A に置き、段から B へ乗ると、箱が北の島へ飛ぶ
  b.grab(0); b.put(0, 0); b.wait('箱が A にのる', () => c.on === A.box, 3); const x0 = c.x;
  b.go([6.75, -2.3]); b.go([6.75, 0]); b.go([4, 0]);
  b.wait('箱が北の島に着く', () => c.on === isle, 5);
  assert.ok(A.f === 1 && Bp.f === 1 && c.moved && c.x === x0 && c.z > 10 && b.falls === 0, `箱の飛び方がちがう (${c.x}, ${c.y}, ${c.z})`);
  b.go([4, -3]); b.wait('B が空になると、元へ戻る', () => A.f === 0, 3);
  // 仲間と：A に立つ人は、B に仲間が乗ったとたんに飛ぶ（同じ重さでも）
  b = make(); ({ w, p } = b); [A, Bp] = w.movers;
  b.go([0, 0]); b.friend = onB(1); b.tick(); hold(b, 'A の人が飛ぶ', 0, 0, () => !p.grounded && p.vy > 10, 0.5);
  assert.ok(p.flung, '飛んでいる間の舵が、大砲と同じにしぼられていない');
  hold(b, 'v の向き（北）へ飛んでいく', 0, 0, () => p.z > 5 && p.y > 3, 2);
  // 上がりきった A に乗っても、飛ばない。軽い箱を持った人（重さ 2）が A にいると、仲間 1 人では沈まない
  b = make(); ({ w, p } = b); [A, Bp] = w.movers;
  b.friend = onB(1); b.wait('A が上がる', () => A.f === 1, 2);
  b.place(0, 1.1, 0); run(b, 1); assert.ok(p.grounded && near(p.y, 1.1) && A.f === 1, `上がりきった A の上で、飛んだか下がった ${b.where()}`);
  b = make(); ({ w, p } = b); [A, Bp] = w.movers;
  b.grab(0); b.go([0, 0]); b.friend = onB(1); run(b, 1.5); assert.ok(p.grounded && A.f === 0, '重さ 2 の A が、重さ 1 の B で上がった');
  b.friend = onB(2); b.tick(); hold(b, '2 対 2 なら飛ぶ', 0, 0, () => !p.grounded && p.vy > 10, 0.5); assert.equal(p.carry, w.crates[0], '持っていた箱を落とした');
  // 飛んだ箱が壁に当たると、そこから下へ落ちる（壁を通りぬけない）
  b = make([floor, B(0, 12, 6, 8, 0.4, 12), step]); ({ w, p } = b); [A, Bp] = w.movers; c = w.crates[0];
  move(c, 0, 0.05, 0); b.tick(); b.friend = onB(1);
  b.wait('箱が壁の手前に落ちる', () => c.kv === null && c.on === floor && c.vy === 0, 5);
  assert.ok(c.z < 5.8 - 0.4 + 1e-9 && c.z > 3, `箱が壁を通りぬけたか、手前すぎる (z=${c.z})`);
  // 宙で手に取った箱は、横の勢いをなくす（置いたあとに、すべっていかない）
  c.kv = [10, 0]; c.held = 'me'; b.tick(); assert.equal(c.kv, null, '手に取った箱に、横の勢いが残った'); c.held = null;
  // あとから入った端末：上がった A の上の箱を、部屋の知らせで下の A に置く（ページの place と同じ）。B には仲間。皿は追いつくだけで、箱は飛ばない
  b = make(); ({ w, p } = b); [A, Bp] = w.movers; c = w.crates[0];
  move(c, 0, 0.05, 0); c.on = A.box; A.calm = Bp.calm = 0.5; b.friend = [4, 0.05, 0, 1];
  for (let i = 0; i < 2 * FPS; i++) { b.tick(); assert.ok(!c.kv && c.vy <= 0, `追いついた A が、箱を飛ばした (${c.x}, ${c.y}, ${c.z})`); }
  assert.ok(A.f === 1 && c.on === A.box && near(c.y, 1.1), `箱が上がった A にのっていない (${c.y})`);
  b.friend = null; b.wait('B が空になると戻る', () => A.f === 0, 4); b.friend = onB(1); b.wait('もう一度踏むと、箱は飛ぶ', () => !!c.kv, 2);
});

group('カタパルト：条件が合う間だけ打ち出す。板の重さでねらいが変わる', () => {
  const pad = () => launcher(0, 0.1, 2.5, [{ on: [0], v: [0, 11, 12] }, { on: [0], load: 2, v: [-8.5, 12, 8.5] }]);
  const mid = B(0, 0, 15, 6, 6, 1), roof = B(-8.7, 3, 11.2, 6, 6, 1);              // 近いねらいと、遠いねらいの着地点を中心にした 6m 四方の島
  const make = () => { const la = pad(); return [bot({ boxes: [B(0, 0, 0, 8, 8, 1), la, mid, roof], plates: [WP(-2.5, 0, -1)], crates: [{ x: 2.5, y: 0, z: -1.6, s: 0.8 }, { x: 2.5, y: 0, z: -3, s: 0.8 }] }), la]; };
  const fly = b => { b.go([0, 2.5], () => !b.p.grounded && b.p.vy > 3, 6); b.wait('着地', () => b.p.grounded, 6); return b.w.groundBox(b.p.x, b.p.z, b.p.y); };
  let [b, la] = make(), { w, p } = b;
  b.go([0, 2.5]); run(b, 1); assert.ok(p.grounded && near(p.y, 0.1) && la.aimV === null, '条件が合っていないのに打ち出された');
  b.friend = [-2.5, 0, -1, 1]; b.tick();                                            // 仲間が板に乗ったとたん、上に立っている人が飛ぶ
  assert.ok(!p.grounded && p.vy > 3, '板が押されても、乗っている人が飛ばない');
  b.wait('着地', () => p.grounded, 6); assert.equal(w.groundBox(p.x, p.z, p.y), mid);
  b.place(0, 0.1, 2.5); b.tick(); assert.ok(!p.grounded && p.vy > 3, '条件が合っている間に乗りなおしても、飛ばない');
  b.friend = null; b.wait('着地', () => p.grounded, 6);

  [b, la] = make(); ({ w, p } = b);                                                 // 箱 1 個：近いねらい。もう 1 個は手に持ったまま飛ぶ
  b.carry(0, 0); b.grab(1); assert.equal(fly(b), mid, `近いねらいの島に着地していない ${b.where()}`);
  assert.ok(p.carry === w.crates[1] && near(w.crates[1].y, p.y + 0.55) && b.falls === 0, '持っていた箱を、飛んでいる間に落とした');

  [b, la] = make(); ({ w, p } = b);                                                 // 箱 2 個：遠いねらい。台の上に置いた箱は飛ばない
  b.grab(0); b.put(-2.5, -1.7); b.grab(1); b.put(-2.5, -0.3); b.wait('重さ 2', () => w.plates[0].load === 2, 2);
  assert.deepEqual(la.aimV, [-8.5, 12, 8.5], '条件が合うねらいのうち、最後に書いたものが選ばれていない');
  assert.equal(fly(b), roof, `遠いねらいの島に着地していない ${b.where()}`); assert.ok(near(p.y, 3) && b.falls === 0);
  move(w.crates[1], 0, 0.1, 2.5); run(b, 1); assert.ok(w.crates[1].y === 0.1 && la.aimV, '台の上の箱が打ち出された');

  // 何もしないで飛んだときの、てっぺんの高さ（台から）と、台から T m 上を落ちながら通るときの水平距離（60 コマでの実測。20 コマでも 0.25m 以内）
  for (const [v, apex, at] of [[[0, 9, 7], 4.0, { 0: 6.7 }], [[0, 9, 10], 4.0, { 0: 9.6 }], [[0, 11, 12], 6.0, { 0: 12.5, 3: 11.7 }], [[0, 12, 12], 7.1, { 0: 12.9, 3: 12.3 }],
    [[0, 12, 15], 7.1, { 0: 16.1, 3: 15.4 }], [[0, 13, 5.6], 8.3, { 5: 5.7, 8: 5.0 }], [[0, 14, 6], 9.7, { 8: 6.0 }], [[-8.5, 12, 8.5], 7.1, { 0: 12.9, 3: 12.3 }]]) {
    const t = bot({ kill: -40, boxes: [B(0, 0, -6, 4, 6, 1), launcher(0, 0.1, 0, [{ v }, { on: [0], not: true, v }, { on: [0], v: [0, 1, 0] }])], plates: [P(0, 0, -8)], cps: [CP(0, 0, -6)] }), q = t.p;
    t.place(0, 0.1, 0); t.tick(); let top = 0, prev = [q.x, q.y, q.z]; const got = {};
    while (q.y > -1) {
      t.tick(); top = Math.max(top, q.y - 0.1);
      for (const T in at) if (got[T] == null && q.vy < 0 && prev[1] - 0.1 >= T && q.y - 0.1 < T) { const k = (prev[1] - 0.1 - T) / (prev[1] - q.y); got[T] = Math.hypot(prev[0] + (q.x - prev[0]) * k, prev[2] + (q.z - prev[2]) * k); }
      prev = [q.x, q.y, q.z];
    }
    assert.ok(near(top, apex, 0.3), `[${v}] のてっぺんが ${apex} でなく ${top.toFixed(2)}`);
    for (const T in at) assert.ok(near(got[T], at[T], 0.25), `[${v}] が台から ${T}m 上を通る距離が ${at[T]} でなく ${got[T]?.toFixed(2)}`);
  }
});

group('レールの箱：レールの向きに、端から端までだけ動く。落ちない。どこでも重さ 0。1 人で動かせる。台車は踏み台になる', () => {
  const shelf = B(11, 3.8, -6, 2, 4, 4.8);                                          // 高さ 3.8m の段（西の面が x 10）。台車は、東の端（まん中が x 9.3）で、この段にぴったり付く
  const gate = (x, on) => ({ b: B(x, 0, 10, 1, 1, 0.5, 4), to: [0, 2, 0], mode: 'hold', on: [on] });   // レバーの端ごとに上がる橋のかわり
  const panA = { b: B(-6, 0.05, -6, 1.6, 3, 0.4, 3), to: [0, 2, 0], mode: 'scale', pair: 'q', side: 'A' };
  const panB = { b: B(-9, 2.05, -6, 1.6, 3, 0.4, 3), to: [0, -2, 0], mode: 'scale', pair: 'q', side: 'B' };
  const b = bot({ boxes: [floor, shelf], movers: [gate(-3, 0), gate(3, 1), panA, panB],
    plates: [railEnd(0, 'min'), railEnd(0, 'max'), P(4, 0, 4.5), WP(5, 0, -6, 2), socket(-6, 2, 6)],   // つまみの下にふみ板、台車の下におもさ板、宙に浮いた箱の下にソケット
    // つまみのレールは x 4〜5.6。z も 4.5 にして、「レールと直角に動かない」のが、端の決まり（min〜max）のおかげではないことを確かめる
    crates: [lever(4, 0, 4.5, 'x'), cart(5, 0, -6, 'x', 5, 9.3), { ...cart(-6, 2, 6, 'z', 6, 6), tag: 'cell' }, cart(-9, 2.05, -6, 'z', -6, -6), { x: 6, y: 0, z: 8, s: 1.4, heavy: true }] });
  const { w, p } = b, [knob, car, floating, onPan, plain] = w.crates, [atMin, atMax, under, wp, sock] = w.plates, [gMin, gMax, A, Bp] = w.movers;
  assert.deepEqual([w.stage.crates[0], w.stage.crates[1], railEnd(3, 'max')], [{ x: 4, y: 0, z: 4.5, s: 0.6, heavy: true, solo: true, rail: { axis: 'x', min: 4, max: 5.6 } },
    { x: 5, y: 0, z: -6, s: 1.4, heavy: true, solo: true, rail: { axis: 'x', min: 5, max: 9.3 } }, { kind: 'rail', crate: 3, at: 'max' }], 'kit の lever・cart・railEnd が作るデータがちがう');
  const one = 1.3 / FPS;                                                            // 押しつづけたときに 1 コマで進む長さ（毎秒 1.2m）に、少しのゆとり。レールの端では、ここまで手前で止まる
  b.friend = [-6, 0.05, -6, 1]; run(b, 2); b.friend = null;                         // A の皿に仲間が 1 人。B の皿には、レールの箱だけ
  assert.deepEqual([atMin.down, atMin.load, atMax.down, gMin.f, gMax.f], [true, 1, false, 1, 0], 'つまみが min の端にあるのに、min の信号だけが押されていない');
  assert.deepEqual([under.load, wp.load, sock.load, under.down, wp.down, sock.down], [0, 0, 0, false, false, false], 'レールの箱が、ふみ板・おもさ板・ソケットを押した');
  assert.deepEqual([A.wt, Bp.wt, A.f], [1, 0, 0], 'てんびんが、皿の上のレールの箱を数えた');
  assert.deepEqual([floating.x, floating.y, floating.z, onPan.y], [-6, 2, 6, 2.05], '下に床のないレールの箱が、落ちた（か、元の場所へ戻った）');

  b.place(1.5, 0, 4.5); b.grab(0, [3.1, 4.5]); run(b, 1);                           // つまみの西に立って、つかむ（歩いてきた勢いで、つまみが少し動く。それが収まるまで待つ）
  const at = [knob.x, p.x], off = p.x - knob.x;
  run(b, 1, 0, 1); run(b, 1, 0, -1);
  assert.ok(near(knob.x, at[0], 0.01) && near(p.x, at[1], 0.01) && knob.z === 4.5 && p.z === 4.5, `レールと直角の向きに動いた (${knob.x}, ${knob.z}) ${b.where()}`);
  run(b, 1, -1, 0); assert.ok(knob.x >= 4 && knob.x < 4 + one && knob.z === 4.5, `min の端で止まらない (x=${knob.x})`);
  for (let i = 0; i < FPS; i++) p.step(1 / FPS, 1, 0, 'stuck');                     // 'stuck'（人数が足りない）を渡されても、solo の箱は 1 人で動かせる
  assert.ok(knob.x > 4.5 && knob.x < 5.2 && knob.z === 4.5 && near(p.x - knob.x, off, 1e-9), `solo: true の箱が、1 人で動かせない (x=${knob.x})`);
  b.tick(); assert.deepEqual([atMin.down, atMax.down], [false, false], 'つまみがまん中にあるのに、端の信号が押されている');
  p.grabEnd(); b.push(0, [knob.x - 0.9, 4.5], 1, 0);                                // 止まるまで東へ押す
  assert.ok(knob.x <= 5.6 && knob.x > 5.6 - one && knob.z === 4.5 && knob.y === 0, `max の端で止まらない (x=${knob.x})`);
  b.wait('max の端で、上がる橋が入れかわる', () => atMax.down && !atMin.down && gMin.f === 0 && gMax.f === 1, 3);
  const left = knob.x; run(b, 2); assert.equal(knob.x, left, '置いたレールの箱が、ひとりでに動いた');
  b.grab(0, [knob.x - 0.9, 4.5]); hold(b, '同じ側から引いて、min の端まで戻す', -1, 0, () => atMin.down && knob.x < 4 + one, 6);
  run(b, 1, -1, 0); assert.ok(knob.x >= 4 && p.grabEnd() === knob, `min の端より先へ動いた (x=${knob.x})`);
  b.wait('min の端で、上がる橋が元に戻る', () => gMin.f === 1 && gMax.f === 0, 3);
  b.place(3.5, 0, 8); b.grab(4, [4.7, 8]); run(b, 2); const rest = plain.x;         // ふつうの重い箱は、'stuck' では動かない（歩いてきた勢いが消えてから比べる）
  for (let i = 0; i < FPS; i++) p.step(1 / FPS, 1, 0, 'stuck');
  assert.ok(near(plain.x, rest, 0.001), `ふつうの重い箱が、'stuck' でも動いた (${plain.x - rest})`); p.grabEnd();

  b.place(9.6, 0, -6); p.ry = Math.PI / 2; p.jump(); p.grabStart(); run(b, 2, 1, 0);   // 台車なしでは、段に手が届かない
  assert.ok(!p.hang && p.grounded && p.y === 0, '台車がなくても、3.8m の段に手が届く'); p.grabEnd();
  b.place(2, 0, -6); b.push(1, [3.9, -6], 1, 0);
  assert.ok(car.x <= 9.3 && car.x > 9.3 - one && car.z === -6 && car.y === 0 && wp.load === 0, `台車が、レールの端（段のすぐ手前）で止まらない (x=${car.x})`);
  b.go([car.x, -6]); assert.ok(near(p.y, 1.4), `台車の上に登れない ${b.where()}`);
  b.face(11, -6); p.jump(); p.grabStart();
  hold(b, '台車の上から跳んでつかみ、3.8m の段へよじ登る', 1, 0, () => p.grounded && near(p.y, 3.8));
  p.grabEnd(); assert.equal(b.falls, 0);
});

group('まきあげハンドル：つかんでいる間だけ進み、放すと hold 秒止まってから戻る。箱より先につかむ。回している間は動かない', () => {
  const far = (x, h) => ({ b: B(x, 0, -9, 2, 2, 0.5, 3), to: [0, 12, 0], mode: 'crank', handles: [h], up: 2, hold: 3, down: 2 });   // 2 秒で 12m 上がる（ふつうの上限の毎秒 3.5m より速い）
  // 動く床：0 はハンドル 0 で動く／1 は同じハンドルで動く、秒数を省いた床（4・12・8 秒）／2 はリフト（上のハンドル 1 と、地面のハンドル 2）／3 は「仲間の端末」の役で、知らせだけで動かす
  const b = bot({ movers: [far(-9, 0), { b: B(-6, 0, -9, 2, 2, 0.5, 3), to: [0, 2, 0], mode: 'crank', handles: [0] },
      { b: B(6, 0.3, -5, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'crank', handles: [1, 2], up: 3, hold: 2, down: 2 }, far(-3, 3)],
    handles: [{ x: 0, y: 0, z: 5 }, { x: 7.1, y: 0.3, z: -5, ride: 2 }, { x: 3.4, y: 0, z: -5 }, { x: -9, y: 0, z: 9 }, { x: -9, y: 1.2, z: 5 }],
    crates: [{ x: 0.3, y: 0, z: 5.2, s: 0.8 }, { x: 5.2, y: 0.3, z: -5, s: 0.8 }], winds: [gust(0, 4.2, 3, 3, 0, 3, [2, 0])] });   // ハンドル 0 の前には、箱と、止まない横風。リフトの上には荷物
  const { w, p } = b, [fast, slow, lift, echo] = w.movers, [beside, cargo] = w.crates, H = w.handles;
  const grip = (x, z, ry) => { p.grabEnd(); b.place(x, 0, z); p.ry = ry; return p.grabStart(); };   // その場所に、その向きで立って「つかむ」

  assert.ok(grip(0, 4.2, 0) === null && p.crank === 0 && !p.carry, 'そばに箱があると、ハンドルをつかめない');
  run(b, 1, 1, 0.3);                                                                // 回している間は、歩けず、向きも変わらず、横風にも流されない
  assert.deepEqual([p.x, p.z, p.ry, p.crank], [0, 4.2, 0, 0], 'ハンドルを回している間に、動いた');
  assert.ok(near(fast.f, 0.5, 0.01) && near(slow.f, 0.25, 0.01), `up 秒で行ききる速さになっていない (${fast.f}, ${slow.f})`);
  assert.deepEqual([lift.f, echo.f], [0, 0], 'ほかのハンドルで動く床まで、動いた');
  fast.rel = { f: 0.1, t: 0 }; b.tick();                                            // つかんでいる間によそから届いた「放した」の知らせは、捨てられる
  assert.ok(fast.rel === null && fast.f > 0.5, 'つかんでいる間に、よそから書かれた rel で動いた');
  run(b, 1); assert.equal(fast.f, 1);
  p.grabEnd(); const f0 = slow.f; assert.equal(p.crank, null);
  run(b, 2.5); assert.deepEqual([fast.f, slow.f], [1, f0], '放してから hold 秒たつ前に、戻りはじめた');
  assert.ok(p.x > 1, '放したあとは、横風に流されるはず');
  echo.rel = { ...fast.rel };                                                       // 仲間の端末：放したときの f と時刻だけを受け取って書きこむ → 同じ式から、まったく同じ位置になる
  const both = seconds => { for (let i = 0; i < seconds * FPS; i++) { b.tick(); assert.equal(echo.f, fast.f, 'よそから rel を書きこんだ床が、ちがう位置になった'); } };
  both(1.5); assert.ok(near(fast.f, 0.5, 0.1), `hold 秒のあと、down 秒で戻りきる速さになっていない (${fast.f})`);   // 放してから 4 秒：戻りはじめて 1 秒
  both(1.5); assert.equal(fast.f, 0);
  run(b, 6); assert.equal(slow.f, f0, '秒数を省いた床が、放してから 12 秒たつ前に戻りはじめた');   // ここで、放してから 11.5 秒
  run(b, 2.5); assert.ok(near(slow.f, f0 - 0.25, 0.03), `秒数を省いた床が、8 秒で戻りきる速さになっていない (${slow.f})`);   // 14 秒：戻りはじめて 2 秒
  run(b, 3); assert.equal(slow.f, 0);

  grip(-9, 8.2, Math.PI); assert.equal(p.crank, null, '背を向けたまま、ハンドルをつかめた');
  grip(-9, 7.9, 0); assert.equal(p.crank, null, '1m より遠いハンドルをつかめた');
  grip(-9, 4.2, 0); assert.equal(p.crank, null, '高さが 1m 以上ちがうハンドルをつかめた');
  grip(-9, 8.2, 0); assert.equal(p.crank, 3);
  p.grabEnd(); p.jump(); b.tick(); p.grabStart(); assert.equal(p.crank, null, '空中で、ハンドルをつかめた');
  p.grabEnd(); b.wait('着地', () => p.grounded, 2);
  assert.ok(grip(1.5, 5.2, -Math.PI / 2) === beside && p.crank === null, 'ハンドルのそばの箱を、箱のほうを向いても取れない');
  grip(0, 4.2, 0); assert.equal(p.crank, 0); p.jump(); b.tick(); assert.equal(p.crank, null, '跳んでも、ハンドルをつかんだまま');
  p.grabEnd(); b.wait('着地', () => p.grounded, 2);
  grip(0, 4.2, 0); assert.equal(p.crank, 0); p.respawn(); assert.ok(p.crank === null && !p.grab, 'やり直しても、ハンドルをつかんだまま');
  b.wait('空から着地', () => p.grounded, 6);

  b.go([6.3, -4]); b.crank(1, () => lift.f === 1);                                  // リフトと一緒に動くハンドルを回せば、荷物ごと上がる
  assert.ok(near(p.y, 3.3) && near(cargo.y, 3.3) && cargo.on === lift.box && near(H[1].y, 3.3) && p.crank === null, `リフトの上のハンドルで、荷物と一緒に上がれない ${b.where()}`);
  b.wait('放したリフトが、人と荷物を乗せたまま下りてくる', () => lift.f === 0, 5);
  assert.ok(near(p.y, 0.3) && near(cargo.y, 0.3) && near(H[1].y, 0.3), `リフトと一緒に下りていない ${b.where()}`);
  b.go([6.3, -2.5]); b.go([3.5, -3.6]); b.crank(2, () => lift.f === 1);             // 地面のハンドルでも、同じリフトが上がる（荷物だけが上へ着く）
  assert.ok(p.y === 0 && near(cargo.y, 3.3) && cargo.on === lift.box && b.falls === 0, `地面のハンドルで、リフトの荷物が上へ着かない (y=${cargo.y})`);
});

// ── ここから、見直し（1 回め）で見つかった不具合の検査 ──

group('動く床と壁の間：crush のない床にはさまれても、面に沿って横へ歩けば出られる', () => {
  // 押し出し壁（高さ 2m。跳んでも乗れない）が、壁の 0.5m 手前で止まる
  let b = bot({ boxes: [floor, B(8, 3, 0, 1, 8, 3)], plates: [P(-9, 0, -9)], movers: [{ b: B(1, 2, 0, 2, 3, 2, 4), to: [5, 0, 0], mode: 'hold', on: [0], speed: 2 }] }), { p, w } = b;
  b.place(4, 0, 0); b.friend = [-9, 0, -9, 1]; run(b, 4);
  assert.ok(w.movers[0].f === 1 && near(p.x, 7.2) && w.blocked(p.x, p.z, p.y) === w.movers[0].box, `検査の前提：押し出し壁と壁の間にはさまれている ${b.where()}`);
  run(b, 2.5, 0, 1); assert.ok(p.z > 1.8 && !w.blocked(p.x, p.z, p.y) && b.falls === 0, `押し出し壁と壁の間から、横へ出られない ${b.where()}`);
  // 厚い床が、壁のとなりへ下りてくる。体は、壁に近い側の下にいる
  b = bot({ boxes: [floor, B(2.5, 4, 0, 1, 8, 4)], plates: [P(-9, 0, -9)], movers: [{ b: B(0, 5, 0, 3, 3, 2.5, 4), to: [0, -2.4, 0], mode: 'hold', on: [0] }] }); ({ p, w } = b);
  b.place(1, 0, 0); b.friend = [-9, 0, -9, 1]; run(b, 3);
  assert.equal(w.blocked(p.x, p.z, p.y), w.movers[0].box, '検査の前提：下りた床が体に重なっている');
  run(b, 1, 1, 0); run(b, 2.5, 0, 1); assert.ok(p.z > 1.8 && !w.blocked(p.x, p.z, p.y) && b.falls === 0, `下りた床と壁の間から、横へ出られない ${b.where()}`);
});

group('あみ：遠めからつかんでも登りきれる。登っている間は、足が地面を離れた扱い', () => {
  const b = bot({ boxes: [floor, net(B(0, 5, 9, 6, 4, 6))], plates: [P(-9, 0, -9)], movers: [{ b: saw(4, 0, 6.5), to: [-6, 0, 0], mode: 'hold', on: [0] }] }), { p } = b;   // のこぎりは、ふみ板で、あみの下の地面を通る
  b.place(0, 0, 6.2); p.ry = 0; p.grabStart();                                      // あみの面（z 7）から 0.8m 手前
  assert.ok(p.hang?.climb && near(p.z, 6.65), `つかんだあみの、面のすぐ前へ寄っていない (z=${p.z})`);
  run(b, 2.5, 0, 1); assert.ok(near(p.y, 3, 0.1) && !p.grounded && p.on === null, '地面からつかんで登っている間も、地面に立っている扱いのまま');
  b.friend = [-9, 0, -9, 1]; run(b, 3); assert.equal(b.falls, 0, '3m 上を登っているのに、下を通ったのこぎりでやり直しになった');
  hold(b, '遠めからつかんだあみを、てっぺんまで登る', 0, 1, () => p.grounded && p.y === 5, 4);
  b.place(0, 0, 5.3); p.ry = 0; p.jump(); p.grabStart();
  hold(b, '空中でつかまったあみを、てっぺんまで登る', 0, 1, () => p.grounded && p.y === 5, 8);
  p.grabEnd(); b.place(-2, 0, 6.6); p.ry = 0; p.grabStart(); run(b, 1, 0, 1);
  p.grabEnd(); p.jump(); assert.ok(p.vy <= 0, 'あみから手を放したあと、空中で跳べた');
});

group('まきあげハンドル：ハンドルが 1m より遠くへ離れると、手が離れる。一緒に動く人は、つかんだまま', () => {
  // 0：リフト（上のハンドル 0 が一緒に上がる）／1：ふみ板で東へすべる台／2：動かないハンドル 1 で上がる門
  const b = bot({ plates: [P(-9, 0, -9)], handles: [{ x: 7.1, y: 0.3, z: -5, ride: 0 }, { x: -6, y: 0.3, z: 6.2 }],
    movers: [{ b: B(6, 0.3, -5, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'crank', handles: [0], up: 3 }, { b: B(-6, 0.3, 5, 3, 3, 0.3, 3), to: [4, 0, 0], mode: 'hold', on: [0], speed: 1 },
      { b: B(0, 0, -9, 2, 2, 0.5, 3), to: [0, 2, 0], mode: 'crank', handles: [1], up: 10 }] }), { p, w } = b, [lift, deck, gate] = w.movers, H = w.handles;
  b.place(8, 0, -5); p.ry = -Math.PI / 2; p.grabStart(); assert.equal(p.crank, 0);  // リフトの横の地面から、リフトの上のハンドルを回す
  hold(b, 'ハンドルが 1m 上へ離れて、手が離れる', 0, 0, () => p.crank === null, 3);
  assert.ok(!p.grab && near(H[0].y - p.y, 1, 0.1) && lift.f < 0.3, `高さが 1m 離れる前に（か、離れても）手が離れない (差 ${H[0].y - p.y})`);
  const f0 = lift.f; run(b, 1); assert.equal(lift.f, f0, '手が離れたのに、リフトが上がりつづける');
  b.place(6.3, lift.box.y1, -5); p.ry = Math.PI / 2; p.grabStart(); assert.equal(p.crank, 0);   // リフトに乗って回す人は、ハンドルと一緒に上がる
  for (let i = 0; lift.f < 1; i++) { assert.ok(i < 4 * FPS && p.crank === 0, `リフトに乗って回しているのに、手が離れた ${b.where()}`); b.tick(); }
  assert.ok(near(p.y, 3.3)); p.grabEnd();
  b.place(-6, 0.3, 5.5); p.ry = 0; b.tick(); p.grabStart(); assert.equal(p.crank, 1);          // すべる台に乗って、地面のハンドルを回す
  b.friend = [-9, 0, -9, 1];
  hold(b, '台に運ばれてハンドルが 1m 横へ離れ、手が離れる', 0, 0, () => p.crank === null, 3);
  assert.ok(!p.grab && near(Math.hypot(H[1].x - p.x, H[1].z - p.z), 1, 0.1) && gate.f > 0, `横へ 1m 離れる前に（か、離れても）手が離れない ${b.where()}`);
});

group('まきあげハンドルの「放した」知らせ（w.release）：遅れて届いても、全員の端末で同じ位置になる', () => {
  const st = { name: '知らせの検査', kill: -12, boxes: [floor], plates: [], crates: [], cps: [CP(0, 0, 0)], goal: { x: 99, y: 0, z: 99 }, handles: [{ x: 0, y: 0, z: 4 }, { x: 0, y: 0, z: 9 }],
    movers: [{ b: B(0, 0, 6.5, 2, 2, 0.5, 3), to: [0, 6, 0], mode: 'crank', handles: [0, 1], up: 8, hold: 1, down: 2 }] };
  // 端末 k（0 と 1）の人は、ハンドル hs[k] を、1 秒めから until[k] ミリ秒めまでつかむ。仲間の「つかんでいる」は 0.3 秒遅れて見え、「放した」の知らせは late[k] ミリ秒遅れて仲間へ届く。
  // 知らせを受けた端末は、その仲間の「つかんでいる」を、見え方が変わるまで grips に入れない（quiet。ヘッダーに書いた adventure.html の決まり）
  const sync = (until, late, hs = [0, 1]) => {
    const ws = [makeWorld(st), makeWorld(st)], mail = [], quiet = [false, false], grip = (k, t) => t > 1000 && t < until[k];
    for (let i = 1, prev = 0; i <= 12 * FPS; i++) {
      const now = i * 1000 / FPS;
      for (const k of [0, 1]) if (grip(k, prev) && !grip(k, now)) {                 // 手を放したコマ：自分の端末に書き、同じ値を仲間へ送る
        const rel = { f: ws[k].movers[0].f, t: prev };
        ws[k].release(0, rel); mail.push({ to: 1 - k, at: prev + late[k], rel });
      }
      for (const m of mail) if (!m.done && now >= m.at) { m.done = true; ws[m.to].release(0, m.rel); quiet[m.to] = true; }
      for (const k of [0, 1]) {
        const mate = grip(1 - k, now - 300);                                        // 仲間の「つかんでいる」の、この端末での見え方
        if (!mate) quiet[k] = false;
        ws[k].step(1 / FPS, now, [], [grip(k, now) && hs[k], mate && !quiet[k] && hs[1 - k]].filter(h => h !== false));
      }
      if (now > Math.max(...until) + 1000) assert.equal(ws[0].movers[0].f, ws[1].movers[0].f, `2 台の端末で、床の位置がちがう（${until} / ${late}、${now | 0} ミリ秒め）`);
      prev = now;
    }
    assert.deepEqual(ws[0].movers[0].rel, ws[1].movers[0].rel, `2 台の端末に残った rel がちがう（${until} / ${late}）`);
    assert.equal(ws[0].movers[0].f, 0);
    return ws[0].movers[0].rel;
  };
  let rel = sync([3000, 0], [50, 50]);                                              // 1 人で回して放す。知らせが、「つかんでいる」が消えるより先に届く
  assert.ok(near(rel.f, 0.25, 0.01) && near(rel.t, 3000, 60), `放した人の f と時刻が残っていない ${JSON.stringify(rel)}`);
  rel = sync([3000, 0], [600, 50]);                                                 // 知らせが、「つかんでいる」が消えたあとに届く（仲間の端末が自分で決めた値は、捨てられる）
  assert.ok(near(rel.t, 3000, 60), `知らせが遅れると、放した人の時刻が残らない ${JSON.stringify(rel)}`);
  rel = sync([3000, 3100], [50, 50]);                                               // 2 人で回して、0.1 秒ちがいで放す（おたがい、相手がまだつかんでいるように見えている）
  assert.ok(near(rel.t, 3100, 60), `最後に放した人の時刻が残っていない ${JSON.stringify(rel)}`);
  rel = sync([3000, 3100], [400, 50]);                                              // 先に放した人の知らせが、あとから放した人の知らせより遅く届く
  assert.ok(near(rel.t, 3100, 60), `古い知らせで、新しい知らせが上書きされた ${JSON.stringify(rel)}`);
  for (const late of [[50, 50], [600, 50]]) {                                       // 2 人が同じハンドルを回していて、1 人が先に放す。もう 1 人が回している間は、床は進みつづける（1 秒めから 6 秒めまで ＝ 5/8）
    rel = sync([3000, 6000], late, [0, 0]);
    assert.ok(near(rel.t, 6000, 60) && near(rel.f, 0.625, 0.01), `同じハンドルを回している仲間が放したら、自分が回していても床が止まった ${JSON.stringify(rel)}`);
  }
});

group('カタパルト：重い箱をつかんだまま乗ると、手が離れて人だけが飛ぶ。load: n の条件も、軽くなってから 0.4 秒は前のまま', () => {
  const b = bot({ boxes: [floor, launcher(0, 0.1, 0, [{ v: [0, 9, 7] }])], crates: [{ x: 0, y: 0, z: 3, s: 1.4, heavy: true }], cps: [CP(0, 0, -8)] }), { p, w } = b, c = w.crates[0];
  b.place(0, 0, 1.9); p.ry = 0; assert.equal(p.grabStart(), c);
  hold(b, '重い箱を引きながら台に乗って、飛ぶ', 0, -1, () => !p.grounded && p.vy > 3, 3);
  assert.ok(!p.carry && !p.grab, '飛んだのに、重い箱をつかんだまま');
  const at = c.z; b.wait('着地', () => p.grounded, 6);
  assert.ok(c.z === at && at > 2 && c.y === 0 && b.falls === 0, `重い箱が、飛んだ人に引きずられた (z ${at} → ${c.z}, y=${c.y})`);

  const t = bot({ plates: [WP(0, 0, 5, 2)] }), k = t.w.plates[0], strong = { on: [0], load: 2 };
  t.friend = [0, 0, 5, 2]; t.tick(); assert.ok(t.w.test(strong));
  t.friend = [0, 0, 5, 1]; run(t, 0.3); assert.ok(k.load === 1 && t.w.test(strong), '重さが減ったとたんに、load: 2 の条件が外れた（仲間の位置のゆれで、ねらいがちらつく）');
  run(t, 0.2); assert.ok(!t.w.test(strong) && t.w.test({ on: [0], load: 1 }), '重さが減って 0.5 秒たっても、load: 2 の条件が合ったまま');
});

group('乗ると動く床：乗っている人を、壁の中へ運ばない。下りてくる床の下にいる人で、行ったり来たりしない。行き先にいる仲間の足元へ行く', () => {
  const west = B(-4, 0, 0, 8, 8, 1), east = B(15, 0, 0, 8, 8, 1), tram = { b: B(1.5, 0, 0, 3, 3, 0.5, 3), to: [8, 0, 0], mode: 'ride' };   // 西の島（x -8〜0）から東の島（x 11〜）へ
  const make = o => bot({ boxes: [west, east], movers: [tram], cps: [CP(-6.5, 0, 3)], ...o });
  let b = make({ boxes: [west, east, B(5, 3, 0, 0.6, 3, 2.5)] }), { p, w } = b;      // 途中に、床の 0.5m 上から 3m 上までの梁（x 4.7〜5.3）
  b.go([1.5, 0]);
  for (let i = 0; i < 6 * FPS; i++) { b.tick(); assert.ok(b.falls > 0 || p.x <= 4.4 + 1e-6, `乗っている人が、梁を通りぬけて運ばれた (x=${p.x})`); }

  b = make(); ({ p, w } = b); const t = w.movers[0];                                // あとから入った端末：仲間は、行き先に着いた床の上（こちらでは、宙に浮いて見える）
  b.friend = [10.9, 0, 0, 1]; run(b, 2); assert.equal(t.f, 0, '行き先の岸の縁に立っている仲間で、床が動いた');
  b.friend = [9.5, 0, 0, 1]; b.wait('行き先にいる仲間の足元へ、床が行く', () => t.f === 1, 5);
  b.friend = null; b.wait('出発点へ帰る', () => t.f === 0, 6);

  b = make({ movers: [{ b: B(-4, 0.3, 0, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'ride', speed: 1 }] }); ({ p, w } = b); const l = w.movers[0];
  b.friend = [-4, 0.3, 0, 1]; b.wait('仲間を乗せて、リフトが上がる', () => { b.friend[1] = l.box.y1; return l.f === 1; }, 5);
  b.place(-4, 0, 0); b.friend = null;                                               // 上がったリフトの真下に立つ。仲間は降りた
  b.wait('リフトが下りはじめる', () => l.f < 1, 3); run(b, 9);
  assert.ok(l.f === 1 && near(p.y, 3.3) && p.on === l.box && b.falls === 0, `下りてきたリフトが、下にいた人を乗せて上がっていない（行ったり来たりしている） f=${l.f} ${b.where()}`);
});

group('てんびん：皿の横に立った人では、上がり下がりをくり返さない。上がった皿の上にいる仲間の足元へ行く', () => {
  const H = 2.95, panA = { b: B(1, 0.05, 0, 1.6, 3, 0.4, 3), to: [0, H, 0], mode: 'scale', pair: 'q', side: 'A' }, panB = { b: B(-3.2, 3, 0, 1.6, 3, 0.4, 3), to: [0, -H, 0], mode: 'scale', pair: 'q', side: 'B' };
  const make = () => bot({ boxes: [floor, B(-7, 3, 0, 6, 8, 4)], movers: [panA, panB], crates: [{ x: -3.2, y: 3, z: 0, s: 1.4, heavy: true }], cps: [CP(6, 0, 6)] });   // B の皿に、はじめから重い箱
  let b = make(), { p, w } = b, A = w.movers[0];
  b.friend = [1, 0.05, 0, 1]; b.wait('仲間を乗せて、A が上がる', () => { b.friend[1] = A.box.y1; return A.f === 1; }, 6);
  b.place(2, 0, 0); b.friend = null; run(b, 8);                                     // 仲間が降り、自分は A の皿の縁から 0.2m 外の地面に立ったまま
  for (let i = 0; i < 4 * FPS; i++) { b.tick(); assert.ok(A.f === 0 && p.y === 0, `皿の横に立っているだけで、皿が上がり下がりをくり返す (f=${A.f})`); }

  b = make(); ({ p, w } = b); A = w.movers[0];                                      // あとから入った端末：仲間は、上がった A の皿の上（こちらでは、宙に浮いて見える）
  b.friend = [1, 0.05 + H, 0, 1]; b.wait('上がった皿の上にいる仲間の足元へ、皿が行く', () => A.f === 1, 6);
  assert.ok(near(w.crates[0].y, 0.05), 'B の皿の重い箱が、一緒に下りていない');
  b.friend = null; b.wait('元へ戻る', () => A.f === 0, 8);
});

group('せんぷうき箱：ほかの箱（台車も）の上に置いてある間は、風が出ない', () => {
  const b = bot({ crates: [fan(0, 0, -4), { x: 3, y: 0, z: -4, s: 0.8 }, cart(-3, 0, -4, 'x', -3, -1)] }), { w } = b, [f, box, car] = w.crates, zone = w.winds[0];
  run(b, 0.2); assert.equal(zone.active, true);
  move(f, 3, 0.8, -4); run(b, 0.5); assert.ok(f.on === box.box && !zone.active, '箱の上に置いたせんぷうき箱から、風が出ている（箱の高さだけ、高い段に届いてしまう）');
  move(f, -3, 1.4, -4); run(b, 0.5); assert.ok(f.on === car.box && !zone.active, '台車の上に置いたせんぷうき箱から、風が出ている');
  move(f, 0, 0, -4); run(b, 0.5); assert.equal(zone.active, true);
});

group('跳んでつかむ（hoist）：2.4m の段と、台車の上から 3.8m の段によじ登る', () => {
  const b = bot({ boxes: [floor, B(0, 2.4, 8, 6, 4, 3.4), B(11, 3.8, -6, 2, 4, 4.8)], crates: [cart(9.3, 0, -6, 'x', 5, 9.3)] }), { p } = b;
  b.go([0, 5.69]); assert.throws(() => b.go([0, 8], null, 3), '跳んでつかまないと届かない段を、歩くだけで登れた');
  b.hoist([0, 5.69], [0, 8]); assert.ok(p.grounded && near(p.y, 2.4) && b.falls === 0, `2.4m の段に登れていない ${b.where()}`);
  b.go([0, 3]); b.go([7.5, -6]); b.go([9.3, -6]); assert.ok(near(p.y, 1.4), `台車の上に登れない ${b.where()}`);
  b.hoist([9.3, -6], [11, -6]); assert.ok(p.grounded && near(p.y, 3.8) && b.falls === 0, `台車の上から、3.8m の段に登れていない ${b.where()}`);
});

// ── ここから、見直し（2 回め）で見つかった不具合の検査 ──

group('せんぷうき箱：仲間の頭の上に置いてある間も、風が出ない', () => {
  const b = bot({ crates: [fan(0, 0, -4)] }), { w } = b, f = w.crates[0], head = { x0: 2.75, x1: 3.25, z0: -4.25, z1: -3.75, y0: 0, y1: 1.3, friend: true };   // adventure.html が w.extra に入れる、仲間の体と同じ形
  w.extra = [head]; b.tick(); move(f, 3, 1.3, -4); run(b, 0.5);
  assert.ok(f.on === head && !w.winds[0].active, '仲間の頭の上に置いたせんぷうき箱から、風が出ている（仲間の背の高さだけ、高い段に届いてしまう）');
});

group('動く床：乗っている人も荷物も、動かない箱の中へは運ばれない（上へも、横へも）', () => {
  const slab = B(4.6, 2.3, 0, 3, 6, 0.3), base = B(0, -1, 0, 24, 24, 1);             // リフト（x 0〜3）のすぐ東に、動かないひさし（x 3.1〜6.1、高さ 2.0〜2.3）
  const b = bot({ boxes: [base, slab], movers: [{ b: B(1.5, 0, 0, 3, 3, 0.5, 3), to: [0, 4, 0], mode: 'ride', speed: 1 }], crates: [cell(3.1, 0, 1)], cps: [CP(-8, -1, 0)] }), { p, w } = b, c = w.crates[0];
  b.place(1.5, 0, 0); run(b, 0.3); b.place(3.1, w.movers[0].box.y1, -1);            // 動き出してから、床の縁（0.1m 外。頭の上は、ひさし）へ
  for (let i = 0; i < 7 * FPS; i++) {
    b.tick();
    assert.ok(w.blocked(p.x, p.z, p.y) !== slab && p.on !== slab, `上がる床に乗っている人が、動かないひさしを通りぬけた ${b.where()}`);
    assert.ok(w.blocked(c.x, c.z, c.y, c.box, 0.4, 0.8) !== slab && c.on !== slab, `上がる床に乗っている箱が、動かないひさしを通りぬけた (y=${c.y})`);
  }
  assert.equal(b.falls, 0);
  const beam = B(5, 3, 0, 0.6, 6, 2.7);                                             // 行き来する床の 0.3m 上から始まる梁（x 4.7〜5.3）。人は通れない
  const t = bot({ boxes: [base, beam], movers: [{ b: B(0, 0, 0, 2, 2, 0.5, 3), to: [10, 0, 0], mode: 'always', period: 6000 }], crates: [cell(0, 0, 0)], cps: [CP(-8, -1, -8)] }), k = t.w.crates[0];
  for (let i = 0; i < 6 * FPS; i++) { t.tick(); assert.ok(t.w.blocked(k.x, k.z, k.y, k.box, 0.4, 0.8) !== beam && k.x < 5, `動く床に乗っている箱が、梁を通りぬけて運ばれた (x=${k.x})`); }
});

group('重い箱・レバー：つかめる距離より遠くへ離れると、手が離れる', () => {
  const b = bot({ boxes: [B(-5, 0, 0, 6, 6, 1), B(5, 0, 6, 30, 4, 1)], crates: [lever(-2.3, 0, 0.6, 'z')], cps: [CP(-5, 0, -2)],
    movers: [{ b: B(0, 0, 0, 3, 3, 0.5, 3), to: [8, 0, 0], mode: 'ride', speed: 1 }] }), { p, w } = b, knob = w.crates[0];   // 岸のつまみを、トロッコの上からつかむ
  b.place(-1.1, 0, 0.6); p.ry = -Math.PI / 2; b.tick(); assert.equal(p.grabStart(), knob);
  hold(b, 'トロッコに運ばれて、つまみから手が離れる', 0, 0, () => !p.carry, 2);
  assert.ok(!p.grab && Math.hypot(knob.x - p.x, knob.z - p.z) < 1.5, `つまみから離れすぎるまで、手が離れない ${b.where()}`);
  run(b, 0.5, 0, 1); assert.equal(knob.z, 0.6, '遠くから、つまみを動かせた');
});

group('でんちとソケット：となり合うソケットの境目に置いた 1 個は、1 個ぶんにしか数えない', () => {
  const b = bot({ plates: [socket(0, 0, 0), socket(1.6, 0, 0)], crates: [cell(0.8, 0, 0)], movers: [{ b: B(0, 0, 8, 3, 3, 0.5, 3), to: [0, 4, 0], mode: 'hold', on: [0, 1], need: 2 }], cps: [CP(-8, 0, -8)] }), { w } = b;
  for (let i = 0; i < 3 * FPS; i++) { b.tick(); assert.ok(w.plates[0].load + w.plates[1].load === 1 && w.movers[0].f === 0, 'でんち 1 個で、ソケット 2 つが押された（2 個いる錠が開く）'); }
});

group('あみ：真下や中からは、つかまない（面の前へ寄るときに、間の壁を飛びこえない）', () => {
  const b = bot({ boxes: [floor, net(B(0, 5, 0, 6, 6, 3.4)), B(1, 1.5, 0, 0.2, 6, 1.5)] }), { p } = b;   // 宙に浮いたあみ（下の端は 1.6m）の下に、高さ 1.5m の柵（x 0.9〜1.1）
  b.place(0.5, 0, 0); p.ry = Math.PI / 2; p.jump(); b.tick(); p.grabStart();
  for (let i = 0; i < FPS; i++) { const x = p.x; b.tick(); assert.ok(Math.abs(p.x - x) < 0.7 && p.x < 0.9, `あみをつかんだとたんに、柵の向こうへ飛んだ (x ${x} → ${p.x})`); }
});

group('軽い箱：うすい壁にくっついて置いても、壁の向こうには置かれない', () => {
  const b = bot({ boxes: [floor, B(0, 3, 1, 8, 0.2, 3)], crates: [{ x: 0, y: 0, z: -2, s: 0.8 }] }), { p, w } = b, c = w.crates[0];   // 壁は z 0.9〜1.1
  b.grab(0); b.place(0, 0, 0.584); p.ry = 0; b.tick(); p.grabEnd(); run(b, 0.5);    // 毎秒 60 コマで壁へ歩きつづけると、ここで止まる
  assert.ok(c.z < 0.5 && c.y === 0, `壁の向こうに置かれた (z=${c.z})`);
});

group('乗ると動く床・てんびん：となりの岸に立っている人は、乗っていない扱い。遅れて見える仲間は、乗っている扱い', () => {
  const west = B(-4, 0, 0, 8, 8, 1), east = B(15, 0, 0, 8, 8, 1), tram = { b: B(1.5, 0, 0, 3, 3, 0.5, 3), to: [8, 0, 0], mode: 'ride' };   // 行き先では、床は x 8〜11。東の岸は x 11〜
  let b = bot({ boxes: [west, east], movers: [tram], cps: [CP(-6.5, 0, 3)] }), { w } = b; const t = w.movers[0];
  b.friend = [1.5, 0, 0, 1]; b.wait('仲間を乗せて、行き先に着く', () => t.f === 1, 6);
  assert.ok(near(b.friend[0], 9.5), `いることにした仲間が、床と一緒に運ばれていない (x=${b.friend[0]})`);
  b.friend = [11.3, 0, 0, 1]; b.wait('仲間が岸へ降りて、床のすぐそば（0.3m）に立ち止まると、床は帰る（あとから入った端末と、同じ位置になる）', () => t.f === 0, 8);

  const H = 2.95, panA = { b: B(1, 0.05, 0, 1.6, 3, 0.4, 3), to: [0, H, 0], mode: 'scale', pair: 'q', side: 'A' }, panB = { b: B(-3.2, 3, 0, 1.6, 3, 0.4, 3), to: [0, -H, 0], mode: 'scale', pair: 'q', side: 'B' };
  b = bot({ boxes: [floor, B(-7, 3, 0, 6, 8, 4), B(4.8, 3, 0, 6, 8, 0.5)], movers: [panA, panB], crates: [{ x: -3.2, y: 3, z: 0, s: 1.4, heavy: true }], cps: [CP(6, 0, 6)] }); ({ w } = b); const A = w.movers[0];
  b.friend = [1, 0.05, 0, 1]; b.wait('仲間を乗せて、A が上がる', () => A.f === 1, 6);
  b.friend = [2.05, 3, 0, 1]; b.wait('仲間が上の段へ降りて、皿のすぐそば（0.25m）に立ち止まると、皿は戻る', () => A.f === 0, 8);
  b.friend = [-3.2, 3, 0, 1]; b.place(1, 0.05, 0); b.tick();                        // B の皿（重い箱つき）に仲間が乗ったまま、一緒に下りる
  b.wait('いることにした仲間が、皿に乗ったまま下りる', () => A.f === 1 && near(b.friend[1], 0.05), 6);

  // 2 人ぶんのリフト（上下の速さは、決まりの上限の毎秒 1m）。仲間の体は、0.6 秒遅れて上がってくるように見える
  b = bot({ movers: [{ b: B(0, 0.3, 5, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'ride', need: 2, speed: 1 }] }); ({ w } = b); const l = w.movers[0], tops = [];
  b.place(-0.5, 0.3, 5);
  for (let i = 0; l.f < 1; i++) {
    assert.ok(i < 6 * FPS && !l.fall, `2 人で乗っているのに、リフトが途中で下がった (f=${l.f})`);
    tops.push(l.box.y1); b.friend = [0.5, tops[Math.max(0, i - Math.round(0.6 * FPS))], 5, 1]; b.tick();
  }
  b = bot({ movers: [{ b: B(0, 0.3, 5, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'ride', need: 2, speed: 1 }] });   // いることにした仲間を、置いたままにしても、リフトと一緒に上がる
  b.place(-0.5, 0.3, 5); b.friend = [0.5, 0.3, 5, 1]; b.wait('仲間と 2 人で、リフトが上がりきる', () => b.w.movers[0].f === 1, 5);
});

group('レールの箱：足元の床（c.on）を持つ。ほかの箱と同じ決まりで、置き場所を仲間へ知らせられる', () => {
  const b = bot({ crates: [lever(4, 0, 4.5, 'x')] }), knob = b.w.crates[0];
  b.place(1.5, 0, 4.5); b.push(0, [3.1, 4.5], 1, 0);
  assert.ok(knob.moved && !knob.held && knob.on === floor && knob.x > 5.5, `動かしたレールの箱に、足元の床がない (on=${knob.on})`);
});

group('いることにした仲間（b.friend・b.friendGrip）：ハンドルを回せる', () => {
  const b = bot({ movers: [{ b: B(6, 0.3, -5, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'crank', handles: [0], up: 3 }], handles: [{ x: 3.4, y: 0, z: -5 }] }), { p, w } = b;
  b.place(6, 0.3, -5); b.friend = [2.6, 0, -5, 1]; b.friendGrip = 0;
  b.wait('仲間が地面のハンドルを回して、リフトが上がる', () => w.movers[0].f === 1 && near(p.y, 3.3), 4);
  b.friendGrip = null; run(b, 1); assert.ok(w.movers[0].rel, '仲間が放しても、放した扱いにならない');
});

group('めり込みからの脱出：となり合う 2 つの箱の境目に重なっても、歩いて出られる', () => {
  const wall = B(0, 3, 5, 4, 2, 3), panel = B(0, 3, 3.9, 2, 0.2, 3);                // 壁（z 4〜6）の南の面に付けた、うすい板（x -1〜1、z 3.8〜4）
  const b = bot({ boxes: [floor, panel, wall] }), { p, w } = b;
  b.place(1.2, 0, 3.95);                                                           // 板の東の端のすぐ横：板にも壁にも重なっている
  assert.ok(w.blocked(p.x, p.z, p.y) === panel && w.blocked(p.x, p.z, p.y, panel) === wall, '検査の前提：2 つの箱に重なっている');
  run(b, 0.5, 0, 1); assert.ok(p.z <= 3.95 + 1e-9, `壁の奥へ進めてしまう (z=${p.z})`);
  run(b, 1, 0, -1); assert.ok(p.z < 3.4 && !w.blocked(p.x, p.z, p.y), `2 つの箱の境目から出られない ${b.where()}`);
});

group('重い箱：段の縁から押し落としても、段の壁に重なったままにならない（下でまた動かせる）', () => {
  const deck = B(0, 3, 9, 8, 6, 3);                                                // 高さ 3m の段（z 6〜12）。南の面が、広場に面した壁
  const b = bot({ boxes: [floor, deck], crates: [{ x: 0, y: 3, z: 7.2, s: 1.4, heavy: true, solo: true }], cps: [CP(0, 3, 10)] }), { p, w } = b, c = w.crates[0];
  b.grab(0, [0, 8.3]); hold(b, '箱を段の南の縁から押し落とす', 0, -1, () => c.y === 0 && c.on, 8); p.grabEnd();
  run(b, 0.5); assert.ok(c.z <= 6 - 0.7 + 1e-9 && !w.wall(c.x, c.z, c.y, c.box, 0.7, 1.4) && c.moved, `落とした重い箱が、段の壁に重なっている (z=${c.z})`);
  b.place(0, 0, c.z - 1.3); b.grab(0, [0, c.z - 1.2]); const z0 = c.z; run(b, 1.5, 0, -1);
  assert.ok(c.z < z0 - 0.8, `落とした重い箱を、下で動かせない (z=${c.z})`); p.grabEnd();
});

group('箱：のこぎりの上に乗ったら、元の場所へ戻る', () => {
  const b = bot({ boxes: [floor, saw(-6, 0, 0)], movers: [{ b: saw(4, 0, 0), to: [0, 0, 3], mode: 'always', period: 2000 }], crates: [cell(-4, 0, -4), { x: 4, y: 0, z: -6, s: 0.8 }] }), [c, box] = b.w.crates;
  move(c, 4, 0.6, (b.w.movers[0].box.z0 + b.w.movers[0].box.z1) / 2); move(box, -6, 0.6, 0); c.moved = false; run(b, 0.2);
  assert.deepEqual([c.x, c.y, c.z, c.moved], [-4, 0, -4, true], '行き来するのこぎりに乗ったでんちが、元の場所へ戻らない');
  assert.deepEqual([box.x, box.y, box.z], [4, 0, -6], '動かないのこぎりに乗った箱が、元の場所へ戻らない');
});

group('壁に張りついたまま跳ぶ：「つかむ」を押してから跳んでも、縁に届けばつかまる', () => {
  const ledge = B(0, 2.4, 8, 6, 4, 3.4), b = bot({ boxes: [floor, ledge] }), { p } = b;
  b.place(0, 0, 5.69); p.ry = 0; p.grabStart(); assert.ok(p.hang?.flat && !p.hang.climb, '検査の前提：届かない壁に張りついている');
  p.jump(); assert.ok(!p.hang && p.vy > 0 && p.grab, '壁に張りついていると、跳べない');
  hold(b, '押したまま前へ倒して、縁をよじ登る', 0, 1, () => p.grounded && !p.hang && near(p.y, 2.4));
  p.grabEnd();
});

group('大砲台・カタパルト：飛んでいる間は、舵が少ししかきかない（倒しつづけても、着地点は 2.1m までしかずれない）', () => {
  const land = (pad, mx, mz) => {                                                  // 台と同じ高さまで落ちてきたときの場所
    const t = bot({ kill: -40, boxes: [B(0, 0, -6, 4, 6, 1), pad], cps: [CP(0, 0, -6)] }), q = t.p;
    t.place(0, 0.1, 0); t.tick(); assert.ok(q.flung, '打ち出されていない');
    while (q.vy > 0 || q.y > 0.1) t.tick(mx, mz);
    return [q.x, q.z];
  };
  for (const pad of [() => launcher(0, 0.1, 0, [{ v: [0, 12, 15] }]), () => launcher(0, 0.1, 0, [{ v: [0, 9, 7] }]), () => cannon(0, 0.1, 0, [-6, 14, 0])]) {
    const [x0, z0] = land(pad(), 0, 0); let worst = 0;
    for (let k = 0; k < 8; k++) { const [x, z] = land(pad(), Math.sin(k * Math.PI / 4), Math.cos(k * Math.PI / 4)); worst = Math.max(worst, Math.hypot(x - x0, z - z0)); }
    assert.ok(worst < 2.3, `飛んでいる間に、スティックで ${worst.toFixed(2)}m も動けた`);
  }
  const b = bot({ boxes: [floor, cannon(0, 0.1, 0, [0, 6, 3])] }), { p } = b;       // 着地したあとは、ふつうに歩ける
  b.place(0, 0.1, 0); b.tick(); b.wait('着地', () => p.grounded, 4); assert.ok(!p.flung);
  const z0 = p.z; run(b, 2, 0, 1); assert.ok(p.z > z0 + 4, `着地したあとも、歩くのが遅い (${p.z - z0})`);
});

group('板張り：重い箱を押しつける・上に落とす・台車でぶつけると割れる。人・軽い箱・レバーでは割れない。知らせで割った板は w.smashed に入らない', () => {
  // 広場（x -6.5〜6.5）の北に戸口の板張り（z 5.7〜6.3。その先 z 10 に止めの壁）。西と東の床には、穴をふさぐ床のふた（上面 0）
  const door = planks(B(0, 3, 6, 6, 0.6, 3)), lid = planks(B(-8, 0, -6, 3, 3, 0.3)), lid2 = planks(B(8, 0, 6, 3, 3, 0.3));
  const ground = [B(0, 0, 0, 13, 24, 1), B(-10.75, 0, 0, 2.5, 24, 1), B(-8, 0, -9.75, 3, 4.5, 1), B(-8, 0, 3.75, 3, 16.5, 1),
    B(10.75, 0, 0, 2.5, 24, 1), B(8, 0, -3.75, 3, 16.5, 1), B(8, 0, 9.75, 3, 4.5, 1), B(-4.75, 3, 6, 3.5, 0.6, 3), B(0, 3, 10, 6, 0.6, 3)];
  const make = () => bot({ boxes: [...ground, door, lid, lid2], crates: [{ x: 0, y: 0, z: 2, s: 1.4, heavy: true, solo: true }, { x: 3, y: 0, z: -3, s: 0.8 },
    lever(-2.8, 0, 4, 'z'), cart(8, 0, 2, 'z', 2, 4), { x: -3, y: 0, z: -9, s: 1.4, heavy: true, solo: true }] });
  const D = 9, L = 10, L2 = 11;                                                    // 板張りの番号（boxes の中の位置）
  let b = make(), { p, w } = b;
  run(b, 0.5); assert.equal(w.broken.size, 0, 'さわってもいないのに割れた');
  // 人が押しても、通れない。軽い箱を押しつけても、ふたの上に落としても割れない。レバーのつまみを押しつけても割れない
  b.place(1, 0, 4.5); run(b, 1.5, 0, 1); assert.ok(p.z < 5.4 && !w.broken.has(D), `人が板張りを通りぬけた／割った (z=${p.z})`);
  move(w.crates[1], 1, 0, 5.25); w.fit(w.crates[1]); run(b, 0.5); move(w.crates[1], -8, 3, -6); w.fit(w.crates[1]); run(b, 1);
  assert.ok(w.broken.size === 0 && near(w.crates[1].y, 0), `軽い箱で割れた／ふたの上にのっていない (y=${w.crates[1].y})`);
  b.place(-2.8, 0, 2); b.push(2, [-2.8, 3.15], 0, 1); assert.ok(w.crates[2].z > 5.3 && !w.broken.has(D), `レバーのつまみで割れた／板まで届いていない (z=${w.crates[2].z})`);
  // 重い箱を北へ押しつけると割れ、そのまま戸口を通れる。w.smashed に 1 回だけ入る
  b.place(2, 0, 0); b.push(0, [0, 0.8], 0, 1); assert.ok(w.broken.has(D) && w.smashed.join() === String(D), `重い箱を押しつけても割れない (z=${w.crates[0].z}) ${w.smashed}`);
  assert.ok(!w.list.includes(door), '割れた板張りに、まだ当たりがある');
  b.go([1.5, 5]); b.go([1.5, 8]); assert.ok(p.z > 7.5, `割れた戸口を通れない ${b.where()}`);
  // 台車をレールの端までころがすと、ふたが割れる。ふたに立っていた仲間の体は落ちる（もう、そこに足場はない）
  b.place(8, 0, -0.5); b.push(3, [8, 0.8], 0, 1); assert.ok(w.broken.has(L2), `台車をぶつけても、ふたが割れない (z=${w.crates[3].z})`);
  assert.ok(w.floorY(8, 6, 0) < -90, '割れたふたの上に、まだ足場がある');
  // 重い箱を上から落とすと、ふたが割れて、箱は穴の下へ落ち、元の場所へ戻る
  move(w.crates[1], 3, 0, -3); w.fit(w.crates[1]); move(w.crates[4], -8, 4, -6); w.fit(w.crates[4]);   // ふたの上の軽い箱はどけておく（重い箱が、その上にのってしまう）
  b.wait('落とした重い箱で、ふたが割れる', () => w.broken.has(L), 2);
  b.wait('箱が穴から落ちて、元の場所へ戻る', () => near(w.crates[4].x, -3) && near(w.crates[4].y, 0), 6);
  assert.deepEqual(w.smashed, [D, L2, L]);
  // 部屋の知らせで割る：w.smash は w.smashed に入れない。新しい世界（やり直し）では、割れていない
  b = make(); b.w.smash(D); b.tick();
  assert.ok(b.w.broken.has(D) && !b.w.smashed.length && !b.w.list.includes(door), '知らせで割った板張りが、割れていない／w.smashed に入った');
  assert.equal(make().w.broken.size, 0, '前の世界で割った板が、新しい世界でも割れている');
});

group('ステージの点検（lint）：正しいステージは通し、わざと入れたまちがいは 1 つずつ見つける', () => {
  const plainBox = B(26, 0.1, 2, 2, 2, 0.3), spare = Array.from({ length: 200 }, (_, i) => B(100 + 3 * i, 0, 100, 2, 2, 1));
  const check = edit => {
    const st = { name: '点検の検査', kill: -12, goal: { x: 0, y: 0, z: -9 }, cps: [CP(0, 0, 0, 'a'), CP(24, 0, 0, 'b')],
      boxes: [floor, B(24, 0, 0, 6, 6, 1), cannon(26, 0.1, 2, [-15, 12, 0]), net(B(-9, 5, 9, 6, 6, 6)), launcher(9, 0.1, 9, [{ on: [0], v: [0, 9, -7] }])],   // 広場・東の島・島の大砲（広場へ飛ぶ）・あみの台
      plates: [socket(-4, 0, 5), socket(0, 0, 5), railEnd(2, 'min'), railEnd(2, 'max')],
      handles: [{ x: 5, y: 0, z: -9 }, { x: 8.5, y: 0.3, z: -9, ride: 2 }],
      movers: [{ b: B(13.5, 0, 0, 3, 3, 0.5, 3), to: [6, 0, 0], mode: 'ride' },                     // 広場から島へのトロッコ（帰り道は、島の大砲）
        { b: B(-4.5, 5, 9, 3, 3, 0.5, 3), to: [0, -5, 0], mode: 'ride', speed: 1 },                 // あみの台から地面へ下りるリフト（帰り道は、あみ）
        { b: B(7.5, 0.3, -9, 3, 3, 0.3, 3), to: [0, 3, 0], mode: 'crank', handles: [0, 1] },
        { b: B(2, 0, 9, 3, 1, 0.5, 4), to: [0, 2, 0], mode: 'hold', on: [0, 1], need: 1 }],
      crates: [cell(-4, 0, -3), cell(0, 0, -3), lever(4, 0, -3, 'x')] };
    edit?.(st); return lint(st);
  };
  assert.deepEqual(check(), [], '正しいステージで、まちがいが見つかった');
  for (const [word, edit] of [
    ['200 個まで', st => st.boxes.push(...spare)],
    ['ない信号 9', st => { st.movers[3].on = [0, 9]; }],
    ['ない信号 7', st => { st.boxes[4].launch.aims[0].on = [7]; }],
    ['ない信号 5', st => { st.objective = { label: 'でんち', on: [0, 5], need: 1 }; }],
    ['ないハンドル 4', st => { st.movers[2].handles = [0, 4]; }],
    ['ハンドルがない', st => { st.movers[2].handles = []; }],
    ['ない動く床 8', st => { st.handles[1].ride = 8; }],
    ['レールの端', st => { st.plates[2] = railEnd(0, 'min'); }],
    ['真下に、床がない', st => { st.crates[0].y = 2; }],
    ['外に置いてある', st => { st.crates[2].x = 3; }],
    ['ソケットを 2 個', st => { st.crates[1] = { x: 0, y: 0, z: -3, s: 0.8 }; }],
    ['真上', st => st.boxes.push(B(1.2, 9, 0, 1, 1, 1))],                             // 地点のまん中から 0.7m ずれた箱と、0.7m 手前まで来る動く床（3m 四方に入る）
    ['真上', st => st.movers.push({ b: B(8, 4, 0, 3, 3, 0.5, 3), to: [-5.8, 0, 0], mode: 'always', period: 4000 })],
    ['のこぎり', st => st.movers.push({ b: saw(5, 0, 0), to: [-2.5, 0, 0], mode: 'always', period: 2000 })],
    ['6m より近い', st => st.cps.push(CP(4, 0, 4, 'c'))],
    ['毎秒 1m', st => { st.movers[1].speed = 2; }],
    ['up と down', st => { st.movers[2].down = 0; }],
    ['2 枚で 1 組', st => st.movers.push({ b: B(0, 0.05, -6, 1.6, 3, 0.4, 3), to: [0, 2, 0], mode: 'scale', pair: 'z', side: 'A' })],   // 相手の皿がない
    ['2 枚で 1 組', st => st.movers.push(seesaw(B(0, 0.05, -6, 3, 3, 0.4), B(4, 1.1, -6, 3, 3, 0.4), 1.05, [0, 9, 7], 'y')[0])],      // はねシーソーの片方だけ
    ['2m より近い', st => { st.plates.push(WP(9, 0, 6.2, 2)); st.boxes[4].launch.aims[0].on = [4]; }],   // 台（z 7.8〜）の 0.4m 手前に、それを動かすおもさ板
    ['kill（-12）より下', st => st.movers.push({ b: B(0, -6, 15, 3, 6, 1, 3), to: [0, 6, 0], mode: 'hold', on: [0] })],   // 6m 下に止めた、かぎの橋（落とした箱が、上に残る）
    ['帰る道がない', st => { st.boxes[2] = plainBox; }],                              // 島の大砲を、ただの箱にする
    ['帰る道がない', st => { st.boxes[3] = B(-9, 5, 9, 6, 6, 6); }],                 // あみを、ただの壁にする
    ['割れる重い箱', st => st.boxes.push(planks(B(-4, 3, -6, 2, 0.6, 3)))],          // 板張りだけあって、重い箱がない（レバーのつまみでは割れない）
    ['はじめから重い箱にふれている', st => { st.boxes.push(planks(B(-4, 3, -6, 2, 0.6, 3))); st.crates.push({ x: -4, y: 0, z: -7, s: 1.4, heavy: true }); }],
  ]) { const found = check(edit); assert.ok(found.length === 1 && found[0].includes(word), `「${word}」だけを見つけるはずが：${JSON.stringify(found)}`); }
  assert.deepEqual(check(st => st.movers.push({ b: B(0, -13, 15, 3, 6, 1, 3), to: [0, 13, 0], mode: 'hold', on: [0] })), [], 'kill より下に止めた橋が、まちがいと言われた');
  // 大砲がなくても帰り道になるもの：島を出発点にする 2 台めのトロッコ／行き来する床
  for (const back of [{ b: B(19.5, 0, 4, 3, 3, 0.5, 3), to: [-6, 0, 0], mode: 'ride' }, { b: B(13.5, 0, -4, 3, 3, 0.5, 3), to: [6, 0, 0], mode: 'always', period: 4000 }])
    assert.deepEqual(check(st => { st.boxes[2] = plainBox; st.movers.push(back); }), [], '帰り道があるのに、ないと言われた');
});

group('ポイントつき台車：分かれ目で、レバーどおりに本線を通りすぎるか支線へ入る。支線の端・本線の端の信号は、そのレールにいる間だけ。どのレールかは場所とレバーだけで決まる', () => {
  // 広場の南にレバー（x -6〜-4.4）。台車の本線は z 0 の x -9〜9、分かれ目は x 0、支線は z 0〜8
  const make = () => bot({ crates: [lever(-6, 0, -8, 'x'), cart(-8, 0, 0, 'x', -9, 9, { at: 0, to: 8, on: [0] })], plates: [railEnd(0, 'max'), railEnd(1, 'fork'), railEnd(1, 'max')] });
  let b = make(), { w } = b, c = w.crates[1];
  const knob = (q, at) => { const k = q.w.crates[0]; move(k, at, 0, -8); q.w.fit(k); q.tick(); };
  const sig = () => w.plates.map(p => +p.down).join('');
  // ポイントが本線なら、東へ押すと分かれ目を通りすぎて本線の端へ。本線の端の信号だけが押される
  b.place(-9.5, 0, -1.5); b.push(1, [-9.2, 0], 1, 0);
  assert.ok(c.x > 8.9 && c.rail === c.main && sig() === '001', `本線を通りすぎない／信号がちがう (x=${c.x.toFixed(2)}, ${sig()})`);
  // レバーを押しきると、西へ戻した台車は分かれ目でぴたりと止まり、支線に乗りかわる。北へ押すと支線の端の信号
  knob(b, -4.4); b.push(1, [10.2, 0], -1, 0);
  assert.ok(c.x === 0 && c.z === 0 && c.rail === c.side && sig() === '100', `分かれ目で止まらない (${c.x.toFixed(3)}, ${c.z.toFixed(3)}, ${sig()})`);
  b.go([0, -1.5]); b.push(1, [0, -1.2], 0, 1);
  assert.ok(c.z > 7.9 && c.x === 0 && sig() === '110', `支線の端まで行かない／信号がちがう (z=${c.z.toFixed(2)}, ${sig()})`);
  // レバーを戻しても、支線の台車は支線のまま。分かれ目まで押し戻すと（端の手前で止まっても）本線にもどり、東西へ押せる
  knob(b, -6); assert.ok(c.rail === c.side, 'レバーを戻したら、支線の台車が支線から外れた');
  b.push(1, [0, 9.2], 0, -1);
  assert.ok(c.z === 0 && c.rail === c.main && sig() === '000', `分かれ目で本線にもどらない (z=${c.z.toFixed(3)}, ${sig()})`);
  b.go([1.5, 1.5]); b.go([1.5, 0.3]); b.push(1, [1.2, 0], -1, 0); assert.ok(c.x < -8.9, `本線にもどった台車を、西へ押せない (x=${c.x.toFixed(2)})`);
  // ポイントが本線のままなら、分かれ目で北へは押せない
  move(c, 0, 0, 0); w.fit(c); b.place(0, 0, -1.5); b.grab(1, [0, -1.2]); for (let i = 0; i < FPS; i++) b.tick(0, 1); b.p.grabEnd();
  assert.ok(c.z === 0 && c.rail === c.main, `ポイントが本線なのに、北へ押せた (z=${c.z.toFixed(3)})`);
  // 遅い端末（1 コマに 0.06m 進む）でも、分かれ目を飛びこさない（どこから来ても、0.05m 以内に入るコマがある）
  for (let k = 0; k < 6; k++) for (const dir of [1, -1]) {
    const q = make(), d = q.w.crates[1]; knob(q, -4.4); move(d, -dir * (0.5 + k * 0.01), 0, 0); q.w.fit(d);
    for (let n = 0; n < 30 && d.rail === d.main; n++) { d.x += dir * 0.06; q.w.fit(d); q.w.step(0.05, 1000, []); }
    assert.ok(d.rail === d.side && d.x === 0, `遅い端末で、分かれ目を飛びこした (始め ${(-dir * (0.5 + k * 0.01)).toFixed(2)}, x=${d.x.toFixed(3)})`);
  }
  // あとから入った端末：部屋の知らせで台車が支線の途中に置かれれば、レバーがどちらでも支線。本線の上なら本線。分かれ目なら、レバーどおり
  for (const [at, x, z, want] of [[-6, 0, 5, 'side'], [-4.4, 0, 5, 'side'], [-4.4, 5, 0, 'main'], [-4.4, 0, 0, 'side'], [-6, 0, 0, 'main']]) {
    const q = make(), d = q.w.crates[1]; move(d, x, 0, z); q.w.fit(d); knob(q, at);
    assert.ok(d.rail === d[want] && d.x === x && d.z === z, `知らせの場所 (${x}, ${z})・レバー ${at} で、${want} にならない／場所が変わった`);
  }
  // 点検：'fork' の端は、ポイントつき台車にだけ書ける。分かれ目が本線の外なら見つける
  const st = { name: '点検の検査', kill: -12, goal: { x: 0, y: 0, z: -9 }, cps: [CP(0, 0, -5, 'a')], boxes: [floor], plates: [railEnd(0, 'max'), railEnd(1, 'fork')], movers: [],
    crates: [lever(-6, 0, -8, 'x'), cart(-8, 0, 0, 'x', -9, 9, { at: 0, to: 8, on: [0] })] };
  assert.deepEqual(lint(st), [], '正しいポイントつき台車で、まちがいが見つかった');
  assert.ok(lint({ ...st, crates: [st.crates[0], cart(-8, 0, 0, 'x', -9, 9)] }).some(t => t.includes("'fork'")), 'ポイントのない台車の fork の端を、見のがした');
  assert.ok(lint({ ...st, crates: [st.crates[0], cart(-8, 0, 0, 'x', -9, 9, { at: 10, to: 8, on: [0] })] }).some(t => t.includes('分かれ目')), '本線の外の分かれ目を、見のがした');
});

group('2 つのステージをつなぐ（adventure-join.js）：後半の座標を off だけずらし、番号に前の部分の数を足す。前半のゴールは parts[0].end に残る', () => {
  const half = name => () => ({ name, kill: -12, yaw: 1, boxes: [floor, launcher(4, 0, 4, [{ v: [0, 9, 7], on: [1] }])], plates: [P(1, 0, 1), railEnd(1, 'max')],
    movers: [{ b: B(2, 0, 2, 1, 1), to: [0, 1, 0], mode: 'crank', handles: [0] }, ...seesaw(B(5, 0, 5, 1, 1), B(6, 1, 5, 1, 1), 1, [0, 5, 0], 'q')],
    crates: [cart(-3, 0, 0, 'z', -4, 4, { at: 1, to: 3, on: [0] }), lever(-6, 0, 0, 'x')], handles: [{ x: 0, y: 0, z: 1, ride: 0 }], winds: [wind(0, 0, 2, 2, 0, 3, [0])],
    warps: [{ x: 1, y: 0, z: 1, to: [2, 0, 2] }], deco: [{ beacon: [3, 0, 3], color: '#fff' }], cps: [CP(0, 0, 0, 'はじめ'), CP(8, 0, 8, 'つぎ')], goal: { x: 9, y: 0, z: 9 },
    objective: { label: 'でんち', on: [0], need: 1 } });
  const st = join(kit, { name: 'つないだ', first: ['x', half('前')], second: ['y', half('後')], off: [100, 50], link: () => ({ boxes: [floor], cps: [CP(0, 0, 30, 'つなぎ')] }) });
  const [a, l, z] = st.parts, k = z.base;
  assert.deepEqual([a.cp, l.cp, z.cp, k.plates, k.movers, k.crates, k.boxes, k.handles], [0, 2, 3, 2, 3, 2, 3, 1]);
  assert.deepEqual(a.end, { x: 9, y: 0, z: 9 }); assert.deepEqual(st.goal, { x: 109, y: 0, z: 59 });
  assert.equal(st.cps[3].hint, '後：はじめ'); assert.equal(st.cps[2].hint, 'つなぎ'); assert.deepEqual([st.cps[3].x, st.cps[3].z], [100, 50]);
  assert.deepEqual(st.plates[3], { kind: 'rail', crate: 3, at: 'max' }); assert.equal(st.plates[2].x, 101);
  assert.deepEqual([st.movers[3].handles, st.movers[3].b.x0, st.movers[4].pair, st.movers[1].pair], [[1], 101.5, '2:q', '0:q']);
  assert.deepEqual([st.crates[2].rail, st.crates[2].fork], [{ axis: 'z', min: 46, max: 54 }, { at: 51, to: 103, on: [2] }]);
  assert.deepEqual([st.crates[3].rail.min, st.crates[3].rail.max], [94, 95.6]);
  assert.deepEqual([st.handles[1].ride, st.handles[1].x, st.winds[1].on, st.winds[1].x0], [3, 100, [2], 99]);
  assert.deepEqual([st.boxes[4].launch.aims[0].on, st.boxes[1].launch.aims[0].on], [[3], [1]]);
  assert.deepEqual([st.warps[1].to, st.deco[1].beacon, z.objective.on, st.objective.on], [[102, 0, 52], [103, 0, 53], [2], [0]]);
  assert.deepEqual(lint(st), [], 'つないだステージで、まちがいが見つかった');
  const w = makeWorld(st); assert.equal(w.movers[3].twin, undefined); assert.equal(w.movers[4].twin, w.movers[5]);   // 組は部分の中だけ（後半のシーソーは、前半のシーソーと組まない）
});

// ── 水・水門・帆のいかだ ──
const { water, raft } = kit;
group('水門：ハンドルを回す間、水面が上がる。木箱は浮かんで足場になり、上に立つ人も一緒に上下する。0.5m より深く沈んだ人はやり直し', () => {
  const shores = [B(-8, 2, 0, 8, 24, 2), B(8, 2, 0, 8, 24, 2)];                      // 西岸 x -12〜-4・東岸 x 4〜12（上面 2）。間の x -4〜4 が水路（底 0）
  const gate = water(0, 0, 8, 24, 0.3, 0, { rise: 1.6, handles: [0], up: 4, hold: 3, down: 4 });   // 水面 0.3 → 1.9
  const st = { boxes: [floor, ...shores], movers: [gate], handles: [{ x: -5, y: 2, z: -6 }], cps: [CP(-8, 2, 6)],
    crates: [{ x: 0, y: 0, z: 0, s: 1.4, heavy: true }, { x: -2, y: 0, z: 5, s: 0.8 }, fan(2, 0, 5)] };
  assert.deepEqual(lint({ name: '水門', kill: -12, goal: { x: 9, y: 2, z: 9 }, plates: [], ...st }), []);
  const b = bot(st), { p, w } = b, m = w.movers[0], [heavy, light, f] = w.crates;
  assert.ok(!w.list.includes(m.box), '水に当たりがある');
  b.place(0, 1.4, 0); b.tick();                                                    // 底に置いた重い箱の上に立つ
  assert.ok(p.on === heavy.box && near(heavy.y, 0), '検査の前提：重い箱の上に立っている');
  b.friendGrip = 0; run(b, 4.2); b.friendGrip = null;                             // 仲間がハンドルを回す
  assert.ok(near(m.box.y1, 1.9), `水面が上がりきらない (${m.box.y1})`);
  assert.ok(near(heavy.y, 1.2, 0.05) && near(light.y, 1.5, 0.05) && near(f.y, 1.5, 0.05), `箱が半分沈んで浮かばない (${heavy.y}, ${light.y}, ${f.y})`);
  assert.ok(heavy.on === m.box && light.on === m.box, '浮かんだ箱の足元が水でない（部屋の知らせは、水からのずれで書く）');
  assert.ok(near(p.y, 2.6, 0.05) && b.falls === 0, `浮かぶ箱の上の人が一緒に上がらない (y=${p.y}, falls=${b.falls})`);
  assert.equal(w.winds.find(k => k.fan === f).active, false, '水に浮かぶせんぷうき箱から風が出ている');
  run(b, 3 + 4.5);                                                                  // hold 秒待ってから、down 秒で引く
  assert.ok(near(m.box.y1, 0.3) && near(heavy.y, 0) && near(p.y, 1.4, 0.05) && b.falls === 0, `水が引いても、箱と人が底へ戻らない (水面 ${m.box.y1}, 箱 ${heavy.y}, 人 ${p.y})`);
  assert.ok(near(f.y, 0) && w.winds.find(k => k.fan === f).active, '水が引いた底のせんぷうき箱から風が出ない');
  b.place(2.5, 0, -6); b.friendGrip = 0; run(b, 1.5); b.friendGrip = null;       // 底の通り道に立っている間に、水が上がってくる
  assert.equal(b.falls, 1, '0.5m より深い水に沈んだ人が、やり直しにならない');
  b.place(-2.5, 0, -9); run(b, 0.5);                                               // いまの水面（1.5m 上がった所から 1 秒）
  assert.equal(b.falls, 2, '深い水に入った人がやり直しにならない');
});

group('ただの水（gate なし）：動かない。落とした箱は沈んで元の場所へ戻る。深い所に入った人はやり直し、浅い所は歩ける', () => {
  const pond = water(0, 0, 8, 8, 1, 0), shallow = water(0, 8, 8, 4, 0.4, 0);
  const b = bot({ cps: [CP(-8, 1.3, -2)], boxes: [floor, B(-8, 1.3, 0, 8, 8, 1.3)], movers: [pond, shallow], crates: [{ x: -6, y: 1.3, z: 0, s: 0.8 }, { x: -6, y: 1.3, z: 2.5, s: 1.4, heavy: true }] });
  const { p, w } = b, [light, heavy] = w.crates;
  move(light, 1, 3, 0); move(heavy, -2, 3, 2); run(b, 1.5);
  assert.ok(near(light.x, -6) && near(light.y, 1.3) && near(heavy.x, -6) && near(heavy.z, 2.5), `水に落ちた箱が元の場所へ戻らない (${light.x}, ${light.y} / ${heavy.x}, ${heavy.z})`);
  b.place(0, 0, 8); run(b, 1, 1, 0); assert.equal(b.falls, 0, '0.4m の浅い水で、やり直しになった');
  b.place(-3.5, 0, 0); run(b, 0.5); assert.equal(b.falls, 1, '1m の深い水で、やり直しにならない');
});

group('帆のいかだ：だれかが乗っている間、せんぷうき箱の反対がわへ進み、岸か水の端で止まる。だれも乗らないまま 8 秒で元の場所へ（せんぷうき箱も）', () => {
  const pond = water(0, 0, 16, 8, 1, 0);                                            // x -8〜8・z -4〜4、水面 1
  const st = { boxes: [floor, B(-10, 1.3, 0, 4, 24, 1.3), B(10, 1.3, 0, 4, 24, 1.3)], movers: [pond, raft(pond, -6, 0)], crates: [fan(-10, 1.3, 3), { x: -10, y: 1.3, z: -9, s: 0.8 }], cps: [CP(-10, 1.3, -6)] };
  assert.deepEqual(lint({ name: 'いかだ', kill: -12, goal: { x: 10, y: 1.3, z: 9 }, plates: [], ...st }), []);
  assert.ok(lint({ name: 'いかだ', kill: -12, goal: { x: 10, y: 1.3, z: 9 }, plates: [], ...st, movers: [pond, raft(pond, -6, 9)] }).some(t => t.includes('の真下に、水がない')), '水の外のいかだを、見のがした');
  const b = bot(st), { p, w } = b, m = w.movers[1], [f] = w.crates;
  assert.ok(w.list.includes(m.box) && near(m.box.y1, 1.25), 'いかだの上面が水面の 0.25m 上でない');
  move(f, -7, 1.25, 0); run(b, 3);                                                 // せんぷうき箱を西の端にのせる。だれも乗っていない
  assert.ok(m.o[0] === 0 && m.dir?.[0] === 1 && f.on === m.box, `だれも乗っていないのに進む／向きがおかしい (o=${m.o}, dir=${m.dir})`);
  assert.equal(w.winds.find(k => k.fan === f).active, false, 'いかだの上のせんぷうき箱から、上へ風が出ている');
  b.place(-5.5, 1.25, 1); run(b, 10);
  assert.ok(near(m.box.x1, 8, 0.05) && near(m.o[2], 0) && !m.go, `いかだが東の水の端で止まらない (x1=${m.box.x1})`);
  assert.ok(near(p.x, -5.5 + m.o[0], 0.1) && near(f.x, -7 + m.o[0], 0.05) && b.falls === 0, `乗っている人や箱が一緒に運ばれない (人 ${p.x}, 箱 ${f.x})`);
  move(f, m.box.x0 + 1.5, 1.25, 1.2); run(b, 0.5);                                             // 箱を北の縁へ：南へ進む
  assert.deepEqual(m.dir, [0, -1]); assert.ok(m.o[2] < -0.5, '向きが変わらない');
  run(b, 3); assert.ok(near(m.box.z0, -4, 0.05), `南の水の端で止まらない (z0=${m.box.z0})`);
  const box = w.crates[1]; move(box, m.box.x0 + 0.6, 1.25, m.box.z0 + 0.6); w.fit(box);   // ふつうの箱をのせたまま下りる
  b.go([10, -2]); assert.equal(b.falls, 0);                                       // 東岸へ下りる。8 秒たつまでは、そのまま
  while (m.idle < 7.8) b.tick();
  assert.ok(m.o[0] > 10, '8 秒たつ前に戻った');
  run(b, 1); assert.ok(m.o[0] === 0 && m.o[2] === 0 && near(f.x, -10) && near(f.z, 3), `だれも乗らないまま 8 秒で、元の場所へ戻らない (o=${m.o}, 箱 ${f.x}, ${f.z})`);
  assert.ok(box.on === m.box && near(box.x, -6.9) && near(box.z, -0.9), `のせたままの箱が、いかだと一緒に戻らない (${box.x}, ${box.z})`);
  // 2 個のせんぷうき箱を東西に置くと、打ち消しあって進まない
  const two = makeBot({ name: 'x', kill: -12, ...st, plates: [], goal: { x: 99, y: 0, z: 99 }, crates: [fan(-7, 1.25, 0), fan(-5, 1.25, 0)] });
  two.place(-6, 1.25, 1); run(two, 1); assert.ok(two.w.movers[1].dir === null && two.w.movers[1].o[0] === 0, '向かい合わせの 2 個で進んだ');
});

group('帆のいかだと水門：水が低い間は、沈んだ壁にぶつかって止まる。水を上げると、壁の上を越えて進む。水が引くと底に止まり、進まない', () => {
  const gate = water(0, 0, 16, 8, 1, 0, { rise: 1.2, handles: [0], up: 3, hold: 30, down: 3 });   // 水面 1 → 2.2
  const st = { boxes: [floor, B(-10, 2.4, 0, 4, 24, 2.4), B(10, 2.4, 0, 4, 24, 2.4), B(1, 1.5, 0, 1, 8, 1.5)], movers: [gate, raft(gate, -6, 0)],
    crates: [fan(-10, 2.4, 3)], handles: [{ x: -9, y: 2.4, z: -6 }], cps: [CP(-10, 2.4, -2)] };
  const b = bot(st), { p, w } = b, m = w.movers[1], [f] = w.crates;
  move(f, -7, 1.25, 0); b.place(-5.5, 1.25, 1); run(b, 6);
  assert.ok(near(m.box.x1, 0.5, 0.05), `沈んだ壁（上面 1.5）の手前で止まらない (x1=${m.box.x1})`);
  b.friendGrip = 0; run(b, 3.2); b.friendGrip = null;
  assert.ok(near(m.box.y1, 2.45) && near(p.y, 2.45, 0.05) && b.falls === 0, `いかだが水面と一緒に上がらない (${m.box.y1}, 人 ${p.y})`);
  run(b, 5); assert.ok(near(m.box.x1, 8, 0.05), `水を上げても、壁を越えない (x1=${m.box.x1})`);
  m.o[0] = 6.5; w.movers[0].rel = { f: 1, t: b.now - 31000 }; run(b, 4);        // 壁の真上で水を引く
  assert.ok(near(m.box.y0, 1.5) && !m.go, `水が引いたいかだが、壁の上に止まらない (y0=${m.box.y0})`);
});

group('水門といかだの部屋の知らせ：あとから入った端末も、水の知らせ（w.release）・箱の知らせ（水やいかだからのずれ）・いかだの場所で、同じ形にそろう', () => {
  const gate = water(0, 0, 8, 24, 0.3, 0, { rise: 1.6, handles: [0], up: 4, hold: 20, down: 4 }), pond = water(0, 20, 16, 8, 1, 0);
  const st = { name: 'x', kill: -12, goal: { x: 99, y: 0, z: 99 }, plates: [], cps: [CP(-8, 2, 6)], boxes: [floor, B(-8, 2, 0, 8, 24, 2), B(10, 1.3, 20, 4, 8, 1.3)],
    movers: [gate, pond, raft(pond, -6, 20)], handles: [{ x: -5, y: 2, z: -6 }], crates: [{ x: 0, y: 0, z: 0, s: 1.4, heavy: true }, fan(-7, 1.25, 20)] };
  let now = 0;
  // 1 コマずつ進める。aboard なら、いかだの上にだれかが立っている（いかだと一緒に動く）
  const tick = (w, n, grips = [], aboard = true) => { for (let i = 0; i < n * FPS; i++) { const o = w.movers[2].o; now += 1000 / FPS; w.step(1 / FPS, now, aboard ? [[-5.5 + o[0], 1.25 + o[1], 21 + o[2], 1]] : [], grips); } };
  const a = makeWorld(st);
  tick(a, 2.5, [0]); a.release(0, { f: a.movers[0].f, t: now }); tick(a, 4); tick(a, 0.2, [], false);   // 2.5 秒回して放す。いかだは、乗った人と東へ 4 秒進み、下りると止まる
  const rec = c => ({ p: [c.x - c.on.m.o[0], c.y - c.on.m.o[1], c.z - c.on.m.o[2]], m: a.movers.indexOf(c.on.m) });   // ページの箱の知らせ（床からのずれと、床の番号）
  const r = a.movers[2], cs = a.crates.map(rec), raftAt = [r.o[0], r.o[2]];   // いかだの知らせ（止まったときに書く）
  assert.ok(a.crates[0].on === a.movers[0].box && a.crates[1].on === r.box && raftAt[0] > 5 && !r.go, '検査の前提：箱が水といかだの上にあり、いかだが進んで止まった');
  const b = makeWorld(st);                                                         // あとから入った端末：知らせを読む
  b.release(0, a.movers[0].last); b.movers[2].o[0] = raftAt[0]; b.movers[2].o[2] = raftAt[1];
  cs.forEach((d, i) => { const c = b.crates[i], o = b.movers[d.m].o; [c.x, c.y, c.z] = d.p.map((v, k) => v + o[k]); b.fit(c); });
  const t0 = now; tick(b, 0.5, [], false); now = t0; tick(a, 0.5, [], false);
  const same = () => {
    assert.ok(near(a.movers[0].f, b.movers[0].f, 1e-9), `水面がそろわない (${a.movers[0].f}, ${b.movers[0].f})`);
    for (const i of [0, 1]) assert.ok(['x', 'y', 'z'].every(k => near(a.crates[i][k], b.crates[i][k], 0.01)), `箱 ${i} がそろわない (${a.crates[i].x}, ${a.crates[i].y} / ${b.crates[i].x}, ${b.crates[i].y})`);
    assert.ok(near(a.movers[2].o[0], b.movers[2].o[0], 0.01), `いかだがそろわない (${a.movers[2].o[0]}, ${b.movers[2].o[0]})`);
  };
  same();
  const t1 = now; tick(b, 1); now = t1; tick(a, 1); same();                        // また乗ると、どちらの端末でも同じだけ進む
  assert.ok(a.movers[2].o[0] > raftAt[0] + 1, 'また乗っても進まない');
  a.step(0, now, [], []); assert.ok(a.movers.every(m => m.o.every(Number.isFinite)), '0 秒のコマで、水やいかだの位置が数でなくなった');   // ページの最初のコマは dt が 0 になりうる
});

// ── クレーン・鉄球 ──
const { crane, ironball } = kit;
// クレーンの検査用：レバー 0（x）・1（z）・2（上げ下げ）を広場の西に置き、フックは x -4〜8、z 2〜9.5、底の高さ 4（上）〜1（下）
const craneStage = more => ({ boxes: [floor], cps: [CP(0, 0, -9)], cranes: [crane([0, -4, 8], [1, 2, 9.5], [2, 4, 1])],
  crates: [lever(-9, 0, -4, 'x'), lever(-9, 0, -6, 'x'), lever(-9, 0, -8, 'x'), { x: -4, y: 0, z: 2, s: 1, heavy: true }], ...more });
// レバー i を、フックが行き先の t（0〜1）に着く所へ倒したことにする（仲間が倒した・部屋の知らせで寄せた）。上げ下げは t: 1 で下の端、open で開く所まで
const leverTo = (w, i, t, open) => { const c = w.crates[i], r = c.rail, f = open ? 0.95 : 0.05 + t * (i === 2 ? 0.8 : 0.9); c.x = r.min + f * (r.max - r.min); w.fit(c); };

group('クレーン：レバーでフックを動かす。下の端で開き、戻しはじめに閉じて真下の箱を吊る。吊った箱は壁の手前で放し、重い箱なら板張りを割る', () => {
  const wall = B(6, 4, 5, 1, 4, 4), door = planks(B(-6, 3, 10, 4, 0.6, 3));
  const b = bot(craneStage({ boxes: [floor, wall, door], crates: [...craneStage().crates, cell(0, 0, 5)] })), { w, p } = b, k = w.cranes[0], box = w.crates[3], light = w.crates[4];
  assert.deepEqual([k.x, k.y, k.z, !!k.open], [-4, 4, 2, false]);
  // 1 人で：上げ下げのレバーを押しきると、フックが下りて開く。押し戻しはじめると閉じて、真下の重い箱を吊る
  b.push(2, [-9.9, -8], 1, 0); p.grabEnd();
  b.wait('フックが下りて開く', () => k.open, 3);
  assert.ok(near(k.y, 1) && box.hook == null, `下りきらない (y=${k.y})`);
  b.push(2, [-6.6, -8], -1, 0); p.grabEnd();
  assert.equal(box.hook, 0, '閉じたのに、真下の箱を吊らない');
  b.wait('箱が上がる', () => near(box.y, 3) && near(k.y, 4), 3);
  assert.ok(near(k.x, -4) && near(k.z, 2), '押し戻したレバーの端の手前で止まっても、フックが端まで行かない');
  // 吊った重い箱を、板張りの戸口へ運ぶと割れる（板張りの中へは運ぶ）
  leverTo(w, 1, 1); b.wait('板張りが割れる', () => w.broken.has(2), 5);
  assert.equal(box.hook, 0, '板張りに当たって、箱を放した');
  b.wait('フックが奥に着く', () => near(k.z, 9.5), 3);
  // 壁へ向かうと、壁の手前で放す（壁の中へは運ばない）。放した箱は下へ落ち、着いた場所を知らせる
  leverTo(w, 1, 0.4); b.wait('フックが z 5 に戻る', () => near(k.z, 5), 3); box.moved = false;
  leverTo(w, 0, 1); b.wait('箱を放す', () => box.hook == null, 5);
  b.wait('箱が床に着く', () => box.on === floor, 3);
  assert.ok(box.x <= 5.5 - 0.5 + 1e-6 && !w.wall(box.x, box.z, box.y, box.box, 0.5, 1) && box.moved, `壁の中へ運んだ (x=${box.x})`);
  b.wait('フックは壁の上を通って東の端へ', () => near(k.x, 8), 3);
  // 軽い箱（0.8m）も吊れる（上面がフックの底の 0.7m 下まで）。開くと放して落ちる。そのまま閉じると、また吊る（残すなら、開いたまま横へずらす）
  leverTo(w, 0, 4 / 12); b.wait('でんちの上へ', () => near(k.x, 0), 5);
  leverTo(w, 2, 1, true); b.wait('開く', () => k.open, 3);
  leverTo(w, 2, 0); b.tick(); assert.equal(light.hook, 0, '軽い箱を吊らない');
  b.wait('上がる', () => near(k.y, 4), 3); assert.ok(near(light.y, 4 - 0.8));
  leverTo(w, 2, 1, true); b.wait('開いて放す', () => light.hook == null && light.on === floor, 3);
  leverTo(w, 2, 0.9); b.tick(); assert.equal(light.hook, 0, '開いたあと閉じても、真下の箱を吊らない');
  leverTo(w, 2, 1, true); b.wait('開く', () => k.open && light.on === floor, 3);
  leverTo(w, 0, 6 / 12); b.wait('横へずらす', () => near(k.x, 2), 3);
  leverTo(w, 2, 0); b.wait('上がる', () => near(k.y, 4), 3);
  assert.ok(light.hook == null && near(light.x, 0) && light.y === 0, '横へずらしてから閉じたのに、箱を吊った');
  // 人が手に取った軽い箱は、フックから外れる
  leverTo(w, 0, 4 / 12); leverTo(w, 2, 1, true); b.wait('でんちの上で開く', () => k.open && near(k.x, 0), 5);
  leverTo(w, 2, 0.85); b.tick(); assert.equal(light.hook, 0);
  b.place(0, 0, 3.7); b.face(0, 5); assert.equal(p.grabStart(), light); b.tick(); assert.equal(light.hook, null, '手に取った箱が、フックについたまま');
  p.grabEnd(); b.tick(); assert.equal(b.falls, 0);
});

group('クレーン：フックにぶら下がる・上に乗ると一緒に運ばれる。フックが壁の向こうへ行くと手が離れて落ちる', () => {
  const wall = B(6, 4, 5, 1, 4, 4);
  const b = bot(craneStage({ boxes: [floor, wall], crates: craneStage().crates.slice(0, 3) })), { w, p } = b, k = w.cranes[0];
  leverTo(w, 0, 4 / 12); leverTo(w, 1, 0.4); leverTo(w, 2, 1, true); b.wait('フックが (0, 5) で下りる', () => k.open && near(k.x, 0) && near(k.z, 5), 6);
  b.place(-0.75, 0, 5); b.face(0, 5); p.grabStart();
  assert.equal(p.hang?.b, k.box, '下りたフック（上面 1.5m）に、立ったままつかまれない');
  leverTo(w, 2, 0); run(b, 1.5);
  assert.ok(p.hang?.b === k.box && near(k.y, 4) && near(p.y, 3, 0.05), `ぶら下がった人が、フックと一緒に上がらない (y=${p.y})`);
  leverTo(w, 0, 1); b.wait('壁の手前でフックから手が離れる', () => p.hang?.b !== k.box, 4);
  b.wait('「つかむ」を押したままなら、目の前の壁の縁につかまる', () => p.hang?.b === wall, 1);
  p.grabEnd(); b.wait('床に下りる', () => p.grounded, 3);
  assert.ok(p.x < 5.5 - 0.3 + 1e-6 && p.y === 0 && b.falls === 0, `壁を通りぬけた・落ちた (x=${p.x}, y=${p.y})`);
  // つかまって前へ倒すと、フックの上に乗れる。乗った人も運ばれる
  leverTo(w, 0, 4 / 12); leverTo(w, 2, 1, true); b.wait('フックが戻って下りる', () => k.open && near(k.x, 0), 6);
  b.place(-0.75, 0, 5); b.face(0, 5); p.grabStart(); hold(b, 'フックの上に乗る', 1, 0, () => p.grounded && p.on === k.box, 3); p.grabEnd();
  leverTo(w, 2, 0); leverTo(w, 1, 0); run(b, 2);
  assert.ok(p.on === k.box && near(p.y, 4.5, 0.05) && near(p.z, 2, 0.2), `乗った人が、フックと一緒に運ばれない (${b.where()})`);
});

group('クレーン：あとから入った端末は、レバーと「吊った」知らせ（k）だけで同じになる。レバーを追う間に箱を拾わない。遅れた知らせは、開いたフックが放す', () => {
  const st = { ...craneStage({ crates: [...craneStage().crates, { x: 0, y: 0, z: 2, s: 1, heavy: true }] }), name: '検査', kill: -12, plates: [], movers: [], goal: { x: 99, y: 0, z: 99 } };
  const a = makeWorld(st), dt = 1 / FPS, steps = (w, s) => { for (let i = 0; i < s * FPS; i++) w.step(dt, i * 1000 * dt, []); };
  leverTo(a, 2, 1, true); steps(a, 2); leverTo(a, 2, 0); steps(a, 0.1);
  assert.equal(a.crates[3].hook, 0);
  leverTo(a, 0, 1); leverTo(a, 2, 0.9); steps(a, 4);                                 // 箱を吊ったまま、フックを東の端の低い所へ（フックの通り道に、もう 1 つの箱がある）
  const late = makeWorld(st), net = [0, 1, 2].map(i => a.crates[i].x);
  late.crates[3].hook = 0;                                                          // 部屋の知らせ：箱 3 は、クレーン 0 に吊られている
  for (let i = 0; i < 6 * FPS; i++) {                                               // レバーは、知らされた場所へなめらかに寄せる（ページの c.net と同じ）
    for (const j of [0, 1, 2]) { const c = late.crates[j]; c.x += (net[j] - c.x) * (1 - Math.exp(-dt * 14)); late.fit(c); }
    late.step(dt, i * 1000 * dt, []); a.step(dt, i * 1000 * dt, []);
    assert.ok(late.crates[4].hook == null, 'あとから入った端末が、レバーを追う間に箱を拾った');
  }
  for (const k of ['x', 'y', 'z']) { assert.ok(near(late.cranes[0][k], a.cranes[0][k], 0.01), `フックの場所がちがう (${k})`); assert.ok(near(late.crates[3][k], a.crates[3][k], 0.01), `吊った箱の場所がちがう (${k})`); }
  assert.ok(near(late.crates[4].x, 0) && late.crates[4].y === 0, '通り道の箱が動いた');
  // 開いているフックに「吊った」知らせが遅れて届いても、すぐ放して床に落とす
  leverTo(late, 2, 1, true); steps(late, 2); late.crates[3].hook = 0; steps(late, 2);
  assert.ok(late.crates[3].hook == null && late.crates[3].y === 0, '開いたフックが、遅れた知らせの箱を吊ったまま');
  // つないだステージ：レバーの番号と x・z がずれる
  const half = () => ({ ...craneStage(), name: 'h', kill: -12, plates: [], movers: [], goal: { x: 9, y: 0, z: 9 } });
  const j = join(kit, { name: 'j', first: ['x', half], second: ['y', half], off: [100, 50], link: () => ({ boxes: [floor], cps: [CP(0, 0, 30, 'l')] }) });
  assert.deepEqual(j.cranes[1], { x: [4, 96, 108], z: [5, 52, 59.5], y: [6, 4, 1] });
  assert.deepEqual(lint(j), []);
});

group('鉄球：引いて放すとふれ、速く当たると板張りを割る。押しつけ・弱いふれでは割れず、止まる。つかんでいる間はふれない', () => {
  const door = planks(B(0.5 + 0.1 + 0.15, 3, 0, 0.3, 4, 3));                          // 玉（止まると x -0.5〜0.5）の 0.1m 東
  const make = () => bot({ boxes: [floor, door], cps: [CP(-8, 0, -8)], crates: [ironball(0, 0.3, 0, 'x', 2, 3)] });
  const pull = (b, to) => { b.grab(0, [-1.1, 0]); hold(b, `玉を ${to} まで引く`, -1, 0, () => b.w.crates[0].x <= to, 4); };
  let b = make(), { w, p } = b, c = w.crates[0];
  assert.deepEqual(lint(b.w.stage), [], '鉄球（玉の下に床がない・板張りにふれている）を、まちがいにした');
  // 押しつけても割れない（人が押す速さは毎秒 1.2m）
  b.grab(0, [-1.1, 0]); run(b, 2, 1, 0); p.grabEnd(); assert.ok(!w.broken.size && c.x > 0.05, `押しつけて割れた・押せない (x=${c.x})`);
  // 引いている間はふれない。1.4m 引いて放すと、割れる
  pull(b, -1.4); run(b, 1); const x = c.x; run(b, 1); assert.ok(near(c.x, x) && !c.v && p.carry === c, 'つかんでいる間に、ふれた');
  assert.ok(near(c.y, 0.3 + 3.5 - Math.sqrt(3.5 ** 2 - c.x ** 2), 0.01), `玉が、ふりこの高さにない (y=${c.y})`);
  p.grabEnd(); w.smashed.length = 0;
  b.wait('板張りが割れる', () => w.broken.has(1), 3);
  assert.deepEqual(w.smashed, [1]);
  b.wait('ふれが止まる', () => c.v === 0 && c.x === 0, 60); assert.ok(c.moved, '止まったのに、場所を知らせない');
  // 1m しか引かないと、板張りの手前で止まって割れない。ふれは止まる
  b = make(); ({ w, p } = b); c = w.crates[0];
  pull(b, -1); p.grabEnd(); b.wait('ふれが止まる', () => c.v === 0 && c.x === 0, 20);
  assert.equal(w.broken.size, 0, '弱いふれで割れた');
  // 仲間がつかんでいる（ページが c.grip を書く）間は、ふれない
  b = make(); ({ w, p } = b); c = w.crates[0];
  pull(b, -1.6); p.grabEnd(); b.place(-8, 0, -8);
  for (let i = 0; i < 2 * FPS; i++) { c.grip = true; b.tick(); }
  assert.ok(c.x <= -1.6 && !w.broken.size, '仲間がつかんでいるのに、ふれた');
  // 部屋の知らせで割った板張りは、w.smashed に入らない（木っ端も知らせも出さない）
  const late = makeWorld(b.w.stage); late.smash(1); late.step(1 / FPS, 0, []); assert.deepEqual(late.smashed, []);
  assert.ok(lint({ ...b.w.stage, crates: [ironball(0, 0.3, 0, 'x', 2, 2.5)] }).some(t => t.includes('鉄球')), '引ける長さが長すぎる鉄球を、見のがした');
  assert.ok(lint({ ...b.w.stage, cranes: [crane([1, -4, 4], 2, 3)], crates: [ironball(0, 0.3, 0, 'x', 2, 3), { x: 5, y: 0, z: 5, s: 1, heavy: true }] }).some(t => t.includes('クレーン 0')), 'レールの箱でないものを指すクレーンを、見のがした');
});

group('クレーン：吊った箱の上に立つ仲間は、箱と一緒に運ばれる（フックに重なっていても、押し出されない）', () => {
  const b = bot(craneStage()), { w, p } = b, k = w.cranes[0], box = w.crates[3];
  b.place(-4.3, 1, 2); run(b, 0.3); assert.equal(p.on, box.box);
  leverTo(w, 2, 1, true); run(b, 2); leverTo(w, 2, 0); run(b, 1.5);
  assert.ok(box.hook === 0 && near(p.y, 4, 0.02) && p.on === box.box, `吊った箱と一緒に上がらない (${b.where()})`);
  leverTo(w, 0, 1); run(b, 5);
  assert.ok(near(k.x, 8) && near(p.x, 7.7, 0.05) && p.on === box.box && b.falls === 0, `吊った箱と一緒に運ばれない (${b.where()})`);
});

/* ── つかまって動く点（ropes：ジップライン・ターザンロープ・ふうせん）。どれも、毎秒 60・30・20 コマのそれぞれで動かす ── */
{
  const { makePlayer, HANG, ropeSide } = await import('../apps/gallery/adventure-world.js');
  const { zip, swing, balloon } = kit;
  const stage = o => ({ name: '点の検査', kill: -12, plates: [], movers: [], crates: [], cps: [CP(0, 0, 0)], goal: { x: 99, y: 0, z: 99 }, ...o });
  // 1 台の端末。others は、いることにした仲間の体 [x, y, z, 重さ]（ロープを押す）。点の r.others（つかまっている仲間）は、検査が直接書く
  const sim = (st, fps, x, y, z) => {
    const w = makeWorld(st), p = makePlayer(w), s = { w, p, t: 0, now: 0, others: [], falls: 0 };
    Object.assign(p, { x, y, z, vy: 0, grounded: true });
    s.tick = (n = 1, mx = 0, mz = 0) => {
      for (let i = 0; i < n; i++) {
        s.now += 1000 / fps; s.t += 1 / fps; w.step(1 / fps, s.now, [[p.x, p.y, p.z, 1], ...s.others]); p.step(1 / fps, mx, mz);
        if (p.events.includes('fell')) s.falls++;
        p.events.length = 0;
      }
    };
    s.until = (what, pred, sec = 20) => { for (let i = 0; !pred(); i++) { assert.ok(i < sec * fps, `${fps} コマ：「${what}」にならない (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`); s.tick(); } return s.t; };
    return s;
  };
  const FPSES = [60, 30, 20];
  // ジップライン：出発の岸（上面 0、x -3〜3）から、15m 先の 3m 低い岸（x 18〜24）へ。とっては (2.6, 1.9, 0)、線は 16m 先・3m 下まで（長さ 16.28m）
  const zipStage = (extra = {}) => stage({ boxes: [B(0, 0, 0, 6, 6, 1), B(21, -3, 0, 6, 6, 1)], ropes: [zip(2.6, 1.9, 0, [16, -3, 0])], ...extra });

  group('ジップライン：とってをつかむと、毎秒 6m で先の端まで運ばれる。先の端で放すと岸に立つ。途中で放すと、とっての速さのまま落ちる。とっては毎秒 4m で戻る', () => {
    for (const fps of FPSES) {
      const s = sim(zipStage(), fps, 2.4, 0, 0), { w, p } = s, r = w.ropes[0];
      s.tick(); assert.equal(p.grabStart(), null); assert.deepEqual([p.rope, p.slot], [0, 0], `${fps} コマ：地面からとってをつかめない`);
      const t0 = s.t, arrive = s.until('先の端に着く', () => r.f === 1, 5) - t0;
      assert.ok(Math.abs(arrive - 16.28 / 6) < 0.1, `${fps} コマ：着くまで ${arrive.toFixed(2)} 秒`);
      s.tick(10); assert.ok(near(p.x, 18.6) && near(p.y, -3) && p.rope === 0, '先の端で、足が岸についたまま、つかまっていない');
      p.grabEnd(); s.tick(); assert.ok(p.grounded && near(p.y, -3) && near(p.x, 18.6, 0.05), `${fps} コマ：先の端で放しても、岸に立てない`);
      const t1 = s.t; s.until('とってが戻る', () => r.f === 0, 6);
      assert.ok(Math.abs(s.t - t1 - 16.28 / 4) < 0.1, `${fps} コマ：とってが戻るまで ${(s.t - t1).toFixed(2)} 秒`);
      assert.equal(s.falls, 0);
      // 途中で放すと、前へ飛びながら落ちる（下に何もなければ、落ちてやり直し）
      const q = sim(zipStage(), fps, 2.4, 0, 0); q.tick(); q.p.grabStart(); q.until('半分まで進む', () => q.w.ropes[0].f > 0.5, 3);
      q.p.grabEnd(); assert.ok(q.p.flung && near(q.p.kvx, 6 * 16 / 16.28, 0.05) && q.p.rope == null, `${fps} コマ：放したときの勢い ${q.p.kvx}`);
      q.until('落ちる', () => q.falls > 0, 6);
    }
  });

  group('ジップライン：手がふさがっている（軽い箱を持っている）とつかめない。跳んで空中でつかめる。線の下の壁の手前で止まり、点検も見つける', () => {
    const s = sim(zipStage({ crates: [{ x: -0.6, y: 0, z: 0, s: 0.8 }] }), 60, 0.5, 0, 0), { w, p } = s;   // とっての下で「つかむ」を押すと、そばの箱より、頭の上のとってが先
    s.tick(); p.ry = -Math.PI / 2; assert.equal(p.grabStart(), w.crates[0], '検査の前提：箱を持つ'); s.tick(); for (let i = 0; i < 180 && p.x < 2.4; i++) s.tick(1, 1, 0); s.tick(1, 0, 0); s.tick(30);
    assert.ok(p.grabStart() == null && p.rope == null && p.carry === w.crates[0], '箱を持ったまま、とってにつかまった（ページでは、もう一度「つかむ」で箱を置く）');
    // 立ったままでは届かない 2.6m 上のとってに、跳んでつかまる
    const q = sim(zipStage({ ropes: [zip(2.6, 2.6, 0, [16, -3, 0])] }), 60, 2.4, 0, 0); q.tick();
    q.p.grabStart(); assert.ok(q.p.rope == null, '立ったまま 2.6m 上のとってに届いた'); q.p.grabEnd();
    q.p.jump(); q.p.grabStart(); q.until('跳んで、空中でつかまる', () => q.p.rope === 0, 1);
    // 線の下に壁（x 9.5〜10.5）：体は壁の手前で止まる。放せば落ちる
    const walled = { boxes: [B(0, 0, 0, 6, 6, 1), B(21, -3, 0, 6, 6, 1), B(10, 1, 0, 1, 6, 6)] };
    const k = sim(zipStage(walled), 60, 2.4, 0, 0); k.tick(); k.p.grabStart(); k.tick(3 * 60);
    assert.ok(k.p.rope === 0 && k.p.x < 9.5 - 0.29 && k.p.x > 9, `壁の手前で止まっていない (x=${k.p.x})`);
    assert.ok(lint(zipStage(walled)).some(t => t.includes('壁にぶつかる')), '線の下の壁を、点検が見のがした');
  });

  group('同じ点を 2 人でつかむ：あとからつかんだ人は横 0.45m に並び、先の人の手に合わせて動く。先の人が放すと、あとの人がそのまま進める。4 人でもこわれない', () => {
    for (const fps of FPSES) {
      const s = sim(zipStage(), fps, 2.4, 0, 0.3), { w, p } = s, r = w.ropes[0];
      r.others = [[2.6, 0, 0, 0]]; s.tick();                                         // 仲間がとってをつかんでいる（足は岸の上）
      assert.ok(r.pin && near(r.at[1], HANG) && r.load === 1, '仲間がつかんでいるとってが、仲間の手の高さにない');
      p.grabStart(); assert.deepEqual([p.rope, p.slot], [0, 1], `${fps} コマ：仲間がつかんでいるとってを、一緒につかめない`);
      const [sx, sz] = ropeSide(r);
      for (let i = 1; i <= fps; i++) {                                               // 仲間の端末から、仲間が進む知らせ
        r.others = [[2.6 + 3 * i / fps, -3 / 16 * 3 * i / fps, 0, 0]]; s.tick();
        assert.ok(near(p.x, r.at[0] + sx, 1e-9) && near(p.z, r.at[2] + sz, 1e-9) && r.load === 2, '先の人の横に並んで、ついていかない');
      }
      const f = r.f; r.others = []; s.tick();                                        // 先の人が放した：自分の端末で、そのまま進む
      assert.ok(p.rope === 0 && !r.pin && r.f > f, `${fps} コマ：先の人が放したあと、とってが進まない`);
      s.until('先の端に着く', () => r.f === 1, 4); s.tick(5); p.grabEnd(); s.tick(fps);
      assert.ok(p.grounded && near(p.y, -3) && s.falls === 0, `${fps} コマ：あとからつかんだ人が、先の岸に着かない`);
      // 4 人：先につかんだ人（0）と、あとからつかんだ 2 人（1）。自分は 4 人目。点は、先につかんだ人の手に合わせる
      const q = sim(zipStage(), fps, 2.4, 0, 0.3), k = q.w.ropes[0]; k.others = [[2.6 + sx, -0.2, sz, 1], [2.6, 0, 0, 0], [2.6 + sx, 0.1, sz, 1]]; q.tick();
      assert.ok(near(k.at[0], 2.6, 1e-9) && near(k.at[1], HANG) && k.load === 3, '何人もつかんでいるとき、先につかんだ人の手に、とってがない');
      q.p.grabStart(); q.tick(); assert.ok(q.p.rope === 0 && q.p.slot === 1 && k.load === 4);
    }
  });

  // ターザンロープ：支点 (6, 8, 0)・長さ 6・x の向きにふれる。元の角度は -0.7（出発の岸のがわ）で、先は出発の岸（上面 1.5）の 1.9m 上。向こうの岸は上面 0.5、x 9.5〜15.5
  const ropeStage = (extra = {}) => stage({ boxes: [B(0, 1.5, 0, 4.4, 6, 1), B(12.5, 0.5, 0, 6, 6, 1)], cps: [CP(0, 1.5, 0)], ropes: [swing(6, 8, 0, 6, 'x', -0.7)], ...extra });
  group('ターザンロープ：つかむと、ふりこのようにふれる。向こうの端で放すと、向こうの岸に下りる。放さなければ、出発の岸のがわへ戻ってくる', () => {
    for (const fps of FPSES) {
      const s = sim(ropeStage(), fps, 1.95, 1.5, 0), { w, p } = s, r = w.ropes[0];
      s.tick(); p.grabStart(); assert.equal(p.rope, 0, `${fps} コマ：岸からロープの先をつかめない`);
      let lo = 9, hi = -9; const t0 = s.t;
      s.until('向こうの端まで行く', () => { hi = Math.max(hi, r.a); return r.a > 0.3 && r.av <= 0; }, 4);
      const half = s.t - t0; assert.ok(Math.abs(half - 2.5) < 0.1 && near(hi, 0.7, 0.02), `${fps} コマ：向こうの端まで ${half.toFixed(2)} 秒・角度 ${hi.toFixed(3)}`);
      s.until('出発の岸のがわへ戻る', () => { lo = Math.min(lo, r.a); return r.a < -0.3 && r.av >= 0; }, 4);
      assert.ok(near(lo, -0.7, 0.03), `${fps} コマ：戻ってきた角度 ${lo}`);
      p.grabEnd(); s.tick(fps); assert.ok(p.grounded && near(p.y, 1.5), `${fps} コマ：出発の岸のがわの端で放しても、岸に下りない`);
      s.until('ロープが元の角度に戻る', () => r.a === -0.7, 3);
      const q = sim(ropeStage(), fps, 1.95, 1.5, 0); q.tick(); q.p.grabStart();
      q.until('向こうの端', () => q.w.ropes[0].a > 0.3 && q.w.ropes[0].av <= 0, 4); q.p.grabEnd(); q.tick(fps);
      assert.ok(q.p.grounded && near(q.p.y, 0.5) && q.p.x > 9.6 && q.falls === 0, `${fps} コマ：向こうの端で放して、向こうの岸に下りない (${q.p.x.toFixed(2)}, ${q.p.y.toFixed(2)})`);
      assert.equal(s.falls, 0);
    }
  });

  group('ターザンロープ：いちばん下で放すと前へ飛ぶ。仲間が押すと、ふれが大きくなる（1.35 まで）。一緒につかんだ人は、先の人が放してもふれつづける', () => {
    const land = [];
    for (const fps of FPSES) {
      const s = sim(ropeStage({ boxes: [B(0, 1.5, 0, 4.4, 6, 1), B(20, -6, 0, 30, 6, 1)] }), fps, 1.95, 1.5, 0), { w, p } = s;
      s.tick(); p.grabStart(); s.until('いちばん下', () => w.ropes[0].a >= 0, 3); const v = w.ropes[0].v[0]; p.grabEnd();
      s.until('着地', () => p.grounded, 4); land.push(p.x);
      assert.ok(v > 5 && v < 5.6, `${fps} コマ：いちばん下の速さ ${v}`);
      // 押す：ロープの下（ふれの底の足の高さ 0.1）に立つ仲間が、遠ざかる人を押す
      const q = sim(ropeStage(), fps, 1.95, 1.5, 0); q.others = [[6, 0.1, 0.3, 1]]; q.tick(); q.p.grabStart();
      let hi = 0; for (let i = 0; i < 4 * fps; i++) { q.tick(); hi = Math.max(hi, Math.abs(q.w.ropes[0].a)); }
      assert.ok(hi > 1 && hi <= 1.35 + 1e-9, `${fps} コマ：押してもらったふれ ${hi.toFixed(3)}`);
      // 一緒につかむ：先の人が、ふれの途中で放す。あとの人の端末で、ロープはそのままふれつづける
      const k = sim(ropeStage(), fps, 1.95, 1.5, 0.4), r = k.w.ropes[0], lead = sim(ropeStage(), fps, 1.95, 1.5, 0);
      lead.tick(); lead.p.grabStart(); r.others = [[lead.p.x, lead.p.y, lead.p.z, 0]]; k.tick(); k.p.grabStart(); assert.deepEqual([k.p.rope, k.p.slot], [0, 1]);
      lead.until('ふれの途中', () => { r.others = [[lead.p.x, lead.p.y, lead.p.z, 0]]; k.tick(); return lead.w.ropes[0].a > -0.2; }, 3);
      r.others = []; let top = -9; for (let i = 0; i < 2 * fps; i++) { k.tick(); top = Math.max(top, r.a); }
      assert.ok(top > 0.6, `${fps} コマ：先の人が放したあと、ふれが止まった（${top.toFixed(3)} までしか行かない）`);
    }
    assert.ok(Math.max(...land) - Math.min(...land) < 0.3, `いちばん下で放したときの着地点が、コマ数でずれる ${land.map(v => v.toFixed(2))}`);
    console.log(`  （ロープの先から 6.1m 下の床に着く x：60・30・20 コマで ${land.map(v => v.toFixed(2)).join(' / ')}。放した所は x 6）`);
  });

  // ふうせん：ひもの輪は (0, 1.9, 0)、top 12。広場の上面は 0
  const balloonStage = (extra = {}) => stage({ boxes: [B(0, 0, 0, 8, 8, 1)], ropes: [balloon(0, 1.9, 0, 12)], ...extra });
  group('ふうせん：1 人なら毎秒 0.8m で top まで上がり、横風に流される。2 人だと重くて、元の高さまで下がる。放すと落ち、ふうせんは元の場所へ戻る', () => {
    for (const fps of FPSES) {
      const s = sim(balloonStage({ winds: [gust(0, 0, 8, 8, 7, 13, [0, 1], 999999)] }), fps, 0.2, 0, 0), { w, p } = s, r = w.ropes[0];
      s.tick(); p.grabStart(); assert.deepEqual([p.rope, p.slot], [0, 0]);
      const t0 = s.t, top = s.until('top まで上がる', () => r.at[1] >= 12, 20) - t0;
      assert.ok(Math.abs(top - 10.1 / 0.8) < 0.1, `${fps} コマ：top まで ${top.toFixed(2)} 秒`);
      assert.ok(r.at[2] > 0.5 && near(p.z, r.at[2], 1e-9), `${fps} コマ：横風に流されていない (z=${r.at[2]})`);
      p.grabEnd(); assert.ok(p.rope == null); s.tick(fps / 2); assert.ok(!p.grounded && p.vy < -3, `放しても落ちない (vy=${p.vy})`);
      s.until('ふうせんが元の場所へ戻る', () => r.at.every((v, i) => v === [0, 1.9, 0][i]), 15);
      // 2 人：3m 上がったところで、仲間も同じひもにつかまる（横に並ぶ）。重くて上がらず、毎秒 1m で元の高さまで下がる
      const q = sim(balloonStage(), fps, 0.2, 0, 0), k = q.w.ropes[0]; q.tick(); q.p.grabStart(); q.until('3m 上がる', () => k.at[1] > 4.9, 5);
      const [sx, sz] = ropeSide(k), mate = () => [k.at[0] + sx, k.at[1] - HANG, k.at[2] + sz, 1];
      k.others = [mate()]; q.tick(); assert.ok(!k.pin && k.load === 2, 'あとからつかんだ仲間に、ふうせんを取られた');
      const y0 = k.at[1]; for (let i = 0; i < fps; i++) { k.others = [mate()]; q.tick(); }
      assert.ok(near(k.at[1], y0 - 1, 0.05), `${fps} コマ：2 人で、毎秒 1m で下がらない (${k.at[1]})`);
      for (let i = 0; i < 5 * fps; i++) { k.others = [mate()]; q.tick(); }
      assert.ok(k.at[1] === 1.9 && q.p.rope === 0 && near(q.p.y, 0), '2 人で、元の高さで止まらない');
      k.others = []; q.tick(fps); assert.ok(k.at[1] > 2.5, '仲間が放したのに、上がらない');
    }
  });

  group('ふうせん：天井の下で止まる（ふうせんも体も、動かない箱にめり込まない）。点が下りてきて足がつかえたら、手を放して立つ', () => {
    const s = sim(balloonStage({ boxes: [B(0, 0, 0, 8, 8, 1), B(0, 9, 0, 4, 4, 0.5)] }), 30, 0.2, 0, 0), { p } = s, r = s.w.ropes[0];
    s.tick(); p.grabStart(); s.tick(30 * 12);
    assert.ok(r.at[1] < 8.5 - 2.6 + 0.05 && r.at[1] > 8.5 - 2.6 - 0.1 && p.rope === 0, `天井の下で止まっていない (y=${r.at[1]})`);
    // 先につかんだ仲間の手が、下りてくる（仲間の端末で、2 人ぶんの重さで下がる）：自分の足がつかえて、ひもとの間が 1m を切ると、手を放して立つ
    const q = sim(balloonStage(), 30, 0.2, 0, 0), k = q.w.ropes[0]; k.others = [[0, 0.6, 0, 0]]; q.tick();
    Object.assign(q.p, { x: 0, y: 0.5, grounded: false }); q.p.jump(); q.p.grabStart(); assert.deepEqual([q.p.rope, q.p.slot], [0, 1]);
    for (let i = 0; i < 60 && q.p.rope != null; i++) { k.others = [[0, 0.6 - i / 30, 0, 0]]; q.tick(); }
    assert.ok(q.p.rope == null && q.p.grounded && near(q.p.y, 0), `足がつかえても、手を放さない (y=${q.p.y})`);
  });

  group('2 台の端末・あとから入った端末：仲間がつかまっている点は、仲間の手に合わせる。放したあとは、どの端末でも元の場所にそろう（通信で新しく送るのは s[7] だけ）', () => {
    const all = stage({ boxes: [B(0, 0, 0, 6, 6, 1), B(21, -3, 0, 6, 6, 1), B(0, 1.5, 20, 4.4, 6, 1), B(12.5, 0.5, 20, 6, 6, 1), B(-10, 0, 0, 8, 8, 1)],
      ropes: [zip(2.6, 1.9, 0, [16, -3, 0]), swing(6, 8, 20, 6, 'x', -0.7), balloon(-10, 1.9, 0, 12)], winds: [gust(-10, 0, 8, 8, 7, 13, [0, 1], 999999)] });
    for (const fps of FPSES) for (const [i, at, hold] of [[0, [2.4, 0, 0], 2], [1, [1.95, 1.5, 20], 2.5], [2, [-9.8, 0, 0], 8]]) {
      const a = sim(all, fps, ...at), b = sim(all, fps, -10, 0, -3);
      let late = null, sent = null;
      a.tick(); a.p.grabStart(); assert.equal(a.p.rope, i);
      for (let n = 0; n < (hold + 19) * fps; n++) {
        if (n === Math.round(hold * fps)) a.p.grabEnd();                            // a が手を放す
        if (n === Math.round(hold / 2 * fps)) late = sim(all, fps, -10, 0, -3);     // あとから入った端末
        if (n % Math.round(fps / 10) === 0) sent = a.p.rope === i ? [a.p.x, a.p.y, a.p.z, a.p.slot] : null;   // 1 秒に 10 回の知らせ（s[7] が負の間だけ、その位置を点に渡す）
        for (const k of [b, late]) if (k) k.w.ropes[i].others = sent ? [sent] : [];
        a.tick(); b.tick(); late?.tick();
        if (sent && n > 2) for (const k of [b, late]) if (k) {
          const d = Math.hypot(...k.w.ropes[i].at.map((v, j) => v - a.w.ropes[i].at[j]));
          assert.ok(d < 1, `${fps} コマ：点 ${i} が、つかまっている仲間の手から ${d.toFixed(2)}m 離れている`);
        }
      }
      for (const k of [b, late]) assert.deepEqual(k.w.ropes[i].at.map(v => +v.toFixed(6)), a.w.ropes[i].at.map(v => +v.toFixed(6)), `${fps} コマ：点 ${i} が、放したあと元の場所にそろわない`);
      assert.ok(b.p.rope == null && late.p.rope == null, 'ほかの端末の自分が、つかまった扱いになった');
    }
  });

  group('とって・ロープ・ふうせん：でたらめに歩く・跳ぶ・つかむ・放す（仲間もでたらめにつかまる）を毎秒 20 コマで 60 秒。数がこわれない・点につかまった体が壁にめり込まない', () => {
    const st = stage({ boxes: [B(0, 0, 0, 24, 24, 1), B(6, 4, 6, 3, 3, 4)], ropes: [zip(-6, 1.9, -6, [10, 3, 0]), swing(0, 7, 6, 5, 'z', 0.6), balloon(6, 1.9, -6, 9)], winds: [gust(6, -3, 8, 8, 4, 12, [1.5, 0], 4000)] });
    let seed2 = 99; const rnd = () => (seed2 = (seed2 * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const s = sim(st, 20, 0, 0, 0), { w, p } = s; let mx = 0, mz = 0, hung = 0, aim = 0;
    for (let i = 0; i < 20 * 60; i++) {
      if (i % 10 === 0) { if (i % 100 === 0) aim = Math.floor(rnd() * 3);
        const g = w.ropes[aim].at, a = rnd() < 0.7 ? Math.atan2(g[0] - p.x, g[2] - p.z) : rnd() * 7; mx = Math.sin(a); mz = Math.cos(a);   // 7 割は、5 秒ごとに選びなおす点のほうへ歩く
        for (const r of w.ropes) r.others = rnd() < 0.25 ? [[r.at[0], r.at[1] - HANG - rnd(), r.at[2], rnd() < 0.5 ? 1 : 0]] : []; }
      if (rnd() < 0.04) p.jump();
      if (rnd() < 0.05) p.grabStart(); else if (rnd() < 0.03) p.grabEnd();
      s.tick(1, mx, mz); hung += p.rope != null;
      assert.ok([p.x, p.y, p.z, p.vy, p.kvx, p.kvz].every(Number.isFinite) && w.ropes.every(r => r.at.every(Number.isFinite)), `数がこわれた (${i})`);
      assert.ok(p.rope == null || p.slot || w.ropes[p.rope].pin || !w.wall(p.x, p.z, p.y), `点につかまった体が、壁にめり込んでいる (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
    }
    assert.ok(hung > 20 * 3, `検査の前提：でたらめに動かして、点にほとんどつかまらない（${hung} コマ）`);
  });

  group('とって・ロープ・ふうせん：点検（手が届かない・ロープの角度・ふうせんの top）と、つなぐときにずらすこと', () => {
    const ok = stage({ boxes: [floor], ropes: [zip(2, 1.9, 0, [8, 0, 0]), swing(0, 1.9 + 4 * Math.cos(0.5), 11.5 + 4 * Math.sin(0.5), 4, 'z', -0.5)   /* 広場の北の縁（z 12）から、外へふれる */, balloon(-3, 2, -3, 8)] });
    assert.deepEqual(lint(ok), [], '正しい点で、まちがいが見つかった');
    assert.ok(lint({ ...ok, ropes: [zip(2, 3, 0, [8, 0, 0])] }).some(t => t.includes('手が届く')), '高すぎるとってを、見のがした');
    assert.ok(lint({ ...ok, ropes: [balloon(30, 2, 0, 8)] }).some(t => t.includes('手が届く')), '足場の外のふうせんを、見のがした');
    assert.ok(lint({ ...ok, ropes: [{ ...ok.ropes[1], rest: 1.5 }] }).some(t => t.includes('角度')), '大きすぎる角度を、見のがした');
    assert.ok(lint({ ...ok, ropes: [balloon(-3, 2, -3, 1)] }).some(t => t.includes('top')), '低い top を、見のがした');
    // 通り道の板張りは、割ったあとで見る（ステージ F：鉄球で窓の板を割ると、ジップラインが通れる）。ふつうの壁は、まちがい
    const heavy = [{ x: -8, y: 0, z: -8, s: 1, heavy: true }];
    assert.deepEqual(lint({ ...ok, boxes: [floor, planks(B(6, 3.5, 0, 0.3, 3, 3.5))], crates: heavy }), [], 'ジップラインの通り道の板張りを、まちがいにした');
    assert.ok(lint({ ...ok, boxes: [floor, B(6, 3.5, 0, 0.3, 3, 3.5)], crates: heavy }).some(t => t.includes('壁にぶつかる')), 'ジップラインの通り道の壁を、見のがした');
    const half = () => ok, st = join(kit, { name: 'つないだ', first: ['x', half], second: ['y', half], off: [100, 50], link: () => ({ boxes: [floor], cps: [CP(0, 0, 30, 'つなぎ')] }) });
    assert.deepEqual([st.ropes.length, st.parts[2].base.ropes, st.ropes[3].x, st.ropes[3].z, st.ropes[3].to, st.ropes[5].x], [6, 3, 102, 50, [8, 0, 0], 97]);
    assert.deepEqual(lint(st), [], 'つないだステージの点で、まちがいが見つかった');
  });
}

group('クレーン：底を床から 1.4m にすると、0.8m・1m・1.4m のどの箱も吊れる。レールの箱（レバー）は吊らない', () => {
  for (const s of [0.8, 1, 1.4]) {
    const w = makeWorld({ ...craneStage({ cranes: [crane([0, -4, 8], [1, 2, 9.5], [2, 4, 1.4])], crates: [...craneStage().crates.slice(0, 3), { x: -4, y: 0, z: 2, s, heavy: s > 0.9 }] }), kill: -12, plates: [], movers: [], goal: { x: 99, y: 0, z: 99 } });
    const steps = t => { for (let i = 0; i < t * FPS; i++) w.step(1 / FPS, 0, []); };
    leverTo(w, 2, 1, true); steps(2); leverTo(w, 2, 0); steps(2);
    assert.ok(w.crates[3].hook === 0 && near(w.crates[3].y + s, 4), `${s}m の箱を吊らない`);
  }
  const w = makeWorld({ ...craneStage({ cranes: [crane(-9, -8, [2, 4, 0.6])] }), kill: -12, plates: [], movers: [], goal: { x: 99, y: 0, z: 99 } });
  leverTo(w, 2, 1, true); for (let i = 0; i < 2 * FPS; i++) w.step(1 / FPS, 0, []); leverTo(w, 2, 0.9); w.step(1 / FPS, 0, []);
  assert.ok(w.crates.every(c => c.hook == null), 'レバーを吊った');
});

// ── 帆のいかだ：いかだのもののせんぷうき箱（ステージ E のために足した） ──
group('帆のいかだ：はじめからいかだの上のせんぷうき箱は、岸に置いても・水門の水に落として浮かんでも、だれも乗らないまま 8 秒でいかだの上へ戻る。持っている間・乗っている間は戻らない', () => {
  const { water, raft } = kit;
  const gate = water(0, 0, 16, 8, 1, -2, { rise: 1.2, handles: [0] });                   // 水門（水面 1。底 -2）
  const st = { boxes: [floor, B(-10, 2.4, 0, 4, 24, 2.4)], movers: [gate, raft(gate, -6, 0)], crates: [fan(-6, 1.25, 0)], handles: [{ x: -9, y: 2.4, z: -6 }], cps: [CP(-10, 2.4, -2)] };
  assert.deepEqual(lint({ name: 'いかだのもの', kill: -12, goal: { x: -10, y: 2.4, z: 9 }, plates: [], ...st }), []);
  const b = bot(st), { p, w } = b, m = w.movers[1], [f] = w.crates;
  const home = () => f.on === m.box && near(f.x, -6) && near(f.z, 0) && near(f.y, m.box.y1);
  b.place(-10, 2.4, 0); run(b, 8); move(f, -10, 2.4, 3); w.fit(f); run(b, 0.2);   // 8 秒だれも乗らないあとで、岸に置く
  assert.ok(home(), `岸に置いたいかだのせんぷうき箱が、すぐに戻らない（もう 8 秒たっている） (${f.x}, ${f.z})`);
  b.place(-5, 1.25, 1); b.tick(); assert.equal(p.on, m.box, '検査の前提：いかだに乗っていない');
  move(f, 3, 1.5, 0); w.fit(f); run(b, 9);                                          // 乗っている間は、水に落としても戻らない（浮かぶ）
  assert.ok(f.on === w.movers[0].box && near(f.x, 3, 0.1), `乗っている間に、水に落としたせんぷうき箱が戻った (${f.x})`);
  b.place(-10, 2.4, 3); run(b, 7.5);                                                 // 下りる。浮かんだ箱は、8 秒たつまでは水の上
  assert.ok(!home() && f.on === w.movers[0].box, `8 秒たつ前に、水に浮かんだせんぷうき箱が戻った (${f.x})`);
  run(b, 1); assert.ok(home(), `水に浮かんだいかだのせんぷうき箱が、8 秒で戻らない (${f.x}, ${f.y})`);
  b.place(-5, 1.25, 0.6); b.tick(); b.face(f.x, f.z); assert.equal(p.grabStart(), f);   // いかだの上で持ち上げる
  b.place(-10, 2.4, 0); run(b, 10);                                                  // 持ったまま岸へ上がって、10 秒
  assert.ok(f.held && !home(), '持っている間に、いかだのせんぷうき箱が戻った');
});

/* ── 雪：ゆきだま・雪の床・うすい氷 ──
   どの検査も、この中で毎秒 60・30・20 コマをまわす（FPS の指定によらない）。部屋は、ページと同じやり方をまねる：
   箱の知らせ { p, s } を 0.1 秒ごとに書き、受けた端末は場所へなめらかに寄せ（c.net）、大きさは w.resize で合わせる。うすい氷は何も送らない（全員の体の場所だけ） */
import { makePlayer as snowPlayer, SNOWBALL, ballMass } from '../apps/gallery/adventure-world.js';
const { snow, snowball, thinIce } = kit;
// 端末 1 つぶん：世界と、その端末の人。friends は仲間の体 [x, y, z, 重さ]（体の当たりも置く）
const snowSim = (o, fps) => {
  const w = makeWorld({ name: '雪の検査', kill: -12, boxes: [], plates: [], movers: [], crates: [], cps: [CP(0, 0, 0)], goal: { x: 99, y: 0, z: 99 }, ...o }), p = snowPlayer(w);
  const s = { w, p, fps, friends: [], t: 0, falls: 0 };
  s.tick = (mx = 0, mz = 0, drag) => {
    s.t += 1 / fps;
    w.extra = s.friends.map(q => ({ x0: q[0] - 0.25, x1: q[0] + 0.25, z0: q[2] - 0.25, z1: q[2] + 0.25, y0: q[1], y1: q[1] + 1.3, friend: true }));
    w.step(1 / fps, s.t * 1000, [[p.x, p.y, p.z, p.carry && !p.carry.heavy ? 2 : 1], ...s.friends]); p.step(1 / fps, mx, mz, drag);
    s.falls += p.events.includes('fell'); p.events.length = 0;
  };
  s.run = (sec, mx, mz, drag) => { for (let i = 0; i < Math.round(sec * fps); i++) s.tick(mx, mz, drag); };
  s.until = (what, pred, mx, mz, sec = 30) => { for (let i = 0; !pred(); i++) { assert.ok(i < sec * fps, `「${what}」にならない（毎秒 ${fps} コマ） (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`); s.tick(mx, mz); } };
  s.place = (x, y, z, ry = Math.PI / 2) => { p.grabEnd(); Object.assign(p, { x, y, z, ry, vy: 0, hvx: 0, hvz: 0, kvx: 0, kvz: 0, grounded: true, flung: false }); };
  s.grab = i => { s.tick(); assert.equal(p.grabStart(), w.crates[i], `箱 ${i} をつかめない（毎秒 ${fps} コマ）`); };
  s.place(0, 0, 0); return s;
};
const eachFps = check => { for (const fps of [60, 30, 20]) check(fps); };
const put = (w, c, x, y, z, s) => { Object.assign(c, { x, y, z, vy: 0 }); if (s) w.resize(c, s); else w.fit(c); };

group('ゆきだま：雪の床の上で転がした長さだけ太る（4m で 1m、8m で 1.4m、12m で 1.8m）。石の上では太らない。大きさで重さが変わる。落とすと、小さくなって元の場所へ戻る', () => eachFps(fps => {
  // 石の床（x -12〜0）の東に雪の床（x 0〜18）。その先は空
  const s = snowSim({ boxes: [B(-6, 0, 0, 12, 8, 1), snow(B(9, 0, 0, 18, 8, 1))], plates: [WP(-9, 0, 0, 2), WP(-9, 0, 3, 3), WP(-9, 0, -3, 4)], crates: [snowball(-4, 0, 0)] }, fps), { w, p } = s, c = w.crates[0];
  s.place(-4.9, 0, 0); s.grab(0);
  s.until('玉のまん中が、雪の床の手前まで来る', () => c.x > -0.3, 1, 0);
  assert.equal(c.s, 0.6, `石の上で太った (${c.s})`);
  s.until('玉が雪の床に入る', () => c.s > 0.6, 1, 0);
  const from = p.x, gap = c.x - c.s / 2 - p.x, walked = size => { s.until(`${size}m まで太る`, () => c.s >= size, 1, 0); return p.x - from; };
  for (const [size, d] of [[1, 4], [1.4, 8], [1.8, 12]]) { const got = walked(size); assert.ok(near(got, d, 0.1), `${size}m になるまでに転がした長さが ${got.toFixed(2)}m（${d}m のはず。毎秒 ${fps} コマ）`); }
  assert.ok(near(c.x - c.s / 2 - p.x, gap, 0.01), `太った玉が、押している人に重なった／離れた (${(c.x - c.s / 2 - p.x).toFixed(2)}・はじめ ${gap.toFixed(2)})`);
  s.run(1, 1, 0); assert.equal(c.s, SNOWBALL.max, '1.8m より太った');
  s.run(1, -1, 0); assert.ok(p.carry === c && c.s === 1.8, '引いたら手が離れた／大きさが変わった');
  // 重さ：おもさ板 need 2・3・4 が押される大きさ
  p.grabEnd(); s.place(-11, 0, 3.5);
  for (const [size, wt] of [[0.6, 1], [0.99, 1], [1, 2], [1.39, 2], [1.4, 3], [1.79, 3], [1.8, 4]]) {
    assert.equal(ballMass(size), wt);
    for (const k of w.plates) { put(w, c, k.x, 0, k.z, size); s.run(0.6); assert.equal(k.down, wt >= k.need, `${size}m の玉で、need ${k.need} のおもさ板が${k.down ? '押された' : '押されない'}`); }
  }
  // 雪の床の東の縁から押し落とす：小さくなって、元の場所へ戻る（場所を知らせる c.moved が立つ）
  put(w, c, 16, 0, 0, 1.8); s.run(0.2); s.place(14.4, 0, 0); s.grab(0); c.moved = false;
  s.until('落ちた玉が、元の場所へ戻る', () => near(c.x, -4) && c.y === 0, 1, 0, 12);
  assert.ok(c.s === 0.6 && c.moved && !p.carry, `戻った玉が小さくなっていない／知らせが立たない／手が離れていない (${c.s})`);
}));

group('ゆきだま：1m 以上で板張りを割る。玉は踏み台（上から跳んでつかめば、玉の大きさ＋2.4m の段に届く）。せまい通路・低い天井の下では、すき間いっぱいまでしか太らない', () => eachFps(fps => {
  const door = planks(B(6, 3, 0, 0.6, 4, 3));                                        // x 5.7〜6.3 の戸口
  let s = snowSim({ boxes: [B(0, 0, 0, 24, 8, 1), door], crates: [snowball(3, 0, 0)] }, fps), { w, p } = s, c = w.crates[0];
  put(w, c, 4, 0, 0, 0.98); s.place(3, 0, 0); s.grab(0); s.run(2, 1, 0);            // 0.98m：押しつけても割れない（石の床なので、太らない）
  assert.ok(!w.broken.size && c.s < 1 && c.x < 5.3, `1m 未満の玉で板張りが割れた (${c.s}, x=${c.x})`);
  put(w, c, 4, 0, 0, 1); s.place(3, 0, 0); s.grab(0); s.until('1m の玉で板張りが割れる', () => w.broken.has(1), 1, 0, 3);
  assert.deepEqual(w.smashed, [1]);
  // 踏み台：1.8m の玉には、跳んでつかめば登れる。玉の上から、4.2m（1.8＋2.4）の段によじ登れる。0.6m の玉の上からは届かない
  for (const [size, ok] of [[1.8, true], [0.6, false]]) {
    s = snowSim({ boxes: [snow(B(0, 0, 0, 24, 8, 1)), B(12, 4.2, 0, 16, 8, 4.2)], crates: [snowball(3, 0, 0)] }, fps); ({ w, p } = s); c = w.crates[0];
    put(w, c, 4 - size / 2 - 0.05, 0, 0, size); s.place(c.x - size / 2 - 0.5, 0, 0); s.tick();
    p.jump(); p.grabStart(); s.run(3, 1, 0); p.grabEnd(); s.run(0.3);
    assert.ok(near(p.y, size) && p.on === c.box, `${size}m の玉の上に登れない (y=${p.y.toFixed(2)})`);
    s.place(c.x, size, 0); s.tick(); p.jump(); p.grabStart(); s.run(4, 1, 0); p.grabEnd();
    assert.equal(near(p.y, 4.2), ok, `${size}m の玉の上から、4.2m の段に${ok ? '登れない' : '登れてしまう'} (y=${p.y.toFixed(2)})`);
  }
  // 幅 1.2m の通路（z -0.6〜0.6）と、高さ 1.5m の天井の下：すき間より太らず、押しても引いても動く
  for (const [walls, limit] of [[[B(6, 3, 2.1, 12, 3, 3), B(6, 3, -2.1, 12, 3, 3)], 1.2], [[B(6, 3.5, 0, 12, 8, 2)], 1.5]]) {
    s = snowSim({ boxes: [snow(B(0, 0, 0, 30, 8, 1)), ...walls], crates: [snowball(1, 0, 0)] }, fps); ({ w, p } = s); c = w.crates[0];
    s.place(0.1, 0, 0); s.grab(0); s.run(9, 1, 0);
    assert.ok(c.s <= limit + 1e-9 && c.s > limit - 0.02 && c.x > 9 && !w.wall(c.x, c.z, c.y, c.box, c.s / 2, c.s), `すき間 ${limit}m で、玉が ${c.s.toFixed(3)}m になった／壁に重なった／進まない (x=${c.x.toFixed(2)})`);
    const x = c.x; s.run(2, -1, 0); assert.ok(c.x < x - 1.5, 'すき間いっぱいの玉を、引きもどせない');
  }
}));

group('ゆきだま（2〜4 人）：上に乗った仲間・横で一緒に押す仲間がいても太る。のせた箱は、太る玉に持ち上げられる。つかんで引かれる人は、太った玉の中に入らない', () => eachFps(fps => {
  const s = snowSim({ boxes: [snow(B(0, 0, 0, 40, 8, 1))], crates: [snowball(-10, 0, 0), { x: 5, y: 0, z: 3, s: 0.8 }] }, fps), { w, p } = s, c = w.crates[0], lid = w.crates[1];
  s.place(-10.9, 0, 0); s.grab(0);
  for (let i = 0; i < 14 * fps; i++) {                                              // 仲間 3 人：玉の上（玉について歩く）・玉の北どなり（一緒に押している）・押している人のすぐ後ろ
    s.friends = [[c.x, c.y + c.s, c.z, 1], [c.x, 0, c.z + c.s / 2 + 0.3, 1], [p.x - 0.6, 0, p.z, 1]];
    s.tick(1, 0);
  }
  assert.equal(c.s, 1.8, `仲間が乗っている・横にいると、太らない (${c.s})`);
  // のせた軽い箱：太る玉に持ち上げられる（横へは運ばれない。ふつうの重い箱と同じ）
  put(w, c, 0, 0, 0, 1); put(w, lid, 0.1, 1, 0); s.place(-0.9, 0, 0); s.grab(0); s.run(0.5, 1, 0);
  assert.ok(c.s > 1.02 && lid.on === c.box && lid.y === c.y + c.s, `玉の上の箱が、太る玉に持ち上げられない (箱 ${lid.y.toFixed(3)}・玉 ${c.s.toFixed(3)})`);
  // つかんで引かれる 2 人め（'follow'）：つかんだときは 0.6m の玉のすぐ横。玉が 1.8m になっても、体は玉の外（玉の半分＋体の半径）
  const s2 = snowSim({ boxes: [snow(B(0, 0, 0, 40, 8, 1))], crates: [snowball(0, 0, 0)] }, fps), q = s2.p, c2 = s2.w.crates[0];
  s2.place(0, 0, -0.7, 0); s2.grab(0); s2.w.resize(c2, 1.8); s2.run(0.5, 0, 0, 'follow');
  assert.ok(q.carry === c2 && near(Math.hypot(q.x - c2.x, q.z - c2.z), 1.2), `引かれる人が、太った玉の中にいる／手が離れた (${Math.hypot(q.x - c2.x, q.z - c2.z).toFixed(2)})`);
}));

group('ゆきだまの部屋の知らせ：大きさ s は、転がしている人の端末だけが決め、箱の知らせ { p, s } で全員にそろう（あとから入った端末も。受けた端末は、自分では太らせない）。落として戻ったことも伝わる', () => eachFps(fps => {
  const st = { boxes: [snow(B(0, 0, 0, 30, 8, 1))], plates: [WP(8, 0, 0, 3)], crates: [snowball(-10, 0, 0)] };
  const a = snowSim(st, fps), b = snowSim(st, fps), ca = a.w.crates[0], cb = b.w.crates[0];
  let sent = null, net = null;
  const frame = (mx, mz) => {
    a.friends = [[b.p.x, b.p.y, b.p.z, 1]]; b.friends = [[a.p.x, a.p.y, a.p.z, 1]];
    a.tick(mx, mz);
    if (Math.round(a.t * fps) % Math.round(fps / 10) === 0 && ca.moved && ca.on) { ca.moved = false; sent = JSON.parse(JSON.stringify({ p: [ca.x, ca.y, ca.z].map(v => Math.round(v * 100) / 100), s: ca.s })); net = sent; b.w.resize(cb, sent.s); }
    if (net) { const k = 1 - Math.exp(-14 / fps); cb.x += (net.p[0] - cb.x) * k; cb.z += (net.p[2] - cb.z) * k; if (Math.abs(net.p[1] - cb.y) > 0.5) { cb.y = net.p[1]; cb.vy = 0; } if (Math.hypot(net.p[0] - cb.x, net.p[2] - cb.z) < 0.01) net = null; b.w.fit(cb); }
    b.tick();
  };
  b.place(-10, 0, 3); a.place(-10.9, 0, 0); a.grab(0);
  for (let i = 0; i < 16 * fps && ca.x < 8; i++) frame(1, 0);                        // 雪の上を 18m 転がして、おもさ板（need 3）の上へ
  a.p.grabEnd(); for (let i = 0; i < 2 * fps; i++) frame(0, 0);
  assert.ok(ca.s === 1.8 && cb.s === ca.s && near(cb.x, ca.x, 0.03), `仲間の端末の玉が、同じ大きさ・場所でない (${ca.s}・${cb.s}, x ${ca.x.toFixed(2)}・${cb.x.toFixed(2)})`);
  assert.ok(a.w.plates[0].down && b.w.plates[0].down, '大きな玉が、どちらかの端末でおもさ板を押していない');
  const late = snowSim(st, fps), cl = late.w.crates[0];                             // あとから入った端末：残っている知らせを 1 つ読むだけ
  Object.assign(cl, { x: sent.p[0], y: sent.p[1], z: sent.p[2] }); late.w.resize(cl, sent.s); late.place(-10, 0, -3); late.run(1);
  assert.ok(cl.s === ca.s && near(cl.x, ca.x, 0.01) && late.w.plates[0].down, `あとから入った端末の玉がちがう (${cl.s}, x=${cl.x})`);
  for (const bad of [NaN, -3, 99, 'x', null]) { late.w.resize(cl, bad); assert.ok(cl.s >= 0.6 && cl.s <= 1.8, `おかしな知らせ ${bad} で、玉の大きさがこわれた (${cl.s})`); }
  // 東の縁（x 15）から落とす：転がしていた端末の玉が戻り、その知らせで仲間の端末も小さい玉が元の場所に
  a.place(ca.x - 1.5, 0, 0); a.grab(0);
  for (let i = 0; i < 14 * fps && !(near(ca.x, -10) && ca.on); i++) frame(1, 0);
  for (let i = 0; i < 2 * fps; i++) frame(0, 0);
  assert.ok(ca.s === 0.6 && cb.s === 0.6 && near(cb.x, -10, 0.03) && cb.y === 0, `落として戻った玉が、仲間の端末でそろわない (${cb.s}, ${cb.x.toFixed(2)}, ${cb.y})`);
}));

group('うすい氷：重さ 1（手ぶらの 1 人）は渡れる。重さ 2 以上（2 人・箱を持った人・重い箱・1m 以上のゆきだま・肩車・持ち上げた仲間）は 0.8 秒のひびのあと割れ、4 秒で戻る。量り方は、おもさ板と同じ決まり', () => eachFps(fps => {
  // 西の岸（x -12〜0）・うすい氷（x 0〜8）・東の岸（x 8〜20）。岸の上のおもさ板（need 2）と比べる
  const st = () => ({ cps: [CP(-9, 0, 0)], boxes: [B(-6, 0, 0, 12, 8, 1), B(14, 0, 0, 12, 8, 1)], movers: [thinIce(4, 0, 0, 8, 8)], plates: [WP(-6, 0, 0, 2)],
    crates: [{ x: -3, y: 0, z: 2, s: 0.8 }, { x: -3, y: 0, z: -2, s: 1.4, heavy: true, solo: true }, snowball(-9, 0, -3), cart(-9, 0, 3, 'x', -9.5, -8.5)] });
  let s = snowSim(st(), fps), { w, p } = s, m = w.movers[0];
  s.place(-1, 0, 0); s.until('1 人で東の岸へ渡る', () => p.x > 8.5 && p.grounded, 1, 0, 8);
  assert.ok(m.clock === 0 && !m.gone && !s.falls, '手ぶらの 1 人で、ひびが入った');
  s.place(4, 0, 0); s.tick(); assert.ok(p.on === m.box && p.on.ice, 'うすい氷の上が、氷（滑る床）になっていない');
  // 重さ 2 以上になる置き方ごとに：ひびが入ってから 0.8 秒（＋1 コマ）で割れ、ひびから 4.8 秒で戻る。割れている間は、当たりがない
  const cases = {
    '2 人': s => { s.friends = [[5, 0, 1, 1]]; },
    '軽い箱を持った 1 人（重さ 2 の体）': s => { s.place(-2.2, 0, 2, -Math.PI / 2); s.grab(0); Object.assign(s.p, { x: 4, z: 0 }); },
    '軽い箱を置いて、そばに立つ': s => { put(s.w, s.w.crates[0], 5, 0, 2); },
    '重い箱だけ': s => { s.place(-1, 0, 0); put(s.w, s.w.crates[1], 4, 0, 0); },
    '1m のゆきだまだけ': s => { s.place(-1, 0, 0); put(s.w, s.w.crates[2], 4, 0, 0, 1); },
    '小さいゆきだまと、押している人': s => { put(s.w, s.w.crates[2], 4.9, 0, 0); },
    '肩車（仲間の頭の上に立つ）': s => { s.place(-1, 0, 0); s.friends = [[4, 0, 0, 1], [4, 1.3, 0, 1]]; },
    '仲間を持ち上げている人': s => { s.place(-1, 0, 0); s.friends = [[4, 0, 0, 1], [4.75, 0.9, 0, 1]]; },
    '氷の上を跳んで通る人と、立っている人': s => { s.friends = [[2, 1.1, 0, 1]]; },
  };
  for (const [name, set] of Object.entries(cases)) {
    s = snowSim(st(), fps); ({ w, p } = s); m = w.movers[0]; s.place(4, 0, 0); set(s);
    s.tick(); assert.ok(m.clock > 0 && !m.gone, `${name}：ひびが入らない`);
    const t0 = s.t - 1 / fps; s.until(`${name}：割れる`, () => m.gone, 0, 0, 2);
    assert.ok(s.t - t0 > 0.79 && s.t - t0 < 0.8 + 1.5 / fps && !w.list.includes(m.box), `${name}：割れるまで ${(s.t - t0).toFixed(2)} 秒（0.8 秒のはず）`);
    const on = p.x > 0 && p.x < 8;
    s.friends = []; s.until(`${name}：戻る`, () => !m.gone, 0, 0, 6);
    assert.ok(near(s.t - t0, 4.8, 1.5 / fps) && m.clock === 0 && w.list.includes(m.box), `${name}：戻るまで ${(s.t - t0).toFixed(2)} 秒（4.8 秒のはず）`);
    if (on) assert.equal(s.falls, 1, `${name}：割れた氷の上の人が落ちない`);
    s.place(-1, 0, 0); s.run(1); assert.ok(m.clock === 0, `${name}：戻った氷に、また、ひびが入った`);
  }
  // 割れない置き方：小さいゆきだまだけ・軽い箱だけ・台車（どこでも重さ 0）と 1 人・1 人で跳びはねる・岸の縁（氷の 0.15m 手前〜0.1m 先）にある重いもの
  for (const [name, set] of Object.entries({
    '岸の縁に置いた 1.8m のゆきだま（まん中が、氷へ 0.1m はみ出ている）': s => { s.place(-3, 0, 0); put(s.w, s.w.crates[2], 0.1, 0, 0, 1.8); },
    '岸の縁に立つ、軽い箱を持った人と仲間': s => { s.place(-2.2, 0, 2, -Math.PI / 2); s.grab(0); Object.assign(s.p, { x: -0.05, z: 0 }); s.friends = [[0.1, 0, 2, 2]]; },
    '小さいゆきだまだけ': s => { s.place(-1, 0, 0); put(s.w, s.w.crates[2], 4, 0, 0, 0.99); }, '軽い箱だけ': s => { s.place(-1, 0, 0); put(s.w, s.w.crates[0], 4, 0, 0); },
    '台車と 1 人': s => { const c = s.w.crates[3]; c.rail.min = c.rail.max = c.x = 5; s.w.fit(c); }, '1 人で跳びはねる': s => { s.p.jump(); } })) {
    s = snowSim(st(), fps); ({ w, p } = s); m = w.movers[0]; s.place(4, 0, 0); set(s); s.run(2);
    assert.ok(m.clock === 0 && !m.gone, `${name}：割れた`);
  }
  // 一度ひびが入ったら、すぐ軽くなっても割れる
  s = snowSim(st(), fps); ({ w, p } = s); m = w.movers[0]; s.place(4, 0, 0); s.friends = [[5, 0, 0, 1]]; s.tick(); s.friends = []; s.run(1.2);
  assert.ok(m.gone && p.y < -0.5, 'ひびが入ったあと、軽くなったら割れなかった');
  // おもさ板と同じ決まり：岸のおもさ板（need 2）を押す置き方は、氷の上でも、ひびを入れる
  for (const set of [s => { s.friends = [[0.5, 0, 1, 1]]; }, s => { put(s.w, s.w.crates[1], 0, 0, 0); s.place(-1, 0, 6); }, s => { put(s.w, s.w.crates[2], 0, 0, 0, 1.4); s.place(-1, 0, 6); }, s => { put(s.w, s.w.crates[0], 0.5, 0, 1); }, s => { put(s.w, s.w.crates[2], 0.5, 0, 1, 0.8); }]) {
    for (const [dx, hit] of [[-6, () => w.plates[0].down], [4, () => m.clock > 0]]) {
      s = snowSim(st(), fps); ({ w, p } = s); m = w.movers[0]; s.place(0, 0, 0); set(s);
      p.x += dx; for (const f of s.friends) f[0] += dx; for (const c of w.crates) if (!c.rail) { c.x += dx; w.fit(c); }
      s.tick(); assert.ok(hit(), `おもさ板と、うすい氷の量り方がちがう（${dx < 0 ? 'おもさ板が押されない' : '氷にひびが入らない'}）`);
    }
  }
}));

group('うすい氷：荷物を持った人が走りこんで、割れる直前に跳んでも、5.4m の氷は渡れない（4.4m までは渡れてしまう）。小さく分けた氷は、1 枚ごとに 0.8 秒ある', () => eachFps(fps => {
  const cross = (W, tiles = 1) => {                                                 // 幅 W の氷を tiles 枚に分けて、岸から助走して渡れるか（跳ぶコマを、ひびが入ってから 0〜1.2 秒のすべてでためす）
    for (let j = 0; j <= fps * 1.2; j++) {
      const s = snowSim({ cps: [CP(-9, 0, 0)], boxes: [B(-6, 0, 0, 12, 8, 1), B(W + 6, 0, 0, 12, 8, 1)], movers: Array.from({ length: tiles }, (_, i) => thinIce((i + 0.5) * W / tiles, 0, 0, W / tiles, 8)), crates: [{ x: -4, y: 0, z: 0, s: 0.8 }] }, fps), { w, p } = s;
      s.place(-5, 0, 0); s.grab(0);
      for (let i = 0, n = -1; i < 8 * fps && !s.falls; i++) {
        if (n < 0 && w.movers[0].clock > 0) n = 0;
        if (n >= 0 && n++ === j) p.jump();
        s.tick(1, 0); if (p.grounded && p.x > W && p.carry) return true;
      }
    }
    return false;
  };
  assert.ok(!cross(5.4) && !cross(4.7), '荷物を持った人が、5.4m（4.7m）のうすい氷を渡れてしまう');
  assert.ok(cross(4.2), '検査の前提：4.2m の氷は、割れる直前に跳べば渡れる');
  assert.ok(cross(9, 6), '検査の前提：1.5m ずつに分けた 9m の氷は、荷物を持って走りぬけられる（だから、1 枚で作る）');
}));

group('うすい氷の部屋：何も送らない。体の場所が 0.15 秒遅れて見える端末でも割れ、あとから入った端末も、氷が戻ればそろう', () => eachFps(fps => {
  const st = { cps: [CP(-9, 0, 0)], boxes: [B(-6, 0, 0, 12, 8, 1), B(14, 0, 0, 12, 8, 1)], movers: [thinIce(4, 0, 0, 8, 8)] };
  const a = snowSim(st, fps), b = snowSim(st, fps), ma = a.w.movers[0], mb = b.w.movers[0], lag = [], seen = { a: 0, b: 0 };
  a.place(-1, 0, 1); b.place(-1, 0, -1);
  let late = null;
  for (let i = 0; i < 9 * fps; i++) {                                               // 2 人で並んで氷へ歩く。たがいの体は、0.15 秒前の場所に見える
    lag.push([[a.p.x, a.p.y, a.p.z, 1], [b.p.x, b.p.y, b.p.z, 1]]); const old = lag[Math.max(0, lag.length - 1 - Math.round(0.15 * fps))];
    a.friends = [old[1]]; b.friends = [old[0]];
    const go = a.t < 2 ? 1 : 0; a.tick(go, 0); b.tick(go, 0);
    if (ma.gone && !seen.a) seen.a = a.t; if (mb.gone && !seen.b) seen.b = b.t;
    if (seen.a && !late && a.t > seen.a + 1) { late = snowSim(st, fps); late.place(-3, 0, 0); }   // 割れている間に入った端末：自分の世界では、氷はまだある
    if (late) { late.friends = [old[0], old[1]]; late.tick(); }
  }
  assert.ok(seen.a && seen.b && Math.abs(seen.a - seen.b) < 0.3, `2 つの端末で、割れた時刻が ${Math.abs(seen.a - seen.b).toFixed(2)} 秒ずれた／割れていない`);
  assert.ok(a.falls === 1 && b.falls === 1, `割れた氷の上の 2 人が、落ちていない (${a.falls}, ${b.falls})`);
  for (const m of [ma, mb, late.w.movers[0]]) assert.ok(!m.gone && m.clock === 0, '氷が戻ったあと、端末ごとに氷の様子がちがう');
}));

group('雪の点検（lint）とつなぎ：雪の床のないゆきだま・下に床のあるうすい氷を見つける。ゆきだまは板張りを割れる箱に数える。つないでも、雪の印は残る', () => {
  const st = edit => { const k = { name: '雪の点検', kill: -12, goal: { x: 0, y: 0, z: -9 }, cps: [CP(0, 0, 0, 'a')], plates: [], boxes: [B(0, 0, 0, 12, 12, 1), snow(B(0, 0, 9, 12, 6, 1)), planks(B(0, 3, 12.3, 4, 0.6, 3)), B(0, 0, -14, 12, 6, 1)],
    movers: [thinIce(0, 0, -8.5, 12, 5)], crates: [snowball(0, 0, 8)] }; edit?.(k); return k; };
  assert.deepEqual(lint(st()), []);
  for (const [word, edit] of [['雪の床（snow）がない', k => { delete k.boxes[1].snow; }], ['うすい氷）の下 2.2m 以内', k => k.boxes.push(B(0, -1.5, -8.5, 4, 4, 1))], ['割れる重い箱', k => { k.crates = []; }]]) {
    const found = lint(st(edit)); assert.ok(found.length === 1 && found[0].includes(word), `「${word}」だけを見つけるはずが：${JSON.stringify(found)}`);
  }
  assert.deepEqual(lint(st(k => k.boxes.push(B(0, -2.2, -8.5, 4, 4, 1)))), [], '2.2m 下の床が、まちがいと言われた');
  const j = join(kit, { name: 'j', first: ['x', () => st()], second: ['y', () => st()], off: [100, 50], link: () => ({ boxes: [B(50, 0, 0, 80, 4, 1)], cps: [CP(50, 0, 0, 'l')] }) });
  const w = makeWorld(j), far = w.crates[1], ice = w.movers[1];
  assert.ok(far.snowball && near(far.x, 100) && w.groundBox(far.x, far.z, far.y, far.box)?.snow && ice.mode === 'thin' && ice.box.ice && near(ice.b.x0, 94), 'つないだ後半で、ゆきだま・雪の床・うすい氷の印や場所がおかしい');
});

// ── かんらんしゃ・メリーゴーラウンド（回るもの。FPS=60・30・20 のどれでも通ること） ──
{
  const { wheel, turntable } = kit;
  const rotStage = o => ({ name: '回るものの検査', kill: -12, boxes: [floor], plates: [], movers: [], crates: [], cps: [CP(0, 0, -9)], goal: { x: 99, y: 0, z: 99 }, ...o });
  const mid = b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  const sameBox = (a, b, eps = 1e-6) => ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'].every(k => near(a[k], b[k], eps));
  const head = f => ({ x0: f[0] - 0.25, x1: f[0] + 0.25, z0: f[2] - 0.25, z1: f[2] + 0.25, y0: f[1], y1: f[1] + 1.3, friend: true });   // adventure.html が w.extra に入れる、仲間の体と同じ形
  /* 部屋のまね：何台かの端末を、同じ時計で進める。down(t) は「時刻 t に、ふみ板（-9, 0, 9）に人がいるか」で、端末 k には lag ミリ秒遅れて見える。
     条件が変わった端末（先頭の床の m.flip）は、ページと同じに知らせ（turn）を書き、0.1 秒後に、ほかの端末が w.spin で読む。add(lag, turn) は端末を足す（turn は、入ったときに残っていた知らせ） */
  const rooms = (st, lead = 0) => {
    const worlds = [], lags = [], flips = [], mail = [], api = { worlds, flips, now: 50000 };
    api.add = (lag, turn) => { const w = makeWorld(st); if (turn) w.spin(lead, { ...turn }); worlds.push(w); lags.push(lag); flips.push(0); return w; };
    api.sim = (seconds, down = () => false) => {
      for (let i = 0; i < seconds * FPS; i++) {
        api.now += 1000 / FPS;
        while (mail.length && mail[0].at <= api.now) { const m = mail.shift(); worlds.forEach((w, k) => { if (k !== m.from) w.spin(lead, { ...m.turn }); }); }
        worlds.forEach((w, k) => {
          w.step(1 / FPS, api.now, down(api.now - lags[k]) ? [[-9, 0, 9, 1]] : []);
          const m = w.movers[lead]; if (m.flip) { m.flip = false; flips[k]++; mail.push({ at: api.now + 100, from: k, turn: m.turn }); }
        });
      }
    };
    api.same = what => worlds.forEach((w, k) => {
      w.movers.forEach((m, i) => assert.ok(sameBox(m.box, worlds[0].movers[i].box) && near(Math.sin(m.a), Math.sin(worlds[0].movers[i].a), 1e-6) && near(Math.cos(m.a), Math.cos(worlds[0].movers[i].a), 1e-6), `${what}：端末 ${k} の動く床 ${i} がそろわない`));
      w.crates.forEach((c, i) => assert.ok(['x', 'y', 'z'].every(a => near(c[a], worlds[0].crates[i][a], 0.02)), `${what}：端末 ${k} の箱 ${i} がそろわない (${c.x}, ${c.y}, ${c.z} / ${worlds[0].crates[i].x}, ${worlds[0].crates[i].y}, ${worlds[0].crates[i].z})`));
    });
    return api;
  };

  group('かんらんしゃ：ゴンドラは水平のまま、等間隔で円を回る（いちばん下が low、てっぺんが low＋2r）。場所は時刻だけで決まり、途中から始めた端末でも同じ。axis と period の正負で、回る向きが変わる', () => {
    const st = rotStage({ movers: [...wheel(0, 1, 4, 4, 4), ...wheel(0, 1, -6, 3, 3, { axis: 'x', period: -12000, w: 2, d: 2 })] });
    assert.deepEqual(lint(st), []);
    const a = makeWorld(st), b = makeWorld(st), T0 = 704000; let lo = 99, hi = -99;   // 704000 は 16000 の倍数：ゴンドラ 0 が、いちばん下
    for (let i = 1; i <= 16 * FPS; i++) {
      a.step(1 / FPS, T0 + i * 1000 / FPS, []); lo = Math.min(lo, a.movers[0].box.y1); hi = Math.max(hi, a.movers[0].box.y1);
      for (const m of a.movers.slice(0, 4)) { const k = m.box, [x, z] = mid(k); assert.ok(near(x, 0, 1e-9) && near(Math.hypot(z - 4, k.y1 - 5), 4, 1e-9) && near(k.x1 - k.x0, 3, 1e-9) && near(k.y1 - k.y0, 0.5, 1e-9) && near(k.z1 - k.z0, 3, 1e-9), 'ゴンドラが円から外れた・形が変わった'); }
    }
    assert.ok(near(lo, 1, 0.01) && near(hi, 9, 0.01), `ゴンドラの床が low〜low＋2r を回らない (${lo}〜${hi})`);
    for (let i = 0; i < 4; i++) { const p = a.movers[i].box, q = a.movers[(i + 1) % 4].box; assert.ok(near((mid(p)[1] - 4) * (mid(q)[1] - 4) + (p.y1 - 5) * (q.y1 - 5), 0, 1e-6), `ゴンドラ ${i} と次が、90 度離れていない`); }
    b.step(0, T0 + 16000, []);                                                    // 途中から始めた端末：はじめの 1 コマ（dt が 0 でも）で同じ場所
    a.movers.forEach((m, i) => assert.ok(sameBox(m.box, b.movers[i].box), `途中から始めた端末のゴンドラ ${i} が、同じ場所にない`));
    const c = makeWorld(st); c.step(0, 200, []);
    assert.ok(mid(c.movers[0].box)[1] > 4.01 && near(mid(c.movers[0].box)[0], 0, 1e-9), 'axis z（period が正）のゴンドラが、いちばん下で北へ動かない');
    assert.ok(mid(c.movers[4].box)[0] < -0.01 && near(mid(c.movers[4].box)[1], -6, 1e-9), 'axis x（period が負）のゴンドラが、いちばん下で西へ動かない');
  });

  group('かんらんしゃ：横の乗り場から歩いて乗れる。乗った人と置いた箱は、ゴンドラの上の同じ所で 1 周する。てっぺんの横の足場へ、歩いて下りられる', () => {
    const st = rotStage({ boxes: [floor, B(-3.2, 1, 4, 3, 3, 1), B(3.2, 9, 4, 3, 3, 0.5)], movers: wheel(0, 1, 4, 4, 4), crates: [{ x: -4.2, y: 1, z: 4.9, s: 0.8 }], cps: [CP(-3.2, 1, 4)] });
    assert.deepEqual(lint(st), []);
    const b = makeBot(st), { p, w } = b, g = w.movers[0], c = w.crates[0];
    b.hop(0, 3.5); assert.equal(p.on, g.box, `乗り場からゴンドラへ歩いて乗れない ${b.where()}`);
    run(b, 0.8);
    const off = () => [p.x - mid(g.box)[0], p.z - mid(g.box)[1]], o0 = off();
    move(c, mid(g.box)[0] + 0.9, g.box.y1, mid(g.box)[1] + 0.9); w.fit(c); b.tick(); b.tick();
    const cz = c.z - mid(g.box)[1]; let top = 0;                                  // 置いた箱は、次のコマにゴンドラにのる（その 1 コマぶん、ずれる）
    for (let i = 0; i < 16 * FPS; i++) { b.tick(); top = Math.max(top, p.y); assert.equal(p.on, g.box, `乗っている人が、ゴンドラから離れた ${b.where()}`); }
    assert.ok(near(off()[0], o0[0], 0.01) && near(off()[1], o0[1], 0.01) && near(top, 9, 0.02) && b.falls === 0, `1 周の間に、ゴンドラの上でずれた (${off()} / ${o0}) てっぺん ${top}`);
    assert.ok(c.on === g.box && near(c.x - mid(g.box)[0], 0.9, 0.01) && near(c.z - mid(g.box)[1], cz, 0.01) && near(c.y, g.box.y1, 0.01), `ゴンドラの上の箱が、一緒に回らない (${c.x}, ${c.y}, ${c.z})`);
    b.wait('ゴンドラがてっぺんに来る', () => g.box.y1 > 8.8, 17);
    b.go([3.2, 4]); assert.ok(near(p.y, 9) && b.falls === 0, `てっぺんの足場へ下りられない ${b.where()}`);
  });

  group('かんらんしゃ：条件（on）があれば、合っている間だけ回り、その場で止まる。2 台の端末（片方は 0.15 秒遅れて見える）と、止まっている間・回っている最中に入った端末が、知らせ（w.spin）で同じ角度にそろう。箱も同じゴンドラの同じ所', () => {
    const st = rotStage({ plates: [P(-9, 0, 9)], movers: wheel(0, 1, 4, 4, 4, { on: [0] }), crates: [{ x: -9, y: 0, z: 0, s: 0.8 }] });
    assert.deepEqual(lint(st), []);
    const r = rooms(st), a = r.add(0), g = a.movers[0]; r.add(150);
    r.sim(1);
    assert.ok(near(g.box.y1, 1, 1e-9) && near(mid(g.box)[1], 4, 1e-9) && !g.turn, '押す前から回っている');
    const t0 = r.now + 1000, t1 = t0 + 4000;
    r.sim(7, t => t >= t0 && t < t1); r.same('4 秒押して放したあと');
    assert.ok(near(g.turn.a, 0.25, 0.01) && !g.turn.run, `4 秒（1 周 16 秒の 1/4）押したのに、回った角度が 1/4 周でない (${g.turn.a})`);
    assert.deepEqual(r.flips, [2, 2], '条件が変わった知らせは、変わったコマに 1 回ずつ');
    const y = g.box.y1; r.sim(3); assert.ok(near(g.box.y1, y, 1e-9), '放したあとも回っている');
    r.add(0, g.turn); r.sim(0.5); r.same('止まっている間に入った端末'); assert.equal(r.flips[2], 0, '入っただけの端末が、知らせを書いた');
    const c = a.crates[0]; move(c, mid(g.box)[0] + 0.5, g.box.y1, mid(g.box)[1]); a.fit(c); r.sim(0.2);
    assert.equal(c.on, g.box, '検査の前提：箱がゴンドラにのっている');
    const rec = { p: [c.x - g.o[0], c.y - g.o[1], c.z - g.o[2]], m: 0 };              // ページの箱の知らせ（床からのずれと、床の番号）
    for (const w of r.worlds.slice(1)) { const k = w.crates[0], m = w.movers[rec.m]; [k.x, k.y, k.z] = rec.p.map((v, i) => v + m.o[i]); k.on = m.box; w.fit(k); }
    const t2 = r.now + 500; r.sim(2, t => t >= t2);
    const d = r.add(0, g.turn), dc = d.crates[0], dm = d.movers[rec.m];             // 回っている最中に入った端末：まだ 1 コマも進めていない（床のずれは 0）。箱は、知らせの床にのせる
    [dc.x, dc.y, dc.z] = rec.p.map((v, i) => v + dm.o[i]); dc.on = dm.box; d.fit(dc);
    r.sim(3, t => t >= t2 && t < t2 + 4000); r.sim(1); r.same('回っている最中に入った端末');
    assert.ok(dc.on === dm.box && c.on === g.box, '箱が、ゴンドラから落ちた');
    assert.ok(near(g.turn.a, 0.5, 0.01), `2 回めの 4 秒で、半周にならない (${g.turn.a})`);
    assert.deepEqual(r.flips, [4, 4, 2, 2]);
  });

  group('かんらんしゃ：軽い箱を持ったまま 1 周できる。仲間の頭の上の人は、上下にはついて行くが横へは運ばれず、頭からずり落ちてゴンドラの床に下りる。投げられてゴンドラに着地しても運ばれる。いちばん下のゴンドラの通り道に立っていても、はさまれない', () => {
    const st = rotStage({ movers: wheel(0, 1, 4, 4, 4), crates: [{ x: -9, y: 0, z: 0, s: 0.8 }] });
    let b = bot(st), { p, w } = b, g = w.movers[0], c = w.crates[0];
    const board = (dx = 0, dz = 0) => { b.wait('ゴンドラ 0 が下に来る', () => near(g.box.y1, 1, 0.03), 17); b.place(mid(g.box)[0] + dx, g.box.y1, mid(g.box)[1] + dz); b.tick(); assert.equal(p.on, g.box); };
    board(); move(c, p.x, p.y, p.z + 0.9); w.fit(c); b.tick(); b.face(c.x, c.z); assert.equal(p.grabStart(), c);
    run(b, 16); assert.ok(p.carry === c && p.on === g.box && b.falls === 0, `箱を持ったまま 1 周できない ${b.where()}`);
    p.grabEnd(); run(b, 1); assert.equal(c.on, g.box, '放した箱が、ゴンドラにのらない');

    b = bot(st); ({ p, w } = b); g = w.movers[0];                                   // 仲間はゴンドラのまん中、自分はその頭の上
    board(); b.friend = [p.x, p.y, p.z, 1]; w.extra = [head(b.friend)]; b.place(p.x, p.y + 1.3, p.z);
    let onHead = 0, slid = null;
    for (let i = 0; i < 16 * FPS; i++) { w.extra = [head(b.friend)]; b.tick(); if (p.on?.friend) onHead++; else slid ??= i / FPS; assert.ok([p.x, p.y, p.z].every(Number.isFinite)); }
    assert.ok(slid < 1.5 && p.on === g.box && b.falls === 0, `頭の上の人が、ゴンドラの床に下りない（頭の上に ${onHead / FPS} 秒、${slid} 秒でずり落ちた） ${b.where()}`);

    b = bot(st); ({ p, w } = b); g = w.movers[0];                                   // 投げられた（飛んでいる）人が、上がっていくゴンドラに着地する
    b.wait('ゴンドラ 0 が 9 時に来る', () => near(g.box.y1, 5, 0.1) && mid(g.box)[1] > 4, 17);
    Object.assign(p, { x: -1.4, y: g.box.y1 + 2.5, z: mid(g.box)[1], kvx: 2, kvz: 0, vy: 0, grounded: false, flung: true, on: null });
    b.wait('着地', () => p.grounded, 4); assert.equal(p.on, g.box, `投げられた人が、ゴンドラに着地しない ${b.where()}`);
    run(b, 3); assert.ok(p.on === g.box && b.falls === 0, '着地した人が、運ばれない');

    b = bot(st); ({ p, w } = b);                                                    // いちばん下のゴンドラ（底 0.5）が頭の高さを通る床の上
    b.place(0, 0, 4); run(b, 16);
    assert.equal(b.falls, 0, '下に立っていた人が、やり直しになった');
    const x = p.x, z = p.z; run(b, 1, -1, 0); assert.ok(Math.hypot(p.x - x, p.z - z) > 1, `ゴンドラの下から歩いて出られない ${b.where()}`);
  });

  group('メリーゴーラウンド：上の人と箱は、まん中のまわりを回る（場所も、体の向きも）。縁でも半径は変わらない。period が負なら逆回り。丸い床：四角の角には床がなく、横からは円の形で止まり、縁をつかんでよじ登れる', () => {
    const st = rotStage({ movers: [turntable(0, 0.2, 0, 3), turntable(8, 0.2, 8, 2, { period: -4000 })], crates: [{ x: 9, y: 0.2, z: 8, s: 0.8 }, { x: 0, y: 0.2, z: 0, s: 0.8 }], cps: [CP(-9, 0, -9)] });
    assert.deepEqual(lint(st), []);
    let b = bot(st), { p, w } = b, [m, n] = w.movers, [c, k] = w.crates;
    b.place(2, 0.2, 0); p.ry = 0; b.tick(); assert.equal(p.on, m.box);
    run(b, 2);                                                                    // 1 周 8 秒の 1/4：東（+x）にいた人は、南（-z）へ。北を向いていた体は、東を向く
    assert.ok(near(p.x, 0, 1e-6) && near(p.z, -2, 1e-6) && near(p.ry, Math.PI / 2, 1e-6) && near(p.y, 0.2), `1/4 周で、場所と向きが合わない (${p.x}, ${p.z}, 向き ${p.ry})`);
    const [cx, cz] = [c.x - 8, c.z - 8]; run(b, 1);                               // 逆回り（1 周 4 秒）の 1/4
    assert.ok(near(c.x - 8, -cz, 1e-6) && near(c.z - 8, cx, 1e-6) && near(Math.hypot(cx, cz), 1, 1e-6), `逆回りの床の箱が、合わない (${c.x}, ${c.z})`);
    assert.ok(near(k.x, 0, 1e-9) && near(k.z, 0, 1e-9) && k.on === m.box, 'まん中の箱が動いた');
    b.place(3.1, 0.2, 0); b.tick();                                               // 縁（半径より 0.1 外。足元の判定は 0.15 外まで）に立ったまま 3 周
    for (let i = 0; i < 24 * FPS; i++) { b.tick(); assert.ok(p.on === m.box && near(Math.hypot(p.x, p.z), 3.1, 1e-6), `縁の人が、半径からずれた・落ちた ${b.where()}`); }
    assert.equal(w.groundBox(2.2, 2.2, 0.2), m.box); assert.equal(w.groundBox(2.5, 2.5, 0.2), floor, '四角の角（円の外）に、床がある');

    const drum = rotStage({ movers: [turntable(0, 2, 0, 3, { h: 2 })], cps: [CP(-9, 0, -9)] });   // 高さ 2 の太鼓（底は地面）
    b = bot(drum); ({ p, w } = b); [m] = w.movers;
    b.place(-6, 0, 0); run(b, 3, 1, 0); assert.ok(p.x <= -3.3 + 1e-9 && p.x > -3.3 - 0.15, `太鼓の横（半径＋体の半径）で止まらない (x=${p.x})`);   // 手前に残るすき間は、1 コマに進む長さまで
    const edge = -Math.sqrt(3.3 ** 2 - 2.8 ** 2);
    b.place(-2.8, 0, -6); run(b, 3, 0, 1); assert.ok(p.z <= edge + 1e-9 && p.z > edge - 0.15, `太鼓に、円の形で当たらない（四角の角で止まった？） (z=${p.z})`);
    run(b, 1, -1, 0); assert.ok(p.x < -3.5, `太鼓の横から離れられない (x=${p.x})`);
    b.hoist([-3.7, 0], [0, 0]); run(b, 8.5);
    assert.ok(p.on === m.box && near(p.y, 2) && b.falls === 0, `回る太鼓の縁をつかんで、よじ登れない ${b.where()}`);
  });

  group('メリーゴーラウンド：縁での乗り降り（岸とのすき間 0.3。縁の速さ 毎秒 4.7m）。真上に跳ぶと、その場に下りる（床だけが回る）。広場の中の一段高い床にも、歩いて乗り降りできる', () => {
    const isle = period => ({ name: '回る島', kill: -12, boxes: [B(0, 0, -5.3, 4, 4, 1), B(0, 0, 5.3, 4, 4, 1)], plates: [], movers: [turntable(0, 0, 0, 3, { period })], crates: [], cps: [CP(0, 0, -5.3)], goal: { x: 0, y: 0, z: 6 } });
    const island = isle(8000); assert.deepEqual(lint(island), []);
    let b = makeBot(isle(4000)), { p, w } = b, [m] = w.movers, rode = false;        // 速い床（縁は毎秒 4.7m）を、岸から岸へ、まっすぐ歩いて渡る
    hold(b, '速いメリーゴーラウンドを渡る', 0, 1, () => { rode ||= p.on === m.box; return p.on === w.stage.boxes[1]; }, 8);
    assert.ok(rode && b.falls === 0, `速い床を渡る間に落ちた ${b.where()}`);
    b = makeBot(island); ({ p, w } = b); [m] = w.movers;
    hold(b, 'メリーゴーラウンドに乗る', 0, 1, () => p.on === m.box);
    hold(b, 'まん中の近くまで歩く', 0, 1, () => Math.hypot(p.x, p.z) < 2.2); run(b, 6);
    assert.ok(p.on === m.box && b.falls === 0, `乗ったあと、落ちた ${b.where()}`);
    b.go([0, 5.3]); assert.ok(p.on === island.boxes[1] && b.falls === 0, `向こう岸へ下りられない ${b.where()}`);
    b.place(0, 0, -2.9); b.tick(); const [x, z] = [p.x, p.z]; p.jump(); b.tick();
    b.wait('着地', () => p.grounded, 3);
    assert.ok(p.on === m.box && Math.hypot(p.x - x, p.z - z) < 0.2, `真上に跳んだのに、回された (${p.x - x}, ${p.z - z})`);

    const plaza = rotStage({ movers: [turntable(0, 0.2, 0, 3)], cps: [CP(-9, 0, -9)] });
    b = bot(plaza); ({ p, w } = b); [m] = w.movers;
    b.place(-5, 0, 0); hold(b, '広場から乗る', 1, 0, () => p.on === m.box && near(p.y, 0.2));
    run(b, 1); const ry = p.ry; run(b, 1); assert.ok(Math.abs(p.ry - ry) > 0.5, '乗っても回らない');
    b.go([0, -6]); assert.ok(p.on === floor && near(p.y, 0) && b.falls === 0, `広場へ下りられない ${b.where()}`);
  });

  group('メリーゴーラウンド：条件（on）があれば、合っている間だけ回る。2 台の端末と、あとから入った端末が、知らせ（w.spin）と、床から見た箱の場所（w.deck）で、同じ形にそろう。条件のない床も、あとから入った端末で箱がそろう', () => {
    const st = rotStage({ plates: [P(-9, 0, 9)], movers: [turntable(0, 0.2, 0, 3, { on: [0] }), turntable(7, 0.2, -6, 2, { period: -5000 })], crates: [{ x: 1.5, y: 0.2, z: 0, s: 0.8 }, { x: 7, y: 0.2, z: -5, s: 0.8 }, { x: 7, y: 0.2, z: -7, s: 0.8 }], cps: [CP(-9, 0, -9)] });   // 箱 2 は、だれも動かさない（知らせがない）
    assert.deepEqual(lint(st), []);
    const r = rooms(st), a = r.add(0), [m, n] = a.movers, [c, k] = a.crates; r.add(150);
    r.sim(1); assert.ok(near(c.x, 1.5, 1e-9) && near(c.z, 0, 1e-9) && !m.da, '押す前から回っている');
    const t0 = r.now + 500; r.sim(4, t => t >= t0 && t < t0 + 2000); r.same('2 秒押して放したあと');
    assert.ok(near(c.x, 0, 0.05) && near(c.z, -1.5, 0.05), `2 秒（1 周 8 秒の 1/4）で、箱が 1/4 周していない (${c.x}, ${c.z})`);
    assert.deepEqual(r.flips, [2, 2]);
    const rec = (w, i) => { const c = w.crates[i], k = c.on.m, [x, z] = w.deck(k, c.x, c.z, true); return { p: [x, c.y, z], m: w.movers.indexOf(k) }; };   // ページの箱の知らせ：回る床から見た場所
    const put = (w, i, d) => { const c = w.crates[i], k = w.movers[d.m], [x, z] = w.deck(k, d.p[0], d.p[2]); move(c, x, d.p[1], z); c.on = k.box; w.fit(c); };
    const recs = [rec(a, 0), rec(a, 1)];
    assert.ok(near(recs[0].p[0], 1.5, 0.01) && near(recs[0].p[2], 0, 0.01), `床から見た箱の場所が、置いた場所でない (${recs[0].p})`);
    const t1 = r.now + 500; r.sim(1.5, t => t >= t1);
    const d = r.add(0, m.turn); recs.forEach((q, i) => put(d, i, q));             // 回っている最中に入った端末（まだ 1 コマも進めていない）。はじめから床にのっていて、だれも動かしていない箱 2 も、同じ所へ回る
    r.sim(2, t => t >= t1 && t < t1 + 2500); r.sim(1); r.same('回っている最中に入った端末');
    assert.ok(d.crates[0].on === d.movers[0].box && d.crates[1].on === d.movers[1].box, '箱が床から落ちた');
    assert.deepEqual(r.flips, [4, 4, 2]);
  });

  group('メリーゴーラウンドで 4 人：軽い箱を持ったまま回れる。重い箱をつかんだまま（動かす人も、引かれる人も）回れる。仲間の頭の上の人は運ばれず、ずり落ちて床に下りる。投げられて着地しても回る', () => {
    const st = rotStage({ movers: [turntable(0, 0.2, 0, 4, { period: 6000 })], crates: [{ x: 2, y: 0.2, z: 0, s: 0.8 }, { x: -2, y: 0.2, z: 0, s: 1.4, heavy: true }], cps: [CP(-9, 0, -9)] });
    let b = bot(st), { p, w } = b, [m] = w.movers, [c, h] = w.crates;
    b.place(c.x - 1, 0.2, c.z); b.tick(); b.face(c.x, c.z); assert.equal(p.grabStart(), c);
    run(b, 12); assert.ok(p.carry === c && p.on === m.box && near(Math.hypot(c.x - p.x, c.z - p.z), 0.75, 0.01) && b.falls === 0, `軽い箱を持ったまま回れない ${b.where()}`);
    p.grabEnd(); run(b, 1); assert.equal(c.on, m.box);
    for (const drag of ['drive', 'follow']) {                                     // 重い箱をつかんだまま半周：手が離れず、箱との位置の差も一緒に回る
      b.place(h.x + 1.2, 0.2, h.z); b.tick(); b.face(h.x, h.z); assert.equal(p.grabStart(), h);
      const gap = Math.hypot(p.x - h.x, p.z - h.z);
      for (let i = 0; i < 3 * FPS; i++) { w.step(1 / FPS, b.now + (i + 1) * 1000 / FPS, [[p.x, p.y, p.z]]); p.step(1 / FPS, 0, 0, drag); }
      assert.ok(p.carry === h && p.on === m.box && near(Math.hypot(p.x - h.x, p.z - h.z), gap, 1e-6) && h.on === m.box, `重い箱をつかんだまま（${drag}）回れない ${b.where()}`);
      p.grabEnd();
    }
    b = bot(st); ({ p, w } = b); [m] = w.movers;                                    // 仲間は縁の近く、自分はその頭の上
    b.friend = [3, 0.2, 0, 1]; b.place(3, 1.5, 0); let slid = null;
    for (let i = 0; i < 6 * FPS; i++) { w.extra = [head(b.friend)]; b.tick(); if (!p.on?.friend) slid ??= i / FPS; }
    assert.ok(near(Math.hypot(b.friend[0], b.friend[2]), 3, 1e-6) && slid < 1 && p.on === m.box && b.falls === 0, `頭の上の人が、床に下りない（${slid} 秒でずり落ちた） ${b.where()}`);
    Object.assign(p, { x: -8, y: 0.3, z: 0, kvx: 6, kvz: 0, vy: 5, grounded: false, flung: true, on: null });   // 投げられて、回る床に着地する
    b.wait('着地', () => p.grounded, 4); assert.equal(p.on, m.box, `投げられた人が、床に着地しない ${b.where()}`);
    const ry = p.ry; run(b, 1); assert.ok(Math.abs(p.ry - ry) > 0.5 && p.on === m.box, '着地した人が回らない');
  });

  group('回るものの点検：ゴンドラが箱の中を通る輪・先頭の欠けた輪・period 0・同じ高さの箱に重なったメリーゴーラウンドを見つける。つないだステージでも、輪と条件の番号が合う', () => {
    const ok = rotStage({ plates: [P(-9, 0, 9)], movers: [...wheel(0, 1, 4, 4, 4, { on: [0] }), turntable(-7, 0.2, -4, 2)], cps: [CP(9, 0, -9)] });
    assert.deepEqual(lint(ok), []);
    const bad = (o, word) => { const out = lint({ ...ok, ...o }); assert.ok(out.some(t => t.includes(word)), `点検が「${word}」を見つけない：${out.join('／') || '（何も出ない）'}`); };
    bad({ boxes: [floor, B(0, 3, 9.5, 3, 3, 1)] }, '箱 1 の中を通る');               // 輪の向き（北）の、3 時より下に置いた乗り場：下りてくるゴンドラが通る
    bad({ movers: wheel(0, 0.3, 4, 4, 4) }, '箱 0 の中を通る');                     // low が低すぎて、ゴンドラの底（厚さ 0.5）が地面に入る
    bad({ movers: wheel(0, 1, 4, 4, 4).slice(1) }, '輪の先頭から続けて');
    bad({ movers: wheel(0, 1, 4, 4, 4, { period: 0 }) }, 'period が 0');
    bad({ movers: [turntable(-7, 0, -4, 2)] }, '同じ高さの箱 0');
    assert.deepEqual(lint({ ...ok, boxes: [floor, B(-3.2, 1, 4, 3, 3, 1), B(0, 5, 11.1, 3, 3, 1)] }), [], '輪の横の乗り場・3 時の高さの足場（ゴンドラの外の縁から 0.1m）まで、まちがいにした');
    const half = () => ({ ...ok, sky: ['#000', '#000'] }), j = join(kit, { name: 'j', first: ['x', half], second: ['y', half], off: [100, 50], link: () => ({ boxes: [floor], cps: [CP(0, 0, 30, 'l')] }) });
    assert.deepEqual(lint(j), []);
    const w = makeWorld(j), g = w.movers[5], t = w.movers[9];                       // 後半の輪（動く床 5〜8）と、メリーゴーラウンド（9）
    assert.ok(w.movers.slice(5, 9).every(m => m.lead === g) && t.lead === t && g.on[0] === 1 && near(mid(g.b)[0], 100) && near(mid(t.b)[1], 46) && t.b.round === 2, 'つないだステージで、輪の先頭・条件の番号・場所が合わない');
    w.step(1 / FPS, 1000, [[91, 0, 59, 1]]); assert.ok(g.flip && !w.movers[0].flip, '後半のふみ板で、後半の輪だけが回りはじめない');
  });
}

/* ── たいまつ・氷の壁・つらら（熱で、とける・落ちる）。どれも、毎秒 60・30・20 コマのそれぞれで動かす ── */
{
  const { makePlayer, HEAT_R, HEAT_T } = await import('../apps/gallery/adventure-world.js');
  const { torch, frozen, icicle, crumble, water } = kit, FPSES = [60, 30, 20];
  const stage = o => ({ name: '熱の検査', kill: -12, plates: [], movers: [], crates: [], cps: [CP(0, 0, 0)], goal: { x: 99, y: 0, z: 99 }, ...o });
  // 1 台の端末。others は、いることにした仲間の足 [x, y, z, 重さ]。heads は、仲間の体の箱にもなる仲間（頭の上に乗れる。ページの w.extra と同じ）
  const sim = (st, fps, x, y, z) => {
    const w = makeWorld(st), p = makePlayer(w), s = { w, p, fps, t: 0, now: 0, others: [], heads: [], falls: 0 };
    Object.assign(p, { x, y, z, vy: 0, grounded: true });
    s.tick = (n = 1, mx = 0, mz = 0) => {
      for (let i = 0; i < n; i++) {
        s.now += 1000 / fps; s.t += 1 / fps;
        w.extra = s.heads.map(q => ({ x0: q[0] - 0.25, x1: q[0] + 0.25, z0: q[2] - 0.25, z1: q[2] + 0.25, y0: q[1], y1: q[1] + 1.3, friend: true }));
        w.step(1 / fps, s.now, [[p.x, p.y, p.z, p.carry && !p.carry.heavy ? 2 : 1], ...s.others, ...s.heads]); p.step(1 / fps, mx, mz);
        if (p.carry) w.fit(p.carry);
        if (p.events.includes('fell')) s.falls++;
        p.events.length = 0;
      }
    };
    s.sec = (t, mx, mz) => s.tick(Math.round(t * fps), mx, mz);
    s.until = (what, pred, sec = 20) => { for (let i = 0; !pred(); i++) { assert.ok(i < sec * fps, `${fps} コマ：「${what}」にならない (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`); s.tick(); } return s.t; };
    s.take = c => { p.ry = Math.atan2(c.x - p.x, c.z - p.z); s.tick(); assert.equal(p.grabStart(), c, `${fps} コマ：箱をつかめない`); s.tick(); };   // 箱 c のほうを向いて、つかむ
    return s;
  };
  const inside = (p, b) => p.x > b.x0 - 0.3 && p.x < b.x1 + 0.3 && p.z > b.z0 - 0.3 && p.z < b.z1 + 0.3 && b.y1 > p.y + 0.35 && b.y0 < p.y + 1.4;   // 体が箱に重なっている
  /* 部屋のまねごと（ページと同じ決まり）：置いて止まった箱・着いたつらら・さがりなおしたつららは "c<番号>"、とけた氷の壁・割れた板は "b<番号>" を書く。
     ほかの端末は、まだ読んでいない知らせだけを読む（つららは w.icicle、氷の壁は w.smash、軽い箱はその場所に置く）。仲間が持っている軽い箱は、仲間の手元に合わせる */
  const room = () => {
    const items = {}, seen = new Map(); let nonce = 0;
    const of = s => seen.get(s) || seen.set(s, {}).get(s);
    const read = s => {
      for (const [key, d] of Object.entries(items)) {
        if (of(s)[key] === d.n) continue;
        of(s)[key] = d.n;
        const c = key[0] === 'c' ? s.w.crates[+key.slice(1)] : null;
        if (c?.icicle) s.w.icicle(c, d.p); else if (c && !c.held) { [c.x, c.y, c.z] = d.p; c.vy = 0; s.w.fit(c); }
        if (key[0] === 'b' && !s.w.broken.has(+key.slice(1))) s.w.smash(+key.slice(1));
      }
    };
    // 書いた知らせの数を返す
    const write = s => {
      let n = 0;
      for (const c of s.w.crates) if (c.moved && !c.held && (c.on || c.icicle && !c.fell)) { c.moved = false; items['c' + c.id] = { p: [c.x, c.y, c.z], n: of(s)['c' + c.id] = ++nonce }; n++; }
      for (const i of s.w.smashed) { items['b' + i] = { n: of(s)['b' + i] = ++nonce }; n++; }
      s.w.smashed.length = 0; return n;
    };
    // a の持っている軽い箱を、b の端末に写す
    const carry = (a, b) => { for (const c of b.w.crates) { const k = a.w.crates[c.id]; if (a.p.carry === k && !k.heavy) { c.held = 'a'; [c.x, c.y, c.z] = [k.x, k.y, k.z]; b.w.fit(c); } else if (c.held === 'a') c.held = null; } };
    return { items, read, write, carry };
  };

  // 氷の壁（x 4.5〜5.5、高さ 3）と、その面から d m 西に置いたたいまつ
  const wallStage = (d, more = {}) => stage({ boxes: [floor, frozen(B(5, 3, 0, 1, 4, 3))], crates: [torch(4.5 - d, 0, 0)], ...more });
  group('氷の壁：たいまつのまん中から 2m 以内に 2 秒あると、とけてなくなる（2.1m では、とけない）。途中で離すと、同じ速さで凍りなおす。とけた所は通れる', () => {
    assert.deepEqual([HEAT_R, HEAT_T], [2, 2]);
    for (const fps of FPSES) {
      for (const d of [0.4, 2]) {
        const s = sim(wallStage(d), fps, -8, 0, -8), { w } = s, t = s.until('とける', () => w.broken.has(1), 4);
        assert.ok(Math.abs(t - 2) < 0.06 && w.smashed.join() === '1' && !w.list.includes(w.stage.boxes[1]), `${fps} コマ：${d}m のたいまつで、とけるまで ${t.toFixed(2)} 秒`);
        s.sec(1); assert.equal(w.smashed.join(), '1', 'とけた知らせが、2 回出た');
      }
      const far = sim(wallStage(2.1), fps, -8, 0, -8); far.sec(5);
      assert.ok(!far.w.broken.has(1) && far.w.frost[0].t === 0, `${fps} コマ：2.1m のたいまつで、とけた`);
      // 1.5 秒あたためて、1 秒離す：0.5 秒ぶん残る。もどすと、あと 1.5 秒ではなく、0 から 2 秒（凍りなおしたあと）
      const s = sim(wallStage(1), fps, -8, 0, -8), { w } = s, [c] = w.crates, f = w.frost[0];
      s.sec(1.5); assert.ok(near(f.t, 1.5, 0.06) && !w.broken.has(1));
      move(c, -6, 0, 0); w.fit(c); s.sec(1); assert.ok(near(f.t, 0.5, 0.06), `${fps} コマ：離した氷の壁が、凍りなおさない (${f.t})`);
      s.sec(2); assert.equal(f.t, 0);
      move(c, 3.5, 0, 0); w.fit(c); s.sec(1.9); assert.ok(!w.broken.has(1)); s.sec(0.2); assert.ok(w.broken.has(1), `${fps} コマ：もどしたたいまつで、とけない`);
      s.p.ry = Math.PI / 2; Object.assign(s.p, { x: 2, z: 1.2 }); s.sec(3, 1, 0);       // とけた所を、歩いて通る
      assert.ok(s.p.x > 6 && s.falls === 0, `${fps} コマ：とけた氷の壁を通れない (x=${s.p.x})`);
    }
  });

  group('たいまつ：持ったままでも、あたためる（壁の面から体のまん中まで 2.5〜2.75m で、とけはじめる）。うすい壁ごしにも、とどく。氷の壁の上に立つ人は、とけると床に下りるだけ', () => {
    for (const fps of FPSES) {
      const s = sim(wallStage(5.5), fps, -2.2, 0, 0), { w, p } = s, f = w.frost[0];
      s.take(w.crates[0]); assert.ok(p.carry?.torch && f.t === 0);
      for (let i = 0; f.t === 0; i++) { assert.ok(i < 6 * fps, 'とけはじめない'); s.tick(1, 1, 0); }
      const d = 4.5 - p.x; assert.ok(d > 2.45 && d < 2.76, `${fps} コマ：持ったたいまつで、とけはじめる距離 ${d.toFixed(2)}`);
      s.sec(2.1); assert.ok(w.broken.has(1) && p.carry, `${fps} コマ：持ったままでは、とけない`);
      // 厚さ 1m の石の壁（x 2.5〜3.5）の向こうの氷の壁（面は x 4.5）：壁に体を押しつけて持つと、たいまつ（体の 0.75m 前）から 1.55m で、とどく
      const k = sim(wallStage(5.5, { boxes: [floor, frozen(B(5, 3, 0, 1, 4, 3)), B(3, 3, 0, 1, 8, 3)] }), fps, -2.2, 0, 0);
      k.take(k.w.crates[0]); k.sec(4, 1, 0);
      assert.ok(k.p.x < 2.21 && k.w.broken.has(1), `${fps} コマ：1m の壁ごしに、熱がとどかない（とどくことを、作る人に知らせてある）`);
      // 氷の壁（高さ 1）の上に立つ人：とけると、床に下りる（やり直しにならない）
      const q = sim(stage({ boxes: [floor, frozen(B(5, 1, 0, 2, 2, 1))], crates: [torch(3.4, 0, 0)] }), fps, 5, 1, 0);
      q.sec(2.5); assert.ok(q.w.broken.has(1) && q.p.grounded && near(q.p.y, 0) && q.falls === 0, `${fps} コマ：とけた氷の壁の上の人が、床に下りない`);
    }
  });

  group('なくしたたいまつ：穴に落とす・ただの水に落とす・のこぎりの上に置くと、火のついたまま元の場所へ戻る。おもさ板では軽い箱と同じ（置いて 1、持った人が 2）', () => {
    for (const fps of FPSES) {
      const st = stage({ boxes: [floor, saw(8, 0, 8), frozen(B(-5, 3, 0, 1, 4, 3))], plates: [WP(0, 0, -6, 2)], movers: [water(0, 20, 8, 8, -0.2, -4)], crates: [torch(-3.4, 0, 6)] });
      const s = sim(st, fps, 0, 0, 0), { w } = s, [c] = w.crates, home = () => near(c.x, -3.4) && near(c.y, 0) && near(c.z, 6) && !!c.on;
      for (const [x, y, z] of [[20, 0, 0], [0, 0, 20], [8, 0.6, 8]]) { move(c, x, y, z); w.fit(c); s.sec(3); assert.ok(home() && c.moved, `${fps} コマ：(${x}, ${z}) でなくしたたいまつが、元の場所へ戻らない (${c.x}, ${c.y}, ${c.z})`); c.moved = false; }
      move(c, -3.4, 0, 0); w.fit(c); s.sec(2.1); assert.ok(w.broken.has(2), `${fps} コマ：戻ったあとのたいまつで、とけない`);
      move(c, 0, 0, -6); w.fit(c); s.sec(0.5); assert.ok(w.plates[0].load === 1 && !w.plates[0].down);
      Object.assign(s.p, { x: 0, z: -7.3 }); s.take(c); s.sec(0.5); assert.ok(w.plates[0].load === 2 && w.plates[0].down, `${fps} コマ：たいまつを持った人が、おもさ板で 2 にならない`);
    }
  });

  group('氷の壁の部屋の知らせ：とけた壁は、板張りと同じ "b<番号>" でそろう。あとから入った端末でも消えている。知らせでとけた壁は、もう一度とけたことにならない', () => {
    for (const fps of FPSES) {
      const st = wallStage(5.5), a = sim(st, fps, -2.2, 0, 0), b = sim(st, fps, -8, 0, 8), net = room(); let fired = 0;
      a.take(a.w.crates[0]);
      for (let i = 0; i < 7 * fps; i++) {
        a.tick(1, a.p.x < 2.5 ? 1 : 0, 0); net.carry(a, b); b.others = [[a.p.x, a.p.y, a.p.z, 2]]; b.tick();
        fired += net.write(a); if (i % 3 === 0) net.read(b);                           // b は、3 コマに 1 回だけ読む（遅れて届く）
        fired += net.write(b); net.read(a);
      }
      assert.ok(a.w.broken.has(1) && b.w.broken.has(1) && fired >= 1 && fired <= 2, `${fps} コマ：2 台で、とけた知らせの数 ${fired}`);
      const late = sim(st, fps, 0, 0, 0); net.read(late); late.sec(1);              // あとから入った端末（この端末のたいまつは、まだ元の場所）
      assert.ok(late.w.broken.has(1) && late.w.smashed.length === 0 && !late.w.list.includes(late.w.stage.boxes[1]), `${fps} コマ：あとから入った端末で、氷の壁が残っている・とけたことになった`);
      const c = sim(st, fps, 0, 0, 0); c.sec(1); assert.ok(!c.w.broken.has(1)); net.read(c); c.tick();   // たいまつが遠くに見えている端末でも、知らせだけでとける
      assert.ok(c.w.broken.has(1) && c.w.smashed.length === 0);
    }
  });

  // つらら：上面 6 の天井（下面 5。x -2〜2、z 3〜7）から、(0, 5) にさがる。長さ h（下面は 5 − h）。たいまつは (tx, 0, 5)
  const dropStage = (h, tx = 1.2, more = {}) => stage({ boxes: [floor, B(0, 6, 5, 4, 4, 1)], crates: [torch(tx, 0, 5), icicle(0, 5, 5, h)], ...more });
  group('つらら：あたためて 2 秒で、真下へ落ち、着いた所に柱として立つ（太さ 1・長さ h の箱）。つかめない・押せない。落ちる所は、どのコマ数でも同じ', () => {
    for (const fps of FPSES) {
      const cold = sim(dropStage(3, 6), fps, -8, 0, -8); cold.sec(4); assert.ok(!cold.w.crates[1].fell && cold.w.crates[1].t === 0 && near(cold.w.crates[1].y, 2));
      const s = sim(dropStage(3), fps, -8, 0, -8), { w, p } = s, c = w.crates[1];         // 下面は床から 2m。置いたたいまつ（まん中の高さ 0.4）から、ななめに 1.75m
      assert.ok(near(c.y, 2) && near(c.box.y1, 5) && near(c.box.x1 - c.box.x0, 1) && c.heavy, '検査の前提：さがっているつららの箱');
      const t0 = s.until('落ちはじめる', () => c.fell, 3); assert.ok(Math.abs(t0 - 2) < 0.06, `${fps} コマ：落ちはじめるまで ${t0.toFixed(2)} 秒`);
      const t1 = s.until('着く', () => c.on, 2) - t0; assert.ok(t1 > 0.55 && t1 < 0.8, `${fps} コマ：2m 落ちるのに ${t1.toFixed(2)} 秒`);
      assert.ok(near(c.x, 0, 1e-9) && near(c.z, 5, 1e-9) && c.y === 0 && near(c.box.y1, 3) && c.on === floor && c.moved, `${fps} コマ：着いた場所 (${c.x}, ${c.y}, ${c.z})`);
      s.sec(3); assert.ok(c.y === 0 && c.fell, '立ったつららが動いた');
      Object.assign(p, { x: -1.2, y: 0, z: 5, ry: Math.PI / 2 }); s.tick();
      assert.equal(p.grabStart(), null, 'つららをつかめた'); assert.ok(!p.carry); p.grabEnd(); s.sec(1, 1, 0);
      assert.ok(near(c.x, 0, 1e-9) && p.x < -0.79 && p.x > -0.9, `${fps} コマ：つららを押せた・めり込んだ (${c.x}, ${p.x})`);
    }
  });

  group('つららの段：長さ 1.1 は跳んで乗れる（たいまつを持っていても）。1.6 は立ったままつかんで登れる。2.4 は跳んでつかめば登れる。2.9 は 1 人では登れない', () => {
    for (const fps of FPSES) for (const [h, how, ok] of [[1.1, 'jump', true], [1.1, 'torch', true], [1.6, 'grab', true], [2.4, 'hoist', true], [2.9, 'hoist', false]]) {
      const s = sim(stage({ boxes: [floor, B(0, 10, 5, 4, 4, 1)], crates: [torch(0.4, 0, 8.4), icicle(0, 9, 5, h)] }), fps, 0.4, 0, 9.6), { w, p } = s, c = w.crates[1];
      w.icicle(c, [0, 0, 5]); s.tick();                                              // もう落ちて、床に立っている
      if (how === 'torch') s.take(w.crates[0]);
      Object.assign(p, { x: how === 'grab' || how === 'hoist' ? -1 : -2.2, z: 5, ry: Math.PI / 2 }); s.tick();
      if (how === 'grab') p.grabStart(); else if (how === 'hoist') { p.jump(); p.grabStart(); }
      for (let i = 0, jumped = false; i < 5 * fps && !(p.grounded && p.y > h - 0.01); i++) { if (!jumped && p.x > -1.4 && how !== 'grab') { p.jump(); jumped = true; } s.tick(1, 1, 0); }
      const up = p.grounded && near(p.y, h) && p.on === c.box;
      assert.equal(up, ok, `${fps} コマ：長さ ${h} のつららに、${how} で${ok ? '登れない' : '登れた'} (y=${p.y.toFixed(2)})`);
      if (how === 'torch') assert.ok(p.carry?.torch, 'たいまつを落とした');
    }
  });

  group('つららの重さ：おもさ板（need 2）とふみ板を、1 本で押す（重い箱と同じ 2）。くずれる床に落ちると、床ごと落ちて、元の天井にさがりなおす。板張り（太さ 1m 以上）は割って、その下に立つ', () => {
    for (const fps of FPSES) {
      const s = sim(dropStage(3, 1.6, { plates: [WP(0, 0, 5, 2), P(0, 0, 5)] }), fps, -8, 0, -8), { w } = s, c = w.crates[1];   // たいまつは、おもさ板（x 1.35 まで）の外
      s.sec(1.9); assert.ok(!w.plates[0].down && w.plates[0].load === 0 && !w.plates[1].down, 'さがっているつららが、板を押した');
      s.until('着く', () => c.on, 3); s.sec(0.2);
      assert.ok(w.plates[0].down && w.plates[0].load === 2 && w.plates[1].down, `${fps} コマ：着いたつららが、おもさ板を押さない（重さ ${w.plates[0].load}）`);
      // くずれる床（上面 0。x -1.5〜1.5、z 4〜6）の上に落ちる：1 秒後に床が落ち、つららも kill より下へ → 元の場所にさがりなおす
      const k = sim(stage({ boxes: [B(0, 0, 9, 6, 6, 1), B(0, 6, 5, 4, 4, 1)], movers: [crumble(0, 0, 5)], crates: [torch(0, 0, 6.5), icicle(0, 5, 5, 3)], cps: [CP(0, 0, 10)] }), fps, 0, 0, 10.5), i = k.w.crates[1];
      k.until('くずれる床に着く', () => i.on?.m, 4); k.until('さがりなおす', () => !i.fell, 6);
      assert.ok(near(i.y, 2) && i.t === 0 && i.moved && i.on == null, `${fps} コマ：落ちたつららが、元の場所にさがりなおさない (${i.y})`);
      // 板張りの床（上面 2）の上に落ちる：割って、下の床に立つ
      const b = sim(stage({ boxes: [floor, B(0, 6, 5, 4, 4, 1), planks(B(0, 2, 5, 3, 3, 0.3))], crates: [torch(1.2, 2, 5), icicle(0, 5, 5, 1.1)] }), fps, -8, 0, -8), j = b.w.crates[1];
      b.until('床に着く', () => j.on === floor, 5); assert.ok(b.w.broken.has(2) && j.y === 0, `${fps} コマ：落ちたつららが、板張りを割らない`);
    }
  });

  group('つららの下の人：落ちてきても、やり直しにならず、横へ押し出される（崖の外より、足場のあるがわへ）。仲間の体はすり抜けて床に立つ。せまい穴の底にいた人は、つららの上へ出る', () => {
    for (const fps of FPSES) {
      const s = sim(dropStage(3), fps, 0.1, 0, 5), { w, p } = s, c = w.crates[1];         // 真下（少し東）に立つ。仲間も 1 人、真下にいる
      s.heads = [[-0.2, 0, 5.2, 1]]; s.until('着く', () => c.on, 4); s.sec(0.5);
      assert.ok(c.on === floor && c.y === 0 && s.falls === 0 && !inside(p, c.box) && p.grounded && near(p.y, 0), `${fps} コマ：下にいた人 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})・つらら y=${c.y}`);
      // 崖のふち：つららは x 11〜12（広場は x 12 まで）。東へ出るのがいちばん近い所（x 11.8）に立っていても、崖の外へは出ない
      const e = sim(stage({ boxes: [floor, B(11.5, 6, 5, 3, 4, 1)], crates: [torch(10.3, 0, 5), icicle(11.5, 5, 5, 3)] }), fps, 11.8, 0, 5), i = e.w.crates[1];
      e.until('着く', () => i.on, 4); e.sec(1);
      assert.ok(e.falls === 0 && e.p.grounded && near(e.p.y, 0) && !inside(e.p, i.box), `${fps} コマ：崖のふちで、外へ押し出された (${e.p.x.toFixed(2)}, ${e.p.y.toFixed(2)}, ${e.p.z.toFixed(2)})`);
      // 1.2m 四方の穴（深さ 1.5）の底に立つ人：つらら（長さ 1.5）が、ふたになる。四方が壁なので、つららの上へ出る
      const pit = [B(-6.6, 1.5, 0, 12, 24, 2.5), B(6.6, 1.5, 0, 12, 24, 2.5), B(0, 1.5, 6.3, 1.2, 11.4, 2.5), B(0, 1.5, -6.3, 1.2, 11.4, 2.5), B(0, 0, 0, 1.2, 1.2, 1)];
      const q = sim(stage({ boxes: [...pit, B(0, 5.5, 0, 3, 3, 1)], crates: [torch(1.6, 1.5, 0), icicle(0, 4.5, 0, 1.5)], cps: [CP(-6, 1.5, 0)] }), fps, 0, 0, 0), k = q.w.crates[1];
      q.until('穴に着く', () => k.on, 6); q.sec(0.5);
      assert.ok(k.y === 0 && q.falls === 0 && near(q.p.y, 1.5) && q.p.on === k.box, `${fps} コマ：穴の底の人が、つららの上へ出ない (${q.p.x.toFixed(2)}, ${q.p.y.toFixed(2)}, ${q.p.z.toFixed(2)})`);
    }
  });

  group('つららの足元：箱の上に落ちれば、その上に立つ（箱を持ち去れば、床まで落ちる）。動く床に落ちれば、運ばれる。足場がなければ、元の天井にさがりなおす（こわれない）', () => {
    for (const fps of FPSES) {
      const s = sim(dropStage(3, 0), fps, -1.25, 0, 5), { w } = s, [t, c] = w.crates;      // たいまつを、真下に置いてある
      s.until('たいまつの上に着く', () => c.on === t.box, 4); assert.ok(near(c.y, 0.8) && c.moved);
      c.moved = false; s.take(t); s.until('床に着く', () => c.on === floor, 2); assert.ok(c.y === 0 && c.moved, `${fps} コマ：足元の箱がなくなっても、落ちない`);
      // 動く床（上面 0.5。ふみ板で東へ 6m）の上に落ちる：床と一緒に運ばれる
      const lift = { b: B(0, 0.5, 5, 3, 3, 0.5, 3), to: [6, 0, 0], mode: 'hold', on: [0] };
      const m = sim(stage({ boxes: [floor, B(0, 6, 5, 4, 4, 1)], plates: [P(-9, 0, -9)], movers: [lift], crates: [torch(-2, 0, 5), icicle(0, 5, 5, 3.5)] }), fps, -8, 0, 8), i = m.w.crates[1];
      m.until('動く床に着く', () => i.on?.m, 5); assert.ok(near(i.y, 0.5) && near(i.x, 0));
      m.others = [[-9, 0, -9, 1]]; m.sec(3); assert.ok(i.on?.m && near(i.x, 6, 1e-6) && near(i.y, 0.5), `${fps} コマ：動く床の上のつららが、運ばれない (${i.x})`);
      // 下に何もない：kill より下で、さがりなおす。たいまつがそばにある間は、落ちる・さがるをくり返すだけ
      const v = sim(stage({ boxes: [B(-4, 0, 0, 6, 6, 1), B(0, 6, 0, 2.5, 3, 1)], crates: [torch(-1.6, 0, 0), icicle(0.2, 5, 0, 3.5)], cps: [CP(-4, 0, 0)] }), fps, -5, 0, 0), u = v.w.crates[1]; let drops = 0, was = false;
      for (let n = 0; n < 12 * fps; n++) { v.tick(); drops += u.fell && !was; was = u.fell; assert.ok(Number.isFinite(u.y) && u.y >= -12); }
      assert.ok(drops >= 3 && drops <= 4, `${fps} コマ：足場のないつららが、12 秒に ${drops} 回落ちた`);
    }
  });

  group('熱のとどく高さ：床に置いたたいまつは、つららの下面 2.4m まで。持てば 2.95m まで。仲間の頭の上（1.3m）で持てば 4.25m まで、3 人の肩車の上なら 6.85m まで（それより高いと、とどかない）', () => {
    for (const fps of FPSES) for (const [bottom, how, ok] of [[2.4, 'put', true], [2.5, 'put', false], [2.9, 'hold', true], [3.05, 'hold', false], [4.2, 'head', true], [4.35, 'head', false], [6.8, 'tower', true], [6.95, 'tower', false]]) {
      const s = sim(stage({ boxes: [floor, B(0, bottom + 2.1, 5, 4, 4, 1)], crates: [torch(0.3, 0, how === 'put' ? 5 : 3), icicle(0, bottom + 1.1, 5, 1.1)] }), fps, 0.3, 0, 1.8), { w, p } = s, c = w.crates[1];
      if (how !== 'put') { s.take(w.crates[0]); Object.assign(p, { z: 4.2, ry: 0 }); }
      if (how === 'head') { s.heads = [[0.3, 0, 4.2, 1]]; p.y = 1.3; }
      if (how === 'tower') { s.heads = [[0.3, 0, 4.2, 1], [0.3, 1.3, 4.2, 1], [0.3, 2.6, 4.2, 1]]; p.y = 3.9; }   // 3 人の肩車の上（足の高さ 3.9）
      s.sec(2.5);
      assert.equal(c.fell, ok, `${fps} コマ：下面 ${bottom}m のつららが、${how} で${ok ? '落ちない' : '落ちた'}`);
      assert.equal(s.falls, 0); if (s.heads.length && !ok) assert.ok(near(p.y, s.heads.length * 1.3), '仲間の頭の上に立っていられない');
    }
  });

  group('つららの部屋の知らせ：着いた場所は "c<番号>" でそろう。あとから入った端末は、落ちるところをやり直さない。知らせで足元に立ったつららからも、押し出される。さがりなおしもそろう', () => {
    for (const fps of FPSES) {
      const st = stage({ boxes: [floor, B(0, 6, 5, 4, 4, 1), B(0, 6, -5, 4, 4, 1)], crates: [torch(8, 0, 5), icicle(0, 5, 5, 3), icicle(0, 5, -5, 3)] });
      const a = sim(st, fps, 6.8, 0, 5), b = sim(st, fps, 0.1, 0, 5.1), net = room();   // b は、つららの真下に立っている。b の端末では、a の持つたいまつが遅れて見える（8 コマに 1 回）
      a.take(a.w.crates[0]);
      for (let i = 0; i < 8 * fps; i++) {
        a.tick(1, a.p.x > 2.2 ? -1 : 0, 0); if (i % 8 === 0) net.carry(a, b); b.others = [[a.p.x, a.p.y, a.p.z, 2]]; b.tick();
        net.write(a); net.write(b); net.read(a); if (i % 4 === 0) net.read(b);
        assert.ok(!a.w.crates[2].fell && !b.w.crates[2].fell, '遠いつららが落ちた');
      }
      const [ca, cb] = [a.w.crates[1], b.w.crates[1]], sent = net.items.c1?.n;
      assert.ok(ca.on === floor && cb.on === floor && ca.y === 0 && cb.y === 0 && cb.fell && near(cb.x, 0, 1e-9) && near(cb.z, 5, 1e-9), `${fps} コマ：2 台で、つららの場所がそろわない (${ca.y}, ${cb.y})`);
      assert.ok(sent >= 1 && sent <= 2 && !net.items.c2 && Object.keys(net.items).length === 1, `${fps} コマ：つららの知らせの数 ${sent}`);
      assert.ok(b.falls === 0 && !inside(b.p, cb.box) && b.p.grounded, `${fps} コマ：下にいた仲間が、押し出されない (${b.p.x.toFixed(2)}, ${b.p.z.toFixed(2)})`);
      // あとから入った端末：真下に立っている。知らせを読むと、もう立っている（宙を落ちない＝ c.air にならない）。体は押し出される。知らせは書かない
      const late = sim(st, fps, 0.1, 0, 4.9), cl = late.w.crates[1]; let again = false;
      late.tick(); net.read(late); assert.ok(cl.fell && cl.y === 0 && cl.t === HEAT_T);
      for (let i = 0; i < fps; i++) { late.tick(); again ||= !!cl.air; net.write(late); }
      assert.ok(!again && !cl.moved && cl.on === floor && !inside(late.p, cl.box) && late.falls === 0 && net.items.c1.n === sent, `${fps} コマ：あとから入った端末で、つららが落ちなおした・知らせを書いた`);
      // さがりなおし（a の端末で、kill より下へ落ちた）：元の場所の知らせで、ほかの端末でも天井にもどる
      move(ca, 0, -11.9, 5); ca.on = null; a.w.fit(ca); a.sec(0.3); assert.equal(net.write(a), 1); net.read(b); net.read(late);
      for (const k of [ca, cb, cl]) assert.ok(!k.fell && near(k.y, 2) && k.t < 0.5, `${fps} コマ：さがりなおしが、そろわない (${k.y})`);
    }
  });

  group('2〜4 人のいたずら：さがっているつららへ投げこまれた人・真下で跳ぶ人は、はまらない。4 人が真下に集まっていても（1 人は仲間の頭の上）、つららは床に立ち、だれもやり直しにならない', () => {
    for (const fps of FPSES) {
      const s = sim(dropStage(3.2, 9), fps, -3, 0, 5), { w, p } = s, c = w.crates[1];    // 下面は床から 1.8m（跳ぶと、頭が当たる高さ）
      Object.assign(p, { vy: 6.5, kvx: 4, grounded: false, flung: true }); s.sec(2);  // 仲間に投げられて、つららへ飛びこむ
      assert.ok(!inside(p, c.box) && s.falls === 0 && [p.x, p.y, p.z].every(Number.isFinite), `${fps} コマ：投げこまれた人が、つららにはまった (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
      Object.assign(p, { x: 0, y: 0, z: 5, vy: 0, kvx: 0, hvx: 0, grounded: true }); p.jump(); s.sec(1.5);   // 真下で跳ぶ：頭が当たると、横へ出される
      assert.ok(!inside(p, c.box) && p.grounded && s.falls === 0 && !c.fell);
      // 4 人：3 人の仲間（体の箱）と自分が、つららの真下に集まっている。自分は仲間の頭の上。たいまつは、台（上面 1）の上
      const q = sim(stage({ boxes: [floor, B(0, 6, 5, 4, 4, 1), B(1.6, 1, 5, 1, 1, 1)], crates: [torch(1.6, 1, 5), icicle(0, 5, 5, 2.2)] }), fps, 0.2, 1.3, 5), k = q.w.crates[1];
      q.heads = [[0.2, 0, 5, 1], [-0.3, 0, 5.3, 1], [-0.1, 0, 4.6, 1]];
      q.until('着く', () => k.on, 4); q.sec(1.5, 0.3, 0.2);
      assert.ok(k.on === floor && k.y === 0 && q.falls === 0 && !inside(q.p, k.box) && [q.p.x, q.p.y, q.p.z].every(Number.isFinite), `${fps} コマ：4 人の下に落ちたつらら (${k.y})・自分 (${q.p.x.toFixed(2)}, ${q.p.y.toFixed(2)}, ${q.p.z.toFixed(2)})`);
    }
  });

  group('たいまつ・氷の壁・つらら：でたらめに歩く・跳ぶ・つかむ・放す（仲間の体も、でたらめに立つ）を毎秒 20 コマで 90 秒。数がこわれない・はまらない・つららは真下にしか動かない', () => {
    const st = stage({ boxes: [floor, B(0, 6, 5, 6, 4, 1), frozen(B(-4, 2, -3, 1, 4, 2)), frozen(B(4, 1, -3, 2, 2, 1)), B(8, 1, 5, 2, 2, 1)], plates: [WP(1.5, 0, 5, 2)],
      crates: [torch(-1, 0, 2), torch(2, 0, -6), icicle(-1.5, 5, 5, 2.8), icicle(1.5, 5, 5, 3.4), icicle(0, 5, 6.2, 3, 0.8), { x: 3, y: 0, z: 2, s: 0.8 }] });
    assert.deepEqual(lint(st), []);
    let seed2 = 4242; const rnd = () => (seed2 = (seed2 * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const s = sim(st, 20, 0, 0, 0), { w, p } = s; let mx = 0, mz = 0, stuck = 0;
    for (let i = 0; i < 20 * 90; i++) {
      if (i % 10 === 0) { const g = w.crates[Math.floor(rnd() * 6)], a = rnd() < 0.6 ? Math.atan2(g.x - p.x, g.z - p.z) : rnd() * 7; mx = Math.sin(a); mz = Math.cos(a);
        s.heads = rnd() < 0.5 ? [[-1.5 + rnd() * 3, 0, 4.5 + rnd() * 2, 1]] : []; }
      if (i % 200 === 0) { const t = w.crates[i / 200 % 2]; if (!t.held) { move(t, -2 + rnd() * 4, 0, 3.5 + rnd() * 3); w.fit(t); } }   // いることにした仲間が、たいまつをつららの下あたりへ置きなおす
      if (rnd() < 0.04) p.jump();
      if (rnd() < 0.06) p.grabStart(); else if (rnd() < 0.03) p.grabEnd();
      const x0 = p.x, z0 = p.z; s.tick(1, mx, mz);
      assert.ok([p.x, p.y, p.z, p.vy].every(Number.isFinite) && w.crates.every(c => [c.x, c.y, c.z].every(Number.isFinite)) && w.frost.every(f => f.t >= 0 && f.t <= HEAT_T + 0.06), `数がこわれた (${i})`);
      for (const c of w.icicles) assert.ok(c.x === c.home.x && c.z === c.home.z && c.y <= c.home.y + 1e-9 && c.y >= 0 && (c.fell || c.y === c.home.y), `つららが、真下でない所へ動いた (${c.x}, ${c.y}, ${c.z})`);
      stuck = (mx || mz) && p.grounded && !p.hang && Math.hypot(p.x - x0, p.z - z0) < 1e-5 ? stuck + 1 : 0;
      if (stuck > 30) { assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some(k => !w.blocked(p.x + Math.sin(k * Math.PI / 4) * 0.1, p.z + Math.cos(k * Math.PI / 4) * 0.1, p.y)), `はまって動けない (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`); stuck = 0; }
    }
    const fell = w.icicles.filter(c => c.fell).length;
    assert.ok(fell >= 2, `検査の前提：でたらめに動かして、つららが ${fell} 本しか落ちない`);
  });

  group('たいまつ・氷の壁・つらら：点検（たいまつがない・はじめから熱がとどく・天井がない・真下に足場がない・箱のはしにかかる）と、つなぐときにずらすこと', () => {
    const ok = stage({ boxes: [floor, B(0, 6, 5, 4, 4, 1), frozen(B(-6, 3, 0, 1, 4, 3))], crates: [torch(6, 0, 0), icicle(0, 5, 5, 2)] });
    assert.deepEqual(lint(ok), [], '正しい置き方で、まちがいが見つかった');
    const bad = (o, word, what) => assert.ok(lint({ ...ok, ...o }).some(t => t.includes(word)), `${what}を、見のがした`);
    bad({ crates: [ok.crates[1]] }, 'たいまつ（torch）が、ステージにない', 'たいまつのないステージ');
    bad({ crates: [torch(-4, 0, 0), ok.crates[1]] }, 'だれもさわらないのに、とける', '氷の壁のそばのたいまつ');
    bad({ crates: [torch(1.2, 0, 5), icicle(0, 5, 5, 3)] }, 'だれもさわらないのに、落ちる', 'つららのそばのたいまつ');
    bad({ crates: [ok.crates[0], icicle(0, 4, 5, 2)] }, 'さがる天井', '天井にとどかないつらら');
    bad({ crates: [ok.crates[0], icicle(0, 5.5, 5, 2)] }, 'めり込んでいる', '天井にめり込んだつらら');
    bad({ boxes: [B(-6, 0, 0, 8, 8, 1), B(4, 6, 0, 4, 4, 1)], crates: [torch(-8, 0, 0), icicle(4, 5, 0, 2)], cps: [CP(-6, 0, 2)] }, '着く足場がない', '下に何もないつらら');
    bad({ boxes: [...ok.boxes, B(0.9, 1, 5, 1, 1, 1)] }, 'はしにかかる', '落ちる途中の段');
    assert.deepEqual(lint({ ...ok, boxes: [...ok.boxes, B(0, 1, 5, 3, 3, 1)] }), [], '段の上に落ちるつららを、まちがいにした');
    const half = () => ok, st = join(kit, { name: 'つないだ', first: ['x', half], second: ['y', half], off: [100, 50], link: () => ({ boxes: [floor], cps: [CP(0, 0, 30, 'つなぎ')] }) });
    const w = makeWorld(st), c = w.crates[3];
    assert.deepEqual([st.crates.length, c.x, c.z, c.y, c.h, w.frost.length, w.frost[1].b.x0, w.icicles.length], [4, 100, 55, 3, 2, 2, 93.5, 2]);
    assert.deepEqual(lint(st), [], 'つないだステージで、まちがいが見つかった');
  });
}

/* ── つららと、ほかの仕掛け：クレーンは吊らない・水には浮かばず底に立つ・うすい氷は重さ 2 で割って下へ抜ける。世界の説明に書いた例が、点検を通ること ── */
{
  const { torch, frozen, icicle, water, thinIce } = kit;
  const heat = o => ({ name: '熱の検査', kill: -12, plates: [], movers: [], crates: [], cps: [CP(0, 0, 0)], goal: { x: 99, y: 0, z: 99 }, ...o });
  group('つららと、ほかの仕掛け：クレーンは、立ったつららを吊らない。ただの水には浮かばず、底に立つ。うすい氷に落ちると、重さ 2 で割って、その下に立つ。説明の例は、点検を通る', () => {
    // クレーン：1.4m の重い箱なら吊れる置き方（底を床から 1.4m）で、同じ場所の高さ 1.4 のつららは吊らない
    const w = makeWorld({ ...craneStage({ cranes: [crane([0, -4, 8], [1, 2, 9.5], [2, 4, 1.4])], crates: [...craneStage().crates.slice(0, 3), icicle(-4, 1.4, 2, 1.4)] }), kill: -12, plates: [], movers: [], goal: { x: 99, y: 0, z: 99 } });
    w.icicle(w.crates[3], [-4, 0, 2]);
    leverTo(w, 2, 1, true); for (let i = 0; i < 2 * FPS; i++) w.step(1 / FPS, 0, []); leverTo(w, 2, 0); for (let i = 0; i < 2 * FPS; i++) w.step(1 / FPS, 0, []);
    assert.ok(w.crates[3].hook == null && w.crates[3].y === 0, 'クレーンが、つららを吊った');
    for (const fps of [60, 30, 20]) {
      const run = (st, sec) => { const k = makeWorld(st); k.crates[1].fell = true; for (let i = 0; i < sec * fps; i++) k.step(1 / fps, i * 1000 / fps, []); return k; };
      // ただの水（水面 0、底 -2）の上のつらら：底に立つ（長さ 3 なら、水面から 1m 出て、飛び石になる）
      const pool = run(heat({ boxes: [floor, B(20, -2, 0, 8, 8, 1), B(20, 6, 0, 4, 4, 1)], movers: [water(20, 0, 8, 8, 0, -2)], crates: [torch(0, 0, 5), icicle(20, 5, 0, 3)] }), 3), c = pool.crates[1];
      assert.ok(near(c.y, -2) && c.on === pool.stage.boxes[1] && near(c.box.y1, 1), `${fps} コマ：水の上のつららが、底に立たない (${c.y})`);
      if (!thinIce) continue;
      // うすい氷（上面 0）の上のつらら：重さ 2 で、ひびが入って割れ、3m 下の床に立つ
      const st = heat({ boxes: [B(0, -3, 0, 24, 24, 1), B(-8, 0, 5, 8, 6, 1), B(0, 6, 5, 4, 4, 1)], movers: [thinIce(0, 0, 5, 4, 4)], crates: [torch(-9, 0, 5), icicle(0, 5, 5, 3)], cps: [CP(-8, 0, 5)] });
      const k = makeWorld(st), i = k.crates[1], m = k.movers[0]; let on = false, wt = 0;
      i.fell = true;
      for (let n = 0; n < 4 * fps; n++) { k.step(1 / fps, n * 1000 / fps, []); if (i.on?.m === m) { on = true; wt = Math.max(wt, m.wt); } }
      assert.ok(on && wt === 2 && near(i.y, -3) && i.on === st.boxes[0], `${fps} コマ：うすい氷の上のつらら（のった ${on}・重さ ${wt}・いまの高さ ${i.y}）`);
    }
    // 細いつらら（太さ 0.9）は、板張りを割らずに、その上に立つ（太さ 1 は割る：上の「つららの重さ」）
    const thin = makeWorld(heat({ boxes: [floor, B(0, 6, 5, 4, 4, 1), planks(B(0, 2, 5, 3, 3, 0.3))], crates: [torch(9, 0, 0), icicle(0, 5, 5, 1.1, 0.9), { x: 8, y: 0, z: 8, s: 1, heavy: true }] }));
    thin.crates[1].fell = true; for (let n = 0; n < 90; n++) thin.step(1 / 30, n * 33, []);
    assert.ok(!thin.broken.has(2) && near(thin.crates[1].y, 2) && thin.crates[1].on === thin.stage.boxes[2], '細いつららが、板張りを割った');
    // 世界の説明（adventure-world.js の「たいまつ・氷の壁・つらら」）の例
    const doc = heat({ boxes: [B(8, 0, 0, 28, 12, 1), frozen(B(8, 3, 0, 1, 4, 3)), B(14, 6, 0, 4, 4, 1)], plates: [WP(14, 0, 0, 2)], crates: [torch(2, 0, 0), icicle(14, 5, 0, 3)] });
    assert.deepEqual(lint(doc), [], '説明の例で、まちがいが見つかった');
    const d = makeWorld(doc), [t, c] = d.crates, steps = sec => { for (let n = 0; n < sec * 30; n++) d.step(1 / 30, 0, []); };
    steps(3); assert.ok(!d.broken.has(1) && !c.fell);
    move(t, 5.5, 0, 0); d.fit(t); steps(2.1); assert.ok(d.broken.has(1), '説明の例：x 5.5 に置いたたいまつで、氷の壁がとけない');
    move(t, 13.2, 0.55, 0); t.held = 'me'; d.fit(t); steps(3); assert.ok(c.fell && c.y === 0 && d.plates[0].down && near(c.box.y1, 3), '説明の例：つららの下で持ったたいまつで、つららが落ちて、おもさ板を押さない');
  });
}

/* ── まとあて（球・的）・バンパー。どれも、毎秒 60・30・20 コマのそれぞれで動かす（FPS の指定によらない） ── */
{
  const { makePlayer, THROW, BALL_BACK, BUMP } = await import('../apps/gallery/adventure-world.js');
  const { ball, target, bumper } = kit, FPSES = [60, 30, 20];
  const stage = o => ({ name: 'あそびの検査', kill: -12, boxes: [floor], plates: [], movers: [], crates: [], cps: [CP(9, 0, 9)], goal: { x: 99, y: 0, z: 99 }, ...o });
  // 1 台の端末。friends は、いることにした仲間の体 [x, y, z, 重さ]（体の箱も、ページと同じに w.extra へ入れる）。はじめは北（+z）を向いて、(x, y, z) に立つ
  const sim = (st, fps, x = 0, y = 0, z = 0) => {
    const w = makeWorld(st), p = makePlayer(w), s = { w, p, fps, now: 0, friends: [], falls: 0, struck: [] };
    Object.assign(p, { x, y, z, vy: 0, grounded: true, ry: 0 });
    s.tick = (n = 1, mx = 0, mz = 0) => {
      for (let i = 0; i < n; i++) {
        s.now += 1000 / fps;
        w.extra = s.friends.map(q => ({ x0: q[0] - 0.25, x1: q[0] + 0.25, z0: q[2] - 0.25, z1: q[2] + 0.25, y0: q[1], y1: q[1] + 1.3, friend: true }));
        w.step(1 / fps, s.now, [[p.x, p.y, p.z, 1], ...s.friends]); p.step(1 / fps, mx, mz);
        s.struck.push(...w.struck); w.struck.length = 0;
        if (p.events.includes('fell')) s.falls++;
        p.events.length = 0;
      }
    };
    s.sec = (t, mx, mz) => s.tick(Math.round(t * fps), mx, mz);
    s.until = (what, pred, sec = 10, mx = 0, mz = 0) => { for (let i = 0; !pred(); i++) { assert.ok(i < sec * fps, `${fps} コマ：「${what}」にならない (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`); s.tick(1, mx, mz); } };
    // 球（軽い箱）i を、その南 1m に立って手に取る。at があれば、持ったままそこへ移り、ry の向きを向く
    s.take = (i, at, ry = 0) => {
      const c = w.crates[i]; Object.assign(p, { x: c.x, y: c.y, z: c.z - 1, ry: 0, grounded: true, vy: 0 }); s.tick();
      assert.equal(p.grabStart(), c, `${fps} コマ：箱 ${i} を手に取れない`);
      if (at) Object.assign(p, { x: at[0], y: at[1], z: at[2], ry });
      s.tick(); return c;
    };
    s.rest = c => s.until('球が止まる', () => c.on && !c.kv, 6);
    return s;
  };
  const home = c => Math.hypot(c.x - c.home.x, c.y - c.home.y, c.z - c.home.z) < 0.01;
  const each = check => FPSES.forEach(check);

  group('まとあての球：持って「ジャンプ」で投げる（跳ばない）。水平 6・上 6 で飛び、同じ高さの床では 8.3〜8.7m 先に落ちる（てっぺんは足元から 2.4〜2.6m）。重さは 0', () => each(fps => {
    const s = sim(stage({ plates: [P(0, 0, 3), WP(-6, 0, 0, 2)], crates: [ball(0, 0, 0.9), cell(-6, 0, 3)] }), fps), { w, p } = s, c = s.take(0, [0, 0, 0]);
    assert.ok(c.s === 0.5 && c.held === 'me' && p.carry === c, '球を持てていない');
    p.jump();
    assert.ok(p.grounded && !p.carry && !c.held && c.live && near(c.kv[1], THROW[0]) && near(c.kv[0], 0) && c.vy === THROW[1], `${fps} コマ：「ジャンプ」で投げていない`);
    let top = 0; s.until('球が止まる', () => { top = Math.max(top, c.y + 0.25); return c.on; }, 4);
    assert.ok(c.z > 8.3 && c.z < 8.7 && near(c.x, 0) && top > 2.4 && top < 2.6 && c.moved, `${fps} コマ：球の飛び方がちがう (z=${c.z}, てっぺん ${top})`);
    assert.equal(p.throw(), null, '球を持っていないのに、投げられた');
    p.jump(); assert.ok(!p.grounded, '球を持っていないのに、跳べない'); s.until('着地', () => p.grounded, 3);
    // 重さ 0：ふみ板にのせても押されない。球を持った人は 1 人ぶん（軽い箱を持った人は 2 人ぶん：これは bot・ページ・fuzz が数える）
    move(c, 0, 0, 3); w.fit(c); s.sec(0.3); assert.ok(!w.plates[0].down && w.plates[0].load === 0, `${fps} コマ：球が、ふみ板を押した`);
  }));

  group('まとあての球：手を離れて止まってから 5 秒で、元の場所へ戻る（置いても、投げても）。持っている間・元の場所にある間は数えない。落とした球も戻る', () => each(fps => {
    const s = sim(stage({ crates: [ball(0, 0, 0.9)] }), fps), { w, p } = s; let c = s.take(0, [0, 0, 0]);
    p.throw(); s.rest(c); c.moved = false;
    s.sec(BALL_BACK - 0.3); assert.ok(!home(c), `${fps} コマ：投げた球が、${BALL_BACK} 秒たつ前に戻った`);
    s.sec(0.5); s.sec(0.3); assert.ok(home(c) && c.moved && !c.live && c.on, `${fps} コマ：投げた球が、${BALL_BACK} 秒で戻らない (${c.x}, ${c.y}, ${c.z})`);
    c.moved = false; s.sec(BALL_BACK * 2); assert.ok(home(c) && !c.moved && !c.rest, `${fps} コマ：元の場所にある球が、動いた`);
    c = s.take(0, [3, 0, 3]); s.sec(BALL_BACK + 2); assert.ok(c.held && !c.rest, `${fps} コマ：持っている球が、戻った`);
    p.grabEnd(); s.rest(c); assert.ok(near(c.x, 3) && near(c.z, 3.95) && !c.live, `${fps} コマ：置いた球の場所がちがう (${c.x}, ${c.z})`);
    s.sec(BALL_BACK - 0.3); assert.ok(!home(c)); s.sec(0.8); assert.ok(home(c), `${fps} コマ：置いた球が、${BALL_BACK} 秒で戻らない`);
    // 置いてすぐ持ちなおせば、数えなおす（5 秒たっても、手の中）
    c = s.take(0, [3, 0, 3]); p.grabEnd(); s.rest(c); s.sec(BALL_BACK - 1); Object.assign(p, { x: c.x, z: c.z - 1, ry: 0 }); s.tick(); assert.equal(p.grabStart(), c); s.sec(2); p.grabEnd(); s.rest(c); s.sec(BALL_BACK - 1);
    assert.ok(!home(c), `${fps} コマ：持ちなおした球が、前に置いたときからの秒数で戻った`);
    // 広場の外へ投げた球は、落ちて、元の場所へ戻る
    c = s.take(0, [0, 0, -9], Math.PI); p.throw(); s.until('落ちた球が戻る', () => home(c) && c.on, 6);
  }));

  group('まとあての球：壁に当たると、その手前に落ちる。天井・ひさしをすり抜けて上に乗らない。壁にくっついて投げても、壁の向こうへは行かない', () => each(fps => {
    const wall = B(0, 3, 5, 6, 1, 3), roof = B(6, 2.2, 2.5, 4, 3, 0.3);                // 壁：z 4.5〜5.5。ひさし：x 4〜8・z 1〜4、下面 1.9
    const s = sim(stage({ boxes: [floor, wall, roof], crates: [ball(0, 0, -3), ball(6, 0, -3)] }), fps), { w, p } = s;
    let c = s.take(0, [0, 0, 0]); p.throw();
    s.until('球が止まる', () => { assert.ok(c.z < 4.26, `${fps} コマ：球が、壁の中へ入った (z=${c.z})`); return c.on; }, 4);
    assert.ok(c.z > 3.8 && c.y === 0, `${fps} コマ：壁に当たった球が、壁の手前に落ちていない (z=${c.z})`);
    c = s.take(1, [6, 0, 0]); p.throw();
    s.until('球が止まる', () => { assert.ok(c.y + c.s < 1.9 + 0.01 || c.z > 4.25, `${fps} コマ：球が、ひさしをすり抜けた (y=${c.y}, z=${c.z})`); return c.on; }, 4);
    assert.ok(c.y === 0 && c.z > 3, `${fps} コマ：ひさしの下を通った球が、床に落ちていない (y=${c.y}, z=${c.z})`);
    s.sec(BALL_BACK + 1);
    c = s.take(0, [0, 0, 3.95]); p.throw();                                           // 壁の 0.25m 手前：手元（0.75m 前）は壁の中
    s.until('球が止まる', () => { assert.ok(c.z < 4.26, `${fps} コマ：壁にくっついて投げた球が、壁の中・向こうへ出た (z=${c.z})`); return c.on; }, 4);
  }));

  group('的：投げた球が当たると「押された」になる（省くと当たったまま。hold 秒を書くと、その秒数で戻る）。置いた球・持っている球・体では当たらない。1 回投げて当たるのは 1 つ', () => each(fps => {
    const lift = { b: B(8, 0, -8, 2, 2, 0.4, 3), to: [0, 2, 0], mode: 'hold', on: [0] };
    const s = sim(stage({ plates: [target(0, 2, 5), target(6, 2, 5, 3), target(-6, 2, 4), target(-6, 2, 5.3), target(3, 0.6, -4)], movers: [lift], crates: [ball(0, 0, -3), ball(3, 0, -8)] }), fps), { w, p } = s, [t0, t1, t2, t3, t4] = w.plates;
    let c = s.take(0, [0, 0, 0]);
    s.sec(0.5); assert.ok(!t0.down && !s.struck.length, '的が、はじめから押されている');
    p.throw(); s.rest(c);
    assert.deepEqual(s.struck, [0], `${fps} コマ：当たった的の知らせ（w.struck）が、1 回でない`);
    assert.ok(t0.down && t0.load === 1 && !c.live && c.z > 4 && c.z < 6 && c.y === 0, `${fps} コマ：当たった球が、的の下に落ちていない (z=${c.z})`);
    s.sec(20); assert.ok(t0.down && w.movers[0].f === 1, `${fps} コマ：当たったままの的が戻った／的で動く床が上がらない`);
    // 時間で戻る的（3 秒）
    s.struck.length = 0; c = s.take(0, [6, 0, 0]); p.throw(); s.until('的 1 に当たる', () => s.struck.length, 3); const at = s.now;
    s.until('2.7 秒たつ', () => s.now >= at + 2700, 4); assert.ok(t1.down, `${fps} コマ：3 秒で戻る的が、早く戻った`);
    s.until('3.2 秒たつ', () => s.now >= at + 3200, 4); assert.ok(!t1.down, `${fps} コマ：3 秒で戻る的が、戻らない`);
    c = s.take(0, [6, 0, 0]); p.throw(); s.rest(c); assert.ok(t1.down, `${fps} コマ：戻った的に、もう一度当てられない`);
    // 2 つならんだ的：手前の 1 つだけ
    s.struck.length = 0; c = s.take(0, [-6, 0, 0]); p.throw(); s.rest(c);
    assert.deepEqual(s.struck, [2], `${fps} コマ：1 回投げて、2 つの的に当たった`); assert.ok(t2.down && !t3.down);
    // 低い的（まん中が床から 0.6m）：体が通っても、球を持って通っても、球を置いても、投げたあとで拾った球を置いても、当たらない
    s.struck.length = 0; Object.assign(p, { x: 3, y: 0, z: -5.5 }); s.sec(1.5, 0, 1);
    c = s.take(1, [3, 0, -5.5]); s.sec(1.5, 0, 1); Object.assign(p, { x: 3, z: -5.2, ry: 0 }); s.tick(); p.grabEnd(); s.rest(c);
    assert.ok(Math.abs(c.z + 4) < 0.6 && !t4.down && !s.struck.length, `${fps} コマ：体・持っている球・置いた球で、的が押された`);
    c = s.take(1, [3, 0, 2]); p.throw(); s.rest(c); assert.ok(c.live); s.take(1, [3, 0, -5.2]); assert.ok(!c.live, '手に取った球が、投げた球のまま'); p.grabEnd(); s.rest(c);
    assert.ok(!t4.down && !s.struck.length, `${fps} コマ：投げたあとで拾って置いた球で、的が押された`);
  }));

  group('的：当たる距離（足元から的のまん中まで）。高さ 2m なら 0.6〜7.8m、3m なら 2〜6.3m、1m なら 0.6〜2.7m と 5.8〜9m。3.4m より高い的・遠すぎる的には当たらない', () => each(fps => {
    const shot = (H, D) => { const s = sim(stage({ plates: [target(0, H, D)], crates: [ball(4, 0, -3)] }), fps), c = s.take(0, [0, 0, 0]); s.p.throw(); s.until('球が止まるか、落ちる', () => c.on || home(c), 6); return s.w.plates[0].hitT != null; };
    for (const [H, D] of [[2, 0.6], [2, 4], [2, 7.8], [3, 2], [3, 6.3], [3.2, 4], [1, 2.7], [1, 5.8], [1, 9], [1.5, 3.9], [1.5, 4.7], [0, 7], [0, 9], [0.6, 2.1], [0.6, 6.4], [2.5, 1.2], [2.5, 7.2]]) assert.ok(shot(H, D), `${fps} コマ：高さ ${H}・距離 ${D} の的に当たらない`);
    for (const [H, D] of [[3.6, 4], [2, 8.6], [1, 4.2], [3, 7.2], [0, 5.6], [2, 12]]) assert.ok(!shot(H, D), `${fps} コマ：高さ ${H}・距離 ${D} の的に当たった`);
  }));

  group('まとあての部屋の知らせ：投げた人の端末だけが「当たった」を決める。仲間の端末は、同じ所から同じ速さで飛ばし（当たりは数えない）、w.hit の知らせで的がそろう。あとから入った端末も同じ', () => {
    const st = stage({ plates: [target(0, 2, 5), target(6, 2, 5, 4)], crates: [ball(0, 0, -3)] });
    // ページと同じ合わせ方：投げた球の知らせ { p, v } を受けた端末は、その場所から、その速さで飛ばす（live でない）。止まった場所の知らせは、そこへ置く
    const fly = (s, d) => { const c = s.w.crates[0]; Object.assign(c, { x: d.p[0], y: d.p[1], z: d.p[2], vy: d.v[1], kv: [d.v[0], d.v[2]], on: null, held: null, live: false }); s.w.fit(c); };
    const put = (s, d) => { const c = s.w.crates[0]; Object.assign(c, { x: d.p[0], y: d.p[1], z: d.p[2], vy: 0, kv: null, live: false }); s.w.fit(c); };
    const a = sim(st, 60), b = sim(st, 20, 5, 0, -5), ca = a.take(0, [0, 0, 0]), cb = b.w.crates[0];
    a.p.throw(); fly(b, { p: [ca.x, ca.y, ca.z], v: [ca.kv[0], ca.vy, ca.kv[1]] });
    for (let i = 0; i < 20; i++) { a.tick(3); b.tick(1); }                              // 1 秒：a の球は、的に当たって落ちた。b の球は、的を通りぬけて飛んでいる
    assert.deepEqual(a.struck, [0]); assert.ok(a.w.plates[0].down, '投げた人の端末で、的に当たっていない');
    assert.ok(!b.struck.length && !b.w.plates[0].down && cb.z > 5.6 && !cb.on, `仲間の端末が、自分で「当たった」を決めた／球が飛んでいない (z=${cb.z})`);
    const t = a.w.plates[0].hitT; b.w.hit(0, t); b.tick();
    assert.ok(b.w.plates[0].down && !b.struck.length, '知らせ（w.hit）で、的が押されない／知らせで w.struck に入った');
    a.rest(ca); b.rest(cb); put(b, { p: [ca.x, ca.y, ca.z] }); b.tick();                 // 止まった場所の知らせで、球の場所がそろう
    assert.ok(near(cb.x, ca.x) && near(cb.z, ca.z) && cb.y === ca.y, '止まった球の場所が、端末でちがう');
    const late = sim(st, 30, -5, 0, -5); late.w.hit(0, t); put(late, { p: [ca.x, ca.y, ca.z] }); late.tick();
    assert.ok(late.w.plates[0].down && !late.struck.length, 'あとから入った端末で、的が押されていない');
    for (const s of [a, b, late]) { s.sec(BALL_BACK + 1); assert.ok(home(s.w.crates[0]) && s.w.plates[0].down, `${s.fps} コマの端末：球が元の場所へ戻らない／当たったままの的が戻った`); }
    // 時間で戻る的（4 秒）：当たった時刻 t1 だけで決まる。どの端末でも、同じ時刻（部屋の時計）に戻る。古い時刻の知らせでは、短くならない
    const t1 = 100000, down = (s, now) => { s.w.step(1 / s.fps, now, []); return s.w.plates[1].down; };
    for (const s of [a, b, late]) { s.w.hit(1, t1); s.w.hit(1, t1 - 3000); assert.equal(s.w.plates[1].hitT, t1, '古い知らせが、新しい時刻を上書きした'); }
    for (const s of [a, b, late]) assert.ok(down(s, t1 + 3900) && !down(s, t1 + 4100), `${s.fps} コマの端末：4 秒で戻る的が、時刻どおりに戻らない`);
    const old = sim(st, 30); old.w.hit(1, t1); assert.ok(!down(old, t1 + 60000), '戻ったあとで入った端末で、的が押されている');
    a.w.hit(7, t1); a.w.hit(0, NaN);                                                   // ない番号・こわれた時刻の知らせでも、こわれない
    assert.ok(a.w.plates[0].hitT === t);
  });

  group('バンパー：近づいた体を、まん中から外へ毎秒 bump m ではね飛ばす（どの向きからでも。0.8m はねて、着地は、まん中から 4.7〜5.1m）。飛んでいる間は、舵が少ししかきかない', () => each(fps => {
    for (const [dx, dz] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0.6, 0.8], [-0.8, -0.6]]) {
      const s = sim(stage({ boxes: [floor, bumper(0, 0, 0)] }), fps, dx * 2.5, 0, dz * 2.5), { w, p } = s;
      s.until('はね飛ばされる', () => p.flung, 3, -dx, -dz);
      assert.ok(near(Math.hypot(p.x, p.z), BUMP.r, 0.15) && near(p.kvx, dx * 7, 0.2) && near(p.kvz, dz * 7, 0.2) && p.vy > 3.4 && !p.grounded, `${fps} コマ：はね飛ばす向き・速さがちがう (${p.kvx}, ${p.vy}, ${p.kvz})`);
      assert.ok(w.bumpers[0].hot !== undefined);
      let top = 0; s.until('着地', () => { top = Math.max(top, p.y); return p.grounded; }, 3);
      const d = Math.hypot(p.x, p.z);
      assert.ok(d > 4.7 && d < 5.1 && top > 0.65 && top < 0.8 && near(p.x * dz - p.z * dx, 0, 0.05), `${fps} コマ：着地点がちがう (${d.toFixed(2)}m、てっぺん ${top.toFixed(2)})`);
      s.sec(2); assert.ok(Math.hypot(p.x, p.z) < 6 && !p.flung && s.falls === 0, `${fps} コマ：すべりすぎる (${Math.hypot(p.x, p.z)})`);
    }
    // 飛んでいる間、横へ倒しつづけても 0.8m までしかずれない。外へ・内へ倒しても、着地は 4.4〜5.5m
    for (const [mx, mz, lo, hi] of [[1, 0, 4.7, 5.2], [0, -1, 5.2, 5.5], [0, 1, 4.4, 4.65]]) {
      const s = sim(stage({ boxes: [floor, bumper(0, 0, 0)] }), fps, 0, 0, -2.5), { p } = s;
      s.until('はね飛ばされる', () => p.flung, 3, 0, 1); s.until('着地', () => p.grounded, 3, mx, mz);
      assert.ok(Math.abs(p.x) < 0.8 && -p.z > lo && -p.z < hi, `${fps} コマ：飛んでいる間に、舵がききすぎる (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
    }
  }));

  group('バンパー：上には立てない（乗ると飛ばされる）。跳んで当たっても、高くはねない。つかまれない。軽い箱は持ったまま飛び、重い箱からは手が離れる。持ち上げられている人は飛ばない', () => each(fps => {
    const st = stage({ boxes: [floor, bumper(0, 0, 0)], crates: [cell(5, 0, 5), { x: 0, y: 0, z: -2.2, s: 1, heavy: true, solo: true }] });
    let s = sim(st, fps, 0.1, 1.2, 0.05), { w, p } = s;
    s.tick(); assert.ok(p.flung && !p.grounded, `${fps} コマ：バンパーの上に立てる`);
    s.until('着地', () => p.grounded, 3); assert.ok(p.y === 0 && Math.hypot(p.x, p.z) > 3.2 && Math.hypot(p.x, p.z) < 4, `${fps} コマ：上から飛ばされた先がちがう (${p.x}, ${p.y}, ${p.z})`);
    // 跳んで当たる・2 本の間で行き来する、のどちらでも、足は「跳んだ高さ（1.1m）」より上がらない（バンパーで、高い段に届かせない）
    for (const far of [1.2, 1.5, 1.8, 2.2]) {
      s = sim(st, fps, 3, 0, 0); ({ w, p } = s); let top = 0, jumped = false, hit = false;
      for (let i = 0; i < 3 * fps; i++) { if (!jumped && p.x < far) { p.jump(); jumped = true; } s.tick(1, hit ? 0 : -1, 0); hit ||= p.flung; top = Math.max(top, p.y); }
      assert.ok(jumped && hit && top < 1.2 && p.x > 3, `${fps} コマ：跳んで当たると、高くはねる (高さ ${top.toFixed(2)}、x=${p.x.toFixed(2)})`);
    }
    // 「つかむ」を押したまま当たっても、柱にぶら下がらない・張りつかない
    s = sim(st, fps, 0, 0, -2.5); ({ w, p } = s);
    Object.assign(p, { x: 2.5, z: 0, ry: -Math.PI / 2 }); p.grabStart();
    let hit = false; for (let i = 0; i < 3 * fps; i++) { s.tick(1, hit ? 0 : -1, 0); hit ||= p.flung; assert.ok(!p.hang, `${fps} コマ：バンパーにつかまった`); }
    assert.ok(p.x > 3, `${fps} コマ：「つかむ」を押していると、飛ばされない (${p.x})`); p.grabEnd();
    assert.equal(w.ledge(0, -0.7, 0, 0, 1), null, 'バンパーの上面が、よじ登れる縁になっている');
    // 軽い箱を持ったまま
    const c = s.take(0, [0, 0, -2.5]); s.until('はね飛ばされる', () => p.flung, 3, 0, 1); s.until('着地', () => p.grounded, 3);
    assert.ok(p.carry === c && c.held && near(Math.hypot(c.x - p.x, c.z - p.z), 0.75, 0.05), `${fps} コマ：飛ばされて、軽い箱を落とした`); p.grabEnd(); move(c, 5, 0, 5); w.fit(c); s.sec(0.5);
    // 重い箱をつかんだまま（箱は、柱の南 2.2m。その北がわ＝柱との間に立って、箱を引く）
    const h = w.crates[1]; Object.assign(p, { x: 0, y: 0, z: -1.3, ry: Math.PI, grounded: true, kvx: 0, kvz: 0 }); s.tick();
    assert.equal(p.grabStart(), h); s.until('はね飛ばされる', () => p.flung, 3, 0, 1); s.tick(2);
    assert.ok(!p.carry && !p.grab, `${fps} コマ：飛ばされても、重い箱をつかんだまま`); assert.ok(near(h.y, 0) && Math.abs(h.x) < 0.01, '重い箱が、飛ばされた');
    // 持ち上げられている人（frozen）は、手元ごと運ばれるだけ
    s = sim(st, fps, 0, 0.9, -0.7); ({ w, p } = s); p.frozen = true; p.grounded = false; s.sec(0.5);
    assert.ok(p.kvx === 0 && p.kvz === 0 && near(p.z, -0.7), `${fps} コマ：持ち上げられている人が、飛ばされた`);
  }));

  group('バンパーで渡る：bump 7 なら、柱のまん中から 4.8m 先の岸（同じ高さ）へ、何もしなくても着く。8.4m 先の岸へは、仲間の頭の上から飛ばされて「つかむ」を押していても届かない', () => each(fps => {
    const st = far => stage({ boxes: [B(0, 0, 0.3, 6, 3.4, 1), B(0, 0, -far - 10, 6, 20, 1), bumper(0, 0, 0)], cps: [CP(0, 0, 1.5)] });   // 岸は z -1.4 まで。向こう岸は z -far から先
    for (const [mx, mz] of [[0, 0], [0, 1], [0, -1], [1, 0]]) {
      const s = sim(st(4.8), fps, 0, 0, -1.25), { p } = s;
      s.until('はね飛ばされる', () => p.flung, 3, 0, 1); s.until('向こう岸に着く', () => p.grounded && p.z < -4.4, 4, mx, mz);
      assert.ok(p.y === 0 && s.falls === 0, `${fps} コマ：4.8m 先の岸に着けない`);
    }
    for (const up of [0, 1.3, 1.45]) {                                                // 地面から／仲間の頭の上（1.3）から／そこで少し浮いた所から
      const s = sim(st(8.4), fps, 0, up, up ? -0.8 : -1.25), { p } = s; p.grounded = !up;
      s.until('はね飛ばされる', () => p.flung, 3, 0, up ? 0 : 1); p.grabStart();
      for (let i = 0; i < 6 * fps && !s.falls; i++) { s.tick(1, 0, -1); assert.ok(!(p.grounded && p.z < -8), `${fps} コマ：8.4m 先の岸に着いた（高さ ${up} から）`); }
      assert.equal(s.falls, 1, `${fps} コマ：8.4m のすき間に落ちていない`);
    }
  }));

  group('バンパーと箱：軽い箱・球は、外へ飛ぶ（bump 7 で、球 6.4m・軽い箱 6.55m 先）。重い箱・レールの箱は動かない。投げた球は、バンパーではね返って、的に当たる', () => each(fps => {
    const st = stage({ boxes: [floor, bumper(0, 0, 0)], plates: [target(0, 0.8, -5.5)], crates: [ball(8, 0, 8), cell(8, 0, 5), { x: -1.15, y: 0, z: 0, s: 1, heavy: true }, lever(-1, 0, -1.2, 'z')] });
    const s = sim(st, fps, 9, 0, 0), { w, p } = s, [b, c, h, l] = w.crates;
    s.sec(0.5); assert.ok(near(h.x, -1.15) && near(l.z, -1.2) && !h.kv && !l.kv, `${fps} コマ：重い箱・レールの箱が、飛ばされた`);
    move(b, 0, 0, -0.8); w.fit(b); move(c, 0.9, 0, 0.3); w.fit(c); b.moved = c.moved = false;
    s.tick(); assert.ok(b.kv && near(b.kv[1], -7) && c.kv && c.kv[0] > 6 && b.moved && c.moved && w.bumpers[0].hot, `${fps} コマ：そばに置いた球・軽い箱が、飛ばない`);
    s.rest(b); s.rest(c);
    assert.ok(near(b.z, -6.4, 0.1) && near(b.x, 0) && near(Math.hypot(c.x, c.z), 6.55, 0.1) && !w.plates[0].down, `${fps} コマ：飛んだ先がちがう (球 ${b.z}、箱 ${Math.hypot(c.x, c.z)})`);
    s.sec(BALL_BACK + 0.5); assert.ok(home(b) && near(Math.hypot(c.x, c.z), 6.55, 0.1), `${fps} コマ：飛ばされた球が戻らない／軽い箱まで戻った`);
    // 南 8.6m から投げた球：行きは的の上を通り、バンパーではね返って、帰りに的（まん中の高さ 0.8m）に当たる
    s.take(0, [0, 0, -8.6]); p.throw(); let bounced = false;
    s.until('球が止まる', () => { if (b.kv?.[1] < 0) bounced = true; if (!bounced) assert.ok(!s.struck.length, `${fps} コマ：行きの球が、的に当たった`); return b.on && !b.kv; }, 6);
    assert.ok(bounced && w.plates[0].down, `${fps} コマ：はね返った球が、的に当たらない (はね返り ${bounced}, z=${b.z})`);
    assert.deepEqual(s.struck, [0]);
  }));

  group('バンパーと 2〜4 人：仲間の体へ飛ばされても、はまらない・上へ登っていかない。仲間に囲まれても、仲間がどけば出られる。仲間の頭の上からも飛ぶ。投げられた仲間も、こわれない', () => each(fps => {
    const st = stage({ boxes: [floor, bumper(0, 0, 0), bumper(6, 0, 0), bumper(6, 0, 2.4)] });
    // 飛ばされる先に、仲間が立っている（柱のまん中から 1.5m）：横へ倒せば、4 秒で 1.5m より離れる
    let s = sim(st, fps, 0, 0, -0.95), { p } = s; s.friends = [[0, 0, -1.5, 1]];
    let top = 0; for (let i = 0; i < 4 * fps; i++) { s.tick(1, 1, 0.3); top = Math.max(top, p.y); }
    assert.ok(top < 0.85 && Math.hypot(p.x, p.z) > 1.5 && s.falls === 0, `${fps} コマ：仲間へ飛ばされて、はまった／登った (${p.x.toFixed(2)}, ${p.z.toFixed(2)}、高さ ${top.toFixed(2)})`);
    // 3 人に囲まれている（4 人め）：どこへも出られないが、足は 0.8m より上がらない。仲間がどけば、2 秒で出られる
    s = sim(st, fps, 0, 0, -0.8); ({ p } = s); s.friends = [[0, 0, -1.4, 1], [0.5, 0, -1.3, 1], [-0.5, 0, -1.3, 1]];
    top = 0; for (let i = 0; i < 5 * fps; i++) { s.tick(1, Math.sin(i / fps * 3), -1); top = Math.max(top, p.y); assert.ok([p.x, p.y, p.z, p.vy, p.kvx, p.kvz].every(Number.isFinite)); }
    assert.ok(top < 0.85 && s.falls === 0, `${fps} コマ：囲まれて、上へ登っていく (高さ ${top.toFixed(2)})`);
    s.friends = []; s.sec(2, 0, -1); assert.ok(Math.hypot(p.x, p.z) > 2.5, `${fps} コマ：仲間がどいても、出られない (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
    // 仲間の頭の上（足の高さ 1.3m）でも飛ばされる：はね上がらないので、着地は、地面から飛ばされたとき（4.7〜5.1m）より近い
    s = sim(st, fps, 0, 1.3, -0.8); ({ p } = s); s.friends = [[0, 0, -0.8, 1]]; s.tick(2);
    assert.ok(p.kvz < -5, `${fps} コマ：仲間の頭の上では、飛ばされない`); s.until('地面に着く', () => p.grounded && p.y === 0, 3);
    assert.ok(-p.z > 3 && -p.z < 4.3 && p.y === 0, `${fps} コマ：頭の上から飛ばされた先がちがう (${p.z})`);
    // 2 人ぶん積んだ上（足の高さ 2.6m）は、柱より 0.3m より上：飛ばされない
    s = sim(st, fps, 0, 2.6, -0.8); ({ p } = s); p.grounded = false; s.tick(2); assert.ok(!p.flung, `${fps} コマ：柱より高い所の体が、飛ばされた`);
    // 投げられた仲間（水平 4・上 6.5）が、バンパーへ飛びこむ：数値がこわれず、着地して歩ける
    for (const z of [-3, -2, -1.2]) {
      s = sim(st, fps, 0, 0.9, z); ({ p } = s); Object.assign(p, { grounded: false, vy: 6.5, kvz: 4 });
      s.until('着地', () => { assert.ok([p.x, p.y, p.z, p.vy].every(Number.isFinite) && p.y < 4); return p.grounded; }, 5);
      const x = p.x; s.sec(1.5, 1, 0); assert.ok(p.x > x + 1 || Math.hypot(p.x, p.z) > 3, `${fps} コマ：投げられてバンパーに当たったあと、歩けない`);
    }
    // 2 本のバンパーの間（まん中どうし 2.4m）：行ったり来たりしても、横へ倒せば 4 秒で出られる
    s = sim(st, fps, 6, 0, 1.2); ({ p } = s); top = 0;
    for (let i = 0; i < 4 * fps; i++) { s.tick(1, i < fps / 2 ? 0 : -1, i < fps / 2 ? 1 : 0); top = Math.max(top, p.y); }
    assert.ok(p.x < 4.5 && top < 0.85 && s.falls === 0, `${fps} コマ：2 本のバンパーの間から出られない／行き来するうちに高く上がる (${p.x.toFixed(2)}, ${p.z.toFixed(2)}、高さ ${top.toFixed(2)})`);
  }));

  group('ボット（b.toss）と重さ：球を投げて的に当て、的で上がる床に乗れる。球を持った人は 1 人ぶん・軽い箱を持った人は 2 人ぶん（FPS の指定で動く）', () => {
    const lift = { b: B(6, 0, 6, 2, 2, 0.4, 3), to: [0, 1, 0], mode: 'hold', on: [0] };
    const b = bot({ plates: [target(0, 2, 6), WP(-6, 0, -6, 2)], movers: [lift], crates: [ball(2, 0, -2), cell(-6, 0, -3)] }), { p, w } = b;
    b.toss(0, [0, 0], [0, 6]); assert.ok(w.plates[0].down, `ボットが投げた球が、的に当たらない ${b.where()}`);
    b.go([6, 6]); b.wait('的で動く床が上がる', () => near(p.y, 1), 3);
    b.wait('投げた球が、置き場に戻る', () => home(w.crates[0]) && w.crates[0].on, 8); b.grab(0); b.go([-6, -6]); run(b, 0.6); assert.ok(p.carry?.ball && !w.plates[1].down && w.plates[1].load === 1, '球を持った人が、2 人ぶんに数えられた');
    p.grabEnd(); b.grab(1); b.go([-6, -6]); run(b, 0.3); assert.ok(w.plates[1].down && w.plates[1].load === 2, '軽い箱を持った人が、2 人ぶんに数えられない');
    assert.equal(b.falls, 0);
  });

  group('点検（lint）とつなぎ（join）：まとあて・バンパーの正しいステージは通し、わざと入れたまちがいは見つける。つないでも、場所がずれるだけ', () => {
    const lift = { b: B(-8, 0, 8, 2, 2, 0.4, 3), to: [0, 2, 0], mode: 'hold', on: [0, 1], any: true };
    const good = o => stage({ boxes: [floor, bumper(6, 0, 6)], plates: [target(0, 2, 6), target(3, 1.5, 6, 4)], movers: [lift], crates: [ball(0, 0, 2)], cps: [CP(0, 0, 0)], ...o });
    assert.deepEqual(lint(good()), []);
    const bad = (o, text, n = 1) => { const found = lint(good(o)); assert.ok(found.length === n && found.every(k => text.test(k)), `点検が見つけない／ほかのものまで見つけた：${text}（${found.join('｜')}）`); };
    bad({ crates: [{ x: 0, y: 0, z: 2, s: 0.8 }] }, /（的）に当てる球が、ステージにない/, 2);   // 的 2 つのそれぞれについて知らせる
    bad({ plates: [target(0, 2, 6), target(3, -0.5, 6)] }, /（的）のまん中が、箱の中にある/);
    bad({ plates: [target(0, 2, 6), target(3, 5, 6)] }, /（的）.*に、球が届く足場がない/);
    bad({ plates: [target(0, 2, 6), target(3, 1.5, 6, 0)] }, /（的）の hold 0 は/);
    bad({ boxes: [floor, bumper(6, 0, 6), B(7.6, 2, 6, 1, 1, 2)] }, /（バンパー）のまん中から 1.6m 以内に、体をさえぎる箱 2 がある/);
    bad({ boxes: [floor, bumper(6, 0, 6, 20)] }, /（バンパー）の速さ 20 が、3〜13 でない/);
    bad({ boxes: [floor, bumper(6, 1, 6)] }, /（バンパー）の真下に、床がない/);
    bad({ crates: [ball(6, 0, 7.2)] }, /（球）の置き場が、バンパーから 1.6m 以内にある/);
    bad({ boxes: [floor, bumper(2, 0, 0)] }, /（バンパー）が、セーブ地点 0 から 2.5m 以内にある/);
    bad({ crates: [ball(-8, 0, 8)] }, /（球）の置き場が、動く床の上にある/);
    const half = () => ({ ...good(), goal: { x: 9, y: 0, z: 9 } });
    const j = join(kit, { name: 'j', first: ['x', half], second: ['y', half], off: [100, 50], link: () => ({ boxes: [B(0, 0, 30, 6, 6, 1)], cps: [CP(0, 0, 30, 'l')] }) });
    assert.deepEqual(lint(j), []);
    const w = makeWorld(j);
    assert.ok(w.bumpers.length === 2 && near((w.bumpers[1].x0 + w.bumpers[1].x1) / 2, 106) && near(w.plates[2].x, 100) && w.plates[2].kind === 'target' && near(w.crates[1].z, 52) && w.crates[1].ball && w.movers[1].on.join() === '2,3', 'つないだステージで、バンパー・的・球の場所や番号がずれていない');
  });
}

/* ── ステージ 7・8 の見直しで見つかった不具合の検査（ベルトの上で重なった箱・回る床の上での体の向き・乗り場の縁とゴンドラ・ななめに転がすゆきだま・さがっているつららの重さ） ── */
group('ベルト：重ねて置いた 2 つの箱は、止め合わずに、どちらも先まで運ばれる', () => {
  const b = bot({ boxes: [floor, kit.belt(B(0, 0.3, 6, 10, 1.5, 0.3), 0.8, 0)], crates: [cell(-4, 0.3, 6), cell(-4, 1.1, 6)] }), [lower, upper] = b.w.crates;
  run(b, 14);
  assert.ok(lower.x > 4.5 && upper.x > 3.5 && Math.abs(lower.x - upper.x) >= 0.8 - 1e-6, `重ねた箱が、ベルトの上で止まった／重なったまま (下 ${lower.x.toFixed(2)}・上 ${upper.x.toFixed(2)})`);
});
group('メリーゴーラウンド：スティックを倒している間、体の向きはスティックの向きにそろう（床の回転で、先へ回らない）', () => {
  const b = bot({ movers: [kit.turntable(0, 0.2, 0, 6)] }), { p } = b;
  b.place(0, 0.2, -4.5); p.ry = 0; run(b, 1.5, 0, 1);
  assert.ok(p.on?.m?.da && Math.abs(Math.atan2(Math.sin(p.ry), Math.cos(p.ry))) < 0.02, `回る床の上で北へ歩いた体の向きが、北から ${(p.ry * 180 / Math.PI).toFixed(1)} 度ずれた ${b.where()}`);
});
group('かんらんしゃ：乗り場の縁（ゴンドラとのすき間 0.2m）に立っている人を、通りすぎるゴンドラが押し出さない', () => {
  const b = bot({ boxes: [floor, B(-3.2, 1, 4, 3, 3, 1)], movers: [...kit.wheel(0, 1, 4, 4, 4)] }), { p } = b;
  b.place(-1.75, 1, 4); run(b, 20);
  assert.ok(near(p.x, -1.75, 0.05) && near(p.z, 4, 0.05) && near(p.y, 1), `乗り場の縁に立っていた人が、ゴンドラに押された ${b.where()}`);
});
group('ゆきだま：ななめに転がしても、進んだ長さだけ太る（4m で 1m）', () => {
  const k = Math.SQRT1_2, b = bot({ boxes: [kit.snow(B(0, 0, 0, 24, 24, 1))], crates: [kit.snowball(-5, 0, -5)] }), { p } = b, c = b.w.crates[0];
  b.place(-5 - 0.95 * k, 0, -5 - 0.95 * k); run(b, 0.1); b.face(c.x, c.z); assert.equal(p.grabStart(), c);
  const [x0, z0] = [c.x, c.z]; hold(b, '玉を、ななめに 4m 転がす', k, k, () => Math.hypot(c.x - x0, c.z - z0) >= 4, 20);
  assert.ok(near(c.s, 1, 0.03), `ななめに 4m 転がした玉が ${c.s.toFixed(3)}m（1m のはず）`);
});
group('つらら：さがっている間は、真下のうすい氷に重さを数えない', () => {
  const b = bot({ boxes: [B(-6, 0, 0, 8, 6, 1), B(8, 0, 0, 8, 6, 1), B(1, 5, 0, 4, 4, 1), B(1, -4, 0, 8, 8, 1)], movers: [kit.thinIce(1, 0, 0, 6, 4)], crates: [kit.icicle(1, 4, 0, 2.5, 1)], cps: [CP(-6, 0, 0)] }), m = b.w.movers[0];
  for (let i = 0; i < 3 * FPS; i++) { b.tick(); assert.ok(!m.gone && m.clock === 0 && m.wt === 0, `さがっているつらら（氷の 1.5m 上）で、うすい氷にひびが入った (重さ ${m.wt})`); }
});
