/* もふもふ冒険 2：地域の言葉（word）の盤を作る・確かめる・解く。口の説明は tools/adv2/README.md
   盤は 7 つだけで、言葉も決まっているので、下の表に書く（make は、それを盤のファイルへ写すだけ）。大事なのは check：
   ・段ごとに、石が開く並びの全部が、思ったとおりの物だけ（ふつうは 1 つ。森①は、裏返しと 2 つ）
   ・前の段の読み方のままでは、開かない
   石の読み方は、k の said・CHANGE などを使わず、ここに別に書いてある（文字の列と、正規表現） */
import { GLYPHS, stoneAt, toolAt, gapAt, wordOf } from '../../apps/gallery/adventure2-k-word.js';
import { LIST } from '../../apps/gallery/adventure2-list.js';

const G = GLYPHS.join(''), ANY = `[${G}]`;
/* 帯：その地域の謎の番号順／段：k-word.js の頭と同じ（use・moon は、帯の文字で書く。rear は、石の裏の帯。盤では、use のうしろに続けて、behind が、その番。through の段では、表の n 枚めの真うしろの順に書く）。need：地域の謎をこの数だけ解くと、のこりの帯も、石の上で読める */
const T = {
  64: { need: 7, 帯: '月…渦 滴□□渦 波…月 渦…目 滴□渦 渦□｜ 渦…月 滴月 月□□波 渦□月 渦□滴', 段: [
    { ask: 1, has: '月波渦目滴', use: '波…月 渦…目 滴□渦 滴月 月□□波', moon: '波…月 渦…目 月□□波', to: '目滴月渦波' }, { use: '月…渦 滴□□渦 波…月 渦…目 滴□渦 渦□｜ 渦…月 滴月 月□□波', loose: 3, to: '波滴月渦目' },
    { use: '滴□渦 渦…月 月□□波', rear: '月…渦 滴□□渦 波…月', loose: 1, to: '渦月目滴波' }, { use: '渦…目 渦…月 月□□波 月…渦', rear: '月□□波 渦□月 渦□滴 波…月', loose: 2, through: 1 }
  ] },
  65: { need: 7, 帯: '魚□木 ｜渦□星 滴□｜ 波｜□魚 ｜木波 波｜波 波□□月 ｜□□｜渦 魚波 ｜□木星 波□木', 段: [
    { use: '魚□木 滴□｜ ｜木波 波□□月 魚波', flip: 1, to: '木波魚滴月' }, { use: '｜渦□星 波｜□魚 ｜□木星 波｜波 魚□木', water: 5, to: '渦木星魚波' }, { use: '滴□｜ 波｜波 ｜□□｜渦 波□木 波｜□魚', water: 3 }
  ] },
  66: { need: 6, 帯: '波…星 滴□□山 目｜ 渦□□｜ 魚…星 星□□木 波山 目星 波□□□｜ 山木', 段: [
    { use: '波…星 目｜ 波山 魚…星 波□□□｜', ice: '月魚', tools: '山', way: '滴(山)(山)波山星目', to: '魚波山星目' },
    { use: '滴□□山 渦□□｜ 星□□木 山木', ice: '渦山', tools: '山波', way: '波魚(山)(波)星滴(山)(波)木', to: '滴星渦山木' },
    { use: '目星 渦□□｜ 波…星 魚…星 波□□□｜', ice: '魚波目', tools: '山波', cap: 2, way: '山渦渦(山)(波)月(山)(波)星(山)' }
  ] },
  67: { need: 3, 帯: '渦…山 木月 魚渦 木…月…渦', 段: [
    { use: '渦…山 木…月…渦', feed: '木魚山月渦', bag: '波渦', sol: [0, 0, 1, 0, 2] }, { at: [4, 5, 3, 5], feed: '魚山渦月木', bag: '波波渦', sol: [0, 1, 2, 0, 1] }, { both: 1, use: '魚渦', feed: '山木魚月渦', bag: '波波渦渦渦', sol: [1, 2, 1, 2, 2] }
  ] },
  68: { need: 4, 帯: '木波 ｜山□滴木 山…波 星滴□波 ｜山星□木 星滴', 段: [{ back: ['渦'], to: '波山星滴木' }, { back: [0], to: '波木滴星山' }, { back: [1, 3] }] },
  69: { need: 6, 帯: '木｜魚 木□｜□月 月｜□｜□□ 渦□｜□渦 渦｜□□魚 ｜□｜□月｜木 山｜□□｜月 □□｜渦□｜山 山月□｜木', 段: [
    { has: '山渦月木魚', use: '木□｜□月 渦｜□□魚 山月□｜木', cut: [3, 5], tour: [[0, 1]], to: '山月魚木渦' }, { use: '渦□｜□渦 木｜魚 山｜□□｜月', cut: [3, 5], tour: [[0], [1]], to: '魚渦木月山' },
    { use: '月｜□｜□□ ｜□｜□月｜木 □□｜渦□｜山', cut: [1, 3, 5], tour: [[0, 1, 2, 1]] }
  ] },
  70: { need: 6, 帯: '木□□□渦 魚木 波魚 木□木 渦□○木 木○目 波□□目 目渦 魚□波', 段: [
    { use: '木□□□渦 波魚 渦□○木 波□□目 魚□波', rows: ['', ''], marks: '木', at: 1, to: '木魚目波渦' }, { use: '木□木', rows: ['渦渦波木魚', '目渦波木魚', '', ''], marks: '山山渦', at: 3, to: '渦波木魚木' },
    { use: '波魚 目渦', rows: ['', '', '渦魚渦目木'], marks: '波山', at: 0, to: '木目渦魚波' }, { use: '木○目 魚木', rows: ['', '', '木波魚渦目', '目渦魚波木'], marks: '木渦波木', at: 0 }
  ] },
};
export const spec = Object.fromEntries(Object.entries(T).map(([id, t]) => [id, t.段]));

