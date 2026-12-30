/* もふもふ冒険 2：切れはしの合図（ring）の盤を作る・確かめる・解く・考えずに遊ぶ。口の説明は tools/adv2/README.md
   盤の形（form）は、記号を 0 1 2 3 4…（J は合図の石）とした帯の列。make は、記号と石のならびを入れかえて、盤にするだけ。
   check は、規則（found）とは別に、帯を正規表現にして、並びを全部ためす。old は、その段までにまだ知らない読み方 */
import { near, mulberry, BOARD } from './walk.mjs';
import { NAMES, HOLE as H, GAP as G, BAR as B, ANY, NIGHT, SOLE, FIRE, STRIDE, JOKER as WILD, MOON, far, place, stoneAt, standAt, head, after, layout, line, symbols, found, reading,
  isLie } from '../../apps/gallery/adventure2-k-ring.js';

/* n 記号の数／L 皿（loop は、とじるまでにさわれる数）／sol 答え／no 使わない記号（丸つきの印と、まぎらわしい物）／form 帯「印:列」。_ は □、~ は …、| は棒、E は見る石の目。a: b: は見る石
   feet へる皿の段（皿の置き場の数）：帯と石は、どの段でも同じ（seed）。sol は、皿を書き直すごとに「記号@立つ所」（はじめの皿を 0 とした番。間なら 0.5、左の外なら -0.5）
   moon 丸い月の石がある／back 記号 0 1 2… の石の、外がわの記号（さいごの 1 つは、内がわが目の石。外がわに、目はない）
   swap 灯りの中で入れかわる記号（はじめの stones 個が、石の顔）／lamp はじめに灯りがある石／rest はじめに灯りがある帯／shine 答えで照らしておく帯
   old：前の段までの考えで読むと、どうなるか（下の OLD）。合う並びは 0 のはず（many は、あってもよい：近道 はその時に当たる率の上限） */
const FEET = { n: 4, no: '波目', feet: 5, seed: 1, form: ['|2', '0~1', '2_3|', '|_0'] };   // 波は、逆に読む印（11）と、同じ絵なので使わない
const SWAP = { n: 8, stones: 5, no: '波', swap: ['05', '16', '27'] }, JOKER = { n: 6, L: 5, no: '月', gap: true, part: true };
const spec = {
  13: [
    { ...FEET, L: 5, sol: ['20213'] },
    { ...FEET, L: 4, sol: ['2031'] },
    { ...FEET, L: 3, sol: ['203', '01'] },
    { ...FEET, L: 2, sol: ['23@0.5', '01@-0.5'] },
  ],
  11: [
    { n: 5, L: 4, sol: '0123', no: '波', form: ['23', '波:210'], old: 'mark' },
    { ...SWAP, L: 4, sol: '4130', form: ['波:0_1', '4__0', '3~0'], lamp: 0, old: 'stay' },
    { ...SWAP, L: 5, sol: '14706', form: ['1_70', '4~6', '06'], lamp: 3, old: 'once' },
    { ...SWAP, L: 5, sol: '64707', form: ['64', '707', '波:241'], rest: 1, shine: 2, old: 'dark' },
  ],
  12: [
    { n: 5, L: 4, sol: '0123', no: '月', form: ['1_3', '0_2', '月:03'], old: 'moon', many: true },
    { ...JOKER, sol: '53J24', form: ['30_4', '31_4', '12', '53'], old: 'plain' },
    { ...JOKER, sol: '434J2', form: ['4__2', '32|', '34', '月:4_3'], old: 'plain' },
    { ...JOKER, sol: '01J43', moon: true, form: ['2~5', '53', '月:2_', '月:015', '月:43'], old: 'straight' },
  ],
  14: [
    { n: 6, L: 5, sol: '01234', no: '月波', form: ['a:0_2__', 'b:_1_34'], plate: true, old: 'back' },
    { n: 6, L: 5, sol: '02453', no: '月', form: ['a:0~4', 'a:3|', 'a:0~5', 'b:3~4', 'b:1_', 'b:04', 'b:5~4'], sign: { a: '月' }, old: 'own' },
    { n: 5, L: 5, sol: '3E2E0', no: '月波目', form: ['a:3E', 'a:E2__|', 'b:2E', 'b:E__0|'], eye: true, old: 'blink' },
    { n: 6, L: 5, sol: '3E12E', no: '月波目', form: ['a:12', 'a:3E', 'b:|3~2', 'b:1_E'], back: '345120', eye: true, old: 'face', many: true },
  ],
  2: [
    { n: 6, L: 5, sol: '01234', no: '波渦', wrap: true, form: ['2_4', '401', '1_3'], old: 'line' },
    { n: 6, L: 5, sol: '01234', no: '波渦', wrap: true, form: ['0_2___1', '34'], old: 'lap' },
    { n: 6, L: 8, sol: '0123', no: '波渦', loop: true, form: ['01____2', '0______3'], old: 'lap' },
    { n: 6, L: 8, sol: '143434', no: '波渦', loop: true, form: ['414', '4____3_3'], old: 'once' },
  ],
};

