// ステージ 13「よみせ広場」を 1 人で解く手順：西のかんらんしゃでてっぺんの台へ上がり、でんちを持って広場へとび下りる → 南のコーヒーカップ（回る床 2 枚）を歩いて渡り、島のでんちを持って戻る
// → 東のバンパーで島へはね飛ばされ、でんちを持って、島のバンパーで広場へはね返る → まとあて屋台で球を的に当て、下りてきた台のでんちを取る → 4 つをソケットへ → 橋をわたって門の島のゴールへ。
// そのあと fresh() で：順番を変えた道・やり直せること（落としたでんち・投げた球）・できてはいけないこと（でんち 3 つ・荷物を持ってすき間を跳ぶ・体や置いた球で的を押す・4 人で積んで投げる）
export default (b, { assert, fresh }) => {
  const BRIDGE = 0, GONDOLAS = [1, 2, 3, 4, 5, 6], LIFT = 9;                          // 動く床の番号
  const TOP_CELL = 0, CUP_CELL = 1, ISLE_CELL = 2, PRIZE_CELL = 3, BALL = 4;          // 箱の番号
  const TARGET = 4;                                                                   // 信号の番号（0〜3 は橋のソケット）
  const near = (a, v, e = 0.05) => Math.abs(a - v) < e;
  const idle = (q, s) => { for (let i = 0; i < s * q.FPS; i++) q.tick(); };
  const move = (q, i, x, y, z) => { Object.assign(q.w.crates[i], { x, y, z, vy: 0, moved: true }); q.w.fit(q.w.crates[i]); };   // 検査のために、箱をその場所へ置く
  const socketIn = (q, k) => { const t = q.w.plates[k]; q.put(t.x, t.z); q.wait(`ソケット ${k} にでんちが入る`, () => t.down, 3); };
  // バンパー（x, z）に、(dx, dz) の側からふれて、はね飛ばされ、着地して止まるまで待つ
  const bump = (q, x, z, dx, dz) => {
    q.go([x + dx * 1.4, z + dz * 1.4]); q.go([x, z], () => q.p.flung, 4);
    q.wait('はね飛ばされて、着地する', () => q.p.grounded, 4); idle(q, 1.5);
  };

  // 西：いちばん下に来たゴンドラへ、広場の西の縁から歩いて乗り、てっぺんで台へ下りる。でんちを持って、台から広場へとび下り、ソケット 0 へ
  const wheel = q => {
    const { w, p } = q, low = () => GONDOLAS.find(i => w.movers[i].box.y1 < 0.3 && Math.abs(q.center(i)[1]) < 1.2);
    q.go([-10.5, -5]); q.go([-11.6, 0]);
    q.wait('ゴンドラが、いちばん下に来る', () => low() != null, 30);
    const g = low(), k = w.movers[g];
    q.go(() => q.center(g)); assert.equal(p.on, k.box, `広場の縁から、ゴンドラへ歩いて乗れない ${q.where()}`);
    q.wait('ゴンドラが、てっぺんに来る', () => k.box.y1 > 13.8, 20);
    q.go([-10.9, 0]); assert.ok(near(p.y, 14) && q.falls === 0, `てっぺんの台へ下りられない ${q.where()}`);
    q.grab(TOP_CELL); q.go([-8.6, 1.4], () => p.grounded && p.y < 0.1, 8);
    assert.ok(p.carry === w.crates[TOP_CELL] && q.falls === 0, `でんちを持ったまま、台から広場へ下りられない ${q.where()}`);
    socketIn(q, 0);
  };
  // 南：回る床 2 枚を歩いて渡り、島のでんちを持って戻って、ソケット 1 へ
  const cups = q => {
    q.go([0, -9.5]); q.go([0, -24.8]);
    assert.ok(near(q.p.y, 0) && q.falls === 0, `回る床を渡って、島に着けない ${q.where()}`);
    q.grab(CUP_CELL); q.go([0, -24.6]); q.go([0, -9.5]);
    assert.ok(q.p.carry === q.w.crates[CUP_CELL] && q.falls === 0, `でんちを持って、回る床を戻れない ${q.where()}`);
    socketIn(q, 1);
  };
  // 東：広場のバンパーの東がわ（柱と縁の間）からふれて、島へ。でんちを持って、島のバンパーの西がわからふれて、広場へ。ソケット 2 へ
  const bumpers = q => {
    q.go([11.4, -2.5]); bump(q, 10, 0, 1, 0);
    assert.ok(q.p.x > 16.4 && near(q.p.y, 0) && q.falls === 0 && q.p.cp === 3, `バンパーで、東の島（セーブ地点）へ渡れない ${q.where()}`);
    q.grab(ISLE_CELL); q.go([16.7, -3.5]); bump(q, 18, -6.5, -1, 0);
    assert.ok(q.p.x < 12 && q.p.y > -0.1 && q.p.y < 0.4 && q.p.carry === q.w.crates[ISLE_CELL] && q.falls === 0, `でんちを持って、バンパーで広場へ戻れない ${q.where()}`);
    socketIn(q, 2);
  };
  // 北東：球を的に当てると、賞品の台が 14m から下りてくる。台のでんちをソケット 3 へ
  const stall = q => {
    const { w } = q, lift = w.movers[LIFT];
    assert.ok(lift.f === 0 && near(w.crates[PRIZE_CELL].y, 14), 'はじめから、賞品の台が下りている');
    q.toss(BALL, [7, 8.2], [11.2, 8.2]);
    assert.ok(w.plates[TARGET].down, '球が、的に当たらない');
    q.wait('賞品の台が下りてくる', () => lift.f === 1, 8); idle(q, 0.5);
    assert.ok(near(w.crates[PRIZE_CELL].y, 0.3, 0.02), `でんちが、台と一緒に下りてこない (${w.crates[PRIZE_CELL].y.toFixed(2)})`);
    q.grab(PRIZE_CELL); socketIn(q, 3);
  };
  // 橋があがったら、門の島のゴールへ
  const finish = q => {
    q.wait('門の島への橋があがる', () => q.w.movers[BRIDGE].f === 1, 4);
    q.go([0, 9]); q.go([0, 29]);
    assert.ok(q.p.goal && q.falls === 0, `ゴールに着いていない ${q.where()} 落ちた回数 ${q.falls}`);
  };

  { // ── 1 人の基本の道 ──
    idle(b, 1); assert.equal(b.w.movers[BRIDGE].f, 0, 'はじめから橋があがっている');
    wheel(b); cups(b); bumpers(b);
    assert.equal(b.w.movers[BRIDGE].f, 0, 'でんち 3 つで、橋があがった');
    stall(b); finish(b);
  }

  { // ── 順番を変えても解ける（まとあて → バンパー → カップ → かんらんしゃ） ──
    const q = fresh(); stall(q); bumpers(q); cups(q); wheel(q); finish(q);
  }

  { // ── やり直せること ──
    // かんらんしゃ：ゴンドラに乗ったまま 1 周して、でんちを持って下でおりてもよい。台から空へ落としたでんちは、台へ戻る
    let q = fresh(); const { w, p } = q, low = () => GONDOLAS.find(i => w.movers[i].box.y1 < 0.3 && Math.abs(q.center(i)[1]) < 1.2);
    q.go([-11.6, 0]); q.wait('ゴンドラが下に来る', () => low() != null, 30); let g = low();
    q.go(() => q.center(g)); q.wait('てっぺん', () => w.movers[g].box.y1 > 13.8, 20); q.go([-10.9, 0]); q.grab(TOP_CELL);
    q.go([-11.7, 0]); q.wait('次のゴンドラが、てっぺんに来る', () => (g = GONDOLAS.find(i => w.movers[i].box.y1 > 13.75 && Math.abs(q.center(i)[1]) < 1)) != null, 12);
    q.go(() => q.center(g)); q.wait('ゴンドラが下に来る', () => w.movers[g].box.y1 < 0.25, 20); q.go([-10.5, 0]);
    assert.ok(near(p.y, 0) && p.carry === w.crates[TOP_CELL] && q.falls === 0, `でんちを持って、ゴンドラで下りられない ${q.where()}`);
    move(q, TOP_CELL, -20, 5, 0); p.carry = null; w.crates[TOP_CELL].held = null;
    q.wait('空へ落としたでんちが、台へ戻る', () => near(w.crates[TOP_CELL].y, 14) && near(w.crates[TOP_CELL].x, -10.3), 6);
    // バンパー：島のバンパーに、まちがえて南からふれると、島の南へ飛んで落ち、島のセーブ地点（着地した所でふれている）へ戻る。持っていたでんちは、置き場へ戻る
    q = fresh(); const c = q.w.crates[ISLE_CELL];
    q.place(19.5, 0, 0, 3); q.grab(ISLE_CELL); q.go([20, -8.4]); q.go([18, -8.4]); q.go([18, -6.5], () => q.p.flung, 4);
    q.wait('南へはね飛ばされて、落ちる', () => q.falls === 1, 6); q.wait('でんちが島の置き場へ戻る', () => near(c.x, 25.5) && near(c.z, 3.5) && near(c.y, 0), 6);
    q.wait('島のセーブ地点へ戻る', () => q.p.grounded, 6); assert.ok(q.p.x > 16.4 && near(q.p.y, 0), `落ちたあと、島のセーブ地点へ戻らない ${q.where()}`);
    // まとあて：外した球は、5 秒で置き場へ戻る。持って歩いて、置いても戻る
    q = fresh(); const ball = q.w.crates[BALL];
    q.toss(BALL, [7, 8.2], [7, -5]); assert.ok(!q.w.plates[TARGET].down, '的と逆へ投げたのに、当たった');
    q.wait('外した球が、置き場へ戻る', () => near(ball.x, 7) && near(ball.z, 8.2) && ball.on, 7);
    q.grab(BALL); q.go([0, 0]); q.p.grabEnd(); q.wait('置いた球が、置き場へ戻る', () => near(ball.x, 7) && near(ball.z, 8.2) && ball.on, 7);
    assert.equal(q.falls, 0);
  }

  { // ── できてはいけないこと ──
    const throwFrom = (q, x, y, z, fx, fz, land, what) => {                         // (x, y, z) から (fx, fz) の向きへ投げられ（ページの投げ方：vy 6.5・横 4）、「つかむ」を押したまま
      q.place(x, y, z); q.face(x + fx, z + fz); Object.assign(q.p, { vy: 6.5, kvx: 4 * fx, kvz: 4 * fz, grounded: false }); q.p.grabStart();
      let ok = false;
      for (let i = 0; i < 8 * q.FPS && !ok && q.falls === 0; i++) { q.tick(fx, fz); ok = land() && (q.p.grounded || !!q.p.hang); }
      q.p.grabEnd(); assert.ok(!ok, `${what} ${q.where()}`);
    };
    // でんちが 3 つでは、橋はあがらない。ソケットは、人が乗っても押されない。橋がなければ、門の島へは渡れない
    let q = fresh();
    move(q, TOP_CELL, -4.5, 0, 7.5); move(q, CUP_CELL, -1.5, 0, 7.5); move(q, ISLE_CELL, 1.5, 0, 7.5); idle(q, 2);
    assert.ok([0, 1, 2].every(k => q.w.plates[k].down) && q.w.movers[BRIDGE].f === 0, 'でんち 3 つで、橋があがった');
    q.place(4.5, 0, 6); q.friend = [4.5, 0, 7.5, 3]; idle(q, 2);
    assert.ok(!q.w.plates[3].down && q.w.movers[BRIDGE].f === 0, '人がソケットに乗って、橋があがった');
    q.friend = null; q.go([0, 9]); q.face(0, 30); for (let i = 0; i < q.FPS; i++) q.tick(0, 1);
    q.p.jump(); for (let i = 0; i < 3 * q.FPS; i++) q.tick(0, 1);
    assert.ok(q.falls === 1 && !q.p.goal, `橋なしで、門の島へ渡れた ${q.where()}`);
    // 的は、体・置いた球・ほかの箱では押されない（投げた球だけ）。当てなければ、賞品の台は 14m の上のまま
    q = fresh(); q.friend = [11.2, 1.5, 8.2, 3]; move(q, BALL, 11.2, 2, 8.2); move(q, CUP_CELL, 11.2, 2, 8.2); idle(q, 3);
    assert.ok(!q.w.plates[TARGET].down && q.w.movers[LIFT].f === 0 && near(q.w.crates[PRIZE_CELL].y, 14), '体や、投げていない球・箱で、的が押された');
    q.friend = null;
    // でんちを持って、東の島から広場へは跳べない（4.4m）：走って跳んでも、仲間 1 人・2 人・箱と 3 人を積んだ高さから、いちばん速く跳んでも落ちる。でんちは島へ戻る
    for (const h of [0, 1.3, 2.6, 4.7]) {
      q = fresh(); const c = q.w.crates[ISLE_CELL];
      q.place(19.5, 0, 0, 3); q.grab(ISLE_CELL);
      if (h) { q.w.extra = [{ x0: 16.4, x1: 16.9, z0: -3.25, z1: -2.75, y0: 0, y1: h, friend: true }]; q.place(16.65, h, -3, 3); } else { q.go([19.5, -3]); q.go([16.6, -3], () => q.p.x < 16.75); }
      Object.assign(q.p, { hvx: -2.3, hvz: 0 }); q.face(0, -3); q.p.jump();
      for (let i = 0; i < 4 * q.FPS && !q.falls; i++) { q.tick(-1, 0); assert.ok(!(q.p.grounded && q.p.x < 12.2), `でんちを持って、島から広場へ跳べた (高さ ${h}) ${q.where()}`); }
      assert.equal(q.falls, 1, `でんちを持って跳んだのに、落ちない (高さ ${h}) ${q.where()}`);
      q.wait('でんちが島へ戻る', () => near(c.x, 25.5) && near(c.z, 3.5), 6);
    }
    // 4 人でも：かんらんしゃの台（14m）・賞品の台（14m）の下に、でんち 2 つと仲間 3 人を積み、てっぺんから跳んでつかんでも届かない
    for (const [x, z, fx, what] of [[-8.6, 0, -1, 'かんらんしゃの台'], [7.9, 5.9, 1, '賞品の台']]) {
      q = fresh(); move(q, CUP_CELL, x, 0, z); move(q, ISLE_CELL, x, 0.8, z); idle(q, 0.2);
      q.w.extra = [0, 1, 2].map(k => ({ x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25, y0: 1.6 + 1.3 * k, y1: 2.9 + 1.3 * k, friend: true }));
      q.place(x, 5.5, z); idle(q, 0.2); assert.ok(near(q.p.y, 5.5), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
      q.face(x + fx, z); q.p.jump(); q.p.grabStart(); let hi = 0;
      for (let i = 0; i < 3 * q.FPS; i++) { q.tick(fx, 0); hi = Math.max(hi, q.p.y); }
      q.p.grabEnd(); assert.ok(hi < 11.5, `積み上げたてっぺんから、${what}に届いてしまう (いちばん上 ${hi.toFixed(2)})`);
    }
    // 4 人でも：でんち 2 つと仲間 2 人を積んだてっぺん（4.2m）から投げても、門の島（14m 先）には届かない
    const top = 1.6 + 2.6 + 0.9;
    for (const x of [-4.5, 0, 4.5]) { q = fresh(); throwFrom(q, x, top, 10.75, 0, 1, () => q.p.z > 23.5 && q.p.y > -1, `広場の北の縁から投げられて、門の島に届いた (x ${x})`); }
    // 門の島・カップの島は、広場から 14m 以上。かんらんしゃのゴンドラの通り道と台からは、どの島も 14m 以上（高い所から投げられても、13m までしか飛ばない）
    const s = q.w.stage, [plaza, gate, cup, isle, deck] = s.boxes, ring = s.movers[GONDOLAS[0]], r = ring.orbit;
    const gap = (a, k) => Math.hypot(Math.max(0, a.x0 - k.x1, k.x0 - a.x1), Math.max(0, a.z0 - k.z1, k.z0 - a.z1));
    const sweep = { x0: ring.b.x0, x1: ring.b.x1, z0: ring.b.z0 - r, z1: ring.b.z1 + r };
    assert.ok(gap(plaza, gate) >= 14 && gap(plaza, cup) >= 14, '門の島か、カップの島が、広場から 14m より近い');
    for (const k of [gate, cup, isle]) for (const a of [sweep, deck]) assert.ok(gap(a, k) >= 14, `かんらんしゃ（ゴンドラの通り道・台）から 14m 以内に、島がある (${gap(a, k).toFixed(1)}m)`);
    assert.ok(gap(plaza, isle) >= 3.6, '東の島が、荷物を持って跳べる近さにある');
  }
};
