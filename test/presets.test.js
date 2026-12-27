// 页面里的常见家具，每一关都算一遍，说“能过”的路线逐点重放，看有没有穿墙
const test = require('node:test'), assert = require('node:assert/strict'), { solve, fits, replay, NAME, cab, flight } = require('./lib/replay.js');
require('../src/sizes.js'); const { PRESET } = globalThis.Sizes;

const real = { lift: { ...cab, hall: 1800 }, stairs: flight, door: { dw: 950, dh: 2100, D: 1500, in: 'open', ch: 2600, wt: 200 }, corner: { a: 1200, b: 1200, ch: 2500 } };
for (const type of Object.keys(real)) test(`常见家具过${NAME[type]}：说能过的都不穿墙`, () => {
  let n = 0; for (const [, shape, z, up] of PRESET) { const r = solve(type, real[type], shape, z, !!up); if (fits(r)) { n++; replay(type, real[type], shape, z, r); } } assert.ok(n >= 3, `只有 ${n} 件能过，太少了`);
});