// ── 帯を読む（正規表現）──
const EYE = NAMES.indexOf('目');
const TURN = { 波: l => [...l].reverse(), 月: l => l }, seen = new Map(), distinct = t => new Set(t).size === t.length;
// 記号 syms を L 個ならべた文字の列の全部。wild：合図の石 J も、1 回だけ使える／loop：はじめの記号が 1 回だけの、2 つ〜L−1 個の列（輪）
function every(syms, L, { wild, loop } = {}) {
  const key = [syms, L, wild, loop].join('/'); if (seen.has(key)) return seen.get(key); const out = [];
  const go = (t, j) => { if (loop ? t.length > 1 : t.length === L) out.push(t); if (t.length === L - !!loop) return;
    for (const s of syms) if (!(loop && t && s === t[0])) go(t + s, j); if (wild && !j) go(t + 'J', true); };
  go('', false); if (seen.size > 12) seen.clear(); seen.set(key, out); return out;
}
const flip = (st, v) => { const e = st.swap?.find(e => e.includes(v)); return e ? e[0] === v ? e[1] : e[0] : v; }, wrap = st => st.ring || st.loop;
// 帯 r が、並びの文字列 t に合うか、を返す関数。how：まだ知らない事（ない物は、正しい読み方）／lit：光の中か
function reader(r, st, how, lit) {
  let c = r.c, m = r.m || []; if (how === 'own') m = st.sign[r.on] ? ['月'] : []; if (how === 'mark') m = m.filter(x => x !== '波');
  if (r.back && how !== 'back') c = TURN.波(c);
  for (const x of m) c = TURN[x](c); if (lit) c = c.map(v => flip(st, v)); const lie = m.includes('月') !== (!!st.moon && how !== 'straight');   // ならびの頭の月は、帯の言う事を全部さかさにする
  if (how === 'skip' && lie) c = c.filter(v => v !== H);
  const J = lie && how === 'blind' ? '' : 'J', mid = c.filter(v => v !== B).map(v => v === H ? '[^-]' : v === G ? '.*' : `[${v}${J}]`).join('');
  if (!wrap(st) || how === 'line') { const re = new RegExp((c[0] === B ? '^' : '') + mid + (c.at(-1) === B ? '$' : ''));
    return lie && how !== 'moon' ? t => !re.test(t) : t => re.test(t); }
  const res = Array.from({ length: 9 }, (_, n) => new RegExp(`^.{0,${Math.max(0, n - 1)}}${mid}`));
  return t => !(how === 'lap' && c.length > t.length) && res[t.length].test(t.repeat(Math.ceil(c.length / t.length) + 1));
}
const all = st => [...new Set([...(st.back || st.sym), ...(st.swap || []).flat(), ...(st.eye ? [EYE] : [])])].filter(v => v >= 0).sort().map(String);
// ── へる皿の段 ──
const bits = m => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };
// 並び r（文字列）の上の、立てる所の全部：[列の目もり（はじめの皿を 0。間は 0.5）, 人 P がはいった合図]。皿に立てば、下の記号がかくれる
const stands = r => [...Array.from({ length: r.length + 1 }, (_, i) => [i - 0.5, r.slice(0, i) + 'P' + r.slice(i)]), ...[...r].map((_, i) => [i, r.slice(0, i) + 'P' + r.slice(i + 1)])];
const walks = st => { if (!st.re) Object.defineProperty(st, 're', { value: { mem: new Map(), re: st.strips.map(({ c }) => new RegExp((c[0] === B ? '^' : '') + c.filter(v => v !== B).map(v => v === H ? '.' : v === G ? '.*' : v).join('') + (c.at(-1) === B ? '$' : ''))) } });
  return r => { let e = st.re.mem.get(r); if (!e) { const on = t => st.re.re.reduce((m, x, i) => m | x.test(t) << i, 0); st.re.mem.set(r, e = { none: on(r), at: stands(r).map(([c, t]) => [c, on(t)]) }); e.any = e.at.reduce((m, [, v]) => m | v, e.none); } return e; }; };
/* いちばん少ない手で、全部の帯に火がともる書き方の全部（手の列。< は、もどす）。who 列の上に立つか／wipe 皿がうまったあと、消して書くか（と、もどすか）
   火の大きさは、帯ごとに 2 ビット（FIRE 3 まで） */
