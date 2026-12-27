// 和手算得出的极限比
const test = require('node:test'), assert = require('node:assert/strict'), { C, solve, fits, depth, replay, NAME, cab, flight } = require('./lib/replay.js');

// 立着的箱子（长 L、厚 w）过直角弯：转到 t 角时最长 (a·cos t + b·sin t - w) / (sin t·cos t)，取各角度里最短的
const longest = (a, b, w) => { let m = 1e9; for (let i = 1; i < 9000; i++) { const t = i/9000*Math.PI/2, s = Math.sin(t), c = Math.cos(t); m = Math.min(m, (a*c+b*s-w)/(s*c)); } return m; };
test('手算公式自己先对一遍', () => { assert.ok(Math.abs(longest(1200, 1200, 300)-2*(Math.SQRT2*1200-300)) < 1); });
for (const [a, b, w] of [[1200,1200,300],[1200,1200,600],[1000,1400,400]]) test(`拐角 ${a}×${b}，厚 ${w}：极限和手算一致`, () => {
  const m = longest(a, b, w), go = L => solve('corner', { a, b, ch: 900 }, 'box', { L, W: w, H: 850 }, true); // 顶很低，没法抬起一头取巧
  assert.ok(fits(go(Math.round(m-80))), '比极限短 8 厘米应该能过'); assert.ok(!fits(go(Math.round(m+30))), '比极限长 3 厘米应该过不去');
});

test('门：比门洞窄能过，比门洞宽过不去', () => {
  const door = { dw: 900, dh: 950, D: 0, in: 'open', ch: 2600, wt: 200 };
  assert.ok(fits(solve('door', door, 'box', { L: 1000, W: 850, H: 900 }, true))); assert.ok(!fits(solve('door', door, 'box', { L: 1000, W: 920, H: 940 }, true)));
  assert.match(solve('door', door, 'box', { L: 1000, W: 1000, H: 1000 }).proof, /门洞/);
});

test('电梯：放得下的能进，怎么放都放不下的进不去', () => {
  assert.ok(fits(solve('lift', cab, 'box', { L: 1200, W: 600, H: 1000 }, true)));
  assert.ok(!fits(solve('lift', cab, 'box', { L: 2300, W: 500, H: 800 }, true)), '比轿厢对角线还长，又不许立起来');
  assert.ok(!fits(solve('lift', cab, 'box', { L: 3300, W: 700, H: 700 })), '比轿厢里最长的斜线还长');
  assert.ok(fits(solve('lift', cab, 'box', { L: 2000, W: 700, H: 500 })), '竖起来就能进');
});

test('楼梯：小件能转过去，太厚的过不去', () => {
  assert.ok(fits(solve('stairs', flight, 'box', { L: 900, W: 500, H: 600 }))); const r = solve('stairs', flight, 'box', { L: 2000, W: 1300, H: 1250 }); assert.ok(!fits(r)); assert.match(r.proof, /梯段/);
});

