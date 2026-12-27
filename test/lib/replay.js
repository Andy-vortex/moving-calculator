// 几何测试共用：算一次、把路线重放一遍。检查用的墙另外写，不借用 core.js 里判断碰撞的代码。
// solve() 按时间细调，不同机器剩余空间会差几毫米，所以测试只查留了余地的结论，不比对具体数字。
const assert = require('node:assert/strict');
require('../../src/core.js');
const C = globalThis.Core, solve = (type, s, shape, z, up) => C.solve(type, s, C.furniture(shape, z), { ms: 200, up }), fits = r => r.c != null && r.c >= 0;
const NAME = { lift: '电梯', stairs: '楼梯', door: '门', corner: '拐角' };
const cab = { dw: 900, dh: 2100, cw: 1600, cd: 1400, ch: 2300, hall: null, off: null, wt: 150 };
const flight = { fw: 1150, ld: 1200, lw: 2500, cl: 2600, cf: 2300, rise: 165, going: 280 };

// 点 p 陷进墙里多深（毫米，负数表示还在空处）。故意不用 core.js 的写法，直接按现场尺寸写
function depth(type, s, [x, y, z]) {
  const floor = -z;
  if (type === 'lift') {
    const wt = s.wt, left = s.off == null ? (s.cw-s.dw)/2 : s.off;
    if (x > 0) return Math.max(floor, -y, y-s.cw, x-s.cd, z-s.ch); // 轿厢里
    if (x < -wt) return Math.max(floor, s.hall ? -wt-s.hall-x : -1e9); // 门外
    return Math.max(floor, Math.min(Math.max(left-y, y-left-s.dw, z-s.dh), -x, x+wt)); // 门洞里
  }
  if (type === 'door') {
    let d = Math.max(floor, z-s.ch); if (s.D) d = Math.max(d, -s.wt-s.D-y); if (s.in === 'wall') d = Math.max(d, y-s.A);
    if (s.in === 'hall' && y > 0) { const l = s.hl == null ? (s.hw-s.dw)/2 : s.hl; d = Math.max(d, Math.min(y, Math.max(-l-x, x-s.hw+l))); }
    return y > -s.wt && y < 0 ? Math.max(d, Math.min(Math.max(-x, x-s.dw, z-s.dh), -y, y+s.wt)) : d;
  }
  if (type === 'corner') return Math.max(floor, z-s.ch, -x, y-s.b, Math.min(x-s.a, -y));
  const k = s.rise/s.going; if (y <= s.ld) return Math.max(floor, z-s.cl, -x, x-s.lw, -y); // 平台
  const f = (x < s.lw/2 ? -1 : 1)*k*(y-s.ld); return Math.max(f-z, z-f-s.cf, -x, x-s.lw, Math.min(x-s.fw, s.lw-s.fw-x)); // 左边下段，右边上段
}
// 家具是不是已经整个在起点那边、终点那边
const began = (type, s, P) => P.every(([x, y]) => type === 'lift' ? x <= -s.wt : type === 'stairs' ? y >= s.ld && x <= s.lw/2 : type === 'corner' ? y <= 0 : y <= -s.wt);
// near：剩不到 2 厘米时页面会说“没把握”，这时电梯里的家具可能还露出轿厢门口一点
const ended = (type, s, P, near) => P.every(([x, y]) => type === 'lift' ? x >= -near : type === 'stairs' ? y >= s.ld && x >= s.lw/2 : type === 'corner' ? x >= s.a : y >= 0);
function replay(type, s, shape, z, r) {
  const b = C.furniture(shape, z), e = C.env(type, s, b), F = C.dense(r.path, 200), info = JSON.stringify({ type, s, shape, z, c: r.c }); let worst = -1e9;
  F.forEach((q, n) => { const P = C.place(b, C.pose(b, r.k, e, q)), all = P.flat();
    if (!n) assert.ok(began(type, s, all), '起点不在外面 '+info); if (n === F.length-1) assert.ok(ended(type, s, all, r.c < 20 ? 15 : .5), '终点没到里面 '+info);
    b.parts.forEach((p, i) => { for (let j = 0; j < p.E.length; j += 2) { const A = P[i][p.E[j]], B = P[i][p.E[j+1]]; for (let f = 0; f <= 20; f++) worst = Math.max(worst, depth(type, s, A.map((v, x) => v+(B[x]-v)*f/20))); } }); });
  assert.ok(worst <= 3, `说能过，但重放时穿进墙里 ${worst.toFixed(1)} 毫米 `+info); // 3 毫米以内是取样和取整的误差
}

module.exports = { solve, fits, depth, replay, NAME, cab, flight };