function ways(st, { who = true, wipe = true, deep = 8 } = {}) {
  const at = walks(st), n = st.strips.length, syms = [...new Set(st.sym)].filter(v => v >= 0).sort().map(String); let layer = [{ r: '', l: 0, p: '' }]; const seen = new Set();
  for (let d = 1; d <= deep && layer.length; d++) { const next = [], done = []; for (const e of layer) for (const m of [...(e.r.length < st.L || wipe ? syms : []), ...(wipe && e.r.length > 1 ? ['<'] : [])]) {
    const r = m === '<' ? e.r.slice(0, -1) : e.r.length === st.L ? m : e.r + m, on = who ? at(r).any : at(r).none; let l = 0, all = true; for (let i = 0; i < n; i++) { const w = on >> i & 1 ? FIRE : Math.max(0, (e.l >> i * 2 & 3) - 1); l |= w << i * 2; all &&= w > 0; }
    if (all) done.push(e.p + m); else if (!seen.has(r + '/' + l)) { seen.add(r + '/' + l); next.push({ r, l, p: e.p + m }); } }
    if (done.length) return done; layer = next; }
  return [];
}
// 手の列 t を書いていった時に、どこかで全部の帯に火がともるか
const replay = (st, t, who) => { const at = walks(st); let r = '', l = st.strips.map(() => 0); return [...t].some(m => { r = m === '<' ? r.slice(0, -1) : r.length === st.L ? m : r + m; const e = at(r), on = who ? e.any : e.none; l = l.map((v, i) => on >> i & 1 ? FIRE : Math.max(0, v - 1)); return l.every(Boolean); }); };
// 帯だけから、書き方を決める：[{ w 記号の番号の列, at 書いたあとで立つ所の列 }…]（もどさずに書ける物）
const plans = new WeakMap();
function plan(st) {
  if (plans.has(st)) return plans.get(st); const p = [{ who: false }, {}].map(o => ways(st, o).find(p => !p.includes('<'))).find(Boolean), rows = p.match(new RegExp(`.{1,${st.L}}`, 'g')), full = (1 << st.strips.length) - 1; let left = full;
  const out = rows.map((r, i) => { for (let k = 1; k <= r.length; k++) left &= ~walks(st)(r.slice(0, k)).none; const at = []; for (const [c, m] of walks(st)(r).at) if (m & left) { left &= ~m; at.push(c); } return { w: [...r].map(Number), at }; }); plans.set(st, out); return out;
}
function checkFeet(id, s, st) {
  const all = (st, o) => ways(st, o).length, who = s > 2, l = ways(st, { who }), still = st => every([...st.sym].sort().map(String), st.L).filter(r => walks(st)(r).none === (1 << st.strips.length) - 1).length,
    was = [0, still(st), all(st, { who: false, wipe: false }), all(st, { who: false })][s], text = e => e.w.map(c => st.sym[c - 1]).join('');
  // 答えと同じ手数で解ける書き方の数。帯 i をかくすと、どこかの段でふえる（帯は、ずっと同じなので、さいごの段でまとめて見る）
  const count = (st, s, i) => { const g = { ...st, strips: st.strips.filter((_, j) => j !== i) }, n = st.sol.reduce((n, e) => n + e.w.length, 0); return every([...st.sym].sort().map(String), n).filter(t => replay(g, t, s > 2)).length; };
  const less = s < 3 ? [] : st.strips.map((_, i) => BOARD.ring[id].slice(0, 3).concat(st).map((e, s) => count(e, s, i) - count(e, s)).join('/'));
  // 前の段までの答えを、そのまま書いても、解けない／答えの手順は、規則のほう（after）でも解ける
  const same = spec[id].slice(0, s).filter((_, i) => replay(st, BOARD.ring[id][i].sol.map(text).join(''), s > 2)).length,
    end = st.sol.flatMap(e => [...e.w, ...e.at.map(n => -1 - n)]).reduce((e, m) => after(st, e, m), { l: [], burn: st.strips.map(() => 0) });
  return { ok: (s ? l.length < 5 : still(st) === 1) && less.every(t => /[1-9]/.test(t)) && was === 0 && !same && end.burn.every(Boolean),
    values: { [s ? 'いちばん短い書き方' : '1 列で全部']: s ? `${l.length}（${l[0].length} 手）` : still(st), ...(less.length && { '帯を 1 枚かくすと、段ごとにふえる書き方': less.join(' ') }), 前の考えだけ: was, 前の段の答えで解ける: same } };
}
const OLD = {                                                                          // 並びのほうの、思いこみ。盤 → 並びの文字列 → ありえるか
  once: st => t => distinct([...t].map(c => st.swap ? Math.min(c, flip(st, +c)) : c)),
  stay: st => { const hid = st.sym[st.lamp], show = [...st.sym.filter(v => v !== hid), flip(st, hid)]; return t => [...t].every(c => show.includes(+c)); },
  blink: () => t => !t.includes(EYE),
};
/* 合う並びの全部。灯りのある段は「並び@照らす帯の番」（−1 は、どれも照らさない）。hid を渡すと、帯を 1 枚だけかくした時に合う並びも、その番の列に入れる */
function fits(st, how = '', hid = null) {
  const may = OLD[how]?.(st) || (() => true), l = every(all(st), st.L, { wild: st.part && how !== 'plain', loop: st.loop }).map(t => [t, t]),
    on = st.swap && !['stay', 'dark'].includes(how) ? [-1, ...st.strips.keys()] : [-1];
  return on.flatMap(j => { const f = st.strips.map((r, i) => reader(r, st, how, i === j)), name = t => st.swap ? `${t}@${j}` : t;
    return l.filter(([t, r]) => { let miss = -1; for (let i = 0; i < f.length; i++) if (!f[i](r)) { if (!hid || miss >= 0) return false; miss = i; }
      if (hid) hid.forEach((h, i) => { if (miss < 0 || miss === i) h.push(name(t)); }); return miss < 0; }).map(e => e[0]).filter(may).map(name); });
}
const turns = t => [...t].map((_, i) => t.slice(i) + t.slice(0, i)), first = (st, t) => wrap(st) ? turns(t).sort()[0] : t,
  kinds = (st, l) => new Set(l.map(t => first(st, t))).size;   // 輪の皿は、どこから始めても同じ
