/* もふもふ冒険 2：いじわる天びん（scale）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   石の重さは、はじめに決めない。量るたびに、それまでの傾きと合う範囲で「残る形がいちばん多い」ほうへ傾く（mean）。
   同じ数なら、まず、つりあい（光は台の石へ）、次に左。狐は、体を台に向けて、顔は左の皿のほうを見ている。
   tag だけは、石の数が氷の中で決まっていて、正直に傾く。乱数は使わないので、どの端末でも同じになる
     tag の 2 つの目は、量ったあと、たがいを見る：全部の数が分かった目は開き、分からない目は、まよったまま。それを見て、もう 1 度考える（tell）
   盤：{ kind heavy 重い石が 1 つ（at が 2 つなら 2 つ）・odd ちがう石が 1 つ（重いか軽いかは分からない）
          level 全部のせて、つりあわせる・tag 量るだけで、2 つの目の両方に、全部の石の数を教える
     n 石の数, k 灯の数, lay 石の台 [列, 行]…（まん中が 0。行は北から）
     hollow 石は空っぽで、重さがない（光だけが重い。皿の石の数がちがってもよい）
     at 光が、いつも見えている（はじめにいる石。2 つなら [石, 石]）
     goal 光を追いこむ石・up その石を、軽い石にする・keep 光が 2 つの盤で、ちょうどのこす組（金の糸）[[石, 石]…]
       at か goal のある盤（auto）は、石を選ばない。光が 1 か所に追いつめられるか、灯がなくなった時に決まる
     nail 左の皿に、氷でくっついた石・ice 氷でくっついた組 [[石, 石]…]
     log 前の人の記録 [[置き方, 傾き]…]（うそが、まじっている事もある）・put はじめから皿にのっている置き方・lies うその数（月）
     set 重さの組（level）・eyes 見る石 a・b の目の重さ [石の順, 石の順]（level。どちらかが本当）・sway そのうち、光がゆれて、入れかわる石（のこりは氷の中）
     tags 石の数（tag）・own 見る石 a の目が、はじめから知っている石（のこりは、b の目が知っている）・wake 狐が起きて見ている（狐の目が開いたら、だめ）
     iron おもりの重さ（石の番号は n）・seat その台／part
     sol かならず勝てる置き方の数の列（天びんは乱数を使わないので、1 本でよい） }
   置き方：石ごとに 0 台・1 左（西）の皿・2 右（東）の皿。傾き：1 左が下・0 つりあい・−1 右が下
   本体：[量った回数, 1〜4 回めの置き方, いまの置き方, 選んだ石 + 1 + 16 ×（光が逃げた石 + 1）+ 256 × 逃げたか]。置き方は 3 進数で 1 つの数
     灯をともしなおしても、前に量った置き方は消さない（回数だけ 0 にもどす）。記録の石にさわると、その形に置きなおせる
   見る石 a・b（level・tag）では、ちがう中身が見える。1 度見た物は、その人の目に残って、盤でも見える（p.eyed）。
     仲間がそばにいる時は、さいごに見た片方だけが残り、その目の分の石か皿にしか、手を出せない（hand・may） */
import { near } from './adventure2-kit.js?v=5.00';

export const MARK = ['魚', '山', '波', '渦', '木', '星', '滴', '鐘', '雪'];             // 石の記号（おもりには、重さの数）
// 台の間・台のまん中の z・天びんの腕の長さ・天びんの z・記録の石 [幅の半分, 南のふち, 北のふち]
export const STEP = 1.45, HOME = -3.3, ARM = 2.45, BACK = 3.5, DESK = [2.7, -1.15, 1.05];
const REACH = 1.35, BASE = 20, SLOTS = 4, SHOW = 2.4, PAL = 45;                       // SHOW 解けた形を見せる秒／PAL 仲間がそばにいる、とみなす長さ
export const BEAT = 1.3;                                                              // tag：目が、たがいを見て、もう 1 度考えるまでの秒