const make = (rnd, st, p, s) => {
  const l = T[p.id].帯.split(' '), ids = LIST.filter(o => o.area === p.area && o.id < 60).map(o => o.id), used = usedOf(st) || l, at = (t, from) => from.indexOf(t); if (l.length !== ids.length || used.some(t => !l.includes(t))) return null;
  const { rear, ...rest } = st, front = used.length - (rear ? rear.split(' ').length : 0);
  return { ...(s ? {} : { ribbons: Object.fromEntries(ids.map((id, i) => [id, l[i]])), need: T[p.id].need }), ...rest, ...(st.use && { use: used.map(t => at(t, l)) }), ...(st.moon && { moon: st.moon.split(' ').map(t => at(t, used)) }), ...(rear && { behind: used.flatMap((_, i) => i < front ? [] : [i]) }) };
};
const usedOf = st => st.use && [st.use, st.rear].filter(Boolean).join(' ').split(' ');  // この段ではまる帯：表、裏の順

// ── 石の読み方 ──（字の列は、つないだ文字で持つ）
const pick = (...n) => s => n.map(i => s[i]).join(''), rev = s => [...s].reverse().join(''), ACT = {
  波: rev, 渦: s => s.slice(1) + s[0], 魚: s => s.length < 2 ? s : s.at(-1) + s.slice(1, -1) + s[0], 山: s => G[(G.indexOf(s[0]) + 1) % 9] + s.slice(1),
  木: s => [...s].filter((_, i) => i % 2 === 0).join('') + [...s].filter((_, i) => i % 2).join(''),
}, BACK = { 波: rev, 渦: s => s.at(-1) + s.slice(0, -1), 魚: ACT.魚, 山: s => G[(G.indexOf(s[0]) + 8) % 9] + s.slice(1), 木: pick(0, 3, 1, 4, 2) };   // BACK：5 字の列を、1 つ前にもどす
const ALL = Array.from({ length: 9 ** 5 }, (_, n) => { let s = ''; for (let i = 0; i < 5; i++) { s += G[n % 9]; n = Math.floor(n / 9); } return s; });
const mix = s => s.length < 2 ? [s] : [...s].flatMap((c, i) => mix(s.slice(0, i) + s.slice(i + 1)).map(t => c + t)), line = s => `｜${s}｜`;
const form = t => new RegExp(t.replace(/□/g, ANY).replace(/…/g, '.*'));                 // 帯の文字（'｜□…'）を、正規表現に
const out = (st, s) => st.back.map(b => typeof b === 'number' ? s[b] : b).reduce((s, c) => ACT[c]?.(s) ?? s, s);   // 谷：入れた列 → 返ってくる列
const heaps = (s, cut) => cut.map((c, i) => s.slice(cut[i - 1] || 0, c) + '｜'), tours = (s, cut, tour) => tour.map(t => t.map(g => heaps(s, cut)[g]).join('').repeat(5));   // 丘：棒で切った、かたまり
const rowsOf = (st, s) => { const at = st.at, r = st.rows.map(x => x); r[at] = s; if (at + 1 < r.length) r[at + 1] ||= ACT[st.marks[at]](s); if (at) r[at - 1] ||= BACK[st.marks[at - 1]](s); return r; };   // 岬：読めないのは、くぼみのとなりだけ
// くぼみの列 s → 石の読む文（いくつかある時は、／でつなぐ）
const texts = (st, s) => st.back ? line(out(st, s)) : st.cut ? tours(s, st.cut, st.tour).join('／')
  : st.water ? [s.slice(0, st.water), rev(s.slice(st.water))].filter(Boolean).map(a => `｜${a}｜${rev(a)}｜`).join('／')
    : st.rows ? rolled(st, rowsOf(st, s)) : line(s);
