/* もふもふ冒険 2 のセーブ：この端末の中（localStorage）に 10 個まで。通信しない。空きは null。1 つのセーブ：
     id, name, at 保存した時刻／ed 5（v5 で開いた事がある。古いセーブは 0）
     solved 解いた謎／fires たき火／last 最後に寄ったたき火／placed 部品をはめた謎／items 道具の場所 { 番号: [x, z] }
     words 地域の言葉 0〜6／tuned 目ざめた部品／mid とちゅうの盤 { 番号: [段, 番, 本体…] }／day 1 日の中の時刻（ミリ秒）
     self ◎ の謎／best ★ の謎／run ヒントと印の数え { 番号: [そばにいた秒, 自力の段, 最少の段, ヒント 3 を使った段] }（段は 1・2・4・8 の和）
     near 40 m 以内を通った謎（かざりは 100＋番号）／seen 手帳の絵 '番号.段.板'＋「+」（かくし印も見えた）＋「:本体」／signs 丸つきの記号 '波.20'（さわったなら「!」）
   知らない項目と、形のおかしい物は、tidy が捨てる */
// 入れ物は v4 と分ける：開いたままの v4 の画面がセーブすると、知らない項目を捨てて書くため。はじめの 1 回だけ、v4 の入れ物（OLD）から読む
export const SLOTS = 10, KEY = 'adventure2:saves5', OLD = 'adventure2:saves';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', ALL = 71, BIG = 16777215, PICTURES = 160;   // 読み間違えやすい I・O・0・1 は使わない／謎 64＋地域の石 7
export const cleanName = v => String(v ?? '').replace(/[<>\n\r]/g, '').trim().slice(0, 12);

const list = v => Array.isArray(v) ? v : [], whole = max => n => Number.isInteger(n) && n >= 0 && n <= max;
const numbers = (v, max) => [...new Set(list(v))].filter(whole(max - 1)).sort((a, b) => a - b);
// { 番号: 値 } のうち、番号が max より小さく、値が ok の物だけ
const table = (v, max, ok) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => /^\d\d?$/.test(k) && +k < max && ok(x)));
// 手帳の絵：同じ板は、あとの物だけを残す
const pictures = v => {
  const m = new Map();
  for (const t of list(v)) {
    const k = typeof t === 'string' && /^(\d\d?\.[0-3]\.[a-z0-9]{1,2})\+?(:\d{1,8}(,\d{1,8}){0,7})?$/.exec(t)?.[1]; if (k && parseInt(k) < ALL) { m.delete(k); m.set(k, t); }
  }
  return [...m.values()].slice(-PICTURES);
};
const tidy = s => {
  if (!s || typeof s !== 'object') return null;
  const fires = numbers([0, ...list(s.fires)], 8), solved = numbers(s.solved, 64), words = numbers(s.words, 7), open = o => Object.fromEntries(
    Object.entries(o).filter(([k]) => !(+k < 64 ? solved.includes(+k) : words.includes(k - 64)))
  );
  const out = {
    id: String(s.id), name: cleanName(s.name) || '名前なし', ed: s.ed === 5 ? 5 : 0, solved, fires, last: fires.includes(s.last) ? s.last : 0, placed: numbers(s.placed, 64),
    items: table(s.items, 100, v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)), words, tuned: numbers(s.tuned, 100),
    mid: open(table(s.mid, ALL, v => Array.isArray(v) && v.length > 2 && v.length <= 10 && v.every(whole(BIG)))), day: s.day > 0 && s.day < 1e7 ? Math.round(s.day) : 0,
    self: numbers(s.self, 64).filter(n => solved.includes(n)), best: numbers(s.best, 64).filter(n => solved.includes(n)),
    run: open(table(s.run, 64, v => Array.isArray(v) && v.length === 4 && v[0] >= 0 && v[0] < 1e6 && v.slice(1).every(whole(15)))),
    near: numbers(s.near, 200), seen: pictures(s.seen), signs: [...new Set(list(s.signs))].filter(t => typeof t === 'string' && /^[月魚山波渦木]\.\d\d?!?$/.test(t)), at: +s.at || 0
  };
  for (const k in out.run) out.run[k] = [Math.round(out.run[k][0]), ...out.run[k].slice(1)]; return out;
};
export const fresh = name => tidy({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name, ed: 5, at: Date.now() });

