/* もふもふ冒険 2 の共通の規則。描画も通信も含まない（描くのは adventure2-props.js、部屋でそろえるのは adventure2.html）。
   謎の場所は adventure2-list.js、種類ごとの規則は adventure2-k-<種類>.js、盤は adventure2-b-<種類>.js。種類のファイルの口は tools/adv2/README.md。
   部屋でそろえるもの：
   ・札（flags）＝増えるだけ。f0〜6 たき火／s謎 解けた／k謎 部品をはめた／t部品 目ざめた／w0〜6 地域の言葉。だれが先に立てても同じになる
   ・盤（p.v）＝[段, 番, 本体…]。1 操作で 1 回だけ書く。前から比べて大きいほうが新しい（merge 'max' の種類は、段と番が同じなら 1 つずつ大きいほう）
     最後に見たデータベースの値（p.seen）と手もとの p.v がちがえば、1 秒ごとに書き直す。同時にさわっても、遅れて届いても、全員が同じ形になる
   ・時計（q.clock）＝部屋ができてからの 0.1 秒の数。夜まで休んでも進まない（休んだ秒は q.rested）
   おさらい（p.local）＝解いた謎を、この端末の中だけで、もう一度遊ぶ。知らせない・札を立てない */
import { FIRES, nightAt } from './adventure2-world.js?v=5.00';
import { LIST, STONES, ITEMS } from './adventure2-list.js?v=5.00';
import { near, keepOut, pushStep } from './adventure2-kit.js?v=5.00';
import { addThings, ITEM } from './adventure2-things.js?v=5.00';
import kRelay from './adventure2-k-relay.js?v=5.00';
import kSnow from './adventure2-k-snow.js?v=5.00';
import kRing from './adventure2-k-ring.js?v=5.00';
import kPlates from './adventure2-k-plates.js?v=5.00';
import kEcho from './adventure2-k-echo.js?v=5.00';
import kMirror from './adventure2-k-mirror.js?v=5.00';
import kTiles from './adventure2-k-tiles.js?v=5.00';
import kStroke from './adventure2-k-stroke.js?v=5.00';
import kTrail from './adventure2-k-trail.js?v=5.00';
import kCount from './adventure2-k-count.js?v=5.00';
import kScale from './adventure2-k-scale.js?v=5.00';
import kStar from './adventure2-k-star.js?v=5.00';
import kWord from './adventure2-k-word.js?v=5.00';
import kGrand from './adventure2-k-grand.js?v=5.00';
import bRelay from './adventure2-b-relay.js?v=5.00';
import bSnow from './adventure2-b-snow.js?v=5.00';
import bRing from './adventure2-b-ring.js?v=5.00';
import bPlates from './adventure2-b-plates.js?v=5.00';
import bEcho from './adventure2-b-echo.js?v=5.00';
import bMirror from './adventure2-b-mirror.js?v=5.00';
import bTiles from './adventure2-b-tiles.js?v=5.00';
import bStroke from './adventure2-b-stroke.js?v=5.00';
import bTrail from './adventure2-b-trail.js?v=5.00';
import bCount from './adventure2-b-count.js?v=5.00';
import bScale from './adventure2-b-scale.js?v=5.00';
import bStar from './adventure2-b-star.js?v=5.00';
import bWord from './adventure2-b-word.js?v=5.00';
import bGrand from './adventure2-b-grand.js?v=5.00';

export { ITEM };
export const PUZZLES = LIST;
// 種類の規則と盤。検査や生成器は、ここを入れかえてから makeQuest を呼べば、まだ書いていない盤でも試せる
export const KIND = {
  relay: kRelay, snow: kSnow, ring: kRing, plates: kPlates, echo: kEcho, mirror: kMirror, tiles: kTiles, stroke: kStroke, trail: kTrail,
  count: kCount, scale: kScale, star: kStar, word: kWord, grand: kGrand
};
export const BOARD = {
  relay: bRelay, snow: bSnow, ring: bRing, plates: bPlates, echo: bEcho, mirror: bMirror, tiles: bTiles, stroke: bStroke, trail: bTrail,
  count: bCount, scale: bScale, star: bStar, word: bWord, grand: bGrand
};

