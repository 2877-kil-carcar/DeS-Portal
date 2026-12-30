/* もふもふ冒険 2 の手帳：帯・写した絵・ことば・謎の一覧と、謎の札（ヒント 3 段とおまかせ）の画面。ヒントの時計と ◎★ の数え（makeTrack）もここ。
   makeTrack は画面を使わない（tools/test-adventure2-save.mjs が、そのまま動かす）。中身はセーブ（adventure2-save.js）の run・near・seen・signs に残る
   種類のファイルの口（どれも、なくてよい）：
     hints { all か 1: 種類のヒント 1, 番号: その問のヒント 2 }（snow は、謎 1 と番号がぶつかるので all に書く）
     par(p, s) ★ の上限／cost(p, q) いまの段で使った数（歩数や秒）。なければ、書いた手の数を数える（もどした分・まわって戻った分は、数えない）
     tip(p, q) [ヒント 1, ヒント 2]：いま止まっている所で変わる文（hints より先）／shut(p, q) true の間は、名前も出さない／label(p, 板) 手帳の絵の名前。63 だけが使う
     ribbonOf(id)・wordOf(地域)（adventure2-k-word.js）帯と、解けた地域の言葉：記号の名前の列
     view に「丸波」などの記号の名前があれば、「ことば」に、見た場所を書きとめる。q.tell('word', p, { name: '波' }) で、体で知った印 */
import { PUZZLES } from './adventure2-quest.js?v=5.00';
import { DECOR } from './adventure2-list.js?v=5.00';
import { REGIONS } from './adventure2-world.js?v=5.00';
import * as word from './adventure2-k-word.js?v=5.00';

export const WAIT = { two: 240, three: 480, again: 60, skip: 1200 };                  // ヒント 2・3・（3 の 2 回めから）・おまかせまでの秒
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), key = p => p.v.slice(2).join();

/* ヒントの時計と、◎★ の数え。q：謎の全体／run：セーブの run（{ 番号: [そばにいた秒, 自力の段, 最少の段, ヒント 3 を使った段] }）を、じかに書きかえる。
   毎コマ、q.step のあとで step(dt, me)。解き終えた謎を [{ p, self ◎, best ★ }] で返す */
export function makeTrack(q, run) {
  // いまの段の様子。path：通った形の列（前の形にもどったら、そこまで縮める）
  const look = p => {
    const first = p.k.begin(p, p.v[0]).join(), now = key(p);
    return {
      s: q.over(p) ? p.st.length : p.v[0], local: p.local, v: p.v, cost: null,
      path: now === first ? [first] : [first, ...new Array(Math.max(0, p.v[1] - 1)).fill(null), now]
    };
  };
  const list = q.list.filter(p => p.st.length), was = new Map(list.map(p => [p.id, look(p)])), last = {}, of = p => run[p.id] ||= [0, 0, 0, 0];
  const star = (p, s) => p.k.par?.(p, s) || 0, close = (p, me) => Math.min(q.dist(p, me) - (p.open ? 0 : p.r), ...p.sides.map(s => near(s, me)));
  return {
    step(dt, me) {
      const done = []; let best = null, d = 25;
      for (const p of list) {
        let t = was.get(p.id); const s = q.over(p) ? p.st.length : p.v[0];
        if (p.local !== t.local || s < t.s) { delete last[p.id]; if (p.local) run[p.id] = [0, 0, 0, 0]; else delete run[p.id]; was.set(p.id, t = look(p)); }
        if (s > t.s) {                                                                // 段が終わった：そばにいた時だけ、自分の分として数える
          const r = of(p), bit = 1 << t.s, used = t.cost ?? t.path.length;
          if (s === t.s + 1 && q.dist(p, me) < p.r + 40 && !(r[3] & bit)) { r[1] |= bit; if (used <= star(p, t.s)) r[2] |= bit; }
          if (q.over(p)) { const all = (1 << p.st.length) - 1; done.push({ p, self: r[1] === all, best: r[2] === all }); delete run[p.id]; }
          was.set(p.id, look(p)); continue;
        }
        if (p.v !== t.v) {
          const b = key(p), i = t.path.lastIndexOf(b); if (i >= 0) t.path.length = i + 1;
          else { for (let n = t.v[1] + 1; n < p.v[1]; n++) t.path.push(null); t.path.push(b); } t.v = p.v;
        }
        if (q.live(p)) { if (p.k.cost) t.cost = p.k.cost(p, q); const e = close(p, me); if (e < d) { d = e; best = p; } }
      }
      best ||= list.find(p => p.id === 63 && p.k.shut?.(p, q) === false && q.live(p));   // 63 は、島じゅうを見てまわる。ほかの謎のそばにいない時も、数える
      if (best) of(best)[0] += dt; return done;
    },
    // ヒントの残り秒（0 なら使える）：{ two, three, skip }
    left(p) {
      const sec = run[p.id]?.[0] || 0;
      return {
        two: Math.max(0, WAIT.two - sec), three: Math.max(0, WAIT.three - sec, (last[p.id] ?? -1e9) + WAIT.again - sec),
        skip: Math.max(0, WAIT.skip - sec)
      };
    },
    // ヒント 3 とおまかせを使った：この段には ◎ も ★ も付かない
    used(p) { const r = of(p); r[3] |= 1 << p.v[0]; last[p.id] = r[0]; }
  };
}

