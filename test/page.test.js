// 不用浏览器，拿一个很简单的假页面把 app.js 跑起来，看换单位以后还有没有留着旧单位的文字
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

function page(saved) {
  const all = {}, heard = {}, any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any(), set: () => true, apply: () => any() });
  const el = id => { const attrs = {}, on = {}, style = { setProperty: (k, v) => { style[k] = v; } }; return { id, dataset: {}, style, attrs, on, children: [], value: '', min: 0, max: 1000, hidden: id === 'copyt' || id === 'hand', textContent: '', innerHTML: '', clientWidth: 390, clientHeight: 400, scrollLeft: 0, scrollWidth: 390, get parentNode() { return el(''); },
    classList: { toggle() {} }, addEventListener: (t, f) => { (on[t] ||= []).push(f); }, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: k => { delete attrs[k]; }, getAttribute: k => attrs[k], getBoundingClientRect: () => ({ left: 0, right: 390, top: 0, bottom: 50, width: 390, height: 50 }), getContext: any, querySelector: () => el(''), querySelectorAll: () => [], closest: () => null, before() {}, remove() {}, focus() {}, select() {}, scrollIntoView() {} }; };
  const made = new Set(), $ = id => all[id] ||= el(id), document = { getElementById: id => id === 'unit' && !made.has('unit') || /-map$/.test(id) ? null : $(id), createElement: () => el('x'), querySelectorAll: () => [], addEventListener: (t, f) => { (heard[t] ||= []).push(f); }, documentElement: el('html'), body: el('body'), execCommand: () => false };
  const box = { document, console, setTimeout, clearTimeout, performance, navigator: { clipboard: { writeText: async () => { throw Error('不让写'); } } }, localStorage: { getItem: () => JSON.stringify(saved), setItem() {} }, getComputedStyle: () => ({ color: '#000' }), matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame: () => 0, cancelAnimationFrame() {}, innerHeight: 800, scrollBy() {} };
  for (const k of ['ResizeObserver','MutationObserver','IntersectionObserver']) box[k] = class { observe() {} };
  box.self = box.globalThis = box; vm.createContext(box); for (const f of ['core.js','sizes.js','view.js','app.js']) vm.runInContext(src(f), box, { filename: f });
  const press = (h, data) => h({ target: { closest: q => /data-u\b|data-unit|button/.test(q) ? { dataset: data } : null, dataset: data } }), wait = ms => new Promise(f => setTimeout(f, ms));
  return { $, wait, ready: async () => { for (let i = 0; i < 400; i++) { await wait(50); if ($('steps').innerHTML && !/正在/.test($('vh').textContent)) return; } assert.fail('一直没算完：'+$('vh').textContent); },
    unit: u => press($('units').onclick, { u }), fix: () => press(heard.click[0], { unit: 'fix' }), type: (id, v) => $('furn').on.input.forEach(f => f({ target: { id, value: v } })), copy: () => $('copy').onclick(),
    // 页面上每一处带单位的文字
    texts: () => Object.fromEntries(['vp','gapn','cap','steps','gauge','stuck'].map(i => [i, $(i).textContent+$(i).innerHTML]).concat([['copyt', $('copyt').hidden ? '' : $('copyt').value]])) };
}
const all = (p, on, off) => { const t = p.texts(); for (const k in t) assert.ok(!t[k].includes(off), `${k} 还写着${off}：${t[k]}`); assert.ok(t.steps.includes(on), '步骤：'+t.steps); assert.ok(t.gapn.startsWith(on), '三维画面：'+t.gapn); };
const S = (unit, L = 1200) => ({ v: 1, unit, shape: 'box', sizes: { box: { L, W: 500, H: 700 } }, was: {}, sure: [], up: false, pack: 0, eg: false, gates: [{ id: 'g1', type: 'door', name: '门', way: 'both', on: true, s: { dw: 900, dh: 2050, D: 1500, in: 'open', wt: 200, ch: 2600 } }] });

test('换单位以后，步骤、三维画面、结论、复制的文字都换过来', async () => {
  const p = page(S('mm')); await p.ready(); all(p, '毫米', '厘米');
  await p.copy(); assert.ok(p.texts().copyt.includes('毫米'), '复制框要打开着才测得到');
  p.unit('cm'); all(p, '厘米', '毫米'); p.unit('mm'); all(p, '毫米', '厘米');
});

test('点“是，按厘米算”以后也一样，哪怕结果和之前相同、不用重算', async () => {
  const p = page(S('mm')); await p.ready(); p.type('z-L', '120'); await p.wait(800); assert.equal(p.$('vh').textContent, '单位好像填错了');
  p.fix(); await p.wait(100); all(p, '厘米', '毫米');
});

test('还有别的数没填对时换单位，留着的步骤也换', async () => {
  const p = page(S('mm')); await p.ready(); p.type('z-H', ''); await p.wait(800); assert.match(p.$('vh').textContent, /还没填对/); p.unit('cm'); all(p, '厘米', '毫米');
});

test('上次存的是厘米，打开就是厘米', async () => { const p = page(S('cm')); await p.ready(); all(p, '厘米', '毫米'); });