function rolled(st, rows) { const t = rows.join('○'); return st.marks.length === st.rows.length ? `○${t}○${t}○` : line(t); }
// 帯 l のそれぞれが、文 x に出てくるか（ビット）。flip は、裏返しでもよい
const reader = (l, flip) => { const f = l.map(t => flip ? [form(t), form(rev(t))] : [form(t)]); return x => f.reduce((v, r, k) => r.some(r => r.test(x)) ? v | 1 << k : v, 0); };
const back2 = (v, half) => (v & (1 << half) - 1) === v >> half;                         // 浜④：背中合わせの 2 枚が、どれも、いっしょに本当か、いっしょにうそ
const count = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };
/* 山：印の置き方の全部 → 残る列。gaps は、丸 5 つの印（なければ ''） */
const dive = (st, g) => read({ feed: rev(st.feed) }, [g[3], g[2], g[1], g[0], '']);      // 山③：右から読む。通る丸は、字と字のあいだの物だけ
const read = (st, gaps, n = 5) => [...st.feed].slice(0, n).reduce((s, c, i) => gaps[i] ? ACT[gaps[i]](s + c) : s + c, '');
function ways(st, i = 0, bag = [...st.bag], gaps = []) {
  if (i === 5) return [gaps];
  return [ways(st, i + 1, bag, [...gaps, '']), ...[...new Set(bag)].map(m => { const l = [...bag]; l.splice(l.indexOf(m), 1); return ways(st, i + 1, l, [...gaps, m]); })].flat();
}
// 湖：いちばん少ない回数でできる道すじ（なければ null）。丸い波は cap 回まで
function brew(st, to) {
  const seen = new Set(['0']), acts = [...G].filter(c => !st.ice.includes(c)).concat([...st.tools].map(m => `(${m})`)); let l = [['', 0, []]];
  while (l.length) {
    const next = []; for (const [s, n, way] of l) for (const a of acts) {
      const t = a[1] ? s && ACT[a[1]](s) : s.length < 5 ? s + a : s, m = n + (st.cap && a === '(波)' ? 1 : 0); if (m > (st.cap || 0) || seen.has(t + m)) continue; if (t === to) return [...way, a]; seen.add(t + m); next.push([t, m, [...way, a]]);
    } l = next;
  } return null;
}
const along = way => way.match(/\(.\)|./g).reduce((s, c) => c[1] ? ACT[c[1]](s) : s + c, '');

