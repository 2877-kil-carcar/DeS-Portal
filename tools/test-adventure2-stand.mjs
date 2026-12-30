// 13 湖のことづて：皿の列を歩いて横切っただけでは帯がつかず、立ち止まるとつく（通りすがりに、ぐうぜん解けないように）
import { bot, room, assert } from './adv2/walk.mjs';
import { play } from './adv2/gate.mjs';
import ring from './adv2/ring.mjs';
import { stoneAt, standAt } from '../apps/gallery/adventure2-k-ring.js?v=5.00';
import { field, middle } from '../apps/gallery/adventure2-k-plates.js?v=5.00';

for (const dt of [1 / 60, 1 / 20]) {
  const a = bot({ x: 0, z: 0 }, { base: { placed: [] }, dt }), p = a.p(13); a.me.warp(p.x, p.z + 4); a.tick();
  while (p.v[0] < 3) { a.settle(p); ring.solve(a, p); a.tick(); } a.settle(p); a.wait(0.5);
  const st = p.st[3], [{ w, at: [n] }] = st.sol, at = standAt(p, st, n), burn = () => p.own.burn.join(), walk = (x, z) => a.go({ x: at.x + x, z: at.z + z }, 0.3);
  for (const c of w) { play(a, p, { at: stoneAt(p, st, c - 1), label: 'さわる' }); a.tick(); }
  a.me.warp(at.x, at.z + 3); a.wait(0.3); const before = burn();
  walk(0, -3); walk(1.6, -1.6); walk(-1.6, 1.6); walk(6, 0); walk(-6, 0); assert.equal(burn(), before, '横切っただけで、帯がついた');
  a.go(at, 0.15); a.wait(0.8); assert.notEqual(burn(), before, '立ち止まっても、帯がつかない');
}
console.log('ok 皿の列：横切るだけでは数えず、立ち止まると数える');

// 18 息をあわせて：ひものはしは 2 つ。2 人が庭にいる間、3 人目は入口の外へもどり、2 人の盤は変わらない
{
  const r = room({ seed: 3, dt: 1 / 30 }), a = r.join({ x: 0, z: 0 }), p = a.p(18), south = d => ({ x: p.x + d, z: p.z - p.r - 1.5 }), f = field(p.st[0]), gate = middle(p, f, f.start); a.me.warp(p.x, p.z - p.r - 1.5);
  const b = r.join(south(2)), c = r.join(south(-6)); b.send([{ to: gate, stop: 0.3 }]); a.go(gate, 0.3); while (!b.idle) a.tick(); a.wait(0.5); const was = p.v.join();
  c.send([{ to: south(0), stop: 0.5 }, { to: gate, stop: 0.3 }]); a.wait(12); assert(c.log.includes('full'), '3 人目が、もどされない'); assert.equal(c.p(18).own.at, f.out); assert.equal(p.v.join(), was);
  b.send([{ to: south(3), stop: 0.6 }]); a.wait(8); assert.equal(c.p(18).own.at, f.start, '1 人出ても、入れない');
}
console.log('ok ひもの庭：3 人目は入口まで。1 人出れば入れる');
