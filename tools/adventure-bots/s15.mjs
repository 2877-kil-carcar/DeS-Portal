// ステージ 15「ゆきあかりの広場」を 1 人で解く手順：西の雪原でゆきだまを転がして太らせ、小屋の戸の板を割ってでんちを取る → 東の湖の氷を手ぶらで渡り、島のでんちを持って氷に乗って、
// 割れた氷から下の通り道へ落ち、段を上がって広場へ → たいまつで南西のほこらの氷の壁をとかして、でんちを取る → たいまつで南東のつららを落とし、割れたふたの下の穴から、
// つららの柱を踏み台にして、でんちを持って出る → 4 つをソケットへ → 橋をわたって見晴らし台のゴールへ。
// そのあと fresh() で：順番を変えた道・やり直せること（落とした玉・でんち・たいまつ）・できてはいけないこと（小さい玉・人やでんちで板を割る・玉を段や敷居の上へ押す・でんちを持って氷を渡る・
// 通り道から 1 人で島へ上がる・遠いたいまつ・4 人で積んで投げる）
export default (b, { assert, fresh }) => {
  const BRIDGE = 0, ICE = 1;                                                          // 動く床の番号
  const TORCH = 0, BALL = 1, HUT_CELL = 2, ISLE_CELL = 3, SHRINE_CELL = 4, ICICLE = 5, PIT_CELL = 6;   // 箱の番号
  const near = (a, v, e = 0.05) => Math.abs(a - v) < e;
  const idle = (q, s) => { for (let i = 0; i < s * q.FPS; i++) q.tick(); };
  const move = (q, i, x, y, z) => { Object.assign(q.w.crates[i], { x, y, z, vy: 0, moved: true }); q.w.fit(q.w.crates[i]); };   // 検査のために、箱をその場所へ置く
  const hop = (q, from, to) => { q.go(from); q.face(...to); q.p.jump(); q.go(to); };
  // 玉を、縁から落ちるまで (dx, dz) の向きへ押す（落ちたら手を放して止まる：押しつづけると、自分も縁から落ちる）
  const tip = (q, from, dx, dz) => { q.grab(BALL, from); for (let n = 0; q.w.crates[BALL].on && n < 30 * q.FPS; n++) q.tick(dx, dz); q.p.grabEnd(); for (let n = 0; n < q.FPS / 2; n++) q.tick(); };
  const box = (q, f) => q.w.stage.boxes.findIndex(f);
  const door = q => box(q, k => k.planks && k.x0 < -20), lid = q => box(q, k => k.planks && k.x0 > 0), wall = q => box(q, k => k.frozen);
  const broken = (q, i) => q.w.broken.has(i);
  const socket = (q, k) => { const t = q.w.plates[k]; q.put(t.x, t.z); q.wait(`ソケット ${k} にでんちが入る`, () => t.down, 3); };

  // 西：ゆきだまを雪原の西の端まで転がして（15m：1.8m まで太る）、小屋の戸の板を割る。玉の横を通り、敷居を跳んで、でんちを取る
  const snowfield = (q, k) => {
    const c = q.w.crates[BALL];
    q.go([-11, 0]); q.go([-13.4, 0.9]);
    assert.ok(!broken(q, door(q)) && c.s === 0.6, 'はじめから戸の板が割れているか、玉が太っている');
    q.push(BALL, [-13.7, 0], -1, 0);
    assert.ok(broken(q, door(q)), `太らせた玉を押しこんでも、戸の板が割れない (玉 ${c.s.toFixed(2)}m、x=${c.x.toFixed(2)})`);
    assert.ok(near(c.s, 1.8, 0.01) && near(c.y, -1) && c.x > -30.6 + c.s / 2 - 0.1, `玉が 1.8m でない／敷居をこえて小屋に入った (${c.s.toFixed(2)}m、x=${c.x.toFixed(2)})`);
    q.go([-28, 1.5]); hop(q, [-29.9, 1.5], [-31.6, 1.5]);
    q.grab(HUT_CELL); q.go([-31.2, 1.5]); q.go([-28, 1.5]); q.go([-13.2, 3]); hop(q, [-12.7, 3], [-11, 3]);
    socket(q, k);
  };
  // 東：氷を手ぶらで渡り（割れない）、島のでんちを持って氷に乗る → ひびが入って割れ、下の通り道へ落ちる → 西の端の段を 3 つ上がって広場へ
  const lake = (q, k) => {
    const ice = q.w.movers[ICE];
    q.go([11, 0]); q.go([25.5, 0]);
    assert.ok(near(q.p.y, 0) && !ice.gone && ice.clock === 0 && q.falls === 0, `手ぶらの 1 人で、氷を渡れない ${q.where()}`);
    q.grab(ISLE_CELL); q.go([24.6, 0]);
    q.go([14, 0], () => q.p.grounded && q.p.y < -2.5, 8);
    assert.ok(near(q.p.y, -3) && q.p.carry === q.w.crates[ISLE_CELL] && q.falls === 0, `でんちを持って氷に乗っても、下の通り道へ落ちない ${q.where()}`);
    q.go([13, -1.9]); hop(q, [13, -2.1], [13, -3.5]); hop(q, [13, -4.1], [13, -5.5]); hop(q, [12.5, -5.5], [10.8, -5.5]);
    assert.ok(near(q.p.y, 0), `通り道の段から、広場へ上がれない ${q.where()}`);
    socket(q, k);
  };
  // 南西：たいまつを氷の壁の 2m 手前まで持っていくと、2 秒でとける。たいまつを置いて、ほこらのでんちを取る
  const shrine = (q, k) => {
    q.grab(TORCH); q.go([-7, -8]); q.face(-7, -10);
    assert.ok(!broken(q, wall(q)), 'はじめから氷の壁がとけている');
    q.wait('氷の壁がとける', () => broken(q, wall(q)), 4);
    q.put(-3, -7.5); q.go([-7, -9]); q.go([-7, -12.6]); q.grab(SHRINE_CELL); q.go([-7, -9]);
    socket(q, k);
  };
  // 南東：ひさしの下で、たいまつをつららへ向けて 2 秒 → 落ちて、ふたを割り、穴の底に立つ。穴へ下りて、でんちを持ち、柱（1.1m）から縁へ跳ぶ
  const pit = (q, k) => {
    const c = q.w.crates[ICICLE];
    q.grab(TORCH); q.go([7, -11.2]); q.face(7, -13);
    assert.ok(!c.fell && !broken(q, lid(q)), 'はじめから、つららが落ちているか、ふたが割れている');
    q.wait('つららが落ちて、ふたを割り、穴の底に立つ', () => c.fell && c.on && broken(q, lid(q)), 6);
    assert.ok(near(c.y, -2.2) && near(c.x, 7) && near(c.z, -12.55), `つららが、穴の底に立たない (${c.x.toFixed(2)}, ${c.y.toFixed(2)}, ${c.z.toFixed(2)})`);
    q.put(3, -8.5); q.go([6, -11.6]); q.go([6, -13.2], () => q.p.grounded && q.p.y < -2, 6);
    q.grab(PIT_CELL, [6.05, -13.35]);
    hop(q, [6.05, -12.6], [7, -12.6]); assert.ok(near(q.p.y, -1.1), `でんちを持って、つららの柱に乗れない ${q.where()}`);
    hop(q, [7, -12.4], [7, -11]); assert.ok(near(q.p.y, 0) && q.p.carry, `でんちを持って、柱から穴の縁へ上がれない ${q.where()}`);
    socket(q, k);
  };
  // 橋があがったら、見晴らし台のゴールへ
  const finish = q => {
    q.wait('見晴らし台への橋があがる', () => q.w.movers[BRIDGE].f === 1, 4);
    q.go([0, 9]); q.go([0, 29]);
    assert.ok(q.p.goal && q.falls === 0, `ゴールに着いていない ${q.where()} 落ちた回数 ${q.falls}`);
  };

  { // ── 1 人の基本の道 ──
    b.go([0, 0]); idle(b, 1);
    assert.ok(b.w.movers[BRIDGE].f === 0, 'はじめから橋があがっている');
    snowfield(b, 0); lake(b, 1); shrine(b, 2);
    assert.equal(b.w.movers[BRIDGE].f, 0, 'でんち 3 つで、橋があがった');
    pit(b, 3); finish(b);
  }

  { // ── 順番を変えても解ける（つらら → ほこら → 湖 → 雪原） ──
    const q = fresh(); q.go([0, 0]); pit(q, 3); shrine(q, 2); lake(q, 1); snowfield(q, 0); finish(q);
  }

  { // ── やり直せること ──
    // ゆきだま：雪原の縁から落とすと、小さくなって元の場所へ戻る。太らせ足りない玉（1m 未満）では割れないが、引きもどして、もっと転がせば割れる
    let q = fresh(); const c = q.w.crates[BALL];
    q.go([-11, 0]); q.go([-14.5, 1.5]); tip(q, [-14.5, 0.8], 0, -1);
    q.wait('落とした玉が、元の場所へ戻る', () => near(c.x, -14.5) && near(c.z, 0) && near(c.y, -1) && c.s === 0.6, 8);
    move(q, BALL, -28.5, -1, 0); q.go([-27, 0]); q.push(BALL, [-27.7, 0], -1, 0);
    assert.ok(!broken(q, door(q)) && c.s < 1, `1m 未満の玉で、戸の板が割れた (${c.s.toFixed(2)}m)`);
    q.grab(BALL, [c.x + c.s / 2 + 0.6, 0]); for (let i = 0; i < 5 * q.FPS; i++) q.tick(1, 0);
    q.p.grabEnd(); q.push(BALL, [c.x + c.s / 2 + 0.6, 0], -1, 0);
    assert.ok(broken(q, door(q)) && c.s >= 1, `引きもどして太らせた玉でも、戸の板が割れない (${c.s.toFixed(2)}m)`);
    // でんち・たいまつ：穴（空）へ落とすと、元の場所へ戻る。たいまつを持って氷に乗ると、下の通り道へ落ちる（そこから段で戻れる）
    q = fresh(); move(q, ISLE_CELL, 0, 0, -30); q.wait('落ちたでんちが、島へ戻る', () => near(q.w.crates[ISLE_CELL].x, 28) && near(q.w.crates[ISLE_CELL].y, 0), 6);
    q.go([0, -3]); q.grab(TORCH); q.go([11, 0]); q.go([20, 0], () => q.p.grounded && q.p.y < -2.5, 8);
    assert.ok(q.p.carry?.torch && q.falls === 0, `たいまつを持って氷に乗って、通り道へ落ちない ${q.where()}`);
    q.go([13, -1.9]); hop(q, [13, -2.1], [13, -3.5]); hop(q, [13, -4.1], [13, -5.5]); hop(q, [12.5, -5.5], [10.8, -5.5]);
    assert.ok(near(q.p.y, 0) && q.p.carry?.torch, `たいまつを持って、通り道から広場へ戻れない ${q.where()}`);
    q.p.grabEnd(); idle(q, 0.3); move(q, TORCH, 0, 0, -30); q.wait('落ちたたいまつが、広場へ戻る', () => near(q.w.crates[TORCH].x, 0) && near(q.w.crates[TORCH].z, -5) && near(q.w.crates[TORCH].y, 0), 6);
  }

  { // ── つららの真下のふたの上に、たいまつを置いてしまっても、やり直せる：つららは、たいまつの上に立つ（ふたは割れない）。たいまつを拾えば、つららが落ちて、ふたを割る ──
    const q = fresh(), c = q.w.crates[ICICLE];
    q.go([0, -3]); q.grab(TORCH); q.go([7, -10.6]); q.put(7, -12.3);
    q.wait('つららが、置いたたいまつの上に立つ', () => c.fell && c.on && near(c.y, 0.8), 6);
    assert.ok(!broken(q, lid(q)), 'たいまつの上に立ったつららで、ふたが割れた');
    q.go([7, -10.8]); q.face(7, -12.3); assert.equal(q.p.grabStart(), q.w.crates[TORCH], 'つららの下のたいまつを、拾えない');
    q.wait('たいまつを拾うと、つららが落ちて、ふたを割り、穴の底に立つ', () => broken(q, lid(q)) && c.on && near(c.y, -2.2), 6);
    assert.ok(q.falls === 0 && q.p.carry?.torch, `たいまつを持ったまま、穴の縁にいられない ${q.where()}`);
  }

  { // ── できてはいけないこと ──
    const throwFrom = (q, x, y, z, fx, fz, land, what) => {                         // (x, y, z) から (fx, fz) の向きへ投げられ（ページの投げ方：vy 6.5・横 4）、「つかむ」を押したまま
      q.place(x, y, z); q.face(x + fx, z + fz); Object.assign(q.p, { vy: 6.5, kvx: 4 * fx, kvz: 4 * fz, grounded: false }); q.p.grabStart();
      let ok = false;
      for (let i = 0; i < 8 * q.FPS && !ok && q.falls === 0; i++) { q.tick(fx, fz); ok = land() && (q.p.grounded || !!q.p.hang); }
      q.p.grabEnd(); assert.ok(!ok, `${what} ${q.where()}`);
    };
    const tower = (q, x, z, base, n) => { q.w.extra = Array.from({ length: n }, (_, k) => ({ x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25, y0: base + 1.3 * k, y1: base + 1.3 * (k + 1), friend: true })); };   // (x, z) に、仲間を n 人積む
    const leap = (q, fx, fz) => { q.face(q.p.x + fx, q.p.z + fz); q.p.jump(); q.p.grabStart(); let hi = -99; for (let i = 0; i < 3 * q.FPS; i++) { q.tick(fx, fz); hi = Math.max(hi, q.p.y); } q.p.grabEnd(); return hi; };
    // でんちが 3 つでは、橋はあがらない。ソケットは、人が乗っても押されない。橋がなければ、見晴らし台へは渡れない
    let q = fresh();
    move(q, HUT_CELL, -6, 0, 7); move(q, ISLE_CELL, -2, 0, 7); move(q, SHRINE_CELL, 2, 0, 7); idle(q, 2);
    assert.ok(q.w.plates[2].down && q.w.movers[BRIDGE].f === 0, 'でんち 3 つで、橋があがった');
    q.place(6, 0, 6); q.friend = [6, 0, 7, 3]; idle(q, 2);
    assert.ok(!q.w.plates[3].down && q.w.movers[BRIDGE].f === 0, '人がソケットに乗って、橋があがった');
    q.friend = null; q.go([0, 9]); q.face(0, 30); for (let i = 0; i < q.FPS; i++) q.tick(0, 1);
    q.p.jump(); for (let i = 0; i < 3 * q.FPS; i++) q.tick(0, 1);
    assert.ok(q.falls === 1 && !q.p.goal, `橋なしで、見晴らし台へ渡れた ${q.where()}`);
    // 4 人でも：でんち 2 つと仲間 2 人を積んだてっぺん（4.2m）から投げても、見晴らし台（14m 先）には届かない
    for (const x of [-4.5, 0, 4.5]) { q = fresh(); throwFrom(q, x, 1.6 + 2.6 + 0.9, 10.75, 0, 1, () => q.p.z > 23.5 && q.p.y > -1, `広場の北の縁から投げられて、見晴らし台に届いた (x ${x})`); }
    // 小屋の戸の板は、でんち・たいまつ・仲間がふれても割れない。板があるうちは、小屋に入れない。玉は、広場の段（1m）を上がらない
    q = fresh(); move(q, TORCH, -29.3, -1, 1); move(q, ISLE_CELL, -29.3, -1, -1); q.friend = [-29.5, -1, 0, 3]; idle(q, 2); q.friend = null;
    assert.ok(!broken(q, door(q)), 'でんち・たいまつ・仲間がふれるだけで、戸の板が割れた');
    q.go([-11, 3]); q.go([-27, 0]); assert.throws(() => q.go([-33, 0], null, 6), /着けない/, '戸の板を通りぬけて、小屋に入れた');
    q.w.resize(q.w.crates[BALL], 1.8); move(q, BALL, -14, -1, -2); q.go([-16.4, -2]); q.push(BALL, [-15.4, -2], 1, 0);
    assert.ok(near(q.w.crates[BALL].y, -1) && q.w.crates[BALL].x < -12.8, `玉が、広場の段を上がった (${q.w.crates[BALL].x.toFixed(2)}, ${q.w.crates[BALL].y.toFixed(2)})`);
    // 4 人でも：1.8m の玉の上に仲間 3 人を積み、てっぺんから跳んでつかんでも、小屋の壁（雪原から 15m）には届かない
    move(q, BALL, -29, -1, 3.5); idle(q, 0.2); tower(q, -29, 3.5, 0.8, 3);
    q.place(-29, 4.7, 3.5); idle(q, 0.2); assert.ok(near(q.p.y, 4.7), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
    assert.ok(leap(q, -1, 0) < 11.5, '積み上げたてっぺんから、小屋の壁の上に届いてしまう');
    // 湖：でんちを持った人は、走って、割れる直前に跳んでも、氷（12m）を渡りきれない。2 人で乗ると割れる。通り道から島へは、1 人では上がれない
    q = fresh(); q.w.extra = [];
    q.place(25, 0, 0, 2); q.grab(ISLE_CELL);
    q.go([10, 0], () => q.w.movers[ICE].clock > 0.7, 6); q.p.jump();
    q.go([10, 0], () => q.p.grounded && !q.w.movers[ICE].gone || q.falls > 0, 8);
    assert.ok(q.p.y < -2.5, `でんちを持って、氷を渡りきれた ${q.where()}`);
    q = fresh(); q.go([11, 0]); q.go([18, 0]); q.friend = [20, 0, 1, 1]; q.wait('2 人で乗った氷が割れる', () => q.w.movers[ICE].gone, 2); q.friend = null;
    q.wait('通り道へ落ちる', () => q.p.grounded && near(q.p.y, -3), 3); q.wait('氷が戻る', () => !q.w.movers[ICE].gone, 6);
    q.go([23.5, 0]); assert.ok(leap(q, 1, 0) < -0.2 && near(q.p.y, -3) && q.falls === 0, `氷の下の通り道から、1 人で島へ上がれた ${q.where()}`);   // 島は 3m 上（仲間の頭の上からなら届くが、手ぶらで島に着くだけ：でんちは、氷を割らないと下ろせない）
    // ほこら：たいまつを氷の壁から 2.5m に置いても、とけない。とけるまでは入れない。4 人で積んでも、壁（14m）には届かない
    q = fresh(); move(q, TORCH, -7, 0, -7.5); idle(q, 5);
    assert.ok(!broken(q, wall(q)), '2.5m 離して置いたたいまつで、氷の壁がとけた');
    q.go([-7, -8.6]); assert.throws(() => q.go([-7, -13], null, 6), /着けない/, '氷の壁を通りぬけて、ほこらに入れた');
    move(q, ISLE_CELL, -9, 0, -9.5); move(q, HUT_CELL, -9, 0.8, -9.5); idle(q, 0.2); tower(q, -9, -9.5, 1.6, 3);
    q.place(-9, 5.5, -9.5); idle(q, 0.2); assert.ok(near(q.p.y, 5.5), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
    assert.ok(leap(q, 0, -1) < 11.5, '積み上げたてっぺんから、ほこらの壁の上に届いてしまう');
    // つららの穴：ふたは、人やでんちが乗っても割れない。たいまつを広場（遠く）に置いたままでは、つららは落ちない。ふたがあるうちは、底のでんちに手が届かない
    q = fresh(); move(q, ISLE_CELL, 7.8, 0, -13); q.go([6.2, -11.5]); q.go([6.2, -13.5]); q.friend = [7, 0, -14.3, 3]; idle(q, 3); q.friend = null;
    assert.ok(!broken(q, lid(q)) && !q.w.crates[ICICLE].fell && near(q.p.y, 0), '人やでんちが乗って、ふたが割れた／たいまつなしで、つららが落ちた');
    q.go([6.1, -13.4]); q.face(6.1, -14.4); const got = q.p.grabStart(); q.p.grabEnd();
    assert.ok(got !== q.w.crates[PIT_CELL], 'ふたの上から、穴の底のでんちをつかめた');
  }
};