export const total = b => b.n + (b.iron ? 1 : 0);
export const panAt = (p, d) => ({ x: p.x + (d === 1 ? ARM : -ARM), z: p.z + BACK });    // 皿 d（1 左・2 右）のまん中
export const homeAt = (p, b, i) => {
  if (i === b.nail) return panAt(p, 1); const [c, r] = i < b.n ? b.lay[i] : b.seat; return { x: p.x - c * STEP, z: p.z + HOME - r * STEP };
};
// はじめの置き方：前の人が、のせたまま
export const first = b => b.put || (b.log && !b.ice ? b.log.at(-1)[0] : Array.from({ length: total(b) }, (_, i) => +(i === b.nail)));
export const code = pl => pl.reduceRight((n, v) => n * 3 + v, 0);
export const spread = (n, len) => Array.from({ length: len }, (_, i) => Math.floor(n / 3 ** i) % 3);
export const tip = (w, pl) => Math.sign(pl.reduce((s, v, i) => s + (v === 1 ? w[i] : v ? -w[i] : 0), 0));
const orders = l => l.length < 2 ? [l]
  : l.flatMap((x, i) => l.indexOf(x) === i ? orders([...l.slice(0, i), ...l.slice(i + 1)]).map(o => [x, ...o]) : []);

const EYE = ['a', 'b'];
// table の中で、loose の石の中身だけを入れかえた形ぜんぶ
const family = (table, loose) => orders(loose.map(i => table[i]).sort((x, y) => x - y)).map(o => {
  const w = [...table]; loose.forEach((i, k) => { w[i] = o[k]; }); return w;
});

// ありえる形 { w 石ごとの重さ, a 番号（光が 1 つの盤では、光のいる石）, on 光のいる石, e どちらの目の形か（目ごとに分かれる盤） }
const ALL = new WeakMap(), KEEP = new WeakMap(), base = b => b.hollow ? 0 : BASE;
export function forms(b) {
  let l = ALL.get(b); if (l) return l;
  const each = f => Array.from({ length: b.n }, (_, i) => f(i)), one = (d, ...on) => ({ w: each(j => base(b) + (on.includes(j) ? d : 0)), on });
  if (Array.isArray(b.at)) l = each(i => each(j => [i, j])).flat().filter(([i, j]) => j > i).map(([i, j]) => ({ ...one(1, i, j), a: i * 16 + j }));
  else if (b.kind === 'heavy') l = each(i => ({ ...one(1, i), a: i }));
  else if (b.kind === 'odd') l = each(i => [1, -1].map(d => ({ ...one(d, i), a: i }))).flat();
  else if (b.kind === 'level' && !b.eyes) l = orders([...b.set].sort((x, y) => x - y)).map((w, a) => ({ w, a }));
  // 目ごとに、その目の表（ゆれている石だけ入れかわる）
  else if (b.kind === 'level') l = EYE.flatMap((e, k) => family(b.eyes[k], b.sway || []).map(w => ({ w, e }))).map((f, a) => ({ ...f, a }));
  else l = family(truth(b), mine(b, 'a')).flatMap(w => family(w, mine(b, 'b'))).map((w, a) => ({ w, a }));   // tag：青の石どうし・だいだいの石どうしを入れかえた物ぜんぶ
  ALL.set(b, l); return l;
}
const truth = b => b.iron ? [...b.tags, b.iron] : b.tags;
// tag：目 e が、はじめから数を知っている石／形 f が本当の時に、目 e に、全部の数が分かるか（l：だれから見ても、まだありえる形）
const mine = (b, e) => b.tags.flatMap((_, i) => b.own.includes(i) === (e === 'a') ? [i] : []);
const knows = (b, l, f, e) => l.filter(g => mine(b, e).every(i => g.w[i] === f.w[i])).length < 2;
/* tag：傾きのあと、2 つの目が、たがいを見て考える。返り値は、考えた回ごとの { l まだありえる形, open [青が開いたか, だいだいが開いたか] }
   目が開くか・まよったままかは、だれにでも見えるので、それと合わない形は消える。変わらなくなったら、おわり */
