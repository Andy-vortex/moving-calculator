// 单位提醒：该提醒的要提醒，真实尺寸不能误报
const test = require('node:test'), assert = require('node:assert/strict');
require('../src/sizes.js');
const { SHAPE, PRESET, GATE, slip, mend, trust } = globalThis.Sizes;

const gate = (type, s = {}, on = true) => ({ id: 'g'+type, type, name: GATE[type][0], on, s: { ...Object.fromEntries(GATE[type][1].map(f => [f[0], f[2]])), ...s } });
const allGates = () => Object.keys(GATE).map(t => gate(t));
const sheet = (shape, z = {}, gates = allGates(), more = {}) => ({ unit: 'mm', shape, sizes: Object.fromEntries(Object.keys(SHAPE).map(k => [k, { ...Object.fromEntries(SHAPE[k][1].map(f => [f[0], f[2]])), ...(k === shape ? z : {}) }])), was: {}, sure: [], pack: 0, gates, ...more });
const times = (o, k) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, typeof v === 'number' ? v*k : v]));
const quiet = (S, why) => { const u = slip(S); assert.equal(u && u.hits.map(h => h.id).join(' '), null, why); };
const keys = u => u.hits.map(h => h.f[0]).sort().join(' ');

test('例子和常见家具都不误报', () => {
  for (const k of Object.keys(SHAPE)) quiet(sheet(k), k);
  for (const [n, shape, z] of PRESET) { quiet(sheet(shape, z, allGates(), { was: { [shape]: z } }), n); quiet(sheet(shape, z), n+'，自己填的'); }
  quiet(sheet('box', {}, [gate('door', { dw: 950, dh: 2100 }), gate('door', { dw: 800, D: 1200 })]));
});

test('真的很小或很大的尺寸不误报', () => {
  const box = { 薄床垫: [2000,1500,100], 床头板: [1800,60,1100], 电视: [1450,80,830], 桌面: [1600,800,30], 床头柜: [500,400,500], 高柜: [600,350,2400], 长地毯: [4000,250,250], 单开门冰箱: [550,580,1500] };
  for (const [n, [L, W, H]] of Object.entries(box)) quiet(sheet('box', { L, W, H }), n);
  quiet(sheet('sofa', { bd: 50, aw: 40 }), '薄靠背、薄扶手'); quiet(sheet('sofa', { ah: 0, aw: 0 }), '没有扶手'); quiet(sheet('sofa', { L: 750, W: 700, H: 650, sh: 150 }), '单人矮沙发');
  quiet(sheet('round', { L: 1350, H: 40 }), '拆了腿的圆桌面');
  quiet(sheet('box', {}, [gate('lift', { dw: 700, cw: 900, cd: 1000, off: 50, wt: 50, hall: 12000 })]), '小电梯、深大厅'); quiet(sheet('box', {}, [gate('lift', { hall: null, off: 0 })]), '不限、贴着左壁');
  quiet(sheet('box', {}, [gate('door', { dw: 600, dh: 1800, D: 700, wt: 60 })]), '窄门薄墙'); quiet(sheet('box', {}, [gate('door', { dw: 5000, dh: 2400, D: 9000, wt: 600 })]), '车库门');
  quiet(sheet('box', {}, [gate('stairs', { fw: 750, ld: 750, lw: 1550, rise: 120, going: 220 })]), '窄楼梯'); quiet(sheet('box', {}, [gate('corner', { a: 700, b: 6000 })]), '窄走廊接大厅');
});

test('只填一个厘米数就能看出来', () => {
  const one = { sofa: { L: 220, W: 90, H: 85, sh: 43, ah: 60 }, lsofa: { L: 280, W: 170, H: 85, sd: 95, cw: 95 }, curve: { L: 270, W: 160, H: 80, sd: 100 }, round: { L: 135 }, box: { L: 200 } };
  for (const [shape, z] of Object.entries(one)) for (const [k, v] of Object.entries(z)) { const u = slip(sheet(shape, { [k]: v })); assert.ok(u, shape+'.'+k+'='+v); assert.equal(u.to, 'cm'); assert.equal(keys(u), k); assert.equal(u.hits[0].fix, v*10); }
  const g = { lift: { dw: 90, dh: 210, cw: 160, cd: 140, ch: 230, hall: 180, wt: 15 }, stairs: { fw: 115, ld: 120, lw: 250, cl: 260, cf: 230, rise: 16.5, going: 28 }, door: { dw: 90, dh: 205, D: 150, ch: 260, wt: 20 }, corner: { a: 120, b: 120, ch: 250 } };
  for (const [type, s] of Object.entries(g)) for (const [k, v] of Object.entries(s)) { const u = slip(sheet('sofa', {}, [gate(type, { [k]: v })])); assert.ok(u, type+'.'+k+'='+v); assert.equal(u.to, 'cm'); assert.equal(keys(u), k); }
  for (const [k, v] of [['A',150],['hw',120]]) assert.ok(slip(sheet('sofa', {}, [gate('door', { in: k === 'A' ? 'wall' : 'hall', [k]: v })])), k);
});