const rowOf = (st, codes) => st.loop ? symbols(st, codes) : line(st, codes),              // 皿ぜんぶの並び（規則のほうの作り方）
  truth = st => symbols(st, st.sol).map(v => v === ANY ? 'J' : v).join('') + (st.swap ? '@' + (st.shine ?? -1) : '');
// face：石の内がわの記号を見て、そのままさわる人（「目」は、輪の石か、見る石）。板の皿には、外がわの記号がならぶ
const olds = new WeakMap(), old = (id, s, st) => { const how = spec[id][s].old; if (olds.has(st)) return olds.get(st);
  const l = how === 'face' ? fits(st).flatMap(t => [true, false].map(ring => [...t].map(v => +v === EYE && !ring ? v : st.back[st.sym.indexOf(+v)]).join(''))) : fits(st, how); olds.set(st, l); return l; };

// ── 盤を作る ──
const mix = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l;
  };
function make(rnd, o, site, s) {
  if (o.feet) rnd = mulberry(o.seed);                                                   // どの段でも、同じ帯と石
  const names = mix(NAMES.map((_, i) => i).filter(i => i !== SOLE && !o.no?.includes(NAMES[i])), o.swap ? mulberry(site.id) : rnd).slice(0, o.n);   // 灯りの問は、どの段でも同じ組が入れかわる
  const put = c => c === '_' ? H : c === '~' ? G : c === '|' ? B : c === 'E' ? EYE : names[+c];
  const strips = o.form.map(t => {
    const [f, ...pre] = t.split(':').reverse(), on = pre.find(x => /^[ab]$/.test(x)), m = pre.find(x => /^[波月]+$/.test(x)),
      c = [...f].map(put), back = o.plate && on === 'b';
    return { ...(on && { on }), c: back ? c.reverse() : c, ...(m && { m: [...m] }), ...(back && { back: 1 }) };
  });
  if (o.sign) for (const r of strips) { const m = o.sign[r.on === 'a' ? 'b' : 'a']; if (m) r.m = [m]; }
  const sym = mix(names.slice(0, o.stones || o.n), rnd); for (const v of [o.gap && WILD, o.moon && MOON]) if (v) sym.splice(1 + Math.floor(rnd() * (sym.length - 1)), 0, v);
  const swap = o.swap?.map(e => [...e].map(put)), back = o.back && sym.map(v => names[+o.back[names.indexOf(v)]]); if (back) sym[sym.indexOf(names.at(-1))] = EYE;
  const of = c => (back || sym).indexOf(names[+c]);
  if (o.feet) {
    const st = { sym, L: o.L, feet: o.feet, strips }, sol = o.sol.map(t => { const [w, at] = t.split('@'); return { w: [...w].map(c => of(c) + 1), at: at ? at.split(' ').map(c => head(st) + 2 * c) : [] }; }); return { ...st, sol };
  }
  const sol = [...o.sol].map(c => c === 'J' ? sym.indexOf(WILD) + 1 : c === 'E' ? 13 : of(c) >= 0 ? of(c) + 1 : of(o.swap.find(e => e[1] === c)[0]) + 1 + NIGHT),
    step = sol.slice(1).map((v, i) => Math.abs(v - sol[i]) % NIGHT);
  if (step.filter(d => d === 1 || d === sym.length - 1).length > (sol.length > 3 ? sol.length / 2 : 0)) return null;             // となりへ歩くだけの答えにならないように
  if (o.moon) sol.unshift(sym.indexOf(MOON) + 1);
  return { sym, L: o.L, ...((o.wrap || o.loop) && { ring: 1 }), ...(o.loop && { loop: 1 }), strips, sol,
    ...(o.part && { part: 1 }), ...(back && { back }), ...(o.moon && { moon: 1 }),
    ...(swap && { swap, ...(o.rest == null ? { lamp: of(o.lamp) } : { rest: o.rest }) }), ...(o.eye && { eye: 1 }), ...(o.shine != null && { shine: o.shine }),
    ...(o.sign && { sign: o.sign }), ...(o.plate && { plate: 1 }) };
}

