// 随机尺寸：固定种子，每次都是同一批。说“能过”的路线逐点重放，看有没有穿墙
const test = require('node:test'), assert = require('node:assert/strict'), { solve, fits, replay, NAME, flight } = require('./replay.js');
function rng(seed) { return (a, b) => { seed = seed*16807%2147483647; return Math.round((a+seed/2147483647*(b-a))/10)*10; }; }
module.exports = (type, n) => test(`随机尺寸过${NAME[type]}：说能过的都不穿墙`, () => {
  const R = rng(20261227); let ok = 0;
  for (let i = 0; i < n; i++) {
    const s = type === 'lift' ? { dw: R(800,1100), dh: R(2000,2200), cw: R(1200,1800), cd: R(1100,1700), ch: R(2200,2500), hall: R(1200,2500), off: i%2 ? 50 : null, wt: 150 } : type === 'stairs' ? { ...flight, fw: R(900,1300), ld: R(1000,1400), lw: 2700, cl: R(1700,2600), cf: R(1700,2400) }
      : type === 'door' ? { dw: R(700,1000), dh: R(1950,2150), D: R(900,2000), in: ['open','wall','hall'][i%3], A: R(1000,2500), hw: R(1100,1600), hl: null, ch: 2600, wt: 200 } : { a: R(800,1500), b: R(800,1500), ch: 2500 };
    const sofa = i%3 === 0, z = sofa ? { L: R(1500,2600), W: R(750,1000), H: R(700,950), sh: 430, bd: 250, ah: 600, aw: 180 } : { L: R(1000,2300), W: R(300,1000), H: R(500,2100) }, r = solve(type, s, sofa ? 'sofa' : 'box', z);
    if (fits(r)) { ok++; replay(type, s, sofa ? 'sofa' : 'box', z, r); }
  }
  assert.ok(ok >= n/4, `${n} 组里只有 ${ok} 组能过，太少了`);
});
