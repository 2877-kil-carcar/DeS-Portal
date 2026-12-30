/* もふもふ冒険 2：地域の言葉（word、id 64〜70）の規則だけ。描画も通信も含まない。口の説明は tools/adv2/README.md
   字の石（左ほど低い）にさわると、大きな石の 5 つのくぼみへ、順に字が入る。うまると、石にはまっている帯が 1 枚ずつ、石の読む文に出てくるかを答える（出てくれば光る）。
   決め石で調べる。帯は、その地域の謎を解いて集めた物。段ごとに、はまる帯と、石の読み方が変わる
   盤 st（段ごと。ribbons 謎の番号ごとの帯「｜□…○」と字、need、has は 1 段目だけ）：
     need 地域の謎をこの数だけ解くと、まだの謎の帯も、石の上で読めるようになる
     use この段ではまる帯（ribbons の何枚めか。なければ全部）／to 入れる 5 字の見本（なければ、地域の言葉。石が見るのは、帯だけ）
     ask 浜：帯は、決め石で聞いた時だけ答える（ほかの石は、うまるとすぐ）
     has 浜と丘：字の石は、これだけ。1 つの石の光は 1 度だけ／moon ①：この帯は、うそ（丸い月が付く。暗いのが正しい）／loose ②③：どの帯にも付いていない月の数。暗い帯が、ちょうど同じ数なら正しい
     behind 浜③④：石の裏にはまっている帯。くぼみは、つきぬけた穴なので、裏の帯は、裏から見た（左右が逆の）文の事を言う
     through 浜④：帯の板の、月の入る穴も、つきぬけている。表の n 枚めの真うしろに、裏の n 枚め。月 1 つで、背中合わせの 2 枚が、いっしょにうそになる
     flip 森①：帯は、右からでも左からでも読める／water ②③：左から water 文字めのあとが水ぎわ。文は、そこで映って、もどってくる（両がわとも）
     ice・tools・way 湖：氷の中の字・印の石（さわると、いま入っている列にかかる）・道すじの見本（ヒント 3 が使う）／cap：丸い波を使える回数
     feed・bag・sol 山：石が左から読む 5 字。字のあとの丸に、bag の印を 1 つずつ入れる。印は、そこまでの字の列にかかる／at②：帯ごとの、何字めまで読んだ時の列の事か
     both 山③：石は、左から（登り）と、右から（下り）の 2 回読む。同じ丸の印が、両方にかかる。くぼみには、両方の最後の列で、同じ字の所だけ、字が入る。帯は、うまったくぼみの事を言う
     back 谷：入れた列に、丸の印を順にかけてから、帯とくらべる。数なら、そのくぼみの字が、印になる
     cut・tour 丘：cut 文字めのあとの棒で切れた、かたまり。石は、かたまりを tour の順に、くり返し読む（①は、全部で 1 つの輪。②は、かたまりが、それぞれ輪。③は、行って、もどる）
     rows・marks・at 岬：上から順の列（'' は、くぼみか、すりへって読めない列）・列と列のあいだの丸の印・くぼみの列の番。④は、印が列と同じ数：いちばん下の列の次は、いちばん上の列
   本体：くぼみの字 5 つ（0 は空き、1〜9 は GLYPHS の番＋1）と、この列で使った丸い波の数（cap の時だけ）。山だけは、丸 5 つ（0 は空き、1〜 は bag の印の種類の番＋1） */
import { near } from './adventure2-kit.js?v=5.00';
import board from './adventure2-b-word.js?v=5.00';

export const GLYPHS = [...'月魚山波渦目木星滴'];                                       // 低い順。山のことばは、次の字へ進める（いちばん上の次は、いちばん下）
const WORDS = ['月目滴波渦', '木魚波渦滴', '魚波渦目星', '木月魚渦山', '滴波星木山', '山渦月木魚', '目魚木渦波'];   // 地域 0〜6
export const SIZE = 5, ROW = 2.35, STONE = 0.27, SLAB = { v: 4.2, wide: 5.4, deep: 0.7 };          // 字の石の列の、まん中からの長さ・字の石の半径／大きな石の、まん中からの長さ・幅・厚み（m）
const REACH = 1.45, GAP = 0.72, WIDE = 1.24;                                          // 手のとどく長さ・字の石の間・山の字の石の間