// ── 別の解き手 ──
function check(id, s, st) {
  if (st.feet) return checkFeet(id, s, st);
  const o = spec[id][s], t = truth(st), less = st.strips.map(() => []), l = fits(st, '', less), n = kinds(st, l), hid = less.map(l => kinds(st, l)),
    was = kinds(st, old(id, s, st)), values = { 答え: n, かくすと: hid.join(' '), 前の考えだけ: was };
  let ok = n === 1 && l.includes(t) && Math.min(...hid) > 1 && (o.many ? was > 0 && was * (o.近道 || 1) >= 1 : was === 0);
  if (lights(st, st.sol, st.shine).some((v, i) => v === (isLie(st.strips[i]) !== !!st.moon))) ok = false;
  const need = (name, v, good) => { values[name] = v; ok &&= good; };
  if (st.moon) { const l = st.strips.map(r => fits({ ...st, strips: [r] }, 'straight')), pair = l.flatMap((a, i) => l.slice(i + 1).filter(b => !a.some(t => b.includes(t))));
    need('いっしょには守れない 2 枚', pair.length, pair.length > 0); } else if (st.part) { const n = fits(st, 'blind').length, l = fits({ ...st, strips: st.strips.filter(r => !r.m) }, 'plain').length;
    need('合図の石を、うそに数えない', n, s < 2 || n > 9); need('石なしで、本当の帯だけ', l, s === 1 ? !l : l > 0); }
  if (o.old === 'moon') need('全部光る並び', fits(st, 'moon').length, !fits(st, 'moon').includes(t));
  if (st.sign) need('どちらも本当', fits(st, 'moon').length, !fits(st, 'moon').length);
  if (st.loop) need('輪の大きさ', st.sol.length, true);
  if (st.back) { const l = old(id, s, st).map(t => st.strips.filter(r => reader(r, st, '')(t)).length); need('見たままさわると、光る帯', l.join(' '), !Math.max(...l)); }
  return { ok, values };
}
const lights = (st, codes, lit) => { const seq = rowOf(st, codes); return st.strips.map((r, i) => found(reading(r, st, i === lit), seq, st.ring)); };
// 2 人用：片方の板だけを見た時に、残る並びの数
const half = (st, key) => { const l = st.strips.filter(r => r.on === key); return l.length ? fits({ ...st, strips: l }).length : null; };

// ── 解く（view に見える物だけを使う）──
const CELL = { 四角: H, 続く: G, 棒: B }, now = p => p.st[p.v[0]], touch = (a, p, i) => { const at = stoneAt(p, now(p), i); a.go(at, i < 12 ? 1.4 : 0.8);
  a.me.ry = Math.atan2(at.x - a.me.x, at.z - a.me.z); return a.act('さわる'); },
  code = c => CELL[c] ?? NAMES.indexOf(c);
const hold = (a, p) => {                                                                // 石と灯りが同じほうにある時は、灯りの向こうがわへ回る
  const { lamp } = a.q.view(p), d = near(p, lamp) || 1; if (lamp.mine) return; a.go(lamp, 0.6);
  const face = () => { a.me.ry = Math.atan2(lamp.x - a.me.x, lamp.z - a.me.z); return a.q.aim(a.me)?.label === '灯りを持つ'; };
  if (!face()) { a.go({ x: lamp.x + (lamp.x - p.x) / d * 0.9, z: lamp.z + (lamp.z - p.z) / d * 0.9 }, 0.3); face(); } a.act('灯りを持つ');
}, drop = (a, p, at) => { a.go(at, 0.25);
  a.me.ry = Math.PI / 2; a.back('おく'); };
// see(key)：見る石に立った人に見える物／gaze()：見る石にさわる（1 人なら、近いほうへ歩く）
function solve(a, p, see = key => a.eye(p, key), gaze = () => touch(a, p, near(p.eyes[0], a.me) < near(p.eyes[1], a.me) ? 12 : 13)) {
  const { q } = a, st = now(p), v0 = q.view(p); if (v0.row) { walkOver(a, p, v0); return; } const eyes = p.eyes || [], { at, dish } = layout(p, st); let strips, swap = null;
  if (eyes.length) {
    const got = eyes.map(e => see(e.key)); strips = got.flatMap(v => v.strips);
    got.forEach((v, i) => { const m = v.boards[0].mark; if (m) for (const r of strips) if (r.on !== eyes[i].key) r.marks = [m]; });   // 板の印は、相手の板の帯に
  } else strips = v0.strips;
  let sym = v0.stones.map(t => NAMES.indexOf(t.name));
  if (v0.lamp) {                                                                      // 灯りを持って輪を 1 周し、灯りをどけて、両方の顔を見る
    hold(a, p); const lit = st.sym.map((_, i) => { a.go(place(p, st, i), 1.4); return NAMES.indexOf(q.view(p).stones[i].name); }); drop(a, p, dish[st.L >> 1]);
    const v = q.view(p); ({ strips } = v);
    sym = v.stones.map(t => NAMES.indexOf(t.name)); swap = sym.flatMap((v, i) => v === lit[i] ? [] : [[v, lit[i]]]);
  }
  const more = strips.flatMap(r => r.cells.map(c => NAMES.indexOf(c))),
    read = { L: v0.L, ring: v0.ring, loop: v0.loop, part: v0.stones.some(t => t.name === '合図'), swap, eye: !!v0.gaze, moon: v0.stones.some(t => t.name === '丸月'),
      sym: [...new Set([...sym, ...more])].filter(i => i >= 0),
    strips: strips.map(r => ({ on: r.on, c: r.cells.map(code), m: r.marks.map(m => m[1]), ...(r.chip && { back: 1 }) })) };
  const [t] = fits(read); if (!t) throw new Error('帯の読み方が分からない'); const [seq, on] = t.split('@'); if (v0.stones[0].back) sym = outside(a, p, see);
  if (read.moon) touch(a, p, v0.stones.findIndex(x => x.name === '丸月'));
  for (const c of [...seq, ...(v0.loop ? seq[0] : '')]) {
    if (c === 'J') { touch(a, p, v0.stones.findIndex(x => x.name === '合図')); continue; } const i = sym.indexOf(+c);
    if (i < 0 && v0.gaze && +c === EYE) { gaze(); continue; }
    if (i >= 0 && !swap) { touch(a, p, i); continue; }
    const j = i >= 0 ? i : sym.indexOf(flip(read, +c)); if (i < 0) hold(a, p); else if (q.view(p).lamp.mine) drop(a, p, dish[st.L >> 1]); touch(a, p, j);
  }
  if (swap && on >= 0) { hold(a, p); drop(a, p, at[strips[on].i]); }
}
// へる皿の段：帯から書き方を決めて、書いて、立つ所へ歩く
function walkOver(a, p, v) {
  const names = v.stones.map(t => NAMES.indexOf(t.name)), s = p.v[0], st = now(p), read = { L: v.L, sym: names, strips: v.strips.map(r => ({ c: r.cells.map(code) })) };
  for (const e of plan(read)) { for (const c of e.w) touch(a, p, names.indexOf(c)); for (const c of e.at) if (!a.q.over(p) && p.v[0] === s) { a.go(standAt(p, st, head(st) + 2 * c), 0.2); a.wait(0.7); } } if (!a.q.over(p)) a.wait(0.3);
}
// 石の外がわの記号：順にさわって、見る石の板にならぶ皿を見る
function outside(a, p, see) {
  const n = now(p).sym.length, { L } = now(p), out = [];
  for (let i = 0; i < n; i += L) { for (let j = i; j < Math.min(n, i + L); j++) touch(a, p, j); out.push(...see('b').boards[0].row.map(c => NAMES.indexOf(c))); }
  while (a.q.view(p).picks.length % L) { a.go(p, 3); a.back('もどす'); } return out;
}
// 2 人で：b が見る石 b に立ったまま、見えた物を a に伝える
const duo = (a, b, p) => solve(a, p, key => {
  if (key === 'a') return a.eye(p, key); if (b.idle) b.send([{ to: p.eyes[1], stop: 0.8 }]); while (!b.idle) a.tick(); a.wait(0.6); return b.q.view(b.p(p.id));
}, () => { a.wait(0.6); b.send([{ to: p.eyes[1], stop: 0.8, label: 'さわる' }]); while (!b.idle) a.tick(); a.wait(0.6); });   // 目には、b がさわる（前の 1 手が、b にとどいてから）

