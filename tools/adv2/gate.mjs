/* 設計 1.2 の「全種類に共通」の合格基準。種類の tools ファイル（tools/adv2/<種類>.mjs）と、できた盤を渡すと、だめな所の文の列を返す（空なら合格）。
   種類ごとの基準（最少の手数・候補の数など）は、その種類の check が見る */
import { bot, room, mulberry, KIND, BOARD, SITES, near } from './walk.mjs';

// SEC：考えないボットが、1 問を通すのにかかるべき秒（難しさごと）／DT：ヒント・はじめから・部屋の検査の 1 コマ（速さのため。解けるかは、60 と 20 コマで見る）
const SEC = [0, 0, 300, 900, 1800, 1800], TRIES = 61, DT = 1 / 30, base = (p, kit) => ({ placed: p.slot ? [p.id] : [], ...kit.base?.(p) }),
  start = p => ({ x: p.x + 0.6, z: p.z - (p.open ? 6 : p.r + 1.5) });
const tryIt = f => { try { return f() || ''; } catch (e) { return e.message.split('\n')[0]; } }, median = l => l.sort((a, b) => a - b)[l.length >> 1];
// 1 手する：at の物にさわれるまで近づいて、そちらを向いて、act（ボタンの名前か、(a, p) => {}）
export const play = (a, p, m) => {
  if (typeof m.act === 'function') { m.act(a, p); return; } const label = m.act || m.label;
  for (const stop of [1.3, 0.8, 0.4]) { a.go(m.at, stop); a.me.ry = Math.atan2(m.at.x - a.me.x, m.at.z - a.me.z); const k = a.q.aim(a.me); if (k?.label === label && near(k.at, m.at) < 0.5) break; }
  a.act(label);
};
// 全部の段を、solve（いまの段を 1 つ解く）で解く。段ごとの秒を返す
function through(solve, a, p) {
  const secs = [];
  for (let s = 0; s < p.st.length; s++) {
    const t = a.t; if (p.v[0] !== s) throw new Error(`段 ${s + 1} にならない`); solve(a, p); a.tick();
    if (!(a.q.solved(p.id) || p.v[0] === s + 1)) throw new Error(`段 ${s + 1} が解けない ${JSON.stringify(p.v)}`); secs.push(a.t - t);
    if (!a.q.solved(p.id)) a.settle(p);
  }
  return secs;
}

