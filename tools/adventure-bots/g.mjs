// つないだステージ G「きらめき遊園地」のつなぎ（ほしの的）を 1 人で解く手順。前半（s13.mjs）が門の島のゴールだった所で終わったところから始める：
// 島の球を持って、東の縁から、いちばん下に来たゴンドラへ歩いて乗る → てっぺんの近くで、東の空の星の的へ投げる（橋があがる）→ そのまま 1 周して下でおり、橋をわたって後半の広場へ。
// 番号はつなぎの中だけで数え、座標はステージ全体のもの（tools/test-adventure.mjs の view がそろえる）。fresh() は、つなぎの入口から始める。
// そのあと fresh() で：やり直せること（外した球・低い所で投げた球）・できてはいけないこと（島から的に当てる・体で的を押す・橋なしで渡る・ゴンドラから投げられて渡る・前半の広場からゴンドラへ投げこむ）
export default (b, { assert, fresh }) => {
  const GONDOLAS = [0, 1, 2, 3], BRIDGE = 4;                                          // 動く床の番号
  const BALL = 0, TARGET = 0;                                                         // 箱・信号の番号
  const near = (a, v, e = 0.05) => Math.abs(a - v) < e;
  const idle = (q, s) => { for (let i = 0; i < s * q.FPS; i++) q.tick(); };
  const low = q => GONDOLAS.find(i => q.w.movers[i].box.y1 < 0.3 && Math.abs(q.center(i)[1] - 28) < 1.2);   // いちばん下に来ているゴンドラ
  // 球を持って（ball が true のとき）、島の東の縁から、いちばん下に来たゴンドラに乗る。戻り値は、乗ったゴンドラ
  const board = (q, ball = true) => {
    if (ball) q.grab(BALL);
    q.go([4.6, 28]); q.wait('ゴンドラが、いちばん下に来る', () => low(q) != null, 20);
    const g = low(q); q.go(() => q.center(g));
    assert.equal(q.p.on, q.w.movers[g].box, `門の島から、ゴンドラへ歩いて乗れない ${q.where()}`);
    return q.w.movers[g];
  };
  const shot = q => { const t = q.w.plates[TARGET], c = q.w.crates[BALL]; q.face(t.x, t.z); assert.equal(q.p.throw(), c, '球を投げられない'); return c; };
  const home = (q, c) => q.wait('球が、島の置き場へ戻る', () => c.on && near(c.x, 3.2, 0.1) && near(c.z, 30.5, 0.1), 9);
  const throwFrom = (q, x, y, z, fx, fz, land, what) => {                           // (x, y, z) から (fx, fz) の向きへ投げられ（ページの投げ方：vy 6.5・横 4）、「つかむ」を押したまま
    q.place(x, y, z); q.face(x + fx, z + fz); Object.assign(q.p, { vy: 6.5, kvx: 4 * fx, kvz: 4 * fz, grounded: false }); q.p.grabStart();
    let ok = false;
    for (let i = 0; i < 8 * q.FPS && !ok && q.falls === 0; i++) { q.tick(fx, fz); ok = land() && (q.p.grounded || !!q.p.hang); }
    q.p.grabEnd(); assert.ok(!ok, `${what} ${q.where()}`);
  };

  // ── 1 人の基本の道 ──
  b.go([0, 28.5]); assert.equal(b.p.cp, 0, 'つなぎの入口のセーブ地点にふれていない');
  idle(b, 1); assert.ok(!b.w.plates[TARGET].down && b.w.movers[BRIDGE].f === 0, 'はじめから、的が当たっているか、橋があがっている');
  {
    const k = board(b);
    b.wait('ゴンドラが、てっぺんの近くへ上がる', () => k.box.y1 > 7.7, 12); shot(b);
    b.wait('球が、星の的に当たる', () => b.w.plates[TARGET].down, 3);
    b.wait('後半の広場への橋があがる', () => b.w.movers[BRIDGE].f === 1, 6);
    b.wait('ゴンドラが、下に来る', () => k.box.y1 < 0.25, 20); b.go([4, 28]);
    assert.ok(near(b.p.y, 0) && b.falls === 0, `ゴンドラから、門の島へ下りられない ${b.where()}`);
    b.go([0, 31.5]); b.go([0, 49.5]);
    assert.ok(near(b.p.y, 0) && b.p.z > 48 && b.falls === 0, `橋をわたって、後半の広場に着いていない ${b.where()}`);
  }

  { // ── やり直せること：低い所で投げた球は当たらず、空へ落ちて島へ戻る。もう 1 周して、てっぺんの近くで投げれば当たる。ゴンドラから島へとび下りてもよい ──
    const q = fresh(), k = board(q);
    q.wait('ゴンドラが 3m まで上がる', () => k.box.y1 > 3, 8); const c = shot(q);
    home(q, c); assert.ok(!q.w.plates[TARGET].down, '低い所（足が 3m）から投げた球が、的に当たった');
    q.go([3, q.p.z], () => q.p.grounded && q.p.y < 0.1, 8); assert.equal(q.falls, 0, `ゴンドラから、島へとび下りられない ${q.where()}`);
    const k2 = board(q); q.wait('ゴンドラが、てっぺんの近くへ上がる', () => k2.box.y1 > 7.7, 12); shot(q);
    q.wait('球が、星の的に当たる', () => q.w.plates[TARGET].down, 3);
  }

  { // ── できてはいけないこと ──
    // 的は、島からは当たらない：東の縁から、地面でも、4 人で積んだ上（足が 4.2m）からでも。ゴンドラに乗った体でも押されない
    for (const h of [0, 4.2]) for (const z of [25.5, 28, 30.5]) {
      const q = fresh(), c = q.w.crates[BALL];
      if (h) q.w.extra = [{ x0: 4.4, x1: 4.9, z0: z - 0.25, z1: z + 0.25, y0: 0, y1: h, friend: true }];
      q.grab(BALL); q.place(4.65, h, z, 0); idle(q, 0.1); shot(q); home(q, c);
      assert.ok(!q.w.plates[TARGET].down, `門の島（高さ ${h}）から投げた球が、星の的に当たった`);
    }
    let q = fresh(); const k = board(q, false); q.wait('ゴンドラが 1 周する', () => k.box.y1 > 7.9, 12); q.wait('下に来る', () => k.box.y1 < 0.25, 12);
    assert.ok(!q.w.plates[TARGET].down && q.w.movers[BRIDGE].f === 0, '球を投げていないのに、的が当たった');
    // 橋がなければ、後半の広場（16m 先）へは渡れない：4 人で積んだ上から投げられても届かない
    const top = 1.6 + 2.6 + 0.9, far = () => q.p.z > 47.5 && q.p.y > -1;
    for (const x of [-4.5, 0, 4.5]) { q = fresh(); throwFrom(q, x, top, 31.25, 0, 1, far, `門の島の北の縁から投げられて、後半の広場に届いた (x ${x})`); }
    // ゴンドラの上から北へ投げられても、後半の広場には届かない（北の端・ななめ上・てっぺんで）
    for (const h of [3.9, 5.5, 6.8, 7.95]) {
      q = fresh(); idle(q, 0.5);
      let g; q.wait(`ゴンドラが、北がわを ${h}m まで上がる`, () => (g = GONDOLAS.map(i => q.w.movers[i]).find(m => q.center(q.w.movers.indexOf(m))[1] > 28.05 && m.box.y1 >= h && m.box.y1 < h + 0.5)), 20);
      throwFrom(q, 6.7, g.box.y1 + 0.9, g.box.z1 - 0.3, 0, 1, far, `ゴンドラ（高さ ${h}）から投げられて、後半の広場に届いた`);
    }
    // 前半の広場の北の縁に積んだ上から投げられても、ゴンドラ・門の島には届かない（前半の橋なしで、つなぎへ入れない）
    for (const wait of [0, 2, 4, 6]) { q = fresh(); idle(q, wait); throwFrom(q, 6.7, top, 10.75, 0, 1, () => q.p.z > 14 && q.p.y > -1, `前半の広場から投げられて、ゴンドラか門の島に届いた (${wait} 秒後)`); }
    // 門の島（北の縁は z 32・上面 0）と後半の広場は 16m。的は、門の島の上面から 7.5m より上
    const s = q.w.stage, plaza = s.boxes[s.parts[2].base.boxes - s.parts[1].base.boxes];   // 後半の 0 番の箱が、後半の広場（view は、つなぎの番号で数える）
    assert.ok(plaza.z0 - 32 >= 16, '門の島と後半の広場が、16m より近い');
    assert.ok(s.plates[TARGET].y > 7.5, '星の的が、門の島から球の届く高さにある');
  }
};
