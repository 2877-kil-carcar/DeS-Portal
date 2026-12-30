/* もふもふ冒険 2 の景色：空と光・地面・海・木・岩・草・雪・たき火・光のにじみ。島の形は adventure2-world.js から受け取る。
   写真の素材は使わない。雪と岩の模様は島のファイルに入れてあり、空と木は、始めるときに 1 回だけ描いて使い回す。
   重くしないための決まり：遠い地面は粗い網にする／遠い木は 1 枚の板／影を落とすのは近くだけで、山の影は地図に焼きこむ／霧と色味は、別の処理を足さずに各材質の最後で計算する */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SIZE, CELL, N, HALF, SUN, REGIONS, FIRES, hash, noise } from './adventure2-world.js?v=5.00';

const C = THREE.ShaderChunk, f3 = v => `vec3(${v.map(n => n.toFixed(5)).join(',')})`, clamp01 = v => Math.max(0, Math.min(1, v));
// 空気の色（遠くほど、この色にとける。太陽のほうは暖かく、反対は青い）と、仕上げの色味（明るさを画面に収め、暗い所を青く、明るい所を暖かくする）
const AIR = `const vec3 SUN_DIR=${f3(SUN)};
vec3 haze(vec3 d){ float s=max(dot(d,SUN_DIR),0.); return mix(vec3(.47,.58,.75),vec3(1.30,.95,.68),pow(s,3.)*.8); }`;
const GRADE = `vec3 grade(vec3 c){ c*=.66; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.90,.98,1.12),vec3(1.03,1.,.96),smoothstep(0.,.75,l)); return clamp(mix(vec3(l),c,1.14),0.,1.); }`;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAir;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvAir=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogDensity,uNight; varying vec3 vAir;\n${AIR}\nvec3 air(vec3 d){ return mix(haze(d),vec3(.007,.012,.026)+vec3(.030,.040,.060)*pow(max(dot(d,SUN_DIR),0.),6.),uNight); }\n#endif`;
C.fog_fragment = '';
// 低い所ほど濃い霧。画面用の色へ変える前（光の強さのまま）に混ぜる
C.tonemapping_fragment = `#ifdef USE_FOG
{ float far=max(length(vAir),1e-3); vec3 dir=vAir/far; float k=vAir.y*.011; k=abs(k)<1e-3?1e-3:k;
  float od=fogDensity*(1.+uNight*3.2)*far*exp(-max(cameraPosition.y,0.)*.007)*min((1.-exp(-k))/k,6.); gl_FragColor.rgb=mix(gl_FragColor.rgb,air(dir),1.-exp(-od)); }
#endif\n` + C.tonemapping_fragment;
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE + '\nvec3 CustomToneMapping( vec3 color ) { return grade(color); }');
const SUNLIT = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=land.r;');
if (SUNLIT === C.lights_fragment_begin) throw new Error('three.js の中身が変わった：山の影を入れる場所が見つからない');

const U = { uMap: { value: null }, tSnow: { value: null }, tRock: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uAmb: { value: new THREE.Color(1, 1, 1) }, uNear: { value: new THREE.Vector3() } };
/* 光を受けない材質（光る記号・輪・数字）。夜の霧だけは、ほかと同じにかかる */
export function plain(o) { const m = new THREE.MeshBasicMaterial(o); m.customProgramCacheKey = () => 'adv2-plain'; m.onBeforeCompile = s => { s.uniforms.uNight = U.uNight; }; return m; }
/* 材質に「島の地図」を読ませる：山の影に入れば日が当たらず、木の下や谷間は暗くなる。more は、材質ごとの書き足し（name は必ず変える） */
export function lit(mat, more = {}) {
  if (mat.userData.lit) return mat; mat.userData.lit = true;
  mat.customProgramCacheKey = () => 'adv2-' + (more.name || 'lit');
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform vec3 uNear;\n' + (more.vertex || ''))
      .replace('#include <beginnormal_vertex>', more.normal || '#include <beginnormal_vertex>').replace('#include <begin_vertex>', more.place || '#include <begin_vertex>')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvW=(modelMatrix*wp).xyz; vWN=(vec4(transformedNormal,0.)*viewMatrix).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D uMap,tSnow,tRock; uniform float uTime; uniform vec3 uAmb; vec4 land;\n' + (more.fragment || ''))
      .replace('#include <map_fragment>', `land=texture2D(uMap,vW.xz/${(CELL * N).toFixed(1)}+.5);\n` + (more.color || '#include <map_fragment>'))
      .replace('#include <roughnessmap_fragment>', more.rough || '#include <roughnessmap_fragment>').replace('#include <normal_fragment_maps>', more.bump || '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', more.glow || '#include <emissivemap_fragment>').replace('#include <lights_fragment_begin>', SUNLIT)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=land.b*uAmb; reflectedLight.indirectSpecular*=land.b*uAmb;');
  };
  return mat;
}
/* 地面・岩・石の柱に共通の表面：急な面は岩、ゆるい面は雪、海辺はぬれた砂、湖は氷。
   岩の模様は、3 方向から貼って向きで混ぜる（崖で模様がのびない）。遠くでは模様を大きくして、くり返しを目立たせない */
