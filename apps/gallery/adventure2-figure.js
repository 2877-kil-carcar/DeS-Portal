/* もふもふ冒険 2 のキャラ：体・スキン・動き（ラグドール）。今の冒険 adventure.html から、見た目も動きもそのまま写したもの。
   shortcut: 写しなので、スキンを足すときは adventure.html と両方を直す。今の冒険に手を入れてよくなったら、あちらもこのファイルを読む形にする */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// scene：体を置く場面／std(色, ざらつき)：材質を作る関数／floorAt(x, z, y)：その場所の地面の高さ
export function makeBody({ scene, std, floorAt }) {
  const Q = new THREE.Quaternion(), E = new THREE.Euler();
  const white = std(0xffffff, 0.55);
  // 体型：細くて長い腕、短い脚、細長い胴、小さめの頭（身長は約 1.42m）。美術館のキャラより、ひょろっとしている
  const ARM = 0.5, LEG = 0.16, ARM_R = 0.055, LEG_R = 0.085, TORSO_R = 0.19, HEAD_R = 0.235;
  const REST = [[-0.17, 0.9, 0], [0.17, 0.9, 0], [-0.095, 0.245, 0], [0.095, 0.245, 0], [0, 1.185, 0]].map(a => new THREE.Vector3(...a));
  const RADIUS = [0.17, 0.17, 0.14, 0.14, HEAD_R, ARM_R, ARM_R, LEG_R, LEG_R, ARM_R, ARM_R, ARM_R, ARM_R];   // 股は胴の太さより小さく取る（着地で腰を沈められるように）
  // 棒：腕と脚の 4 本、胴の 4 粒どうしの 6 本、頭と両肩の 2 本。頭は股とはつながない（うなずいたり、遅れてついてきたりできる）。
  // ただし頭と股の間には「これより近づかない」長さだけを置く（首の止め）：はね上げられても、頭が胸の中へ折れこまない
  const LINKS = [[0, 5, ARM], [1, 6, ARM], [2, 7, LEG], [3, 8, LEG], [2, 4, 0.82], [3, 4, 0.82]];
  for (let i = 0; i < 5; i++) for (let j = 0; j < (i < 4 ? i : 2); j++) LINKS.push([j, i, REST[i].distanceTo(REST[j])]);
  /* こんにゃくの腕：肩と手の間に、力の入らない粒を 2 個はさみ（粒 9〜12）、3 本の短い棒でつなぐ（LINKS の 14 本目から）。
     肩と手を結ぶ初めの棒は「これより伸びない」長さだけにした：手が肩に近いときは、間の粒が重さでたるみ、振られれば遅れて波打つ。引っぱられれば、まっすぐに伸びる */
  const SEG = ARM / 3, CHAIN = LINKS.length;
  for (let i = 0; i < 2; i++) LINKS.push([i, 9 + 2 * i, SEG], [9 + 2 * i, 10 + 2 * i, SEG], [10 + 2 * i, 5 + i, SEG]);
  const GROUP = [0, 0, 1, 1, 2, 3, 3, 4, 4], TAU = Math.PI * 2, { clamp } = THREE.MathUtils;   // GROUP：粒 → 部位（肩・股・頭・手・足）
  /* 力の入れ具合：動作ごとに、肩・股・頭・手・足の [ばねの強さ, 収まりやすさ]。
     ふだんは 足＞股＞肩＞頭＞手 の順に固い：足は速く正確に動き、上へ行くほど遅れて揺れ、腕はただの重り。
     強さが 90 より弱い部位は、そのぶん自分の重さで垂れる（力が抜けた動作では、わざと垂らす）。20fps でも暴れないよう、強さは 900 まで */
  const FORCE = [
    [90, 6, 260, 12, 90, 7, 6, 1.5, 700, 20],                                         // 0 地面にいる
    [90, 8, 260, 18, 70, 4, 25, 3, 60, 5],                                            // 1 跳んでいる
    [90, 6, 260, 12, 90, 7, 500, 40, 700, 20],                                        // 2 つかむ：手だけ固い
    [110, 7, 110, 7, 12, 2, 3, 1.5, 3, 1.5],                                          // 3 仲間に持たれた：胴だけ運ばれる
    [90, 10, 120, 14, 70, 4, 500, 40, 3, 1.5],                                        // 4 ぶら下がる：手で支え、脚は垂れる（胴はよじ登る高さについていく。頭は手を見上げる程度で、後ろへ折れない）
    [50, 4, 50, 4, 15, 2, 10, 2, 10, 2],                                              // 5 長く落ちている
    [40, 3, 40, 3, 10, 2, 3, 1.5, 3, 1.5],                                            // 6 投げられた
    [3, 1.5, 3, 1.5, 3, 1.5, 3, 1.5, 3, 1.5]];                                        // 7 落ちてきて、べちゃっとつぶれた
  const DOWN = new THREE.Vector3(0, -1, 0), QB = new THREE.Quaternion(), VA = new THREE.Vector3(), VB = new THREE.Vector3(), VC = new THREE.Vector3();
  /* 胴と腕は、骨で曲がる 1 本の管（形は 3 人で使い回す）：上の端が原点で、下へ len のびる。n 節に分け、輪切りごとに上下の節の骨へ重みをふる。
     節ごとに別の形を並べるより、つなぎ目が出ず、描く回数も増えない */
  const tube = (r, len, n, around) => {
    const pts = [], arc = i => new THREE.Vector2(Math.sin(i * Math.PI / 12) * r, Math.cos(i * Math.PI / 12) * r);
    for (let i = 0; i <= 6; i++) { const v = arc(i); v.y = -len - v.y; pts.push(v); }
    for (let i = 1; i < n * 4; i++) pts.push(new THREE.Vector2(r, -len + len * i / (n * 4)));
    for (let i = 6; i >= 0; i--) pts.push(arc(i));
    const geo = new THREE.LatheGeometry(pts, around), y = geo.attributes.position, si = [], sw = [];
    for (let i = 0; i < y.count; i++) { const t = clamp(-y.getY(i) / len, 0, 1) * n, a = Math.min(n - 1, Math.floor(t)), u = t - a, s = u * u * (3 - 2 * u); si.push(a, a + 1, 0, 0); sw.push(1 - s, s, 0, 0); }   // 重みは節の前後でなだらかに変える：まっすぐ変えると、節のところに折り目がつく
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geo.userData = { len: len / n, n }; return geo;
  };
  const SPINE = 0.195, HEAD_GEO = new THREE.SphereGeometry(HEAD_R, 32, 24), LEG_GEO = new THREE.CapsuleGeometry(LEG_R, LEG, 8, 16);
  const TORSO_GEO = tube(TORSO_R, SPINE * 2, 2, 20), ARM_GEO = tube(ARM_R, ARM, 3, 10);   // 胴：胸 → おなか → 腰。腕：肩 → 2 つの粒 → 手
  // 管の骨 bones を、粒の列 J に沿わせる。骨の向きは前後の粒を結ぶ向き。ねじれないよう、1 つ前の骨の向きから最短で回す
  const bend = (bones, J) => {
    for (let i = 0; i < J.length; i++) {
      const o = bones[i]; o.position.copy(J[i]);
      VA.subVectors(J[Math.min(i + 1, J.length - 1)], J[Math.max(i - 1, 0)]).normalize();
      if (i) o.quaternion.setFromUnitVectors(VB, VA).multiply(bones[i - 1].quaternion); else o.quaternion.setFromUnitVectors(DOWN, VA);
      VB.copy(VA);
    }
  };
  function makeFigure() {
    const g = new THREE.Group(), ms = [];                                             // ms：頭・胴・腕 2 本・脚 2 本の形（スキンで色を替える）
    const head = new THREE.Mesh(HEAD_GEO, white); g.add(head); ms.push(head);
    const soft = geo => {
      const m = new THREE.SkinnedMesh(geo, white); ms.push(m); const bones = Array.from({ length: geo.userData.n + 1 }, (_, i) => { const b = new THREE.Bone(); b.position.y = -geo.userData.len * i; g.add(b); return b; });
      m.frustumCulled = false; g.add(m); g.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); return bones;   // 骨で動く形は、元の位置では「画面の外」を決められない
    };
    const limb = () => {                                                              // 付け根の丸みを胴の中へ埋める：どう振っても胴とつながって見える
      const pivot = new THREE.Group(), o = new THREE.Mesh(LEG_GEO, white); ms.push(o);
      o.position.y = -LEG / 2; pivot.add(o); g.add(pivot); return pivot;
    };
    scene.add(g);
    // parts：胴の骨・頭・両腕の骨・脚 2 本。belly：おなかの粒（胴の真ん中に、ばねでついてくるだけ。遅れたぶん、胴が曲がってぷるぷるする）
    // ph：揺れのずれ（人ごとに違う。3 人がそろって揺れないように）。残りは pose が使う、その人の動きの覚え
    return { g, ms, skin: 0, parts: [soft(TORSO_GEO), head, soft(ARM_GEO), soft(ARM_GEO), limb(), limb()], ph: Math.random() * TAU, k: Float32Array.from(FORCE[0]),
      belly: { p: new THREE.Vector3(), v: new THREE.Vector3(), t: new THREE.Vector3() },
      x: 1e9, y: 0, z: 0, vel: new THREE.Vector3(), vx: 0, vy: 0, vz: 0, sx: 0, sz: 0, walkT: 0, airT: 0, dip: 0, splat: 0, fell: false, grip: 0, mode: 0, mix: 1 };
  }
  /* スキン（着がえ）：見た目だけを替える。当たりと動きは同じ。番号は部屋の仲間へ s[9] で伝わる（古い版は読まないだけ）。
     dye は形を写して、点ごとの色（ローカル座標 x, y, z から決める）を塗る。胴・腕の +z が体の前 */
  const dye = (geo, f) => { const o = geo.clone(), p = o.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i)).toArray()); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return o; };
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });   // 着ぐるみの布：つやを消す
  const INK = new THREE.Color(0x24262c), CREAM = new THREE.Color(0xf3efe6), BILL = new THREE.Color(0xf0a63a);
  const pen = { mat: new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.95, side: THREE.DoubleSide }), bill: std(0xd9363e, 0.55), eye: std(0xffffff, 0.5), dot: std(0x15161a, 0.3), pom: std(0xf5f2ea, 1), scarf: std(0xc8323a, 0.95) };
  /* フードの殻（頭の子。+z が前）：頭より一回り大きい殻の、顔の前を楕円に開けたもの（縁どりなし）。形は 1 つだけ作り、フードどうしで使い回す */
  const HOOD_R = HEAD_R * 1.12, hoodShell = (() => {
    const R = HOOD_R;
    // 殻は、穴の中心 C（少し下向きの前）から測った角度 th と、まわりの角度 ph の格子で作る。th は穴の縁（楕円：横 0.52・縦 0.455 ラジアン）から真後ろまで。
    // 縁が格子の 1 行目になるので、なめらかな楕円の穴になる（球の三角形を消すと、縁がギザギザになる）
    const C = new THREE.Vector3(0, -0.2, 0.98).normalize(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3().crossVectors(C, X), pos = [], idx = [], N = 40, M = 72;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const ph = j / M * TAU, edge = 1 / Math.hypot(Math.sin(ph) / 0.52, Math.cos(ph) / 0.455), th = edge + (Math.PI - edge) * i / N;
      const d = X.clone().multiplyScalar(Math.sin(th) * Math.sin(ph)).addScaledVector(Y, Math.sin(th) * Math.cos(ph)).addScaledVector(C, Math.cos(th));
      pos.push(d.x * R, d.y * R, d.z * R);
      if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shell.setIndex(idx); shell.computeVertexNormals();
    return shell;
  })();
  // ペンギンのフード：くちばしは穴の上（おでこ）に付ける。形は 1 回だけ作って、着る人ごとに写す
  const hood = (() => {
    const R = HOOD_R, h = new THREE.Group(); h.add(new THREE.Mesh(hoodShell, pen.mat));
    const at = (u, v, r = R) => new THREE.Vector3(u * r, v * r, Math.sqrt(Math.max(0, 1 - u * u - v * v)) * r);   // 殻の上の点
    const stick = (geo, m, u, v, s, out = 0) => { const o = new THREE.Mesh(geo, m); o.position.copy(at(u, v, R + out)); o.lookAt(o.position.clone().multiplyScalar(2)); o.scale.set(...s); h.add(o); return o; };   // 殻の面に沿わせて貼る
    const ball = new THREE.SphereGeometry(HEAD_R, 24, 16);
    // フードの顔：目はなし。平たい赤いくちばしだけ
    stick(ball, pen.bill, 0, 0.34, [0.28, 0.11, 0.07], 0.005);   // 布に縫いつけた平たいくちばし（前へは出さない）
    // でんぴーの目印：首の赤いマフラー（白い玉もよう。頭といっしょに動く）
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.62 * HEAD_R, 0.16 * HEAD_R, 10, 28), pen.scarf); scarf.rotation.x = Math.PI / 2; scarf.position.y = -0.92 * HEAD_R; h.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24 * HEAD_R, 0.5 * HEAD_R, 0.09 * HEAD_R), pen.scarf); tail.position.set(0.3 * HEAD_R, -1.2 * HEAD_R, 0.62 * HEAD_R); tail.rotation.z = 0.25; h.add(tail);
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, o = new THREE.Mesh(ball, pen.pom); o.scale.set(0.07, 0.07, 0.03); o.position.set(Math.sin(a) * 0.78 * HEAD_R, (k % 2 ? -0.86 : -0.98) * HEAD_R, Math.cos(a) * 0.78 * HEAD_R); o.lookAt(0, o.position.y, 0); o.rotateY(Math.PI); h.add(o); }   // 輪の外がわの玉
    for (const [x, y] of [[-0.06, 0.14], [0.06, -0.05], [-0.04, -0.17]]) { const o = new THREE.Mesh(ball, pen.pom); o.scale.set(0.06, 0.06, 0.02); o.position.set(x * HEAD_R, y * HEAD_R, 0.05 * HEAD_R); tail.add(o); }   // 垂れた端の玉
    return h;
  })();
  // むらさきの長い耳のフード：耳は頭のてっぺんから外へ立ち上がり、先が外がわへ垂れる
  const bun = new THREE.MeshStandardMaterial({ color: 0x8b45d8, roughness: 0.95, side: THREE.DoubleSide });
  const bunHood = (() => {
    // 耳は 1 本の曲がった管：付け根から上へのび、外へ弧をえがいて、先が下へ垂れる。前後に平たくつぶし、先は丸くふさぐ
    const R = HEAD_R, h = new THREE.Group(), W = 0.36 * R;
    const path = new THREE.CatmullRomCurve3([[0, 0], [0.04, 0.5], [0.22, 0.95], [0.62, 1.18], [1.08, 1.12], [1.48, 0.86]].map(([x, y]) => new THREE.Vector3(x * R, y * R, 0)));
    // 先へいくほど太く：管の輪 i ごとに、中心からの広がりを付け根 0.55 倍 → 先 1.45 倍にする
    const ear = new THREE.TubeGeometry(path, 48, W, 16, false), fat = t => 0.55 + 0.9 * t, ep = ear.attributes.position, V = new THREE.Vector3();
    for (let i = 0; i <= 48; i++) { const c = path.getPointAt(i / 48), k = fat(i / 48); for (let j = 0; j <= 16; j++) { const n = i * 17 + j; V.fromBufferAttribute(ep, n).sub(c).multiplyScalar(k).add(c); ep.setXYZ(n, V.x, V.y, V.z); } }
    ear.computeVertexNormals();
    const cap = new THREE.SphereGeometry(W * fat(1), 16, 12), end = path.getPointAt(1);
    h.add(new THREE.Mesh(hoodShell, bun));
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * 0.32 * HOOD_R, 0.78 * HOOD_R, -0.05 * HOOD_R); e.scale.set(s, 1, 0.85); e.userData.ear = s; h.add(e);   // s で左右を反転（x を外向きに）。前後はほぼ丸いまま
      e.add(new THREE.Mesh(ear, bun)); const c = new THREE.Mesh(cap, bun); c.position.copy(end); e.add(c);
    }
    return h;
  })();
  /* かるろ C の体：スーツの色分け（胴はスーツ、袖の先は白いカフスと肌色の手、ズボンの先は黒い靴）と、胸の白いシャツの V・青いネクタイ */
  const KARU = { skin: new THREE.Color(0xf7d3a4), suit: new THREE.Color(0x2c2c31), shirt: new THREE.Color(0xf4f4f0), tie: new THREE.Color(0x3d6a9a), shoe: new THREE.Color(0x121212) };
  const karuMat = { skin: std(0xf7d3a4, 0.7), hair: std(0x16161a, 0.6), eye: std(0xffffff, 0.4), dot: std(0x111111, 0.3), shirt: new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.8, side: THREE.DoubleSide }), tie: std(0x3d6a9a, 0.6) };
  // 胸の白いシャツの V と青いネクタイ：胴の形は粗くて色分けではくっきりしないので、胸の骨に小さな板を付ける（骨の -y が背骨の下向き、+z が前）
  const karuChest = (() => {
    const c = new THREE.Group(), v = new THREE.Shape([new THREE.Vector2(-0.11, 0.03), new THREE.Vector2(0.11, 0.03), new THREE.Vector2(0, -0.17)]);
    c.position.y = 0.11;                                                              // 首のすぐ下から
    const shirt = new THREE.Mesh(new THREE.ShapeGeometry(v), karuMat.shirt); shirt.position.z = TORSO_R + 0.002; c.add(shirt);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.008), karuMat.tie); tie.position.set(0, -0.06, TORSO_R + 0.006); c.add(tie);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.012), karuMat.tie); knot.position.set(0, 0.012, TORSO_R + 0.008); c.add(knot);
    return c;
  })();
  /* かるろ（頭だけ 3D モデル）：禁断のかるろのモデル（軽くしたもの）から、あごより上（顔・髪・耳）だけを切り出して頭の骨に付ける。体はスーツの色分け。
     頭は体と別に揺れるので、首はつながず、あえて少し浮かせる（すき間が「首なし人形」の形として見えるように、えりの上に一定の間をあける） */
  const KM_HEAD = [0.002, 0.3, -0.006], KM_CHIN = 0.268, HEAD_LIFT = 0.0175;          // モデルの頭の中心・あごの高さ。頭を体の上にどれだけ浮かせるか
  let karuSrc = null;
  const karuLoad = () => karuSrc ||= new GLTFLoader().loadAsync('../karuro/assets/meshy-reporter-skin.glb?v=4.27').then(g => {
    let mesh; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) mesh = o; });
    const src = mesh.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), keep = new Uint8Array(n);
    const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld), c = new THREE.Vector3(...KM_HEAD), V = new THREE.Vector3(), N = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      V.fromBufferAttribute(src.attributes.position, i).applyMatrix4(mesh.matrixWorld); N.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize();
      keep[i] = V.y > KM_CHIN && V.distanceTo(c) < 0.065 && Math.hypot(V.x + 0.034, V.y - 0.267, V.z - 0.037) > 0.016;   // あごより上の頭だけ（えりと、顔の横のマイクの先は入れない）
      V.sub(c).multiplyScalar(6); V.y += HEAD_LIFT; pos.set(V.toArray(), i * 3); nor.set(N.toArray(), i * 3);   // 頭の骨から見た位置：6 倍して、少し上へ
    }
    const ix = src.index.array, idx = [];
    for (let i = 0; i < ix.length; i += 3) if (keep[ix[i]] && keep[ix[i + 1]] && keep[ix[i + 2]]) idx.push(ix[i], ix[i + 1], ix[i + 2]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', src.attributes.uv); geo.setIndex(idx);
    mesh.material.side = THREE.DoubleSide;                                            // 切り口から向こうが透けないように
    return { geo, mat: mesh.material };
  });
  const SKINS = [
    { name: 'しろ' },
    { name: 'でんでん',                                                     // 黒いペンギンのフードつきパジャマ：顔だけ出し、おなかは白、足先はだいだい
      torso: dye(TORSO_GEO, (x, y, z) => z > TORSO_R * 0.3 && y < TORSO_R * 0.4 ? CREAM : INK),
      arm: dye(ARM_GEO, () => INK),
      leg: dye(LEG_GEO, (x, y) => y < -LEG / 2 + LEG_R * 0.2 ? BILL : INK),
      hat: () => hood.clone() },
    { name: '毒うさぎ', mat: bun, hat: () => bunHood.clone() },
    { name: 'かるろ', model: true, chest: () => karuChest.clone(),                     // 頭は 3D モデル、体はスーツの色分け
      torso: dye(TORSO_GEO, () => KARU.suit),
      arm: dye(ARM_GEO, (x, y) => y < -ARM + 0.01 ? KARU.skin : y < -ARM + 0.04 ? KARU.shirt : KARU.suit),
      leg: dye(LEG_GEO, (x, y) => y < -LEG / 2 + LEG_R * 0.1 ? KARU.shoe : KARU.suit) },
  ];
  // 体 fig の見た目をスキン k にする（同じなら何もしない）
  function dress(fig, k) {
    k = SKINS[k] ? k | 0 : 0; if (fig.skin === k) return; fig.skin = k;
    const s = SKINS[k], [head, torso, a1, a2, l1, l2] = fig.ms, mat = s.mat || (s.torso ? cloth : white);
    head.material = s.head || white; torso.geometry = s.torso || TORSO_GEO; a1.geometry = a2.geometry = s.arm || ARM_GEO; l1.geometry = l2.geometry = s.leg || LEG_GEO;
    for (const o of [torso, a1, a2, l1, l2]) o.material = mat;
    fig.model?.removeFromParent(); fig.model = null; for (const o of fig.ms) o.visible = true;
    fig.chest?.removeFromParent(); fig.chest = s.chest?.(); if (fig.chest) fig.parts[0][0].add(fig.chest);
    if (s.model) karuLoad().then(({ geo, mat }) => {                                  // 読みこめたら頭の骨に付けて、白い頭を隠す（子は頭といっしょに消えるので、頭の横へ置く）
      if (fig.skin !== k || fig.model) return;
      const m = new THREE.Mesh(geo, mat); fig.g.add(m); fig.model = m; fig.ms[0].visible = false; m.onBeforeRender = () => m.position.copy(fig.parts[1].position);
    }).catch(e => console.warn('かるろのモデルを読みこめません', e));
    fig.hat?.removeFromParent(); fig.hat = s.hat?.(); fig.ears = null;
    if (fig.hat) { head.add(fig.hat); const ears = []; fig.hat.traverse(o => { if (o.userData.ear) ears.push(o); }); if (ears.length) fig.ears = ears; }
  }
  const ACT = { NONE: 0, REACH: 2, HELD: 3, HANG: 4, FALL: 5, OUCH: 6 };              // 他の人へ伝える見た目の動作
  const STRIDE = 5;                                                                   // 足の回転の速さ（1m 進む間に進む歩行の位相）。毎秒 2.8m で毎秒 4.5 歩ほど
  /* 姿勢：まず「目標の姿勢」を決め、粒をそこへばねで寄せる。腕・脚の角度は負が前。
     airborne は足が地面についていない間、under は足元の箱、hold は手でつかんでいる箱（縁・木箱・壁。なければ空）。
     速さは体の位置の変化から測る：自分も仲間も同じ計算で、足の回転と体の傾きが実際の動きに合う。
     kick は、急な速さの変化を体へじかに伝える割合（仲間は 0：通信の合間を埋めた位置は、知らせが届くたびに速さが跳ねるので） */
  function pose(fig, dt, act, time, airborne, under, hold, kick = 0.7) {
    const g = fig.g, at = g.position, ph = fig.ph, sin = Math.sin(g.rotation.y), cos = Math.cos(g.rotation.y);
    // 足元に対してどう動いたか（動く床・ベルトに運ばれたぶんは引く）。ならした速さ (vx, vy, vz) と、少し前の速さ (sx, sz) を覚える：その差が「加速」
    const ride = under?.m?.d, belt = under?.belt, inv = dt > 1e-4 ? 1 / dt : 0, ease = 1 - Math.exp(-dt * 10), slow = 1 - Math.exp(-dt * 4);
    let dx = at.x - fig.x - (ride ? ride[0] : 0) - (belt ? belt[0] * dt : 0), dy = at.y - fig.y, dz = at.z - fig.z - (ride ? ride[2] : 0) - (belt ? belt[1] * dt : 0);
    fig.x = at.x; fig.y = at.y; fig.z = at.z;
    // 最初のコマ・瞬間移動。よじ登りきって縁の上へ移る 1 歩も同じに扱う（速さに数えると、体が 1 コマで前へ飛ぶ）：体は、ばねで引かれてあとから乗り上げる
    if (!(dx * dx + dy * dy + dz * dz < 4) || (fig.mode === 4 && act !== ACT.HANG)) { dx = dy = dz = 0; fig.vel.set(0, 0, 0); }
    fig.vx += (dx * inv - fig.vx) * ease; fig.vy += (dy * inv - fig.vy) * ease; fig.vz += (dz * inv - fig.vz) * ease;
    fig.sx += (fig.vx - fig.sx) * slow; fig.sz += (fig.vz - fig.sz) * slow;
    // 体の向きで分ける：前への速さ vf、前への加速 af、横への加速 ar
    const speed = Math.hypot(fig.vx, fig.vz), vf = fig.vx * sin + fig.vz * cos, af = (fig.vx - fig.sx) * sin + (fig.vz - fig.sz) * cos, ar = (fig.vx - fig.sx) * cos - (fig.vz - fig.sz) * sin;
    // 着地したら、空中にいた長さだけ腰が沈む。長く落ちてきたあとは、少しの間べちゃっとつぶれる（動き出せば、すぐ起きる）
    if (airborne) fig.airT += dt; else { if (fig.airT) fig.dip = Math.min(0.1, fig.airT * 0.2); fig.airT = 0; }
    if (act === ACT.FALL) fig.fell = true;
    else if (fig.fell && (act || !airborne || fig.vy > 1)) { fig.fell = false; if (!act && !airborne) fig.splat = 0.5; }   // トランポリンではね返ったら、つぶれない
    fig.splat = Math.max(0, Math.min(fig.splat, speed > 0.3 ? 0.1 : 1) - dt);
    fig.dip *= Math.exp(-dt * 7);
    const mode = fig.splat > 0 ? 7 : act || +airborne, light = hold?.crate && !hold.crate.heavy;   // mode：FORCE の行（0 地面／1 跳んでいる／ほかは動作の番号）
    const gait = airborne || (mode && mode !== 2) ? 0 : Math.min(1, speed / 1.2);     // 歩きの大きさ（ゆっくりなら小さく）
    if (gait) fig.walkT += STRIDE * Math.hypot(dx, dz) * (dx * sin + dz * cos < 0 ? -1 : 1);   // 歩行の位相は、進んだ距離で進める（後ろ向きなら戻す）：足の回転が、いつも実際の速さに合う

    /* ふだん：腕は重りのように垂らすだけ。体は加速するほうへ傾く（歩き出しでつんのめり、止まるとのけぞり、曲がれば内へ倒れる）。
       1 歩ごとに踏んだ足のほうへ揺れ、止まっていてもゆっくりふらつく */
    const sway = Math.sin(time * 0.9 + ph) + Math.sin(time * 2.3 + ph * 2) * 0.5;
    let arm = 0.1, open = 0.9, lL = 0, lR = 0, pivot = 0, nod = 0.06, lift = 0, back = 0;   // 腕の前後・腕の開き・脚の前後・体を傾ける軸の高さ・頭を前へ垂らす量・体を吊り上げる高さ・体を後ろへ引く長さ
    // 前後のふらつきは、左右とはずらす（そろえると、斜め一方向にだけ行き来して、振り子に見える）
    let bx = clamp(0.08 * (1 - gait) + 0.054 * vf + 0.29 * af, -0.4, 0.5) + Math.cos(time * 0.9 + ph) * 0.05;
    let by = Math.cos(fig.walkT) * 0.15 * gait, bz = Math.cos(fig.walkT - 0.5) * 0.1 * gait + sway * 0.06 - clamp(ar * 0.3, -0.12, 0.12);
    if (mode === 1) {                                                                 // 跳んでいる：腕は上がる間は下へ流れ、頂点で横に浮き、落ちる間は上へなびく。脚はぶらぶら
      open = clamp(1.3 - fig.vy * 0.3, 0.3, 2.6); arm = -0.2; lL = Math.sin(time * 9 + ph) * 0.5; lR = -lL; bx = -fig.vy * 0.04; pivot = 0.5;
    } else if (mode === 2) {                                                          // つかむ：両腕を突き出す（空中なら頭の上へ：縁に手をのばす）
      arm = airborne ? -2.7 : -1.9; open = 0.05; nod = 0.02;
      if (!hold) bx += 0.15;
      else if (light) bx -= 0.12;                                                     // 軽い箱は、少しのけぞって抱える
      else {
        // 重い箱と壁には、腕をのばして、体ごともたれかかる。近すぎるときは足を後ろへ引く（のけぞらずに押せて、頭もめり込まない）。
        // 1 歩はなれた所からつかんだときは、手が届くところまで体を倒す
        const d = Math.hypot(Math.max(hold.x0 - at.x, 0, at.x - hold.x1), Math.max(hold.z0 - at.z, 0, at.z - hold.z1));
        back = Math.max(0, 0.55 - d); bx += Math.asin(clamp((d + back - 0.42) / 0.9, 0, 0.45));
      }
    } else if (mode === 3) bx = 0.4;                                                  // 仲間に持たれた
    else if (mode === 4) {                                                            // 縁にぶら下がる・よじ登る：頭は後ろへ倒れ、手を見上げる（頭のてっぺんが、手より下がる）
      arm = -2.8; open = 0.1; bx = 0.1; nod = -0.2;
      // 縁が高いうちは、腕の長さで吊られる高さまで体を上げておく（手が固まった瞬間に、体が引っぱり上げられて跳ねない）。肩が縁を越えたら、胸から縁の上へ倒れこむ
      if (hold) { const over = at.y + REST[0].y - hold.y1; lift = Math.max(0, -over - 0.39); bx += clamp((over - 0.15) * 1.5, 0, 0.9); }
    } else if (mode === 5) { arm = -1.5; open = 1.3; lL = 0.5; lR = -0.5; bx = 1.1; pivot = 0.55; }   // 長く落ちている：大の字
    else if (mode === 6) { arm = -2.6; open = 1; lL = lR = -0.9; bx = -0.8; pivot = 0.55; }         // 投げられた：のけぞって万歳

    // 目標の姿勢での粒の位置（体の中の座標）。歩くときは腰を少し落とし、足が地面を踏むたびに沈む
    const T = fig.targets ||= REST.concat(REST.slice(0, 4), REST.slice(0, 4)).map(v => v.clone());
    const reach = 0.1 * gait, on = 2 * reach * STRIDE;                                // 1 歩で足を送る長さの半分と、足が地面についている位相の長さ
    const drop = fig.dip + gait * 0.025 * (1 + Math.cos(2 * fig.walkT - on)) - lift;
    QB.setFromEuler(E.set(bx, by, bz));                                               // 体の傾き（地面では足元が軸、空中では体の真ん中が軸）
    for (let i = 0; i < 4; i++) { T[i].copy(REST[i]); T[i].y -= pivot; T[i].applyQuaternion(QB).y += pivot - drop; T[i].z -= back; }
    T[4].set(0, REST[4].y - pivot, nod).applyQuaternion(QB).y += pivot - drop; T[4].z -= back;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      T[5 + i].set(0, -ARM, 0).applyQuaternion(Q.setFromEuler(E.set(arm, 0, side * open))).applyQuaternion(QB).add(T[i]);
      // 足：位相の初めは地面についていて、進んだぶんだけ後ろへ送る（地面に対しては止まっている＝すべらない）。離れたら、持ち上げて前へ戻す
      let u = (fig.walkT + i * Math.PI) % TAU; if (u < 0) u += TAU;
      const k = (u - on) / (TAU - on), foot = T[7 + i];
      foot.set(0, -LEG, 0).applyQuaternion(Q.setFromEuler(E.set(i ? lR : lL, 0, 0))).applyQuaternion(QB).add(T[2 + i]);
      foot.y += drop + (u < on ? 0 : (0.015 + Math.sin(Math.PI * k) * 0.06) * gait); foot.z += u < on ? reach - u / STRIDE : -reach * Math.cos(Math.PI * k);
    }
    // 動作が変わった直後は、前の姿勢から少しずつ寄せる（ぱっと切り替えない）。そのあと、世界の座標へ
    if (mode !== fig.mode) { fig.mode = mode; fig.mix = 0; }
    fig.mix = Math.min(1, fig.mix + dt * 5);
    const from = fig.from ||= T.map(v => v.clone()), f = fig.mix + (1 - fig.mix) * (1 - Math.exp(-dt * 12));
    g.updateMatrixWorld();
    for (let i = 0; i < 9; i++) g.localToWorld(T[i].copy(from[i].lerp(T[i], f)));
    // 手が先、体があと：つかんだ物があれば、手はその面へ行って離れない。体のほうが、腕の長さでそこから吊られ、押し返される
    const held = hold && (mode === 4 || mode === 2);
    // まず手だけが面へ飛びつき（0.13 秒）、そのあと手が固まって体を引き寄せる（0.33 秒まで）。一度にやると、手の勢いで体ごと放り上げてしまう
    fig.grip = clamp(fig.grip + (held ? dt * 3 : -dt * 12), 0, 1);
    const aim = Math.min(1, fig.grip * 2.5), pin = Math.max(0, fig.grip * 5 - 2) / 3;
    if (held) for (let i = 0; i < 2; i++) {
      // 行き先は、肩の真ん前にある面（体の揺れにはつられない）。縁は上面のへり。軽い箱は下のへりを持ち、重い箱は肩の高さで押し、壁には肩より上で手をつく
      const sx = REST[i].x, sy = light ? at.y + 0.5 : hold.crate ? T[i].y + 0.1 : at.y + 1.15;
      VC.set(clamp(at.x + cos * sx + sin * 0.35, hold.x0, hold.x1), mode === 4 ? hold.y1 + ARM_R : clamp(sy, hold.y0, hold.y1), clamp(at.z - sin * sx + cos * 0.35, hold.z0, hold.z1));
      if (mode === 2) VC.sub(T[i]).clampLength(0, ARM * 1.1).add(T[i]);              // 届かない物には、腕をのばすだけ
      T[5 + i].lerp(VC, aim * aim * (3 - 2 * aim));
    }
    for (let i = 0; i < 4; i++) T[9 + i].lerpVectors(T[i >> 1], T[5 + (i >> 1)], (1 + (i & 1)) / 3);   // 腕の途中の粒に目標はない（瞬間移動と足場の判定に使う目安だけ）
    // 粒を動かす：ばねと重力 → 棒の長さを保つ → 足場に当てる
    const P = fig.pts ||= T.map(v => ({ p: v.clone(), o: v.clone(), v: new THREE.Vector3(), t: v.clone() }));   // t：1 コマ前の目標
    if (P.some((q, i) => q.p.distanceToSquared(T[i]) > 9)) P.forEach((q, i) => { q.p.copy(T[i]); q.t.copy(T[i]); q.v.set(0, 0, 0); });   // 瞬間移動したら体ごと移す
    T[4].add(VA.addVectors(P[0].p, P[1].p).sub(T[0]).sub(T[1]).multiplyScalar(0.5));  // 頭は、いま肩がある場所の上に乗る（肩が引っぱられて動けば、首ごとついていく）
    if (inv) {
      // 速さが急に変わったとき（跳ぶ・着地・はね上げられる・投げられる）は、その勢いの 7 割を胴と頭にもじかに伝える。ばね任せだと、体が 30cm 以上遅れてついてくる。
      // 手足には伝えない：ただの重りなので、跳べば置いていかれ、着地すれば勢いのまま振り下ろされる（万歳したまま固まらない）
      VC.set(dx, dy, dz).multiplyScalar(inv).sub(fig.vel); fig.vel.add(VC);
      if (kick && VC.lengthSq() > 4) for (let i = 0; i < 5; i++) P[i].v.addScaledVector(VC, kick);
      const k = fig.k, F = FORCE[mode] || FORCE[0], near = 1 - Math.exp(-dt * 10);    // 知らない動作の番号が届いても止まらない
      for (let n = 0; n < 10; n++) k[n] += (F[n] - k[n]) * (n < 6 && F[n] > k[n] ? slow : near);   // 力の入れ具合も、少しずつ変える。胴と頭は、抜けるのは速く、入るのはゆっくり（つぶれたあと、のろのろ起き上がる）
      for (let i = 9; i < 13; i++) {                                                  // 腕の途中の粒：ばねなし。重さで垂れ、棒に引かれるだけ
        const q = P[i]; q.o.copy(q.p); q.v.y -= 12 * dt; q.p.addScaledVector(q.v.multiplyScalar(Math.exp(-4 * dt)), dt);   // 手より空気に流されやすい：歩けば腕が弓なりに後ろへしなう
      }
      for (let i = 0; i < 9; i++) {
        const q = P[i], n = GROUP[i] * 2;
        /* ばねは目標との「ずれ」を、収まりやすさは目標との「速さの差」を消す：目標が一定の速さで動く間は遅れず、急に動いたときだけ体の重さで遅れる。
           手だけは、つかんでいない間は周りの空気に対して収まる：歩けば後ろへ流れ、跳び上がれば下へ、落ちれば上へなびく */
        VB.subVectors(q.t, q.p);                                                      // ずれは 1 コマ前どうしで比べる（今の目標と比べると、いつも 1 コマぶん先走る）
        VA.subVectors(T[i], q.t).multiplyScalar(n === 6 ? pin * inv : inv); q.t.copy(T[i]); q.o.copy(q.p);
        q.v.sub(VA).addScaledVector(VB, k[n] * dt).multiplyScalar(Math.exp(-k[n + 1] * dt)).add(VA);
        q.v.y -= 12 * dt * (airborne && mode !== 4 ? 1 : Math.max(0, 1 - k[n] / 90));   // 地面と縁では、力を入れて支えている部位は自分の重さで沈まない。空中では体ごと落ちる
        q.p.addScaledVector(q.v, dt);
        if (n === 8) { const s = 1 - Math.exp(-dt * k[8] / 6); q.p.x += (T[i].x - q.p.x) * s; q.p.z += (T[i].z - q.p.z) * s; }   // 力の入った足は、横へは流れない（踏んだ場所に止まる）
      }
      // 棒は 3 回、腕の節だけは 6 回そろえる（速く動く手に、途中の粒が遅れて伸びない）。足場に当てたあと、腕の節だけもう 2 回（押し上げられた粒で、腕が伸びたままにならない）
      for (let n = 0; n < 8; n++) {
        // 力の抜けた腕は、両肩を結ぶ線の上で、胴の太さより内側へ入れない（振られた腕が、胴や背中を突き抜けて横切らない）。腕の節をそろえる前にやる：あとだと、押し出したぶん腕が伸びる
        if (n === 3 && !held && k[6] < 100) {
          const half = VB.subVectors(P[1].p, P[0].p).length() / 2; VB.normalize();
          for (let i = 5; i < 13; i++) {
            if (i === 7) i = 9;                                                       // 粒 7・8 は足：腕ではないので押し出さない（押すと、両足が体の左へ寄って脚が折れて見える）
            const side = i === 6 || i > 10 ? 1 : -1, s = TORSO_R - (VA.subVectors(P[i].p, P[0].p).dot(VB) - half) * side;
            if (s > 0) P[i].p.addScaledVector(VB, s * side);
          }
        }
        if (n === 6) for (let i = 0; i < 13; i++) {
          // 乗るのは、動く前の高さより下（＋0.1m まで）にある足場だけ：速く落ちてきても突き抜けず、ぶら下がった体が縁の上へ吸い上げられもしない。
          // 目標より 0.4m 以上高い足場にも乗らない：足場の横を落ちていくとき、体が縁に引っかかったまま伸びない
          // 物をつかんでいる腕の途中は、足場に当てない（縁のへりに押し上げられて、腕が伸びる）
          const q = P[i], top = (held && i > 8 ? -99 : floorAt(q.p.x, q.p.z, Math.min(Math.max(q.o.y, q.p.y) + 0.1, T[i].y + 0.4))) + RADIUS[i];
          q.v.subVectors(q.p, q.o).divideScalar(dt);
          // 足場に押し上げられたぶんは、速さに数えない（縁に乗った手が、はね上がって体を引っぱる）。
          // 横から足場の角へ入ってきた粒は、ぱっと上へ飛ばさず、すばやく押し上げる（縁のそばで、頭が縁の上へ跳ねない）
          if (q.p.y < top) { q.p.y = q.o.y < top - 0.02 ? Math.min(top, q.p.y + 3 * dt) : top; q.v.y = Math.max(q.v.y, 0); }
        }
        for (let l = n < 3 ? 0 : CHAIN; l < LINKS.length; l++) {
          const [a, b, len] = LINKS[l], dist = VA.subVectors(P[b].p, P[a].p).length() || 1e-6;
          // 脚は縮める（ひざを曲げるかわり）：足を持ち上げ、着地で腰を沈められる。肩と手の間も、物をつかんでいる間と、手の力が抜けている間は縮める（腕がたるむ）：よじ登る体が、手に押し返されない。空中で縁へのばした腕は、のびたまま。
          // 首の止めは逆で、縮みすぎたときだけ押し戻す
          if (l > 1 ? l < 6 && dist < len === l < 4 : dist < len && (held || k[6] < 100)) continue;
          // 腕と脚・首の止め（初めの 6 本）は先の粒が軽い：振り回しても胴を引っぱらない。
          // 物へのばした腕は、手が固まるまでは体を引きずらず（体は自分で上がってくる）、固まったら手は動かない（体のほうが引かれる）。
          // 腕の節は、肩を動かさず、固まった手と、足場に当てたあとの手も動かさない
          const c = (l - CHAIN) % 3, tip = l >= CHAIN ? (c === 0 ? 1 : c === 1 ? 0.5 : n > 5 ? 0 : held ? 0.5 * (1 - pin) : 0.5) : l > 5 ? 0.5 : l > 1 || !held ? 0.8 : 1 - pin;
          VA.multiplyScalar((dist - len) / dist);
          P[a].p.addScaledVector(VA, 1 - tip); P[b].p.addScaledVector(VA, -tip);
        }
      }
    }
    // おなかの粒：胴の真ん中（両肩と両股の真ん中）へ、ばねで引かれる。歩き出し・止まる・着地・ぶつかるたびに遅れて、行きすぎて、ぷるぷる揺れる
    const B = fig.belly, mid = VC.addVectors(P[0].p, P[1].p).add(P[2].p).add(P[3].p).multiplyScalar(0.25);
    VA.subVectors(mid, B.t).multiplyScalar(inv); B.t.copy(mid);                       // 胴の速さ：一定の速さで歩く間は、おなかは遅れない
    B.v.addScaledVector(VB.subVectors(mid, B.p), 130 * dt).sub(VA).multiplyScalar(Math.exp(-4 * dt)).add(VA); B.p.addScaledVector(B.v, dt);
    if (VB.subVectors(B.p, mid).length() > 0.1) { B.p.copy(mid).add(VB.setLength(0.1)); B.v.copy(VA); }   // 胴からはみ出すほどは、ずれない
    // 粒の位置から見た目を組む
    const L = fig.local ||= [...P, 0, 0, 0].map(() => new THREE.Vector3()), parts = fig.parts;
    const J = fig.joints ||= [[L[15], L[14], L[13]], [L[0], L[9], L[10], L[5]], [L[1], L[11], L[12], L[6]]];
    P.forEach((q, i) => g.worldToLocal(L[i].copy(q.p)));
    // 胴：胸 → おなか → 腰。おなかが横へずれれば曲がり、縦にずれれば、つぶれて太く・のびて細くなる
    const up = VB.addVectors(L[0], L[1]).sub(L[2]).sub(L[3]).normalize(), belly = g.worldToLocal(L[14].copy(B.p));
    L[13].addVectors(L[0], L[1]).add(L[2]).add(L[3]).multiplyScalar(0.25); L[15].copy(L[13]).addScaledVector(up, SPINE);
    const w = 1 - VC.subVectors(belly, L[13]).dot(up); L[13].addScaledVector(up, -SPINE);
    bend(parts[0], J[0]); parts[0][1].scale.set(w, 1, w); parts[1].position.copy(L[4]);
    for (let i = 0; i < 2; i++) {
      bend(parts[2 + i], J[1 + i]);
      const pivot = parts[4 + i], len = VA.subVectors(L[7 + i], L[2 + i]).length();
      pivot.position.copy(L[2 + i]); pivot.scale.y = (len + LEG_R) / (LEG + LEG_R);    // 縮んだ脚は、短く描く
      pivot.quaternion.setFromUnitVectors(DOWN, VA.normalize());
    }
    // 長い耳（スキン）：体の動きに遅れて揺れる。前へ進む・加速すると後ろへなびき、横へ曲がると外へ振られ、上下の動きと歩みで先がはねる。
    // 3 つの角度をそれぞれ、ばね（よく弾む）で目標へ寄せる。体の速さ（vf・af・ar・vy）は自分も仲間も同じ計算なので、どの端末でも同じように揺れる
    if (fig.ears) {
      const q = fig.earS ||= [0, 0, 0, 0, 0, 0], k = Math.min(dt, 0.05);
      const goal = [clamp(-0.1 * vf - 0.22 * af, -0.7, 0.5), clamp(-0.3 * ar, -0.5, 0.5), clamp(0.07 * fig.vy, -0.5, 0.5) + Math.sin(fig.walkT * 2) * 0.12 * gait];
      for (let i = 0; i < 3; i++) { q[3 + i] += ((goal[i] - q[i]) * 70 - q[3 + i] * 7) * k; q[i] += q[3 + i] * k; }
      for (const e of fig.ears) { e.rotation.x = q[0]; e.rotation.z = q[1] - e.userData.ear * q[2]; }
    }
  }
  return { makeFigure, dress, pose, SKINS, ACT };
}