// 每一项尺寸单独卡一次：家具不许放倒，别的都宽裕，只有这一项差几厘米。[关, 尺寸名, 能过的值, 过不去的值, 其余现场尺寸, 家具]
const low = { L: 1000, W: 700, H: 1000 }, wide = { L: 1000, W: 920, H: 600 }, tall = { L: 700, W: 700, H: 1500 }, cube = { L: 1000, W: 1000, H: 1000 };
const doorway = { dw: 900, dh: 2100, D: 1800, in: 'open', ch: 2600, wt: 200 };
for (const [type, k, yes, no, s, z] of [
  ['lift', 'dw', 960, 900, cab, wide], ['lift', 'dh', 1040, 960, { ...cab, ch: 1050 }, low], ['lift', 'ch', 1040, 960, cab, low], ['lift', 'cd', 1500, 1350, { ...cab, cw: 1000 }, { L: 1430, W: 850, H: 800 }], ['lift', 'hall', 2000, 650, cab, low],
  ['door', 'dw', 960, 900, doorway, wide], ['door', 'dh', 1040, 960, { ...doorway, ch: 1050 }, low], ['door', 'ch', 1040, 960, doorway, low], ['door', 'D', 1800, 650, doorway, low], ['door', 'A', 1800, 650, { ...doorway, in: 'wall' }, low],
  ['corner', 'ch', 1040, 960, { a: 1300, b: 1300 }, low],
  ['stairs', 'fw', 1000, 880, { ...flight, ld: 1700 }, { L: 1000, W: 920, H: 600 }], ['stairs', 'cl', 2050, 1440, flight, tall], ['stairs', 'cf', 1400, 1120, flight, cube], ['stairs', 'ld', 1200, 650, { ...flight, fw: 850 }, { L: 900, W: 700, H: 800 }]
]) test(`${NAME[type]}：只差“${k}”，${yes} 能过，${no} 过不去`, () => { assert.ok(fits(solve(type, { ...s, [k]: yes }, 'box', z, true)), `${k}=${yes} 应该能过`); assert.ok(!fits(solve(type, { ...s, [k]: no }, 'box', z, true)), `${k}=${no} 应该过不去`); });

// 轿厢很窄，家具只能直着进、掉不了头：前后每边的余量就是（轿厢深 - 家具长）÷ 2。整个进去才关得上门，尾部露在门口的不算能过
for (const [cd, cw, shape] of [[1100,960,'box'],[1400,1100,'box'],[1400,1100,'sofa'],[1700,1200,'box']]) test(`电梯深 ${cd}，${shape === 'box' ? '箱子' : '沙发'}长短差几毫米：结论和每边的数都对`, () => {
  const s = { ...cab, cd, cw, ch: 1000, hall: 2000 };
  for (const over of [-60,-30,-10,-4,4,10,20,40,60,100]) {
    const z = { L: cd+over, W: 700, H: 850, ...(shape === 'sofa' && { sh: 430, bd: 250, ah: 600, aw: 180 }) }, r = solve('lift', s, shape, z, true), side = -over/2, info = `长 ${z.L}：每边应该是 ${side}，算出 ${r.c}`;
    assert.equal(fits(r), over < 0, info); assert.ok(Math.abs(r.c-side) <= 3, info); if (over < 0) replay('lift', s, shape, z, r);
    const x = C.place(C.furniture(shape, z), C.pose(C.furniture(shape, z), r.k, C.env('lift', s, C.furniture(shape, z)), r.path[r.path.length-1])).flat().map(p => p[0]); assert.ok(Math.abs(Math.min(...x)-side) <= 3 && Math.abs(cd-Math.max(...x)-side) <= 3, '动画最后应该停在前后正中，'+info);
  }
});

test('家具和电梯门外的深度差不多长：说能过的，一开始就整个在门外', () => {
  const s = { ...cab, cw: 960, cd: 1900, ch: 1000, hall: 1400 }; let n = 0; // 比门外深度长一点也可能斜着转进来，所以不查数，只重放
  for (const over of [-40,-10,-4,4,10,40]) for (const W of [850,880]) { const z = { L: 1400+over, W, H: 850 }, r = solve('lift', s, 'box', z, true); if (fits(r)) { n++; replay('lift', s, 'box', z, r); } else assert.ok(over > 0, JSON.stringify(z)+' 直着推就能进'); }
  assert.ok(n >= 6);
});

test('检查用的墙本身会报警', () => {
  assert.ok(depth('door', { dw: 900, dh: 2100, D: 0, in: 'open', ch: 2600, wt: 200 }, [-50, -100, 500]) > 40); assert.ok(depth('corner', { a: 1200, b: 1200, ch: 2500 }, [1300, -200, 500]) > 90);
  assert.ok(depth('stairs', flight, [1250, 1500, 500]) > 90); assert.ok(depth('lift', { ...cab, hall: 1500 }, [700, 1650, 500]) > 40); assert.ok(depth('lift', { ...cab, hall: 1500 }, [700, 800, 500]) < 0);
});