export function tell(b, l) {
  const out = [], sign = (l, f) => EYE.map(e => knows(b, l, f, e)), real = { w: truth(b) };
  for (;;) {
    const open = sign(l, real), to = l.filter(f => sign(l, f).join() === open.join()); out.push({ l, open }); if (to.length === l.length) return out; l = to;
  }
}
const kinds = l => new Set(l.map(f => f.a)).size, full = pl => pl.every(Boolean);
/* 1 回量る。l：残っている形 { w, a, e, m うその数 }／left：このあとに残る灯。返り値 { t 傾き, l 残る形, ways }
   残る形（うそのつき方まで数える）がいちばん多い傾き。同じなら、答えの種類が多いほう、つりあい、左の順。
   level では、解けてしまうつりあいは、ほかにない時だけ。tag は、本当の数のとおり */
export function mean(b, l, pl, left) {
  if (b.kind === 'tag') { const t = tip(truth(b), pl); return { t, l: l.filter(f => tip(f.w, pl) === t) }; }
  const lies = b.lies || 0; let best = null, tie = false;                              // tie：狐が、まよったか（残る形の数が、同じだった）
  for (const t of [0, 1, -1]) {
    const to = l.map(f => ({ ...f, m: f.m + (tip(f.w, pl) !== t) })).filter(f => f.m <= lies && lies - f.m <= left);
    if (!to.length) continue;
    const ways = b.kind === 'level' && full(pl) && !t ? 0 : to.reduce((n, f) => n + (f.m < lies ? 2 * left : 1), 0), e = { t, l: to, ways, of: kinds(to) };
    tie = best && e.ways === best.ways || tie && e.ways < best.ways; if (!best || e.ways > best.ways || e.ways === best.ways && e.of > best.of) best = e;
  }
  return { ...best, tie };
}
// 前の人の記録に合う形
export const begun = b => (b.log || []).reduce(
  (l, [pl, t]) => l.map(f => ({ ...f, m: f.m + (tip(f.w, pl) !== t) })).filter(f => f.m <= (b.lies || 0)), forms(b).map(f => ({ ...f, m: 0 })));

const off = (f, g) => f.w.filter((x, i) => x !== g.w[i]).length;
export const glows = f => f.on;
// できるだけ動かない：残る形のうち、いまの形にいちばん近い物（同じなら、番号が次の物）
const hop = (l, cur) => { const N = 1e4, far = f => off(f, cur) * N + (f.a - cur.a + N) % N; return l.reduce((a, f) => far(f) < far(a) ? f : a); };
export const twin = b => b.kind === 'level' || b.kind === 'tag', auto = b => b.at != null || b.goal != null;
// 光を 1 か所に追いつめたか（keep：残った組が、金の糸だけになったか）／ねらった形か
export const shut = (b, l) => b.keep ? l.length === b.keep.length && l.every(f => b.keep.some(k => k.join() === glows(f).join())) : l.length === 1;
export const hit = (b, f) => b.goal == null || glows(f).join() === String(b.goal) && f.w[b.goal] < base(b) === !!b.up;
// tag：石ごとの、まだありえる数を「24」のようにつないだ物。e の目から見た物（なければ、狐から見た物）
const digits = (b, l, e) => b.tags.map((_, i) => [...new Set(l.filter(f => !e || mine(b, e).every(j => f.w[j] === b.tags[j])).map(f => f.w[i]))].sort().join(''));
/* 2 つの目に見える形 { a, b }。w は石ごとの中身（tag では digits）
   level で eyes があれば、その目の表の中で、いちばん近い形。1 つも残っていない目は、とじる（shut）
   level で eyes がなければ、はじめは、できるだけちがう 2 つ。量ったあとは、記録と合わなくなったほうだけが、いちばん近い形に変わる */
