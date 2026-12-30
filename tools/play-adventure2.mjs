/* もふもふ冒険 2 を、答えを知らない人（とエージェント）が、文字だけで遊ぶ道具。遊ぶ人への案内は tools/adv2/PLAY.md。
     node tools/play-adventure2.mjs new 31 [--pair | --solo] [--night] [--part]      遊びの札と、はじめの見え方（2 人用の謎は、--pair か --solo をかならず書く）
     node tools/play-adventure2.mjs do k3f9 [--as B] [--later] "東へ押す ×2" "もどす"   順に動く。動きを書かなければ、見るだけ
     node tools/play-adventure2.mjs photo k3f9 a.png [--as B] [--wide | --look 北 | --title]   いまの所を、本物のページに写して 1 枚とる（遊びは進まない）。--look 見る向き／--title 題の画面
     node tools/play-adventure2.mjs hint k3f9 [--as B]／log k3f9                      ヒントを 1 段ひらく／遊んだ記録（JSON）
   本物の makeQuest・makePlayer を walk.mjs の体で動かす。出すのは、画面で見える物だけ（盤の文と動きの名前は、種類の道具が view だけから作る）。
   札のファイル（一時フォルダーの adv2-play/<札>）に入れるのは、謎の番号と、してきた動きの列だけ。毎回はじめから同じに動かし直すので、
   答えも盤も入っていない。1 時間ぶんの遊びで、動かし直しは 4 秒ほど。
   故障の中身は、adv2-play/broken に 1 行ずつ残る（読む時は、base64 → zlib.inflateRawSync）。遊ぶ人には「故障」とだけ言う */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DT = 1 / 30, SEE = 45, LIMIT = 900;                                             // 見わたせる広さ（m）／1 つの動きにかけてよい秒
const WAYS = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
const PHOTO = path.join(os.tmpdir(), 'claude/s/186516336498/scratchpad/v5/play');      // 写真を置いてよい、ただ 1 つの所
const LOUD = ['mirror', 'snow', 'stroke', 'plates'];                                  // 音の行を出す種類（ほかの種類の音は、図に見える事しか言わない）
const CREST = [...'浜森湖山谷丘岬'], PEAK = { x: -228, z: 363 };                         // 地域の紋（REGIONS の順）／山頂（adventure2.html の地図と同じ所）
const TOYS = { bell: '古い鐘', lamp: '灯る石', slab: '古い石板', totem: '目の石', plate: '丸い床', prints: 'だれかの足あと' };
const FORMS = '「北へ 5 m」「柱へ行く」「石板 1 を見る」「決め石にさわる」「さわる」「おく」「もどす」「はじめから」「待つ 10 秒」「浜のたき火へ飛ぶ」「手帳」「地図」「ヒント」';
const norm = t => String(t).normalize('NFKC').replace(/[\s「」]/g, '').toUpperCase();
const strip = l => l.map(n => n == null ? ' ' : { 棒: '｜', 四角: '□', 続く: '…', 丸: '○' }[n] || n).join('');   // 帯
const fail = t => Object.assign(new Error(t), { say: t });                            // 遊ぶ人に、そのまま言ってよい失敗