const SURFACE = `vec3 gCol,gN; float gRough,gSpark;
vec4 rockAt(float s,vec3 w,out vec3 n){ vec4 a=texture2D(tRock,vW.zy*s),b=texture2D(tRock,vW.xz*s),c=texture2D(tRock,vW.xy*s); vec2 p=a.rg*2.-1.,q=b.rg*2.-1.,r=c.rg*2.-1.;
  n=w.x*vec3(0.,p.g,p.r)+w.y*vec3(q.r,0.,q.g)+w.z*vec3(r.r,r.g,0.); return a*w.x+b*w.y+c*w.z; }
void surface(float bare){
  vec3 N=normalize(vWN),w=pow(abs(N),vec3(4.)); w/=w.x+w.y+w.z; float d=length(vAir),far=smoothstep(25.,140.,d);
  vec4 s1=texture2D(tSnow,vW.xz*.23),s2=texture2D(tSnow,vW.zx*.029+.37),s3=texture2D(tSnow,vW.xz*.0061); vec3 r1,r2; vec4 k1=rockAt(.13,w,r1),k2=rockAt(.031,w,r2),rk=k1*(.55-.35*far)+k2*(.45+.35*far); vec3 rn=r1*(1.-.75*far)+r2*1.25;
  float shore=smoothstep(1.,3.4,vW.y+(s2.b-.5)*3.5),up=N.y+(rk.b-.5)*.34+(s2.b-.5)*.2,snow=max(smoothstep(.60+.04*bare,.74+.12*bare,up),smoothstep(.90,.96,N.y)*(1.-min(bare,1.)))*shore;
  float band=.5+.5*sin(vW.y*.9+s3.b*14.+k2.b*3.); vec3 rock=mix(vec3(.075,.075,.085),vec3(.36,.33,.30),smoothstep(.15,.85,rk.b))*(.7+.35*band+.4*s3.b)*(1.-.22*k1.a*(1.-far));
  vec3 sand=mix(vec3(.10,.085,.075),vec3(.27,.235,.20),s1.b)*(.65+.35*smoothstep(.2,1.6,vW.y)); float flat_=smoothstep(.72,.9,N.y)*(1.-shore)*(1.-min(bare,1.)); if(bare>1.5) snow=0.;
  gCol=mix(mix(rock,sand,flat_),vec3(.83,.865,.92)*(.92+.12*s1.b+.10*(s3.b-.5)),snow);
  gRough=mix(mix(.88,.55,flat_*(1.-smoothstep(.1,1.4,vW.y))),.58,snow);
  vec3 sn=vec3(s1.r-.5,0.,s1.g-.5)*.40*(1.-far*.8)+vec3(s2.g-.5,0.,s2.r-.5)*.62; gN=normalize(N+mix(rn*1.15,sn,max(snow,flat_)));
  float ice=smoothstep(.35,.65,land.g+(s2.b-.5)*.3)*(1.-bare);
  if(ice>0.){ float crack=texture2D(tRock,vW.xz*.045).a*.7+texture2D(tRock,vW.zx*.17).a*.3,dust=smoothstep(.50,.72,s2.b+.25*(s1.b-.5));
    vec3 c=mix(mix(vec3(.030,.095,.125),vec3(.10,.25,.30),s3.b),vec3(.55,.70,.76),crack*.65); gCol=mix(gCol,mix(c,vec3(.80,.85,.92),dust*.85),ice);
    gRough=mix(gRough,mix(.07+crack*.3,.6,dust),ice); gN=normalize(mix(gN,normalize(vec3((s2.r-.5)*.05,1.,(s2.g-.5)*.05)+sn*dust*.5),ice)); snow*=1.-ice*(1.-dust); }
  gSpark=0.; if(d<11.){ vec2 c=floor(vW.xz*85.); float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453); gSpark=step(.9955,h)*smoothstep(.90,1.,fract(h*971.+dot(vAir/d,vec3(31.,17.,23.))))*(1.-d/11.)*snow*land.r*(1.-uNight*.7); }
}`;
const groundMat = bare => lit(new THREE.MeshStandardMaterial({ metalness: 0 }), { name: 'ground' + bare, fragment: SURFACE, color: `surface(${bare}.); diffuseColor.rgb=gCol;`, rough: 'float roughnessFactor=gRough;',
  bump: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);', glow: 'totalEmissiveRadiance+=vec3(1.,.95,.88)*gSpark*7.;' });

// つなぎ目なしにくり返せる模様：赤と緑は面のかたむき、青は高さ、透明度は線（ひび）
const tile = (data, size) => { const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const CUTOUT = 'vec4 cut=texture2D(map,vMapUv); diffuseColor=vec4(diffuse*min(cut.rgb/max(cut.a,.02),vec3(1.)),cut.a);';   // 抜き模様：透ける所の黒が、ふちににじまないよう、色を透明度で割りもどす
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ── 木（高さ 7m の、雪をかぶった針葉樹）──
const branchTex = () => paint(512, 256, g => {                                        // 左が枝の付け根、右が先。上の 1 割は幹の皮
  let n = 0; const r = () => hash(++n, 7, 92), Y = 140, twigs = []; g.lineCap = 'round';
  for (let x = 6; x < 460; x += 17) for (const s of [-1, 1]) twigs.push([x + r() * 9, Y, s * (0.75 + r() * 0.3), Math.min(100, 34 + x * 0.4) * (x > 300 ? (520 - x) / 220 : 1) * (0.75 + r() * 0.4)]);
  twigs.push([0, Y, 0, 500]);
  for (const [x, y, a, len] of twigs) {
    g.strokeStyle = '#3b2d22'; g.lineWidth = a ? 2 : 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len * 0.92, y + Math.sin(a) * len * 0.92); g.stroke();
    for (let i = 0; i < len; i += 2.4) for (const s of [-1, 1]) {                     // 針葉：小枝の両がわへ、前向きに
      const px = x + Math.cos(a) * i, py = y + Math.sin(a) * i, l = 7 + r() * 7, t = a + s * (0.5 + r() * 0.45), k = r();
      g.strokeStyle = `rgb(${20 + k * 42},${42 + k * 48},${34 + k * 26})`; g.lineWidth = 1.25; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(t) * l, py + Math.sin(t) * l); g.stroke(); }
  }
  for (const [x, y, a, len] of twigs) for (let i = 4; i < len; i += 7) if (r() < (a ? 0.42 : 0.7)) {   // つもった雪：小枝の上に、とぎれとぎれに
    const k = r(), l = 5 + r() * 8; g.strokeStyle = `rgba(${224 + k * 26},${232 + k * 20},${242 + k * 12},${0.8 + r() * 0.2})`; g.lineWidth = 3 + r() * 3.5; g.beginPath(); g.moveTo(x + Math.cos(a) * i, y + Math.sin(a) * i); g.lineTo(x + Math.cos(a) * (i + l), y + Math.sin(a) * (i + l)); g.stroke(); }
  for (let x = 0; x < 512; x += 3) { const k = r() * 40; g.fillStyle = `rgb(${52 + k},${42 + k * 0.85},${36 + k * 0.8})`; g.fillRect(x, 0, 3, 24); }
});
function treeGeometry() {
  const P = [], NO = [], UV = [], I = [], H = 7, v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let j = 0; j < 2; j++) for (let i = 0; i <= 6; i++) { const a = i / 6 * 6.2832, r = j ? 0.03 : 0.17; P.push(Math.sin(a) * r, j * H * 0.97, Math.cos(a) * r); NO.push(Math.sin(a), 0.1, Math.cos(a)); UV.push(i / 6, 0.95 + j * 0.03); if (!j && i < 6) I.push(i, i + 1, i + 7, i + 1, i + 8, i + 7); }
  for (let t = 0; t < 17; t++) {
    const f = t / 16, y = 0.7 + (H - 1.0) * Math.pow(f, 0.95), len = 1.72 * Math.pow(1 - f, 0.9) + 0.2, n = f > 0.75 ? 4 : 6;
    for (let b = 0; b < n; b++) for (const roll of [0.25, 1.75]) {                    // 枝 1 本は、寝かせた板と立てた板の 2 枚：横から見ても薄くならない
      const a = (b + hash(t, b, 93) * 0.7 + t * 0.5) / n * 6.2832, l = len * (0.82 + hash(t, b, 94) * 0.36), droop = 0.42 - f * 0.5 + hash(t, b, 95) * 0.2, base = P.length / 3;
      q.setFromEuler(e.set(roll, 0, 0));
      for (let s = 0; s <= 2; s++) for (const c of [-1, 1]) {
        const u = s / 2; v.set(0, 0, c * l * 0.34).applyQuaternion(q); const out = u * l, x = Math.sin(a) * out + Math.cos(a) * v.z, z = Math.cos(a) * out - Math.sin(a) * v.z, h = y + v.y - out * droop - u * u * l * 0.16;
        P.push(x, h, z); v.set(x * 0.75, 0.55 + 0.25 * f, z * 0.75).normalize(); NO.push(v.x, v.y, v.z); UV.push(u * 0.98 + 0.01, c * 0.43 + 0.455);
        if (s < 2 && c < 0) { const k = base + s * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NO, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g;
}
// 岩：球を、いろいろな向きの平面で切り落とした形（割れた石らしい、平らな面と角が出る）
function rockGeometry(seed) {
  const planes = Array.from({ length: 15 }, (_, i) => { const y = hash(i, seed, 96) * 2 - 1, a = hash(i, seed, 97) * 6.2832, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a), 0.62 + hash(i, seed, 98) * 0.3]; });
  let g = new THREE.IcosahedronGeometry(1, 5); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let r = 1; for (const [a, b, c, d] of planes) { const k = a * x + b * y + c * z; if (k > 0.05) r = Math.min(r, d / k); }
    r *= 1 + 0.05 * noise(x * 3 + seed, y * 3 + z * 2, 99); p.setXYZ(i, x * r, y * r * 0.82, z * r);
  }
  g.computeVertexNormals(); return g;
}