function views(b, l, old) {
  const each = f => ({ a: f('a'), b: f('b') });
  if (b.kind === 'tag') return each(e => ({ w: digits(b, l, e) }));
  if (b.eyes) return each(e => {
    const on = l.filter(f => f.e === e); if (!old) return on.find(f => f.w.join() === b.eyes[EYE.indexOf(e)].join());
    return !on.length ? { ...old[e], shut: true } : on.find(f => f.a === old[e].a) || hop(on, old[e]);
  });
  // まん中から見る（1・2・3… と、きれいにならばないように）
  const far = (l, f) => { const m = Math.floor(l.length * 0.4); return [...l.slice(m), ...l.slice(0, m)].reduce((a, g) => off(g, f) > off(a, f) ? g : a); };
  if (!old) return { a: l[0], b: far(l, l[0]) };
  const stay = f => l.find(g => g.a === f.a), rest = f => { const o = l.filter(g => g !== f); return o.length ? o : l; };   // rest：もう片方の目と、ちがう形
  let y = stay(old.b); const x = stay(old.a) || hop(rest(y), old.a); if (!y || y === x) y = hop(rest(x), old.b); return { a: x, b: y };
}
/* いままでの全部：{ rows 記録 [{ pl, t }]（前の人の分も）, used 量った回数, l 残っている形・had いま量る前の、その数, left 残りの灯, now いまの置き方
     pick 選んだ石・to 光が逃げた石（なければ −1）・fled いま逃げたか, done つりあわせた
     form・was 光の見える盤の、いまの光の形と、その 1 つ前（odd では、置いただけで動く。ほかは、量った時だけ）／eyes・past 2 つの見る石の形と、その 1 つ前
     waves tag で、さいごに量ったあと、目が考えた回ごとの様子（tell）・open 2 つの目が開いているか } */
export function state(b, v) {
  const key = v.join(), old = KEEP.get(b); if (old?.key === key) return old;            // 毎コマ使うので、同じ本体なら計算しない
  const N = total(b), rows = (b.log || []).map(([pl, t]) => ({ pl, t, old: true })), now = spread(v[5], N), lit = b.at != null, used = Math.min(v[0], b.k);
  let l = begun(b), had = l.length, was = lit ? forms(b).find(f => glows(f).join() === String(b.at)) : null;
  let prev = was, eyes = twin(b) ? views(b, l) : null, past = eyes, waves = null;
  for (let i = 0; i < used; i++) {
    const pl = spread(v[1 + i], N), r = mean(b, l, pl, b.k - i - 1); rows.push({ pl, t: r.t, tie: r.tie }); had = l.length; l = r.l;
    if (b.kind === 'tag') { waves = tell(b, l); l = waves.at(-1).l; }
    if (lit) { prev = was; was = hop(l, was); } if (eyes) { past = eyes; eyes = views(b, l, eyes); }
  }
  const left = auto(b) && shut(b, l) ? 0 : b.k - used, end = rows.at(-1);           // 光を 1 か所に追いつめたら、のこりの灯は、もういらない
  const form = lit && b.kind === 'odd' && left && now.some(Boolean) ? hop(mean(b, l, now, left - 1).l, was) : was;
  const s = {
    key, v, rows, used, l, had, left, now, form, was: used && v[used] === v[5] ? prev : was, eyes, past, waves, open: waves?.at(-1).open || [false, false],
    pick: v[6] % 16 - 1, to: Math.floor(v[6] / 16) % 16 - 1, fled: v[6] > 255, done: b.kind === 'level' && used > 0 && full(end.pl) && !end.t
  };
  KEEP.set(b, s); return s;
}
// 本体を書く。now 置き方／weigh 量る／again 灯をともしなおす（石は、そのまま。前に量った形も、のこす）
const body = (s, o) => {
  const now = code(o.now || s.now), old = s.v.slice(1, 1 + SLOTS); if (o.weigh) old[s.used] = now;
  return [o.again ? 0 : s.used + (o.weigh ? 1 : 0), ...old, now, (o.pick ?? -1) + 1 + 16 * ((o.to ?? -1) + 1) + (o.fled ? 256 : 0)];
};
const answers = s => [...new Set(s.l.map(f => f.a))], choose = b => !twin(b) && !auto(b);   // choose：灯がなくなったら、石を 1 つ選ぶ盤
// 石 i を選ぶ。まだほかにありえる石があれば、光はそちらへ逃げる
const choice = (s, i) => {
  const l = answers(s), rest = l.filter(a => a !== i); if (!l.includes(i) || !rest.length) return { pick: i, to: s.to };
  return { pick: i, to: rest.includes(s.to) ? s.to : rest.find(a => a > i) ?? rest[0], fled: true };
};
export const mates = (b, i) => b.ice?.find(g => g.includes(i)) || [i];                // いっしょに動く石
// 石 i（と、くっついた石）を to へ。もうそこにあれば、台へおろす
export const moved = (b, now, i, to) => { const out = [...now]; for (const j of mates(b, i)) out[j] = now[i] === to ? 0 : to; return out; };
// 記録の石にさわると、置きなおせる形：前に量った、つぎの回の形 → 記録の下から上へ。さわるたびに、いまの形の次の物になる
export const tracks = s => s.left ? [...new Set([s.v[1 + s.used], ...s.rows.map(r => code(r.pl)).reverse()])].filter(Boolean) : [];
const recall = s => { const l = tracks(s), now = code(s.now), to = l[(l.indexOf(now) + 1) % l.length]; return to && to !== now ? to : 0; };
const nearest = (p, b, me) => {
  const at = { x: me.x + Math.sin(me.ry) * 0.6, z: me.z + Math.cos(me.ry) * 0.6 }; let i = -1, far = 9;
  for (let j = 0; j < total(b); j++) {
    if (j === b.nail) continue; const c = homeAt(p, b, j), e = near(c, at); if (near(c, me) < REACH && e < far) { i = j; far = e; }
  } return i;
};
// 記録の石の、すぐ南に立って、北を向いているか
const reads = (p, me) => me.z < p.z + DESK[1] && me.z > p.z + DESK[1] - 0.9 && Math.abs(me.x - p.x) < DESK[0] && Math.cos(me.ry) > 0.6;
const here = p => ({ b: p.st[p.v[0]], s: state(p.st[p.v[0]], p.v.slice(2)) });
const split = l => l.map(x => [...String(x)].map(Number)), showing = s => SHOW + ((s.waves?.length || 1) - 1) * BEAT;   // showing：解けた形を見せる秒
const pals = (p, q) => q.bodies(p).filter(o => o !== q.me && near(o, p) < PAL);
// 仲間がそばにいる 2 人用の盤で、いまの目（a か b。まだ見ていなければ ''）。1 人の時・もう両方見た人・ほかの盤では null（どれでも動かせる）
const hand = (p, q, b) => {
  const l = EYE.filter(e => p.eyed?.[e]); return twin(b) && l.length < 2 && pals(p, q).length ? l[0] || '' : null;
};
// その目の人が、石 i を皿 d に置けるか。level は、左の皿が a・右の皿が b。tag は、自分の目が知っている石（おもりは、だれでも。氷でくっついた組は、どちらかの目の石なら）
export const may = (v, i, d) => v.hand == null || (v.kind === 'level' ? v.hand === EYE[d - 1] : i >= v.n || mates(v, i).some(j => v.hand === (v.own.includes(j) ? 'a' : 'b')));

