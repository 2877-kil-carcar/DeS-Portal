/* もふもふ冒険 2 のセーブ：この端末の中（localStorage）に 10 個まで。通信しない。
   1 つのセーブ = { id, name, solved: 解いた謎の番号, fires: 火をつけたたき火の番号, last: 最後に寄ったたき火, placed: 部品をはめた謎の番号, items: 道具を置いた場所 { 番号: [x, z] }, at: 保存した時刻 }。空きは null */
export const SLOTS = 10, KEY = 'adventure2:saves';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';                                       // 読み間違えやすい I・O・0・1 は使わない
export const cleanName = v => String(v ?? '').replace(/[<>\n\r]/g, '').trim().slice(0, 12);
const numbers = (v, max) => [...new Set(Array.isArray(v) ? v : [])].filter(n => Number.isInteger(n) && n >= 0 && n < max).sort((a, b) => a - b);
const tidy = s => {
  if (!s || typeof s !== 'object') return null;
  const fires = numbers([0, ...(Array.isArray(s.fires) ? s.fires : [])], 8);
  return { id: String(s.id), name: cleanName(s.name) || '名前なし', solved: numbers(s.solved, 64), fires, last: fires.includes(s.last) ? s.last : 0, placed: numbers(s.placed, 64), items: Object.fromEntries(Object.entries(s.items && typeof s.items === 'object' ? s.items : {}).filter(([k, v]) => /^\d\d?$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite))), at: +s.at || 0 };
};
export const fresh = name => tidy({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name, solved: [], fires: [0], last: 0, at: Date.now() });

export function load(store = localStorage) {
  let list = null, raw = null;
  try { raw = store.getItem(KEY); list = JSON.parse(raw); } catch (_) { try { if (raw) store.setItem(KEY + ':broken', raw); } catch (_) {} }   // 読めない中身は、上書きで消さないよう別の名前で残す
  return Array.from({ length: SLOTS }, (_, i) => tidy(list?.[i]));
}
// i 番を s に入れかえる（null なら空にする）。保存できなければ false（容量がない・プライベートブラウズなど）
export function write(i, s, store = localStorage) {
  const list = load(store); list[i] = tidy(s);
  try { store.setItem(KEY, JSON.stringify(list)); return true; } catch (_) { return false; }
}
/* 自動セーブ：i 番が同じセーブのままなら、進みを足し合わせて書く（別のタブで進めた分を消さない）。
   そのあいだに消されたり、別のセーブに入れかわっていたら、書かずに false を返す */
export function keep(i, s, store = localStorage) {
  const old = load(store)[i]; if (!old || old.id !== s.id) return false;
  return write(i, { ...s, name: old.name, solved: [...old.solved, ...s.solved], fires: [...old.fires, ...s.fires], placed: [...old.placed, ...(s.placed || [])], items: { ...old.items, ...s.items }, at: Date.now() }, store);
}

/* 引き継ぎコード：11 バイト（版と last／たき火／謎 64 個／検算）を、32 文字で 18 文字にしたもの。名前と道具の場所は入らない（部品は、もらった謎の所へ戻る） */
const sum = b => b.slice(0, 10).reduce((h, v) => Math.imul(h ^ v, 167) + 91 & 0xffff, 7) >> 4 & 255;
export function toCode(s) {
  const b = new Array(11).fill(0); b[0] = 1 << 4 | s.last; for (const f of s.fires) b[1] |= 1 << f; for (const n of s.solved) b[2 + (n >> 3)] |= 1 << (n & 7); b[10] = sum(b);
  let bits = b.map(v => v.toString(2).padStart(8, '0')).join('') + '00', out = ''; for (let i = 0; i < 90; i += 5) out += ABC[parseInt(bits.slice(i, i + 5), 2)];
  return out.replace(/(.{6})(?=.)/g, '$1-');
}
// 読めなければ null。読めたら { solved, fires, last }
export function fromCode(text) {
  const t = String(text ?? '').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (t.length !== 18 || [...t].some(c => !ABC.includes(c))) return null;
  const bits = [...t].map(c => ABC.indexOf(c).toString(2).padStart(5, '0')).join(''), b = Array.from({ length: 11 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  if (b[0] >> 4 !== 1 || b[10] !== sum(b) || bits.slice(88) !== '00') return null;
  const { solved, fires, last } = tidy({ fires: Array.from({ length: 8 }, (_, i) => i).filter(i => b[1] >> i & 1), solved: Array.from({ length: 64 }, (_, i) => i).filter(i => b[2 + (i >> 3)] >> (i & 7) & 1), last: b[0] & 15 });
  return { solved, fires, last };
}
