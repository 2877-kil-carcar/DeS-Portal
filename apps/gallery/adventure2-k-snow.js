/* もふもふ冒険 2：雪玉の庭（snow）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   玉を押すと 1 マスころがる。新しい雪で 1 つ太り（3 まで）、その雪は消える。氷の上では止まれない。火で 1 つやせる。
   いちばん小さい玉が火に入ると、とけてなくなり、火も消える。門は、全部の重し石に人か玉がのっている間だけ開く。
   大きい玉は、前にある小さい玉を押していく（すべっている時も）。同じ大きさか、大きい玉には、止められる。
   氷をすべってきた玉が、同じ大きさの玉にぶつかると、いきおいがうつる：ぶつかった玉は止まり、当てられた玉が、押されたのと同じにころがりだす。
   仲間のいるマスへは、小と中の玉はころがらない（人も止め役になる）。大の玉は、人を押しのける。
   だから、大の玉に押されて来た小さい玉のうしろに人が立てば、大の玉も止まる。
   2 人用の謎を 1 人で遊ぶ時は、かかしが 1 つ使える。立てたマスに、仲間が立っているのと同じ（仲間が来ると、しまわれる）。
   全部の皿に、輪と同じ大きさの玉がのれば解ける
   盤：{ rows 土 . 雪 * 氷 ~ 岩 # 火 ^ 重し石 p 門 g, balls [[列, 行, 大きさ 1〜3]…]（3 つまで）, dishes 皿 [[列, 行, 大きさ]…]（土か氷の上）,
         par ★ の手数（1 人の最少の押し。2 人用は、かかしを立てる手もたす）, duo★ 2 人用の、最少の押し }
   本体：[なくなった雪と火のビット, 玉 1, 玉 2, 玉 3, かかし]。玉は、マスの番号 × 4 ＋ 大きさ（ない玉は 0）。かかしは、マスの番号 ＋ 1（盤の外なら 0） */
import { STEP, PUSH, gridAt, cellOf, near } from './adventure2-kit.js?v=5.00';

const HALF = 0.72;                                                                     // 玉・岩・門の、ぶつかる半径（m）。横にならぶと人は通れず、斜めは通れる

const known = new WeakMap();
// 盤の形：g マス目／t マスの字／bit なくなる物（雪と火）のビット／plates・gates・rocks マスの番号の列
export function field(st) {
  if (known.has(st)) return known.get(st);
  const t = st.rows.join(''), all = c => [...t].flatMap((e, i) => e === c ? [i] : []); let n = 0;
  const f = {
    g: { w: st.rows[0].length, h: st.rows.length, s: 2 }, t, bit: [...t].map(e => e === '*' || e === '^' ? 1 << n++ : 0), bits: n,
    plates: all('p'), gates: all('g'), rocks: all('#'),
  };
  known.set(st, f); return f;
}
// 門が開いているか。feet：人の足がのっている重し石／skip：いま動く玉（動いている玉の重さは数えない）
const opens = (f, balls, feet, skip = []) => f.plates.every(c => feet.includes(c) || balls.some((b, i) => b && !skip.includes(i) && b >> 2 === c));
/* i 番めの玉を d へ押したあとの本体。動かなければ null（why.at に、つかえたマス [列, 行]。盤の外の事もある）。folk：人が立っているマス
   すべって当てられて動いた玉があれば、why.hit に、その玉がいたマスと、当てた玉の進んだマス数 [列, 行, 数]
   1 マスずつ進める。氷の上にのった玉は、つぎの 1 マスも進もうとする */
