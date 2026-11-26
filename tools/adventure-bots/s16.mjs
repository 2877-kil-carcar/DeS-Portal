// ステージ 16「オーロラのいただき」を 1 人で解く手順：たいまつでゆきだまの囲いの氷の壁をとかす → 玉を雪の上で 4〜8m だけ転がし（1m〜1.45m）、石の道を通って、低いくぐり口（1.45m）へ押しこみ、
// 奥の板を割って倉のでんちを取る → たいまつを北のベルトにのせて島へ送り、氷を手ぶらで渡って受け取り、島の倉の氷の壁をとかす → でんちとたいまつを南のベルトで送り返し、氷を渡って戻る
// → 2 つをソケットへ → 橋をわたり、池の上のつらら 3 本を手前から順に落として飛び石にし、たいまつを持ってわたって、いただきの氷の壁をとかし、ゴールへ。
// そのあと fresh() で：順番を変えた道・やり直せること（太らせすぎた玉・小さい玉・水に落としたたいまつ・池に落ちたあと）・できてはいけないこと（囲いの中の玉・
// たいまつを持って氷を渡る・ベルトの穴をくぐる・ベルトの口から口へ跳ぶ・つららなしで池を渡る・4 人で積んで投げる・いただきの壁の端を回りこむ）
export default (b, { assert, fresh }) => {
  const BRIDGE = 0, VALLEY = 2, POND = 4;                                             // 動く床の番号（谷の氷・池の氷）
  const TORCH = 0, BALL = 1, WEST_CELL = 2, ISLE_CELL = 3, ICICLE = 4;                // 箱の番号（つららは 4〜6）
  const near = (a, v, e = 0.05) => Math.abs(a - v) < e;
  const idle = (q, s) => { for (let i = 0; i < s * q.FPS; i++) q.tick(); };
  const move = (q, i, x, y, z) => { Object.assign(q.w.crates[i], { x, y, z, vy: 0, moved: true }); q.w.fit(q.w.crates[i]); };   // 検査のために、箱をその場所へ置く
  const hop = (q, from, to) => { q.go(from); q.face(...to); q.p.jump(); q.go(to); };
  // 玉を、縁から落ちるまで (dx, dz) の向きへ押す（落ちたら手を放して止まる：押しつづけると、自分も縁から落ちる）
  const tip = (q, from, dx, dz) => { q.grab(BALL, from); for (let n = 0; q.w.crates[BALL].on && n < 30 * q.FPS; n++) q.tick(dx, dz); q.p.grabEnd(); for (let n = 0; n < q.FPS / 2; n++) q.tick(); };
  const box = (q, f) => q.w.stage.boxes.findIndex(f), broken = (q, i) => q.w.broken.has(i);
  const pen = q => box(q, k => k.frozen && k.x1 < -13), door = q => box(q, k => k.planks), vault = q => box(q, k => k.frozen && k.x0 > 20), gate = q => box(q, k => k.frozen && k.z0 > 30);
  const socket = (q, k) => { const t = q.w.plates[k]; q.put(t.x, t.z); q.wait(`ソケット ${k} にでんちが入る`, () => t.down, 3); };
  // つかんだ玉を、pred が合うまで (dx, dz) の向きへ動かす（押しても引いても同じ）
  const drag = (q, what, pred, dx, dz) => { const c = q.w.crates[BALL]; for (let n = 0; !pred(c); n++) { assert.ok(q.p.carry === c && n < 30 * q.FPS, `玉を動かせない：${what} (玉 ${c.x.toFixed(2)}, ${c.z.toFixed(2)}・${c.s.toFixed(2)}m) ${q.where()}`); q.tick(dx, dz); } };
  // 玉を、くぐり口（z 0）の前から西へ押しこむ。進めなくなるまで
  const shove = q => { const c = q.w.crates[BALL]; q.go([c.x + c.s / 2 + 1.5, c.z]); q.push(BALL, [c.x + c.s / 2 + 0.6, c.z], -1, 0); };

  // 西：囲いの西の氷の壁をとかし、玉を引き出す。雪の上を西へ 3m（0.9m）・北へ 1.5m（1.05m ほど）転がし、石の道（z 2.2）を西の石の上まで行って、くぐり口の前（z 0）へ下ろす。
  // 東がわへ回って押しこむと、板が割れ、玉は倉の中へ入る。でんちを持って、くぐり口から戻る
  const snowfield = (q, k) => {
    const c = q.w.crates[BALL];
    q.grab(TORCH); q.go([-9, 5.5]);
    assert.ok(!broken(q, pen(q)), 'はじめから囲いの氷の壁がとけている');
    q.go([-11.5, 4]); q.go([-15.6, 0]); q.face(-14, 0);
    q.wait('囲いの氷の壁がとける', () => broken(q, pen(q)), 4);
    q.put(-16, 3.5); q.go([-14.5, 0.6]);
    q.grab(BALL, [-12.65, 0]);
    drag(q, '囲いから引き出して、雪の上を西へ', () => c.s >= 0.9, -1, 0);
    assert.ok(near(c.x, -19, 0.15), `石の上で太った／雪の上で太らない (0.9m になったのが x=${c.x.toFixed(2)})`);
    drag(q, '北の石の道へ', () => c.z >= 2.2, 0, 1); const size = c.s;
    assert.ok(size > 1.02 && size < 1.18, `雪の上を 4.5m ほど転がした玉が ${size.toFixed(3)}m（1.05〜1.15m のはず）`);
    drag(q, '石の道を西へ', () => c.x <= -26.2, -1, 0); drag(q, 'くぐり口の前へ', () => c.z <= 0.03, 0, -1);
    q.p.grabEnd(); assert.equal(c.s, size, '石の上で太った');
    q.go([c.x, 2]); q.go([-24, 2]); assert.ok(!broken(q, door(q)), 'はじめから板が割れている');
    shove(q);
    assert.ok(broken(q, door(q)) && c.x < -33, `ちょうどいい大きさの玉を押しこんでも、板が割れない／倉へ入らない (${c.s.toFixed(2)}m、x=${c.x.toFixed(2)})`);
    q.go([-33, 2.5]); q.grab(WEST_CELL); q.go([-33, 2.5]); q.go([-32.6, 0]); q.go([-27, 0]); q.go([-15, 4]); hop(q, [-10.7, 4], [-9, 4]);
    socket(q, k);
  };
  // たいまつ（か、でんち）を、ベルトの口 (x, z) に置く。from は、置くときに立つがわ（置いたら離れる：体がそばにあると、箱が進まない）
  const send = (q, i, x, z, from) => { q.grab(i); q.go(from); q.put(x, z); q.go(from); };
  // 東：たいまつを北のベルトで島へ送り、氷を手ぶらで渡る。島の倉の氷の壁をとかし、でんちとたいまつを南のベルトで送り返して、氷を渡って戻る
  const valley = (q, k) => {
    const t = q.w.crates[TORCH], c = q.w.crates[ISLE_CELL], ice = q.w.movers[VALLEY];
    send(q, TORCH, 10.9, 6.25, [8.5, 6.25]);
    q.go([9, 0]); q.go([19.5, 0]);
    assert.ok(near(q.p.y, 0) && ice.clock === 0 && q.falls === 0, `手ぶらの 1 人で、谷の氷を渡れない ${q.where()}`);
    q.wait('たいまつが、ベルトで島へ着く', () => t.x > 17.8 && t.on && !t.on.belt, 14);
    assert.ok(!broken(q, vault(q)), 'ベルトで運ばれるたいまつで、島の倉の氷の壁がとけた');
    q.grab(TORCH); q.go([23.2, 0]); q.face(25, 0);
    q.wait('島の倉の氷の壁がとける', () => broken(q, vault(q)), 4);
    q.go([19.5, -6.25]); q.put(17.4, -6.25); q.go([24, 0]); q.go([27, 0]);
    q.grab(ISLE_CELL); q.go([24, 0]); q.go([19.5, -6.25]); q.put(17.4, -6.25);
    q.go([19.5, 0]); q.go([9, 0]);
    assert.ok(near(q.p.y, 0) && q.falls === 0, `手ぶらの 1 人で、谷の氷を戻れない ${q.where()}`);
    q.wait('たいまつが、ベルトでキャンプへ着く', () => t.x < 10.3 && t.on && !t.on.belt, 14);
    q.go([8.5, -6.25]); q.grab(TORCH); q.put(5, -3);
    q.wait('でんちが、ベルトでキャンプへ着く', () => c.x < 10.3 && c.on && !c.on.belt, 14);
    q.go([8.5, -6.25]); q.grab(ISLE_CELL); socket(q, k);
  };
  // 北：橋をわたり、つららを手前から順に落として（氷を割って池の底に立つ）、飛び石を跳んでわたる。いただきの氷の壁をとかして、ゴールへ
  const stone = (q, k) => { const c = q.w.crates[ICICLE + k]; q.wait(`つらら ${k} が落ちて、池の底に立つ`, () => c.fell && c.on && near(c.y, -3.2), 8); return c; };
  const summit = q => {
    q.wait('つららの洞への橋があがる', () => q.w.movers[BRIDGE].f === 1, 4);
    q.grab(TORCH); q.go([0, 7]); q.go([0, 24]); q.go([0, 27.6]); q.face(0, 30);
    assert.ok(![0, 1, 2].some(k => q.w.crates[ICICLE + k].fell), 'はじめから、つららが落ちている');
    for (const k of [0, 1, 2]) {
      const c = stone(q, k);
      assert.ok(!q.w.crates[ICICLE + 2].fell || k === 2, '手前のつららをあたためている間に、奥のつららが落ちた');
      hop(q, [0, q.p.z], [0, c.z + 0.4]); q.face(0, c.z + 3);
      assert.ok(near(q.p.y, 0.2) && q.p.carry?.torch && q.falls === 0, `たいまつを持って、飛び石 ${k} に乗れない ${q.where()}`);
    }
    hop(q, [0, q.p.z], [0, 37]); q.go([0, 38.2]); q.face(0, 40);
    assert.ok(near(q.p.y, 0) && q.p.carry?.torch && q.falls === 0, `たいまつを持って、いただきに着けない ${q.where()}`);
    q.wait('いただきの氷の壁がとける', () => broken(q, gate(q)), 4);
    q.go([0, 43.5]);
    assert.ok(q.p.goal && q.falls === 0, `ゴールに着いていない ${q.where()} 落ちた回数 ${q.falls}`);
  };

  { // ── 1 人の基本の道 ──
    b.go([0, -4]); idle(b, 1);
    assert.ok(b.w.movers[BRIDGE].f === 0, 'はじめから橋があがっている');
    snowfield(b, 0);
    assert.equal(b.w.movers[BRIDGE].f, 0, 'でんち 1 つで、橋があがった');
    valley(b, 1); summit(b);
  }

  { // ── 順番を変えても解ける（谷 → 雪原） ──
    const q = fresh(); q.go([0, -4]); valley(q, 1); snowfield(q, 0); summit(q);
  }

  // 検査のために：囲いの氷の壁をとかし（たいまつを、囲いの西に 2.6 秒置く）、玉を size にして (x, z) に置く
  const ball = (q, size, x, z) => {
    if (!broken(q, pen(q))) { const t = q.w.crates[TORCH], home = [t.x, t.y, t.z]; move(q, TORCH, -14.9, -1, 0); idle(q, 2.6); move(q, TORCH, ...home); assert.ok(broken(q, pen(q)), '検査の前提：囲いの氷の壁がとけない'); }
    q.w.resize(q.w.crates[BALL], size); move(q, BALL, x, -1, z); idle(q, 0.2);
  };
  // 検査のために：でんち 2 つをソケットに入れて、橋をあげる
  const bridge = q => { move(q, WEST_CELL, -2, 0, 6); move(q, ISLE_CELL, 2, 0, 6); q.wait('橋があがる', () => q.w.movers[BRIDGE].f === 1, 6); };

  { // ── やり直せること ──
    // 太らせすぎた玉（1.5m）は、くぐり口に入らない。縁から落とすと、小さくなって囲いの中へ戻る。小さい玉（0.98m）は、くぐり口に入るが、板は割れない。引きもどして、雪の上で太らせれば割れる
    let q = fresh(); const c = q.w.crates[BALL];
    q.go([-9, 4]); q.go([-11.5, 4]); ball(q, 1.5, -26.8, 0); shove(q);
    assert.ok(!broken(q, door(q)) && c.x > -28 + 0.7, `1.5m の玉が、くぐり口に入った (x=${c.x.toFixed(2)})`);
    q.go([-26, 2.5]); q.go([c.x, 1.5]); tip(q, [c.x, c.s / 2 + 0.6], 0, -1);
    q.wait('落とした玉が、小さくなって囲いの中へ戻る', () => near(c.x, -11.8) && near(c.z, 0) && near(c.y, -1) && c.s === 0.6, 8);
    ball(q, 0.98, -26.8, 0); shove(q);
    assert.ok(!broken(q, door(q)) && near(c.x, -31.4 + 0.49, 0.1), `0.98m の玉で、板が割れた／くぐり口の奥まで入らない (x=${c.x.toFixed(2)})`);
    q.grab(BALL, [c.x + c.s / 2 + 0.6, 0]); drag(q, 'くぐり口から引き出して、雪の上へ', () => c.x >= -25, 1, 0);
    drag(q, 'くぐり口の前へ戻す', () => c.x <= -26.5, -1, 0); q.p.grabEnd();
    assert.ok(c.s >= 1 && c.s <= 1.45, `雪の上を少し転がした玉が ${c.s.toFixed(2)}m`);
    q.push(BALL, [c.x + c.s / 2 + 0.6, 0], -1, 0); assert.ok(broken(q, door(q)), `太らせなおした玉でも、板が割れない (${c.s.toFixed(2)}m)`);
    // たいまつ：水に落とすと、キャンプへ戻る。たいまつを持って谷の氷に乗ると、割れて水に落ち、セーブ地点からやり直し（たいまつは、キャンプへ戻る）
    q = fresh(); const t = q.w.crates[TORCH];
    q.grab(TORCH); q.go([9, 0]); q.go([17, 0], () => q.falls > 0, 8);
    q.wait('水に落ちたたいまつが、キャンプへ戻る', () => near(t.x, 0) && near(t.z, -2) && near(t.y, 0), 6);
    assert.ok(q.falls === 1 && !q.p.carry && q.p.x < 10, `たいまつを持って、谷の氷を渡れた ${q.where()}`);
    // 池：飛び石から落ちても、立った飛び石は残る（洞の岸のセーブ地点から、たいまつを取りなおして続けられる）
    q = fresh(); bridge(q); q.grab(TORCH); q.go([0, 7]); q.go([0, 24]); q.go([0, 27.6]); q.face(0, 30);
    const c0 = stone(q, 0); hop(q, [0, q.p.z], [0, c0.z + 0.4]); q.face(0, c0.z + 3); stone(q, 1);
    q.go([2, c0.z], () => q.falls > 0, 6);
    q.wait('池に落ちて、洞の岸からやり直し', () => q.p.grounded && near(q.p.z, 24.5, 1) && near(t.z, -2), 8);
    assert.ok(q.w.crates[ICICLE].fell && q.w.crates[ICICLE + 1].fell && !q.w.crates[ICICLE + 2].fell && near(q.w.crates[ICICLE + 1].y, -3.2), '池に落ちたら、立った飛び石がなくなった');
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
    // でんち 1 つでは、橋はあがらない。橋がなければ、洞へは渡れない。4 人で積んで投げても、洞の岸（14m 先）には届かない
    let q = fresh(); move(q, WEST_CELL, -2, 0, 6); q.place(2, 0, 5); q.friend = [2, 0, 6, 3]; idle(q, 2); q.friend = null;
    assert.ok(q.w.plates[0].down && !q.w.plates[1].down && q.w.movers[BRIDGE].f === 0, 'でんち 1 つと人で、橋があがった');
    for (const x of [-4, 0, 4]) { q = fresh(); throwFrom(q, x, 1.6 + 2.6 + 0.9, 8.75, 0, 1, () => q.p.z > 21.5 && q.p.y > -1, `キャンプの北の縁から投げられて、洞の岸に届いた (x ${x})`); }
    // 囲い：氷の壁をとかすまで、玉は出せない（押しても、壁で止まる）。キャンプの段（1m）も上がらない
    q = fresh(); const c = q.w.crates[BALL];
    q.go([-9, 4]); q.go([-11.5, 4]); q.go([-11, 2.8]); hop(q, [-11, 2.7], [-10.9, 0.9]); q.push(BALL, [-10.9, 0], -1, 0);
    assert.ok(c.x > -13.7 + 0.29 && !broken(q, pen(q)), `氷の壁をとかさないのに、玉が囲いを出た (x=${c.x.toFixed(2)})`);
    ball(q, 1.8, -12.5, 3.6); q.go([-14.6, 3.6]); q.push(BALL, [c.x - c.s / 2 - 0.6, 3.6], 1, 0);
    assert.ok(near(c.y, -1) && c.x < -10.89, `玉が、キャンプの段を上がった (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`);
    // 板は、でんち・たいまつ・仲間がふれても割れない。板があるうちは、倉に入れない。4 人で積んでも、倉の岩（雪原から 15m）には届かない
    q = fresh(); move(q, TORCH, -30.9, -1, 0); q.friend = [-29.9, -1, 0, 3]; idle(q, 2); q.friend = null;
    assert.ok(!broken(q, door(q)), 'たいまつや仲間がふれるだけで、板が割れた');
    q.go([-9, 4]); q.go([-11.5, 4]); q.go([-27, 0]); assert.throws(() => q.go([-34, 0], null, 6), /着けない/, '板を通りぬけて、倉に入れた');
    ball(q, 1.8, -27, 3); tower(q, -27, 3, 0.8, 3);
    q.place(-27, 4.7, 3); idle(q, 0.2); assert.ok(near(q.p.y, 4.7), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
    assert.ok(leap(q, -1, 0) < 11.5, '積み上げたてっぺんから、倉の岩の上に届いてしまう');
    // 谷：2 人で乗ると、氷は割れる。たいまつを持って走り、割れる直前に跳んでも、渡りきれない（上の「やり直せること」でも確かめた）
    q = fresh(); q.go([9, 0]); q.go([12, 0]); q.friend = [14, 0, 1, 1]; q.wait('2 人で乗った谷の氷が割れる', () => q.w.movers[VALLEY].gone, 2); q.friend = null;
    q = fresh(); q.grab(TORCH); q.go([9.5, 0]); q.go([19, 0], () => q.w.movers[VALLEY].clock > 0.7 || q.falls > 0, 6); q.p.jump();
    q.go([19, 0], () => q.falls > 0 || q.p.grounded && q.p.x > 18, 8);
    assert.ok(q.falls === 1, `たいまつを持って、走って跳んで、谷の氷を渡りきれた ${q.where()}`);
    // ベルトの穴（高さ 1m）は、人がくぐれない。たいまつを持って、北のベルトの口から口へ（岩壁を回って 5.4m）跳んでも、届かない。手ぶらで跳んで、つかんでも届かない
    q = fresh(); q.go([9, 6.25]); assert.throws(() => q.go([17.5, 6.25], null, 8), /着けない/, 'ベルトの穴をくぐって、島へ渡れた');
    assert.ok(q.p.x < 11.3 && q.falls === 0, `ベルトの穴に入れた ${q.where()}`);
    for (const carry of [true, false]) {
      q = fresh(); if (carry) q.grab(TORCH);
      q.go([9, 5.6]); q.go([10.8, 5.6]); q.face(17.4, 5.4); q.p.jump(); if (!carry) q.p.grabStart();
      for (let i = 0; i < 4 * q.FPS && !q.falls; i++) q.tick(...(q.p.z > 5.1 && q.p.x < 16.9 ? [0.6, -0.8] : [0.8, 0.6]));
      q.p.grabEnd(); assert.ok(q.falls === 1, `北のベルトの口から口へ、岩壁を回って跳べた（${carry ? 'たいまつを持って' : '手ぶらで'}） ${q.where()}`);
    }
    // 4 人でも：島の倉の壁（14m）には届かない。倉の氷の壁は、キャンプがわの岸からは、とけない
    q = fresh(); move(q, TORCH, 9, 0, 0); idle(q, 5); assert.ok(!broken(q, vault(q)), '谷の手前に置いたたいまつで、島の倉の氷の壁がとけた');
    move(q, WEST_CELL, 24.4, 0, 2.4); move(q, ISLE_CELL, 24.4, 0.8, 2.4); idle(q, 0.2); tower(q, 24.4, 2.4, 1.6, 3);
    q.place(24.4, 5.5, 2.4); idle(q, 0.2); assert.ok(near(q.p.y, 5.5), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
    assert.ok(leap(q, 1, 0) < 11.5, '積み上げたてっぺんから、島の倉の壁の上に届いてしまう');
    // 池：つららを落とさずに、たいまつを持って氷に乗ると、割れて池に落ちる。洞の岸からは、手前のつららにしか熱がとどかない
    q = fresh(); bridge(q); q.grab(TORCH); q.go([0, 7]); q.go([0, 24]); q.go([-2.2, 27.5]);
    idle(q, 5); assert.ok(![0, 1, 2].some(k => q.w.crates[ICICLE + k].fell), '岸の端（つららから 2m より遠く）に立っているだけで、つららが落ちた');
    q.go([-2.2, 37], () => q.falls > 0, 8);
    assert.ok(q.falls === 1 && !broken(q, gate(q)), `つららなしで、たいまつを持って池の氷を渡れた ${q.where()}`);
    q = fresh(); bridge(q); q.grab(TORCH); q.go([0, 7]); q.go([0, 24]); q.go([0, 27.6]); q.face(0, 30); stone(q, 0); idle(q, 6);
    assert.ok(!q.w.crates[ICICLE + 1].fell && !q.w.crates[ICICLE + 2].fell, '洞の岸から、2 本めのつららが落ちた');
    // 1 人では、飛び石 1 つだけでは足りない（2 つあれば、1 人でも届く。2 人なら、1 つでも、宙で放したたいまつを、いただきの縁の仲間が受け取れる：ステージのコメントのとおり）：1 つめの上から、氷が戻った瞬間に走り出て、割れる直前に跳んでも、いただき（5.6m 先）には届かない
    hop(q, [0, q.p.z], [0, 30]); q.go([0, 30.1]); q.p.ry = 0; q.wait('池の氷が戻る', () => !q.w.movers[POND].gone && q.w.movers[POND].clock < 0.1, 8);
    for (let i = 0; i < 6 * q.FPS && !q.falls && !(q.p.grounded && q.p.z > 36); i++) { if (q.p.grounded && (q.w.movers[POND].clock > 0.7 || q.w.movers[POND].gone)) q.p.jump(); q.tick(0, 1); }
    assert.ok(q.falls === 1, `飛び石 1 つから、たいまつを持って走って跳んで、いただきに着けた ${q.where()}`);
    q.go([0, 24]); q.wait('たいまつがキャンプへ戻る', () => near(q.w.crates[TORCH].z, -2) && near(q.w.crates[TORCH].y, 0), 6);
    // 4 人でも：いただきの壁（14m）には届かない。いただきの氷の壁は、最後の飛び石の上からは、とけない
    move(q, TORCH, 0, 0.2, 34.9); idle(q, 5); assert.ok(!broken(q, gate(q)), '飛び石の上のたいまつで、いただきの氷の壁がとけた');
    q.place(4, 0, 39.5); tower(q, 4, 39.5, 0, 3); q.place(4, 3.9, 39.5); idle(q, 0.2);
    assert.ok(leap(q, 0, 1) < 11.5, '積み上げたてっぺんから、いただきの壁の上に届いてしまう');
    // いただきの壁の端（x ±5）の外へ跳び、「つかむ」を押したまま奥へ回りこんでも、ゴールの庭には入れない（庭は、東西と北も壁。壁がないと、奥の床の縁をつかんで入れた）
    for (const side of [1, -1]) for (const wx of [5.35, 5.45, 5.6]) for (const z0 of [39.3, 39.5, 39.65]) for (const x0 of [4.7, 4.9, 5.05]) {
      q = fresh(); q.place(side * x0, 0, z0); idle(q, 0.3); q.face(side * wx, 40.3); q.p.jump(); q.p.grabStart();
      for (let i = 0; i < 3 * q.FPS && !q.falls && !(q.p.grounded && i > 5); i++) { const [tx, tz] = q.p.z < 40.25 ? [side * wx, 40.6] : [side * 4.3, 41.6], d = Math.hypot(tx - q.p.x, tz - q.p.z) || 1; q.tick((tx - q.p.x) / d, (tz - q.p.z) / d); }
      q.p.grabEnd(); assert.ok(!(q.p.grounded && q.p.z > 40.9 && q.falls === 0), `いただきの壁の端を回りこんで、ゴールの庭に入れた（${side * x0}, ${z0} から x ${side * wx} へ） ${q.where()}`);
    }
  }
};