function check(id, s, st) {
  const board = T[id].段, all = T[id].帯.split(' '), l = usedOf(board[s]) || all, n = l.length, every = (1 << n) - 1, to = st.to || wordOf(id - 64).join(''), before = s ? board[s - 1] : {}, values = { 帯: n };
  const lies = st.moon ? st.moon.reduce((v, k) => v | 1 << k, 0) : 0, words = board[0].has ? mix(board[0].has) : ALL, sees = reader(l, st.flip), most = (st, flip, w = words) => Math.max(...w.map(x => count(reader(l, flip)(texts(st, x)))));
  const rear = (st.behind || []).reduce((v, k) => v | 1 << k, 0), look = w => (sees(line(w)) & ~rear) | (sees(line(rev(w))) & rear);   // 浜③④：裏の帯は、裏から見た（逆の）文の事
  const half = n / 2;
  const got = st.feed ? null : words.map(w => rear ? look(w) : sees(texts(st, w))), good = f => words.filter((w, i) => f(got[i], w)), done = ok => ({ ok: !!ok && (s || used(id)), values });
  // 1 枚の帯が、まだ字のない板の時に、のこる並び（その板の灯りは見ない）
  const lost = (f, right) => { values.帯が_1_枚ない時に残る並び = Math.max(...l.map((_, k) => good((v, w) => f(v | 1 << k, w) || f(v & ~(1 << k), w)).length)) + (right > 1 ? `（全部あれば ${right}）` : ''); };
  if (st.feed) {
    const all = ways(st), test = (g, row) => l.every((t, i) => form(t).test(line(read(st, g, row ? st.at[i] : 5)))) && (!st.both || read(st, g) === dive(st, g)), good = all.filter(g => test(g, st.at)), bag = [...new Set(st.bag)], sol = st.sol.map(v => bag[v - 1] || '');
    values.置き方 = all.length; values.答え = good.length; values.残る列 = read(st, good[0]); if (st.at) values.とちゅうの帯だけ = all.filter(g => l.every((t, i) => st.at[i] === 5 || form(t).test(line(read(st, g, st.at[i]))))).length;
    if (st.both) {                                                                    // 左はしの字は、右から読むと最後で、そのあとに丸がない → 登りも、その字で終わる。それと帯だけで、5・4・3 番めの丸は 1 つずつ決まる。1・2 番めは、下りを見ないと決まらない
      const same = all.filter(g => read(st, g) === dive(st, g)), rise = all.filter(g => read(st, g).endsWith(st.feed[0]) && l.every(t => form(t).test(line(read(st, g))))); values.左右で同じ文になる置き方 = same.length; values.登りだけで残る置き方 = rise.length;
      values.登りだけで残る丸ごとの印 = [0, 1, 2, 3, 4].map(i => new Set(rise.map(g => g[i])).size).join('・'); if (same.length < 4 || !/^[23]・2・1・1・1$/.test(values.登りだけで残る丸ごとの印)) return done(false);
    }
    if (st.at) values.最後の列の帯だけ = all.filter(g => l.every((t, i) => st.at[i] < 5 || form(t).test(line(read(st, g))))).length;
    return done(good.length === 1 && good[0].join() === sol.join() && !test(all[0], st.at) && (!st.at || !test(sol)) && (s < 2 || values.残る列 === to));
  }
  if (id === 64) {
    const f = st.through ? v => back2(v, half) && n - count(v) === 2 * st.loose : st.loose ? v => n - count(v) === st.loose : v => (v ^ lies) === every, g = good(f); values.答え = g.length; values.全部は本当でない = most({}) < n; lost(f, 1);
    if (rear) {                                                                       // 裏の帯も、表と同じに読むと、うその数が合う並びはない。表だけ・裏だけでは、決まらない
      const some = m => good(v => count(m & ~v) <= st.loose).length;
      values.表の読み方だと_うそは少なくとも = n - most({}); values.表の読み方で数の合う並び = words.filter(w => n - count(sees(line(w))) === st.loose).length; values.表の帯だけの候補 = some(every ^ rear); values.裏の帯だけの候補 = some(rear);
      if (st.through) {                                                               // ④：月 1 つに、うそ 1 枚（③の数え方）では、うそが多すぎる。月 1 つに、うそ 2 枚だと分かっても、どれとどれが背中合わせかを見ないと、決まらない。左右を取りちがえた組では、1 つもない
        const wrong = words.map(w => sees(line(w)) & ~rear | [0, 1, 2, 3].reduce((v, i) => v | (sees(line(rev(w))) >> half + (i + 2) % 4 & 1) << half + i, 0));
        values.うそは少なくとも = Math.min(...got.map(v => n - count(v))); values.場所を見ない時に残る並び = good(v => n - count(v) === 2 * st.loose).length; values.左右を取りちがえた組で合う並び = wrong.filter(f).length; values.本当の帯だけで残る並び = good(v => { const t = got[words.indexOf(to)]; return (v & t) === t; }).length;
        if (values.うそは少なくとも <= st.loose || values.場所を見ない時に残る並び < 8 || values.左右を取りちがえた組で合う並び || values.本当の帯だけで残る並び < 2) return done(false);
      }
      return done(g.join() === to && !values.表の読み方で数の合う並び && values.表の帯だけの候補 > 5 && values.裏の帯だけの候補 > 5);
    }
    if (st.moon) { values.光る帯だけの候補 = good(v => (v & (every ^ lies)) === (every ^ lies)).length; values.月の帯だけの候補 = good(v => !(v & lies)).length; }
    else { const sum = got.map(v => n - count(v)); values.暗い帯の数 = `${Math.min(...sum)}〜${Math.max(...sum)}`; }
    return done(g.join() === to && values.全部は本当でない && (!st.moon || (values.光る帯だけの候補 > 3 && values.月の帯だけの候補 > 5)));
  }
  const g = good(v => v === every); values.答え = g.length; lost(v => v === every, g.length);
  if (id === 65) { values.前の読み方で合う最大 = s ? most(before, !!before.flip) : most({}); return done(g.sort().join() === (s ? [to] : [to, rev(to)]).sort().join() && values.前の読み方で合う最大 < n); }
  if (id === 66) {
    const way = brew(st, to); values.最少の回数 = way?.length; if (!st.cap) values.前の段の石だけでは = brew({ tools: before.tools || '', ice: st.ice }, to) ? '×できる' : 'できない'; else values.波が_1_回少ないと = brew({ ...st, cap: st.cap - 1 }, to) ? '×できる' : 'できない';
    const ice = [...st.way.replace(/\(.\)/g, '')].some(c => st.ice.includes(c)), flips = st.way.split('(波)').length - 1;
    if (st.cap) values.前から_1_字ずつ作ると波は = 2 * [...to].slice(1).filter(c => st.ice.includes(c)).length;
    return done(g.join() === to && way && along(st.way) === to && !ice && !/できる$/.test(values.前の段の石だけでは) && (!st.cap || (flips === st.cap && values.波が_1_回少ないと === 'できない' && values.前から_1_字ずつ作ると波は > st.cap)));
  }
  if (id === 68) { values.返る列 = out(st, to); return done(g.join() === to && out(st, to) !== to && (!s || out(st, before.to) !== out(st, to))); }
  if (id === 69) {                                                                    // ほかの読み方（同じ字が 2 度あってもよい）では、どうならべても、全部は光らない
    const heap = w => heaps(w, st.cut).map(x => x.slice(0, -1)), OTHER = { まっすぐ: w => [line(heap(w).join('｜'))], 全部で_1_つの輪: w => tours(w, st.cut, [st.cut.map((_, i) => i)]), かたまりごとの輪: w => tours(w, st.cut, st.cut.map((_, i) => [i])), 行って_逆さにもどる: w => [[...heap(w), ...heap(w).slice(1, -1).reverse().map(rev), ''].join('｜').repeat(5)] };
    const now = [null, '全部で_1_つの輪', 'かたまりごとの輪'][s], bad = Object.entries(OTHER).filter(([k]) => ![['全部で_1_つの輪', '行って_逆さにもどる'], ['かたまりごとの輪'], []][s].includes(k));
    values.ほかの読み方で合う最大 = bad.map(([k, f]) => `${k} ${Math.max(...words.map(w => count(sees(f(w).join('／')))))}`).join('・');
    // ②：全部で 1 つの輪は、かたまりをくり返しても（1・1・2 や 1・2・2）合わない。③：かたまりをどんな順にたどるとしても（5 つまで）、合う列は 1 つだけ（2 番めと 3 番めを取りかえて読む、同じ文は数えない）
    const k = st.cut.length, orders = s ? Array.from({ length: 5 - s }, (_, i) => i + k).flatMap(L => Array.from({ length: k ** L }, (_, n) => Array.from({ length: L }, () => { const d = n % k; n = (n - d) / k; return d; }))).filter(t => new Set(t).size === k) : [];
    const twin = w => s > 1 ? heap(w)[0] + heap(w)[2] + heap(w)[1] : w, other = new Set(orders.filter(t => s > 1 || t.length < 4).flatMap(t => words.filter(w => sees(tours(w, st.cut, [t]).join('／')) === every && w !== to && w !== twin(to)))); if (s) values.ほかの順で合う列 = other.size;
    return done(g.join() === to && !other.size && !values.ほかの読み方で合う最大.includes(' ' + n) && (!s || values.ほかの読み方で合う最大.includes(now)));
  }
  // 岬：印でつながる並びだけが開く。①は、前と後が「並べかえ」なら何でもよいとしても、1 組に決まる。②からは、消えた印の全部の組（5 つの印から 2 つ）のうち、帯に合うのは 1 つだけ
  const M = Object.keys(ACT); if (!s) { values.文が_1_つなら合う最大 = most({}); values.並べかえなら何でもよい時の組 = pairs(l); return done(g.join() === to && values.文が_1_つなら合う最大 < n && values.並べかえなら何でもよい時の組 === 1); }
  const all_ = rowsOf(st, to), known = st.rows.filter(Boolean); if (![...st.marks].every((c, i) => ACT[c](all_[i]) === all_[(i + 1) % all_.length])) return done(false);
  const two = M.flatMap(a => M.map(b => { if (s === 1) { const r = ACT[a](known.at(-1)); return [a + b, ACT[b](r), [...known, r, ACT[b](r)]]; } const r = BACK[b](known[0]); return [a + b, BACK[a](r), [BACK[a](r), r, ...known]]; }));
  const fine = two.filter(([, , r]) => sees(line(r.join('○'))) === every), once = l.map(t => two.filter(([, , r]) => form(t).test(line(r.join('○')))).length); values.帯_1_枚ずつに合う印の組 = once.join('・');
  if (s < 3) { values.合う印の組 = fine.length; const way = s === 1 ? st.marks.slice(1) : st.marks; values.字が_2_度出る = [...two.find(([m]) => m === way)[2]].some(r => new Set(r).size < 5); if (s === 1) values.読める_2_行をつなぐ印 = M.filter(m => ACT[m](known[0]) === known[1]).join(''); return done((s > 1 || values.読める_2_行をつなぐ印 === '山') && fine.length === 1 && fine[0][0] === way && fine[0][1] === to && values.字が_2_度出る); }
  const round = two.flatMap(([m, x, r]) => M.filter(c => ACT[c](known.at(-1)) === x).map(c => [m + c, x, r])), ends = round.filter(([, , r]) => sees(`○${r.join('○')}○${r.join('○')}○`) === every);   // ④：いちばん下から、丸を 1 つ通ると、いちばん上
  values.まっすぐ読んで合う印の組 = fine.length; values.輪にとじる組 = round.length; values.帯にも合う = new Set(ends.map(e => e[1])).size; return done(!fine.length && values.帯にも合う === 1 && ends[0][1] === to && round.length > 3);
}
// どの帯も、どこかの段で使う
const used = id => T[id].段.some(t => !t.use) || T[id].帯.split(' ').every(t => T[id].段.some(d => usedOf(d).includes(t)));
// 岬①：後の文が、前の文の並べかえなら何でもよい時に、帯の全部に合う組の数
function pairs(l) {
  const inner = l.filter(t => !t.includes('○')), cross = l.filter(t => t.includes('○')), full = (1 << inner.length) - 1, sees = reader(inner); let n = 0;
  const by = (side, part) => { const f = cross.map(t => form(part(t))), m = new Map(); for (const s of ALL) { const x = side(s); if (!f.every(r => r.test(x))) continue; const k = [...s].sort().join(''); if (!m.has(k)) m.set(k, []); m.get(k).push(sees(x)); } return m; };
  const a = by(s => `｜${s}○`, t => t.slice(0, t.indexOf('○') + 1) + '$'), b = by(s => `○${s}｜`, t => '^' + t.slice(t.indexOf('○'))); for (const [k, la] of a) for (const x of la) for (const y of b.get(k) || []) if ((x | y) === full) n++;
  return n;
}