export function roll(st, [gone, a, b, c, doll], i, d, feet = [], folk = [], why = {}) {
  const f = field(st), { w, h } = f.g, [dx, dy] = STEP[d], balls = [a, b, c], col = k => (balls[k] >> 2) % w, row = k => Math.floor((balls[k] >> 2) / w); let run = [i], moved = false, hit = [], far = 0;
  const next = k => { const c = col(k) + dx, r = row(k) + dy; return c < 0 || c >= w || r < 0 || r >= h ? -1 : r * w + c; };
  const stop = k => { why.at = [col(k) + dx, row(k) + dy]; return []; };
  // k が 1 マス進む時に、いっしょに動く玉の列（前にいる玉から）。進めなければ、空
  const train = (k, done) => {
    const l = [k];
    for (;;) {
      const to = next(l[0]); if (to < 0 || f.t[to] === '#' || (folk.includes(to) && (balls[l[0]] & 3) < 3)) return stop(l[0]);
      const j = balls.findIndex(b => b && b >> 2 === to); if (j < 0) break;
      const more = (balls[j] & 3) - (balls[l[0]] & 3); if (more >= 0) { if (!more && moved) hit.push(j); return stop(l[0]); } l.unshift(j);
    }
    const bar = l.find(e => f.t[next(e)] === 'g'); return bar != null && !opens(f, balls, feet, [...run, ...done, ...l]) ? stop(bar) : l;
  };
  const go = k => {
    const at = next(k), here = gone & f.bit[at] ? 0 : f.bit[at]; let size = balls[k] & 3; if (at + 1 === doll) doll = 0;   // かかしは、大の玉にたおされる
    if (here && f.t[at] === '*') { size = Math.min(3, size + 1); gone |= here; } else if (here && --size === 0) gone |= here; balls[k] = size && at * 4 + size;
  };
  while (run.length) {
    const done = new Set(), struck = hit; hit = []; run.sort((a, b) => (col(b) - col(a)) * dx + (row(b) - row(a)) * dy);
    for (const k of run) for (const e of train(k, done)) { if (struck.includes(e)) why.hit = [col(e), row(e), far]; go(e); done.add(e); } moved ||= done.size > 0; far += done.size > 0; run = [...hit, ...[...done].filter(e => balls[e] && f.t[balls[e] >> 2] === '~')];
  }
  return moved ? [gone, ...balls, doll] : null;
}
// 皿ごとの、のるべき玉の数字／その玉がのっているか
const goals = st => st.dishes.map(([c, r, size]) => (r * st.rows[0].length + c) * 4 + size), over = (st, balls) => goals(st).every(n => balls.includes(n));

/* 最少の押し [[玉, 向き, 仲間が立つマス か -1]…]（解けなければ null）。at：押す人のいるマス [列, 行]（なければ盤の外）。
   mate：仲間（か、かかし）のいるマス。盤の外なら -1、仲間がいない謎は null。歩ける所は、盤と外まわり 1 マス。玉・岩・閉じた門のすき間は、斜めなら通れる */
export function solve(st, body, at, mate = null) {
  const f = field(st), { w, h } = f.g, W = w + 2, H = h + 2, areas = new Map(), pad = i => (Math.floor(i / w) + 1) * W + i % w + 1;
  // どこから、どこへ歩けるか：同じ番号のマスどうしは、行き来できる
  const area = (balls, feet = []) => {
    const open = opens(f, balls, feet), key = balls.reduce((n, b) => n * 64 + (b >> 2) + (b ? 1 : 0), +open); let l = areas.get(key); if (l) return l;
    l = new Int16Array(W * H); for (const i of [...f.rocks, ...(open ? [] : f.gates), ...balls.flatMap(b => b ? [b >> 2] : [])]) l[pad(i)] = -1;
    for (let s = 0, n = 0; s < l.length; s++) if (!l[s]) {
      l[s] = ++n;
      for (const todo = [s]; todo.length;) {
        const c = todo.pop();
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
          const x = c % W + a, y = Math.floor(c / W) + b, e = y * W + x; if (x >= 0 && x < W && y >= 0 && y < H && !l[e]) { l[e] = n; todo.push(e); }
        }
      }
    }
    areas.set(key, l); return l;
  };
  const list = [[body, at ? (at[1] + 1) * W + at[0] + 1 : 0, mate ?? -1]], from = [-1], how = [null], seen = new Set();
  for (let n = 0; n < list.length; n++) {
    const [v, me, pal] = list[n], balls = v.slice(1, 4);
    if (over(st, balls)) { const path = []; for (let i = n; i; i = from[i]) path.unshift(how[i]); return path; }
    // 門のマスにいる人は、門が閉まっても、となりへ出られる
    const l = area(balls), mine = l[me] > 0 ? [l[me]] : [-1, 0, 1].flatMap(b => [-1, 0, 1].map(a => l[me + b * W + a])), free = i => !balls.some(b => b && b >> 2 === i) && mine.includes(l[pad(i)]);
    balls.forEach((b, i) => {
      if (b) for (let d = 0; d < 4; d++) {
        const [dx, dy] = STEP[d], stand = pad(b >> 2) - dx - dy * W, c = stand % W - 1, r = Math.floor(stand / W) - 1, foot = c >= 0 && c < w && r >= 0 && r < h ? r * w + c : -1, stands = [pal];
        // 仲間は、いまの所・盤の外・重し石・玉の行く先の、どれかに立つ
        if (mate != null) {
          stands.push(-1, ...f.plates.filter(free)); for (let x = (b >> 2) % w + dx, y = Math.floor((b >> 2) / w) + dy; x >= 0 && x < w && y >= 0 && y < h; x += dx, y += dy) if (free(y * w + x)) stands.push(y * w + x);
        }
        for (const e of new Set(stands)) {
          if (e >= 0 && e === foot) continue; const go = mate == null ? l : area(balls, [e]); if (go[stand] < 1 || (go === l ? !mine.includes(l[stand]) : go[stand] !== go[0])) continue;
          const to = roll(st, v, i, d, [foot, e], e < 0 ? [] : [e]); if (!to) continue; const now = to.slice(1, 4);
          const key = [to[0], ...now].reduce((n, e) => n * 256 + e, 0) * 64 + area(now)[stand] + 1; if (seen.has(key)) continue;
          seen.add(key); list.push([to, stand, now.some(b => b && b >> 2 === e) ? -1 : e]); from.push(n); how.push([i, d, e]);
        }
      }
    });
  }
  return null;
}

