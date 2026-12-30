/* もふもふ冒険 2：星石（star）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   星をともすと、光が東西南北へまっすぐ走り、まわり 8 つの石にもかかる。星は、同じ色の光がかかると、うすれて見えなくなる（光は出しつづける）。
   囲みの玉は、見えている星がちょうど 1 つの時にともる。玉が全部ともれば、よい。うすれた星は、あってもよい（消したい星を光で消す・面をともす）
   ・高い石は、低い星の光を止める。高い石の上の星は、どこまでも照らす（低い石も、ほかの高い石の上も）
   ・黒い星は、同じ高さの光をのんで止める。東西南北の 4 つの面の、どれにも光が要る（高い石の上の黒い星には、高い星の光だけがとどく）
   ・見えない星は、はじめからいて動かない。すがたも光も見えないが、玉をともし、ほかの星をうすれさせる。同じ石に星を立てると、すがたが見える
   ・2 色の盤：光は、はじめに当たった星で止まる（上の光は、高い石の上の星だけで止まる）。ちがう色の光は、かかっても平気
   盤：{ w 列, h 行, tall 高い石のマス, part 部品が要る, give はじめから立っている、動かない星 [[マス, 色]…], veil 見えない星のマス
     of 囲みの字（行ごとの文字列。a〜、. は囲みの外）：地面に線で見える／sky { t, x, y }：of は空の絵で、はじめは右まわりに 90° × t 回り、(x, y) マスずれている。marks 高い石の印（1 なら全部。一部だけなら、そのマスの列）
     pole 星の石がはじめに立つマス（空は、星の石を中心に回る。うすれていると回らない。なければ盤のまん中が中心）／dark 置いてある黒い星のマス／mine 自分で置く黒い星がはじめに立つマス・at その答え
     a・b 見る石の絵（字の列。2 枚とも、同じ星に合う）／anti 1 なら、絵 b は白黒がさかさ：見えている星が 1 つでない時に、玉がともる
     two 1 なら 2 色（絵 a は赤い星、絵 b は青い星）／free 1 なら、囲みに色がない（a と b をあわせて 1 枚。どちらの色でも、1 つ）
     sol 星の答え [[マス, 色]…]（色 1 赤・3 青。はじめから立っている星と、うすれる星も入れる。見えない星は入れない） }
   本体：マス 2 ビットずつ（0 なし・1 星・2 ×の印・3 青い星）を 6 つの数に。7 つめ：自分で置く石のマス ＋ 1。8 つめ：空の向きとずれ */
import { STEP, near, pack, unpack, gridAt } from './adventure2-kit.js?v=5.00';

export const S = 1.8, FAR = 7;                                                        // 1 マス（m）・空がずれてよい、いちばん遠いマス
const REACH = 1.35, BODY = 0.5, STONE = 0.36, SLIP = 1500;                            // SLIP：輪がからまわりして見えるミリ秒
const grid = b => ({ w: b.w, h: b.h, s: S }), size = b => b.w * b.h;
export const cell = (p, b, i) => gridAt(p, grid(b), i % b.w, Math.floor(i / b.w));
export const crank = (p, b) => ({ x: p.x + b.w * S / 2 - 0.5, z: p.z - b.h * S / 2 - 1.15 });   // 空をまわす鉄の輪：盤の南西の角のそば
const letters = rows => [...rows].map(c => c === '.' ? -1 : c.charCodeAt(0) - 97);
const given = (b, i) => !!b.give?.some(g => g[0] === i);

// ── 本体 ──
export const marks = (b, v) => unpack(v, 2, size(b));
export const stoneAt = (b, v) => b.pole != null || b.mine != null ? v[6] - 1 : -1;
const packSky = ({ t, x, y }) => t + 4 * (x + FAR) + 64 * (y + FAR);
export const skyOf = (b, v) => b.sky ? { t: v[7] % 4, x: Math.floor(v[7] / 4) % 16 - FAR, y: Math.floor(v[7] / 64) - FAR } : null;
export const body = (b, m, stone = -1, sky = null) =>
  [...pack([...m, ...new Array(72 - m.length).fill(0)], 2), stone + 1, sky ? packSky(sky) : 0];
const begin = b => {
  const m = new Array(size(b)).fill(0); for (const [i, k] of b.give || []) m[i] = k; return body(b, m, b.pole ?? b.mine ?? -1, b.sky);
};

