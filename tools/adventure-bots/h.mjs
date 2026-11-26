// つないだステージ H「オーロラ雪山」のつなぎ（ゆきだまの落とし穴）を 1 人で解く手順。前半（s15.mjs）が見晴らし台のゴールだった所で終わったところから始める：
// あみでテラスへ上がる → ゆきだまを北へ押して太らせ（6m：1.2m）、うすい氷のふたの上へ → 氷が割れて、玉と一緒にほら穴へ落ちる → 玉を北の戸口の板へ押しこむ（割れる）
// → 敷居を跳んで、通路からキャンプへ。番号はつなぎの中だけで数え、座標はステージ全体のもの（tools/test-adventure.mjs の view がそろえる）。fresh() は、つなぎの入口から始める。
// そのあと fresh() で：やり直せること（テラスやほら穴の縁から落とした玉・ほら穴からテラスへ戻る）・できてはいけないこと（玉を南のへりの外へ押す・小さい玉で板を割る・人や氷だけで板を割る・
// 敷居の先へ玉を押す・4 人で積んでがけを越える）
export default (b, { assert, fresh }) => {
  const ICE = 0, BALL = 0, T = 4;                                                     // 動く床・箱の番号と、テラスの高さ
  const near = (a, v, e = 0.05) => Math.abs(a - v) < e;
  const idle = (q, s) => { for (let i = 0; i < s * q.FPS; i++) q.tick(); };
  const move = (q, x, y, z, size) => { const c = q.w.crates[BALL]; if (size) q.w.resize(c, size); Object.assign(c, { x, y, z, vy: 0, moved: true }); q.w.fit(c); idle(q, 0.2); };   // 検査のために、玉をその大きさで、その場所へ置く
  const broken = q => q.w.broken.has(q.w.stage.boxes.findIndex(k => k.planks));
  const hop = (q, from, to) => { q.go(from); q.face(...to); q.p.jump(); q.go(to); };
  // 玉を、縁から落ちるまで (dx, dz) の向きへ押す（落ちたら手を放して止まる：押しつづけると、自分も縁から落ちる）
  const tip = (q, from, dx, dz) => { q.grab(BALL, from); for (let n = 0; q.w.crates[BALL].on && n < 30 * q.FPS; n++) q.tick(dx, dz); q.p.grabEnd(); for (let n = 0; n < q.FPS / 2; n++) q.tick(); };
  const up = q => { q.go([3.5, 35]); q.climb([3.5, 37.5], [3.5, 40]); assert.ok(near(q.p.y, T), `あみで、テラスへ上がれない ${q.where()}`); };
  // テラスの玉を北へ押して、氷のふたの上へ。割れた氷から、玉と一緒にほら穴へ落ちる
  const drop = q => {
    const c = q.w.crates[BALL], ice = q.w.movers[ICE];
    q.go([0, c.z - c.s / 2 - 1.5]); q.grab(BALL, [0, c.z - c.s / 2 - 0.6]);
    for (let n = 0; !(c.on && near(c.y, 0)); n++) { assert.ok(n < 30 * q.FPS, `玉が、ほら穴へ落ちない (玉 ${c.z.toFixed(2)}, ${c.y.toFixed(2)}・${c.s.toFixed(2)}m、氷 ${ice.clock.toFixed(2)}) ${q.where()}`); q.tick(0, 1); }
    q.p.grabEnd(); q.go([0, 49.5], () => q.p.grounded && q.p.y < 2, 6);                         // 落ちた玉の上に下りることもある
    assert.ok(q.falls === 0 && c.z > 48 && c.z < 52, `玉と一緒に、ほら穴へ下りられない ${q.where()}`);
  };
  // ほら穴の玉を、北の戸口の板へ押しこむ
  const ram = q => { const c = q.w.crates[BALL]; q.go([1.6, c.z - c.s / 2 - 1]); q.push(BALL, [c.x, c.z - c.s / 2 - 0.6], 0, 1); };
  // 玉の横を通り、敷居を跳んで、通路からキャンプ（後半のはじめのセーブ地点のそば）へ
  const cross = q => {
    q.go([1.5, 52]); hop(q, [1.5, 54.4], [1.5, 56.4]); q.go([0, 60]); q.go([0, 66]);
    assert.ok(near(q.p.y, 0) && q.falls === 0, `通路を通って、キャンプに着いていない ${q.where()}`);
  };

  { // ── 1 人の基本の道 ──
    const c = b.w.crates[BALL];
    b.go([0, 31]); assert.equal(b.p.cp, 0, 'つなぎの入口のセーブ地点にふれていない');
    idle(b, 1); assert.ok(!broken(b) && c.s === 0.6 && near(c.y, T), 'はじめから板が割れているか、玉が太っている・落ちている');
    up(b); drop(b);
    assert.ok(c.s >= 1.1 && c.s <= 1.3 && !broken(b), `まっすぐ押した玉が ${c.s.toFixed(2)}m（1.2m のはず）／落ちただけで板が割れた`);
    ram(b);
    assert.ok(broken(b) && c.z < 55 - c.s / 2 + 0.01 && near(c.y, 0), `太らせた玉を押しこんでも、板が割れない／玉が敷居をこえた (z=${c.z.toFixed(2)})`);
    cross(b);
  }

  { // ── やり直せること ──
    // テラスの東の縁から落とした玉は、ほら穴の床には当たらず、小さくなって元の場所へ戻る。ほら穴の西の縁から落としても戻る。ほら穴からは、あみでテラスへ戻れる
    let q = fresh(); const c = q.w.crates[BALL];
    up(q); move(q, 3, T, 44, 1.8); q.go([0, 44]); tip(q, [c.x - c.s / 2 - 0.6, 44], 1, 0);
    q.wait('テラスから落とした玉が、小さくなって元の場所へ戻る', () => near(c.x, 0) && near(c.z, 42) && near(c.y, T) && c.s === 0.6, 8);
    drop(q); move(q, -2, 0, 46, 0.8); q.go([0.5, 46]); tip(q, [c.x + c.s / 2 + 0.6, 46], -1, 0);
    q.wait('ほら穴から落とした玉が、元の場所へ戻る', () => near(c.x, 0) && near(c.z, 42) && near(c.y, T) && c.s === 0.6, 8);
    up(q); drop(q); ram(q); assert.ok(broken(q), 'やり直した玉で、板が割れない');
  }

  { // ── できてはいけないこと ──
    // 玉は、テラスの南の縁から落とせない（へり・あみの上のはしで止まる）：ほら穴の入口の前へは下ろせない
    let q = fresh(); const c = q.w.crates[BALL];
    up(q);
    for (const x of [-4, 0, 4]) for (const size of [0.6, 1.8]) {
      move(q, x, T, 40.5, size); q.go([x, 43]); q.push(BALL, [x, c.z + c.s / 2 + 0.6], 0, -1);
      assert.ok(near(c.y, T) && c.z > 38 + c.s / 2 - 0.01, `玉が、テラスの南の縁から落ちた (x ${x}・${size}m → ${c.z.toFixed(2)}, ${c.y.toFixed(2)})`);
    }
    // 1 人で氷のふたに乗っても割れない（玉がなければ、ほら穴へは、あみを下りるか、縁から跳び下りる）。小さい玉（1m 未満）は、押している人と一緒に落ちるが、板は割れない
    move(q, 5, T, 40.5, 0.6); q.go([0, 46]); q.go([0, 50]); idle(q, 2);
    assert.ok(near(q.p.y, T) && !q.w.movers[ICE].gone && q.w.movers[ICE].clock === 0, `1 人で乗っただけで、氷のふたが割れた ${q.where()}`);
    q.go([0, 45]); move(q, 0, T, 47, 0.8); drop(q); ram(q);
    assert.ok(!broken(q) && c.s < 1, `1m 未満の玉で、板が割れた (${c.s.toFixed(2)}m)`);
    // 板は、仲間がふれても割れない。板があるうちは、通路へ行けない
    q.friend = [0, 0, 53.2, 3]; idle(q, 1); q.friend = null;
    assert.ok(!broken(q), '仲間がふれて、戸口の板が割れた');
    assert.throws(() => { q.go([3, 52]); q.go([1.5, 57], null, 6); }, /着けない/, '戸口の板を通りぬけた');
    // 玉は敷居で止まり、通路（後半）へは持ちこめない
    q = fresh(); move(q, 0, 0, 51, 1); q.go([1.6, 48]); ram(q); assert.ok(broken(q), '検査の前提：1m の玉で、板が割れない');
    for (const x of [-1.4, 0, 1.4]) for (const size of [1, 1.8]) {
      if (Math.abs(x) + size / 2 > 2) continue;
      const k = q.w.crates[BALL]; q.place(x, 0, 49.5); move(q, x, 0, 52, size); q.push(BALL, [x, k.z - k.s / 2 - 0.6], 0, 1);
      assert.ok(k.z < 55 - k.s / 2 + 0.01 && near(k.y, 0), `玉が、敷居をこえて通路へ出た (x ${x}・${size}m → ${k.z.toFixed(2)}, ${k.y.toFixed(2)})`);
    }
    // 岩のがけは、テラスの東西の端から 14m はみ出していて、回りこめない
    const s = q.w.stage, cliff = s.boxes.filter(k => k.y1 === T + 14 && k.z0 > 53.9 && k.z1 < 54.7);
    assert.ok(Math.min(...cliff.map(k => k.x0)) <= -6 - 14 && Math.max(...cliff.map(k => k.x1)) >= 6 + 14, '岩のがけが、テラスの東西の端から 14m はみ出していない');
    // 4 人でも：テラスのがけぎわに、1.8m の玉と仲間 3 人を積み、てっぺんから跳んでつかんでも、がけ（テラスから 14m）には届かない
    q = fresh(); move(q, 4, T, 53, 1.8);
    q.w.extra = [0, 1, 2].map(k => ({ x0: 3.75, x1: 4.25, z0: 52.75, z1: 53.25, y0: T + 1.8 + 1.3 * k, y1: T + 3.1 + 1.3 * k, friend: true }));
    q.place(4, T + 5.7, 53); idle(q, 0.2); assert.ok(near(q.p.y, T + 5.7), `検査の前提：積んだてっぺんに立っていない ${q.where()}`);
    q.face(4, 56); q.p.jump(); q.p.grabStart(); let hi = 0;
    for (let i = 0; i < 3 * q.FPS; i++) { q.tick(0, 1); hi = Math.max(hi, q.p.y); }
    q.p.grabEnd(); assert.ok(hi < T + 11.5, `積み上げたてっぺんから、岩のがけの上に届いてしまう (いちばん上 ${hi.toFixed(2)})`);
  }
};
