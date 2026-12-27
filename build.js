// 把 src/ 里的源文件拼成一个能单独打开的网页：node build.js
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
let html = read('page.html');
for (const [key, file] of [['CORE', 'core.js'], ['WORKER', 'worker.js'], ['VIEW', 'view.js'], ['APP', 'app.js']]) {
  const code = read(file);
  if (/<\/script/i.test(code)) throw Error(file);
  html = html.replace(`/*${key}*/`, () => '\n' + code);
}
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log(Math.round(Buffer.byteLength(html) / 1024) + ' KB');