const SKY = `varying vec3 vD; uniform float uSoft; ${AIR}
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float v=0.,a=.5; for(int i=0;i<6;i++){ v+=vn(p)*a; p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return v; }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.),s=max(dot(d,SUN_DIR),0.);
  vec3 c=mix(vec3(.30,.47,.76),vec3(.075,.19,.47),pow(y,.55)); c=mix(c,haze(d),exp(-y*6.5)); c+=vec3(1.,.70,.42)*(pow(s,7.)*.22+pow(s,70.)*.55);
  vec2 p=d.xz/(y+.13); float n=fb(p*1.15+3.7),m=fb(p*1.15+3.7+SUN_DIR.xz*.22),cov=smoothstep(.50,.74,n)*smoothstep(.015,.14,y),l=clamp(.55+(n-m)*3.2+pow(s,3.)*.35,0.,1.);
  c=mix(c,mix(vec3(.42,.49,.63),vec3(1.28,1.08,.90),l),cov*.88); float ci=fb(vec2(p.x*.5+p.y*.4,p.y*2.6-p.x*2.1)*.8); c+=vec3(.55,.50,.48)*smoothstep(.52,.85,ci)*smoothstep(.05,.3,y)*.45*(1.-cov);
  c+=vec3(1.,.84,.62)*smoothstep(.9990,.9996,s)*mix(45.,3.,uSoft)*(1.-cov*.8);
  if(d.y<0.) c=mix(haze(d),vec3(.50,.57,.70)*.75,smoothstep(0.,-.25,d.y)*uSoft);
  gl_FragColor=vec4(c,1.); }`;

const NIGHT_SKY = SKY.slice(0, SKY.indexOf('void main()')) + `float h3(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.),s=max(dot(d,SUN_DIR),0.); vec3 c=mix(vec3(.012,.020,.045),vec3(.004,.007,.020),pow(y,.5));
  vec3 g=d*95.,i=floor(g); float k=h3(i),r=length(fract(g)-.5-(vec3(h3(i+7.),h3(i+13.),h3(i+29.))-.5)*.5); c+=step(.988,k)*smoothstep(.24,.0,r)*(.35+2.2*h3(i+3.))*mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h3(i+5.))*smoothstep(.02,.2,d.y);
  float milk=fb(d.xz*2.+d.y*3.)*smoothstep(.45,.0,abs(dot(d,normalize(vec3(.5,.35,-.8))))); c+=vec3(.020,.022,.038)*milk*milk*5.*smoothstep(.05,.4,d.y);
  float n=max(d.z,0.),w=fb(vec2(d.x*2.2,d.z*1.3)+1.7),band=exp(-pow((d.y-.24-.20*w-.05*sin(d.x*7.+w*5.))*7.,2.)),fold=.45+.55*fb(vec2(d.x*16.+w*7.,d.y*1.6)); c+=mix(vec3(.05,.42,.24),vec3(.22,.10,.42),smoothstep(.25,.55,d.y))*band*fold*smoothstep(.1,.7,n)*.62;
  c+=vec3(.30,.36,.48)*(pow(s,40.)*.16+pow(s,90.)*.12);
  c=mix(c,vec3(.007,.012,.026)+vec3(.030,.040,.060)*pow(s,6.),exp(-y*9.)); gl_FragColor=vec4(c,1.); }`;

