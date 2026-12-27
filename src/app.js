{
const $ = i => document.getElementById(i), D = Math.PI/180, C = Core, esc = s => String(s).replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');

// ---------- 要填什么 ----------
const { SHAPE, PRESET, GATE, used, limit, slip, mend, trust } = Sizes;
const INSIDE = { open: '开阔', wall: '正对着墙', hall: '是窄过道' };
const gateNew = (type, name, way, on, s = {}) => { const o = {}; for (const f of GATE[type][1]) o[f[0]] = f[2]; return { id: 'g'+Math.random().toString(36).slice(2,8), type, name, way, on, s: { ...o, ...s } }; };
const fresh = () => ({ v: 1, unit: 'mm', shape: 'sofa', sizes: Object.fromEntries(Object.keys(SHAPE).map(k => [k, Object.fromEntries(SHAPE[k][1].map(f => [f[0], f[2]]))])), was: {}, sure: [], up: false, pack: 0, eg: true,
  gates: [gateNew('lift','电梯','lift',true), gateNew('stairs','楼梯','stairs',true), gateNew('door','入户门','both',true,{ dw: 950, dh: 2100 }), gateNew('corner','走廊拐角','both',false), gateNew('door','房间门','both',false,{ dw: 800, D: 1200 })] });
let S = fresh();
const good = o => o && o.v === 1 && SHAPE[o.shape] && o.sizes && Array.isArray(o.gates) && o.gates.every(g => GATE[g.type] && g.s && /^g\w+$/.test(g.id));
const save = () => { try { localStorage.setItem('mover', JSON.stringify(S)); } catch (e) {} };

// ---------- 单位 ----------
const show = v => v == null ? '' : S.unit === 'cm' ? String(+(v/10).toFixed(1)) : String(Math.round(v)), un = () => S.unit === 'cm' ? '厘米' : '毫米', big = v => show(v)+' '+un();
const more = c => c >= C.CAP-S.pack ? show(Math.max(0, C.CAP-S.pack))+(S.unit === 'cm' ? ' 厘米以上' : ' 毫米以上') : big(Math.max(0,c));

// ---------- 检查填的数 ----------
const name = (f, g) => (g ? g.name : '家具')+'的“'+f[1]+'”';
const out = (f, v, gate) => { const [a, b] = limit(f, gate); return !(v >= a && v <= b); };
function wrong() { // [标题, 该去哪一格, 单位填错的话是哪些数]
  const u = slip(S); if (u) return ['单位好像填错了', 'unit-fix', u];
  const z = S.sizes[S.shape]; for (const f of SHAPE[S.shape][1]) if (out(f, z[f[0]])) return [name(f)+'还没填对', 'z-'+f[0]];
  if (S.shape === 'sofa' && z.sh >= z.H) return ['坐垫离地高要小于总高', 'z-sh']; if (S.shape === 'sofa' && z.bd >= z.W) return ['靠背厚要小于总深', 'z-bd']; if (S.shape === 'sofa' && z.ah > z.H) return ['扶手离地高不能超过总高', 'z-ah'];
  if (S.shape === 'lsofa' && (z.sd >= z.W || z.cw >= z.L)) return ['沙发段的深要小于总进深，贵妃段的宽要小于总长', 'z-sd']; if (S.shape === 'curve' && z.sd > z.W) return ['座位的深不能超过总进深', 'z-sd'];
  for (const g of S.gates) { if (!g.on) continue; const s = g.s; for (const f of GATE[g.type][1]) { if (f[0] === 'in' || !used(f, s)) continue; const v = s[f[0]]; if (v == null && f[3]) continue; if (out(f, v, true)) return [name(f, g)+'还没填对', g.id+'-'+f[0]]; }
    if (g.type === 'lift' && s.dw+(s.off || 0) > s.cw) return [g.name+'的门宽加左边距离，超过了轿厢宽', g.id+'-dw']; if (g.type === 'stairs' && s.fw*2 > s.lw) return [g.name+'的两段梯段加起来，超过了平台总宽', g.id+'-lw'];
    if (g.type === 'door' && s.in === 'hall' && s.dw+(s.hl || 0) > s.hw) return [g.name+'的门宽加左边距离，超过了过道宽', g.id+'-hw']; }
  return S.gates.some(g => g.on) ? null : ['至少要打开一关', ''];
}

// ---------- 单位填错时的提醒 ----------
const unitName = u => u === 'cm' ? '厘米' : '毫米', cell = h => h.g ? h.g.id+'-'+h.f[0] : 'z-'+h.f[0];
const long = mm => mm >= 10000 ? +(mm/1000).toFixed(1)+' 米' : +(mm/10).toFixed(1)+' 厘米';
function slipText(u) {
  const h = u.hits.find(x => x.firm), n = u.hits.length-1, back = u.to === 'cm' ? +(h.fix/10).toFixed(1) : Math.round(h.fix);
  return `${S.unit === u.to ? '' : `现在是按${un()}算的，`}${name(h.f, h.g)}${u.to === 'cm' ? '只有' : '有'} ${long(h.v)}。是想填 ${back} ${unitName(u.to)}吗？${n ? `另外还有 ${n} 个数也像是这样。` : ''}`;
}
const slipKeys = (u, id) => `<button data-unit="fix"${id ? ` id="${id}"` : ''}>是，按${unitName(u.to)}算</button>`+(u.hits.some(h => h.bad) ? '' : '<button data-unit="keep">没填错</button>');
function remind(u) { // 提醒放在填错的那一组数下面
  let el = $('unit'); if (!u) { if (el) el.remove(); return; }
  const h = u.hits.find(x => x.firm), text = slipText(u), at = h.g ? $(h.g.id).querySelector('.tip') : $('note'); if (!el) { el = document.createElement('div'); el.id = 'unit'; }
  if (el.nextElementSibling !== at) at.before(el); if (el.dataset.t === text) return; el.dataset.t = text; el.innerHTML = `<b>单位好像填错了</b><p>${esc(text)}</p><div>${slipKeys(u, 'unit-fix')}</div>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-unit]'), u = b && slip(S); if (!u) return; (b.dataset.unit === 'fix' ? mend : trust)(S, u); form(); edited(true); $('units').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); });

// ---------- 计算：每关一个任务，放到后台线程 ----------
const memo = new Map(), job = {}; let pool = [], queue = [], inline = false, src = null;
const clean = g => { const o = {}; for (const f of GATE[g.type][1]) if (used(f, g.s)) o[f[0]] = g.s[f[0]]; return o; };
const key = g => JSON.stringify([g.type, clean(g), S.shape, S.sizes[S.shape], S.up]);
const res = g => memo.get(key(g));
function worker() { src = src || URL.createObjectURL(new Blob([$('core').textContent+'\n'+$('wk').textContent], { type: 'text/javascript' })); return new Worker(src); }
function compute() {
  const need = S.gates.filter(g => g.on && !res(g)).map(g => ({ key: key(g), type: g.type, s: clean(g), shape: S.shape, z: { ...S.sizes[S.shape] }, up: S.up })), keys = new Set(need.map(n => n.key));
  pool = pool.filter(w => { if (w.job && !keys.has(w.job.key)) { w.w.terminate(); return false; } return true; });
  const run = new Set(pool.filter(w => w.job).map(w => w.job.key)); queue = need.filter((n, i) => !run.has(n.key) && need.findIndex(m => m.key === n.key) === i); feed();
}
function feed() {
  if (inline) return slow(); const max = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2)));
  while (queue.length) { let w = pool.find(x => !x.job); if (!w) { if (pool.length >= max) return; try { w = { w: worker() }; } catch (e) { inline = true; return slow(); } const o = w;
      o.w.onmessage = ev => { const m = ev.data; if (!o.job || m.key !== o.job.key) return; if (m.tell) { job[m.key] = m.tell; status(); return; } memo.set(m.key, m.r); delete job[m.key]; o.job = null; feed(); arrived(m.key); };
      o.w.onerror = ev => { ev.preventDefault?.(); const j = o.job; pool = pool.filter(x => x !== o); if (j) queue.unshift(j); inline = true; slow(); }; pool.push(o); }
    w.job = queue.shift(); w.w.postMessage(w.job); }
}
let busy = false;
async function slow() { if (busy) return; busy = true; while (queue.length) { const j = queue.shift(); job[j.key] = '正在算'; status(); await new Promise(f => setTimeout(f, 60)); try { memo.set(j.key, C.solve(j.type, j.s, C.furniture(j.shape, j.z), { up: j.up })); } catch (e) { memo.set(j.key, { c: null, err: 1 }); } delete job[j.key]; arrived(j.key); } busy = false; }

// ---------- 结论 ----------
const net = r => r.c == null ? null : r.c-S.pack;
const grade = r => { if (!r) return 'wait'; const c = net(r); return c == null || c < 0 ? 'no' : c < 20 ? 'risk' : c < 50 ? 'mid' : 'ok'; };
const WORD = { ok: '能过', mid: '能过，要小心', risk: '太紧，没把握', no: '过不去', wait: '正在算' };
function routes() {
  const on = S.gates.filter(g => g.on), out = []; for (const [w, n] of [['lift','走电梯'],['stairs','走楼梯']]) if (on.some(g => g.type === w)) out.push({ way: w, name: n, gates: on.filter(g => (g.type !== 'lift' && g.type !== 'stairs' || g.type === w) && (g.way === 'both' || g.way === w)) });
  if (!out.length) out.push({ way: 'both', name: '进门', gates: on });
  for (const r of out) { const rs = r.gates.map(res); r.wait = rs.some(x => !x); r.worst = null; r.v = 1e9; r.gates.forEach((g, i) => { if (!rs[i]) return; const c = net(rs[i]), v = c == null ? -999 : c; if (v < r.v) { r.v = v; r.worst = g; } }); r.grade = r.v < 0 ? 'no' : r.wait ? 'wait' : r.v < 20 ? 'risk' : r.v < 50 ? 'mid' : 'ok'; }
  return out;
}
const RANK = { ok: 4, mid: 3, risk: 2, wait: 1, no: 0 };
const bestRoute = R => R.slice().sort((a, b) => RANK[b.grade]-RANK[a.grade] || b.v-a.v)[0];
function why(g, r = res(g)) { if (!r) return ''; const c = net(r); if (r.err) return '这台设备没能算出来，换个浏览器再试。'; if (c == null) return r.proof ? r.proof+'，可以确定过不去。' : '没有找到能过的走法，差得比较多。'; if (c < 0) return `没有找到能过的走法，最好的一种每边还差约 ${big(-c)}。`; return ''; }
function verdict() {
  const w = wrong(); if (w) return { k: 'wait', h: w[0], p: w[2] ? slipText(w[2]) : '填好以后会自动重新算。', at: w[1], u: w[2] };
  const R = routes(), wait = R.some(r => r.wait), b = bestRoute(R), many = R.length > 1; if (b.grade === 'wait') return { k: 'wait', h: '正在算……', p: Object.values(job)[0] || '' };
  const via = many || b.way !== 'both' ? b.name : '', o = R.find(r => r !== b), tail = wait ? '另一条路还在算。' : o ? (o.grade === 'no' ? `${o.name}${b.grade === 'no' ? '也' : ''}过不去${o.worst.type === o.way ? '' : '，卡在'+o.worst.name}。` : `${o.name}${o.grade === 'risk' ? '太紧' : '也行'}，最窄处每边剩 ${more(o.v)}。`) : '';
  if (b.grade === 'no') { const sure = R.every(r => r.gates.some(g => { const x = res(g); return x && x.proof; })); return { k: 'no', b, h: sure ? '这个尺寸进不去' : '没找到能进的走法', p: `${many && b.worst.type !== b.way ? b.name+'，' : ''}卡在${b.worst.name}：${why(b.worst)}${tail}` }; }
  return { k: b.grade, b, h: ({ ok: '能进', mid: '能进，但要小心', risk: '太紧，没把握' })[b.grade]+(via ? '，'+via : ''), p: `最窄的是${b.worst.name}，每边剩 ${more(b.v)}。${b.grade === 'risk' ? '量尺误差就可能让它过不去。' : ''}${tail}` };
}

// ---------- 搬法步骤：从算出来的路线里读出来 ----------
const E3 = [0,1,2], ext = P => { const lo = [1e9,1e9,1e9], hi = [-1e9,-1e9,-1e9]; for (const a of P) for (const p of a) for (const i of E3) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; } return { lo, hi }; };
function stance(b, M) { let k = 0; for (const i of E3) if (Math.abs(M[i][2]) > Math.abs(M[k][2])+.02) k = i; const t = Math.round(Math.acos(Math.min(1, Math.abs(M[k][2])))/D), flip = M[k][2] < 0, z = big(b.size[k]);
  return { k, t, flip, s: (k === 2 ? flip ? '底朝上' : '正着放' : k === 1 ? '侧立' : '竖起来，长边朝上')+(k === 2 && !flip ? '' : k === 1 ? `，${z}的那边朝上` : '') }; }
function heading(b, M, e) { let k = 0, m = -1; for (const i of E3) { const h = Math.hypot(M[i][0], M[i][1])*b.size[i]; if (h > m) { m = h; k = i; } } let a = Math.atan2(M[k][1], M[k][0])/D-(e.mode === 0 ? 0 : 90); a = ((a+90)%180+180)%180-90; return Math.abs(Math.round(a)); }
function phaseOf(e, x) { const { lo, hi } = x; if (e.mode === 0) return hi[0] < -e.wt ? 0 : lo[0] < 0 ? 1 : 2; if (e.mode === 1) return lo[1] > e.ld-60 ? (lo[0]+hi[0] < 2*e.mid ? 0 : 2) : 1; if (e.kind === 'corner') return hi[1] < 0 ? 0 : lo[0] < e.a ? 1 : 2; return hi[1] < -e.wt ? 0 : lo[1] < 0 ? 1 : 2; }
function story(m) {
  const { b, e, frames, yaw } = m, N = 80, seq = []; for (let i = 0; i < N; i++) { const q = at(frames, i/(N-1)), f = C.pose(b, m.k, e, q), x = ext(C.place(b, f)); seq.push({ t: i/(N-1), q, f, x, p: phaseOf(e, x), h: x.hi[2]-x.lo[2], yaw: q[yaw] }); }
  const out = [], of = p => seq.filter(s => s.p === p), A = of(0), B = of(1), Z = of(2), hd = s => { const a = heading(b, s.f.M, e); return a < 8 ? '正对着' : a > 80 ? '横过来，和它平行' : `斜约 ${a} 度`; }, turn = r => { const d = Math.round(r[r.length-1].yaw-r[0].yaw); return Math.abs(d) < 8 ? '' : `往${d > 0 ? '左' : '右'}转约 ${Math.abs(d)} 度`; };
  const tip = r => { const el = s => { let k = 0; for (const i of E3) if (b.size[i] > b.size[k]) k = i; return Math.asin(Math.min(1, Math.abs(s.f.M[k][2])))/D; }, a = el(r[0]), z = el(r[r.length-1]); return Math.abs(z-a) < 15 ? '' : z < a ? z < 8 ? '慢慢放平' : `长边慢慢放低，斜到约 ${Math.round(z)} 度` : z > 82 ? '慢慢立起来' : `长边慢慢抬高，斜到约 ${Math.round(z)} 度`; };
  const lean = t => t > 5 ? `，再倾斜约 ${t} 度` : '', first = A[0] || seq[0], st = stance(b, first.f.M), dn = m.g.type === 'lift' ? '电梯门' : m.g.name;
  const pre = e.mode === 1 ? `${st.s}，顺着坡度沿下段楼梯抬上来` : `${st.s}${lean(st.t)}，${e.kind === 'corner' ? '沿走廊往前' : hd(A[A.length-1] || first)+(heading(b, (A[A.length-1] || first).f.M, e) > 80 ? '' : dn)}`; out.push([0, pre+'。']);
  if (B.length) { const hi = B.reduce((a, s) => s.h > a.h ? s : a), n = Math.max(1, Math.floor(B.length/2)), b1 = B.slice(0, n), b2 = B.slice(n), sa = stance(b, hi.f.M);
    if (e.mode === 1) { out.push([B[0].t, `前端上平台后把它立起来，最高处约 ${big(hi.h)}，平台净高 ${big(e.cl)}。`]); out.push([hi.t, `${turn(B) ? '立着在平台上'+turn(B) : '不用转身，立着平移到另一边'}，扶稳再动。`]); }
    else if (e.kind === 'corner') out.push([B[0].t, `到拐角${turn(B) ? '边走边'+turn(B) : '不用转身，直接横着移过去'}${sa.t > 5 ? `，这时要倾斜约 ${sa.t} 度` : ''}。`]);
    else { const a = [turn(b1), tip(b1)].filter(Boolean).join('，'), c = b2.length ? [turn(b2), tip(b2)].filter(Boolean).join('，') : ''; out.push([B[0].t, `前端先进门${a ? '，边推边'+a : '，直着往里推'}${sa.t > 5 && !tip(b1) ? `，保持倾斜约 ${sa.t} 度` : ''}。门净高 ${big(e.dh)}，注意门头。`]); if (c && b2.length > 2) out.push([b2[0].t, `尾部过门时${c}，别碰门框。`]); } }
  if (Z.length) { const l = Z[Z.length-1], s = stance(b, l.f.M); out.push([Z[0].t, e.mode === 0 ? `全部进了轿厢，这样${s.k === 0 ? '竖着' : s.k === 1 ? '侧立着' : '放着'}就能关门。` : e.mode === 1 ? '离开平台后慢慢放平，顺着上段楼梯继续抬。' : e.kind === 'corner' ? '过了拐角，继续往前。' : '全部进来了，可以放下。']); }
  return out;
}

// ---------- 画面 ----------
const view = new View($('cv')), ORANGE = [255,120,72], RED = [232,46,84]; let cur = null, sel = null, tNow = 0, hand = null, raf = 0;
const at = (f, t) => { const x = t*(f.length-1), i = Math.max(0, Math.min(f.length-2, Math.floor(x))); return C.mix(f[i], f[i+1] || f[i], x-i); };
function open(g, keep) {
  const r = res(g), k = key(g); sel = g.id; if (cur && cur.key === k && cur.g === g && cur.r === r) { cards(); return; }
  stop(); const b = C.furniture(S.shape, S.sizes[S.shape]), e = C.env(g.type, clean(g), b); cur = { key: k, unit: S.unit, g, r, b, e, k: r && r.k != null ? r.k : 1, yaw: e.mode === 0 ? 4 : 2 }; cur.mt = C.meter(b, cur.k, e); hand = null; $('own').setAttribute('aria-pressed', false); $('hand').hidden = true;
  if (r && r.path) { cur.frames = C.dense(r.path, 420); cur.story = story(cur); }
  else { const y = e.mode === 0 ? [-e.wt-b.size[0]/2-150, e.dl+e.dw/2, 0, 0, 0] : e.mode === 1 ? [e.fw/2, e.ld+b.size[0]/2+100, 90, -30] : e.kind === 'corner' ? [e.a/2, -b.size[0]/2-150, 90, 0] : [e.dw/2, -e.wt-b.size[0]/2-150, 90, 0]; cur.frames = [y, y]; cur.story = null; }
  Scene.scene(view, e, 2*b.R); if (!keep) { tNow = 0; $('t').value = 0; } look('iso'); cards(); frame();
}
// 步骤是写好的文字，换了单位要重写。返回有没有重写
function reword() { if (!cur || cur.unit === S.unit) return false; cur.unit = S.unit; if (cur.story) cur.story = story(cur); return true; }
function look(k) { [view.az, view.el] = view.home[k]; view.zoom = 1; view.fit(); for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.v === k); if (cur) paint(); }
function paint() {
  if (!cur) return; const q = hand || at(cur.frames, tNow), f = C.pose(cur.b, cur.k, cur.e, q), P = C.place(cur.b, f), c = cur.mt(q), bad = c < -.5;
  view.begin(); if (cur.e.mode !== 1) { view.shadow(P); if (!hand && cur.r && cur.r.path) trail(); }
  view.walls(f.p, false); view.solid(cur.b.parts, P, bad ? RED : ORANGE, bad ? 'rgba(80,0,20,.6)' : 'rgba(96,30,6,.5)'); view.walls(f.p, true); cur.q = q; cur.P = P;
  const n = c-S.pack, seen = cur.r && cur.r.path || hand; $('gap').textContent = !seen ? '–' : n <= -60 ? '撞上了' : n < 0 ? '差 '+show(-n) : c >= 150 ? show(150)+'+' : show(n); $('gap').className = seen && n < 0 ? 'bad' : ''; $('gapn').textContent = !seen ? '没有找到能过的走法' : n < 0 ? un()+'，此刻每边不够' : un()+'，此刻每边最少剩'; $('tall').textContent = seen ? '此刻高 '+show(ext(P).hi[2]-ext(P).lo[2]) : '';
}
function trail() { if (!cur.trail) { cur.trail = []; for (let i = 0; i <= 9; i++) cur.trail.push(Scene.hull(C.place(cur.b, C.pose(cur.b, cur.k, cur.e, at(cur.frames, i/9))).flat().map(p => [p[0],p[1]])).map(p => [p[0],p[1],0])); } for (const h of cur.trail) view.fill(h, null, 'rgba(255,150,110,.28)', 1); }
const HAND = '现在由你来挪。按住家具可以直接拖。碰到墙、门框或天花板，它会变红。';
function frame() { paint(); dial($('t')); const s = cur.story; let i = -1; if (s && !hand) s.forEach((x, j) => { if (tNow >= x[0]-1e-6) i = j; }); [...$('steps').children].forEach((l, j) => l.toggleAttribute('data-now', j === i)); $('cap').textContent = hand ? HAND : s ? s[i][1] : cur.r ? '算不出能过的走法。可以点“自己挪”试试看卡在哪里。' : '正在找走法……'; }
// 滑杆的橙色一段画到圆钮为止
function dial(el) { el.parentNode.style.setProperty('--p', (el.value-el.min)/(el.max-el.min)); }
// 说明按最长的那一步留好高度，播放时下面的东西就不会上下跳
let capFor = '';
function capRoom() { const el = $('cap'), all = [HAND, ...(cur && cur.story || []).map(x => x[1])], k = el.clientWidth+all.join(); if (k === capFor) return; capFor = k; const now = el.textContent; el.style.minHeight = ''; let h = 0; for (const t of all) { el.textContent = t; h = Math.max(h, Math.ceil(el.getBoundingClientRect().height)); } el.textContent = now; el.style.minHeight = h+'px'; }
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function stop() { cancelAnimationFrame(raf); raf = 0; $('play').textContent = '播放'; }
$('play').onclick = () => { if (raf) return stop(); if (!cur || !cur.story) return; leaveHand(); if (tNow >= 1) tNow = 0; $('play').textContent = '暂停'; let last = performance.now(); const long = Math.min(15000, Math.max(7000, cur.story.length*2800))*(calm.matches ? 2 : 1); const go = n => { tNow = Math.min(1, tNow+Math.max(0, n-last)/long); last = n; $('t').value = tNow*1000; frame(); if (tNow < 1) raf = requestAnimationFrame(go); else stop(); }; raf = requestAnimationFrame(go); };
$('t').oninput = () => { stop(); leaveHand(); tNow = $('t').value/1000; if (cur) frame(); };
$('views').onclick = ev => { const b = ev.target.closest('button'); if (b) look(b.dataset.v); };
$('steps').onclick = ev => { const b = ev.target.closest('button'); if (!b || !cur.story) return; stop(); leaveHand(); tNow = Math.min(1, cur.story[+b.dataset.i][0]+.004); $('t').value = tNow*1000; frame(); };

// ---------- 自己挪 ----------
const wrap = v => ((v+180)%360+360)%360-180;
function leaveHand() { if (!hand) return; hand = null; $('hand').hidden = true; $('own').setAttribute('aria-pressed', false); if (cur.k0 != null) { cur.k = cur.k0; cur.mt = C.meter(cur.b, cur.k, cur.e); } }
$('own').onclick = () => { if (!cur) return; if (hand) { leaveHand(); frame(); return; } stop(); cur.k0 = cur.k; hand = at(cur.frames, tNow).slice(); cur.room = Scene.room(view.pts, ext(C.place(cur.b, C.pose(cur.b, cur.k, cur.e, hand)))); $('own').setAttribute('aria-pressed', true); $('hand').hidden = false; sliders(); frame(); };
function sliders() { const l = cur.e.mode === 0; $('turns').innerHTML = (l ? [['转向',4,180],['一头抬高',2,180],['往旁边倒',3,90]] : [['转向',2,180],['一头抬高',3,180]]).map(([n,i,m]) => `<label>${n}<span class="rg mid"><input type="range" id="h-${i}" min="${-m}" max="${m}" step="1" value="${Math.round(i === 3 && l ? hand[i] : wrap(hand[i]))}"></span></label>`).join(''); for (const el of $('turns').querySelectorAll('input')) dial(el); }
// 自己挪的时候，家具不能拖出现场
function keep() { const [x, y] = Scene.back(cur.room, ext(C.place(cur.b, C.pose(cur.b, cur.k, cur.e, hand)))); hand[0] += x; hand[1] += y; }
$('turns').oninput = ev => { hand[+ev.target.id.slice(2)] = +ev.target.value; dial(ev.target); keep(); frame(); };
$('poses').onclick = ev => { const b = ev.target.closest('button'); if (!b || !hand) return; const [k, p] = b.dataset.p.split(',').map(Number), l = cur.e.mode === 0; cur.k = k; cur.mt = C.meter(cur.b, k, cur.e); hand[l ? 2 : 3] = p; if (l) hand[3] = 0; keep(); sliders(); frame(); };
{ const cv = $('cv'), pts = new Map(); let grab = null, pinch = 0; const xy = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX-r.left, ev.clientY-r.top]; };
  cv.onpointerdown = ev => { cv.setPointerCapture?.(ev.pointerId); pts.set(ev.pointerId, xy(ev)); grab = null; if (hand && pts.size === 1) { const h = view.hit(...xy(ev)); if (h) grab = { z: h[2], x: h[0]-hand[0], y: h[1]-hand[1] }; } };
  cv.onpointermove = ev => { const p = pts.get(ev.pointerId); if (!p || !cur) return; const n = xy(ev), dx = n[0]-p[0], dy = n[1]-p[1]; pts.set(ev.pointerId, n);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0]-b[0], a[1]-b[1]); if (pinch) view.zoom = Math.min(1.6, Math.max(.35, view.zoom*pinch/d)); pinch = d; paint(); return; }
    if (grab) { const v = view.plane(n[0], n[1], grab.z); if (v) { hand[0] = v[0]-grab.x; hand[1] = v[1]-grab.y; keep(); frame(); } return; }
    view.az += dx*.008; view.el = Math.min(1.52, Math.max(.03, view.el+dy*.006)); for (const b of $('views').children) b.setAttribute('aria-pressed', false); paint(); };
  cv.onpointerup = cv.onpointercancel = ev => { pts.delete(ev.pointerId); pinch = 0; grab = null; };
  cv.addEventListener('touchmove', ev => { if (grab || ev.touches.length > 1) ev.preventDefault(); }, { passive: false });
  cv.addEventListener('wheel', ev => { if (!ev.ctrlKey) return; ev.preventDefault(); view.zoom = Math.min(1.6, Math.max(.35, view.zoom*(1+ev.deltaY*.01))); paint(); }, { passive: false });
  cv.onkeydown = ev => { const k = { ArrowLeft: [-.12,0], ArrowRight: [.12,0], ArrowUp: [0,.08], ArrowDown: [0,-.08] }[ev.key]; if (!k) return; ev.preventDefault(); view.az += k[0]; view.el = Math.min(1.52, Math.max(.03, view.el+k[1])); paint(); }; }
// 改下面的尺寸时，上面的结论会变高变矮。Safari 不会自己稳住位置，手下的开关和格子就会跑开，这里补上
if (!(self.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto'))) { let was = 0; new ResizeObserver(() => { const r = $('left').getBoundingClientRect(), d = r.height-was, first = !was; was = r.height; if (!first && d && r.bottom-d < innerHeight/2 && getComputedStyle($('left')).position !== 'sticky') scrollBy(0, d); }).observe($('left')); }
const watch = new ResizeObserver(() => { for (const i of ['path','presets']) edge($(i)); if (!cur) return; view.fit(); paint(); capRoom(); }); watch.observe($('cv'));
// 左右滑的一排：哪头还有没露出来的，哪头就淡出
function edge(el) { const l = Math.max(0, el.scrollLeft), r = Math.max(0, el.scrollWidth-el.clientWidth-l); el.style.setProperty('--l', Math.min(24, l)+'px'); el.style.setProperty('--r', Math.min(24, r)+'px'); }
for (const i of ['path','presets']) $(i).addEventListener('scroll', () => edge($(i)), { passive: true });

// ---------- 结论区 ----------
let shownWay = null;
function status() { const v = verdict(); remind(v.u); $('go').textContent = v.at ? '去改' : '看走法'; $('verdict').dataset.k = v.k; $('vh').textContent = v.h; $('vp').textContent = v.p; $('bar').dataset.k = v.k; $('barh').textContent = v.h; $('barp').textContent = S.eg ? '现场尺寸还是示例' : v.k === 'wait' ? (v.at === undefined ? '尺寸改了，自动重算' : '') : v.b ? '卡得最紧：'+v.b.worst.name : ''; return v; }
let shownGate = null;
function cards() {
  const v = status(), moved = reword(); if (!$('copyt').hidden) $('copyt').value = result();
  if (v.at !== undefined) { $('path').innerHTML = ''; $('ways').innerHTML = v.u ? slipKeys(v.u) : ''; if (moved) { detail(cur.r); frame(); } return; }
  const R = routes(), w = R.find(r => r.gates.some(g => g.id === sel) && r.way === shownWay) || R.find(r => r.gates.some(g => g.id === sel)) || R[0]; shownWay = w.way;
  $('ways').innerHTML = R.length < 2 ? '' : R.map(r => `<button data-w="${r.way}" aria-pressed="${r === w}">${r.name}<i class="${r.grade}">${WORD[r.grade]}</i></button>`).join('');
  $('path').innerHTML = w.gates.map(g => { const r = res(g), k = grade(r), c = r ? net(r) : 0; return `<button data-g="${g.id}" aria-pressed="${g.id === sel}"><span>${esc(g.name)}</span><b class="${k}">${k === 'wait' ? '…' : c == null ? '✕' : c < 0 ? '差 '+show(-c) : c >= C.CAP-S.pack ? show(C.CAP-S.pack)+'+' : show(c)}</b></button>`; }).join('');
  if (shownGate !== sel) { shownGate = sel; const b = $('path').querySelector('[aria-pressed=true]'); if (b) { const p = $('path').getBoundingClientRect(), q = b.getBoundingClientRect(); $('path').scrollLeft += Math.min(0, q.left-p.left-24) || Math.max(0, q.right-p.right+24); } } // 选中的那一关要看得见
  edge($('path')); detail(cur && res(cur.g)); if (moved) frame();
}
function detail(r) { // 正在看的这一关：步骤、最窄处、卡在哪里
  const s = cur && cur.story, bad = r && (net(r) == null || net(r) < 0);
  $('how').textContent = !cur ? '' : bad ? cur.g.name+'卡在哪里' : '怎么过'+cur.g.name; $('steps').innerHTML = s && !bad ? s.map((x, i) => `<li><button data-i="${i}">${esc(x[1])}</button></li>`).join('') : ''; $('stuck').hidden = !bad;
  if (bad) $('stuck').textContent = why(cur.g, r)+(r.path ? '动画演示的是最接近的一种走法，变红的地方就是卡点。' : '')+(cur.g.type === 'door' || cur.g.type === 'lift' ? '可以试试拆沙发腿、靠背或门扇，把拆完的尺寸再填一遍。' : '可以试试拆开搬，把拆完的尺寸再填一遍。');
  $('gauge').textContent = r && !bad ? `全程最窄处每边剩 ${more(net(r))}。${{ ok: '正常搬就行。', mid: '慢慢搬，先包好边角。', risk: '在误差范围里，动手前请复量。' }[grade(r)] || ''}` : ''; capRoom();
}
$('ways').onclick = ev => { const b = ev.target.closest('[data-w]'); if (!b) return; touched = true; shownWay = b.dataset.w; const r = routes().find(x => x.way === shownWay), g = r.gates.find(x => x.type === r.way) || r.gates[0]; open(g); };
$('path').onclick = ev => { const b = ev.target.closest('button'); if (b) { touched = true; open(S.gates.find(g => g.id === b.dataset.g)); } };
let touched = false;
function arrived(k) { // 算完一关：先更新正在看的；全算完时，没人点过就切到最值得看的那一关
  const R = routes(), g = S.gates.find(x => x.id === sel && x.on); if (!touched && !R.some(r => r.wait)) { const b = bestRoute(R), t = b.grade === 'no' ? b.worst : b.gates.find(x => x.type === b.way) || b.worst; shownWay = b.way; open(t); return; }
  if (g && key(g) === k) open(g); else cards(); }
let tm = 0;
function edited(now) { save(); clearTimeout(tm); touched = false; sketch(); tm = setTimeout(() => { const w = wrong(); for (const e of document.querySelectorAll('[aria-invalid]')) e.removeAttribute('aria-invalid'); if (w) { for (const id of w[2] ? w[2].hits.map(cell) : [w[1]]) if (id && $(id)) $(id).setAttribute('aria-invalid', true); cards(); return; } compute(); const g = S.gates.find(x => x.id === sel && x.on) || S.gates.find(x => x.on); open(g); if (S.gates.every(x => !x.on || res(x))) arrived(''); }, now ? 0 : 650); }

// ---------- 表单 ----------
const fld = (id, f, v) => `<label for="${id}"><span>${f[1]}</span><span class="in"><input id="${id}" inputmode="decimal" autocomplete="off" value="${show(v)}" placeholder="${f[3] || ''}"><em>${S.unit}</em></span></label>`;
const group = (fs, id, s) => { const a = fs.filter(f => !f[4]), b = fs.filter(f => f[4]); return `<div class="fields">${a.map(f => fld(id+f[0], f, s[f[0]])).join('')}</div>${b.length ? `<details class="more"><summary>更多尺寸</summary><div class="fields">${b.map(f => fld(id+f[0], f, s[f[0]])).join('')}</div></details>` : ''}`; };
function form() {
  $('units').innerHTML = ['mm','cm'].map(u => `<button data-u="${u}" aria-pressed="${S.unit === u}">${u === 'mm' ? '毫米' : '厘米'}</button>`).join('');
  $('presets').innerHTML = PRESET.map((p, i) => `<button data-p="${i}">${p[0]}</button>`).join('');
  $('shapes').innerHTML = Object.keys(SHAPE).map(k => `<button data-s="${k}" aria-pressed="${S.shape === k}">${SHAPE[k][0]}</button>`).join('');
  $('size').innerHTML = group(SHAPE[S.shape][1], 'z-', S.sizes[S.shape]); $('note').textContent = { sofa: '拆了靠背或扶手再搬，就填拆完的尺寸。', lsofa: '能拆成两段的，分开各算一次。', curve: '能拆成几段的，分开各算一次。' }[S.shape] || '';
  $('up').checked = S.up; $('pack').value = show(S.pack); $('packu').textContent = S.unit;
  $('gates').innerHTML = S.gates.map(g => { const [, fs, tip] = GATE[g.type]; return `<li id="${g.id}" class="gate${g.on ? '' : ' off'}"><div class="gh"><input class="gn" id="${g.id}-name" value="${esc(g.name)}" maxlength="10" aria-label="这一关的名字"><label class="sw"><input type="checkbox" id="${g.id}-on" ${g.on ? 'checked' : ''}><span></span><b>要过</b></label></div>${g.on ? `<div class="gb"><svg id="${g.id}-map" role="img" aria-label="${esc(g.name)}俯视图"></svg><div>${g.type === 'door' ? `<div class="pick" role="group" aria-label="进门以后">进门以后<div class="seg">${Object.keys(INSIDE).map(k => `<button data-in="${k}" aria-pressed="${g.s.in === k}">${INSIDE[k]}</button>`).join('')}</div></div>` : ''}${group(fs.filter(f => f[0] !== 'in' && used(f, g.s)), g.id+'-', g.s)}<p class="tip">${tip}</p>${g.type === 'door' || g.type === 'corner' ? `<div class="pick" role="group" aria-label="哪条路要过">哪条路要过<div class="seg">${[['both','都要'],['lift','走电梯时'],['stairs','走楼梯时']].map(([k, n]) => `<button data-way="${k}" aria-pressed="${g.way === k}">${n}</button>`).join('')}</div></div>` : ''}<button class="del" data-del="1">删掉这一关</button></div></div>` : ''}</li>`; }).join('');
  edge($('presets')); sketch();
}
const num = t => { t = String(t).trim().replace(/[，,\s]/g, '').replace(/[。．]/g, '.').replace(/[０-９]/g, c => c.charCodeAt(0)-65296); if (t === '') return null; const v = parseFloat(t); return isFinite(v) ? Math.round(v*(S.unit === 'cm' ? 10 : 1)*10)/10 : null; };
const gateOf = el => S.gates.find(g => g.id === (el.closest('.gate') || {}).id);
$('furn').addEventListener('input', ev => { const id = ev.target.id; if (id.startsWith('z-')) { S.sizes[S.shape][id.slice(2)] = num(ev.target.value); edited(); } if (id === 'pack') { S.pack = Math.max(0, num(ev.target.value) || 0); save(); cards(); if (cur) paint(); } });
$('up').onchange = () => { S.up = $('up').checked; edited(true); };
$('presets').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const p = PRESET[+b.dataset.p]; S.shape = p[1]; Object.assign(S.sizes[S.shape], p[2]); S.was[S.shape] = p[2]; S.up = !!p[3]; form(); edited(true); };
$('shapes').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; S.shape = b.dataset.s; form(); edited(true); };
$('units').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; S.unit = b.dataset.u; save(); form(); cards(); };
$('gates').addEventListener('input', ev => { const g = gateOf(ev.target), k = ev.target.id.split('-')[1]; if (!g || k === 'on') return; if (k === 'name') { g.name = ev.target.value.trim() || GATE[g.type][0]; if (cur && cur.g === g && cur.r && cur.r.path) cur.story = story(cur); save(); cards(); return; } g.s[k] = num(ev.target.value); S.eg = false; edited(); });
$('gates').addEventListener('change', ev => { const g = gateOf(ev.target); if (g && ev.target.id.endsWith('-on')) { g.on = ev.target.checked; form(); edited(true); const el = $(g.id+'-on'); el.checked = !g.on; getComputedStyle(el.nextElementSibling, '::after').transform; el.checked = g.on; el.focus({ preventScroll: true }); } }); // 整张表重画过，先摆回原位再拨，圆钮才会滑过去
$('gates').addEventListener('click', ev => { const b = ev.target.closest('button'), g = b && gateOf(b); if (!g) return; if (b.dataset.in) { g.s.in = b.dataset.in; form(); edited(true); } if (b.dataset.way) { g.way = b.dataset.way; form(); edited(true); } if (b.dataset.del) { S.gates = S.gates.filter(x => x !== g); form(); edited(true); } });
$('adds').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const t = b.dataset.t, n = GATE[t][0]; const g = gateNew(t, n, t === 'lift' || t === 'stairs' ? t : 'both', true); S.gates.push(g); form(); edited(true); $(g.id).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' }); };
$('reset').onclick = () => { const u = S.unit; S = fresh(); S.unit = u; sel = null; form(); edited(true); };
$('fill').onclick = () => $('form').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
$('go').onclick = () => { const v = verdict(), e = v.at && $(v.at); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); return; } $('top').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); };
for (const id of ['furn','gates']) for (const t of ['focusin','focusout']) $(id).addEventListener(t, ev => { hot = t === 'focusin' ? ev.target.id : ''; if (t === 'focusin' && ev.target.matches('input[inputmode]')) ev.target.select(); sketch(); });

// ---------- 小图：跟着数字变，正在填的那条线会亮 ----------
let hot = ''; const mini = new View($('fc'));
function sketch() {
  const z = S.sizes[S.shape], b = SHAPE[S.shape][1].every(f => f[4] || z[f[0]] > 0) && C.furniture(S.shape, Object.fromEntries(Object.entries(z).map(([k, v]) => [k, v || 0])));
  if (b) { const [L, W, H] = b.size, V = b.parts.map(p => p.v.map(v => [v[0], v[1], v[2]+H/2]));
    mini.pts = V.flat(); mini.c = [0,0,H/2]; mini.world = []; mini.floor = []; mini.az = .6; mini.el = .42; mini.fit(); mini.zoom = 1.22; mini.begin(); if (mini.W) { mini.shadow(V); mini.solid(b.parts, V, ORANGE, 'rgba(96,30,6,.5)');
      const g = mini.g, css = getComputedStyle(document.body), ink = css.color, tag = (a, c, t, id, ox, oy) => { const p = mini.proj(a), q = mini.proj(c), on = hot === id; g.strokeStyle = g.fillStyle = on ? '#e4541f' : ink; g.lineWidth = on ? 2.5 : 1; g.beginPath(); g.moveTo(p[0]+ox, p[1]+oy); g.lineTo(q[0]+ox, q[1]+oy); g.stroke(); g.font = (on ? '700 ' : '')+'13px system-ui,sans-serif'; g.textAlign = ox < 0 ? 'right' : 'left'; g.textBaseline = 'middle'; g.fillText(t, (p[0]+q[0])/2+ox*1.7, (p[1]+q[1])/2+oy*1.9); };
      tag([-L/2,-W/2,0], [L/2,-W/2,0], show(L), 'z-L', 2, 9); tag([-L/2,-W/2,0], [-L/2,W/2,0], show(W), 'z-W', -7, 5); tag([L/2,-W/2,0], [L/2,-W/2,H], show(H), 'z-H', 9, 0); } }
  for (const g of S.gates) if (g.on && $(g.id+'-map')) map(g, $(g.id+'-map'));
}
function map(g, el) {
  const s = g.s, v = k => s[k] > 0 ? s[k] : 0, W = [], d = []; let x0, y0, x1, y1; // W 墙块，d 尺寸线 [键, x1,y1,x2,y2]；y 朝上
  if (g.type === 'lift') { const o = s.off == null ? (v('cw')-v('dw'))/2 : v('off'), h = Math.min(v('hall') || 1500, 2200), t = v('wt') || 150; W.push([-250,-t,o,0],[o+v('dw'),-t,v('cw')+250,0],[-90,0,0,v('cd')+90],[v('cw'),0,v('cw')+90,v('cd')+90],[0,v('cd'),v('cw'),v('cd')+90]); if (v('hall')) W.push([-250,-t-h-90,v('cw')+250,-t-h]); d.push(['cw',0,v('cd')*.8,v('cw'),v('cd')*.8],['cd',v('cw')*.24,0,v('cw')*.24,v('cd')*.999],['dw',o,-t/2,o+v('dw'),-t/2]); if (v('hall')) d.push(['hall',v('cw')*.2,-t-h,v('cw')*.2,-t]); if (hot.endsWith('-off')) d.push(['off',0,120,o,120]); }
  if (g.type === 'stairs') { const r = 1500, f = v('fw'), w = v('lw'), l = v('ld'); W.push([-90,-r,0,l+90],[w,-r,w+90,l+90],[0,l,w,l+90],[f,-r,w-f,0]); for (let y = -250; y > -r; y -= 250) d.push(['',0,y,f,y],['',w-f,y,w,y]); d.push(['fw',0,-620,f,-620],['ld',w*.24,0,w*.24,l],['lw',0,l*.7,w,l*.7],['>',f/2,-1350,f/2,-820],['>',w-f/2,-820,w-f/2,-1350]); }
  if (g.type === 'corner') { const m = 1700, a = v('a'), b = v('b'); W.push([-90,-m,0,b+90],[0,b,a+m,b+90],[a,-m,a+90,0],[a,-90,a+m,0]); d.push(['a',0,-650,a,-650],['b',a+700,0,a+700,b],['>',a/2,-1550,a/2,-900],['>',a+950,b/2,a+1550,b/2]); }
  if (g.type === 'door') { const w = v('dw'), D = Math.min(v('D') || 1500, 2600), t = v('wt') || 200, h = s.in === 'hall', A = s.in === 'wall' ? v('A') : 1500, l = h ? (s.hl == null ? (v('hw')-w)/2 : v('hl')) : 900, R = h ? v('hw')-l : w+900; W.push([-900,-t,0,0],[w,-t,w+900,0]); if (v('D')) W.push([-900,-t-D-90,w+900,-t-D]); if (s.in === 'wall') W.push([-900,A,w+900,A+90]); if (h) W.push([-l-90,0,-l,A],[R,0,R+90,A]); d.push(['dw',0,-t/2,w,-t/2],['>',w/2,-t-260-Math.min(500,D*.4),w/2,-t-160]); if (v('D')) d.push(['D',w+450,-t-D,w+450,-t]); if (s.in === 'wall') d.push(['A',w+450,0,w+450,A]); if (h) d.push(['hw',-l,A*.6,R,A*.6]); if (h && hot.endsWith('-hl')) d.push(['hl',-l,200,0,200]); }
  x0 = Math.min(...W.map(w => w[0])); y0 = Math.min(...W.map(w => w[1]), ...d.map(w => w[2])); x1 = Math.max(...W.map(w => w[2])); y1 = Math.max(...W.map(w => w[3]), 200);
  if (!(x1 > x0 && y1 > y0)) return; const w = 300, k = Math.min(w/(x1-x0), 250/(y1-y0)), h = (y1-y0)*k, ox = (w-(x1-x0)*k)/2, X = x => (ox+(x-x0)*k).toFixed(1), Y = y => ((y1-y)*k).toFixed(1);
  el.setAttribute('viewBox', `-4 -4 ${w+8} ${(h+8).toFixed(0)}`);
  el.innerHTML = W.map(b => `<rect class="w" x="${X(b[0])}" y="${Y(b[3])}" width="${Math.max(0,(b[2]-b[0])*k).toFixed(1)}" height="${Math.max(0,(b[3]-b[1])*k).toFixed(1)}"/>`).join('')+d.map(([n, a, b, c, e]) => { if (n === '') return `<line class="st" x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(e)}"/>`; if (n === '>') { const g2 = Math.atan2(-(e-b), c-a)/D; return `<g class="ar"><line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(e)}"/><path d="M-7-5L2 0L-7 5" transform="translate(${X(c)} ${Y(e)}) rotate(${g2.toFixed(0)})"/></g>`; }
    const on = hot === g.id+'-'+n, vert = a === c, mx = (+X(a)+ +X(c))/2, my = (+Y(b)+ +Y(e))/2; return `<g class="d${on ? ' on' : ''}"><line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(e)}"/>${[[a,b],[c,e]].map(p => vert ? `<line x1="${+X(p[0])-4}" x2="${+X(p[0])+4}" y1="${Y(p[1])}" y2="${Y(p[1])}"/>` : `<line x1="${X(p[0])}" x2="${X(p[0])}" y1="${+Y(p[1])-4}" y2="${+Y(p[1])+4}"/>`).join('')}<text x="${mx}" y="${my}" dy=".35em">${show(s[n])}</text></g>`; }).join('');
}