test('常见家具按厘米填、关口还是毫米例子：提醒，并且改回原样', () => {
  for (const [n, shape, z] of PRESET) { const S = sheet(shape, times(z, .1)), u = slip(S); assert.ok(u, n); assert.equal(u.to, 'cm', n); assert.ok(u.hits.every(h => !h.g), n);
    mend(S, u); assert.equal(S.unit, 'cm'); for (const k in z) assert.equal(S.sizes[shape][k], z[k], n+' '+k); quiet(S, n+'改完'); }
});

test('关口全按厘米填：提醒，并且改回原样', () => {
  for (const t of Object.keys(GATE)) for (const way of t === 'door' ? ['open','wall','hall'] : ['']) { const x = { ...gate(t).s, ...(way && { in: way }), ...(t === 'lift' && { off: 300 }), ...(way === 'hall' && { hl: 150 }) }, S = sheet('sofa', {}, [gate(t, times(x, .1))]);
    // 用不上的格子不看也不改
    const u = slip(S); assert.ok(u, t+way); mend(S, u); for (const f of GATE[t][1]) if (!f[5] || f[5] === way) assert.equal(S.gates[0].s[f[0]], x[f[0]], t+way+' '+f[0]); quiet(S, t+way); }
});

test('选了厘米却按毫米填，也能看出来', () => {
  for (const [n, shape, z] of PRESET) { const big = times(z, 10), S = sheet(shape, big, allGates(), { unit: 'cm' }), u = slip(S); assert.ok(u, n); assert.equal(u.to, 'mm', n); mend(S, u); assert.equal(S.unit, 'mm'); assert.equal(S.sizes[shape].L, z.L, n); quiet(S, n); }
  for (const t of Object.keys(GATE)) { const x = gate(t).s, S = sheet('sofa', {}, [gate(t, times(x, 10))], { unit: 'cm' }), u = slip(S); assert.ok(u, t); assert.equal(u.to, 'mm'); mend(S, u); for (const f of GATE[t][1]) if (!f[5]) assert.equal(S.gates[0].s[f[0]], x[f[0]], t+' '+f[0]); }
});

test('没动过的例子不跟着改', () => {
  const was = { box: { L: 2000, W: 1800, H: 220 } }, S = sheet('box', { L: 200, W: 150, H: 220 }, [], { was }), u = slip(S); // 点了床垫，再按厘米改长宽
  assert.equal(keys(u), 'L W'); mend(S, u); assert.deepEqual(S.sizes.box, { L: 2000, W: 1500, H: 220 });
  const T = sheet('sofa', { L: 220, W: 90, H: 85, sh: 43, bd: 25 }), v = slip(T); assert.equal(keys(v), 'H L W bd sh'); mend(T, v); assert.deepEqual(T.sizes.sofa, { L: 2200, W: 900, H: 850, sh: 430, bd: 250, ah: 600, aw: 180 });
});

test('关掉的关不看', () => { quiet(sheet('sofa', {}, [gate('door', { dw: 90 }, false)])); });

test('说了没填错就不再提醒，换个数又会看', () => {
  const S = sheet('box', { L: 200, W: 350, H: 390 }), u = slip(S); assert.ok(u); trust(S, u); quiet(S);
  S.sizes.box.L = 190; assert.equal(keys(slip(S)), 'L');
  const T = sheet('sofa', {}, [gate('door', { dw: 390 })]); trust(T, slip(T)); quiet(T); T.gates[0].s.dh = 205; const v = slip(T); assert.equal(keys(v), 'dh', '说过没填错的数不跟着改'); });

test('包装厚跟着家具一起改', () => {
  const S = sheet('sofa', { L: 220 }, [], { pack: 2 }); mend(S, slip(S)); assert.equal(S.pack, 20);
  const T = sheet('sofa', {}, [gate('door', { dw: 90 })], { pack: 2 }); mend(T, slip(T)); assert.equal(T.pack, 2);
});

test('空着或填了 0 不算单位错', () => { quiet(sheet('sofa', { L: null })); quiet(sheet('box', { L: 0 })); });