// ── 空 ──
const mid = (b, i) => [i % b.w - (b.w - 1) / 2, Math.floor(i / b.w) - (b.h - 1) / 2];
export const spin = (u, v, t) => { for (; t > 0; t--) [u, v] = [-v, u]; return [u, v]; };   // 上から見て右まわりに 90° × t（v は南）
// 空の絵のマス i が、いま重なっている地面 [列, 行]（盤の外の事もある）
export const skyCell = (b, k, i) => { const [u, v] = spin(...mid(b, i), k.t); return [u + k.x + (b.w - 1) / 2, v + k.y + (b.h - 1) / 2]; };
const inside = (b, [c, r]) => c >= 0 && c < b.w && r >= 0 && r < b.h;
// 地面のマスごとの、囲みの番号（-1 はない）
export const loops = (b, k) => {
  const of = letters(b.of), l = new Array(size(b)).fill(-1); if (!k) return of;
  of.forEach((n, i) => { const at = skyCell(b, k, i); if (inside(b, at)) l[at[1] * b.w + at[0]] = n; }); return l;
};
// 空の絵で、印のあるマス／印が、全部、高い石に重なっているか
export const dots = b => b.marks === 1 ? b.tall : b.marks || [];
export const fits = (b, k) => dots(b).every(i => { const at = skyCell(b, k, i); return inside(b, at) && b.tall.includes(at[1] * b.w + at[0]); });
// 石のマス（なければ、まん中）を中心に、右まわりに 90°。遠くへ行きすぎるなら null
export const turned = (b, k, stone) => {
  const [a, c] = stone < 0 ? [0, 0] : mid(b, stone), [u, v] = spin(k.x - a, k.y - c, 1), x = a + u, y = c + v;
  return Math.max(Math.abs(x), Math.abs(y)) > FAR ? null : { t: (k.t + 1) % 4, x, y };
};
const landed = k => !k || !k.t && !k.x && !k.y;

// ── 光 ──
/* m マスの印（1・3 が星）・dark 黒い星のマスの列。返り値：lit マスごとの、かかる光の色のビット（1 赤・2 青）／rays 走る光 [マス, 向き, とどくマスの数, 色, 上なら 1]
   faces 黒い星ごとの、光の当たっている面（東西南北）／hit うすれた星 → 光のもとの星 */
export function light(b, m, dark = []) {
  const lit = new Array(size(b)).fill(0), rays = [], hit = {}, faces = dark.map(() => [0, 0, 0, 0]);
  const tall = i => b.tall.includes(i), star = i => m[i] % 2 === 1;
  const touch = (from, i) => { lit[i] |= m[from] === 3 ? 2 : 1; if (star(i) && m[i] === m[from]) hit[i] ??= from; };
  m.forEach((k, i) => {
    if (k % 2 !== 1 || dark.includes(i)) return; const up = tall(i), c = i % b.w, r = Math.floor(i / b.w);
    STEP.forEach(([dx, dy], d) => {
      let n = 0;
      for (let at = [c + dx, r + dy]; inside(b, at); at = [at[0] + dx, at[1] + dy]) {
        const e = at[1] * b.w + at[0], f = dark.indexOf(e); if (tall(e) && !up) break;
        if (f >= 0) { faces[f][d ^ 1] = k; if (!up || tall(e)) break; }
        n++; touch(i, e); if (star(e) && (!up || tall(e))) break;
      }
      rays.push([i, d, n, k, up ? 1 : 0]);
    });
    for (let y = r - 1; y < r + 2; y++) for (let x = c - 1; x < c + 2; x++) {
      const e = y * b.w + x; if (e !== i && inside(b, [x, y]) && (up || !tall(e)) && !dark.includes(e)) touch(i, e);
    }
  });
  return { lit, rays, faces, hit };
}
// いまの形の全部：m 印（星の石も、星として入れる）・all 見えない星も入れた印・dark 黒い星
export function scene(b, v) {
  const m = marks(b, v), stone = stoneAt(b, v), dark = [...b.dark || [], ...b.mine != null ? [stone] : []]; if (b.pole != null) m[stone] = 1;
  return { m, all: b.veil ? m.map((k, i) => b.veil.includes(i) ? 1 : k) : m, stone, dark, sky: skyOf(b, v) };
}
// 絵ごとの囲み：[{ key, of, k 数える色（0 はどちらでも）, anti }]
export const maps = (b, sky) => b.of ? [{ key: '0', of: loops(b, sky), k: 0, anti: 0 }]
  : ['a', 'b'].map((key, i) => ({ key, of: letters(b[key]), k: b.two && !b.free ? [1, 3][i] : 0, anti: b.anti && i ? 1 : 0 }));