// ---------- 复制结果 ----------
function result() {
  const v = verdict(), z = S.sizes[S.shape], L = [`搬家计算器：${v.h}`, v.p, '', `家具（${SHAPE[S.shape][0]}，${un()}）：`+SHAPE[S.shape][1].map(f => f[1]+' '+show(z[f[0]])).join('，')+(S.pack ? `，每边包装 ${show(S.pack)}` : '')];
  for (const g of S.gates) if (g.on) { const r = res(g), c = r && net(r); L.push(`${g.name}：`+GATE[g.type][1].filter(f => f[0] !== 'in' && used(f, g.s) && g.s[f[0]] != null).map(f => f[1]+' '+show(g.s[f[0]])).join('，')+'。'+(r ? c == null || c < 0 ? why(g) : `每边剩 ${more(c)}。` : '')); }
  if (cur && cur.story && !(net(cur.r) < 0)) { L.push('', '怎么过'+cur.g.name+'：'); cur.story.forEach((x, i) => L.push(`${i+1}. ${x[1]}`)); } L.push('', '按填的尺寸算的，动手前请现场复量。');
  return L.join('\n');
}
$('copy').onclick = async () => {
  const t = result(); try { await navigator.clipboard.writeText(t); $('copyn').textContent = '已复制'; } catch (e) { const a = $('copyt'); a.hidden = false; a.value = t; a.focus(); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} $('copyn').textContent = ok ? '已复制' : '请长按下面的文字复制'; if (ok) a.hidden = true; }
};

matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => sketch()); const tint = new MutationObserver(() => sketch()); tint.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const peek = new IntersectionObserver(a => { $('bar').classList.toggle('hide', a[0].isIntersecting); }); peek.observe($('cv'));

// ---------- 启动 ----------
function start(d) { let o = d && d.S; if (!good(o)) { try { o = JSON.parse(localStorage.getItem('mover')); } catch (e) { o = null; } } if (good(o)) { const f = fresh(); S = { ...f, ...o, sizes: { ...f.sizes, ...o.sizes } }; } form(); edited(true); }
const hotapi = self.claude && self.claude.hot; if (hotapi && hotapi.snapshot) hotapi.snapshot(() => ({ S })); if (hotapi && hotapi.ready) hotapi.ready(start); else start(hotapi && hotapi.data);
}