// ── 絵 ──
/* 手帳の絵の名前 '番号.段.板'＋「+」＋「:本体」から、見えていた物を作り直す。盤が変わっていて合わない時は null */
export function recall(q, text) {
  const [, id, s, board, lit, , tail] = /^(\d+)\.(\d)\.([a-z0-9]+)(\+?)(:(.*))?$/.exec(text) || [], p = q.site(+id); if (!p?.st[s]) return null;
  let body = tail?.split(',').map(Number); if (!body || body.length !== p.k.size || body.some((n, i) => !(n <= p.k.max(p, +s, i)))) body = p.k.begin(p, +s);
  const then = { ...p, v: [+s, 0, ...body], bad: [], slides: null, lean: null, own: {} };
  return { p, s: +s, board, view: p.k.view(then, +s, body, k => k === 'lit' ? !!lit : k === board, q) };
}

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
// ことばの働き：高さのちがう 5 本の棒が、どう変わるか
const WORK = {
  波: l => [...l].reverse(), 山: ([a, ...r]) => [a % 5 + 1, ...r], 渦: ([a, ...r]) => [...r, a], 魚: ([a, b, c, d, e]) => [e, b, c, d, a],
    木: ([a, b, c, d, e]) => [a, c, e, b, d]
};
const ticks = n => '●'.repeat(n) + '○'.repeat(5 - n), clock = sec => `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, '0')}`;