// ── 解く ──（view だけを見て、体で歩く。帯は、まだ持っていない物もある）
const char = c => ({ 棒: '｜', 四角: '□', 続く: '…', 丸: '○' })[c] || c;
const tap = (a, stand) => { a.go(stand, 0.25); const l = a.q.aim(a.me)?.label; return /^(さわる|入れなおす|空きにする|.を入れる)$/.test(l) ? a.act(l) : false; };
const touch = (a, p, i) => tap(a, stoneAt(p, i, 0.85)), tool = (a, p, j) => tap(a, toolAt(p, j, 0.85)), press = (a, p, i) => tap(a, gapAt(p, i, 0.85));
const ask = (a, p) => { const s = p.v[0]; a.use(p.commit, '決める', 1); return a.q.over(p) || p.v[0] !== s; };
const enter = (a, p, word) => { if (p.v[2] && !p.v[6]) a.use(p.commit, '消す', 1); for (const c of word) touch(a, p, G.indexOf(c)); };
function solve(a, p) {
  const v = a.q.view(p), have = v.strips.filter(r => r.cells), strips = have.map(r => r.cells.map(char).join('')), every = (1 << strips.length) - 1;
  const fit = (st, flip, words = ALL) => { const see = reader(strips, flip); return words.filter(w => see(texts(st, w)) === every); }, tryAll = l => { for (const s of l) { enter(a, p, s); const { mute, strips } = a.q.view(p); if (v.stones && !v.cut && (!mute || strips.some(r => r.lit))) throw new Error('聞く前に、帯が答えている'); if (ask(a, p)) return; } throw new Error('どの候補でも開かない ' + l.slice(0, 5)); };
  if (v.stones && !v.cut) {                                                           // 浜：月の付き方か、暗い帯の数
    const see = reader(strips), lies = have.reduce((n, r, i) => r.moon ? n | 1 << i : n, 0), blank = v.strips.length - have.length, rear = have.reduce((n, r, i) => r.behind ? n | 1 << i : n, 0); if (rear) a.eye(p, 'a');
    return tryAll(mix(v.stones.join('')).filter(w => { const m = (see(line(w)) & ~rear) | (see(line(rev(w))) & rear), dark = strips.length - count(m); return v.through ? dark === 2 * v.loose && back2(m, strips.length / 2) : v.loose ? dark <= v.loose && dark + blank >= v.loose : (m ^ lies) === every; }));
  }
  if (v.tools) {                                                                      // 湖
    const to = fit({})[0], st = { ice: v.ice, tools: v.tools.map(m => m[1]), cap: v.left }; for (const c of brew(st, to)) if (c[1]) tool(a, p, v.tools.indexOf('丸' + c[1])); else touch(a, p, G.indexOf(c)); ask(a, p); return;
  }
  if (v.feed) {                                                                       // 山：とちゅうの印は、はずしてから、置ける丸へ
    v.gaps.forEach((_, i) => { while (a.q.view(p).gaps[i]) press(a, p, i); }); const st = { feed: v.feed.join(''), bag: a.q.view(p).bag.map(m => m[1]) };
    for (const g of ways(st).filter(g => have.every((r, i) => form(strips[i]).test(line(read(st, g, r.row || 5)))) && (!v.downs || read(st, g) === dive(st, g)))) { g.forEach((m, i) => { while ((a.q.view(p).gaps[i]?.[1] || '') !== m) press(a, p, i); }); if (ask(a, p)) return; } throw new Error('印の置き方がない');
  }
  if (v.rings) return tryAll(fit({ back: v.rings.map(r => r.from ?? r.mark[1]) }));    // 谷
  if (v.cut) {                                                                        // 丘：全部で 1 つの輪 → かたまりごとの輪 → 行って、もどる、の順に
    const n = v.cut.map((_, i) => i), c = [[n], n.map(i => [i]), [[...n, ...n.slice(1, -1).reverse()]]].map(tour => fit({ cut: v.cut, tour }, false, mix(v.stones.join('')))).find(l => l.length); return tryAll(c || []);
  }
  if (v.water) return tryAll(fit({ water: v.water }));
  if (v.layers) {                                                                     // 岬：読める行から、印 2 つの組を順にためす。まっすぐ読んで合わなければ、輪に
    const l = v.layers.map(r => r && r.join('')), sees = reader(strips), M = Object.keys(ACT), known = l.filter(Boolean), ok = x => sees(x) === every, pairs = f => M.flatMap(x => M.map(y => f(x, y)));
    if (!known.length) return tryAll(M.flatMap(m => fit({ rows: ['', ''], marks: m, at: 1 })));
    if (v.at) return tryAll(pairs((x, y) => { const r = ACT[x](known.at(-1)); return [ACT[y](r), line([...known, r, ACT[y](r)].join('○'))]; }).filter(r => ok(r[1])).map(r => r[0]));
    const up = pairs((x, y) => { const r = BACK[y](known[0]); return [BACK[x](r), [BACK[x](r), r, ...known].join('○')]; }), flat = up.filter(r => ok(line(r[1])));
    return tryAll([...new Set((flat.length ? flat : up.filter(([w, x]) => M.some(m => ACT[m](known.at(-1)) === w) && ok(`○${x}○${x}○`))).map(r => r[0]))]);
  }
  const c = fit({}); tryAll(c.length ? c : fit({}, true));                             // どう読んでもけんかするなら、裏返しも（森）
}