export async function makeScenery(renderer, w, rest = async () => {}) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, 0.00085);
  renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
  const map = new THREE.DataTexture(w.map, N, N); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; U.uMap.value = map;
  await rest('雪と岩の模様を描いています');
  U.tSnow.value = tile(w.snow, 256); U.tRock.value = tile(w.rock, 512);

  // ── 空と光：空を計算で 1 回だけ描き、背景と「まわりから来る光」（HDRI のかわり）の両方に使う ──
  await rest('空を描いています');
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSoft: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKY });
  const skyScene = new THREE.Scene(); skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat));
  const cube = new THREE.WebGLCubeRenderTarget(768, { type: THREE.HalfFloatType }); new THREE.CubeCamera(0.1, 50, cube).update(renderer, skyScene); 
  // 昼の空と夜の空を、時刻に合わせて混ぜる。いつもカメラを包む大きな球に、いちばん先に描く
  // 月：この島の夜空には、月の丸がない（かさと、影だけ）。島の名まえが分かると、のぼる（uMoon 0〜1。api.moon）
  const dark = new THREE.WebGLCubeRenderTarget(640, { type: THREE.HalfFloatType }), nightMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSoft: { value: 0 } }, vertexShader: skyMat.vertexShader, fragmentShader: NIGHT_SKY }), ball = skyScene.children[0]; ball.material = nightMat; new THREE.CubeCamera(0.1, 50, dark).update(renderer, skyScene); ball.material = skyMat; nightMat.dispose();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: cube.texture }, b: { value: dark.texture }, uNight: U.uNight, uMoon: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; uniform samplerCube a,b; uniform float uNight,uMoon; const vec3 SUN_DIR=${f3(SUN)};
