/* もふもふ冒険 2 の謎の見た目の入れ物。規則は adventure2-quest.js。ここは、その状態を毎コマ見て、形と光を合わせるだけ。
   共通で描く物：柱（難しさの刻み・段の灯り・2 人の記号）・はじめからの石・決め石・台・石板と見る石（種類の sketch の絵を貼る）・解けた光・解けた時のお祝い（五つの光）・段が変わる時に盤が沈んでせり上がる動き
   盤の中身は、種類の見た目 adventure2-look-<種類>.js の build が描く。近づいた物から 1 コマに 1 つずつ作り、遠い物（石は FAR、盤の中身は CLOSE）は描かない */
import { FIRES } from './adventure2-world.js?v=5.00';
import { TURN, PUZZLES } from './adventure2-quest.js?v=5.00';
import { ITEMS } from './adventure2-list.js?v=5.00';
import { ribbonOf } from './adventure2-k-word.js?v=5.00';
import { ISLAND, LETTERS, LOOP, BEAT, chorus, swell, vigil, voices } from './adventure2-k-grand.js?v=5.00';
import { makeParts } from './adventure2-parts.js?v=5.00';
import { makeThingLook } from './adventure2-look-things.js?v=5.00';
import relay from './adventure2-look-relay.js?v=5.00';
import snow from './adventure2-look-snow.js?v=5.00';
import ring from './adventure2-look-ring.js?v=5.00';
import plates from './adventure2-look-plates.js?v=5.00';
import echo from './adventure2-look-echo.js?v=5.00';
import mirror from './adventure2-look-mirror.js?v=5.00';
import tiles from './adventure2-look-tiles.js?v=5.00';
import stroke from './adventure2-look-stroke.js?v=5.00';
import trail from './adventure2-look-trail.js?v=5.00';
import count from './adventure2-look-count.js?v=5.00';
import scale from './adventure2-look-scale.js?v=5.00';
import star from './adventure2-look-star.js?v=5.00';
import word from './adventure2-look-word.js?v=5.00';
import grand from './adventure2-look-grand.js?v=5.00';

export const LOOK = { relay, snow, ring, plates, echo, mirror, tiles, stroke, trail, count, scale, star, word, grand };   // 手帳も、ここの sketch を使う
const FAR = 190, CLOSE = 90, SINK = 3, SLAB = { wide: 2.9, tall: 3.7, face: 0.45, mid: 2.2 }, clamp = v => Math.max(0, Math.min(1, v)), ease = v => {
  const t = clamp(v); return t * t * (3 - 2 * t);
};