const counts = (l, m) => {
  const n = {}; l.of.forEach((o, i) => { if (o >= 0) n[o] = (n[o] || 0) + (m[i] % 2 === 1 && (!l.k || m[i] === l.k) ? 1 : 0); }); return n;
};
// 囲みの番号 → 見えている星の数／玉のともる囲みの番号
const seen = (l, m, hit) => counts(l, m.map((k, i) => hit[i] == null ? k : 0));
const glow = (l, m, hit) => Object.entries(seen(l, m, hit)).filter(([, n]) => (n === 1) !== !!l.anti).map(([o]) => +o);

/* だめな所を 1 種類だけ：星の多い囲み → 星がうすれたせいで 0 の囲み（その星と、光のもと。もとが見えない星なら、うすれた星だけ） → 星のない囲み
   → 光のたりない黒い星 → 空の印と高い石 */
export function wrong(b, v) {
  const { m, all, dark, sky } = scene(b, v), { hit, faces } = light(b, all, dark), list = maps(b, sky);
  const odd = f => {
    for (const l of list) { const bad = Object.entries(seen(l, all, hit)).filter(([, n]) => f(n, l)).map(([o]) => l.key + o); if (bad.length) return bad; }
  };
  const many = odd((n, l) => l.anti ? n === 1 : n > 1), none = odd((n, l) => !l.anti && !n); if (many) return many;
  if (none) {
    const l = list.find(l => l.key === none[0][0]);
    const i = m.findIndex((k, i) => k % 2 === 1 && (!l.k || k === l.k) && hit[i] != null && none.includes(l.key + l.of[i]));
    return i < 0 ? none : [i, hit[i]].filter(e => m[e] % 2 === 1).map(e => 's' + e);
  }
  const f = faces.findIndex(l => l.some(k => !k)); return f >= 0 ? ['d' + dark[f]] : sky && !fits(b, sky) ? ['m'] : [];
}

// ── さわる ──
const TAKE = ['星の石を持つ', '黒い星を持つ'], PUT = 'ここに立てる', TURN = '輪をまわす';
/* 石 i を 1 回さわると [次の印, ボタンの言葉]。2 色の盤は、いま使っている色 → もう 1 つの色 → × → なし（はじめの色は、さいごに見た絵の色）。own.swap：いま色をかえた石 */
const next = (p, b, i, k) => {
  if (k === 2) return [0, '×を消す']; if (!b.two) return k ? [2, '×をつける'] : [1, '星をともす'];
  if (!k) return (p.own.ink ?? (p.own.last === 'b' ? 3 : 1)) === 3 ? [3, '青い星をともす'] : [1, '赤い星をともす'];
  return p.own.swap === i ? [2, '×をつける'] : k === 1 ? [3, '青くする'] : [1, '赤くする'];
};
const mine = (p, q) => q.load?.id === p.id, taken = (p, q) => mine(p, q) || q.others.some(o => o.load === p.id * 16 + 1);
// 石を立ててよいマス：星のいない所（星の石は、低い石だけ）
const room = (b, m, i) => m[i] % 2 !== 1 && !(b.dark || []).includes(i) && !(b.pole != null && b.tall.includes(i));
const ahead = me => ({ x: me.x + Math.sin(me.ry) * 0.6, z: me.z + Math.cos(me.ry) * 0.6 });
const facing = (p, b, me) => {
  const at = ahead(me); let i = -1, far = 9;
  for (let k = 0; k < size(b); k++) { const c = cell(p, b, k), e = near(c, at); if (near(c, me) < REACH && e < far) { i = k; far = e; } } return i;
};
// 星の石が s に立っている時、ほかの星の光でうすれていないか（うすれていると、空は回らない）
const shines = (b, m, s) => { if (s < 0) return true; const l = [...m]; l[s] = 1; return light(b, l).hit[s] == null; };

/* 空を重ねるまでの、つぎの 1 手：石を立てるマス（いまの所なら、まわす。道がなければ null）。近い順にさがす（石を動かす回数 → まわす回数）。m：星の石をのぞいた印 */
export function steer(b, k, stone, m) {
  const spots = b.pole == null ? [-1] : m.flatMap((_, i) => (i === stone || room(b, m, i)) && shines(b, m, i) ? [i] : []);
  let list = [[k, null, stone]]; const seen = new Set();
  for (let n = 0; n < 4; n++) {
    const more = [];
    for (const [a, first, at] of list) for (const s of [...spots.filter(s => s === at), ...spots.filter(s => s !== at)]) {
      if (n && s === at) continue; let c = a;
      for (let i = 0; i < 3; i++) {
        c = turned(b, c, s); if (!c) break; if (landed(c)) return first ?? s; const key = packSky(c) * 100 + s;
        if (!seen.has(key)) { seen.add(key); more.push([c, first ?? s, s]); }
      }
    }
    list = more;
  }
  return null;
}