/* 手帳と、謎の札。get()：いまの { quest, save, track, me }／look：種類の見た目（sketch）の一覧／icon：記号を描く関数（parts.js）／onHint(p, 手)：ヒント 3 の光る輪を出す */
export function makeNotes({ get, page, card, look, icon, onHint }) {
  // 記号の名前の列を、横にならべた絵
  const glyphs = (names, size = 26, color = '#ffe2b8') => {
    const c = el('canvas', 'glyphs'); c.width = (names.length * size + 8) * 2; c.height = (size + 8) * 2; c.style.width = c.width / 2 + 'px';
    c.style.height = c.height / 2 + 'px';
    const g = c.getContext('2d'); g.scale(2, 2); names.forEach((n, i) => icon(g, n, 4 + size * (i + 0.5), 4 + size / 2, size * 0.86, color)); return c;
  };
  const works = name => {
    const c = el('canvas', 'glyphs'), g = c.getContext('2d'), a = [2, 4, 1, 5, 3]; c.width = 340; c.height = 72; c.style.width = '170px';
    c.style.height = '36px'; g.scale(2, 2); g.fillStyle = '#ffe2b8';
    [a, WORK[name](a)].forEach((l, k) => l.forEach((h, i) => g.fillRect(k * 104 + 4 + i * 12, 33 - h * 6, 9, h * 6)));
    icon(g, '矢', 85, 20, 26, '#9fc4ff', Math.PI / 2); return c;
  };
  // 種類の sketch の絵を、暗い板に描く。canvas は正方形
  const paint = (canvas, p, view, board, dark = 0.72) => {
    const c = canvas.getContext('2d'), w = canvas.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, w); c.scale(w / 256, w / 256);
    c.fillStyle = `rgba(14,22,36,${dark})`; c.beginPath(); c.roundRect(2, 2, 252, 252, 14); c.fill();
    c.save(); look[p.kind].sketch(c, view, 256, board); c.restore();
  };
  const spots = [...PUZZLES.map(p => p.id), ...DECOR.map((_, i) => 100 + i)];
  // 解いた謎の印：◎ 自分の力で／★ いちばん少ない手で
  const medals = id => { const { save } = get(); return (save.self.includes(id) ? ' ◎' : '') + (save.best.includes(id) ? ' ★' : ''); };
  const shut = p => p.k.shut?.(p, get().quest), known = p => !shut(get().quest.site(p.id)) && (get().quest.flags.has('w0') || get().save.near.includes(p.id) || get().quest.solved(p.id));
  // いま役に立つ絵：まだ解いていない（おさらい中もふくむ）謎の、いまの段の物。近い順
  const pictures = only => {
    const { quest: q, save, me } = get();
    return save.seen.map(t => recall(q, t)).filter(n => n && !q.over(n.p) && (n.s === n.p.v[0] || n.p.k.old?.(n.p))
      && (!only || n.p === only)).sort((a, b) => near(a.p, me) - near(b.p, me));
  };
  const where = n => {
    const own = n.p.k.label?.(n.p, n.board); if (own) return own;
    const eyes = get().quest.eyes(n.p), i = eyes.findIndex(e => e.key === n.board);
    return i >= 0 ? '見る石' + (eyes.length > 1 ? ' ' + (i + 1) : '') : '石板' + ((n.p.slabs || []).length > 1 ? ' ' + (+n.board + 1) : '');
  };
  const figure = (n, name = true) => {
    const c = el('canvas'); c.width = c.height = 512; try { paint(c, n.p, n.view, n.board); } catch (e) { console.error(e); return ''; }   // 1 枚が描けなくても、手帳は開く
    const f = el('button', 'pic', c, el('span', '', name && !n.p.k.label?.(n.p, n.board) ? `${n.p.name}　${where(n)}` : where(n))); f.onclick = () => f.classList.toggle('big'); return f;
  };
  const lines = {
    帯() {
      const { quest: q } = get(); return REGIONS.map((r, i) => {
        const all = PUZZLES.filter(p => p.area === i && word.ribbonOf(p.id)), got = all.filter(p => q.solved(p.id)), said = q.flags.has('w' + i) && word.wordOf?.(i);
        return el(
          'section', '', el('h3', '', r.name, el('small', '', `　${got.length}/${all.length}`), ...(said ? [glyphs(said, 26, '#ffb35c')] : [])),
          el('div', 'row', ...got.map(p => word.ribbonOf(p.id)).filter(Boolean).map(s => el('span', 'strip', glyphs(s))))
        );
      });
    },
    絵() { const l = pictures(); return l.length ? [el('div', 'pics', ...l.map(n => figure(n)))] : [el('p', '', '石板や「見る石」の前に 2 秒立つと、見えた絵がここに写ります。')]; },
    ことば() {
      const { quest: q, save } = get(), l = Object.keys(WORK).concat('月').map(w => [w, save.signs.filter(t => t[0] === w)]).filter(([, l]) => l.length);
      if (!l.length) return [el('p', '', '丸でかこんだ記号を見つけると、見た場所を、ここに書きとめます。')];
      return l.map(([w, l]) => el('div', 'say', glyphs(['丸' + w], 40), el('span', '', [...new Set(l.map(t => q.site(parseInt(t.slice(2))).name))].join('、')), q.flags.has('w5') && WORK[w] && l.some(t => t.endsWith('!')) ? works(w) : el('span', 'blank', '意味：')));
    },
    謎() {
      const { quest: q } = get(); return [...REGIONS, { name: '島のどこか' }].map((r, i) => {
        const all = PUZZLES.filter(p => p.area === (i < 7 ? i : -1)), l = all.filter(known); if (!l.length) return '';
        return el('section', '', el('h3', '', r.name, el('small', '', i < 7 ? `　${all.filter(p => q.solved(p.id)).length}/${all.length}` : '')), ...l.map(d => {
          const p = q.site(d.id), over = q.solved(d.id);
          return el(
            'div', 'line', el('span', 'tick', ticks(d.diff)), el('span', 'name', d.name + (d.co ? '（2人）' : '')),
            el('span', '', over ? '✓' + medals(d.id) : `段 ${p.v[0]}/${p.of}`),
            d.id === 63 && !over ? button('ヒント', () => { page.closest('.panel').hidden = true; card.closest('.panel').hidden = false; showCard(p); }) : ''   // 炉を見つける前は、そばの札からひらけない
          );
        }), ...(l.length < all.length && i < 7 ? [el('p', '', `ほかに ${all.length - l.length} 個`)] : []));
      });
    }
  };

  // ── 謎の札：ヒントと、写した絵 ──
  let shown = null, open = {}, sure = false, drawn = '', told = '';                    // told：いま見せているヒント 1（止まっている所が変わったら、とじる）
  const stamp = p => { const { quest: q } = get(); return [q.live(p), q.over(p), q.needs(p), p.v[0]].join(); };
  const rows = [], button = (label, run) => { const b = el('button', 'pill', label); b.onclick = run; return b; };
  function showCard(p) {
    const { quest: q } = get(), over = q.over(p), k = p.k.hints || {}, tip = p.k.tip?.(p, q) || []; if (shown !== p || told !== tip[0]) open = {}; told = tip[0]; shown = p; sure = false; drawn = stamp(p);
    const mark = p.id < 64 && q.solved(p.id) ? '　クリア' + medals(p.id) : '';
    const left = el(
      'div', '', el('div', 'head', el('h2', '', p.name), button('とじる', () => { card.closest('.panel').hidden = true; })),
      el(
        'p', '',
        [p.diff ? ticks(p.diff) : '', over || p.of < 2 ? '' : `段 ${p.v[0] + 1}/${p.of}`, p.co ? '2人用（1人でも解けます）' : ''].filter(Boolean).join('　') + mark
      )
    ),
      pics = over ? [] : pictures(p);
    rows.length = 0;
    if (!over && q.live(p)) {
      const row = (label, wait, go) => {
        const b = button(label, go), t = el('p', 'hint'); left.append(el('div', 'ask', b, t)); rows.push({ b, t, wait }); return t;
      };
      const say = n => { open[n] = true; showCard(p); };
      const one = row('ヒント 1', () => 0, () => say(1)); if (open[1]) one.textContent = tip[0] || k.all || k[1] || 'まだ ありません。';
      const two = row('ヒント 2', () => get().track.left(p).two, () => say(2));
      if (open[2]) two.textContent = tip[1] || (p.id === 1 && !k.all ? '' : [k[p.id]].flat().at(p.v[0]) ?? [k[p.id]].flat()[0]) || 'まだ ありません。';   // 列なら、段ごとの文
      row('次の 1 手', () => get().track.left(p).three, () => {
        const next = p.k.answer(p, p.v[0], p.v.slice(2), q); if (next) get().track.used(p); onHint(p, next);
      });
      const skip = row('おまかせ', () => get().track.left(p).skip, () => {
        if (!sure) { sure = true; rows[3].b.textContent = '本当に進む'; skip.textContent = 'この段を、解けた形にして進みます。'; return; } get().track.used(p); q.win(p);
        card.closest('.panel').hidden = true;
      });
      left.append(el('p', '', '「次の 1 手」と「おまかせ」を使うと、◎ は付きません。' + (p.post ? '解いたあとで「もう一度あそぶ」と、取り直せます。' : '')));
    } else if (!over && q.needs(p)) left.append(el('p', '', '台のくぼみに合う物が、島のどこかにあります。くぼみの記号と、同じ記号を さがしてください。'));
    else if (over && p.post) left.append(el('p', '', '柱にさわると、もう一度あそべます。'));
    card.replaceChildren(left, ...(pics.length ? [el('div', 'pics', ...pics.map(n => figure(n, false)))] : [])); tick();
  }
  function tick() {
    if (!shown || card.closest('.panel').hidden) return; if (stamp(shown) !== drawn) { if (shown.id !== 63 || !get().quest.over(shown)) showCard(shown); return; }   // 63 は、終わりの場面が始まるまで、解けたと言わない
    for (const [i, r] of rows.entries()) {
      const w = r.wait(); r.b.disabled = w > 0; if (w > 0) r.t.textContent = `あと ${clock(w)}（${shown.id === 63 ? '遊んでいる時間' : 'そばにいる時間'}）`;
      else if (i === 2) r.t.textContent = 'さわる所が光ります。'; else if (/^あと/.test(r.t.textContent)) r.t.textContent = '';
    }
  }

  // ── 見つけた物を、セーブに書きとめる ──
  let beat = 0;
  return {
    known, medals, showCard, paint, show(tab) { page.replaceChildren(...lines[tab]()); page.scrollTop = 0; },
    // 0.5 秒ごと：そばを通った謎とかざり・見えた丸つきの記号
    step(dt) {
      if ((beat += dt) < 0.5) return; beat = 0; tick(); const { quest: q, save, me } = get();
      for (const n of spots) if (!save.near.includes(n) && (n < 100 ? shut(q.site(n)) ? 1e9 : q.dist(q.site(n), me) : near(DECOR[n - 100], me)) < 40) save.near.push(n);
      for (const p of q.list) if (q.up(p)
        && q.dist(p, me) < (p.open ? 0 : p.r) + 5) for (const [, w] of JSON.stringify(q.view(p)).matchAll(/丸([月魚山波渦木])/g)) this.sign(w, p);
    },
    // 丸つきの記号 w を、謎 p で見た（did：さわって、働きを知った）
    sign(w, p, did = false) {
      const { signs } = get().save, t = `${w}.${p.id}`; if (!signs.includes(t + '!') && (did || !signs.includes(t))) signs.push(did ? t + '!' : t);
    },
    // 石板・見る石の絵を写す（同じ板は、新しい物に入れかえる）。はじめて写した板なら true
    copy(p, board, s) {
      const { quest: q, save, me } = get(), name = `${p.id}.${s}.${board}`, body = p.v.slice(2), same = body.join() === p.k.begin(p, s).join(),
        old = save.seen.findIndex(t => t === name || t.startsWith(name + '+') || t.startsWith(name + ':'));
      if (old >= 0) save.seen.splice(old, 1); save.seen.push(name + (q.lit(me.x, me.z) ? '+' : '') + (same ? '' : ':' + body.join())); return old < 0;
    }
  };
}