const k = {
  kind: 'scale', undo: true, commit: true, size: 7,
  max: (p, s, i) => { const b = p.st[s]; return i === 0 ? b.k : i === 6 ? 511 : 3 ** total(b) - 1; },
  begin: (p, s) => [0, 0, 0, 0, 0, code(first(p.st[s])), 0],
  // だめな時：光が逃げた先の石 x・光など入っていなかった（もうありえない）石 p・光は追いつめたが、ねらった形でない w／狐にも分かった y／灯が消えた f
  judge(p, i, v) {
    const b = p.st[i], s = state(b, v), ok = { ok: true }, no = (...bad) => ({ ok: false, bad }), end = s.left ? no() : no('f');
    if (b.kind === 'level') return s.done ? ok : end; if (b.kind === 'tag') return !s.open.every(Boolean) ? end : b.wake && s.l.length < 2 ? no('y') : ok;
    if (auto(b)) return !shut(b, s.l) ? end : b.keep || hit(b, s.l[0]) ? ok : no('w');
    if (s.left || s.pick < 0) return no(); if (s.fled) return no('x' + s.to);
    const l = answers(s); return l.length > 1 || l[0] !== s.pick ? no('p' + s.pick) : ok;
  },
  view(p, i, v, see, q) {
    const b = p.st[i], s = state(b, v), over = i < p.v[0] || q.over(p) || k.judge(p, i, v).ok, bad = s.left ? [] : p.bad, is = c => bad.some(k => k[0] === c);
    const same = !!s.rows.length && code(s.rows.at(-1).pl) === code(s.now), to = is('x') ? s.to : -1, each = f => ({ a: f('a'), b: f('b') });
    // 光のある形：いつも見える盤・解けた時・逃げた時・ねらった形にならなかった時。そこから、うそだった回と、重いか軽いかが分かる
    const f = twin(b) ? null : over && !b.keep ? s.l.find(f => auto(b) || f.a === s.pick) : to >= 0 ? s.l.find(f => f.a === to)
      : b.at != null ? s.form : bad.length && auto(b) ? s.l.find(f => !hit(b, f)) : null;
    const mem = p.own.eyes || p.eyed || {}, can = each(e => twin(b) && (over || !!mem[e] || see(e)));
    // 中身が動いた所 [どの石から, どの石へ]
    const step = (f, g) => {
      if (b.kind === 'tag') return f.w.flatMap((x, j) => x === g.w[j] ? [] : [[j, j]]);
      const at = d => f.w.flatMap((x, j) => (x - g.w[j]) * d > 0 ? [j] : []), [less, more] = b.kind === 'odd' ? [glows(g), glows(f)] : [at(-1), at(1)];
      return less.slice(0, more.length).map((j, i) => [j, more[i]]).filter(([x, y]) => x !== y);
    };
    const past = same && s.used && s.eyes, side = pl => ({ l: pl.flatMap((v, i) => v === 1 ? [i] : []), r: pl.flatMap((v, i) => v === 2 ? [i] : []) });
    return {
      kind: b.kind, n: b.n, k: b.k, lay: b.lay, left: s.left, ice: b.ice || [], nail: b.nail ?? -1, iron: b.iron || 0, gap: !!b.part && q.needs(p),
      moon: b.lies || 0, now: s.now, tilt: same ? s.rows.at(-1).t : null,
      rows: s.rows.map(r => ({ ...side(r.pl), t: r.t, old: !!r.old, lie: !!b.lies && !!f && tip(f.w, r.pl) !== r.t })),
      next: s.left && s.v[1 + s.used] ? side(spread(s.v[1 + s.used], total(b))) : null,   // 灯をともす前に量った、つぎの回の形
      choose: choose(b), set: b.set || [], goal: b.goal == null ? [] : [b.goal], up: !!b.up, keep: b.keep || [], tie: b.at != null && same && !!s.rows.at(-1).tie,
      still: b.kind === 'tag' || b.eyes ? s.now.flatMap((_, j) => j < b.n && !b.sway?.includes(j) ? [j] : []) : [], own: b.own || [], hand: hand(p, q, b),
      may: b.at != null && b.kind === 'heavy' && (b.keep || s.left && !over) ? s.l.map(glows) : [], cut: Array.isArray(b.at) && same && s.used ? [s.had, s.l.length] : null,
      // still 中身が氷の中で動かない石・own 見る石 a の目が知っている石・hand この人の目・may まだ光の入れる石（2 つの光なら、石の組）・keep そのうち、のこす組・tie 狐がまよった
      // cut 量って、組の数が [いくつから, いくつへ]
      // lits 光の見えている石・air その石は軽い（浮く）・from いまの置き方になって、光が動いた所・rest 追いつめられずに、光が行き来できる石
      pick: s.pick, to, lits: f ? glows(f) : [], air: !!f && f.w[glows(f)[0]] < base(b), hollow: !!b.hollow, from: b.at == null || bad.length ? [] : step(s.form, s.was),
      rest: is('f') && b.at != null ? [...new Set(s.l.flatMap(glows))] : [], plain: is('p'), wrong: is('w'), miss: is('f'), spy: is('y'), over,
      // tag：open 2 つの目が開いているか・wave さいごに量ったあとの、目の考えた順 [{ open, a, b, fox }]・wake 狐が起きている・fox 狐から見て、まだありえる数
      open: s.open, wave: same && s.waves ? s.waves.map(w => ({ open: w.open, ...each(e => can[e] ? split(digits(b, w.l, e)) : null), fox: b.wake ? split(digits(b, w.l)) : null })) : [],
      wake: !!b.wake, fox: b.wake ? split(digits(b, s.l)) : null, laugh: bad.length > 0 && !is('p'),
      // 見る石 a・b で見える物：石ごとの、重さか、ありえる数の列（見えない側は null）・shut とじた目・mem 目に残っている側・shift 量ったあとに変わった所
      eyes: each(e => can[e] ? split(s.eyes[e].w.slice(0, b.n)) : null),
      shut: each(e => can[e] && !!s.eyes[e].shut), mem: each(e => !!mem[e]), shift: each(e => past && can[e] ? step(s.eyes[e], s.past[e]) : []),
      stir: !!past && EYE.some(e => off(s.eyes[e], s.past[e]) > 0 || s.eyes[e].shut && !s.past[e].shut)              // だれかの目で、中身が変わった（音で、だれにでも分かる）
    };
  },
  // さわる：左の皿へ（灯がなくなったら、答えの石を選ぶ）・皿をあける・記録のとおりに置く／おく：右の皿へ
  aim(p, q, me) {
    const { b, s } = here(p), i = nearest(p, b, me), put = (now, pitch) => () => { if (q.write(p, body(s, { now }))) q.tell('tone', p, { pitch }); };
    if (k.judge(p, p.v[0], p.v.slice(2)).ok) return null; const to = reads(p, me) && recall(s);
    if (to) return { label: RECALL, at: { x: me.x, z: p.z + DESK[1] }, run: put(spread(to, total(b)), 2) };
    const own = { ...b, hand: hand(p, q, b) };
    if (i < 0) {
      const mine = (v, j, d) => v === d && j !== b.nail && may(own, j, d);
      const d = s.left ? [1, 2].find(d => s.now.some((v, j) => mine(v, j, d)) && near(panAt(p, d), me) < 2) : 0;
      return d ? { label: CLEAR, at: panAt(p, d), run: put(s.now.map((v, j) => mine(v, j, d) ? 0 : v), 0) } : null;
    }
    const at = homeAt(p, b, i); if (own.hand === '') return { label: BLIND, at, run() {} };
    if (s.left) {
      const d = [1, 2].find(d => may(own, i, d)); return d ? { label: s.now[i] === d ? DOWN : [LEFT, RIGHT][d - 1], at, run: put(moved(b, s.now, i, d), 1) } : null;
    }
    const run = () => { if (q.write(p, body(s, choice(s, i))) && !k.judge(p, p.v[0], p.v.slice(2)).ok) q.commit(p); };
    return choose(b) ? { label: PICK, at, run } : null;
  },
  back(p, q, me) {
    const { b, s } = here(p), i = s.left && !s.done && !reads(p, me) ? nearest(p, b, me) : -1, own = { ...b, hand: hand(p, q, b) };
    if (i < 0 || !may(own, i, 1) || !may(own, i, 2)) return null;                    // 石からはなれた所・記録の石の前・片方の皿にしか置けない人は「もどす」
    const run = () => { if (q.write(p, body(s, { now: moved(b, s.now, i, 2) }))) q.tell('tone', p, { pitch: 1 }); };
    return { label: s.now[i] === 2 ? DOWN : RIGHT, at: homeAt(p, b, i), run };
  },
  // 決め石：量る。灯がなくなったら、灯をともしなおす（石は、のせたまま）
  stone(p, q) {
    const { s } = here(p), now = () => k.judge(p, p.v[0], p.v.slice(2)); if (now().ok) return { label: NEXT, run: () => q.commit(p) };
    if (!s.left) return { label: AGAIN, run: () => { if (q.write(p, body(s, { again: true }))) q.tell('tone', p, { pitch: 2 }); } };
    return { label: WEIGH, run: () => { if (!q.write(p, body(s, { weigh: true }))) return; q.tell('tone', p, { pitch: 3 }); if (now().bad?.length) q.commit(p); } };
  },
  // 見る石で見た物を、目に残す。解けたら、SHOW 秒だけ見せてから、次の段へ
  step(p, q, { dt }) {
    const { b, s } = here(p); p.eyed ||= {};
    if (twin(b)) for (const e of ['a', 'b']) if (!p.eyed[e] && q.sees(p, e)) p.eyed = { ...(pals(p, q).length ? {} : p.eyed), [e]: true };
    p.own.eyes = p.eyed; if (p.own.v !== p.v) { p.own.v = p.v; p.own.t = 0; p.own.ok = k.judge(p, p.v[0], p.v.slice(2)).ok; }
    if (p.own.ok && (p.own.t += dt) > showing(s)) q.win(p);
  },
  walls(p) {
    const { b } = here(p), z = p.z + BACK, all = Array.from({ length: total(b) }, (_, i) => i).filter(i => i !== b.nail);
    return [
      ...all.map(i => homeAt(p, b, i)).map(c => [c.x, c.z, 0.14]), [p.x, z, 0.5], [p.x - ARM, z, 1.1], [p.x + ARM, z, 1.1],
      { x0: p.x - DESK[0], x1: p.x + DESK[0], z0: p.z + DESK[1], z1: p.z + DESK[2] }
    ];
  },
  // 次の 1 手。勝てる置き方の列（sol）からそれていたら、はじめから
  answer(p, i, v) {
    const b = p.st[i], s = state(b, v), mine = s.rows.filter(r => !r.old).map(r => code(r.pl)), again = { at: p.reset, label: 'はじめから' };
    if (k.judge(p, i, v).ok) return { at: p.commit, label: NEXT, act: a => a.wait(showing(s) + 0.2) };
    if (!s.left) { const l = answers(s); return choose(b) && l.length === 1 ? { at: homeAt(p, b, l[0]), label: PICK } : again; }
    if (mine.some((c, j) => c !== b.sol[j])) return again;
    const to = spread(b.sol[mine.length], total(b)), j = to.findIndex((t, j) => t !== s.now[j]); if (j < 0) return { at: p.commit, label: WEIGH };
    const at = homeAt(p, b, j), side = to[j] || s.now[j], label = to[j] ? [LEFT, RIGHT][side - 1] : DOWN;
    return side === 1 ? { at, label } : { at, label, act: a => byBack(a, at, label) };
  },
  hints: {
    1: '量る前に、数えてみよう。左が下がる時・右が下がる時・つりあう時に、ありえる形は、いくつずつ残る？　光が動く石なら、狐は、どれがすき？　同じ数なら、狐は、どこを見ている？',
    50: '糸の 1 本は、重い石かもしれない 2 つ。つりあった時に切れるのは、どんな糸？　傾いた時に切れるのは？　切りたい糸の石は、のせる？　のせない？　金の糸が、いっぺんに全部きえたら、残った糸の数を、数えてみよう',
    51: '下がった石と、上がった石。うたがい方は同じ？　くっついていて困る 2 つを、狐に選ばせないためには？',
    52: 'その石が重いとしたら、天びんは、うそを何回ついた事になる？　石ごとに、数えてみたら？',
    53: '両方の目で、つりあう置き方はある？　ゆれている石は、どこに置けば、入れかわっても困らない？　どうしても合わない目は、天びんに、何と言わせたい？',
    54: '相手の目から見たら、どう見える？　もし、石の数が別のならびだったら、相手の目は、いま開いている？　まよっている？　狐が見ている時は、2 人だけが知っている事を使えない？'
  },
};
export default k;
// 「おく」のボタンで、台 at の石を動かす（ボットとヒントの検査が使う）
export const byBack = (a, at, label) => {
  for (const stop of [1.2, 0.8, 0.5]) {
    a.go(at, stop); a.me.ry = Math.atan2(at.x - a.me.x, at.z - a.me.z); const k = a.q.back(a.me);
    if (k?.at && k.label === label && near(k.at, at) < 0.1) { a.back(label); return true; }
  } return false;
};
export const BLIND = '見る石の目がいる', LEFT = '左の皿へ', RIGHT = '右の皿へ', DOWN = 'おろす', PICK = 'この石だ', WEIGH = '量る', AGAIN = '灯をともす', CLEAR = '皿をあける';
export const NEXT = '先へすすむ', RECALL = '記録のとおりに置く';
