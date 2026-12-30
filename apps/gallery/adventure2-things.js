/* もふもふ冒険 2 の道具とかざり。描画も通信も含まない（描くのは adventure2-look-things.js）。
   持ち運ぶ道具（q.items）＝手に持てるのは 1 つ。置いた人が場所を知らせる。持っている人は、仲間の load で分かる（ITEM + 番号）
     ねむっている部品（sleep）は、火のそば・鐘・高い所で目ざめる（札 t番号）。持っている人の場所は全員に見えるので、どの端末も同じに進め、先に気づいた端末が札を立てる。
     黒い星は 2 段（氷 → 曇り）。氷だけとけた事は、置いた場所といっしょに [x, z, 1] で知らせる。
     shortcut: 氷だけとけた事はセーブに残らない（続きからは、また氷づけ）。残すなら、セーブの items を 3 つの数まで許す
   たき火の丸太：まん中で休む／スコップの印のあるはしで、道具をよぶ（湖の言葉のごほうび w2）
   かざり（q.toys）＝この端末の中だけで動き、部屋へは知らせない。鐘と灯る石は、さわった事を、大きな謎や石の輪（種類の touched）へ伝える。
     band に記号の名前の列（adventure2-parts.js の ICONS）を入れると、その物の上に帯が浮かぶ */
import { ITEMS, DECOR, LOGS } from './adventure2-list.js?v=5.00';
import { near } from './adventure2-kit.js?v=5.00';

export const ITEM = 2000, MELT = 6;                                                   // MELT：氷がとけるまでに、火に当たる秒
const WARM = 3, CHIME = 6, HEAR = 40;                                                 // 氷がとける、火までの m／鐘で目ざめる m・ふるえる m
// 曇り [うすれはじめる高さ, 晴れる高さ]（m）。13 は、台（38）へおりると、こくなる。14 は、岬のたき火（51）で氷がとけても、まだ晴れない
const HIGH = { 13: [37, 40], 14: [35, 55] };
const SLEEP = {
  ice: t => t.stir > 0 ? '氷づけ・しずくが落ちている' : '氷づけ', mute: t => t.shake > 0 || t.stir > 0 ? 'だまっている・ふるえている' : 'だまっている',
  fog: t => t.stir < 0.35 ? '曇っている' : t.stir < 0.75 ? '少し曇っている' : 'うっすら曇っている'
};
const finite = at => Array.isArray(at) && Number.isFinite(at[0]) && Number.isFinite(at[1]), round = v => Math.round(v * 10) / 10;
const between = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));             // a で 0、b で 1
// 丸太の、道具をよぶはし（反対のはしは、山のたき火では急な坂で、立てない）
export const logTip = l => ({ x: l.x - Math.cos(l.ry) * 0.55, z: l.z + Math.sin(l.ry) * 0.55 });