/* 種類が書いた文を、読みやすくする：図の右はしにある行の番号は、左はしへ。いま図に出ていない記号の説明（「■ 光る床」「？は数の見えない石」）は、はぶく */
export function tidy(t) {
  const kana = /[ぁ-ん]/, tail = / {3,}(\d{1,2})$/, l = t.split('\n'), rows = l.filter(s => !kana.test(s) && tail.test(s)), pic = l.filter(s => !kana.test(s)).join('');
  const move = rows.length && rows.every((s, i) => +tail.exec(s)[1] === i + 1);
  return l.flatMap(s => {
    if (!kana.test(s)) { const n = move && tail.exec(s); return move ? [(n ? n[1].padEnd(3) : '   ') + s.replace(tail, '')] : [s]; } if (!/^[（[■-⛿＃＿_？・＊]/.test(s)) return [s];
    const left = s.replace(/([■-⛿＃＿_？・＊])(?: ?は、?| )[^　。、）]*[　。、]?/g, (all, c) => pic.includes(c) ? all : '').replace(/[　、]+(?=）|$)/, ''); return left ? [left] : [];
  }).join('\n');
}

/* 1 つの遊び。run({ who, later, acts }) が 1 回ぶんの動きで、出す文の列を返す */
export async function open({ id, pair, night, part, few, fires }) {
  const { bot, room, near, w, PUZZLES, KIND, reached } = await import('./adv2/walk.mjs'), { play } = await import('./adv2/gate.mjs');
  const { ITEMS, STONES, LOGS } = await import('../apps/gallery/adventure2-list.js'), { FIRES, REGIONS, nightAt, makePlayer } = await import('../apps/gallery/adventure2-world.js');
  const { cellOf, gridAt, STEP } = await import('../apps/gallery/adventure2-kit.js'), { logTip } = await import('../apps/gallery/adventure2-things.js');
  const { hearthOpen, begun, chorus, porch, ISLAND, voices, vigil } = await import('../apps/gallery/adventure2-k-grand.js?v=5.00'), { dance, sang, GLANCE } = await import('./adv2/grand.mjs'), { ribbonOf, wordOf } = await import('../apps/gallery/adventure2-k-word.js?v=5.00'), { WAIT } = await import('../apps/gallery/adventure2-notes.js');
  const HINT = [0, 0, WAIT.two, WAIT.three];                                          // ヒント 1〜3 がひらく秒
  const site = [...PUZZLES, ...STONES][id], kit = (await import(`./adv2/${site.kind}.mjs`)).default, gift = ITEMS.find(t => t.to === id);
  // はじめの進み：部品がいる謎は、もらえる謎を解いた形（部品は島に落ちている）。地域の石と大きな謎は、そこまでの謎を解いた形（63 は、星の出る夜から）
  const big = id > 59 && id < 64, roam = id > 60 && id < 64;                           // roam：島じゅうに散らばる謎。はじめる所はたき火のそば、場所は浜のたき火から数える
  const all = f => PUZZLES.filter(f).map(p => p.id), base = {
    placed: part && gift ? [id] : [], day: night || id === 63 ? 676e3 : 0, words: big ? [0, 1, 2, 3, 4, 5, 6] : [],
    solved: id > 63 ? kit.base(site, few).solved : big ? all(p => p.id < id) : gift ? [gift.from] : []
  };
  if (fires) base.fires = [...new Set(base.solved.map(i => PUZZLES[i].area))].filter(a => a >= 0);   // 謎を解いた地域では、たき火にも火をつけてある（飛べる）
  const r = pair && room({ seed: id + 1, base, dt: DT }), users = (pair ? ['A', 'B'] : ['A']).map((name, i) => {
    const f = id === 62 ? { x: 262, z: -190 } : FIRES[0], face = KIND[site.kind].front?.(site).yaw, at = roam ? { x: f.x + 1.5 - i * 1.5, z: f.z - 3 } : face != null ? { x: site.x + Math.sin(face) * (site.r - 1.5) + Math.cos(face) * (0.6 - i * 1.5), z: site.z + Math.cos(face) * (site.r - 1.5) - Math.sin(face) * (0.6 - i * 1.5) } : { x: site.x + 0.6 - i * 1.5, z: site.z - (site.open ? 6 : site.r + 1.5) }, a = r ? r.join(at) : bot(at, { base, dt: DT }), p = a.p(id);
    if (face != null) a.me.ry = face - Math.PI;                                       // 石の正面を向いて始める（山の石は、北がたき火）
    // near ヒントの時計／hint ひらいた段／ring 前に輪を出した時／said この回に文を出した板／queue ためた動き／stage この人が最後に見た段
    // danced もうお祝いを見た柱（はなれるまで）／view・film 63 の炉で、前のコマに見えていた物・終わりの場面を、まだ出していないか
    // title 終わりの場面で、いま止まっている所（'sky' 空の踊り・'name' 題の前。その前と後は null）／said63 題に入った字の数／miss 返事をさがして、ちがう所にさわった数／lit 名まえが分かったあとの、五つの光（前のコマの vigil）
    // kin・home 63 へ歩く間についてきた光の数・炉に着いたか／sung ひとりでに踊った時刻
    // more いま押した物が、押しつづけられるか／plan（later の中だけ）動くかわりに、用事を書きためる列
    const u = { name, a, q: a.q, me: a.me, p, v: p.v, news: [], notes: new Map(), said: new Set(), queue: [], near: 0, hint: 0, ring: -1e9, stage: 0, end: Infinity, more: false, seen: new Set(), danced: new Set(), view: null, film: false, title: null, said63: 0, miss: 0, lit: null, kin: 0, home: false, sung: 0 }, { aim, restart } = a.q;
    a.q.aim = me => { const k = aim(me); return k && { ...k, run() { u.more = !!k.more; if (!a.q.solved(id)) row(p.v[0]).押す++; k.run(); } }; };   // 「さわる」を押した数をかぞえる
    a.q.restart = () => { const { v } = p; restart(p); if (p.v !== v) { row(v[0]).はじめから++; u.v = p.v; } }; return u;   // 石からでも、「おく」のボタンからでも、はじめからの数をかぞえる
  });
  const rows = [], hints = [], row = s => rows[s] ||= { 秒: 0, 手: 0, 押す: 0, まちがい: 0, もどす: 0, はじめから: 0, ヒント: 0 };
  let moves = 0, boards = 0, actor = users[0];

  // ── 見える物を、文にする ──
  const way = (u, at) => {
    const x = u.me.x - at.x, z = at.z - u.me.z, d = Math.hypot(x, z); if (d < 0.8) return 'すぐそこ';
    return `${WAYS[(Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8]}へ ${d < 10 ? d.toFixed(1) : Math.round(d)} m`;
  };
  const text = (u, key) => tidy(String(kit.text(u.q.view(u.p), key) || '').trimEnd());
  const close = u => near(u.p, u.me) < u.p.r + 15 || u.q.dist(u.p, u.me) < 15;
  const grid = u => u.q.up(u.p) && kit.grid?.(u.q.view(u.p));
  const cell = (u, at) => { const g = grid(u), c = g && cellOf(u.p, g, at); return c ? 'ABCDEFGHIJKL'[c[0]] + (c[1] + 1) : ''; };
  const count = (name, l, i) => l.length > 1 ? `${name} ${i + 1}` : name, side = (u, key) => {
    if (kit.side) return kit.side(u.q.view(u.p), key);
    const l = u.q.eyes(u.p), i = l.findIndex(e => e.key === key); return i >= 0 ? count('見る石', l, i) : count('石板', u.p.slabs || [], +key);
  };
  const sides = u => [...(u.p.slabs || []).map(s => ({ key: s.key, x: s.px, z: s.pz })), ...u.q.eyes(u.p)];   // 読む人の立つ所
  const sky = q => q.night < 0.05 ? '昼' : q.night > 0.95 ? '夜' : nightAt(q.now + q.rested * 1000 + 3000) > q.night ? '夕方' : '明け方';   // 画面の左上と同じ
  const called = (t, q) => t.to != null ? `かけら（印は ${t.mark}${q.mood(t) ? '・' + q.mood(t) : ''}）` : t.name;
  const board = ({ p }) => ({ name: '盤', at: p, stop: p.open ? 4 : p.id === 2 ? 8 : p.r + 1.5 });   // 2 は、盤が広く、石の輪の中まで入らないと読めない
  // まわりの物 { name, at, look 読む板, stop 近づく長さ }。遠くても出るのは、地図で分かる物（この謎・たき火・かけら）だけ。all：この謎の物は、どこからでも（「台へ行く」のため）
  function things(u, all) {
    const { q, me, p } = u, l = [], some = [], add = (name, at, look, stop = look ? 0.6 : 1.4) => l.push({ name, at, look, stop });
    const put = (name, at) => { if (near(at, me) < SEE) some.push({ name, at, stop: 1.4 }); };
    if (!roam && (all || !close(u))) l.push(board(u)); if (all && !roam) l.push({ name: 'まん中', at: p, stop: 0.6 });
    if (roam) for (const s of sides(u)) if (side(u, s.key) && (all || near(s, me) < SEE)) add(side(u, s.key), s, s.key);
    if (!roam && (all || near(p, me) < p.r + SEE)) {
      if (p.post) add('柱', p.post); if (p.reset) add('はじめからの石', p.reset); if (p.commit) add('決め石', p.commit);
      if (p.slot && !q.flags.has('k' + id) && !q.solved(id)) add(`台（印は ${p.slot.mark}・紋は ${CREST[PUZZLES[gift.from].area]}）`, p.slot); for (const s of sides(u)) add(side(u, s.key), s, s.key);
    }
    for (const t of q.items) if (q.lies(t)) { if (t.to != null) add(called(t, q), t); else put(t.name, t); }
    for (const t of q.toys) put(TOYS[t.kind] + (t.band && near(t, me) < 12 ? `（帯 ${strip(t.band)}）` : '') + (q.mood(t) ? `（${q.mood(t)}）` : ''), t);
    if (all) for (const t of u.seen) some.push({ name: TOYS[t.kind], at: t, stop: 1.4 });   // 前にそばを通ったかざりへは、遠くからでも行ける
    for (const o of LOGS) { put('丸太', o); if (q.flags.has('w2')) put('丸太のはし（印は スコップ）', logTip(o)); } for (const o of q.list) if (o !== p && (o.post || o.commit)) put(o.id < 64 ? `「${o.name}」の柱` : o.name, o.post || o.commit);
    for (const t of some.sort((a, b) => near(a.at, me) - near(b.at, me))) if (!l.some(o => o.name === t.name)) l.push(t);   // 同じ物は、近いほうだけ
    const i = FIRES.reduce((b, f, k) => near(f, me) < near(FIRES[b], me) ? k : b, 0); add(`たき火「${REGIONS[i].name}」`, FIRES[i]);
    for (const o of users) if (o !== u) add('仲間', o.me); return l;
  }
  // 解けたあとも、盤のそばへ行くだけの動きは使える（さわる動きは、何も起きない）
  const acts = u => (close(u) || roam) && (u.q.live(u.p) || (!big && u.q.over(u.p) && u.q.up(u.p))) ? kit.acts(u.q.view(u.p)) : [];
  // 「C3 をさわる」「2 番めの石に立つ」のように、マスの名前か数だけがちがう物は、1 つにまとめる
  const names = l => {
    const m = new Map(); for (const { name } of l) { const k = /[A-L]\d+|\d+/.exec(name)?.[0], t = k ? name.replace(k, '◇') : name; m.set(t, [...(m.get(t) || []), k]); }
    return [...m].flatMap(([t, k]) => k.length > 3 ? `${t}（◇＝${k.join(' ')}）` : k.map(k => t.replace('◇', k))).join('・');
  };
  function show(u) {
    const { q, me, p } = u, out = [], up = q.up(p) && (close(u) || roam), stage = q.over(p) ? 'クリア' : `${p.local ? 'おさらい　' : ''}段 ${p.v[0] + 1}/${p.of}`; u.stage = p.v[0];
    const got = u.said63; if (u.title === 'sky') return ['湖の上の夜空に、木・渦・星・渦・木の 5 つの字が、大きくならんでいる。遠くに、7 つのたき火の光の柱', 'ボタン：さわる＝「つづきを見る」（ここでも、写真がとれる）'];
    if (u.title && got < 5) return [`空に、題の絵：「もふもふと　${ISLAND.map((c, i) => i < got ? c : '○').join('')}雪の島」（○は、空いた所）。その上に、星が ${5 - got} つ、待っている。題の下に、飾り線。${got + 1} つめの空いた所が、ゆっくり明るくなったり暗くなったりしている`, 'ボタン：さわる＝「名まえを 1 字 呼ぶ」'];
    if (u.title) return ['空に、題の絵：「もふもふと　木渦星渦木雪の島」。字の上に、読み方「き・うず・ほし・うず・き」。しずかで、返事は聞こえない。それから、言葉が出た：「……島の返事は、もう ここにある。さがして、さわってみよう」',
      `見えている物：月・明るい星・オーロラ・7 つの光の柱・湖・山・題の字・題の下の飾り線${u.miss > 2 ? '（飾り線が、右のはしから、かすかに光っている）' : ''}。「月にさわる」のように書く（写真でも、たしかめられる）`];
    out.push(`${p.name}　${stage}　${p.diff ? `難 ${'●'.repeat(p.diff)}${'○'.repeat(5 - p.diff)}` : ''}${p.co ? '　2 人用' : ''}　`
      + `（${Math.round(u.a.t)} 秒・${sky(q)}${pair ? `・あなたは ${u.name}` : ''}）`);
    if (q.needs(p)) out.push('足りない物がある。台のくぼみが空いている'); if (up) out.push(text(u)); else if (q.up(p)) out.push('（盤は、ここからは、よく見えない）');
    for (const s of sides(u)) if (near(s, me) < 1.3 && !u.said.has(s.key)) { const t = text(u, s.key); if (t) out.push(`${side(u, s.key)}：\n${t}`); }
    const far = up && kit.sky?.(q.view(p), [me.x - p.x, me.z - p.z], me.y, FIRES.map((_, i) => i).filter(i => q.flags.has('w' + i)), chorus(q)); if (far) out.push(far);
    const song = !q.solved(63) && chorus(q), poles = song ? q.list.filter(o => o.post && q.solved(o.id) && near(o.post, me) < 60).sort((a, b) => near(a.post, me) - near(b.post, me)).slice(0, 4) : [];   // 画面で踊るのは、近い 4 本まで
    if (poles.length) out.push(`近くの、解けた柱 ${poles.length} 本（${poles.slice(0, 3).map(o => `「${o.name}」`).join('・')}${poles.length > 3 ? 'など' : ''}）の、どの上でも、5 つの字がならびかわるのを、くり返している（左から。はじめは、左の字がいちばん低く、右の字がいちばん高い）：${dance(ISLAND, song.word)}`);
    const o = roam ? FIRES[0] : p, e = o.x - me.x, n = me.z - o.z, at = cell(u, me) || `${roam ? '浜のたき火' : 'まん中'}から ${e < 0 ? '西' : '東'}へ ${Math.abs(e).toFixed(1)} m・${n < 0 ? '南' : '北'}へ ${Math.abs(n).toFixed(1)} m`;
    const rest = vigil(q), lamp = rest && [...FIRES, PUZZLES[63]].find(f => near(f, me) < 45);
    if (lamp) out.push(`${lamp.id === 63 ? '炉' : 'たき火'}の上に、五つの光が、消えずに浮かんでいる。左から高さ ${rest.down ? '5・4・3・2・1（下り階段）。その上に、字「木渦星渦木」' : '1・2・3・4・5（のぼり階段）'}`);
    const post = id === 63 && nearPost(u, 9); if (post) out.push(`そばに、解けた「${post.name}」の柱（「柱の光をよく見る」で、おどりを 1 拍ずつ見られる）`);
    const hand = q.hold >= 0 ? called(q.items[q.hold], q) + (q.items[q.hold].kind === 'lantern' ? '（火がともっている）' : '') : q.torch > 0 ? `火（あと ${Math.ceil(q.torch)} 秒）` : q.load ? '持ち上げた物' : 'なし';
    const k = q.aim(me), b = q.back(me), l = acts(u);
    out.push(`あなた：${at}　手に：${hand}`, 'まわり：' + things(u).map(t => `${t.name} ${way(u, t.at)}`).join('・'));
    out.push(`ボタン：さわる＝${k ? `「${k.label}」` : 'なし'}　おく＝${b ? `「${b.label}」` : 'なし'}`); if (l.length && !q.over(p)) out.push('できること：' + names(l));
    if (roam || q.needs(p) || !close(u)) out.push('飛べるたき火：' + CREST.filter((_, i) => q.flags.has('f' + i)).join('・') + (q.flags.has('w3') ? '　山頂へも飛べる' : '') + (hearthOpen(q) ? '　見つけた炉へも飛べる' : '')); return out;
  }

  // ── 毎コマ：起きた事を、その人に見えた文にして、ためる ──
  // 解けた時のお祝い（画面と同じ：柱の上。柱のない謎は、目の前。その謎から遠い人には、見えない）
  // くわしい形（1 拍ずつのならび）は、画面でも、よく見ないと読めない。ひと目で分かる事だけを書き、くわしい形は「柱の光をよく見る」で出す
  const lights = at => `${at}、五つの光がならびかわった（左からの、光の高さ。1 がいちばん低い）：${dance()}`, glance = (u, at) => `${at}、${GLANCE}${u.q.solved(63) ? `。1 拍ごとに、字も出た：${ISLAND.join('・')}` : ''}`;
  const nearPost = (u, max) => u.q.list.filter(o => o.post && u.q.solved(o.id) && near(o.post, u.me) < max).reduce((a, o) => !a || near(o.post, u.me) < near(a.post, u.me) ? o : a, null);
  const cheer = (u, o) => { u.danced.add(o.id); const last = o.id > 59 && o.id < 63 && begun(u.q); return last || u.q.dist(o, u.me) < o.r + 40 ? '\n' + glance(u, o.post ? '柱の上で' : '目の前で') + (last ? '\nそのあと、五つの光は 1 つに集まって、北の空へ飛んでいき、明るい星になった' : '') : ''; };
  const won = u => close(u) ? `解けた形：\n${text(u)}\n` : '';                          // 次の盤に変わる前に、画面では 0.9 秒見えている
  const SAY = {
    fire: (u, p, e) => e.say, torch: u => `火をもらった（${Math.round(u.q.full)} 秒で消える${u.q.full > 16 ? '。持っている間は、たき火へ飛べない' : ''}）`, out: () => '手の火が消えた', undo: () => '1 つもどした', full: () => '庭の中は、いま 2 人でいっぱい', bell: () => '鐘が鳴った',
    take: (u, t) => `${called(t, u.q)}を持った`, put: (u, t) => `${called(t, u.q)}を、足もとに置いた`, asleep: (u, t) => `かけらは、まだ ねむっている（${u.q.mood({ ...t, shake: 0 })}）`, wrong: () => 'このかけらは、この台に合わない', thaw: () => '氷が、とけた', call: (u, t) => `${t.name}が来た`, lamp: (u, t) => t.on ? '石が灯った' : '石の灯りが消えた',
    stage: (u, o) => o === u.p && (id === 63 ? `炉に火がついた。まわりの雪から、石の輪がせり上がった。次は 段 2/2${near(o, u.me) < 65 ? '\n五つの光は、火の上で、階段の形のまま、動かずに浮かんでいる' : ''}` : `${won(u)}${o.post ? '柱の石が灯った' : 'まわりの光が、大きくゆれて変わった'}。次は 段 ${o.v[0] + 1}/${o.of}`),
    f: () => 'たき火に火がついた', k: () => '台に、はまった', t: () => 'かけらが、目をさました', w: (u, o) => '地域の石が光りだした' + cheer(u, o), again: (u, o) => 'もう一度、最後まで解けた' + cheer(u, o),
    s: (u, o) => o.id === 63 ? ((u.film = true), '') : `${o === u.p ? won(u) : ''}謎「${o.name}」が解けた！${cheer(u, o)}${ribbonOf(o.id) ? `\n柱に帯が出た：${strip(ribbonOf(o.id))}` : ''}`,
    tone: (u, o, e) => { if (!LOUD.includes(o.kind)) return ''; const l = u.news.at(-1)?.startsWith('♪') ? u.news.pop() : '♪（1 がいちばん低い音）'; return `${l} ${e.pitch + 1}`; },
    // ゆれた物が見える人には、その行を。押した人には、だめだった事だけは分かる
    bad(u, p) {
      if (p !== u.p) return ''; if (u === users[0] && !p.local) row(p.v[0]).まちがい++;
      const { bad } = p, now = text(u).split('\n'); p.bad = []; const was = text(u).split('\n'); p.bad = bad;
      const l = close(u) ? now.filter(t => !was.includes(t)) : []; return l.length ? '合わなかった。ゆれた：\n' + l.join('\n') : u === actor && '合わなかった';
    },
    copy(u, p, e) {
      const t = p === u.p && text(u, e.board); if (!t) return ''; const name = side(u, e.board), key = `${name}（段 ${e.s + 1}）`, same = u.notes.get(key) === t && u.asked !== e.board;
      boards++; u.said.add(e.board); if (id === 63) u.notes.delete(key); u.notes.set(key, t); return same ? `${name}：手帳の絵と同じ` : `${name}（手帳に写した）：\n${t}`;
    }
  };
  // 終わりの場面：空の踊り → 題の空いた所の前（1 字ずつ呼び、島の返事をさがす）→ 浜
  const READ = ['き', 'うず', 'ほし', 'うず', 'き'], SKY = `字といっしょに、見ている所も空へ上がり、山をこえた。夜の空。湖の上で、5 つの字が大きく踊った（左から）：${dance(ISLAND, ISLAND)}`,
    NAME = `字が光って、静かに止まり、小さい星になった。夜空に、題の絵。始めるたびに見てきた画面と、同じ物：「もふもふと　名もなき雪の島」と、その下の飾り線
「名」のそばの小さい丸い月の、丸がほどけ、月が西の空へのぼっていった。この島に、はじめて月が出た
「名もなき」が、雪になって落ちた。題には、空いた所が 5 つ。5 つの星が、空で待っている`, END = `飾り線が、右のはしから 1 つずつ光って、字になった：${[...ISLAND].reverse().join('・')}。それから、金色の絵にもどった：雪をかぶった木・風のうず・きらめき・風のうず・雪をかぶった木
「木があって、風が うずまいて、まん中に 星。どちらの岸から 呼んでも、おなじ名まえ。」
「島は、ずっと名のっていた。あなたは、きょう、はじめて名まえで呼んだ。」
「島も、${pair ? 'みんな' : 'あなた'}の名まえを呼んだ。」その下に、はじめの画面で書いた、${pair ? '2 人の' : 'あなたの'}名まえ
謎「島の名まえ」が解けた！
気がつくと、はじまりの浜の、たき火の前にいる。たき火のむこうの、西の低い空に、出たばかりの月。たき火の上で、五つの光が、いつものお祝いのように名のった。1 拍ごとに、字も出た：${ISLAND.join('・')}。さいごは、いつものとおり、逆向きの階段。いつもなら、ここで消える。こんどは、消えない`;
  // 63 の炉の前で、時間をかけて見える事を、終わった時に文にする
  function hearth(u) {
    if (id !== 63 || !u.p.v[0]) return; const v = u.q.view(u.p), was = u.view || v; u.view = v;
    if (was.own && !v.own && v.here) u.news.push(sang(v)); if (u.film && !v.own) { u.film = false; u.title = 'sky'; if (u.q.night < 1) u.q.rest(1); u.news.push(SKY); return; }   // 画面と同じで、昼なら、夜になる
    if (v.back && !was.back && was.here && v.here && !u.title) u.news.push('山のむこうで、小さい音が 5 つ。音のたびに、炉の火が 1 回ずつ大きくなった。それから、5 つの字が、南から帰ってきた');
  }
  // 63：歩く間についてくる光・ひとりでの踊り
  function kin(u) {
    const { q, p, me, news } = u; if (id !== 63 || !begun(q)) return; const n = p.v[0] ? 0 : p.own.kin || 0, home = !p.v[0] && p.v[9] > 0;
    if (!home && n > u.kin) news.push(n < 2 ? `${q.night < 0.6 ? '高い空から' : '空の明るい星のほうから'}、小さい光が 1 つ、すうっと落ちてきて、少し先に浮かんだ。歩くと、${WAYS[(Math.round(Math.atan2(me.x - p.x, p.z - me.z) / (Math.PI / 4)) + 8) % 8]}のほうへ、先に立って進む` : `また 1 つ、光が落ちてきた。いま ${n} つ（低い方から、階段の形にならんでいる）`);
    if (home && !u.home && near(p, me) < 65) news.push(`雪をかぶった、火のない炉があった。${u.kin ? '先を行く光が、炉の上へうつって、' : '空から、光が落ちてきて、炉の上で、'}五つで、階段の形になった。そのまま、動かない`);
    if (p.own.sung && p.own.sung !== u.sung) news.push(lights('火の上で、待っていた五つの光が、ひとりでに動きだした。1 回だけ'));
    Object.assign(u, { kin: n, home, sung: p.own.sung || 0 });
  }
  // 終わりの場面の、題の前：声の数（voices）は、部屋のみんなで 1 つ。だれかが呼んだ字は、全員の題に入り、返事が見つかると、全員が浜のたき火の前へもどる
  function title(u) {
    const { q, me, news } = u, n = voices(q); if (u.title !== 'name') return;
    while (u.said63 < Math.min(5, n)) news.push(`♪ 星が 1 つおりて、題の ${++u.said63} つめの空いた所が、「${ISLAND[u.said63 - 1]}」になった。上に、読み方「${READ[u.said63 - 1]}」`);
    if (n > 5) { news.push(END); u.title = null; me.warp(FIRES[0].x + 0.31, FIRES[0].z - 2.38); me.ry = 0.63; u.lit = vigil(q); }   // 画面と同じ所・同じ向き（たき火と月が見える）
  }
  // 名まえが分かったあと、たき火の前で呼んだ：残っていた光が動き、階段の向きが変わる
  function vow(u) {
    const { q, me, news, lit } = u, now = vigil(q); u.lit = now; if (u.title || !lit?.f || now?.f || !FIRES.concat(PUZZLES[63]).some(f => near(f, me) < 45)) return;
    news.push(`${now.down ? '呼んだ声で' : voices(q) === 7 ? '返した声で' : '返ってきた声で'}、五つの光が 1 拍ずつ動いた。1 拍ごとに、字も出た：${ISLAND.join('・')}\n${dance(ISLAND, null, lit.down)}\n${now.down ? 'のぼり階段が、下り階段になった。光は消えずに、待っている' : '下り階段が、のぼり階段にもどった'}。近くの解けた柱の上でも、同じ 5 つの字が踊り、7 つのたき火の光の柱も、1 拍ごとに太くなった`);
    if (voices(q) === 7) news.push('それから、7 つの光の柱が、いっせいに明るくなった。空に、1 行：「島は、名のるたびに、返事を待っていた」');
  }
  // 題の前で、できる動き
  function film(u, t) {
    const { q, p, a } = u, wait = /^待つ(\d+)秒$/.exec(t); if (u.title === 'sky') { if (!wait && !/^(?:さわる|見る|つづき.*|次へ?)$/.test(t)) throw fail('いまは、終わりの場面。できるのは「つづきを見る」だけ'); u.title = 'name'; u.news.push(NAME); a.wait(8); return; }
    if (u.said63 < 5) { if (!wait && !/^(?:さわる|(?:名まえを)?1字呼ぶ|(?:名まえを)?呼ぶ)$/.test(t)) throw fail('いまは、題の前。できるのは「名まえを 1 字 呼ぶ」だけ'); p.k.speak(p, q, u.said63 + 1); a.wait(1); return; }   // 待っていても、ひとりでに進む
    const at = wait ? '' : /^(.+?)(?:に|を)?(?:さわる|見る)$/.exec(t)?.[1]; if (at == null) throw fail('いまは、題の前。「月にさわる」のように、見えている物の名前を書く');
    if (/飾り|線/.test(at) && !/光の?柱/.test(at)) { u.news.push('飾り線にさわった'); p.k.speak(p, q, 6); a.wait(9); return; }
    u.miss++; u.news.push(wait ? 'しずかなまま' : `${at}にさわった。小さい輪が広がって、消えた`); if (u.miss > 6 || wait?.[1] > 25) p.k.speak(p, q, 6); a.wait(1);
  }
  const stageOf = ({ q, p }) => q.over(p) ? -1 : p.v[0];
  function watch(u) {
    const { q, p, a, me } = u, s = row(u.v[0]); if (roam) for (const t of q.toys) if (near(t, me) < 40) u.seen.add(t); if (a.t > u.end) throw new Error('時間がかかりすぎ'); if (u === users[0] && !q.solved(id)) s.秒 += DT;
    if (q.live(p) && Math.min(q.dist(p, me) - (p.open ? 0 : p.r), ...p.sides.map(s => near(s, me))) < 25) u.near += DT; else if (id === 63 && q.live(p)) u.near += DT;   // 63 は、島じゅうを見てまわる間も数える（画面と同じ）
    if (p.v !== u.v) { if (p.seen === p.v && !u.skip) s.手++; u.v = p.v; }             // p.seen と同じ物なら、この端末で書いた盤
    for (const e of a.last) { const t = SAY[e.key.replace(/^([a-z])\d+$/, '$1')]?.(u, e.p, e); if (t) u.news.push(t); }
    hearth(u); kin(u); title(u); vow(u); for (const o of q.list) if (o.post) {                                  // 解けた柱に 5 m まで近づくと、もう 1 回お祝いをする（9 m はなれるまで、くり返さない）
      const d = near(o.post, me); if (d > 9) u.danced.delete(o.id); else if (d < 5 && q.solved(o.id) && !u.danced.has(o.id)) { u.danced.add(o.id); if (u.title == null) u.news.push(glance(u, `「${o.name}」の柱の上で`)); }
    }
  }
  for (const u of users) {
    const { a, p, q, me } = u, { step, drift } = a, drop = t => { a.send([]); u.queue = []; u.news.push(t); }; a.step = (x, z) => { step(x, z); watch(u); };
    /* ためておいた動き（--later）：仲間が動く間に、同時に進む。用事は { said 書いた言葉：順が来たら、その時の盤で、下の形にほどく }・{ sec 待つ }・{ to, stop, label★ 行って、さわる }・{ push: [番, 向き] 押す }。1 コマに 1 回だけ a.step する */
    a.drift = () => {
      const j = u.queue[0]; if (!j) { a.step(); return; } if (stageOf(u) !== j.stage) { drop('盤が変わったので、ためた動きをやめた'); a.step(); return; }
      if (j.said) { try { u.queue.splice(0, 1, ...later(u, j.said)); } catch (e) { if (!e.say) throw e; drop(`ためた「${j.said}」：${e.say}`); } a.step(); return; }
      if (j.sec != null) { a.step(); if ((j.sec -= DT) <= 0) u.queue.shift(); return; }
      const m = j.push && p.slides?.[j.push[0]], [x, z] = j.push ? STEP[j.push[1]] : []; j.from ??= a.t;
      try {
        if (a.t - j.from > 90 || a.t - j.near > 1.6) throw new Error(); if (j.push && (!m || p.slides.some(m => m && m.k < 1))) { a.step(); return; }   // ころがり終わるまで待つ
        if (!j.sent) {
          if (m) { const e = q.site(id).k.push(p, p.v[0], p.v.slice(2), q).half + 0.55; Object.assign(j, { to: { x: m.x + x * e, z: m.z + z * e }, stop: 0.2 }); }   // 押す物の、反対がわへ
          j.sent = true; a.send([{ to: j.to, stop: j.stop }]);
        }
        if (!a.idle) { drift(); if (a.idle && !j.label && !m) u.queue.shift(); return; } j.near ??= a.t; const v = p.v;
        if (m) { a.step(-x, -z); if (p.v !== v && p.seen === p.v) u.queue.splice(0, 1, { stage: stageOf(u), sec: 0.4 }); return; }
        const k = j.back ? q.back(me) : q.aim(me), d = near(j.to, me) || 1;
        if (k && (j.back || near(k.at || me, j.to) < 0.6) && (j.label.test?.(k.label) ?? k.label === j.label)) { u.queue.shift(); press(u, k, a.step); } else a.step((j.to.x - me.x) / d, (j.to.z - me.z) / d);
      } catch (e) { if (e.message) throw e; drop('ためた動きが、とちゅうでできなくなった'); a.step(); }
    };
  }

  // ── 動く ──
  // まっすぐ歩く（よけない）。着いたら true、進めなくなったら false
  const stride = (u, to) => {
    const { a, me, q, p } = u, late = a.t + near(to, me) + 5; let stuck = 0;           // late：石のかどで、行ったり来たりが続く時のため（1 m に 1 秒より遅ければ、やめる）
    while (near(to, me) > 0.12 && q.ready(p)) {
      if (a.t > late) return false; const d = near(to, me), k = d < 0.6 ? 0.4 : 1; a.tick((to.x - me.x) / d * k, (to.z - me.z) / d * k); stuck = d - near(to, me) < 0.2 * DT ? stuck + DT : 0;
      if (stuck > 1) return false;
    }
    return true;
  };
  /* 山頂のように、a.go の粗い道さがしに入らない所から：1.5 m のマスで、at までの道をさがして歩く。急な所は、下りだけ */
  const trek = (a, at) => {
    const { me } = a, S = 1.5, pad = 160, x0 = Math.min(me.x, at.x) - pad, z0 = Math.min(me.z, at.z) - pad, W = Math.ceil((Math.abs(me.x - at.x) + pad * 2) / S), H = Math.ceil((Math.abs(me.z - at.z) + pad * 2) / S);
    const pos = i => ({ x: x0 + (i % W + 0.5) * S, z: z0 + (Math.floor(i / W) + 0.5) * S }), cell = o => Math.floor((o.z - z0) / S) * W + Math.floor((o.x - x0) / S), high = i => { const o = pos(i); return w.heightAt(o.x, o.z); };
    const flat = i => { const o = pos(i); return w.normalAt(o.x, o.z)[1] > 0.74 && w.hits(o.x, o.z).every(([x, z, r]) => near({ x, z }, o) > r + 0.5); }, start = cell(me), goal = cell(at), prev = new Map([[start, start]]); let list = [start];
    while (list.length && !prev.has(goal)) {
      const next = []; for (const c of list) for (const d of [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W]) {
        const m = c + d; if (m < 0 || m >= W * H || Math.abs(m % W - c % W) > 1 || prev.has(m) || high(m) < 0.5) continue; const up = high(m) - high(c); if (up < -0.2 || (flat(m) && (flat(c) || up <= 0))) { prev.set(m, c); next.push(m); }
      }
      list = next;
    }
    if (!prev.has(goal)) return; const l = []; for (let c = goal; c !== start; c = prev.get(c)) l.unshift(pos(c)); l.forEach((o, i) => { if (i % 4 === 3) a.walk(o, 3, 12); });
  };
  // よけて歩く。盤の外から外へは、盤もよける
  const go = (u, at, stop) => {
    const { p, a, me } = u, out = q => near(p, q) > p.r + 0.4, avoid = [[p.x, p.z, p.r]]; if (near(at, me) > 70 && !reached(me)) trek(a, at);
    a.go(at, stop, { avoid: !p.open && near(at, me) < 70 && out(at) && out(me) && a.plan(at, stop, avoid) ? avoid : [] });
  };
  const press = (u, k, tick = u.a.tick) => {
    if (u.plan) { if (!k.at) throw fail('それは、ためておけない'); u.plan.push({ to: k.at, stop: 1.3, label: k.label }); return; }
    const own = k.label === 'もどす' || k.label === 'はじめから'; if (k.label === 'もどす') row(u.p.v[0]).もどす++; u.skip = own; k.run(); tick(); u.skip = false;
    if (k.label === 'はじめから') u.news.push('この段の、はじめの形にもどった');
  };
  const find = (u, name) => {
    const l = things(u, true), plain = t => norm(t.name.replace(/[（「].*/, '') || t.name), has = n => l.find(t => norm(t.name) === n) || l.find(t => plain(t) === n);
    const n = norm(name), ends = l.filter(t => plain(t).endsWith(n)), hit = has(n) || has(n.replace(/A$/, 1).replace(/B$/, 2)) || has(n.replace(/[A1]$/, '')) || (ends.length === 1 && ends[0]);
    if (!hit) throw fail(`「${name}」は、「まわり」に見あたらない（文にだけ出てくる物は、見るだけで、さわれない）`); return hit;
  };
  const touch = (u, t) => {
    if (u.plan) { u.plan.push({ to: t.at, stop: 1.3, label: /./ }); return; }
    for (const stop of [1.3, 0.8, 0.4]) {
      try { go(u, t.at, stop); } catch (e) { if (stop > 1) throw e; break; }           // ぶつかって、これ以上は近づけない
      const k = u.q.aim(u.me); if (k && near(k.at, t.at) < 0.6) { press(u, k); return; }
    }
    throw fail('さわったが、何も起きない');
  };
  function hint(u) {
    const { q, p } = u, k = p.k.hints, tip = p.k.tip?.(p, q), own = tip ? tip[1] : k[id > 1 || k.all ? id : 1], mark = tip ? tip[0] : p.v[0], fresh = (tip || Array.isArray(own)) && u.tipped !== mark, n = Math.min(3, (fresh ? tip ? 0 : Math.min(1, u.hint) : u.hint) + 1),
      wait = Math.max(HINT[n] - u.near, n === 3 ? u.ring + WAIT.again - u.near : 0);
    if (q.over(p)) return `ヒント 1：${tip?.[0] || k.all || k[1]}\nヒント 2：${[own].flat().join('／')}`;               // 解けたあとは、文を全部読める
    if (q.needs(p)) return '台のくぼみに合う物が、島のどこかにあります。くぼみの記号と、同じ記号を さがしてください。';   // 本物の画面（手帳の札）と同じ文
    if (!q.live(p)) return 'いまは、ヒントがない'; if (wait > 0) return `次のヒントは、この謎のそばに、あと ${Math.ceil(wait)} 秒いると、ひらく`;
    let t = (n === 1 ? tip?.[0] || k.all || k[1] : [own].flat()[p.v[0]] ?? [own].flat()[0]) || '（文は、まだない）';   // 列なら、段ごとの文
    if (n === 3) {
      const m = p.k.answer(p, p.v[0], p.v.slice(2), q); if (!m) return 'いまは、光る輪が出ない'; u.ring = u.near;
      const at = cell(u, m.at) || m.name || things(u).find(t => near(t.at, m.at) < 0.7)?.name; t = `${m.say ? m.say + '。' : ''}光る輪が出た：${at ? `${at}（${way(u, m.at)}）` : way(u, m.at)}`;
    }
    u.hint = n; u.tipped = mark; row(p.v[0]).ヒント++; hints.push({ 段: p.v[0] + 1, ヒント: n, 秒: Math.round(u.a.t) }); return `ヒント ${n}：${t}`;
  }
  // どの謎でもできる動き [形, する事]。上から順に見る
  const wait = (u, n) => { if (n > 600) throw fail('待てるのは、1 回に 600 秒まで'); u.a.wait(n); };
  const FREE = [
    [/^(?:まわりを)?見る$/, () => {}], [/^待つ(\d+(?:\.\d+)?)秒$/, (u, n) => wait(u, +n)], [/^跳ぶ$/, u => { u.me.jump(); wait(u, 0.9); }],
    [/^([東西南北]{1,2})へ(\d+(?:\.\d+)?)(?:M|メートル)$/, (u, d, n) => {
      const { me } = u, s = { x: me.x, z: me.z }, r = WAYS.indexOf(d) * Math.PI / 4; if (r < 0 || n > 200) throw fail('1 回に歩けるのは、八つの向きへ 200 m まで');
      if (!stride(u, { x: s.x - Math.sin(r) * n, z: s.z + Math.cos(r) * n })) throw fail(`${near(s, me).toFixed(1)} m 進んで、止まった`);
    }],
    [/^([東西])へ(\d+)M?[・、]?([南北])へ(\d+)M?の所(?:へ|へ行く)$/, (u, a, x, b, z) => {   // 島じゅうの謎だけ：地図の上の 1 点へ、道をさがして歩く
      if (!roam) throw fail('その書き方は、島じゅうが舞台の謎だけ'); go(u, { x: FIRES[0].x + (a === '西' ? +x : -x), z: FIRES[0].z + (b === '北' ? +z : -z) }, 3);
    }],
    [/^([東西南北])へ(\d+)マス$/, (u, d, n) => {
      const g = grid(u), c = g && cellOf(u.p, g, u.me), [x, z] = STEP['東西北南'.indexOf(d)]; if (!c) throw fail(g ? 'いまは、盤の外にいる' : 'この謎には、マス目がない');
      for (let i = 1; i <= Math.min(n, 12) && u.q.ready(u.p); i++) if (!stride(u, gridAt(u.p, g, c[0] + x * i, c[1] + z * i))) { const why = kit.why?.(u.q.view(u.p), cellOf(u.p, g, u.me) || c, [x, z]); throw fail(`${i} マスめで、止まった${why ? `（${why}）` : ''}`); }
    }],
    [/^([A-L])(\d\d?)(?:へ|へ行く|まで歩く)$/, (u, c, r) => {
      const { a, p, me } = u, g = grid(u), x = c.charCodeAt() - 65; if (!g) throw fail(close(u) ? 'この謎には、マス目がない' : '盤が遠い。「盤へ行く」で、近づいてから'); if (x >= g.w || r < 1 || r > g.h) throw fail('そのマスは、ない');
      const to = gridAt(p, g, x, r - 1), out = o => !cellOf(p, g, o);                 // 門の庭：外を回る道は、だまって歩かない（道は、自分で見つける物）
      if (p.kind === 'plates' && !out(me) && a.plan(to, 0.25)?.some(out)) throw fail('そこへは、庭の中だけを通っては行けない');
      try { a.go(to, 0.25); } catch (e) { if (e.name !== 'AssertionError') throw e; throw fail('そこへは行けない（物が立っているか、道がふさがっている）'); }
    }],
    [/^(?:.*の)?柱の(?:上の)?光を(?:よく)?見る$/, u => {                                // 画面では、柱に近づくたびに踊るので、よく見れば、1 拍ずつ読める
      const o = nearPost(u, SEE); if (!o) throw fail('そばに、解けた柱がない'); u.danced.add(o.id); if (near(o.post, u.me) > 4) go(u, o.post, 3.5); wait(u, 6.5); u.news.push(lights(`「${o.name}」の柱の上で`));
    }],
    [/^さわる$/, u => { const k = u.q.aim(u.me); if (!k) throw fail('ここには、さわれる物がない'); press(u, k); }],
    [/^(?:おく|置く)$/, u => { const k = u.q.back(u.me); if (k?.label !== 'おく') throw fail('置く物を持っていない'); press(u, k); }],
    [/^もどす$/, u => {
      const { a, q, p, me } = u, d = near(p, me);
      if (d >= p.r + 0.8 && p.hist.length) a.go({ x: p.x + (me.x - p.x) / d * p.r, z: p.z + (me.z - p.z) / d * p.r }, 0.6);   // 盤にのる
      const k = q.back(me); if (k?.label !== 'もどす') throw fail('いまは、もどせない'); press(u, k);
    }],
    [/^(?:台に(?:おく|置く)|はめこむ|はめる)$/, u => touch(u, find(u, '台'))], [/^(?:もう一度あそぶ|おさらいをやめる)$/, u => touch(u, find(u, '柱'))],
    [/^火をもらう$/, u => {
      const at = u.q.flames.reduce((a, b) => near(b, u.me) < near(a, u.me) ? b : a); if (near(at, u.me) > SEE) throw fail('見える所に、火はない');
      const k = !u.plan && (go(u, at, 1.6), u.q.aim(u.me));   // たき火は太いので、1.3 m までは寄れない向きがある
      if (k?.label === '火をもらう') press(u, k); else touch(u, { at });
    }],
    [/^(.+)へ飛ぶ$/, (u, name) => {                                                   // 画面の地図と同じ決まり
      const { q } = u, hearth = /炉/.test(name) && hearthOpen(q) && porch(PUZZLES[63]), peak = /山頂/.test(name) && PEAK, i = hearth || peak ? 0 : CREST.findIndex(c => name.includes(c)); if (i < 0) throw fail('飛べるのは、たき火だけ。「浜のたき火へ飛ぶ」の形で書く');
      if (peak && !q.flags.has('w3')) throw fail('山頂へは、まだ飛べない'); if (!hearth && !peak && !q.flags.has('f' + i)) throw fail('そのたき火には、まだ火がついていない（そばを通ると、つく）'); if (q.load || q.torch > 0) throw fail('火や、持ち上げた石を運んでいる間は、飛べない');
      const f = hearth || peak || { x: FIRES[i].x + 1.5, z: FIRES[i].z - 3 }; u.me.warp(f.x, f.z); u.a.tick();
    }],
    [/^はじめから$/, u => {
      const { q, p, me } = u, k = q.back(me); if (k?.label === 'はじめから') press(u, k);   // 門の庭の中では、「おく」のボタンが「はじめから」
      else if (q.live(p) && p.v.slice(2).join() === p.k.begin(p, p.v[0]).join()) u.news.push('もう、この段の、はじめの形'); else touch(u, find(u, 'はじめからの石'));
    }], [/^決める$/, u => touch(u, find(u, '決め石'))], [/^ヒント$/, u => { u.news.push(hint(u)); }],
    [/^おまかせ$/, u => {
      if (u.near < WAIT.skip) throw fail(`おまかせは、この謎のそばに、あと ${Math.ceil(WAIT.skip - u.near)} 秒いると、できる`);
      hints.push({ 段: u.p.v[0] + 1, ヒント: 'おまかせ', 秒: Math.round(u.a.t) }); u.q.win(u.p); u.a.tick();
    }],
    [/^地図$/, u => {                                                                // 画面の地図：たき火と、そばを通ったかざり（岬の言葉のごほうび）
      const spot = t => { const e = FIRES[0].x - t.x, n = t.z - FIRES[0].z; return `${e < 0 ? '西' : '東'}へ ${Math.abs(e).toFixed(0)}・${n < 0 ? '南' : '北'}へ ${Math.abs(n).toFixed(0)}`; };
      u.news.push('地図（浜のたき火からの m）　' + [...FIRES.map((f, i) => `${CREST[i]}のたき火 ${spot(f)}`), ...[...u.seen].filter(t => !['plate', 'prints'].includes(t.kind)).map(t => `${TOYS[t.kind]} ${spot(t)}`)].join('／'));
    }],
    [/^手帳$/, u => {
      const { p } = u, got = u.q.list.filter(o => !big && o.id < 64 && u.q.solved(o.id) && ribbonOf(o.id)).map(o => `${o.name}の帯：${strip(ribbonOf(o.id))}`);
      if (big) got.push(...CREST.flatMap((c, i) => u.q.flags.has('w' + i) && wordOf?.(i) ? [`${c}の言葉：${wordOf(i).join('')}`] : []));
      if (kit.story?.(p)) got.push(kit.story(p)); u.news.push('手帳　' + ([...[...u.notes].map(([k, v]) => `${k}：\n${v}`), ...got].join('\n') || 'まだ、何も写していない'));
    }],
  ];
  const NAMED = [                                                                     // 物の名前がいる形
    [/^(.+?)(?:を見る|を読む)$/, (u, name) => {
      const o = find(u, name); go(u, o.at, o.stop);
      if (o.look) {                                                                   // もう前に立っていた時も、中身を出す
        u.said.delete(o.look); u.asked = o.look; wait(u, 2.2); const t = !u.said.has(o.look) && SAY.copy(u, u.p, { board: o.look, s: u.p.v[0] }); if (t) u.news.push(t); u.asked = null;
      }
      if (!o.look || !text(u, o.look)) u.news.push(`${o.name}：近くで見ても、下に出ている事のほかに、分かる事はない`);
    }],
    [/^(.+?)(?:へ行く|へ|まで歩く)$/, (u, name) => { const o = find(u, name); if (near(o.at, u.me) <= o.stop) u.news.push('もう、そこにいる'); else go(u, o.at, o.stop); }],
    [/^(.+?)(?:にさわる|をさわる|を持つ|を取る|にはめる|にはめこむ|をならす)$/, (u, name) => touch(u, find(u, name))]
  ];
  // 動きの名前 → する事。「できること」（種類の acts）→ いまのボタンの言葉 → FREE → 「できること」の、終わりの所だけ（「A1 をさわる」）→ NAMED
  function once(u, t) {
    if (u.title) { film(u, t); return; }
    const b = u.q.back(u.me); if (b && norm(b.label) === t && ['逆に回す', '島を呼ぶ'].includes(b.label)) { press(u, b); if (b.label === '島を呼ぶ') u.a.wait(vigil(u.q).down ? 7 : 13); return; }
    const l = acts(u); let own = l.filter(o => norm(o.name) === t); const k = !own.length && u.q.aim(u.me); if (k && norm(k.label) === t) { press(u, k); return; }
    if (!own.length && /\d/.test(t) && !FREE.some(([f]) => f.test(t))) own = l.filter(o => norm(o.name).endsWith(t));
    if (own.length > 1) throw fail(`どれの事か、分からない：${own.map(o => o.name).join('・')}`);
    if (own.length) { const { act } = own[0]; const no = typeof act === 'function' ? act(u.a, u.p) : play(u.a, u.p, own[0]) ? false : null; if (no === false || typeof no === 'string') throw fail(`動かなかった${no ? `（${no}）` : ''}`); return; }
    for (const [form, run] of [...FREE, ...NAMED]) { const m = form.exec(t); if (m) { run(u, ...m.slice(1)); return; } }
    if (!close(u) && u.q.live(u.p) && kit.acts(u.q.view(u.p)).some(o => norm(o.name) === t)) throw fail('盤が遠い。「盤へ行く」で、近づいてから');
    throw fail(`その動きは、いまはできないか、書き方がちがう。「できること」の名前か、ボタンの言葉か、${FORMS} の形で書く`);
  }
  // 「A1 をさわる ×3」：同じ動きのくり返し。押しつづけられる物なら、まとめて 1 つの動きに数える
  function perform(u, said) {
    const t = norm(said), m = !acts(u).some(o => norm(o.name) === t) && /^(.+?)(?:[×X*](\d+)|(\d+)回)$/.exec(t), n = m ? +(m[2] || m[3]) : 1, stage = stageOf(u);
    if (n < 1 || n > 30) throw fail('くり返せるのは、1〜30 回'); u.more = false;
    for (let i = 1; i <= n && stageOf(u) === stage; i++) {
      if (i > 1 && u.more) u.a.wait(0.24); if (!u.plan && (i === 1 || !u.more)) moves++;        // 0.24：画面で押しつづけた時の間
      try { once(u, m ? m[1] : t); } catch (e) { if (n > 1 && e.say) throw fail(`${i} 回めで、${e.say}`); throw e; }
    }
  }
  const LOOKS = /(?:を見る|を読む)$|^(?:見る|手帳|地図|ヒント)$/;                              // 見るだけの動き：盤が変わったあとでも、する
  const NOPE = /^(?:ヒント|手帳|地図|おまかせ|跳ぶ|もどす|おく|置く)$|飛ぶ$/;
  /* --later の 1 つを、用事の列にする。動く所を、本当の体のかわりに、うつしの体と、書きためるだけの口（種類の act が使う a と同じ名前）で、1 度やってみる。
     盤の様子を見ながら動きを変える act や、書きためる口にない物を使う act は、ためておけない */
  function later(u, said) {
    const no = () => fail(`「${said}」は、ためておけない（ためられるのは、歩く・さわる・押す・待つ）`); if (NOPE.test(norm(said))) throw no();
    const l = [], me = Object.assign(makePlayer(w, u.me.x, u.me.z), { ry: u.me.ry }), end = () => l.findLast(j => j.to)?.to; let left = 3000;
    const add = j => { l.push(j); return true; }, go = (at, stop = 0.5) => { me.warp(at.x, at.z); return add({ to: { x: at.x, z: at.z }, stop }); }, a = {
      me, q: u.q, p: u.a.p, dt: DT, t: u.a.t, go, walk: go, wait: sec => add({ sec }), settle() {}, tick(x = 0, z = 0) { if (!left--) throw no(); me.step(DT, x, z); }, step: null, plan: () => null,
      act: label => add({ to: u.q.aim(me)?.at || end(), stop: 1.3, label }), use: (at, label, stop = 1.2) => go(at, stop) && a.act(label), push: (p, i, d) => add({ push: [i, d] }), back: label => add({ to: end() || { x: me.x, z: me.z }, stop: 1.3, label, back: true }),
      eye: (p, key) => go(u.q.eyes(p).find(e => e.key === key), 0.8) && a.wait(2.2) && u.q.view(p)
    };
    try { perform({ ...u, a, me, news: [], plan: l }, said); } catch (e) { throw e.say ? e : no(); }
    if (near(me, end() || u.me) > 0.3) go(me, 0.2); if (!l.length || l.some(j => !j.push && j.sec == null && !j.to)) throw no(); return l.map(j => ({ ...j, stage: stageOf(u) }));
  }

  if (id === 63) for (const u of users) for (const t of u.q.toys) u.seen.add(t);        // 63 から始める人も、かざりの場所は、もう知っている

  return {
    users, show: () => [kit.story?.(site), ...show(users[0])],
    run({ who, later: keep, acts: list }) {
      const u = users.find(u => u.name === who), { q, p, a, news } = u, out = [], stage = p.v[0], first = stageOf(u), left = i => i < list.length - 1; actor = u;
      if (list.length && u.stage !== stage) {
        const looks = list.filter(t => LOOKS.test(norm(t))); out.push('（仲間のおかげで、段が変わっていた' + (looks.length < list.length ? '。書いた動きは、していない。いまの盤を見て、もう一度書く）' : '）')); list = looks;
      }
      if (keep) {
        try { list.forEach((t, i) => { if (NOPE.test(norm(t)) || !(i || u.queue.length)) later(u, t); }); u.queue.push(...list.map(said => ({ said, stage: stageOf(u) }))); return [...out, `${list.length} つの動きをためた。仲間が次に動く時に、いっしょに始まる`]; } catch (e) {
          if (!e.say) throw e; return [...out, e.say];
        }
      }
      const quiet = list.length && list.every(t => ['ヒント', '手帳', '地図'].includes(norm(t)));
      if (u.queue.length && list.length && !quiet) { u.queue = []; a.send([]); out.push('（ためてあった動きは、やめた）'); }
      let skip = 0;
      for (const [i, t] of list.entries()) {
        if (stageOf(u) !== first && !LOOKS.test(norm(t))) { skip++; continue; } u.end = a.t + LIMIT;
        try { perform(u, t); } catch (e) {
          if (!e.say && e.name !== 'AssertionError') throw e;                         // 本当の故障
          out.push(...news.splice(0), `${i + 1} つめ「${t}」：${e.say || 'できなかった（そこへ行けないか、いまはさわれない）'}`, left(i) && '（のこりの動きは、していない）'); break;
        }
        if (!q.ready(p)) a.settle(p); out.push(...news.splice(0));
      }
      if (skip) out.push(`（盤が変わったので、のこりの ${skip} つの動きは、していない）`);
      if (pair && list.length && !quiet) a.wait(0.6); for (const o of users) if (!o.q.ready(o.p)) o.a.settle(o.p); u.end = Infinity; out.push(...news.splice(0));   // 仲間の画面にも、とどくまで
      if (!quiet) out.push(...show(u)); u.said.clear(); return out;                   // said は、次の自分の番まで（仲間の番に写した板を、2 回出さない）
    },
    // 遊んだ記録。動き：書いた動きの数（押しつづけた分は 1 つ）／手：盤の形が変わった数（もどす・はじめから、はふくまない）／押した回数：「さわる」のボタンを押した数
    log() {
      const { a, q, p } = users[0], over = q.solved(id), sum = k => rows.reduce((n, r) => n + (r?.[k] || 0), 0);
      return {
        謎: id, 名前: p.name, 二人: !!pair, 解けた: over, 段: `${over ? p.of : p.v[0]}/${p.of}`, 動き: moves, 手: sum('手'), 押した回数: sum('押す'), 秒: Math.round(a.t), まちがい: sum('まちがい'),
        もどす: sum('もどす'), はじめから: sum('はじめから'), 板を見た: boards, ヒント: hints, 段ごと: Array.from(rows, r => r && { ...r, 秒: Math.round(r.秒) })
      };
    },
    /* 写真のための、いまの様子（JSON にできる物だけ）。wide：見はらし（画面のボタンと同じで、盤の上にいる時だけ） */
    scene(who, wide, to) {
      const u = users.find(u => u.name === who), { q, p, me } = u, turn = WAYS.indexOf(to); if (to && turn < 0) throw fail(`向きは、${WAYS.join('・')} のどれか`);
      if (wide && p.open) throw fail('この謎には、見はらしがない（盤がなく、広い所に散らばっている）'); if (wide && q.peep) throw fail('のぞき窓に立っている間は、見はらしにできない。石からはなれてから');
      if (wide && q.field !== p) throw fail('見はらしは、盤の上か、盤のすぐそばに立っている時だけ（画面のボタンと同じ）。盤へ歩いてから、もう一度');
      const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));
      return {
        id, p: pick(p, ['v', 'flat', 'local', 'finished', 'hist', 'bad', 'shake', 'own']), mid: q.mid(), flags: [...q.flags], items: q.items.map(t => pick(t, ['x', 'z'])), toys: q.toys.map(t => pick(t, ['on', 'band'])),
        film: u.title && (u.title === 'sky' ? [9.2, 0] : [18.2, u.said63]), q: pick(q, ['hold', 'torch', 'full']), load: q.load && pick(q.load, ['id', 'i']), now: q.now, rested: q.rested, x: me.x, z: me.z, ry: me.ry, front: wide && !!p.k.front, look: turn >= 0 ? [Math.PI - turn * Math.PI / 4, id === 63 ? p.v[0] ? -0.12 : -0.45 : big || p.k.front ? 0.16 : 0.45] : wide && !p.k.front ? [Math.PI, 1.22] : p.k.front && (q.field === p || q.sees(p, 'a')) ? [p.k.front(p, me).yaw, 0.16] : id === 63 && p.v[0] && near(p, me) < 9 ? [0, 0.2] : id === 63 && !p.v[0] && !p.v[9] ? p.own.kin ? [Math.atan2(me.x - p.x, me.z - p.z), 0.05] : [me.ry + Math.PI, -0.3] : [me.ry + Math.PI, id === 63 && (!p.v[0] || q.solved(63)) ? -0.05 : 0.45]
      };
    },
    puts: () => r?.puts || 0,                                                         // 部屋への書きこみの数
    // 前と同じに動いたかを見る印（道具や盤が作り直されていれば、変わる）
    mark() {
      const now = users.map(u => [u.a.t.toFixed(2), u.me.x.toFixed(3), u.me.z.toFixed(3), u.p.v, [...u.q.flags]]);
      return crypto.createHash('sha256').update(JSON.stringify([now, users[0].p.st])).digest('hex').slice(0, 12);
    }
  };
}