export function makeProps(view, w) {
  const t = makeParts(view, w), { THREE, H, INK, mat, form, mesh, many, signs } = t, things = makeThingLook(t), cells = new Map(), busy = new Set();   // busy：お祝いの間の柱（帯をかくす）
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; varying vec3 vN,vV; void main(){ vU=uv; vec4 p=modelViewMatrix*vec4(position,1.); vec3 A=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz); vN=normalMatrix*normal; vN-=A*dot(vN,A); vV=p.xyz-A*dot(p.xyz,A); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 vU; varying vec3 vN,vV; void main(){ float f=abs(dot(normalize(vN),normalize(vV))),a=pow(1.-vU.y,1.7)*.3*f*f; gl_FragColor=vec4(vec3(1.5,1.05,.55)*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const beam = (g, x, z, thick, tall) => {
    const m = mesh(g, t.geo('beam', () => new THREE.CylinderGeometry(0.6, 1, 1, 16, 1, true).translate(0, 0.5, 0)), beamMat, x, H(x, z), z, false);
    m.scale.set(thick, tall, thick); m.visible = false; return m;
  };
  // 地域の言葉が解けた光／さわれる物の輪
  const sky = t.group(0, 0, 9999), pillars = FIRES.map(f => beam(sky, f.x, f.z, 0.8, 60)),
    ringAt = mesh(sky, form.hoop(0.62, 0.02), mat.warm, 0, -99, 0, false);
  const skies = Object.values(LOOK).filter(l => l.sky).map(l => l.sky(t));            // 島のどこからでも見える物（夜空の星など）。はじめに 1 度だけ作る

  // ── 柱と石。形は 1 回、記号は 1 回、段の灯りは 1 回の命令で描く ──
  function furniture(p) {
    const eyes = p.eyes || [], slabs = p.slabs || [], stones = [], marks = [], S = Math.PI, far = e => Math.hypot(e.x - p.x, e.z - p.z);
    const g = t.group(p.x, p.z, Math.max(p.r, ...eyes.map(far), ...slabs.map(far)));
    const stand = (e, wide, tall, deep, ry = S) => { stones.push([e.x, H(e.x, e.z) - 0.2, e.z, wide, tall + 0.2, deep, ry]); return H(e.x, e.z) + tall; };
    // 記号を南と北の面に。返り値は、色を変える時の番号
    const both = (e, name, up, size, deep, side = 0) => {
      const n = marks.length;
      for (const ry of [S, 0]) marks.push([name, e.x + Math.sin(ry) * deep + Math.cos(ry) * side, H(e.x, e.z) + up, e.z + Math.cos(ry) * deep, size, ry]);
      return n;
    };
    const lid = (e, name, up, size) => marks.push([name, e.x, H(e.x, e.z) + up, e.z, size, 0, true]);   // 石の上の面にも：見はらしで真上から見ても分かる
    let top = 0;
    if (p.post) {
      top = stand(p.post, 0.78, 1.9, 0.6); for (let i = 0; i < 5; i++) both(p.post, '棒', 1.4, 0.4, 0.35, (i - 2) * 0.12);
      if (p.co) both(p.post, '二人', 0.85, 0.46, 0.36);
    }
    if (p.reset) { stand(p.reset, 0.72, 0.85, 0.62); both(p.reset, 'はじめ', 0.5, 0.5, 0.37); lid(p.reset, 'はじめ', 0.89, 0.5); }
    if (p.commit) { both(p.commit, '決め', 0.52, 0.56, 0.51); lid(p.commit, '決め', 0.97, 0.66); }   // 決め石だけは、丸い台（はじめからの石や、部品の台と、形で見分ける）
    const slot = p.slot ? (stand(p.slot, 0.8, 0.8, 0.8), both(p.slot, p.slot.mark, 0.45, 0.36, 0.46, -0.19), both(p.slot, '紋' + '浜森湖山谷丘岬'[PUZZLES[ITEMS.find(t => t.to === p.id).from].area], 0.45, 0.3, 0.46, 0.2) - 2) : -1,   // かけらの印と、それがある地域の紋
      hollow = p.slot ? marks.push(['丸', p.slot.x, H(p.slot.x, p.slot.z) + 0.85, p.slot.z, 0.6, 0, true]) - 1 : -1;
    for (const b of [...slabs, ...eyes.map(e => ({ x: e.sx, z: e.sz, ry: e.ry }))]) stand(b, SLAB.wide, SLAB.tall, 0.75, b.ry);
    if (eyes.length || p.commit) {
      const d = many(g, form.disc, mat.stone, eyes.length + 1); if (p.commit) d.put(eyes.length, p.commit.x, H(p.commit.x, p.commit.z) + 0.38, p.commit.z, 0.5, 1.14, 0.5);
      eyes.forEach((e, i) => {
        d.put(i, e.x, H(e.x, e.z) + 0.02, e.z, 1.05, 0.16, 1.05); marks.push(['丸目', e.x, H(e.x, e.z) + 0.115, e.z, 1.5, e.ry + S, true]);
      });
    }
    const ribbon = marks.length, rock = many(g, form.block, mat.stone, stones.length || 1); stones.forEach((s, i) => rock.put(i, ...s));
    const ink = signs(g, ribbon + 14), draw = (i, c) => {
      const [name, x, y, z, size, ry, lie] = marks[i]; ink.put(i, name, x, y, z, size, ry, c, lie);
    };
    marks.forEach((_, i) => draw(i, INK.dim));
    const lamps = p.post && many(g, form.lump, mat.glow, p.of, false), light = p.post && beam(g, p.post.x, p.post.z, 0.2, 12);
    if (p.post) for (let i = 0; i < 5; i++) for (const k of [0, 1]) draw(i * 2 + k, i < p.diff ? INK.warm : INK.dark);
    const arts = slabs.map(b => ({ ...b, art: t.picture(g, b.x + Math.sin(b.ry) * SLAB.face, H(b.x, b.z) + SLAB.mid, b.z + Math.cos(b.ry) * SLAB.face, 2.4, b.ry) }));
    let was = '';
    return { g, arts, fit(q, time) {
      const over = q.solved(p.id), done = p.local ? (p.finished ? p.of : p.v[0]) : over ? p.of : p.v[0], set = q.flags.has('k' + p.id) || over,
        want = q.needs(p), sig = `${over}${done}${set}${want}${busy.has(p.id)}`;
      if (light) light.visible = over;
      if (want) draw(hollow, Math.sin(time * 3) > 0 ? INK.warm : INK.dim); if (sig === was) return; was = sig;
      if (lamps) for (let i = 0; i < p.of; i++) {
        lamps.put(i, p.post.x + (i - (p.of - 1) / 2) * (p.of > 4 ? 0.155 : 0.2), top + 0.08, p.post.z, p.of > 4 ? 0.07 : 0.09); lamps.tint(i, i < done ? INK.warm : INK.dark);
      }
      if (slot >= 0) for (const i of [slot, slot + 1, slot + 2, slot + 3, hollow]) draw(i, set || want ? INK.warm : INK.dim);
      // 解けた柱に、帯の切れはしが浮かぶ
      const r = over && p.post && ribbonOf(p.id);
      if (r) r.forEach((n, i) => {
        for (const [k, ry] of [S, 0].entries()) if (busy.has(p.id)) ink.hide(ribbon + i * 2 + k); else ink.put(
          ribbon + i * 2 + k, n, p.post.x + Math.cos(ry) * (i - (r.length - 1) / 2) * 0.3, top + 0.45, p.post.z, 0.36, ry, INK.warm
        );
      });
    } };
  }
  /* 石板の絵：形が変わった時だけ、0.15 秒に 1 回まで描き直す。前に立つと、画面に大きく出る（adventure2.html の showSheet）ので、石のほうは消す。見る石の絵は、画面にしか出ない */
  function paint(c, q, p, me, look, dt) {
    if ((c.wait = (c.wait || 0) - dt) > 0) return; c.wait = 0.15;
    for (const b of c.arts) {
      if (!q.up(p) || Math.hypot(b.px - me.x, b.pz - me.z) < 1.3) { b.art.visible = false; continue; } const v = q.view(p);
      b.art.draw(q.shown(p).s + JSON.stringify(v), (x, wide) => look.sketch(x, v, wide, b.key));
    }
  }

  /* 柱のお祝い：謎が解けるたびに、五つの光が柱の上で踊り、終わると帯に変わる（adventure2-parts.js の dance。言っている字は、島の名まえ）。0.5 秒で出て、5 拍で 4 秒、0.5 秒で消える
     始まる時：いま解けた時／解けた柱へ 5 m まで近づいた時（9 m はなれるまで、くり返さない）／炉で島を呼んだ時（60 m までの解けた柱が全部。呼んだ字のほうが踊る）
     柱がない謎と、柱が画面の見やすい所にない時（見はらしや、後ろを向いている時）は、カメラの 6 m 前で踊る
     名まえが分かってからは、そばのたき火（と炉）の上に、五つの光がずっと残る（k-grand の vigil）。下り階段なら、消えずに、だれかの返事を待っている */
  const dancers = Array.from({ length: 4 }, () => t.dance(sky)), P63 = PUZZLES[63], cheers = []; let round = null, sung = new Set(), close = new Set(), said = -1, tale = 0, moved = -9;   // tale 終わりの場面のあと、はじまりの浜で、島が名のり始める時（−1 は、これから決める）／moved 残っている光が、さいごに動いた時／ round いまの遊び／sung もう祝った謎／close 近づいて祝った柱／said 呼んだ字の踊りの、何拍めまで音を出したか
  const V = new THREE.Vector3(), W = new THREE.Vector3(), head = p => [p.post.x, H(p.post.x, p.post.z) + 2.1, p.post.z], far = at => view.camera.position.distanceTo(V.set(...at));
  const sees = at => { const d = far(at); if (d > 25) return false; V.set(...at).project(view.camera); return V.z < 1 && Math.abs(V.x) < 0.66 && V.y > -0.4 && V.y + 2.6 * Math.max(1, d / 6) / d < 0.7; };   // 画面のはしや、ボタンの下なら、見えない事にする
  function cheer(q, me, time, dt) {
    const camera = view.camera, over = p => p.local ? p.finished : q.solved(p.id), key = p => p.local ? -1 - p.id : p.id; if (!camera) return;   // key：おさらいの分は、別に数える
    if (round !== q) { round = q; tale = 0; cheers.length = 0; close = new Set(); sung = new Set(q.list.filter(over).map(key)); }
    for (const p of q.list) {
      if (!over(p)) { sung.delete(key(p)); if (p.local) close.add(p.id); continue; }
      const last = p.id > 59 && p.id < 63 && !p.local && [60, 61, 62].every(q.solved);   // さいごの 1 つ：光は、北の炉の空へ飛んで、8 つめの星になる
      if (!sung.has(key(p))) { sung.add(key(p)); close.add(p.id); if (p.id !== 63 && (last || q.dist(p, me) < p.r + 40)) cheers.push({ p, wait: p.k.push ? 0.35 : 0, last, front: !p.post || !sees(head(p)) }); }
      if (p.post) { const d = Math.hypot(p.post.x - me.x, p.post.z - me.z); if (d > 9) close.delete(p.id); else if (d < 5 && !close.has(p.id) && sees(head(p))) { close.add(p.id); cheers.push({ p, wait: 0 }); q.tell('solve', { x: me.x + 55, z: me.z }); } }   // 近づいた時の音は、小さく
    }
    const all = chorus(q), beat = 2 * swell(q), l = []; pillars.forEach(m => { m.scale.x = m.scale.z = 0.8 * (1 + beat); });   // 呼んだ字が踊る間、たき火の光の柱も、1 拍ごとに太くなる
    for (const c of cheers) { c.from ??= time + c.wait; c.t = time - c.from; if (c.t >= 0 && c.t < (c.last ? 7.6 : 5)) l.push(c); } for (let i = cheers.length; i--;) if (cheers[i].t > 7.6) cheers.splice(i, 1);
    const rest = vigil(q), fire = rest && [...FIRES, P63].find(f => Math.hypot(f.x - me.x, f.z - me.z) < 45); if (rest && tale < 0) tale = time + 2.2;
    if (fire) {
      const told = tale && fire === FIRES[0] && voices(q) < 7 ? (time - tale) / 0.8 : 9, on = told < 5; if (on || rest.f) moved = time; const a = rest.down && !rest.f ? 1 : clamp(2.5 - time + moved);   // 言いおわった字は、返事を待つ間は残り、そのあと消える
      l.unshift({ rest, beat: on ? Math.floor(told) : null, at: [fire.x, H(fire.x, fire.z) + (fire === P63 ? 1.85 : 1.5), fire.z], f: on ? told : rest.f, down: !on && rest.down, say: on || rest.f > 0, lines: !on && !rest.f && a > 0 ? [{ word: ISLAND, y: 1.86, a: () => a }] : [] });
    }
    if (all) for (const p of q.list.filter(p => p.post && q.solved(p.id) && !p.local && !l.some(c => c.p === p) && Math.hypot(p.post.x - me.x, p.post.z - me.z) < 60).sort((a, b) => far(head(a)) - far(head(b)))) l.push({ p, all });
    const n = l[0]?.beat ?? (all ? Math.floor(all.f) : -1), by = l.find(c => c.all || c.rest); if (n !== said) { said = n; if (by && n >= 0 && n < 5) q.tell('beat', by.p?.post || me, { pitch: LETTERS.indexOf(ISLAND[n]) }); } busy.clear();
    dancers.forEach((d, i) => {
      const c = l[i]; if (!c) { d.hide(); return; } if (c.p) busy.add(c.p.id);
      let at = c.at || (c.front ? null : head(c.p)), f = c.rest ? c.f : c.all ? all.f > 7.5 ? all.f - LOOP / BEAT : all.f : (c.t - 0.5) / 0.8, k = at && Math.max(1, Math.min(4, far(at) / 6)), gather = 0;
      if (!at) { k = c.p.post ? 1.2 : 1.6; camera.getWorldDirection(V); W.set(0, 1, 0).applyQuaternion(camera.quaternion); const to = V.multiplyScalar(6).addScaledVector(W, 0.25 - 0.32 * k).add(camera.position); c.on = c.on ? c.on.lerp(to, 1 - Math.exp(-dt * 7)) : to.clone(); at = c.on.toArray(); }
      if (c.last && c.t > 4.5) {                                                      // 4.5〜5.1 で 1 つに集まり、7.6 までに、北の空の高い所へ
        f = 5; gather = (c.t - 4.5) / 0.6; const u = Math.max(0, (c.t - 5.1) / 2.5), fly = u * u * u; at = at.map((v, i) => v + ([P63.x, 450, P63.z][i] - v) * fly); k = Math.max(k, far(at) / 7.5 * (1 - 0.35 * u)); at[1] -= 0.85 * k * Math.min(1, u * 1.4);
      }
      d.show({ at, k, word: ISLAND, what: c.all ? all.word : null, f, down: c.rest ? c.down : !!c.all && all.down, say: c.rest ? c.say : q.solved(63), lines: c.lines, gather, front: !!c.front || gather > 0 });
    });
  }
  // 終わりの場面のあと、はじまりの浜のたき火の上で、島が名のる（そのまま消えずに、返事を待つ）
  const sing = () => { tale = -1; };

  /* q：謎の状態／me：自分／people：手もと（adventure2-look-things.js）／aim：いまさわれる物 */
  let turn = 0; const sight = new THREE.Frustum(), lens = new THREE.Matrix4();
  function sync(q, me, time, dt, people, aim) {
    turn++; if (view.camera) sight.setFromProjectionMatrix(lens.multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse)); cheer(q, me, time, dt); const lights = [], d2 = p => Math.hypot(p.x - me.x, p.z - me.z); let made = false; const build = () => !made && (made = true);
    for (const p of q.list) {
      const d = q.dist(p, me) - p.r, near = d < FAR, look = LOOK[p.kind]; let c = cells.get(p.id);
      if (near && !c && build()) cells.set(p.id, c = { ...furniture(p), board: null }); if (!c) continue;
      const show = near && (p.open || d < CLOSE); c.g.visible = near; if (c.board) c.board.g.visible = show; if (!near) continue; for (const e of [c, c.board]) if (e) t.coarse(e.g, d); c.fit(q, time); if (d < 60) paint(c, q, p, me, look, dt);
      // 盤：いま見せる段の物がなければ、前の盤をしずめて、新しく作る
      const want = q.up(p) ? q.shown(p).s : -1; let b = c.board;
      if (b && b.s !== want) { b.out = (want < 0 ? b.out || 0 : 9) + dt; if (b.out > 0.6) { t.free(b.g); b = c.board = null; } }
      if (!show) continue; if (!b && want >= 0 && build()) { const g = t.group(p.x, p.z, p.r); b = c.board = { g, s: want, fit: look.build(p, g, t, want) }; }
      if (!b) continue;
      const down = b.out ? ease(b.out / 0.6) : p.rise < TURN[1] ? ease((p.rise - TURN[0]) / (TURN[1] - TURN[0]))
        : 1 - ease((p.rise - TURN[1]) / (TURN[2] - TURN[1]));
      b.g.position.y = -SINK * down;
      b.late = Math.min(0.5, (b.late || 0) + dt); if (b.out || (d > 25 && b.v === p.v && ((turn + p.id) % 2 || (!p.open && !sight.intersectsSphere(b.g.userData.ball))))) continue;   // 25 m より遠い盤は、2 コマに 1 回。画面の外なら、止めておく
      if (d < 60 || b.v !== p.v || (b.age += b.late) > 0.25) { b.view = q.view(p); b.v = p.v; b.age = 0; } b.fit(b.view, q, time, b.late); b.late = 0;
    }
    for (const f of skies) f(q, time, dt); things.sync(q, me, time, dt, people, lights, build);
    // 火：近いものから、明かりを置く候補にする
    for (const h of t.fires) {
      h.m.visible = h.on && h.g.visible && d2(h) < FAR; if (!h.m.visible) continue; const y = h.y + h.g.position.y; h.m.position.set(h.x, y, h.z);
      h.m.scale.setScalar(h.size * (0.35 + 0.65 * h.k)); lights.push({ x: h.x, y: y + 0.5, z: h.z, power: h.power, d: d2(h) });
    }
    pillars.forEach((m, i) => { m.visible = q.flags.has('w' + i); }); const at = aim?.at; ringAt.visible = !!at;
    if (at) { ringAt.position.set(at.x, H(at.x, at.z) + 0.09, at.z); ringAt.scale.setScalar(1 + Math.sin(time * 5) * 0.06); }
    view.warm(lights.filter(l => l.d < 70).sort((a, b) => a.d - b.d).slice(0, 2));
  }
  function reset() { for (const c of cells.values()) { t.free(c.g); if (c.board) t.free(c.board.g); } cells.clear(); things.reset(); }
  return { sync, reset, sing, get built() { return cells.size; } };
}