// ── 考えないボット ──
const SEC = 1.2, walk = st => st.strips.some(r => r.on) ? 16 : 0;          // 2 人用は、光を見に行く秒
const faces = st => st.sym.flatMap((v, i) => [...(v >= 0 || (v === WILD && st.part) ? [i + 1] : []), ...(flip(st, v) !== v ? [i + 1 + NIGHT] : [])]).concat(st.eye ? [13] : []),
  places = st => st.shine != null ? st.strips.length + 1 : st.moon ? 2 : 1;
const dumb = {
  // でたらめに、皿がうまる（輪がとじる）までさわる。当たる率から、かかる回数を引く
  でたらめ: (st, rnd) => {
    if (st.feet) {                                                                      // 石をでたらめにさわり、皿がうまるたびに、列の上のどこか 1 か所に立ってみる人
      const at = walks(st), n = st.sym.length; let r = '', l = st.strips.map(() => 0), k = 0, sec = 0; const lit = on => { l = l.map((v, i) => on >> i & 1 ? FIRE : v); };
      while (!l.every(Boolean) && k < 40000) { r = (r.length === st.L ? '' : r) + st.sym[Math.floor(rnd() * n)]; l = l.map(v => Math.max(0, v - 1)); const e = at(r); lit(e.none); k++; sec += SEC; if (r.length === st.L) { lit(e.at[Math.floor(rnd() * e.at.length)][1]); sec += 3; } }
      return { win: l.every(Boolean), ops: k, sec };
    }
    const n = faces(st).length, starts = !st.ring ? 1 : st.sol.filter(v => st.sol.filter(x => x === v).length === 1).length,
      len = st.sol.length + (st.loop ? 1 : 0) - (st.moon ? 1 : 0);
    const k = Math.ceil(Math.log(1 - rnd()) / Math.log(1 - starts / n ** len / places(st))); return { win: true, ops: k * len, sec: k * len * SEC };
  },
  近道: (st, rnd, id, s) => { if (st.feet) return { win: false, ops: st.L, sec: st.L * SEC }; const l = old(id, s, st), t = l[Math.floor(rnd() * l.length)];
    return { win: !!t && first(st, t) === first(st, truth(st)), ops: st.L, sec: st.L * SEC }; },   // へる皿の段：前の考えでは 0 通り（checkFeet が確かめる）
  // 帯は読まずに、合っている帯の数がふえるように、1 つずつ入れかえる（行きづまったら、はじめから）
  光だけ: (st, rnd) => {
    if (st.feet) {                                                                      // 答えと同じ手数の書き方を、火のついた帯の数がふえるように、1 つずつ入れかえる。書くたびに、列の上のどこか 1 か所に立つ
      const at = walks(st), T = st.sol.reduce((n, e) => n + e.w.length, 0), any = () => ({ v: st.sym[Math.floor(rnd() * st.sym.length)], c: Math.floor(rnd() * 9) }), fresh = () => Array.from({ length: T }, any);
      const score = t => { let r = '', l = st.strips.map(() => 0); for (const { v, c } of t) { r = (r.length === st.L ? '' : r) + v; const e = at(r), on = e.none | (r.length === st.L && e.at[c]?.[1]); l = l.map((v, i) => on >> i & 1 ? FIRE : Math.max(0, v - 1)); } return l.filter(Boolean).length; };
      let t = fresh(), g = score(t), k = 1, dull = 0; while (g < st.strips.length && k < 4000) { const u = [...t]; u[Math.floor(rnd() * T)] = any(); const e = score(u); k++; dull = e > g ? 0 : dull + 1; if (e >= g) { t = u; g = e; } if (dull > 60) { t = fresh(); g = score(t); dull = 0; k++; } }
      return { win: g === st.strips.length, ops: k * T, sec: k * (T * SEC + 3 * st.sol.length) };
    }
    const codes = faces(st), any = () => codes[Math.floor(rnd() * codes.length)], lamp = () => Math.floor(rnd() * places(st)) - 1, free = st.loop, [least, most] = [2, 7],
      fresh = () => ({ c: Array.from({ length: free ? least + Math.floor(rnd() * (most - least)) : st.L }, any), j: lamp() });
    const good = ({ c, j }) => c.filter(v => st.sym[v % NIGHT - 1] < 0).length > 1 ? -1 : lights(st, c,
      st.shine == null ? -1 : j).filter((v, i) => v !== (isLie(st.strips[i]) !== (!!st.moon && j < 0))).length; let t = fresh(), g = good(t), k = 1, dull = 0;   // 月の石は、−1 ならさわる
    while (g < st.strips.length && k < 4000) {
      const n = { c: [...t.c], j: t.j }, i = Math.floor(rnd() * n.c.length), way = rnd(); if ((st.shine != null || st.moon) && way < 0.2) n.j = lamp();
      else if (free && way < 0.2 && n.c.length < most) n.c.splice(i, 0, any()); else if (free && way < 0.4 && n.c.length > least) n.c.splice(i, 1);
      else n.c[i] = any();
      const e = good(n); k++; dull = e > g ? 0 : dull + 1; if (e >= g) { t = n; g = e; } if (dull > 60) { t = fresh(); g = good(t); dull = 0; k++; }
    }
    return { win: g === st.strips.length, ops: k * st.L, sec: k * (t.c.length * SEC + walk(st)) };
  },
};