// ── 文字での見え方 ──
const strip = l => `[${l.map(char).join('')}]`, cup = l => l.map(c => c || '＿').join(' '), round = m => m === '丸' ? '丸の中は、すりへって読めない' : `丸でかこんだ${m[1]}`;
function text(v, key) {
  const rear = !!key, mine = v.strips.map((r, i) => ({ ...r, i })).filter(r => !!r.behind === rear); if (v.through && rear) mine.push(...mine.splice(0, 2)); if (rear && !mine.length) return '';   // key：石の裏に立った時
  const cells = mine.flatMap(r => r.cells || []), left = mine.filter(r => !r.cells).length, both = !!v.downs, told = v.full && !v.mute, moons = v.loose && `くぼみの下に、まだどの帯にも付いていない「丸でかこんだ月」が ${v.loose} 個`, NAMES = { word: 'くぼみ（まだ空きがある）', 月: 'まだ帯に付いていない月', 丸: '行と行のあいだの丸' }, own = rear ? '裏の帯' : '帯', called = i => `${own} ${mine.findIndex(r => r.i === i) + 1}`, far = v.bad.some(b => b[0] === '帯' && !mine.some(r => r.i === +b.slice(1)));
  const shaky = [...v.bad.filter(b => NAMES[b] || mine.some(r => r.i === +b.slice(1))).map(b => NAMES[b] || called(+b.slice(1))), ...(far && !rear ? ['石のうしろの青い光'] : [])];
  const barred = k => v.word.map((c, i) => (c || '＿') + (k.includes(i + 1) ? '｜' : ' ')).join('');
  const dents = `大きな石の、5 つのくぼみ（左から）：${v.cut ? '｜' + barred(v.cut) : v.water ? v.word.map((c, i) => (c || '＿') + (i + 1 === v.water ? ' ≈ ' : ' ')).join('') : cup(v.word)}`;
  const spot4 = i => v.through ? `（${['左の上', '左の下', '右の上', '右の下'][i]}）` : '', hole = r => !v.through ? r.moon ? '（丸でかこんだ月）' : '' : r.moon ? '（穴に、丸でかこんだ月）' : '（丸い穴）';   // 浜④：2 列に 2 枚ずつ。裏の板は、表の板の真うしろ
  const face = v.feed ? [
    `石の前に、字の石が 5 つならぶ。どの字の石のあとにも、丸いくぼみが 1 つ（左から）：${v.feed.map((c, i) => `${c}（${v.gaps[i] ? round(v.gaps[i]) : '空き'}）`).join(' ')}`,
    `まだ使っていない印（丸にさわると入る。つぎに入る印は、ボタンに出る）：${v.bag.map(round).join('・') || 'なし'}`,
    ...(both ? ['字の石の列の、左のはしに「▲」、右のはしに「▼」の石。大きな石にも、左半分に「▲」、右半分に「▼」の印があって、字の列が 5 行ずつ出ている：', ...v.rows.map((l, i) => `  ${i + 1} 行め　▲ ${[...l, ...new Array(5 - l.length).fill('　')].join(' ')}　▼ ${v.downs[i].join(' ')}`), `左半分の 5 行めと、右半分の 5 行めの下から、線が 1 本ずつ、その下のまん中の、大きな 5 つのくぼみへ下りている。くぼみ（左から）：${cup(v.word)}`]
      : ['大きな石には、字の列が 5 行出ている：']), ...(both ? [] : v.rows).map((l, i) => `  ${v.strips[0].row ? `（点が ${i + 1} つ）` : ''}${i + 1} 行め：${l.join(' ')}`)
  ] : v.layers ? [
    `字の石（左から右へ、1 段ずつ高い）：${GLYPHS.join(' ')}`, `大きな石には、上から ${v.layers.length} 行。行と行のあいだに、丸が 1 つずつ${v.worn.length === v.layers.length ? '。いちばん下の行の下にも、丸が 1 つ' : ''}（${v.worn[0] !== '丸' ? '上から、' + v.worn.map(round).join('・') : round('丸')}）：`,
    ...v.layers.map((l, i) => `  ${i + 1} 行め：${i === v.at ? `5 つのくぼみ ${cup(v.word)}` : l ? l.join(' ') : '5 つの字が、けずれて読めない'}`)
  ] : [
    v.stones ? `字の石は 5 つだけ（左から右へ、だんだん高い）：${v.stones.join(' ')}${v.spent.length ? `　光がくぼみへ行って、暗い石：${v.spent.join(' ')}` : ''}` : `字の石（左から右へ、1 段ずつ高い）：${GLYPHS.join(' ')}`,
    v.tools && `そのうち、厚い氷にとざされて、手のとどかない字の石：${v.ice.join(' ')}`, v.tools && `手前に、べつの石：${v.tools.map(round).join('・')}`, dents, v.left != null && (v.left ? `くぼみの下に、丸でかこんだ波が ${v.left} 個` : 'くぼみの下の、丸でかこんだ波は、もう 1 つもない'),
    v.water && '≈ は、たての水ぎわの線。丸でかこんだ波が付いている', v.laps && laps(v), v.strips.some(r => r.behind) && (told && v.strips.some(r => r.behind && r.moon) ? '石の両わきに、うしろからもれている光が、月と同じ、あたたかい色に変わった' : '石の両わきに、うしろから青い光がもれている'),
    v.rings && `くぼみの下に、丸が ${v.rings.length} つ：${v.rings.map(r => `${r.from == null ? '' : `左から ${r.from + 1} 番めのくぼみから、みぞが下りている丸＝`}${r.mark ? round(r.mark) : '空き'}`).join('・')}`,
    v.rings && `丸の下に、もう 1 列の 5 つのくぼみ：${cup(v.back || new Array(5).fill(null))}`, v.loose != null && (moons || 'くぼみの下の月は、もう 1 つもない')
  ];
  const back = ['石の裏。青く光っている。こちらにも 5 つのくぼみ。のぞくと、向こうがわの明かりが見える。ここから見ると（左から）：' + cup([...v.word].reverse()), moons && `${moons}（表から見えたのと、同じ月）`];
  return [...(rear ? back : face), `その下に、${rear ? 'ここにも' : ''}謎を解いてもらった帯${left ? `（あと ${left} 枚は、まだ字のない板）` : ''}：`, v.through && `帯は、左に 2 枚、右に 2 枚。どの板にも、${rear ? '右' : '左'}のはしに、丸い穴が 1 つ。のぞくと、向こうがわの明かりが見える`,
    ...mine.map((r, i) => `  ${own} ${i + 1}${spot4(i)}　${rear && v.through ? '' : hole(r)}${r.row ? `（点が ${r.row} つ）` : ''}${r.cells ? strip(r.cells) : '[まだ、字がない]'}${rear && v.through ? hole(r) : ''}${told ? [r.moon ? '　暗い（月が光っている）' : '　暗い', '　光っている', '　光っている（灯りは、左でなく、右はし）'][r.lit] : ''}`),
    cells.some(c => ['四角', '続く', '棒', '丸'].includes(c)) && `帯の記号：${[cells.includes('四角') && '□ 四角', cells.includes('続く') && '… 点が 3 つ', cells.includes('棒') && '｜ 太い棒', cells.includes('丸') && '○ 丸の輪（中は、すりへって読めない）'].filter(Boolean).join('　')}`,
    shaky.length > 0 && `ゆれている：${shaky.join('・')}`, v.mute && '帯の灯りは、まだ 1 つも、ついていない', v.full && !v.feed && !v.done && !rear && '（くぼみは、うまっている。決め石で、石に聞ける。字の石にさわると、1 字めから入れなおす）', v.done && '石が光っている',
  ].filter(Boolean).join('\n');
}
const laps = v => `くぼみの下に、小さい字の行（両はしに、点が 3 つずつ）：${v.laps.map(l => '… ' + l.map(char).join('') + ' …').join('　と　')}`;
const acts = v => v.feed ? v.gaps.flatMap((_, i) => ['', ...new Set([...v.bag, ...v.gaps.filter(Boolean)].map(m => m[1]))].map(m => ({
    name: m ? `${i + 1} 番めの丸に、丸い${m}を入れる` : `${i + 1} 番めの丸を、空きにする`,   // 丸にさわって、その印になるまで回す（画面では、つぎに入る印がボタンに出る）
    act: (a, p) => { const now = () => a.q.view(p).gaps[i]?.[1] || ''; if (now() === m) return 'もう、そうなっている'; if (m && !a.q.view(p).bag.includes('丸' + m)) return 'その印は、もう全部、ほかの丸に入っている'; for (let n = 0; n < 5 && now() !== m; n++) press(a, p, i); }
  }))) : [
  ...GLYPHS.flatMap((c, i) => v.ice?.includes(c) || (v.stones && (!v.stones.includes(c) || v.spent.includes(c))) ? [] : [{ name: `${c}の石にさわる`, act: (a, p) => touch(a, p, i) }]), ...(v.tools || []).map((m, j) => ({ name: `丸い${m[1]}の石にさわる`, act: (a, p) => tool(a, p, j) })),
  ...(v.word[0] && !v.full ? [{ name: 'くぼみの字を消す', act: (a, p) => a.use(p.commit, '消す', 1) }] : [])
];

/* はじめの進み：その地域の謎を解いて、帯を持っている形。few なら、足りるだけの枚数（どれかは、石ごとにいつも同じ） */
const base = (p, few) => {
  const l = LIST.filter(o => o.area === p.area && o.id < 60).map(o => o.id), n = few ? T[p.id].need : l.length; return { solved: l.map((id, i) => [i * 5 % l.length, id]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, id]) => id) };
};

export default { spec, make, check, solve, dumb: {}, text, acts, base, side: () => '石のうしろの青い光' };