const TORCH = 19, BIG = 16777215, PAST = 60, SHAKE = 2.5;                             // たき火でもらった火がもつ秒／数の上限／もどせる手の数／ゆれる秒
// 段が変わってからの秒：解けた形を見せおわる → 前の盤が沈みきる → 次の盤がせり上がりきる
export const TURN = [0.9, 1.5, 2.1];
const same = (a, b) => a === b || (a.length === b.length && a.every((n, i) => n === b[i]));
const newer = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };   // 前から比べて、a のほうが大きいか
const flagOf = id => id < 64 ? 's' + id : 'w' + (id - 64);
// その名前の札が、あってよい物か（でたらめな知らせを捨てる）
const legal = key => {
  const m = /^([fsktw])(\d{1,2})$/.exec(key), n = +m?.[2]; if (!m || String(n) !== m[2]) return false;
  return { f: () => n < FIRES.length, s: () => n < LIST.length, k: () => !!LIST[n]?.slot, t: () => !!ITEMS[n]?.sleep, w: () => n < STONES.length }[m[1]]();
};

/* base：始める時のセーブ（部屋では、作った人の進み）{ solved, fires, last, placed, items, words, tuned, mid: { 謎: v }, day }。どれも、なくてよい
   out：部屋へ知らせる口 { flag(札), state(謎, v), item(道具, [x, z]), rest(休んだ秒), now()：遊びはじめからのミリ秒 }（1 人なら空） */