// 島のことば：字の列に、かける
export const CHANGE = {
  波: l => [...l].reverse(), 山: ([a, ...r]) => [GLYPHS[(GLYPHS.indexOf(a) + 1) % 9], ...r], 渦: ([a, ...r]) => [...r, a],
  魚: l => l.length < 2 ? [...l] : [l.at(-1), ...l.slice(1, -1), l[0]], 木: l => [...l.filter((_, i) => !(i % 2)), ...l.filter((_, i) => i % 2)],
};
const NAME = { '｜': '棒', '□': '四角', '…': '続く', '○': '丸' }, cellsOf = t => [...t].map(c => NAME[c] || c);
/* 謎 id を解くと、その柱に出る帯：記号の名前の列（adventure2-parts.js の ICONS。棒＝文のはし、四角＝分からない字、続く＝間がある、丸＝すりへった印）。なければ null */
export const ribbonOf = id => { const st = Object.values(board).find(([st]) => st?.ribbons[id])?.[0]; return st ? cellsOf(st.ribbons[id]) : null; };
/* 地域 0〜6 の言葉：記号の名前の列 */
export const wordOf = area => WORDS[area] ? [...WORDS[area]] : null;
/* s 段で、石にはまっている帯 [{ id 謎の番号, cells, row 山②：何字めまでの列の事か }] */
export const stripsOf = (p, s) => {
  const l = Object.entries(p.st[0].ribbons), st = p.st[s]; return (st.use || l.map((_, i) => i)).map((i, n) => ({ id: +l[i][0], cells: cellsOf(l[i][1]), row: st.feed && st.at ? st.at[n] : null }));
};

const goal = (p, s) => [...(p.st[s].to || WORDS[p.area])], same = (a, b) => a.join() === b.join(), full = body => body[SIZE - 1] > 0;
const picked = body => body.slice(0, SIZE).filter(Boolean).map(v => GLYPHS[v - 1]);
const pad = (l, used = 0) => [...l.map(c => GLYPHS.indexOf(c) + 1), ...new Array(SIZE - l.length).fill(0), used];
// 山：丸の印（なければ null）と、1 字読むごとの列
const kinds = st => [...new Set(st.bag)], gapsOf = (st, body) => body.slice(0, SIZE).map(v => kinds(st)[v - 1] || null);
const runs = (st, gaps) => { let l = []; return [...st.feed].map((c, i) => { l = [...l, c]; if (gaps[i]) l = CHANGE[gaps[i]](l); return l; }); };
const downs = (st, gaps) => runs({ feed: [...st.feed].reverse() }, [...gaps.slice(0, 4).reverse(), null]);   // 右から読む：丸は、字と字のあいだ。はじめの字のあとには、もう丸がない
const dents = (st, gaps) => { const l = runs(st, gaps).at(-1), d = st.both && downs(st, gaps).at(-1); return d ? l.map((c, i) => c === d[i] ? c : null) : l; };   // 山：くぼみの字
// 谷：丸に入っている字（まだなら null）と、返ってくる列。印でない字は、何もしない
const ringsOf = (st, l) => st.back.map(b => typeof b === 'number' ? l[b] || null : b), returned = (st, l) => ringsOf(st, l).reduce((l, c) => CHANGE[c]?.(l) || l, l);
// 岬：くぼみの列から、すりへった列をたどる（下へは印をかけ、上へは、もどす）
const undone = (c, l) => { let x = l; while (!same(CHANGE[c](x), l)) x = CHANGE[c](x); return x; };
const layersOf = (st, l) => {
  const r = st.rows.map(t => t ? [...t] : null); r[st.at] = l; for (let i = st.at + 1; i < r.length && !r[i]; i++) r[i] = CHANGE[st.marks[i - 1]](r[i - 1]);
  for (let i = st.at - 1; i >= 0 && !r[i]; i--) r[i] = undone(st.marks[i], r[i + 1]); return r;
};
const holds = (st, r) => [...st.marks].every((c, i) => same(CHANGE[c](r[i]), r[(i + 1) % r.length]));
/* 浜：はなれた月 loose 個が付く帯（暗い帯の、はじめから順に）。④は、つきぬけた穴ごと：両方暗い所 → 片方だけ暗い所の順に、背中合わせの 2 枚へ */
const moonsOf = (st, lamps) => {
  if (!st.through) return lamps.flatMap((v, n) => v ? [] : [n]).slice(0, st.loose || 0);
  const half = lamps.length / 2, dark = i => !lamps[i] + !lamps[i + half]; return [...Array(half).keys()].filter(dark).sort((a, b) => dark(b) - dark(a)).slice(0, st.loose).flatMap(i => [i, i + half]);
};
const leftOf = (st, on) => st.loose - on.length / (st.through ? 2 : 1);                // まだ、どの帯にも付いていない月の数
// 丘：石の読む文の、1 まわり分（輪ごと）
const lapsOf = (st, l) => st.tour.map(t => t.flatMap(g => [...l.slice(st.cut[g - 1] || 0, st.cut[g]), '棒']));