export function load(store = localStorage) {
  let all = null, raw = null;
  try { raw = store.getItem(KEY) ?? store.getItem(OLD); all = raw === null ? [] : JSON.parse(raw); if (!Array.isArray(all)) throw new Error('形がちがう'); }
  catch (_) { all = []; try { if (raw) store.setItem(KEY + ':broken', raw); } catch (_) {} }   // 読めない中身は、上書きで消さないよう別の名前で残す
  return Array.from({ length: SLOTS }, (_, i) => tidy(all[i]));
}
// i 番を s に入れかえる（null なら空にする）。保存できなければ false（容量がない・プライベートブラウズなど）。その時、前の中身はそのまま残る
export function write(i, s, store = localStorage) {
  const all = load(store); all[i] = tidy(s);
  try { store.setItem(KEY, JSON.stringify(all)); return true; } catch (_) { return false; }
}
// 盤は、段と番が先に進んでいるほう
const ahead = (a, b) => { if (!a || !b) return a || b; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i] ? a : b; return a; };
const both = (a, b, pick) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, pick(a[k], b[k])]));
/* 自動セーブ：i 番が同じセーブのままなら、進みを足し合わせて書く（別の画面で進めた分を消さない）。
   true 書けた／false そのあいだに消されたか、別のセーブに入れかわっていた（もう書かない）／null 空きがなくて、いまは書けない（前の中身は残っている） */
export function keep(i, s, store = localStorage) {
  const old = load(store)[i], me = tidy(s); if (!old || !me || old.id !== me.id) return false;
  const sum = {}; for (const k of ['solved', 'fires', 'placed', 'words', 'tuned', 'self', 'best', 'near', 'seen', 'signs']) sum[k] = [...old[k], ...me[k]];
  return write(i, {
    ...me, ...sum, name: old.name, ed: Math.max(old.ed, me.ed), items: { ...old.items, ...me.items }, mid: both(old.mid, me.mid, ahead),
    run: both(old.run, me.run, (a, b) => a && b ? [Math.max(a[0], b[0]), a[1] | b[1], a[2] | b[2], a[3] | b[3]] : a || b), at: Date.now()
  }, store) || null;
}

/* 引き継ぎコード：12 バイト（版 2 と last／たき火／謎 64 個／地域の言葉／検算）を、32 文字で 20 文字にしたもの。
   名前・とちゅうの盤・道具の場所・◎★・手帳は入らない（部品は、もらった謎の所へ戻る）。v4 のコード（版 1：11 バイト・18 文字。言葉がない）も読める */
const check = b => b.slice(0, -1).reduce((h, v) => Math.imul(h ^ v, 167) + 91 & 0xffff, 7) >> 4 & 255;
export function toCode(s) {
  const b = new Array(12).fill(0); b[0] = 2 << 4 | s.last; for (const f of s.fires) b[1] |= 1 << f; for (const n of s.solved) b[2 + (n >> 3)] |= 1 << (n & 7);
  for (const n of s.words) b[10] |= 1 << n; b[11] = check(b);
  const bits = b.map(v => v.toString(2).padStart(8, '0')).join('') + '0000'; return bits.match(/.{5}/g).map(v => ABC[parseInt(v, 2)]).join('').replace(/(.{5})(?=.)/g, '$1-');
}
// 読めなければ null。読めたら { ed, solved, fires, last, words }（v4 のコードは ed 0：古いセーブと同じ扱い）
export function fromCode(text) {
  const t = String(text ?? '').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''), ed = { 18: 1, 20: 2 }[t.length]; if (!ed || [...t].some(c => !ABC.includes(c))) return null;
  const bits = [...t].map(c => ABC.indexOf(c).toString(2).padStart(5, '0')).join(''), n = 10 + ed, b = Array.from({ length: n }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  if (b[0] >> 4 !== ed || b[n - 1] !== check(b) || +bits.slice(n * 8)) return null;
  const on = (from, max) => Array.from({ length: max }, (_, i) => i).filter(i => b[from + (i >> 3)] >> (i & 7) & 1);
  const s = tidy({ solved: on(2, 64), fires: on(1, 8), last: b[0] & 15, words: ed === 2 ? on(10, 7) : [] });
  return { ed: ed === 2 ? 5 : 0, solved: s.solved, fires: s.fires, last: s.last, words: s.words };
}
