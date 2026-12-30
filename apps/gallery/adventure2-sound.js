/* もふもふ冒険 2 の音：WebAudio の発振だけ（音のファイルはない）。通話のじゃまにならないよう小さく、設定で切れる。
   ブラウザーの決まりで、画面に 1 度さわるまでは鳴らせない（adventure2.html が、さわった時に wake を呼ぶ）。
   音がなくても遊べるように、知らせは、かならず絵か文字でも出す */
const KEY = 'adventure2:sound', SCALE = [0, 2, 4, 7, 9];
// 高さ 0〜4 は五音音階。5 から上は、次の 1 オクターブ（島の名まえの 9 つの字にも使える）
export const hertz = pitch => 392 * 2 ** ((SCALE[pitch % 5] + 12 * Math.floor(pitch / 5)) / 12);
const whole = v => Math.max(0, Math.min(14, Math.round(+v) || 0));

export function makeSound() {
  let ctx = null, out = null, on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch (_) {}
  // 1 つの音：hz 高さ（to まで動く）・sec 長さ・at 始まるまでの秒。ぷつっと鳴らないよう、10 ミリ秒で立ち上げて、なめらかに消す
  const note = (hz, sec, { at = 0, vol = 0.2, type = 'triangle', to = hz } = {}) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(to, t + sec);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    o.connect(g).connect(out); o.start(t); o.stop(t + sec + 0.02);
  };
  const run = (list, step, sec, vol) => list.forEach((n, i) => note(hertz(whole(n)), sec, { at: i * step, vol }));
  const chime = (n, at, near) => { note(hertz(whole(n)), 0.9, { at, vol: 0.18 * near }); note(hertz(whole(n)) * 2, 0.5, { at, vol: 0.04 * near, type: 'sine' }); }, name = e => [6, 4, 7, 4, 6].forEach((n, i) => chime(n, 0.5 + i * 0.8, e.near));
  // スマホの小さいスピーカーでも聞こえるよう、150 Hz より下は使わない
  const SOUND = {
    tone: e => note(hertz(whole(e.pitch)), 0.35, { vol: 0.24 }),
    song: e => run([...(e.song || [])].slice(0, 40), 0.42, 0.4, 0.22),                 // 高さの列を、順に鳴らす
    // 鐘：高さのちがう 5 つの波を重ねる。n 0〜5 で、鐘ごとに高さがちがう
    bell: e => {
      const f = hertz(whole(e.p?.n)) * 0.9, v = 0.2 * e.near;
      [
        [0.5, 1, 4.5], [1, 0.8, 4], [1.19, 0.4, 2.6], [1.5, 0.3, 2.1], [2.02, 0.25, 1.4]
      ].forEach(([k, a, s]) => note(f * k, s, { vol: v * a, type: 'sine' }));
    },
    lamp: () => note(1046, 0.5, { vol: 0.1, type: 'sine', to: 1318 }),
    // 謎が解けた時（solve・region・again）は、五つの光のお祝いと同じ拍で、島の名まえの 5 字。遠いほど小さい／beat：お祝いや、呼んだ字の、1 拍
    stage: () => run([0, 2, 4], 0.11, 0.45, 0.17), solve: name, region: name, again: name, beat: e => chime(e.pitch, 0, e.near),
    bad: () => { note(233, 0.2, { vol: 0.2, to: 175 }); note(208, 0.26, { at: 0.13, vol: 0.18, to: 147 }); },
    // 石がころがる：低い音を 2 つ重ねて、さげる
    roll: e => { note(220, 0.3, { vol: 0.16 * e.near, to: 156 }); note(311, 0.16, { at: 0.05, vol: 0.08 * e.near, to: 185 }); },
    undo: () => note(520, 0.1, { vol: 0.1, to: 390 }), reset: () => note(520, 0.2, { vol: 0.1, to: 260 }), copy: () => { note(1300, 0.07, { vol: 0.07 }); note(1740, 0.1, { at: 0.07, vol: 0.07 }); },
    asleep: () => note(233, 0.22, { vol: 0.14, to: 196 }), wrong: () => note(233, 0.22, { vol: 0.14, to: 196 }), thaw: () => run([4, 5], 0.09, 0.4, 0.14), call: () => run([2, 4], 0.09, 0.4, 0.14),
    take: () => note(330, 0.12, { vol: 0.12, to: 494 }), put: () => note(294, 0.14, { vol: 0.13, to: 196 }),
    torch: () => note(196, 0.4, { vol: 0.12, to: 392 }), out: () => note(330, 0.5, { vol: 0.12, to: 110 }),
      fire: () => run([0, 1, 2, 4], 0.09, 0.5, 0.14), set: () => run([2, 5], 0.14, 0.7, 0.18), hint: () => note(784, 0.5, { vol: 0.12, type: 'sine' })
  };
  const wake = () => {
    if (!on) return;
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = 0.7;
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });
  return {
    wake, get on() { return on; }, get ctx() { return ctx; },
    set(v) { on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (_) {} if (on) wake(); else ctx?.suspend().catch(() => {}); },
    // name の音を鳴らす（知らない名前なら、何もしない）。far：鳴る物までの m（遠いほど小さい）
    play(name, e = {}, far = 0) {
      if (on && ctx?.state === 'running' && Object.hasOwn(SOUND, name)) SOUND[name]({ ...e, near: Math.max(0.12, 1 / (1 + (far / 40) ** 2)) });
    }
  };
}