// 5 つの字 l が入っている時に、石の読む文（記号の名前の列）の全部。山は、丸の印 gaps が決める
function said(st, l, gaps, row) {
  if (st.feed) return [['棒', ...runs(st, gaps)[(row || SIZE) - 1], '棒']];
  if (st.rows) { const t = layersOf(st, l).flatMap(r => ['丸', ...r]); return [st.marks.length === st.rows.length ? [...t, ...t, '丸'] : ['棒', ...t.slice(1), '棒']]; }
  if (st.cut) return lapsOf(st, l).map(t => [...t, ...t, ...t, ...t]);
  if (st.water) return [l.slice(0, st.water), l.slice(st.water).reverse()].filter(a => a.length).map(a => ['棒', ...a, '棒', ...[...a].reverse(), '棒']);
  return [['棒', ...(st.back ? returned(st, l) : l), '棒']];
}
// 帯 cells が、文 seq のどこかに、そのまま出てくるか
function fits(cells, seq) {
  const from = (i, k) => {
    if (i === cells.length) return true; const c = cells[i];
    if (c === '続く') { for (let j = k; j <= seq.length; j++) if (from(i + 1, j)) return true; return false; }
    return k < seq.length && (c === '四角' ? GLYPHS.includes(seq[k]) : c === seq[k]) && from(i + 1, k + 1);
  };
  return seq.some((_, k) => from(0, k));
}
// 帯の灯り：0 暗い／1 左の灯り／2 右の灯り（森①：右から読むと合う）
const lampsOf = (p, s, l, gaps) => {
  const st = p.st[s], hit = (cells, t) => t.some(x => fits(cells, x)); return stripsOf(p, s).map(({ cells, row }, n) => {
    const t = said(st, st.behind?.includes(n) ? [...l].reverse() : l, gaps, row);
    return hit(cells, t) ? 1 : st.flip && hit([...cells].reverse(), t) ? 2 : 0;
  });
};

// ── 場所 ──
/* 石の前に立つ人から見た、右へ u m・奥へ v m の所。ふつうは北を向いて立つ。山の石は、北がたき火なので、南を向く。丘の石は、北に「石の輪の合図」の石があるので、東を向く。
   森の石は、右の高い立ち石にかくれないよう、左へよせる */