// ── コマンド ──
const DIR = path.join(os.tmpdir(), 'adv2-play'), wrap = v => zlib.deflateRawSync(JSON.stringify(v)).toString('base64');
const unwrap = t => JSON.parse(zlib.inflateRawSync(Buffer.from(t, 'base64')));
const print = l => fs.writeSync(1, [].concat(l).filter(Boolean).join('\n') + '\n');
function note(e) {
  try { fs.appendFileSync(path.join(DIR, 'broken'), wrap([new Date().toISOString(), process.argv.slice(2), String(e?.stack || e)]) + '\n'); } catch { /* 書けなくても、中身は出さない */ }
}
function broken(e) {
  note(e);
  print('道具の故障。いまの動きは、なかった事にした。ちがう動きをためすか、係の人に「故障」と伝えてください'); process.exit(1);
}
// 2 人が同時にコマンドを打っても、1 つずつ進める
async function lock(file) {
  const dir = file + '.lock'; for (const end = Date.now() + 60000; ;) {
    try { fs.mkdirSync(dir); break; } catch {
      const s = fs.statSync(dir, { throwIfNoEntry: false }); if (s && Date.now() - s.mtimeMs > 90000) fs.rmSync(dir, { recursive: true, force: true });   // 止まったコマンドの残り
    }
    if (Date.now() > end) throw fail('いま、仲間が動いている。少し待って、もう一度'); await new Promise(ok => setTimeout(ok, 100));
  }
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
}
// 本物のページ（shot.mjs）を開いて、いまの様子を写し、1 枚とる。ページの時計は進むので、空が落ちついてから、もう一度写す。仲間の姿は写らない
function photo(scene, to) {
  const set = !scene ? "(document.getElementById('titlePanel').hidden = false, 0)" : `(s => {
    const q = a.quest, p = q.list[s.id]; for (const f of s.flags) q.raise(f, false, true); q.setRest(s.rested); a.shift = (a.shift || 0) + s.now - q.now;
    s.items.forEach((t, i) => Object.assign(q.items[i], t)); s.toys.forEach((t, i) => Object.assign(q.toys[i], t)); Object.assign(q, s.q, { load: s.load && { ...s.load, put() {} } });
    for (const i in s.mid) q.list[i].v = s.mid[i]; Object.assign(p, structuredClone(s.p), { was: null, rise: 9 }); q.events.length = 0; if (s.film) { a.film(...s.film, s.now); return; }
    if (Math.hypot(a.me.x - s.x, a.me.z - s.z) > 0.01) a.go(s.x, s.z); a.me.ry = s.ry; a.look(...s.look);
  })(${JSON.stringify(scene)})`;
  // ゲームの中の時間で 8.5 秒（1 コマは 0.05 秒まで。地名や「夜になった」の文字が消え、空が落ちつき、写した札のお祝いが終わるまで）
  const calm = 'new Promise(ok => { let t = 0, was = performance.now(); const f = n => { t += Math.min(n - was, 50); was = n; if (t > 8500) ok(); else requestAnimationFrame(f); }; requestAnimationFrame(f); })';
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.rmSync(to, { force: true });
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./adv2/shot.mjs', import.meta.url)), to, '--do', set, '--do', calm, '--do', set, ...(scene?.front ? ['--do', '(b => { if (b.getAttribute("aria-pressed") !== "true") b.click(); })(document.getElementById("wide"))', '--wait', '1800'] : ['--wait', '500'])], { encoding: 'utf8', timeout: 150000, windowsHide: true });
  if (r.status) note(new Error(`写真 ${r.stdout} ${r.stderr}`)); if (!fs.existsSync(to)) throw fail('写真がとれなかった。少し待って、もう一度');
  return [`写真をとった：${to}`, r.status && '（画面に誤りが出ている。係の人に「写真の誤り」と伝えてください）'];
}
async function main(arg) {
  const flag = k => { const i = arg.indexOf('--' + k); return i >= 0 && !!arg.splice(i, 1); }, value = k => { const i = arg.indexOf('--' + k); return i < 0 ? null : String(arg.splice(i, 2)[1]); };
  const who = (value('as') || 'A').toUpperCase(), look = value('look'), solo = flag('solo');
  const opt = { pair: flag('pair'), night: flag('night'), part: flag('part'), few: flag('few') }, later = flag('later'), wide = flag('wide'), first = flag('title'), [todo, key = '', ...acts] = arg;
  fs.mkdirSync(DIR, { recursive: true });
  if (!['new', 'do', 'hint', 'log', 'photo'].includes(todo) || acts.some(t => t.startsWith('--'))) {
    throw fail('使い方：new 番号 [--pair か --solo] [--night] [--part] [--few]／do 札 [--as B] [--later] "動き" …／hint 札／log 札／photo 札 名前.png [--wide か --look 北 か --title]（くわしくは PLAY.md）');
  }
  if (todo === 'new') {
    if (!/^\d{1,2}$/.test(key) || key > 70) throw fail('謎の番号は、0〜70'); opt.id = +key; opt.fires = true; const g = await open(opt); const { p } = g.users[0]; if (!p.st.length) throw fail('その謎は、まだできていない');
    if (p.co && !opt.pair && !solo) throw fail('この謎は 2 人用。2 人で遊ぶなら --pair、1 人で遊ぶなら --solo を付けて、もう一度（まだ、始まっていない）');
    const need = p.st.findIndex(s => s.part) + 1, tip = need && !opt.part && `（段 ${need} からは、島にある部品が要る。--part を付けて始めると、もう台にはまっている）`;
    const name = Array.from(crypto.randomBytes(4), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
    fs.writeFileSync(path.join(DIR, name), wrap({ opt, list: [], mark: g.mark() }), { flag: 'wx' }); print([`遊びの札：${name}`, tip, ...g.show()]); return;
  }
  const file = path.join(DIR, key); if (!/^[a-z0-9]{4}$/.test(key) || !fs.existsSync(file)) throw fail('その札は、ない');
  await lock(file); const d = unwrap(fs.readFileSync(file, 'utf8')), g = await open(d.opt), e = { who, later, acts: todo === 'hint' ? ['ヒント'] : acts };
  if (!g.users.some(u => u.name === who)) throw fail('その人は、いない（--as B は、--pair で始めた遊びだけ）'); for (const e of d.list) g.run(e);
  if (g.mark() !== d.mark) throw fail('謎か道具が作り直されたので、この遊びは続けられない。new からやり直してください'); if (todo === 'log') { print(JSON.stringify(g.log(), null, 1)); return; }
  if (todo === 'photo') {
    const name = path.basename(acts[0] || ''), file2 = path.join(PHOTO, `${key}-${name}`); if (!/\.png$/i.test(name)) throw fail('写真は「photo 札 a.png」のように、名前だけを書く');   // 札を付けて、ほかの遊びの写真とまざらないように
    const s = first ? null : g.scene(who, wide, look); fs.rmSync(file + '.lock', { recursive: true, force: true }); print(photo(s, file2)); return;   // とっている間も、仲間は動ける
  }
  const out = g.run(e); d.list.push(e); d.mark = g.mark(); fs.writeFileSync(file, wrap(d)); print(out);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  for (const k of ['log', 'info', 'warn', 'error', 'debug', 'trace', 'dir']) console[k] = () => {};   // 種類のファイルが書いた物も、出さない
  process.removeAllListeners('warning'); process.on('uncaughtException', broken); process.on('unhandledRejection', broken);
  main(process.argv.slice(2)).then(() => process.exit(0), e => { if (!e.say) broken(e); print(e.say); process.exit(1); });
}