// ── 文字での見え方 ──
const WAY = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'], SHOW = { 四角: '□', 続く: '…', 棒: '｜', 人: '足' }, FLAME = n => '●'.repeat(n) + '○'.repeat(FIRE - n);
const stone = t => t.name === '丸月' ? '丸い月の石' : t.name + 'の石', 
  band = l => `[${l.map(c => SHOW[c] || c).join('')}]`, row = (r, cells = r.cells) => r.marks.map(m => `（丸でかこんだ${m[1]}）`).join('') + band(cells), eye = k => `見る石 ${k === 'a' ? 1 : 2}`;
const legend = l => [l.includes('四角') && '□ 四角', l.includes('続く') && '… 点が 3 つ', l.includes('棒') && '｜ 太い棒'].filter(Boolean).join('　'),
  state = (v, r) => (r.burn != null ? `　火 ${FLAME(r.burn)}${r.lit ? '　ふちが光っている' : ''}` : v.full ? r.lit ? '　光っている' : '　暗い' : '') + (v.bad.includes(r.i) ? '（ゆれている）' : '');
const dishes = (v, back, row = v.picks) => { const l = Array.from({ length: v.L }, (_, i) => row[i] || '＿'); return (back ? l.reverse() : l).join(' '); },
  lane = v => `まん中に、皿が ${v.L} 枚。1 本のみぞの上に、よこ 1 列（左はしの皿だけ、ふちが二重）${v.full && !v.done ? '。次の石にさわると、皿は空になって、また 1 枚めから' : ''}：\n   ${[...'ABCDEFGHIJKL'].slice(0, v.row.length).join(' ')}\n1  ${v.row.map((c, i) => c === null ? '×' : SHOW[c] || c || (i % 2 ? '○' : '・')).join(' ')}\n○ 皿　・ みぞ${v.row.includes(null) ? '　× 皿のはずれた、丸いあと' : ''}${v.feet.length ? '　足 くつの足あと（あなたの足もとで光っている）' : ''}`;