const HEAD = { 67: [0, -1], 69: [-1, 0] }, head = p => HEAD[p.id] || [0, 1];           // 人の向く方 [x, z]
export const spot = (p, u, v) => { const [x, z] = head(p), k = u - (p.id === 65 ? 0.9 : 0); return { x: p.x - z * k + x * v, z: p.z + x * k + z * v }; };
export const facing = p => { const [x, z] = head(p); return Math.atan2(-x, -z); };    // 大きな石の、字のある面の向き
export const stoneAt = (p, i, front = 0) => spot(p, (i - 4) * GAP, ROW - front);            // 字の石 i／その front m 手前
export const feedAt = (p, i) => spot(p, (i - 2.25) * WIDE, ROW), gapAt = (p, i, front = 0) => spot(p, (i - 1.75) * WIDE, ROW - front);   // 山：読む字の石 i／そのあとの丸
export const endAt = (p, d, front = 0) => spot(p, d * 3.32, ROW - front);              // 山③：列の両はしの、登り口と下り口の石
export const toolAt = (p, j, front = 0) => spot(p, j ? 3.4 : -3.4, 0.6 - front);           // 湖：印の石 j。列の両わきの手前（スコップと丸太からも、はなす）
/* さわれる石の全部。shut：湖の氷の中の字・使いきった印の石／浜の、光がくぼみへ行っている石 */
const touchables = (p, st, body) => st.feed ? [...st.feed].map((_, i) => ({ at: gapAt(p, i), gap: i })) : [
  ...GLYPHS.map((c, i) => ({ at: stoneAt(p, i), c, i, shut: !!st.ice?.includes(c) || (!!p.st[0].has && !full(body) && picked(body).includes(c)) })).filter(t => !p.st[0].has || p.st[0].has.includes(t.c)),
  ...[...(st.tools || '')].map((c, j) => ({ at: toolAt(p, j), tool: c, shut: c === '波' && body[SIZE] >= st.cap }))
];
// 丸 i の、次の印（まだ残っている物だけ。最後は空き）
const turnOf = (st, body, i) => {
  const l = kinds(st), used = k => body.filter((v, j) => j !== i && v === k).length, left = k => !k || [...st.bag].filter(c => c === l[k - 1]).length > used(k);
  let v = body[i]; do v = (v + 1) % (l.length + 1); while (!left(v)); return body.map((b, j) => j === i ? v : b);
};

// ヒント 1：いま、どこを見るとよいか（浜と山と岬）
const FIRST = {
  64: ['5 つ入れて、決め石にさわると、帯が 1 枚ずつ答えます。丸い月の付いた帯は、ほかの帯と、何がちがうのでしょう', '丸い月が、帯からはなれて、くぼみの下にあります。月は、どんな帯に付く物でしたか',
    '石のうしろから、青い光がもれています。裏へ回って、くぼみの字も見てください', '帯の板に、丸い穴が 1 つずつ。表の穴と、裏の穴を、見くらべてください'],
  67: ['丸に印を入れて、大きな石の列が、どこから変わるかを見てください', '帯に付いた点の数は、大きな石の、どの列の点と同じでしょう', 'まん中のくぼみに字が入るのは、どんな時でしょう。▲ と ▼ の、いちばん下の行を、くらべてみて'],
  70: ['「○」のある帯は、2 つの行にまたがっています。○ の左と右は、それぞれ、どの行の字でしょう', '1 行めと 2 行めは、どちらも読めます。くらべると、1 つめの丸は、何をしましたか',
    '読めるのは、いちばん下の行だけ。下から上へ、もどしていけます', '読める 2 つの行のあいだの丸は、もう分かります。のこりの丸は、いくつですか'],
};