// 盤そのもの：段の数・データの形・別の解き手・片方だけ・ヒント
export function check(kit, kind, id) {
  const p = SITES[id], k = KIND[kind], st = BOARD[kind][id] || [], bad = [], said = [];
  const of = kit.spec[id]?.length || p.of; if (st.length !== of || st.some(s => !s)) return { bad: [`段が足りない（${st.filter(Boolean).length}/${of}）`], said };   // 段の数は、種類の spec が決める
  const a = bot(start(p), { base: base(p, kit) }), q = a.q, me = q.site(id);
  st.forEach((stage, s) => {
    const n = `段 ${s + 1}：`, r = kit.check(id, s, stage);
    said.push(`  ${s + 1} ` + Object.entries(r.values || {}).map(([a, b]) => `${a} ${b}`).join('・')); if (!r.ok) bad.push(n + '種類の基準に合わない');
    const b = k.begin(me, s);
    if (b.length !== k.size
      || !b.every((v, i) => Number.isInteger(v) && v >= 0 && v <= Math.min(16777215, k.max(me, s, i)))) bad.push(n + 'はじめの本体の形がおかしい');
    if (k.judge(me, s, b, q).ok) bad.push(n + 'はじめから解けている');
    const see = key => () => key === true || false, full = JSON.stringify(k.view(me, s, b, see(true), q)),
      none = JSON.stringify(k.view(me, s, b, see(false), q));
    if (full !== JSON.stringify(JSON.parse(full))) bad.push(n + 'view が、ただのデータでない');
    if (p.co && kit.half && full === none) bad.push(n + '見る石がなくても、全部見える');
    if (p.co && kit.half) {
      const h = ['a', 'b'].map(key => kit.half(stage, key, id, s)); said.push(`    片方だけの候補 a ${h[0] ?? '—'}・b ${h[1] ?? '—'}`);
      if (h.some(v => v != null && v < 6)) bad.push(n + '片方だけで、候補が 6 より少ない');
    }
  });
  if (!k.hints[1] || !(k.hints[id] || k.tip?.(me, q)?.[1])) bad.push('ヒントの文がない');
  if (k.hints[id] && Object.entries(k.hints).filter(([, t]) => t === k.hints[id]).length > 1) bad.push('ヒント 2 が、ほかの問と同じ'); return { bad, said };
}
// 遊べるか：ボットが 60 コマと 20 コマで解く・answer をたどると解ける・はじめからやり直せる・部屋の仲間にも解ける・考えないボットには時間がかかる
export function bots(kit, kind, id) {
  const p = SITES[id], k = KIND[kind], st = BOARD[kind][id] || [], bad = [], said = []; if (!st.length || st.some(s => !s)) return { bad: ['段が足りない'], said };
  for (const dt of [1 / 60, 1 / 20]) {
    const e = tryIt(() => {
      const a = bot(start(p), { base: base(p, kit), dt });
      said.push(`  ボット ${1 / dt | 0} コマ：${through(kit.solve, a, a.p(id)).map(t => t.toFixed(0)).join('・')} 秒`); if (p.post) a.go(p.post, 1.4);   // 解けたあと、盤から出られるか（門の庭の、星の部屋）
    });
    if (e) bad.push(`ボットが解けない（${1 / dt | 0} コマ）：${e}`);
  }
  const hint = tryIt(() => {
    const a = bot(start(p), { base: base(p, kit), dt: DT }), q = a.q, me = a.p(id);
    for (let n = 0; !q.solved(id); n++) {
      if (n > 300 * st.length) return '終わらない'; if (!q.ready(me)) { a.settle(me); continue; } const m = k.answer(me, me.v[0], me.v.slice(2), q);
      if (!m) return `段 ${me.v[0] + 1} で、次の手がない`; play(a, me, m);
    }
  });
  if (hint) bad.push('answer をたどっても解けない：' + hint);
  if (p.reset) {
    const e = tryIt(() => {
      const a = bot(start(p), { base: base(p, kit), dt: DT }), me = a.p(id), rnd = mulberry(id + 1);
      for (let n = 0; n < 6 && me.v[0] === 0; n++) {
        const l = kit.acts(a.q.view(me)); if (l.length) try { play(a, me, l[Math.floor(rnd() * l.length)]); } catch { /* 着けない手は、とばす */ }
      }
      if (me.v[0] === 0) { if (a.q.back(a.me)?.label === 'はじめから') a.back('はじめから'); else { a.go(me.reset, 1.2); a.q.aim(a.me)?.label === 'はじめから' && a.act('はじめから'); } } a.settle(me); kit.solve(a, me); a.tick();
      if (!(a.q.solved(id) || me.v[0] > 0)) return '解けない';
    });
    if (e) bad.push('はじめから、のあとで解けない：' + e);
  }
  // 部屋：仲間の端末にも届くか。2 人用は、仲間が遠い時（1 人で解く）と、道具に duo があれば、そばにいる時（2 人で解く）
  for (const close of !p.co ? [true] : kit.duo ? [false, true] : [false]) {
    const e = tryIt(() => {
      const r = room({ seed: id + 1, base: base(p, kit), dt: DT }), a = r.join(start(p)), b = r.join({ x: p.x + p.r + 200, z: p.z });
      if (close) b.me.warp(p.x + Math.min(p.r, 20) + 3, p.z);
      through(close && p.co ? (a, me) => kit.duo(a, b, me) : kit.solve, a, a.p(id)); r.wait(1.5); return b.q.solved(id) ? '' : '仲間の端末で解けていない';
    });
    if (e) bad.push(`部屋で（仲間が${close ? 'そば' : '遠く'}）：` + e);
  }
  for (const [name, f] of Object.entries(kit.dumb)) {
    const rnd = mulberry(id * 31 + 7), runs = st.map((stage, s) => {
      const l = [], t0 = performance.now(); while (l.length < TRIES && (l.length < 11 || performance.now() - t0 < 4000)) l.push(f(stage, rnd, id, s));
      return l;
    }), rate = runs.map(l => l.filter(r => r.win).length / l.length), sum = runs.reduce((n, l) => n + median(l.map(r => r.win ? r.sec : 1e9)), 0);
    said.push(`  考えないボット「${name}」：段ごとの当たり ${rate.map(r => (r * 100).toFixed(0) + '%').join('・')}　通して ${sum > 1e8 ? '解けない' : (sum / 60).toFixed(1) + ' 分'}`);
    if (sum < SEC[p.diff]) bad.push(`「${name}」が ${(sum / 60).toFixed(1)} 分で解く（${SEC[p.diff] / 60} 分以上のはず）`);
    // 前の段の解き方（近道）は、次の段からは通じないこと。1.2 の表が許す率は、その段の条件に書いてある
    if (name === '近道' && p.diff > 2) rate.forEach((r, s) => { if (s && r > (kit.spec[id][s].近道 ?? 0)) bad.push(`近道で、段 ${s + 1} が解ける（${(r * 100).toFixed(0)}%）`); });
  }
  return { bad, said };
}