void main(){ float t=smoothstep(.35,1.,uNight),s=max(dot(normalize(vD),SUN_DIR),0.); vec3 q=(normalize(vD)-SUN_DIR)*30.; float sea=.5+.5*sin(q.x*3.1+sin(q.y*4.3)*1.3)*sin(q.y*3.7+q.z*2.1);
  gl_FragColor=vec4(textureCube(a,vD).rgb*(1.-t)*mix(1.,.12,min(uNight*1.6,1.))+textureCube(b,vD).rgb*t+uMoon*t*(vec3(1.9,2.,2.1)*smoothstep(.99925,.99945,s)*(.74+.26*sea)+vec3(.30,.36,.48)*pow(s,500.)*.5),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); dome.renderOrder = -1000; dome.frustumCulled = false; scene.add(dome);
  skyMat.uniforms.uSoft.value = 1; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(skyScene, 0.01, 0.1, 50).texture; pm.dispose();
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.80, 0.58), 5.2); sun.castShadow = true; scene.add(sun, sun.target);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 }); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004; sun.shadow.radius = 2.5;
  const sunX = new THREE.Vector3(...SUN).cross(new THREE.Vector3(0, 1, 0)).normalize(), sunY = new THREE.Vector3().crossVectors(sunX, new THREE.Vector3(...SUN));

  // ── 地面：100m 四方の板 225 枚。遠いほど粗い網（2・4・10・20m）。ちがう粗さのすき間は、ふちを下へのばして隠す ──
  await rest('島をならべています');
  const ground = groundMat(0), Q = 50, STEPS = [1, 2, 5, 10], indexOf = STEPS.map(st => {
    const m = Q / st + 1, a = [], ring = []; for (let k = 0; k < m - 1; k++) for (let i = 0; i < m - 1; i++) { const n = k * m + i; a.push(n, n + m, n + 1, n + 1, n + m, n + m + 1); }
    for (let i = 0; i < m - 1; i++) ring.push(i); for (let k = 0; k < m - 1; k++) ring.push(k * m + m - 1); for (let i = m - 1; i > 0; i--) ring.push((m - 1) * m + i); for (let k = m - 1; k > 0; k--) ring.push(k * m);
    ring.forEach((n, i) => { const s = m * m + i, t = m * m + (i + 1) % ring.length, o = ring[(i + 1) % ring.length]; a.push(n, o, s, o, t, s); }); return { m, ring, index: new THREE.BufferAttribute(new Uint16Array(a), 1) };
  });
  const chunks = [];
  const build = (c, l) => {
    const st = STEPS[l], { m, ring, index } = indexOf[l], n = m * m + ring.length, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4);
    for (let k = 0, v = 0; k < m; k++) for (let i = 0; i < m; i++, v++) {
      const I = c.i * Q + i * st, K = c.k * Q + k * st, p = v * 3, q = v * 4, l = I ? I - 1 : 0, r = I < N - 1 ? I + 1 : I, d = K ? K - 1 : 0, u = K < N - 1 ? K + 1 : K;
      const a = (w.H[K * N + l] - w.H[K * N + r]) / ((r - l) * CELL), b = (w.H[d * N + I] - w.H[u * N + I]) / ((u - d) * CELL), s = 127 / Math.sqrt(a * a + 1 + b * b);
      pos[p] = -HALF + I * CELL; pos[p + 1] = w.H[K * N + I]; pos[p + 2] = -HALF + K * CELL; nor[q] = a * s; nor[q + 1] = s; nor[q + 2] = b * s;
    }
    for (let i = 0, v = m * m; i < ring.length; i++, v++) { const r = ring[i]; for (let j = 0; j < 3; j++) { pos[v * 3 + j] = pos[r * 3 + j]; nor[v * 4 + j] = nor[r * 4 + j]; } pos[v * 3 + 1] -= 1.5 * st; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setIndex(index); g.computeBoundingSphere(); return g;
  };
  for (let k = 0; k < 15; k++) for (let i = 0; i < 15; i++) {
    const c = { i, k, x: -HALF + i * 100 + 50, z: -HALF + k * 100 + 50, geo: [], l: 3 }; let top = -99; for (let b = 0; b <= Q; b += 2) for (let a = 0; a <= Q; a += 2) top = Math.max(top, w.H[(k * Q + b) * N + i * Q + a]);
    if (top < -1) continue;                                                           // 海の底だけの板は描かない
    c.mesh = new THREE.Mesh(c.geo[3] = build(c, 3), ground); c.mesh.receiveShadow = true; scene.add(c.mesh); chunks.push(c);
  }
  const relod = (x, z, all) => { let made = 0; for (const c of chunks) {
    const d = Math.max(Math.abs(c.x - x), Math.abs(c.z - z)) - 50, want = d < 45 ? 0 : d < 150 ? 1 : d < 420 ? 2 : 3;
    if (want === c.l) continue; if (!c.geo[want]) { if (made++ && !all) continue; c.geo[want] = build(c, want); }   // 細かい網を作るのは 1 コマに 1 枚まで
    c.l = want; c.mesh.geometry = c.geo[want];
  } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), lit(new THREE.MeshStandardMaterial({ roughness: 0.1 }), { name: 'sea', fragment: 'vec3 gN; float foam;',
    color: `float d=length(vAir); vec4 a=texture2D(tSnow,vW.xz*.045+uTime*vec2(.006,.004)),b=texture2D(tSnow,vW.zx*.17-uTime*vec2(.013,.009)),e=texture2D(tSnow,vW.xz*.009); vec2 r=(a.rg-.5)*.34+(b.rg-.5)*.26*(1.-smoothstep(20.,160.,d)); gN=normalize(vec3(r.x,1.,r.y));
      float s=land.a*step(abs(vW.x),750.)*step(abs(vW.z),750.); foam=smoothstep(.955,.985,s+(b.b-.5)*.05+(a.b-.5)*.05+sin(uTime*.7+e.b*9.)*.012); diffuseColor.rgb=mix(mix(vec3(.006,.030,.045),vec3(.045,.15,.165),s*s*s),vec3(.80,.86,.90),foam*.85); land.rb=vec2(mix(1.,land.r,step(.01,s)),1.);`,
    rough: 'float roughnessFactor=mix(.10,.8,foam);', bump: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);' })); sea.receiveShadow = false; scene.add(sea);

  // ── 木・岩・草：近くの分だけを、少し動くたびに並べなおす ──
  await rest('木を植えています');
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), R = new THREE.Quaternion(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), QY = new THREE.Quaternion(), put = (m, n, x, y, z, s, ry) => m.setMatrixAt(n, M.compose(V.set(x, y, z), R.setFromAxisAngle(UP, ry), Z.setScalar(s)));
  const bTex = branchTex(), treeGeo = treeGeometry();
  const treeNear = new THREE.InstancedMesh(treeGeo, lit(new THREE.MeshStandardMaterial({ map: bTex, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.85 }), { name: 'tree', color: CUTOUT + 'diffuseColor.rgb*=.5+.5*smoothstep(-2.,2.2,vDeep*1.6-1.2); { vec2 c=floor(gl_FragCoord.xy); if(length(vAir)<2.+2.2*fract(52.9829189*fract(dot(c,vec2(.06711056,.00583715))))) discard; }', fragment: 'varying float vDeep;', vertex: 'varying float vDeep;', place: '#include <begin_vertex>\nvDeep=length(position.xz);', bump: 'normal=normalize(vNormal);' }), 420); treeNear.castShadow = treeNear.receiveShadow = true; treeNear.frustumCulled = false; scene.add(treeNear);
  // 遠い木の板：近くの木を横から 1 回だけ写した絵を、いつもカメラのほうへ向ける。近くの木を立てた範囲（uNear）の中では消える
  const shot = new THREE.WebGLRenderTarget(256, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), shotScene = new THREE.Scene(), shotCam = new THREE.OrthographicCamera(-2, 2, 7.3, -0.1, 0.1, 20); shotCam.position.z = 10;
  const shotMat = new THREE.MeshBasicMaterial({ map: bTex, alphaTest: 0.38, side: THREE.DoubleSide, toneMapped: false }); shotMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', CUTOUT + 'diffuseColor.rgb*=.45+.55*smoothstep(-2.,2.2,length(vP.xz)*1.6-1.2);').replace('#include <common>', '#include <common>\nvarying vec3 vP;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); };   // 幹に近い奥ほど暗く写す
  shotScene.add(new THREE.Mesh(treeGeo, shotMat)); const oldClear = renderer.getClearColor(new THREE.Color()).clone(); renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(shot); renderer.clear(); renderer.render(shotScene, shotCam); renderer.setRenderTarget(null); renderer.setClearColor(oldClear, 1);
  const farGeo = new THREE.PlaneGeometry(4, 7.4).translate(0, 3.6, 0), farMat = lit(new THREE.MeshStandardMaterial({ map: shot.texture, alphaTest: 0.42, roughness: 0.9 }), { name: 'treefar', color: CUTOUT,
    normal: 'vec3 at=instanceMatrix[3].xyz,toCam=normalize(vec3(cameraPosition.x-at.x,0.,cameraPosition.z-at.z)),side=vec3(toCam.z,0.,-toCam.x); vec3 objectNormal=normalize(side*position.x*.55+toCam*.55+vec3(0.,.55,0.));',
    place: 'float flip=fract(at.x*.37)<.5?-1.:1.; vec3 transformed=(side*position.x+vec3(0.,position.y,0.))*step(uNear.z,distance(at.xz,uNear.xy)); vMapUv.x=flip<0.?1.-vMapUv.x:vMapUv.x;' });
  const cells = new Map(); for (let n = 0; n < w.trees.length; n += 5) { const q = Math.floor((w.trees[n] + HALF) / 250) * 9 + Math.floor((w.trees[n + 2] + HALF) / 250); if (!cells.has(q)) cells.set(q, []); cells.get(q).push(n); }
  for (const list of cells.values()) { const m = new THREE.InstancedMesh(farGeo, farMat, list.length); list.forEach((n, i) => m.setMatrixAt(i, M.makeScale(w.trees[n + 3], w.trees[n + 3], w.trees[n + 3]).setPosition(w.trees[n], w.trees[n + 1], w.trees[n + 2]))); m.computeBoundingSphere(); scene.add(m); }

  const stoneMat = groundMat(1), rockNear = [1, 2, 3].map(s => { const m = new THREE.InstancedMesh(rockGeometry(s), stoneMat, 160); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; });
  const chipped = (...cuts) => { const block = new THREE.BoxGeometry(1, 1, 1, ...cuts).translate(0, 0.5, 0), p = block.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.16 * y + 0.13 * noise(x * 2.5 + 5, y * 6 + z * 2.5, 120), e = 1 - 0.1 * (Math.abs(x) > 0.45 && Math.abs(z) > 0.45 ? 1 : 0); p.setXYZ(i, x * k * e, y + 0.03 * noise(x * 4, z * 4, 121) * (y > 0.5 ? 1 : 0), z * k * e); } block.computeVertexNormals(); return block; }, block = chipped(5, 12, 5); Object.assign(block.userData, { far: chipped(3, 6, 3), reach: 30 });   // far：30 m より遠い盤で使う、あらい形（adventure2-parts.js の coarse）
  const posts = []; for (let n = 0; n < w.stones.length; n += 6) { const [x, y, z, h, wide, ry] = w.stones.slice(n, n + 6); posts.push(M.clone().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(wide, h, wide * 0.8))); }
  for (const [j, g] of REGIONS.entries()) if (j && j !== 5) {                         // 門の上に渡した石
    const [a, b] = [-1, 1].map(s => { for (let n = 0; n < w.stones.length; n += 6) if (Math.hypot(w.stones[n] - g.x - s * 2.6, w.stones[n + 2] - g.z) < 0.01) return new THREE.Vector3(w.stones[n], w.stones[n + 1] + w.stones[n + 3], g.z); }), d = b.clone().sub(a), l = d.length(); a.addScaledVector(d, -0.19); a.y += 0.3;
    posts.push(new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(0.75, l * 1.38, 1.25)));
  }
  const post = new THREE.InstancedMesh(block, stoneMat, posts.length); posts.forEach((m, i) => post.setMatrixAt(i, m)); post.castShadow = post.receiveShadow = true; post.frustumCulled = false; scene.add(post);
  const grassTex = paint(256, 128, g => { let n = 0; const r = () => hash(++n, 3, 130); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = 108 + r() * 40, k = r() * 50, tip = 128 + (x - 128) * 1.7 + (r() - 0.5) * 80; g.strokeStyle = `rgb(${104 + k},${92 + k * 0.92},${70 + k * 0.8})`; g.lineWidth = 1.5 + r() * 1.8; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 60, tip, 8 + r() * 70); g.stroke(); } });
  const blade = new THREE.PlaneGeometry(0.95, 0.6).translate(0, 0.27, 0), gp = [], gu = [], gi = []; for (let k = 0; k < 3; k++) { const g = blade.clone().rotateY(k * 1.05); gp.push(...g.attributes.position.array); gu.push(...g.attributes.uv.array); gi.push(...[0, 2, 1, 2, 3, 1].map(i => i + k * 4)); }
  const grassGeo = new THREE.BufferGeometry(); grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gp.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); grassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); grassGeo.setIndex(gi);
  const grass = new THREE.InstancedMesh(grassGeo, lit(new THREE.MeshStandardMaterial({ map: grassTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.95 }), { name: 'grass', color: CUTOUT, bump: 'normal=normalize(vNormal);',
    vertex: 'uniform float uTime;', place: '#include <begin_vertex>\ntransformed.x+=sin(uTime*1.7+instanceMatrix[3].x*.8+instanceMatrix[3].z)*.07*position.y/.4;' }), 700); grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);

  const q = { shadow: 1024, bloom: false, snow: 700, trees: 55, grass: 28 }, last = { x: 1e9, z: 1e9 }, lastR = { x: 1e9, z: 1e9 }, lastG = { x: 1e9, z: 1e9 };
  const moved = (l, x, z, d) => Math.hypot(l.x - x, l.z - z) > d && (l.x = x, l.z = z, true);
  function plant(x, z, all) {                                                        // 1 コマに並べなおすのは 1 種類だけ（重なると、一瞬止まって見える）
    if (moved(last, x, z, 6)) {
      let n = 0; for (let i = 0; i < w.trees.length && n < 420; i += 5) { const T = w.trees, dx = T[i] - x, dz = T[i + 2] - z; if (dx * dx + dz * dz < q.trees * q.trees) put(treeNear, n++, T[i], T[i + 1], T[i + 2], T[i + 3], T[i + 4]); }
      treeNear.count = n; treeNear.instanceMatrix.needsUpdate = true; U.uNear.value.set(x, z, q.trees); if (!all) return;
    }
    if (moved(lastR, x, z, 14)) {
      const n = [0, 0, 0]; for (let i = 0; i < w.rocks.length; i += 5) { const T = w.rocks, k = i / 5 % 3, dx = T[i] - x, dz = T[i + 2] - z, r = 60 + T[i + 3] * 75; if (n[k] < 160 && dx * dx + dz * dz < r * r) put(rockNear[k], n[k]++, T[i], T[i + 1], T[i + 2], T[i + 3], T[i + 4]); }
      rockNear.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; }); if (!all) return;
    }
    if (moved(lastG, x, z, 4)) {
      let n = 0; const r = q.grass, a = Math.floor((x - r) / 1.3), b = Math.floor((z - r) / 1.3), e = Math.ceil(2 * r / 1.3);
      for (let k = b; k <= b + e; k++) for (let i = a; i <= a + e && n < 700; i++) {
        const gx = (i + hash(i, k, 131)) * 1.3, gz = (k + hash(i, k, 132)) * 1.3, d = Math.hypot(gx - x, gz - z); if (d > r || hash(i, k, 133) > 0.02 + 0.6 * clamp01(noise(gx / 16, gz / 16, 134) * 2 - 0.25)) continue;
        const h = w.heightAt(gx, gz); if (h < 1.6 || h > 60 || w.iceAt(gx, gz) || w.normalAt(gx, gz)[1] < 0.82) continue;
        put(grass, n++, gx, h - 0.04, gz, (0.4 + hash(i, k, 135) * 0.75) * Math.min(1, (r - d) / 14), hash(i, k, 136) * 6.28);
      }
      grass.count = n; grass.instanceMatrix.needsUpdate = true;
    }
  }

  // ── ふる雪・たき火・足あと ──
  const dots = (n, uniforms, vertex, fragment, blending = THREE.NormalBlending) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3).map((_, i) => hash(i, 1, 140)); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { uTime: U.uTime, uNight: U.uNight, uPx: { value: 1 }, ...uniforms }, vertexShader: `uniform float uTime,uPx; varying float vA; ${vertex}`, fragmentShader: `varying float vA; uniform float uNight; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*vA; ${fragment}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; scene.add(m); return m; };
  const flakes = dots(1600, {}, `void main(){ vec3 b=vec3(26.,15.,26.),v=position*b+uTime*vec3(-.9-position.y*.6,-1.05-position.x*.5,.35); v.x+=sin(uTime*1.3+position.z*40.)*.35; vec3 p=mod(v-cameraPosition,b)-b*.5; vec4 m=viewMatrix*vec4(p,0.); gl_Position=projectionMatrix*m;
    gl_PointSize=uPx*(.018+.022*position.y)/max(-m.z,.4); vA=.85*smoothstep(13.,8.,length(p))*smoothstep(.5,1.6,-m.z); }`, 'gl_FragColor=vec4(vec3(1.05,1.02,1.)*mix(1.,.10,uNight),a);');
  const sparkAt = new THREE.Vector3(0, -99, 0);
  const sparks = dots(46, { uAt: { value: sparkAt } }, `uniform vec3 uAt; void main(){ float t=fract(uTime*(.22+position.y*.2)+position.x); vec3 p=uAt+vec3((position.x-.5)*.5+sin(uTime*2.+position.z*30.)*t*.5-t*.6,.3+t*3.2,(position.z-.5)*.5+cos(uTime*1.7+position.x*30.)*t*.4); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=uPx*.035*(1.-t)/max(-m.z,.4); vA=1.-t; }`, 'gl_FragColor=vec4(vec3(6.,2.2,.5)*a,a);', THREE.AdditiveBlending);
  // たき火の薪と、まわりの石（7 か所）。炎は flame(大きさ) で作り、いつもカメラのほうへ向ける
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, 1.15, 9), lit(new THREE.MeshStandardMaterial({ color: 0x2c1f18, roughness: 0.95 })), FIRES.length * 5), pit = new THREE.InstancedMesh(rockNear[0].geometry, stoneMat, FIRES.length * 10), tilt = new THREE.Euler();
  FIRES.forEach((f, j) => {
    const y = w.heightAt(f.x, f.z);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; logs.setMatrixAt(j * 5 + i, M.compose(V.set(f.x + Math.sin(a) * 0.26, y + 0.24, f.z + Math.cos(a) * 0.26), R.setFromEuler(tilt.set(-0.95 * Math.cos(a), 0, 0.95 * Math.sin(a))), Z.setScalar(1))); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; put(pit, j * 10 + i, f.x + Math.sin(a) * 0.82, y + 0.05, f.z + Math.cos(a) * 0.82, 0.17 + hash(i, 5, 141) * 0.07, a * 3); }
  });
  for (const m of [logs, pit]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const flameGeo = new THREE.PlaneGeometry(1.1, 1.5).translate(0, 0.78, 0), flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, tSnow: U.tSnow }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uTime; uniform sampler2D tSnow; void main(){ float y=vU.y,n=texture2D(tSnow,vec2(vU.x*.32,y*.24-uTime*.42)).b,m=texture2D(tSnow,vec2(vU.x*.7+.3,y*.5-uTime*.75)).b; float x=(vU.x-.5)*2.+(n-.5)*1.3*y; float f=smoothstep(.0,.55,(1.-y*1.05)*(.55+.9*n*m*2.)-abs(x)*(.75+y*1.5)+.12)*smoothstep(0.,.08,y);
      gl_FragColor=vec4(mix(vec3(2.6,.42,.05),vec3(6.5,3.6,1.1),f*f)*f,f);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), flames = [];
  const flame = size => { const m = new THREE.Mesh(flameGeo, flameMat); m.scale.setScalar(size); m.visible = false; scene.add(m); flames.push(m); return m; };
  const glows = [0, 1].map(() => { const l = new THREE.PointLight(0xff7a2c, 0, 16, 1.8); scene.add(l); return l; }); let warm = [];   // 火の明かりは 2 つまで：手に持った火・ランタンと、いちばん近い火に置く
  const PRINTS = 160, prints = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), lit(new THREE.MeshStandardMaterial({ color: 0x3a4a66, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), PRINTS); prints.frustumCulled = false; prints.renderOrder = 1; prints.count = 0; scene.add(prints); let printN = 0;
  // 足あと：左右の足がついた所に、雪のくぼみを 1 つ置く（古いものから使い回す）
  function print(x, z, ry, side) {
    x += Math.cos(ry) * 0.1 * side; z -= Math.sin(ry) * 0.1 * side; const h = w.heightAt(x, z); if (h < 2.6 || w.iceAt(x, z)) return;
    R.setFromUnitVectors(UP, V.set(...w.normalAt(x, z, 0.5))).multiply(QY.setFromAxisAngle(UP, ry)); prints.setMatrixAt(printN % PRINTS, M.compose(V.set(x, h + 0.015, z), R, Z.set(0.085, 1, 0.125))); prints.count = Math.min(PRINTS, ++printN); prints.instanceMatrix.needsUpdate = true;
  }

  // ── 光のにじみ：明るい所だけを小さな画面へ取り出し、ぼかしながら縮めて広げ、足しもどす ──
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))), quadScene = new THREE.Scene(), quadCam = new THREE.Camera(); quad.frustumCulled = false; quadScene.add(quad);
  const pass = (uniforms, body) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 vU; uniform sampler2D a; uniform vec2 px; ${body}` });
  const down = pass({ a: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } }, 'uniform float cut; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 s=min(texture2D(a,vU+(vec2(i/2,i-i/2*2)-.5)*px).rgb,vec3(12.)); float l=max(s.r,max(s.g,s.b)); c+=cut>0.?s*max(l-cut,0.)/max(l,1e-3)/(1.+l*.12):s; } gl_FragColor=vec4(c*.25,1.); }');
  const upm = pass({ a: { value: null }, px: { value: new THREE.Vector2() } }, 'void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture2D(a,vU+(vec2(i/2,i-i/2*2)-.5)*px*1.6).rgb; gl_FragColor=vec4(c*.25,1.); }'); upm.blending = THREE.AdditiveBlending; upm.transparent = true;
  const last_ = pass({ a: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D b; ${GRADE} void main(){ gl_FragColor=vec4(grade(texture2D(a,vU).rgb+texture2D(b,vU).rgb*.22),1.);\n#include <colorspace_fragment>\n}`);
  let targets = null; const size = new THREE.Vector2();
  const run = (mat, from, to) => { mat.uniforms.a.value = from.texture; mat.uniforms.px.value.set(1 / from.width, 1 / from.height); quad.material = mat; renderer.setRenderTarget(to); renderer.render(quadScene, quadCam); };
  function render(camera) {
    renderer.info.reset();
    if (!q.bloom) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.getDrawingBufferSize(size);
    if (!targets || targets[0].width !== size.x || targets[0].height !== size.y) { targets?.forEach(t => t.dispose()); targets = [0, 2, 4, 8, 16, 32].map(d => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(size.x / (d || 1))), Math.max(1, Math.ceil(size.y / (d || 1))), { type: THREE.HalfFloatType, samples: d ? 0 : 4, depthBuffer: !d })); }
    renderer.setRenderTarget(targets[0]); renderer.render(scene, camera); const auto = renderer.autoClear; renderer.autoClear = false;
    down.uniforms.cut.value = 1.15; run(down, targets[0], targets[1]); down.uniforms.cut.value = 0; for (let i = 2; i < 6; i++) run(down, targets[i - 1], targets[i]);
    for (let i = 5; i > 1; i--) run(upm, targets[i], targets[i - 1]);
    last_.uniforms.b.value = targets[1].texture; run(last_, targets[0], null); renderer.autoClear = auto;
  }

  const api = {
    scene, render, print, q, flame, block, stone: groundMat(2), warm(v) { warm = v; },
    moon(v) { const n = v * U.uNight.value; dome.material.uniforms.uMoon.value = v; sun.intensity += 0.55 * n; U.uAmb.value.addScalar(0.02 * n); },   // night のあとに呼ぶ。月が出ると、雪が明るくなる
    // 0 が昼、1 が夜。月明かりは、日の光と同じ向きの、弱く青い光（影の向きが変わらないので、地図に焼いた山の影がそのまま使える）
    night(n) { U.uNight.value = n; const d = 1 - n; sun.color.setRGB(d + 0.42 * n, 0.80 * d + 0.56 * n - 0.20 * n * d, 0.58 * d + n - 0.45 * n * d); sun.intensity = 5.2 * d * d + 0.42 * n; U.uAmb.value.setRGB(d + 0.045 * n, d + 0.062 * n, d + 0.115 * n); },        // stone：雪のつもらない石（謎の道具）／warm：火の明かりを置く所
    set(o) {                                                                          // 画質を変える。trees と grass は、くわしく描く範囲（m）
      Object.assign(q, o); sun.castShadow = q.shadow > 0; if (q.shadow && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      flakes.geometry.setDrawRange(0, q.snow); flakes.visible = q.snow > 0; grass.visible = q.grass > 0; last.x = lastG.x = 1e9; if (!q.bloom && targets) { targets.forEach(t => t.dispose()); targets = null; }
    },
    update(camera, x, y, z, time, far) {                                              // far：遠くへ飛んだ直後は、まわりの地面を一度に作る
      U.uTime.value = time; relod(camera.position.x, camera.position.z, far); plant(x, z, far);
      const px = renderer.getDrawingBufferSize(size).y / (2 * Math.tan(camera.fov * Math.PI / 360)); flakes.material.uniforms.uPx.value = sparks.material.uniforms.uPx.value = px;
      for (const m of flames) if (m.visible) m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
      glows.forEach((l, i) => { const h = warm[i]; l.intensity = h ? h.power * (1 + (h.wide ? 0.03 : 0.12) * (Math.sin(time * 11 + i) + Math.sin(time * 17.3))) : 0; if (h) { l.position.set(h.x, h.y, h.z); l.distance = h.wide || 16; } });
      const fire = warm.find(h => h.fire); sparks.visible = !!fire; if (fire) sparkAt.set(fire.x, fire.y - 0.9, fire.z); dome.position.copy(camera.position); api.camera = camera;
      // 影の範囲はキャラについて回る。影の粒の幅ずつ動かして、ふちがちらつかないようにする
      const t = 60 / (q.shadow || 1024), a = V.set(x, y, z).dot(sunX), b = V.dot(sunY); V.addScaledVector(sunX, Math.round(a / t) * t - a).addScaledVector(sunY, Math.round(b / t) * t - b);
      sun.target.position.copy(V); sun.position.set(...SUN).multiplyScalar(80).add(V);
    },
    get info() { return renderer.info.render; },
  };
  api.set({}); return api;
}