export default {
  kind: 'word', undo: true, commit: true, size: SIZE + 1, stay: true,
  max: (p, s, i) => i === SIZE ? p.st[s].cap || 0 : p.st[s].feed ? kinds(p.st[s]).length : 9, begin: () => new Array(SIZE + 1).fill(0),
  // word：まだうまっていない／帯 n：合わない帯（はなれた月の段では、月が足りなくて付かない、暗い帯。④は、月が付いたのに、光っている帯も）／月：月があまった／丸：読める列と、くぼみの列が、印でつながらない
  judge: (p, s, body) => {
    const st = p.st[s], gaps = st.feed && gapsOf(st, body), l = gaps ? dents(st, gaps) : picked(body); if (l.filter(Boolean).length < SIZE) return { ok: false, bad: ['word'] };
    p.own.asked = body.join(); const lamps = lampsOf(p, s, l, gaps);                  // asked：浜の石に聞いた並び（この端末だけの覚え書き。並びを変えるまで、帯の答えが見える）
    if (st.loose) { const on = moonsOf(st, lamps), bad = lamps.flatMap((v, n) => !v === on.includes(n) ? [] : ['帯' + n]); if (leftOf(st, on)) bad.push('月'); return { ok: !bad.length, bad }; }
    const bad = lamps.flatMap((v, n) => !v === !!st.moon?.includes(n) ? [] : ['帯' + n]); if (st.rows && !holds(st, layersOf(st, l))) bad.push('丸'); return { ok: !bad.length, bad };
  },
  /* word くぼみの字（空きは null）・full うまったか・mute 浜：うまったけれど、まだ聞いていない（帯は、答えていない）★／strips 帯 [{ cells（まだ読めない板は null）, lit 0 暗い 1 左の灯り 2 右の灯り, moon 丸い月が付いているか, row 何字めまでの列の事か★, behind 石の裏か★ }]／bad ゆれている物／done 開いた石
     浜と丘 stones ある字の石・spent 光がくぼみへ行った石／浜 loose まだどの帯にも付いていない月の数・through 月の入る穴が、つきぬけているか★／森 water 水ぎわ／signs 浜と森に見える印（手帳が、見た場所を書きとめる）／湖 ice 氷の中の字・tools 印の石・left 丸い波を、あと何回使えるか★
     山 feed 読む字・gaps 丸の印・bag 残っている印・rows 1 字読むごとの列・downs 右から読む時の列★／谷 rings [{ from くぼみの番 か null, mark }]・back 返ってきた列
     丘 cut 棒の場所・laps 石の読む文（輪ごとの 1 まわり。解けた形だけ）／岬 layers 上から順の列（すりへって読めない列とくぼみは null。解けた形では、全部読める）・at くぼみの列は何番めか・worn 列のあいだの丸 */
  view: (p, s, body, see, q) => {
    const st = p.st[s], ids = Object.keys(p.st[0].ribbons), open = ids.filter(id => q.solved(+id)).length >= p.st[0].need, done = q.over(p), seen = done || s < p.v[0], now = done || (seen && !st.feed && picked(body).length < SIZE) ? st.sol ? [...st.sol, 0] : pad(goal(p, s)) : body, gaps = st.feed && gapsOf(st, now), l = st.feed ? dents(st, gaps) : picked(now), ready = l.filter(Boolean).length === SIZE, told = !p.st[0].ask || seen || p.own.asked === now.join();
    const lamps = ready && told ? lampsOf(p, s, l, gaps) : [], on = moonsOf(st, lamps);
    return {
      word: Array.from({ length: SIZE }, (_, i) => l[i] || null), full: ready, bad: p.bad, done, ...(ready && !told && { mute: true }),
      strips: stripsOf(p, s).map(({ id, cells, row }, n) => ({ cells: open || q.solved(id) ? cells : null, lit: lamps[n] || 0, moon: !!st.moon?.includes(n) || on.includes(n), ...(row && { row }), ...(st.behind?.includes(n) && { behind: true }) })),
      ...(p.st[0].has && { stones: [...p.st[0].has].sort((a, b) => GLYPHS.indexOf(a) - GLYPHS.indexOf(b)), spent: ready ? [] : l }), ...(st.loose && { loose: leftOf(st, on) }), ...(st.through && { through: true }), ...(st.water && { water: st.water }), ...((st.moon || st.loose || st.water) && { signs: [st.water ? '丸波' : '丸月'] }),
      ...(st.tools && { ice: [...st.ice], tools: [...st.tools].map(c => '丸' + c) }), ...(st.cap && { left: st.cap - now[SIZE] }),
      ...(st.feed && { feed: [...st.feed], gaps: gaps.map(c => c && '丸' + c), rows: runs(st, gaps), ...(st.both && { downs: downs(st, gaps) }), bag: [...st.bag].filter((c, i) => [...st.bag].slice(0, i + 1).filter(d => d === c).length > now.filter(v => kinds(st)[v - 1] === c).length).map(c => '丸' + c) }),
      ...(st.back && { rings: ringsOf(st, l).map((c, i) => ({ from: typeof st.back[i] === 'number' ? st.back[i] : null, mark: c && '丸' + c })), back: ready ? returned(st, l) : null }),
      ...(st.cut && { cut: st.cut, ...(seen && { laps: lapsOf(st, l) }) }),
      ...(st.rows && { layers: (seen ? layersOf(st, l) : st.rows).map((r, i) => r && i !== st.at ? [...r] : null), at: st.at, worn: [...st.marks].map(c => seen ? '丸' + c : '丸') })
    };
  },
  aim: (p, q, me) => {
    const [hx, hz] = head(p); if ((me.x - p.x) * hx + (me.z - p.z) * hz > ROW + 0.3) return null;   // 字の石の裏からは、さわれない（大きな石のわきに落ちている道具のほうを取れるように）
    const s = p.v[0], st = p.st[s], body = p.v.slice(2), t = touchables(p, st, body).reduce((a, b) => near(b.at, me) < near(a.at, me) ? b : a); if (t.shut || near(t.at, me) > REACH) return null;
    const turned = t.gap != null && turnOf(st, body, t.gap), c = turned && kinds(st)[turned[t.gap] - 1];   // 山：つぎに入る印を、ボタンに出す
    return { label: turned ? c ? `${c}を入れる` : '空きにする' : t.c && full(body) ? '入れなおす' : 'さわる', at: t.at, run() {   // うまっていれば、新しい並びをはじめる
      if (turned) { if (c) q.tell('word', p, { name: c }); q.write(p, turned); return; }
      const l = picked(body); if (!t.tool) { q.tell('tone', p, { pitch: t.i }); q.write(p, full(body) ? pad([t.c]) : pad([...l, t.c], body[SIZE])); return; }
      q.tell('word', p, { name: t.tool }); const to = l.length ? CHANGE[t.tool](l) : l; if (!same(to, l)) q.write(p, pad(to, body[SIZE] + (st.cap && t.tool === '波' ? 1 : 0)));
    } };
  },
  eyes: (p, s) => p.st[s]?.behind ? [{ key: 'a', ...spot(p, 0, SLAB.v + 1.85) }] : [], label: () => '地域の石の裏',   // 浜③④：石の裏にまわる
  show: (p, s) => p.st[0].ask || p.st[s].cut || p.st[s].rows ? 1.6 : 0,                // 丘と岬：解けた時に出る、石の読む文と、すりへった印を、読む間。浜：帯が、1 枚ずつ答える間
  stone: (p, q) => { const body = p.v.slice(2); return !p.st[p.v[0]].feed && body[0] && !full(body) ? { label: '消す', run: () => q.write(p, pad([])) } : null; },   // とちゅうの列は、まとめて消せる
  // 湖：両わきの印の石も、画面に入れる。浜③④で、me が石の裏に立っていれば、裏の面へ寄る
  front(p, me) {
    const [x, z] = head(p), b = !!me && !!p.st[p.v[0]].behind && (me.x - p.x) * x + (me.z - p.z) * z > SLAB.v;
    return { ...spot(p, 0, SLAB.v + (b ? 0.5 : -0.5) * SLAB.deep), yaw: facing(p) + (b ? Math.PI : 0), pitch: b ? 0.12 : 0.24, up: 2.35, far: p.id === 66 ? 8.4 : 6.6 };
  },
  walls: p => {
    const a = spot(p, -SLAB.wide / 2, SLAB.v - SLAB.deep / 2), b = spot(p, SLAB.wide / 2, SLAB.v + SLAB.deep / 2), st = p.st[p.v[0]];
    return [...[...touchables(p, st, p.v.slice(2)).map(t => t.at), ...(st.feed ? [0, 1, 2, 3, 4].map(i => feedAt(p, i)) : []), ...(st.both ? [endAt(p, -1), endAt(p, 1)] : [])].map(e => [e.x, e.z, STONE]), { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }];
  },
  answer: (p, s, body) => {
    const st = p.st[s], commit = { at: p.commit, name: '決め石', label: '決める', act: a => a.use(p.commit, '決める', 1) };
    const touch = (at, stand, name) => ({ at, name, label: 'さわる', act: a => { a.go(stand, 0.25); a.act(a.q.aim(a.me)?.label); } });
    if (st.feed) {                                                                    // ちがう印の入った丸 → まだ空きの丸、の順に
      const now = body.slice(0, SIZE), i = [now.findIndex((v, i) => v && v !== st.sol[i]), now.findIndex((v, i) => v !== st.sol[i])].find(i => i >= 0); return i == null ? commit : touch(gapAt(p, i), gapAt(p, i, 0.85), `${i + 1} 番めの丸`);
    }
    const way = (st.way || goal(p, s).join('')).match(/\(.\)|./g), l = picked(body); if (same(l, goal(p, s))) return commit;
    let row = [], used = 0; const at = [[row, 0], ...way.map(c => { row = c[1] ? CHANGE[c[1]](row) : [...row, c]; if (st.cap && c === '(波)') used++; return [row, used]; })].findLastIndex(([r, n]) => same(r, l) && n === body[SIZE]);
    if (at < 0 && !full(body)) return { at: p.commit, name: '決め石', label: '消す', act: a => a.use(p.commit, '消す', 1) };
    const c = way[Math.max(0, at)], j = c[1] ? st.tools.indexOf(c[1]) : GLYPHS.indexOf(c);
    return c[1] ? touch(toolAt(p, j), toolAt(p, j, 0.85), `丸い${c[1]}の石`) : touch(stoneAt(p, j), stoneAt(p, j, 0.85), `${c}の石`);
  },
  // 浜と山と岬は、ヒント 1 も段ごと。ヒント 2 は、どの石も段ごと
  tip: p => FIRST[p.id] ? [FIRST[p.id][p.v[0]], p.k.hints[p.id][p.v[0]]] : null,
  hints: {
    1: '5 つうまると、帯が 1 枚ずつ答えます。光る帯と、光らない帯は、何がちがうのでしょう',
    64: [
      'どうならべても、帯どうしがけんかします。丸い月の付いた帯の言う事が、本当でないとしたら？',
      '月が 3 つ、まだどの帯にも付いていません。ぜったいに両方は本当になれない 2 枚の組は、いくつありますか。そこで月を使いきったら、のこりの帯は？',
      '石の表と裏で、帯が 3 組けんかしています。でも、月は 1 つだけ。けんかしているのに、どちらも本当、という事はないでしょうか。くぼみの字は、裏からは、どう見えますか',
      '月は 2 つなのに、けんかは 3 組。でも、板の穴は、石をつきぬけています。1 つの月は、何枚の帯に付くのでしょう。背中合わせの 2 枚が、けんかしていたら、その穴には？'
    ],
    65: [
      'どうならべても、けんかする帯があります。帯の右と左は、だれが決めたのでしょう', '棒の向こうにも、字があります。石の右はしは、水ぎわ。水には、何が見えるでしょう',
      '水ぎわは 1 か所なのに、水ぎわの字は 2 つあるようです。水には、どちらの岸からもうつります'
    ],
    66: ['氷の中の字に、手はとどきません。となりの字と、丸い山の石で、作れないでしょうか。いちばん高い字の次は？', '丸い山がとどくのは、先頭の字だけ。文のまん中の字が、先頭にいられるのは、いつでしょう',
      '1 回の裏返しで、先頭は、うしろへ行き、うしろが、先頭になります。1 字めから作らずに、まん中のかたまりから作りはじめたら？'],
    67: ['印を入れる丸を 1 つずらすと、動く字は、どれだけ変わりますか', '帯の点と、列の点。同じ数のところを、くらべてみて。2 字だけの列では、2 つの印の働きは、ちがいますか',
      '右から読む時、左はしの山は、いちばん最後。そのあとに、もう丸はありません。では、文のおしまいの字は？ 次は ▲ の 5 行め。読んだばかりの渦は、おしまいにも、いちばん前にも、いられないはず。どの印なら、そうなりますか'],
    68: ['入れた字と、返ってきた字を、見くらべて。1 番めの字は、どこへ行きましたか', '丸に入るのは、どのくぼみの字でしょう。その字を替えると、返り方も変わりませんか', '丸に入る 2 つの字は、文の字でもあります。返ってきてほしい列から、うしろの丸、前の丸と、順にもどしてみたら？'],
    69: ['棒の向こうにも、字が続いています。文の終わりの次には、何が来るのでしょう', '帯の渦から渦まで、いくつ進みますか。5 つの字の輪なら、いくつのはずでしょう。輪は、ほんとうに 1 つでしょうか',
      '1 字だけのかたまりは、石に 1 つ。その前に来るかたまりには、どんな字がいますか。その次の、次に来るかたまりは？ 1 まわりに、かたまりは 3 つで足りますか'],
    70: ['どの帯も、うそではありません。では、文は、ほんとうに 1 つだけでしょうか', '1 つめの丸の印は、先頭の字を、字の石で 1 段高い字に変えます。2 行めに、木は 1 つだけ。帯には、木が 2 つ。どの字が、木に変わったのでしょう',
      '読める行のどこにも、波がありません。波は、どの字に変わったのでしょう。1 つ上の行から、順にもどしてみたら？', 'いちばん下の行の下にも、丸があります。その丸の次には、どの行が来るのでしょう'],
  },
};