// 1 人で遊ぶ時の、かかしのマス（番号。立てていないか、仲間がいれば -1）／人のいるマス（番号の列）。folk：自分のほか
const dollAt = (p, q) => p.co && q.alone(p) ? p.v[6] - 1 : -1, cellsOf = (p, g, l) => l.flatMap(b => { const c = cellOf(p, g, b); return c ? [c[1] * g.w + c[0]] : []; });
const folk = (p, q, g) => [...cellsOf(p, g, q.bodies(p).filter(b => b !== q.me)), dollAt(p, q)].filter(i => i >= 0);
// 人の足がのっている重し石：マスの中か、玉を押していて少しはみ出した所（FOOT）まで／人がすっかり中にいる門（IN）
const FOOT = 1.12, IN = 0.6, close = (p, q, g, list, far) => list.filter(i => { const at = gridAt(p, g, i % g.w, Math.floor(i / g.w));
  return q.bodies(p).some(b => near(b, at) < far); });
const trod = (p, q, { g, plates }) => { const on = [...cellsOf(p, g, q.bodies(p)), dollAt(p, q)]; return plates.filter(i => on.includes(i) || close(p, q, g, [i], FOOT).length); };
export default {
  kind: 'snow', undo: true, size: 5, span: 6.2, show: 1.4,                              // 玉がすべり終わって、雪だるまになる所まで見せる
  max: (p, s, i) => { const f = field(p.st[s]), n = f.t.length; return i > 3 ? p.co ? n : 0 : i ? n * 4 - 1 : 2 ** f.bits - 1; },
  begin: (p, s) => { const { balls, rows } = p.st[s]; return [0, ...[0, 1, 2].map(i => balls[i] ? (balls[i][1] * rows[0].length + balls[i][0]) * 4 + balls[i][2] : 0), 0]; },
  judge: (p, s, body) => ({ ok: over(p.st[s], body.slice(1, 4)) }),
  /* rows いまの床（なくなった雪は .、消えた火は x）／balls 玉 [列, 行, 大きさ] か null／dishes 皿／set 合った皿／open 門が開いている／down しずんだ重し石のマス／pals 仲間のいるマス
     doll かかしのマス（[] なら盤の外、かかしがなければ null）／lean 押しはじめの { i 玉, k 進み, d 向き }／stuck いま押して動かなかった { at つかえたマス, d 向き }／shoved だれかが大の玉に押しのけられた
     knock すべってきた玉に当てられて、動きだした玉がいたマス */
  view: (p, s, [gone, ...rest], see, q) => {
    const st = p.st[s], f = field(st), { w } = f.g, spot = i => [i % w, Math.floor(i / w)], feet = trod(p, q, f), balls = rest.slice(0, 3), doll = dollAt(p, q), { stuck, shove, knock } = p.own;
    return {
      rows: st.rows.map((l, r) => [...l].map((e, c) => gone & f.bit[r * w + c] ? e === '*' ? '.' : 'x' : e).join('')),
      balls: balls.map(b => b ? [...spot(b >> 2), b & 3] : null), dishes: st.dishes, set: goals(st).map(n => balls.includes(n)), open: opens(f, balls, feet),
      down: f.plates.filter(c => feet.includes(c) || balls.some(b => b && b >> 2 === c)).map(spot),
      pals: cellsOf(p, f.g, q.bodies(p).filter(b => b !== q.me)).map(spot), doll: !p.co || !q.alone(p) ? null : doll < 0 ? [] : spot(doll),
      lean: p.lean && { i: p.lean.i, k: p.lean.k, d: p.lean.d }, stuck: stuck && q.clock - stuck.n < 12 ? { at: stuck.at, d: stuck.d } : null, shoved: q.clock - shove < 25,
      knock: knock && q.clock - knock.n < 25 ? knock.at : null,
    };
  },
  push: (p, s, body, q) => {
    const st = p.st[s], { g } = field(st), spot = b => [(b >> 2) % g.w, Math.floor((b >> 2) / g.w)];
    // 押す人の足は、いつも玉の真うしろのマスにあると数える（コマの長さで変わらないように）
    return { g, half: HALF, round: true, cells: body.slice(1, 4).map(b => b ? spot(b) : null), go: (i, d) => {
      const others = folk(p, q, g), [c, r] = spot(body[i + 1]), x = c - STEP[d][0], y = r - STEP[d][1], why = {};
      const to = roll(st, body, i, d, [...others, x >= 0 && x < g.w ? y * g.w + x : -1], others, why); p.own.stuck = to ? null : { at: why.at, d, n: q.clock };
      p.own.knock = to && why.hit ? { at: why.hit.slice(0, 2), n: q.clock + (PUSH.roll + PUSH.more * (why.hit[2] - 1)) * 10 } : null; return to;
    } };
  },
  // 門は、玉か人が入っている間は、閉まらない（はさまれない）
  walls: (p, q) => {
    const f = field(p.st[p.v[0]]), { g } = f, balls = p.v.slice(3, 6), inside = close(p, q, g, f.gates, IN);
    const shut = opens(f, balls, trod(p, q, f)) ? [] : f.gates.filter(c => !inside.includes(c) && !balls.some(b => b && b >> 2 === c));
    const solid = [...f.rocks, ...shut], at = i => gridAt(p, g, i % g.w, Math.floor(i / g.w)), all = [...solid, ...balls.flatMap((b, i) => b && !(p.slides?.[i]?.k < 1) ? [b >> 2] : [])];
    // 横にならんだ 2 つの間は、まん中をふさぐ（丸どうしの当たりだけだと、まっすぐ歩けば、すりぬけてしまう）
    const gaps = all.flatMap(i => [1, g.w].filter(d => all.includes(i + d) && (d > 1 || (i + 1) % g.w)).map(d => {
      const a = at(i), b = at(i + d), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; return { x0: x - 0.25, z0: z - 0.25, x1: x + 0.25, z1: z + 0.25 };
    }));
    return [...solid.map(i => [at(i).x, at(i).z, HALF]), ...gaps];
  },
  // 1 人の時だけ：立っているマスに、かかしを立てる・片づける
  aim: (p, q, me) => {
    if (!p.co || !q.alone(p)) return null; const { g, rocks } = field(p.st[p.v[0]]), c = cellOf(p, g, me), i = c && c[1] * g.w + c[0], body = p.v.slice(2);
    if (!c || rocks.includes(i) || body.slice(1, 4).some(b => b && b >> 2 === i) || p.slides?.some(m => m && m.k < 1)) return null; const here = body[4] === i + 1;
    return { label: here ? 'かかしを片づける' : 'かかしを立てる', at: gridAt(p, g, ...c), run: () => { body[4] = here ? 0 : i + 1; q.write(p, body); } };
  },
  // 玉がぶつかった時に、ゴトッと鳴らす。止まった時に音を出す：とけた 0・太った、やせた＝その大きさ・皿に合った 4
  step: (p, q, { bodies }) => {
    // 押しのけられるのは、大の玉の行く先にいる人だけ（うしろの、押した人は数えない）
    if (p.slides.some((m, i) => m && m.k < 1 && m.d >= 0 && (p.v[i + 3] & 3) === 3
      && bodies.some(b => near(b, m) < HALF + 0.42 && (m.x - b.x) * STEP[m.d][0] + (m.z - b.z) * STEP[m.d][1] > 0))) p.own.shove = q.clock;
    const { knock } = p.own; if (knock && !knock.said && q.clock >= knock.n) { knock.said = true; q.tell('roll', p); }
    const now = p.v.slice(3, 6), was = p.own.balls, fit = goals(p.st[p.v[0]]); if (p.slides.some(m => m && m.k < 1)) return; p.own.balls = now; if (!was) return;
    now.forEach((b, i) => {
      if (b === was[i]) return; const pitch = !b ? 0 : fit.includes(b) ? 4 : was[i] && (b & 3) !== (was[i] & 3) ? b & 3 : -1; if (pitch >= 0) q.tell('tone', p, { pitch });
    });
  },
  /* 押す人の立つ所か、仲間（かかし）の立つ所。もう解けない形なら、はじめからの石 */
  answer: (p, s, body, q) => {
    const st = p.st[s], { g } = field(st), spot = i => gridAt(p, g, i % g.w, Math.floor(i / g.w)), mate = folk(p, q, g)[0] ?? -1, way = solve(st, body, q.me && cellOf(p, g, q.me), p.co ? mate : null);
    if (!way) return { at: p.reset, label: 'はじめから' }; if (!way.length) return null; const [i, d, pal] = way[0], b = body[i + 1] >> 2;
    if (p.co && pal !== mate) {
      const at = spot(pal < 0 ? mate : pal); return { at, label: !q.alone(p) ? '立つ' : pal < 0 ? 'かかしを片づける' : 'かかしを立てる', act: q.alone(p) ? undefined : a => a.go(at, 0.4) };
    }
    return { at: gridAt(p, g, b % g.w - STEP[d][0] * 0.7, Math.floor(b / g.w) - STEP[d][1] * 0.7), label: '押す', act: (a, p) => a.push(p, i, d) };
  },
  par: (p, s) => p.st[s].par,
  hints: {
    all: '玉が通ったあとの、地面を見てみよう',
    7: ['輪の中の点の数と、玉に巻きついたつるの本数を、くらべてみよう。先に入れた玉がじゃまになったら、待っていられる所は、輪の上だけ？',
      '人が立てない所の玉を、押せるのは、どんな玉？', 'ちょうど合う輪があっても、すぐに入れてよい？ 押す玉と押される玉は、ずっと同じ？',
      '輪のある列へは、どの大きさの玉から入れる？ 輪に入った玉が、もう 1 マス先まで行ったら、何ができる？'],
    1: ['氷の上の玉は、何に当たると止まる？ 小さい玉で、大きい玉を止めるには、うしろに何がいる？', '同じ大きさの玉に、すべって当たると、2 つの玉は、それぞれどうなる？',
      'すきまなくならんだ 2 つの玉へ、もう 1 つを当てると、動くのはどれ？ いちど輪に入った玉を、また出してもよい',
      '大きい玉が土で止まったら、押されていた小さい玉は？ 輪に入った 2 つの玉がじゃまな時、1 回当てるだけで、両方をずらせない？'],
    9: ['当てられた玉が、ころがっていく先には、何がある？', 'いくら雪に入っても、かまわない玉は、どれ？ 2 つの玉が、かわるがわる止め役になれない？',
      'はじめの 1 回で運ばれた玉は、つぎに当てられた時、どうなってほしい？ その前に、しておく事は？', '大きい玉が雪に入ると、こまる。では、その雪へ、かわりに入ってくれる玉は？ いちど輪に入った玉を、また出してもよい'],
    8: '火に入った玉は、どう変わる？ いちばん小さい玉なら、火のほうは？ その前に、しておく事は？',
    10: '氷の上の玉は、人にも当たる。人だけでも、小さい玉だけでも止められない玉は、どうする？',
  },
};
