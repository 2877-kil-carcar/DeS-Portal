// ステージ 14「まわる夜のステージ」を 1 人で解く手順：東の回る床（まん中にバンパー）に乗って島へ回してもらい、でんち X を持って戻る → X を桟橋のソケットへ（かんらんしゃが回る）
// → ゴンドラでてっぺんの台へ上がり、でんち Y を持って桟橋へとび下りる → Y と、ソケットから抜いた X を、北の縁のソケットへ（橋があがる）
// → 船着き場の球を持って、大きな回る床に乗り、回りながら的 3 つに当てる（1 回ごとに、戻った球を取りに行く）→ 東の橋をわたってゴールへ。
// そのあと fresh() で：やり直せること（バンパーに飛ばされる・止まったかんらんしゃ・外した球）・できてはいけないこと（でんちなしのかんらんしゃ・でんち 1 つの橋・船着き場からの的・4 人で積んで投げる）
export default (b, { assert, fresh }) => {
  const GONDOLAS = [0, 1, 2, 3], HUB = 4, BRIDGE = 5, DISC = 6, LAST = 7;             // 動く床の番号
  const X = 0, Y = 1, BALL = 2;                                                       // 箱の番号
  const POWER = 0, TARGETS = [3, 4, 5];                                               // 信号の番号（1・2 は橋のソケット）
  const near = (a, v, e = 0.05) => Math.abs(a - v) < e;
  const idle = (q, s) => { for (let i = 0; i < s * q.FPS; i++) q.tick(); };
  const move = (q, i, x, y, z) => { Object.assign(q.w.crates[i], { x, y, z, vy: 0, moved: true }); q.w.fit(q.w.crates[i]); };   // 検査のために、箱をその場所へ置く
  const socketIn = (q, k) => { const t = q.w.plates[k]; q.put(t.x, t.z); q.wait(`ソケット ${k} にでんちが入る`, () => t.down, 3); };
  const low = q => GONDOLAS.find(i => q.w.movers[i].box.y1 < 0.3 && Math.abs(q.center(i)[1]) < 1.2);   // いちばん下に来ているゴンドラ

  // 東：回る床の輪（まん中から 3m）に立って、向こうがわまで回してもらう。島のでんち X を持って、同じに戻る
  const hub = q => {
    const { w, p } = q;
    q.go([11.5, 0]); q.go([13.3, 0]); assert.equal(p.on, w.movers[HUB].box, `広場から、回る床へ歩いて乗れない ${q.where()}`);
    q.wait('床が、東の島の前まで回る', () => p.x > 18.8 && Math.abs(p.z) < 1.2, 14); q.go([21.5, 0]);
    assert.ok(near(p.y, 0) && q.falls === 0, `回る床から、東の島へ下りられない ${q.where()}`);
    q.grab(X); q.go([19.4, 0]); q.wait('床が、広場の前まで回る', () => p.x < 13.8 && Math.abs(p.z) < 1.2, 14); q.go([11, 0]);
    assert.ok(p.carry === w.crates[X] && q.falls === 0, `でんち X を持って、回る床を戻れない ${q.where()}`);
  };
  // 西：ソケットに X を入れると、かんらんしゃが回る。ゴンドラでてっぺんの台へ上がり、Y を持って桟橋へとび下りる
  const wheel = q => {
    const { w, p } = q;
    idle(q, 1); assert.ok(near(w.movers[0].box.y1, 0, 0.01), 'でんちを入れる前から、かんらんしゃが回っている');
    socketIn(q, POWER);
    q.go([-17.5, -1]); q.wait('ゴンドラが、いちばん下に来る', () => low(q) != null, 30);
    const g = low(q), k = w.movers[g];
    q.go(() => q.center(g)); assert.equal(p.on, k.box, `桟橋から、ゴンドラへ歩いて乗れない ${q.where()}`);
    q.wait('ゴンドラが、てっぺんに来る', () => k.box.y1 > 13.8, 20);
    q.go([-17.2, 0]); assert.ok(near(p.y, 14) && q.falls === 0, `てっぺんの台へ下りられない ${q.where()}`);
    q.grab(Y); q.go([-13.6, 1.4], () => p.grounded && p.y < 0.1, 8);
    assert.ok(p.carry === w.crates[Y] && q.falls === 0, `でんち Y を持ったまま、台から桟橋へ下りられない ${q.where()}`);
  };
  // Y を橋のソケットへ。かんらんしゃのソケットから X を抜いて（かんらんしゃは止まる）、もう 1 つのソケットへ。橋をわたって船着き場へ
  const bridge = q => {
    const { w } = q;
    socketIn(q, 1); assert.equal(w.movers[BRIDGE].f, 0, 'でんち 1 つで、橋があがった');
    q.grab(X); idle(q, 0.5); const y = w.movers[0].box.y1; idle(q, 1);
    assert.ok(!w.plates[POWER].down && near(w.movers[0].box.y1, y, 1e-6), 'でんちを抜いても、かんらんしゃが回っている');
    socketIn(q, 2); q.wait('船着き場への橋があがる', () => w.movers[BRIDGE].f === 1, 6);
    q.go([0, 9.5]); q.go([0, 25]);
    assert.ok(near(q.p.y, 0) && q.falls === 0, `橋をわたって、船着き場に着けない ${q.where()}`);
  };
  // 球を持って、大きな回る床の縁の近く（まん中から 5.1m）に立ち、まだ当てていない的が 5.9m 以内に回ってきたら、そちらを向いて投げる。球が船着き場へ戻ったら、くり返す
  const shoot = q => {
    const { w, p } = q, c = w.crates[BALL];
    q.grab(BALL); q.go([0, 31.2]); assert.equal(p.on, w.movers[DISC].box, `船着き場から、回る床へ歩いて乗れない ${q.where()}`);
    let t; q.wait('的が、前に回ってくる', () => (t = TARGETS.map(i => w.plates[i]).find(k => !k.down && Math.hypot(k.x - p.x, k.z - p.z) < 5.9)), 20);
    q.face(t.x, t.z); assert.equal(p.throw(), c, '球を投げられない');
    q.wait('球が、的に当たる', () => t.down, 3);
    q.wait('球が、船着き場へ戻る', () => c.on && near(c.z, 28.8, 0.1) && near(c.x, 0, 0.1), 8);
  };
  const finish = q => {
    const { w } = q;
    for (let n = 0; n < 3; n++) { assert.equal(w.movers[LAST].f, 0, `的 ${n} つで、ゴールへの橋があがった`); shoot(q); }
    q.wait('ゴールの島への橋があがる', () => w.movers[LAST].f === 1, 6);
    q.go([5.3, 36.3]); q.go([25, 36.3]);
    assert.ok(q.p.goal && q.falls === 0, `ゴールに着いていない ${q.where()} 落ちた回数 ${q.falls}`);
  };

  { // ── 1 人の基本の道 ──
    idle(b, 1); assert.ok(b.w.movers[BRIDGE].f === 0 && b.w.movers[LAST].f === 0, 'はじめから橋があがっている');
    hub(b); wheel(b); bridge(b); finish(b);
  }

  { // ── やり直せること ──
    // 回る床のまん中のバンパーに歩いて入ると、でんちを持ったまま、外へはね飛ばされる（床の外へ落ちたら、やり直し。でんちは島へ戻る）。もう一度、輪に乗って回れば渡れる
    let q = fresh(); const { w, p } = q, c = w.crates[X];
    q.place(24.3, 0, 0.5, 1); q.grab(X); q.go([19.4, 0]); q.go([16.3, 0], () => p.flung, 4);
    assert.ok(p.flung, 'まん中のバンパーにふれても、はね飛ばされない');
    for (let i = 0; i < 4 * q.FPS && !(p.grounded && !p.flung && Math.hypot(p.hvx, p.hvz) < 0.1); i++) q.tick();
    if (q.falls) q.wait('でんち X が島へ戻る', () => near(c.x, 27) && near(c.z, -2) && c.on, 6); else assert.ok(p.carry === c, 'はね飛ばされて、でんちを落とした');
    // かんらんしゃ：回っている間にでんちを抜かれて、ゴンドラが高い所で止まっても、とび下りれば戻れる（空へ落ちたら、やり直し）。台から空へ落とした Y は、台へ戻る
    q = fresh(); move(q, X, -13.2, 0, 2.2); q.place(-17.5, 0, -1, 2);
    q.wait('ゴンドラが下に来る', () => low(q) != null, 30); const g = low(q); q.go(() => q.center(g));
    q.wait('ゴンドラが 9m まで上がる', () => q.w.movers[g].box.y1 > 9, 20); move(q, X, 0, 0, 0); idle(q, 1);
    const at = q.w.movers[g].box.y1; idle(q, 1); assert.ok(near(q.w.movers[g].box.y1, at, 1e-6) && near(q.p.y, at, 0.01), `でんちを抜いたのに、ゴンドラが止まらない ${q.where()}`);
    q.go([-13, q.p.z], () => q.falls > 0 || (q.p.grounded && q.p.y < 0.1), 8);
    assert.ok(q.falls === 1 || near(q.p.y, 0), `止まったゴンドラから、とび下りて戻れない ${q.where()}`);
    move(q, Y, -25, 5, 0); q.wait('空へ落とした Y が、台へ戻る', () => near(q.w.crates[Y].y, 14) && near(q.w.crates[Y].x, -16.3), 6);
    // まとあて：外した球も、5 秒で船着き場へ戻る
    q = fresh(); move(q, X, -2, 0, 7.5); move(q, Y, 2, 0, 7.5); q.wait('橋があがる', () => q.w.movers[BRIDGE].f === 1, 6); q.place(0, 0, 25.5, 3);
    const ball = q.w.crates[BALL]; q.grab(BALL); q.go([0, 31.2]); q.face(0, 0); q.p.throw();
    q.wait('外した球が、船着き場へ戻る', () => ball.on && near(ball.z, 28.8, 0.1) && near(ball.x, 0, 0.1), 9);
    assert.ok(TARGETS.every(i => !q.w.plates[i].down), '的と逆へ投げたのに、当たった');
  }

  { // ── できてはいけないこと ──
    const throwFrom = (q, x, y, z, fx, fz, land, what) => {                         // (x, y, z) から (fx, fz) の向きへ投げられ（ページの投げ方：vy 6.5・横 4）、「つかむ」を押したまま
      q.place(x, y, z); q.face(x + fx, z + fz); Object.assign(q.p, { vy: 6.5, kvx: 4 * fx, kvz: 4 * fz, grounded: false }); q.p.grabStart();
      let ok = false;
      for (let i = 0; i < 8 * q.FPS && !ok && q.falls === 0; i++) { q.tick(fx, fz); ok = land() && (q.p.grounded || !!q.p.hang); }
      q.p.grabEnd(); assert.ok(!ok, `${what} ${q.where()}`);
    };
    const top = 1.6 + 2.6 + 0.9;                                                      // でんち 2 つと仲間 2 人を積んだ上の人に、持ち上げられた高さ
    // かんらんしゃは、でんちがなければ回らない（人がソケットに乗っても）。止まったゴンドラは、下・7m の横 2 つ・てっぺん
    let q = fresh(); q.place(-13.2, 0, 0.8, 2); q.friend = [-13.2, 0, 2.2, 3]; idle(q, 4);
    assert.ok(!q.w.plates[POWER].down && near(q.w.movers[0].box.y1, 0, 1e-6), '人がソケットに乗って、かんらんしゃが回った');
    q.friend = null;
    const hs = GONDOLAS.map(i => q.w.movers[i].box.y1).sort((a, c) => a - c);
    assert.ok(near(hs[0], 0) && near(hs[1], 7) && near(hs[2], 7) && near(hs[3], 14), `止まったゴンドラの高さが、0・7・7・14 でない (${hs})`);
    // 4 人でも：7m で止まったゴンドラの、輪のまん中がわの縁に、でんち 2 つと仲間 3 人を積み、てっぺんから跳んでつかんでも、てっぺんのゴンドラ・台（14m）には届かない
    const side = GONDOLAS.find(i => near(q.w.movers[i].box.y1, 7) && q.center(i)[1] > 0), [gx, gz] = q.center(side), ez = gz - 1.2;
    q.w.extra = [{ x0: gx - 0.4, x1: gx + 0.4, z0: ez - 0.4, z1: ez + 0.4, y0: 7, y1: 8.6 }, ...[0, 1, 2].map(k => ({ x0: gx - 0.25, x1: gx + 0.25, z0: ez - 0.25, z1: ez + 0.25, y0: 8.6 + 1.3 * k, y1: 9.9 + 1.3 * k, friend: true }))];
    q.place(gx, 12.5, ez); idle(q, 0.2); assert.ok(near(q.p.y, 12.5), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
    q.face(gx, 0); q.p.jump(); q.p.grabStart(); let ok = false;
    for (let i = 0; i < 3 * q.FPS; i++) { q.tick(0, -1); ok ||= (q.p.grounded || !!q.p.hang) && q.p.y > 13.2; }
    q.p.grabEnd(); assert.ok(!ok, `7m で止まったゴンドラに積み上げて、てっぺんに届いてしまう ${q.where()}`);
    // 4 人でも：桟橋に積んだてっぺんから跳んでつかんでも、台（14m）には届かない
    q = fresh(); move(q, X, -13.6, 0, -1.5); move(q, Y, -13.6, 0.8, -1.5); idle(q, 0.2);
    q.w.extra = [0, 1, 2].map(k => ({ x0: -13.85, x1: -13.35, z0: -1.75, z1: -1.25, y0: 1.6 + 1.3 * k, y1: 2.9 + 1.3 * k, friend: true }));
    q.place(-13.6, 5.5, -1.5); idle(q, 0.2); q.face(-16, -1.5); q.p.jump(); q.p.grabStart(); let hi = 0;
    for (let i = 0; i < 3 * q.FPS; i++) { q.tick(-1, 0); hi = Math.max(hi, q.p.y); }
    q.p.grabEnd(); assert.ok(hi < 11.5, `桟橋に積み上げたてっぺんから、台に届いてしまう (いちばん上 ${hi.toFixed(2)})`);
    // 橋は、でんち 1 つではあがらない。人がソケットに乗ってもあがらない。橋がなければ、積んで投げても、船着き場（14m 先）へは届かない
    q = fresh(); move(q, X, -2, 0, 7.5); q.place(2, 0, 6); q.friend = [2, 0, 7.5, 3]; idle(q, 2);
    assert.ok(q.w.plates[1].down && !q.w.plates[2].down && q.w.movers[BRIDGE].f === 0, 'でんち 1 つと人で、橋があがった');
    q.friend = null;
    for (const x of [-1.2, 0, 1.2]) { q = fresh(); throwFrom(q, x, top, 10.75, 0, 1, () => q.p.z > 23.5 && q.p.y > -1, `広場の北の縁から投げられて、船着き場に届いた (x ${x})`); }
    // 的は、船着き場からは当たらない：北の角から、地面でも、4 人で積んだ上（足が 4.2m）からでも。回る床に置いた球・体でも押されない
    for (const h of [0, 4.2]) for (const k of TARGETS) for (const x of [-1.2, 1.2]) {
      q = fresh(); const t = q.w.plates[k], c = q.w.crates[BALL];
      if (h) q.w.extra = [{ x0: x - 0.25, x1: x + 0.25, z0: 29.4, z1: 29.9, y0: 0, y1: h, friend: true }];
      q.place(0, 0, 27.5, 3); q.grab(BALL); q.place(x, h, 29.65, 3); idle(q, 0.1); q.face(t.x, t.z);
      assert.equal(q.p.throw(), c); q.wait('投げた球が落ちる', () => c.on || c.y < -5 || near(c.z, 28.8, 0.01), 8);
      assert.ok(!t.down, `船着き場（高さ ${h}）から投げた球が、的 ${k} に当たった`);
    }
    q = fresh(); const t = q.w.plates[TARGETS[1]]; move(q, BALL, t.x, t.y, t.z); q.friend = [t.x, t.y - 0.7, t.z, 3]; idle(q, 2);
    assert.ok(TARGETS.every(i => !q.w.plates[i].down), '投げていない球や体で、的が押された');
    // 的が 2 つでは、ゴールへの橋はあがらない。橋がなければ、回る床の東の縁に積んで投げても、ゴールの島（14m 先）へは届かない
    q = fresh(); q.w.plates[TARGETS[0]].hitT = q.w.plates[TARGETS[2]].hitT = 1; idle(q, 2);   // 検査のために、的 2 つを当たったことにする（w.hit と同じ）
    assert.ok(q.w.plates[TARGETS[0]].down && q.w.movers[LAST].f === 0, '的 2 つで、ゴールへの橋があがった');
    for (const z of [35, 36.3, 37.6]) { q = fresh(); throwFrom(q, 5.7, top, z, 1, 0, () => q.p.x > 19.8 && q.p.y > -1, `回る床の東の縁から投げられて、ゴールの島に届いた (z ${z})`); }
    // 東の島・船着き場・ゴールの島への、すき間
    const s = q.w.stage, [plaza, pier, isle, dock, goal, deck] = s.boxes, ring = s.movers[0], r = ring.orbit;
    const gap = (a, k) => Math.hypot(Math.max(0, a.x0 - k.x1, k.x0 - a.x1), Math.max(0, a.z0 - k.z1, k.z0 - a.z1));
    const sweep = { x0: ring.b.x0, x1: ring.b.x1, z0: ring.b.z0 - r, z1: ring.b.z1 + r };
    assert.ok(gap(plaza, isle) >= 8 && gap(plaza, dock) >= 14, '東の島か、船着き場が、広場に近すぎる');
    for (const a of [plaza, pier, isle, dock]) assert.ok(gap(a, goal) >= 14, `ゴールの島が、ほかの足場から 14m より近い (${gap(a, goal).toFixed(1)}m)`);
    for (const k of [isle, dock, goal]) for (const a of [sweep, deck]) assert.ok(gap(a, k) >= 14, `かんらんしゃ（ゴンドラの通り道・台）から 14m 以内に、島がある (${gap(a, k).toFixed(1)}m)`);
    const disc = s.movers[DISC].b, cx = (disc.x0 + disc.x1) / 2, cz = (disc.z0 + disc.z1) / 2;
    assert.ok(Math.hypot(Math.max(0, goal.x0 - cx), Math.max(0, goal.z0 - cz, cz - goal.z1)) - disc.round >= 14, 'ゴールの島が、大きな回る床の縁から 14m より近い');
    for (const k of TARGETS) { const p = s.plates[k]; assert.ok(gap(dock, { x0: p.x, x1: p.x, z0: p.z, z1: p.z }) >= 13, `的 ${k} が、船着き場から 13m より近い`); }
  }
};