function text(v, key) {
  if (key != null) {
    const slab = /\d/.test(key), l = v.strips.filter(r => r.on === (slab ? '' : key)), b = v.boards?.find(e => e.on === key),
      note = legend(l.flatMap(r => r.cells));
    if (slab && v.tally) return `${'○'.repeat(v.tally[+key])}
丸が ${v.tally[+key]} つ、よこ 1 列に、ほってある`; if (!l.length) return ''; if (slab) return ['床にあるのと同じ帯が、ほってある：', ...l.map(r => `  ${row(r, r.slab)}`), note && `絵：${note}`].filter(Boolean).join('\n');
    return [b.mark && `板の上のはし：2 人の印と、丸でかこんだ${b.mark[1]}`,
      ...l.map(r => `  ${row(r)}${r.chip != null ? `　1 枚の板に、大きくほってある。${r.chip ? '右' : '左'}上のかどが、欠けている` : ''}${state(v, r)}`), note && `絵：${note}`,
      `下のはし：ならんだ皿の絵。${b.flip ? '右' : '左'}はしの皿だけ、ふちが二重：${dishes(v, b.flip, b.row)}`].filter(Boolean).join('\n');
  }
  const floor = v.strips.filter(r => !r.on), { lamp } = v, name = new Map(floor.map((r, i) => [r.i, `帯 ${i + 1}`]));
  const pile = v.left ? `。わきに、皿が ${v.left} 枚、重ねてある` : '。重ねてあった皿は、もうない', again = v.full && !v.done ? '。次の石にさわると、皿は空になって、また 1 枚めから' : '';
  const plates = v.row ? lane(v) : !v.loop ? `まん中の皿 ${v.L} 枚（${v.ring ? '輪の形にならんでいる' : 'よこ 1 列。左はしの皿だけ、ふちが二重'}）：${dishes(v)}${again}` : !v.picks.length ? `たき火のまわりに、丸いみぞがある。皿は、まだ 1 枚も出ていない${pile}`
    : v.shut ? `みぞの皿 ${v.picks.length} 枚が、輪になって、とじた：${v.picks.join(' → ')} →（はじめへ）${again}` : `みぞに出た皿 ${v.picks.length} 枚（さいごの皿とはじめの皿の間が、切れている）：${v.picks.join(' → ')}${pile}${again}`;
  return [
    '輪に立つ石（北から時計まわり）：' + v.stones.map(t => `${t.name ? stone(t) : '石のない、丸いくぼみ'}（${WAY[t.way]}${t.glow ? '・青い光の中' : ''}${t.other ? `・${t.glow ? '光の外' : '青い光の中'}では ${t.other}` : ''}${t.out ? `・外がわの面は ${t.back}` : ''}${t.n ? `・${t.n > 1 ? t.n + ' 回 ' : ''}光っている` : ''}${t.spent ? '・暗くなった' : ''}）`).join('・'),
    v.stones.some(t => t.name === '合図') && '合図の石は、すきとおっていて、中の記号がつぎつぎに変わっている', plates,
    v.head != null && `皿の列の左どなりに、四角い黒い板：${v.head ? '丸でかこんだ月が、光っている' : '何もほっていない'}`,
    lamp && `青い灯り：${lamp.mine ? '手に持っている' : lamp.held ? '仲間が持っている' : lamp.on >= 0 ? `${name.get(lamp.on)} の上に置いてある` : lamp.by >= 0 ? `${stone(v.stones[lamp.by])}のすぐそばに置いてある` : '床に置いてある'}`,
    floor.length && `床にある帯${v.row ? '' : '（まわりの石板は、どれも、この帯の写し）'}：`, ...floor.map(r => `  ${name.get(r.i)}　${row(r)}${r.glow ? '　青い光の中' : ''}${r.other ? `　（${r.glow ? '光の外' : '青い光の中'}では ${band(r.other)}）` : ''}${state(v, r)}`),
    legend(floor.flatMap(r => r.cells)) && `絵：${legend(floor.flatMap(r => r.cells))}`,
    v.fires && '見る石 1 と見る石 2 は、丸でかこんだ目がほってある、平たい石。その前に、大きな板が立っている',
    ...(v.fires || []).map(f => `${eye(f.on)} の板の上に、小さな火皿が ${f.of} つ。${f.n ? `${f.n} つに火がともっている` : 'どれにも火はない'}`)
  ].filter(Boolean).join('\n');
}
function acts(v) {
  const l = v.stones.flatMap((t, i) => t.name && !t.spent ? [{ name: stone(t) + 'にさわる', act: (a, p) => touch(a, p, i) }] : []);
  l.push({ name: '皿の所へ行く', act: (a, p) => { a.go(layout(p, now(p)).dish[v.ring || v.row ? 0 : v.L >> 1], v.row ? 0.2 : 1); } });
  if (!v.lamp || (v.lamp.held && !v.lamp.mine)) return l;
  if (!v.lamp.mine) return [...l, { name: '灯りを持つ', act: hold }]; let n = 0;
  const put = (name, at) => ({ name: `灯りを、${name}に置く`, act: (a, p) => drop(a, p, at(p, now(p))) });
  return [...l, ...v.strips.map(r => put(`帯 ${++n} の上`, (p, st) => layout(p, st).at[r.i])),
    ...v.stones.map((t, i) => put(stone(t) + 'のそば', (p, st) => place(p, st, i, far(p) + 1.5))), put('皿の所', (p, st) => layout(p, st).dish[st.L >> 1])];
}

// へる皿の段の、皿の列：皿の置き場と、その間を 1 マスずつ
const grid = v => v.row && { w: v.row.length, h: 1, s: STRIDE / 2 };

export default { spec, make, check, solve, duo, dumb, half, text, acts, grid };
export { fits, truth, old };