export function makeQuest(w, base, out = {}) {
  const q = {
    w, me: null, flags: new Set(), events: [], torch: 0, full: TORCH, flames: [], others: [], load: null, push: null, peep: null, field: null, give: false, now: 0,
    clock: 0, night: 0, rested: (+base.day || 0) / 1000, last: base.last ?? 0
  };
  const by = (v, p, s = p.v[0]) => typeof v === 'function' ? v(p, s) : v;             // 段で変わる決まり（merge・commit・timed・stay）は、関数でも書ける
  const begin = (p, s) => [s, 0, ...p.k.begin(p, s)], body = p => p.v.slice(2), max = p => by(p.k.merge, p) === 'max';

  q.list = [...LIST, ...STONES].map(d => {
    const k = KIND[d.kind], all = BOARD[d.kind][d.id] || [], n = all.findIndex(s => !s), st = n < 0 ? all : all.slice(0, n);   // まだ作っていない段（null）から先は、ない物とする
    const p = {
      ...d, of: st.length || d.of, k, st, v: [0, 0], seen: null, hist: [], local: false, finished: false, flat: false, was: null, rise: TURN[2], bad: [], shake: 0,
      alone: true, slides: null, lean: null, own: {}
    };
    p.spots = k.spots?.(p) || [p]; p.sides = [...(p.slabs || []).map(s => ({ key: s.key, x: s.px, z: s.pz })), ...(p.eyes || [])];
    if (st.length) p.v = begin(p, 0); return p;
  });
  q.site = id => q.list[id];
  // いちばん近い「その謎の場所」までの長さ（島に散らばる 61・62 は、spots のどれか）
  q.dist = (p, at) => { let d = 1e9; for (const s of p.spots) d = Math.min(d, near(s, at)); return d; };
  const active = me => q.list.filter(p => q.dist(p, me) < p.r + 12 || p.sides.some(s => near(s, me) < 8));   // はなれた石板・見る石のそばでも動く

  // ── 札 ──
  q.tell = (key, p, more) => q.events.push({ key, p, ...more });
  q.solved = id => q.flags.has(flagOf(id)); q.over = p => p.local ? p.finished : q.solved(p.id);
  q.count = () => LIST.filter(d => q.solved(d.id)).length;
  // 札を立てる。mine：この端末で起きた（部屋へ知らせる）／quiet：始める時に、もとから立っていた（お祝いをしない）
  q.raise = (key, mine = true, quiet = false) => {
    if (q.flags.has(key) || !legal(key)) return; q.flags.add(key);
    const p = key[0] === 's' ? q.list[+key.slice(1)] : key[0] === 'w' ? q.list[64 + +key.slice(1)] : null;
    if (p) { p.flat = !by(p.k.stay, p) && (quiet || p.v[0] < p.st.length - 1); p.hist = []; if (q.load?.id === p.id) q.load = null; }   // flat：盤はもう出さない（その場で解いた時だけ、解けた形が残る）
    if (p && by(p.k.stay, p) && p.v[0] < p.st.length - 1) { p.v = begin(p, p.st.length - 1); p.was = null; p.rise = TURN[2]; }   // stay：解けた形は、最後の段の物
    if (quiet) return; q.events.push({ key, mine, p }); if (mine) out.flag?.(key);
  };

  // ── 盤の状態 ──
  q.up = p => p.st.length > 0 && !p.flat;                                             // 盤が出ているか
  q.ready = p => p.rise >= TURN[2];                                                   // 段が変わる動きが、終わっているか
  q.needs = p => !!p.st[p.v[0]]?.part && !q.flags.has('k' + p.id) && !q.solved(p.id);   // この段に要る部品が、まだはまっていないか
  q.live = p => q.up(p) && q.ready(p) && !q.over(p) && !q.needs(p);                   // いま遊べるか
  // 形のおかしい知らせは使わない
  const fine = (p, v) => Array.isArray(v) && p.st.length > 0 && v.length === 2 + p.k.size && v.every(n => Number.isInteger(n) && n >= 0 && n <= BIG)
    && v[0] < p.st.length && v.slice(2).every((n, i) => n <= p.k.max(p, v[0], i));
  const turn = p => {
    p.was = p.flat ? null : { s: p.v[0], body: body(p) }; p.rise = p.flat ? TURN[1] : -(by(p.k.show, p) || 0); if (p.flat) p.slides = null; p.flat = false; p.hist = [];
    p.bad = []; p.shake = 0; p.lean = null; p.own = {}; if (q.load?.id === p.id) q.load = null;
  };
  const put = (p, v) => { if (v[0] !== p.v[0]) turn(p); p.v = v; q.share(p); };
  const past = p => { p.hist.push(body(p)); if (p.hist.length > PAST) p.hist.shift(); };
  const shake = (p, bad) => { p.bad = bad; p.shake = SHAKE; q.tell('bad', p); };
  const judge = p => p.k.judge(p, p.v[0], body(p), q);
  const next = p => {
    const s = p.v[0] + 1;
    if (s < p.st.length) {
      put(p, begin(p, s)); q.tell('stage', p);
    } else if (p.local) { p.finished = true; q.tell('again', p); } else q.raise(flagOf(p.id));
  };
  // 書いた時と、届いた物を採った時に調べる。決め石のある種類（commit）は、押した時だけ
  const settle = p => { if (q.over(p) || by(p.k.commit, p)) return; const r = judge(p); if (r.ok) next(p); else if (r.bad?.length) shake(p, r.bad); };

  const time = now => { q.now = now; q.clock = Math.max(0, Math.floor(now / 100)); q.night = nightAt(now + q.rested * 1000); };
  q.share = p => { if (p.local) return; p.seen = p.v; out.state?.(p.id, p.v); };
  // 1 操作を書く。遊べない時は、何もしない（false）。番は 1 ふえる（merge 'max' の時だけ、ふえない）
  q.write = (p, next_) => {
    if (!q.live(p)) return false; const v = [p.v[0], p.v[1] + (max(p) ? 0 : 1), ...next_];
    if (!fine(p, v)) throw new Error(`${p.id} ${p.kind}：書けない本体 ${JSON.stringify(v)}`);
    past(p); put(p, v); settle(p); return true;
  };
  q.win = p => { if (q.live(p)) next(p); };                                           // この段を終わりにする（体の場所で決まる種類と、おまかせ）
  q.undo = p => { const b = q.live(p) && p.hist.pop(); if (b) put(p, [p.v[0], p.v[1] + 1, ...b]); };
  q.restart = p => { if (!q.live(p)) return; const b = p.k.begin(p, p.v[0]); if (same(b, body(p))) return; past(p); put(p, [p.v[0], p.v[1] + 1, ...b]); };
  // 決め石：だめだった時は、同じ形のまま番だけ進めて知らせる。届いた端末も、自分に見える所をゆらす
  q.commit = p => {
    if (!q.live(p)) return; const r = judge(p); if (r.ok) { next(p); return; } put(p, [p.v[0], p.v[1] + 1, ...body(p)]); shake(p, r.bad || []);
  };
  // 部屋から届いた知らせ
  q.setState = (id, v) => {
    const p = q.list[id]; if (!p || p.local || !fine(p, v)) return; p.seen = v; if (q.over(p)) return;
    if (out.now) time(out.now());                                                     // 入ってすぐや、画面が止まっている間（裏のタブ）に届いても、いまの時刻で調べる
    const to = max(p) && v[0] === p.v[0] && v[1] === p.v[1] ? v.map((n, i) => Math.max(n, p.v[i])) : newer(v, p.v) ? [...v] : p.v; if (same(to, p.v)) return;
    const missed = by(p.k.commit, p) && to[0] === p.v[0] && to[1] === p.v[1] + 1 && same(to.slice(2), body(p)); if (to[0] !== p.v[0]) { turn(p); q.tell('stage', p); }
    p.v = to; p.hist = [];
    if (missed) shake(p, judge(p).bad || []); else settle(p);
  };
  // とちゅうの盤（セーブと、部屋を作る時に渡す）。時計で変わる種類（timed）は、段だけ。rest があれば、それが決める形（grand：見つけた物だけ残す）
  const trim = (p, v) => p.k.rest ? [v[0], v[1], ...p.k.rest(p, v[0], v.slice(2))] : by(p.k.timed, p, v[0]) ? begin(p, v[0]) : [...v];
  q.mid = () => Object.fromEntries(q.list.filter(p => p.st.length && !p.local && !q.solved(p.id)).map(p => [p.id, trim(p, p.v)]).filter(([id, v]) => !same(v, begin(q.list[id], 0))));

  // ── おさらい ──
  q.again = p => {
    if (!q.solved(p.id) || !p.st.length) return; p.kept ||= { v: p.v, flat: p.flat }; p.local = true; p.finished = false; turn(p); p.v = begin(p, 0);
  };
  q.quit = p => {
    if (!p.local) return; p.local = p.finished = false;
    Object.assign(p, p.kept, { kept: null, was: null, rise: TURN[2], slides: null, hist: [], bad: [], shake: 0, own: {} });
  };

  // ── 種類のファイルが使う、まわりの様子 ──
  q.eyes = p => p.k.eyes?.(p, p.v[0], q) || p.eyes || [];
  q.sees = (p, key) => !!q.me && q.eyes(p).some(e => e.key === key && near(e, q.me) < 1.3);
  q.lit = (x, z) => q.night >= 0.6 || q.lamps.some(l => Math.hypot(l.x - x, l.z - z) < (q.flags.has('w1') ? 11 : 7));
  q.alone = p => p.local || p.alone;
  q.bodies = p => (p.local ? [q.me] : [q.me, ...q.others]).filter(Boolean);          // この謎にいる人の体 [{ x, z }]。おさらい中は、自分だけ
  q.free = () => !q.load && q.hold < 0 && !(q.torch > 0);                              // 手ぶらか
  q.see = p => (key, at = p) => key === 'lit' ? q.lit(at.x, at.z) : q.sees(p, key);
  // いま見せる段と本体（段が変わった直後は、解けた形）／見える物
  q.shown = p => p.was && p.rise < TURN[1] ? p.was : { s: p.v[0], body: body(p) };
  q.view = (p, see = q.see(p)) => { const { s, body } = q.shown(p); return p.k.view(p, s, body, see, q); };
  q.note = (p, key) => q.tell('copy', p, { board: key, s: p.v[0], view: q.view(p) });  // 石板・見る石の絵を手帳へ写す
  q.touched = (what, i) => { for (const p of q.list) if (p.st.length) p.k.touched?.(p, q, what, i); };
  // 休む：night 1 なら次の夜まで、0 なら次の朝まで。全員の空が変わる
  q.rest = night => { let t = q.rested; while (Math.abs(nightAt(q.now + t * 1000) - night) > 0.01) t += 5; q.setRest(t); out.rest?.(q.rested); };
  q.setRest = sec => { if (Number.isFinite(sec) && sec > q.rested && sec < 1e8) q.rested = sec; };

  const things = addThings(q, w, base, out);
  for (const [key, l] of [['f', [0, ...(base.fires || [])]], ['k', base.placed], ['t', base.tuned], ['w', base.words], ['s', base.solved]]) for (const i of l
    || []) q.raise(key + i, false, true);
  for (const [id, v] of Object.entries(base.mid || {})) { const p = q.list[id]; if (p && !q.solved(p.id) && fine(p, v)) p.v = trim(p, v); }

  // いま「さわる」ボタンでできること：{ label, at, run }。なければ null。いくつもあれば、いちばん近い物
  q.aim = me => {
    const l = things.aims(me), add = (a, at, max, label, run) => { if (a && near(at, me) < max) l.push({ label, at, run }); };
    for (const p of active(me)) {
      const live = q.live(p); if (live) { const a = p.k.aim?.(p, q, me); if (a) l.push(a); }
      if (live && p.commit && by(p.k.commit, p)) {
        const s = p.k.stone?.(p, q) || { label: '決める', run: () => q.commit(p) }; add(true, p.commit, 1.9, s.label, s.run);
      }
      add(live && p.reset && !same(body(p), p.k.begin(p, p.v[0])), p.reset, 1.8, 'はじめから', () => { q.restart(p); q.tell('reset', p); });
      add(p.post && p.st.length && q.solved(p.id) && (!p.local || p.finished), p.post, 1.9, 'もう一度あそぶ', () => q.again(p));
      add(p.post && p.local && !p.finished, p.post, 1.9, 'おさらいをやめる', () => q.quit(p));
    }
    if (q.free()) for (const f of q.flames) add(true, f, 2.4, '火をもらう', () => { q.torch = q.full = f.time; q.tell('torch'); });
    return l.reduce((a, b) => !a || near(b.at || me, me) < near(a.at || me, me) ? b : a, null);
  };
  // いま「おく」ボタンでできること：物を持っていれば「おく」、手ぶらで盤の上なら「もどす」。島の名まえが分かってからは、たき火と炉の前で「島を呼ぶ」
  q.back = me => {
    const last = q.site(63), hail = q.solved(63) && !(q.torch > 0) && q.clock - Math.max(last.v[8], last.seen?.[8] || 0) > 105 && [...q.flames, last].some(f => near(f, me) < 3.6) ? { label: '島を呼ぶ', run: () => last.k.hail(last, q) } : null;   // 105：前に呼んだ字が、帰るまで（解けた時に、すぐ出すと、終わりの場面より先に分かる）
    if (hail) return hail; const dial = near(last, me) < 6 && q.live(last) && !q.load && last.k.back(last, q, me); if (dial) return dial;   // この 2 つは、ランタンを持っていても、「おく」より先：島を呼ぶ・63 の字の石を逆に回す
    if (q.hold >= 0) return { label: 'おく', run: () => q.putDown(me) };
    if (q.load) return { label: 'おく', run: () => { const l = q.load; q.load = null; l.put?.(me); } };
    const p = board(me) || q.list.find(p => q.up(p) && q.eyes(p).some(e => near(e, me) < 2.5)), own = p && q.live(p) && p.k.back?.(p, q, me);   // 見る石のそばでも、もどせる
    if (own) return own;                                                              // 種類が決める「おく」（plates：はじめから）
    return p && p.k.undo && p.hist.length && q.live(p) ? { label: 'もどす', run: () => { q.undo(p); q.tell('undo', p); } } : null;
  };
  // せり上がる途中の、壁の太さ 0〜1
  const grown = p => Math.min(1, (p.rise - TURN[1]) / (TURN[2] - TURN[1]));
  const rim = (p, me) => near(p, me) - p.r, board = me => q.list.filter(p => !p.open && q.up(p) && rim(p, me) < 0.8).sort((a, b) => a.r - b.r)[0];   // 重なる所（丘の石と、石の輪）では、小さいほう
  // 見はらしが使える盤：上にいるか、ふちから 5 m までの、いちばん近い盤
  const field = (me, list) => board(me) || list.reduce((b, p) => !p.open && q.up(p) && rim(p, me) < Math.min(5, b ? rim(b, me) : 5) ? p : b, null);

  /* 1 コマ進める。me：自分（makePlayer の体。歩いたあとで渡す。段の壁や押す物に当たると、ここで押し出す）
     others：仲間 [{ x, z, ry, load, torch, first }]。load は、持っている物の番号（なければ 0）。torch は、手の火（1 ある・2 さし出している）／now：遊びはじめからのミリ秒（なければ、dt を足していく） */
  let beat = 0, stand = null;
  q.step = (dt, me, others = [], now = q.now + dt * 1000) => {
    q.me = me; q.others = others; time(now);
    const list = active(me); q.push = q.peep = null; q.give = false; things.step(dt, me);
    FIRES.forEach((f, i) => { if (near(f, me) < 4.2) { q.raise('f' + i); if (q.last !== i) { q.last = i; q.tell('rest'); } } });
    for (const p of q.list) {
      if (p.rise < TURN[2]) { const r = p.rise; p.rise += dt; if (r < TURN[1] && p.rise >= TURN[1]) { p.slides = null; p.was = null; } }
      if (p.shake > 0 && (p.shake -= dt) <= 0) p.bad = [];
      if (p.local && q.dist(p, me) > p.r + 40) q.quit(p);
      if (p.k.push && q.up(p) && near(p, me) < 90) {                                  // マスの物を押す。遠くからも、転がる所が見える
        const { s, body } = q.shown(p), spec = p.k.push(p, s, body, q), hit = pushStep(p, spec, me, dt, q.live(p), p.rise < TURN[1] ? 1 : grown(p));
        if (hit) q.write(p, hit.body);
        const going = p.slides.some(m => m && m.k < 1); if (going && !p.going) q.tell('roll', p); p.going = going;
        if (p.lean) { const m = p.slides[p.lean.i]; q.push = { x: m.x, z: m.z, half: spec.half }; }
      }
    }
    q.flames = FIRES.filter((_, i) => q.flags.has('f' + i)).map(f => ({ ...f, time: TORCH }));
    for (const p of list) if (q.up(p) && q.ready(p) && !q.over(p)) q.flames.push(...(p.k.flames?.(p, q) || []));
    if (q.torch > 0) {                                                                // 手の火：燃えている物のそばで満タンにもどり、はなれるとへる
      const f = q.flames.find(f => near(f, me) < 1.9); if (f) q.full = f.time; q.torch = f ? q.full : q.torch - dt;
      if (me.y < -0.25 || q.torch <= 0) { q.torch = 0; q.tell('out'); }
    }
    let at = null;
    for (const p of list) {
      p.alone = others.every(o => q.dist(p, o) > (p.alone ? 150 : 170));
      if (!q.up(p)) continue; if (p.k.walls && q.dist(p, me) < (p.open ? 0 : p.r) + 8) keepOut(me, p.k.walls(p, q), grown(p));
      if (q.live(p)) p.k.step?.(p, q, { dt, me, bodies: q.bodies(p) });
      for (const b of p.k.eyes ? q.eyes(p) : p.sides) if (near(b, me) < 1.3) at = { p, key: b.key, s: p.v[0] };
    }
    for (const p of q.list) p.k.far?.(p, q, { dt, me });                              // 島のどこにいても動く事（grand：島の番の踊りを、柱のそばで見た）
    // 石板・見る石の前に 2 秒立つと、手帳へ写す（立っている間に段が変われば、もう一度）
    if (!at || at.p !== stand?.p || at.key !== stand.key || at.s !== stand.s) stand = at && { ...at, t: 0 };
    else if ((stand.t += dt) >= 2 && !stand.done) { stand.done = true; q.note(at.p, at.key); }
    q.field = field(me, list);
    if ((beat += dt) >= 1) { beat = 0; for (const p of q.list) if (p.seen && !p.local && !q.over(p) && !same(p.seen, p.v)) q.share(p); }
  };

  // いま近くにある謎：{ p, s 段, of 段の数, done 解けた, needs 足りない部品の名前 }。なければ null
  q.here = me => {
    let b = null, d = 12;
    for (const p of active(me)) if (!p.k.shut?.(p, q)) for (const [s, r] of [...p.spots.map(s => [s, p.open ? 0 : p.r]), ...[p.post, ...p.sides].filter(Boolean).map(s => [s, 0])]) {
      const g = near(s, me) - r, e = g < 0 ? r - 1e3 : g; if (e < d) { d = e; b = p; }   // 盤が重なる所では、小さい盤のほう
    }
    return b && { p: b, s: b.v[0], of: b.of, done: q.over(b), needs: q.needs(b) ? b.needs : '' };
  };
  return q;
}
