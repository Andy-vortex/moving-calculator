// 自己挪的时候，家具不能拖出现场；开关的圆钮不能滑出底座
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
require('../src/view.js');
const { room, back } = globalThis.Scene, box = (x, y, w, d) => ({ lo: [x, y, 0], hi: [x+w, y+d, 800] }), near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v-b[i]) < 1e-9, `${a} ≠ ${b}`));

test('拖出去会挡回来，在里面不动，碰得到墙', () => {
  const R = room([[0,0,0],[3000,0,0],[3000,2000,2400],[0,2000,0]], box(500, 500, 1000, 600));
  near(back(R, box(500, 500, 1000, 600)), [0, 0]);
  near(back(R, box(-100, 1450, 1000, 600)), [0, 0]); // 陷进墙里一点是可以的，这样才看得到变红
  for (const [x, y] of [[1e5, 300], [-1e5, 300], [300, 1e5], [300, -1e5], [1e5, -1e5]]) { const b = box(x, y, 1000, 600), [dx, dy] = back(R, b); assert.ok(x+dx >= R[0][0] && x+dx+1000 <= R[0][1] && y+dy >= R[1][0] && y+dy+600 <= R[1][1], `${x},${y}`); }
});

test('起步就在现场外面的，不会被拽一下', () => { const b = box(-2500, 0, 2000, 600); near(back(room([[0,0,0],[3000,2000,0]], b), b), [0, 0]); });

test('比现场还大的，摆正中', () => { const R = [[0, 1000], [0, 1000]], [dx] = back(R, box(700, 0, 1600, 500)); assert.equal(700+dx+800, 500); });

test('开关：底座不会被挤窄，圆钮滑到头还在底座里', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'page.html'), 'utf8'), rule = s => { const i = css.indexOf(s+'{'); assert.ok(i >= 0, s); return css.slice(i+s.length+1, css.indexOf('}', i)); }, px = (r, k) => +new RegExp(`(?:^|;)${k}:(\\d+)px`).exec(r)[1];
  const base = rule('.sw span'), knob = rule('.sw span::after'), slide = +/translateX\((\d+)px\)/.exec(rule('.sw input:checked+span::after'))[1];
  assert.match(base, /(^|;)flex:none/); assert.equal(px(knob, 'left')+slide+px(knob, 'width')+px(knob, 'left'), px(base, 'width'));
});
