// index.html 是用 src/ 拼出来的。改了 src/ 忘了重新生成，别人打开的还是旧版
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const build = require('../build.js');

test('index.html 和 src/ 一致', () => {
  const now = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(now === build(), 'index.html 不是最新的，请运行 node build.js 再提交');
});

test('每段源文件都拼进去了，而且没有语法错误', () => {
  const html = build(); assert.doesNotMatch(html, /\/\*(CORE|SIZES|WORKER|VIEW|APP)\*\//);
  const codes = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]); assert.equal(codes.length, 5);
  for (const c of codes) new Function(c);
});