// makeQuest が 1 度だけ呼ぶ。q に道具とかざりの口を足し、{ aims(me)：さわれる物の列, step(dt, me) } を返す
export function addThings(q, w, base, out) {
  const count = {}; let crew = 0, carried = [];
  // step 目ざめの何段めか／melt 火に当たった秒／stir 目ざめそうな気配 0〜1／shake ふるえる残りの秒
  q.items = ITEMS.map((d, i) => {
    const at = base.items?.[i];
    return {
      ...d, home: { x: d.x, z: d.z }, i, step: 0, melt: 0, stir: 0, shake: 0, ...(finite(at) && w.heightAt(at[0], at[1]) > 0.3 ? { x: at[0], z: at[1] } : {})
    };
  });
  // n：同じ種類の中の番号（0〜5）／see：目の石が見ている所 { x, z }
  q.toys = DECOR.map(d => ({ ...d, n: (count[d.kind] = (count[d.kind] ?? -1) + 1), t: 9, on: false, band: null, see: null }));
  q.hold = -1; q.lamps = [];
  // いま地面にある道具か（部品は、もらえる謎を解いてから、はめるまで。だれかが持っていれば、地面にはない）
  q.lies = it => (it.from == null || (q.solved(it.from) && !q.flags.has('k' + it.to) && !q.solved(it.to))) && q.hold !== it.i
    && !q.others.some(o => o.load === ITEM + it.i);
  const holder = it => q.hold === it.i ? q.me : q.others.find(o => o.load === ITEM + it.i), where = it => holder(it) || (q.lies(it) ? it : null);
  // いまのねむり方：ice 氷づけ／mute だまっている／fog 曇っている／'' 起きている
  q.asleep = it => it.sleep && !q.flags.has('t' + it.i) ? it.sleep[it.step] : '';
  // 見て分かる「ようす」の言葉（文字の道具が使う）。なければ ''
  q.mood = t => {
    if (t.kind === 'totem' && t.see) {
      if (t.see === q.me) return 'こちらを見ている'; const deg = Math.round(Math.atan2(t.see.x - t.x, t.see.z - t.z) * 180 / Math.PI);
      return `北から${deg < 0 ? '東' : '西'}へ ${Math.abs(deg)}° のほうを見ている`;
    }
    return SLEEP[q.asleep(t)]?.(t) || '';
  };
  const share = it => out.item?.(it.i, [round(it.x), round(it.z), ...(it.step ? [it.step] : [])]);
  const place = (it, x, z) => Object.assign(it, w.heightAt(x, z) > 0.3 ? { x, z } : it.home);
  // 手に持っている道具を、足もとの少し前に置く
  q.putDown = me => {
    const it = q.items[q.hold]; if (!it) return; q.hold = -1; place(it, me.x + Math.sin(me.ry) * 0.7, me.z + Math.cos(me.ry) * 0.7); share(it); q.tell('put', it);
  };
  q.setItem = (i, at) => {
    const it = q.items[i]; if (!it || q.hold === i || !finite(at) || w.heightAt(at[0], at[1]) <= 0.2) return; Object.assign(it, { x: at[0], z: at[1] });
    if (it.sleep?.[at[2]] && at[2] > it.step) it.step = at[2];
  };

  // ねむりが 1 つさめる。最後の 1 つなら、目ざめる
  const rouse = it => { if (it.step < it.sleep.length - 1) { it.step++; it.stir = 0; q.tell('thaw', it); } else q.raise('t' + it.i); };
  const drowse = (it, how, at, dt) => {
    if (how === 'ice') {
      const d = q.flames.reduce((m, f) => Math.min(m, near(f, at)), 99); it.stir = between(d, 11, WARM); if (d < WARM && (it.melt += dt) >= MELT) rouse(it);
    } else if (how === 'fog') { const y = w.heightAt(at.x, at.z), [low, top] = HIGH[it.i]; it.stir = between(y, low, top); if (y >= top) rouse(it); }
    else it.stir = between(q.toys.reduce((m, t) => t.kind === 'bell' ? Math.min(m, near(t, at)) : m, 99), 16, CHIME);
  };
  const ring = bell => {
    for (const it of q.items) if (q.asleep(it) === 'mute' && where(it)) { const d = near(where(it), bell); if (d < CHIME) rouse(it); else if (d < HEAR) it.shake = 3; }
  };
  // 台：かけらの印が合って、目ざめていれば、はまる。だめなら、手の中でふるえる
  const fit = (it, p) => {
    const why = it.to !== p.id ? 'wrong' : q.asleep(it) ? 'asleep' : ''; if (why) { it.shake = 0.6; q.tell(why, it); return; } q.hold = -1; q.raise('k' + it.to);
  };
  /* 丸太へよぶ道具：ランタンとスコップを 1 つずつ。まだだれも動かしていない物から、近い順（四つのランタンの謎で置いた物を、うばわない）。
     自分の手か、丸太の 8 m 以内にある種類は、よばない */
  const absent = l => ['lantern', 'shovel'].map(kind => {
    const all = q.items.filter(t => t.kind === kind), moved = t => near(t, t.home) > 0.5;
    if (all.some(t => q.hold === t.i || (q.lies(t) && near(t, l) < 8))) return null; return all.filter(q.lies).sort((a, b) => moved(a) - moved(b) || near(a, l) - near(b, l))[0];
  }).filter(Boolean);
  const clear = s => w.normalAt(s.x, s.z)[1] > 0.8 && w.hits(s.x, s.z).every(([x, z, r]) => Math.hypot(x - s.x, z - s.z) > r + 0.4)
    && q.items.every(t => !q.lies(t) || near(t, s) > 1);
  const call = (l, me) => {
    for (const it of absent(l)) {
      const spots = Array.from({ length: 12 }, (_, k) => ({ x: l.x + Math.sin(k * Math.PI / 6) * 1.7, z: l.z + Math.cos(k * Math.PI / 6) * 1.7 }));
      const at = spots.find(clear) || me; place(it, at.x, at.z); share(it); q.tell('call', it);
    }
  };

  const aims = me => {
    const l = [], it = q.items[q.hold], add = (label, at, run) => l.push({ label, at, run });
    if (it?.to != null) for (const p of q.list) if (p.slot && near(p.slot, me) < 2.4 && !q.flags.has('k' + p.id) && !q.solved(p.id)) add('はめこむ', p.slot, () => fit(it, p));
    if (q.free()) for (const g of q.items) if (near(g, me) < 1.9 && q.lies(g)) add(`${g.to != null ? 'かけら' : g.name}を持つ`, g, () => { q.hold = g.i; q.tell('take', g); });
    for (const t of q.toys) if ((t.kind === 'bell' || t.kind === 'lamp') && near(t, me) < 2.2) add(t.kind === 'bell' ? '鐘をならす' : '石にさわる', t, () => {
      t.t = 0; t.on = !t.on; q.tell(t.kind, t); if (t.kind === 'bell') ring(t); q.touched(t.kind, t.n);
    });
    for (const g of LOGS) if (near(g, me) < 1.9) {
      const tip = logTip(g), dark = q.night > 0.5;
      if (q.flags.has('w2') && near(tip, me) < near(g, me) - 0.2 && absent(g).length) add('道具をよぶ', tip, () => call(g, me));
      else add(dark ? '朝まで休む' : '夜まで休む', g, () => q.rest(dark ? 0 : 1));
    }
    return l;
  };
  const step = (dt, me) => {
    if (q.hold >= 0 && q.others.some(o => o.load === ITEM + q.hold && o.first)) q.hold = -1;   // 同じ道具を同時に持った：first（id が先の人）のものになる
    // 仲間が、持ったまま部屋からいなくなった：最後に見えた所へ落ちる。あとから来る人のために、いちばん先の人が知らせる
    // （was：持ちはじめた時の、置いてあった所。ちがっていれば、もう置いてある）
    const had = carried, spot = it => it.x + ',' + it.z;
    if (q.others.length < crew) for (const { it, x, z, was } of carried) if (q.lies(it) && spot(it) === was) { place(it, x, z); if (!q.others.some(o => o.first)) share(it); }
    crew = q.others.length; carried = q.others.map(o => ({ it: q.items[o.load - ITEM], x: o.x, z: o.z })).filter(c => c.it)
      .map(c => ({ ...c, was: had.find(h => h.it === c.it)?.was ?? spot(c.it) }));
    for (const it of q.items) {
      if (it.shake > 0) it.shake -= dt; const how = q.asleep(it), at = how && where(it); if (at) drowse(it, how, at, dt); else it.stir = 0;
    }
    for (const t of q.toys) {
      t.t += dt; const d = near(t, me); if (t.kind === 'plate') { const on = d < 1.1; if (on && !t.on) t.t = 0; t.on = on; }
      if (t.kind === 'totem') t.see = q.night >= 0.6 ? q.site(63) : d < 26 ? me : null;   // 夜は 6 つとも、島の名まえの場所を見る
    }
    // 灯っているランタンの場所（地面・自分の手・仲間の手）
    q.lamps = q.items.filter(t => t.kind === 'lantern').map(t => holder(t) || t);
  };
  return { aims, step };
}