export default {
  kind: 'star', undo: true, commit: true, size: 8, span: 6.1,
  max: (p, s, i) => {
    const b = p.st[s]; if (i < 6) return 4 ** Math.max(0, Math.min(12, size(b) - i * 12)) - 1;
    return i === 6 ? (b.pole ?? b.mine) != null ? size(b) : 0 : b.sky ? 1023 : 0;
  },
  begin: (p, s) => begin(p.st[s]),
  judge(p, s, v) { const bad = wrong(p.st[s], v); return { ok: !bad.length, bad }; },
  /* m マスの印／tall・dark 高い石・黒い星（自分で置く石も。faces 光の当たっている面）／pole 星の石・held だれかが持っている／lit・rays・hit 光／give はじめから立っている星のマス
     found すがたの見えた、見えない星のマス／sky 空が、はじめから何回まわったか（turn）と、ずれ・slip 輪がからまわりした所
     cover 空の絵のマス [列, 行, 囲みの番号]…（盤の外へはみ出した分も）・points 空の、高い石の印がある所 [列, 行]
     maps いま見えている囲み [{ key, of マスごとの番号（見えなければ -1）, k 色, anti 白黒がさかさ, glow ともっている囲みの番号 }]／two 2 色／free 囲みに色がない
     bad ゆれている物（s 星・d 黒い星・m 印と高い石・a や b や 0 ＋ 番号 囲み）／blind だめだったが、この人には所が見えない */
  view(p, s, v, see, q) {
    const b = p.st[s], over = s < p.v[0] || q.over(p), out = !over && q.needs(p), { m, all, stone, dark, sky } = scene(b, v), { met = {}, last, slip } = p.own;
    if (out && b.pole != null) m[stone] = 0;                                          // out：石が、まだ台にはまっていない
    const g = light(b, m, out ? b.dark : dark), hit = b.veil ? light(b, all, dark).hit : g.hit, alone = q.alone(p);
    const shown = maps(b, sky).filter(l => l.key === '0' || over || see(l.key) || met[l.key] && (alone || last === l.key))
      .map(l => ({ ...l, glow: glow(l, all, hit) }));
    const bad = p.bad.filter(k => !/^[ab]/.test(k) || shown.some(l => l.key === k[0] && l.of.includes(+k.slice(1))));
    return {
      w: b.w, h: b.h, m, tall: b.tall, dark: out ? b.dark || [] : dark, faces: g.faces, mine: out ? -1 : stone, pole: b.pole != null,
      held: stone >= 0 && taken(p, q), lit: g.lit, rays: g.rays, hit: Object.keys(hit).map(Number).filter(i => m[i] % 2 === 1),
      give: (b.give || []).map(l => l[0]), found: (b.veil || []).filter(i => m[i] % 2 === 1),
      sky: sky && { turn: (sky.t - b.sky.t + 4) % 4, x: sky.x, y: sky.y }, slip: q.now - slip < SLIP,
      cover: sky ? letters(b.of).map((n, i) => [...skyCell(b, sky, i), n]) : [], points: dots(b).map(i => skyCell(b, sky, i)),
      maps: shown, two: b.two || 0, free: b.free || 0, bad, blind: p.bad.length > 0 && !bad.length
    };
  },
  aim(p, q, me) {
    const b = p.st[p.v[0]], v = p.v.slice(2), m = marks(b, v), stone = stoneAt(b, v), sky = skyOf(b, v), i = facing(p, b, me), own = p.own;
    const write = (l, at = stone, k = sky) => q.write(p, body(b, l, at, k));
    if (mine(p, q)) return i < 0 || !room(b, m, i) ? null : { label: PUT, at: cell(p, b, i), run: () => q.load.put(me) };
    if (b.sky && near(crank(p, b), me) < 1.7 && near(crank(p, b), ahead(me)) < 0.95) {
      const to = shines(b, m, stone) && turned(b, sky, stone); if (taken(p, q)) return null;
      return { label: TURN, at: crank(p, b), run: () => { if (!to) own.slip = q.now; else if (write(m, stone, to)) q.tell('tone', p, { pitch: 1 }); } };
    }
    if (i < 0 || (b.dark || []).includes(i) || given(b, i)) return null; const at = cell(p, b, i);
    if (i === stone) return taken(p, q) ? null : { label: TAKE[+(b.mine != null)], at, run: () => {
      q.load = { id: p.id, i: 0, put: me => {
        const c = p.v.slice(2), l = marks(b, c), to = facing(p, b, me), ok = to >= 0 && room(b, l, to); q.load = null; if (!ok || to === stoneAt(b, c)) return;
        l[to] = 0; if (q.write(p, body(b, l, to, skyOf(b, c)))) q.tell('tone', p, { pitch: 0 });
      } };
    } };
    const k = m[i], [to, label] = next(p, b, i, k);
    return { label, at, more: to !== 0, run: () => {
      m[i] = to; own.swap = k % 2 && to % 2 ? i : -1; if (to % 2) own.ink = to; if (write(m) && to % 2) q.tell('tone', p, { pitch: to === 3 ? 3 : 4 });
    } };
  },
  walls(p, q) {
    const b = p.st[p.v[0]], stone = q.needs(p) || taken(p, q) ? -1 : stoneAt(b, p.v.slice(2)), l = b.tall.map(i => [i, BODY]), c = b.sky && crank(p, b);
    for (const i of [...b.dark || [], stone]) if (i >= 0 && !b.tall.includes(i)) l.push([i, STONE]);
    return [...l.map(([i, r]) => { const c = cell(p, b, i); return [c.x, c.z, r]; }), ...c ? [[c.x, c.z, 0.3]] : []];
  },
  // 見る石に立つと、その絵が、この端末の地面にうつる（仲間がそばにいる時は、さいごに見た 1 枚だけ）
  step(p, q, { me }) {
    if (mine(p, q) && near(p, me) > p.r + 8) q.load = null;                               // 持ったまま遠くへ行くと、石はもとの所にもどる
    const b = p.st[p.v[0]], key = ['a', 'b'].find(k => b[k] && q.sees(p, k)); if (key) { p.own.last = key; (p.own.met ||= {})[key] = true; }
  },
  // 次の 1 手：空を重ねる → 石を立てる → まちがった星を消す → 星をともす
  answer(p, s, v, q) {
    const b = p.st[s], m = marks(b, v), stone = stoneAt(b, v), sky = skyOf(b, v), sol = Object.fromEntries(b.sol), done = { at: p.commit, label: '決める' };
    const press = (i, label = next(p, b, i, m[i])[1]) => ({ at: cell(p, b, i), label });
    const carry = to => mine(p, q) ? { at: cell(p, b, to), label: PUT } : to === stone ? null : press(stone, TAKE[+(b.mine != null)]);
    if (!landed(sky)) {
      const to = steer(b, sky, stone, m); if (to == null && !mine(p, q)) return press(m.findIndex((k, i) => k % 2 === 1 && !given(b, i)));   // 自分の星の光が、じゃまをしている
      return to != null && to !== stone && carry(to) || mine(p, q) && carry(stone) || { at: crank(p, b), label: TURN };
    }
    const goal = b.mine != null ? b.at : b.pole != null ? sol[stone] ? stone : b.sol.map(l => l[0]).find(i => !b.tall.includes(i) && !given(b, i)) : -1;
    const off = m.findIndex((k, i) => i !== stone && k % 2 === 1 && !b.veil?.includes(i) && (k !== sol[i] || i === goal)); if (off >= 0) return press(off);
    if (goal >= 0) { const c = carry(goal); if (c) return c; }
    const on = m.findIndex((k, i) => sol[i] && i !== goal && k !== sol[i]); return on < 0 ? done : press(on);
  },
  hints: {
    1: '星をともすと、光はどこまで走る？　囲みの小さい玉は、どんな時にともる？', 55: '動かせない星は、消せないかな？　うすれて見えなくなった星は、玉にはどう見える？',
    56: '印が合っても、星が全部立つとはかぎらない。空は、どこを中心に回る？　その中心を、となりへ動かしたら？', 57: '囲みの数と、黒い星の面の数をくらべよう。うすれた星の光は、もう消えている？　高い所の光を止めるには、どこに置く？',
    58: '絵の囲みの数と、玉をくらべよう。星がないのに、ともっている玉があるのは、なぜ？', 59: '赤い光が青い星に当たると、その先はどうなる？　色は 2 つ。星が 3 つ、たがいに照らしあうと？'
  },
};
