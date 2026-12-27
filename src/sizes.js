// 要填的尺寸、常见家具的例子，以及“单位是不是填错了”的判断。网页和测试共用这一份。单位 mm。
(function (root) {
  // ---------- 要填什么 ----------
  // [键, 名称, 例子, 可不填时的说明, 放进“更多”]
  const SHAPE = {
    box: ['方正', [['L','长',2000],['W','宽（深）',600],['H','高',800]]],
    sofa: ['沙发', [['L','总长',2200],['W','总深',900],['H','总高',850],['sh','坐垫离地高',430],['bd','靠背厚',250],['ah','扶手离地高',600,'',1],['aw','扶手宽',180,'',1]]],
    lsofa: ['L 形', [['L','总长',2800],['W','总进深',1700],['H','总高',850],['sd','沙发段的深',950],['cw','贵妃段的宽',950]]],
    curve: ['弧形', [['L','两头最远处',2700],['W','总进深',1600],['H','总高',800],['sd','座位的深',1000]]],
    round: ['圆形', [['L','直径',1200],['H','高',750]]] };
  const PRESET = [
    ['三人沙发','sofa',{L:2200,W:900,H:850,sh:430,bd:250,ah:600,aw:180}],['贵妃沙发','lsofa',{L:2800,W:1700,H:850,sd:950,cw:950}],['弧形沙发','curve',{L:2700,W:1600,H:800,sd:1000}],
    ['1.8 米床垫','box',{L:2000,W:1800,H:220}],['大衣柜','box',{L:1800,W:600,H:2200}],['餐桌','box',{L:1600,W:850,H:750}],['圆桌','round',{L:1350,H:750}],
    ['双开门冰箱','box',{L:910,W:700,H:1780},1],['洗衣机','box',{L:600,W:600,H:850},1],['立式钢琴','box',{L:1500,W:620,H:1250},1]];
  const GATE = {
    lift: ['电梯', [['dw','门净宽',900],['dh','门净高',2100],['cw','轿厢宽',1600],['cd','轿厢深',1400],['ch','轿厢高',2300],['hall','电梯门外的深度',1800,'不限'],['off','门左边到轿厢左壁',null,'门居中',1],['wt','门套厚',150,'',1]], '站在门口往里看，左右是宽，前后是深。轿厢里有扶手，就量扶手之间。'],
    stairs: ['楼梯', [['fw','梯段净宽',1150],['ld','转弯平台深',1200],['lw','平台总宽',2500],['cl','平台净高',2600],['cf','梯段净高',2300],['rise','踏步高',165,'',1],['going','踏步宽',280,'',1]], '按每层转 180 度的双跑楼梯算。净宽量到扶手内侧，净高从踏步往正上方量到顶。'],
    door: ['门', [['dw','门净宽',900],['dh','门净高',2050],['D','门外的深度',1500,'不限'],['in','进门以后','open'],['A','门到对面墙',1500,0,0,'wall'],['hw','过道宽',1200,0,0,'hall'],['hl','门左边到过道左墙',null,'门居中',1,'hall'],['ch','两边净高',2600,'',1],['wt','墙厚',200,'',1]], '净宽要扣掉门扇和门套。门外的深度，是门到对面墙的距离。'],
    corner: ['拐角', [['a','来的走廊宽',1200],['b','去的走廊宽',1200],['ch','净高',2500]], '按直角拐弯算，量墙面到墙面最窄的地方。'] };
  const used = (f, s) => !f[5] || f[5] === s.in; // 门的有些尺寸，只在选了对应的“进门以后”才用得上
  // 能接受的最小、最大值，超出就是“还没填对”
  const limit = (f, gate) => gate ? [f[0] === 'off' || f[0] === 'hl' ? 0 : 50, 20000] : [f[4] ? 0 : 20, 6000];

  // ---------- 单位填错了吗 ----------
  // 厘米当成毫米填，数会小十倍；反过来会大十倍。[正常下限, 正常上限, 只跟随]
  // 只跟随：s 表示偏小时有可能是真的（比如薄靠背），l 表示偏大时有可能是真的（比如很深的大厅）。
  // 这种数不单独提醒，同一件家具或同一关里有别的数填错时才一起改。
  const SPAN = {
    sofa: { L: [450,6000], W: [300,3000], H: [250,3000], sh: [90,1500], bd: [60,700,'s'], ah: [100,2000], aw: [45,700,'s'] },
    lsofa: { L: [500,6000], W: [400,5000], H: [250,3000], sd: [250,3500], cw: [250,3500] },
    curve: { L: [500,6000], W: [400,5000], H: [250,3000], sd: [250,3500] },
    round: { L: [300,3500], H: [200,3000,'s'] },
    lift: { dw: [400,5500], dh: [1000,8000], cw: [600,7000], cd: [600,7000], ch: [1000,10000], hall: [600,8000,'l'], off: [80,900,'sl'], wt: [50,900] },
    stairs: { fw: [400,5500], ld: [400,6500], lw: [700,10000], cl: [1000,10000], cf: [1000,10000], rise: [60,500], going: [80,1000] },
    door: { dw: [400,5500], dh: [1000,8000], D: [600,8000,'l'], A: [500,8000,'l'], hw: [500,6500], hl: [80,900,'sl'], ch: [1000,15000], wt: [50,900] },
    corner: { a: [500,6500], b: [500,6500], ch: [1000,15000] } };
  const tens = (v, up) => Math.round(v*(up ? 10 : .1)*10)/10;
  // 每条：[字段, 填的数, 改成的数, 能不能单独说明填错了]
  function ranged(fs, s, spans, gate) {
    const out = { cm: [], mm: [] };
    for (const f of fs) { const v = s[f[0]], r = spans[f[0]]; if (!r || !(v > 0) || !used(f, s)) continue; const [lo, hi, soft = ''] = r, [min, max] = limit(f, gate);
      if (v < lo && v*10 >= lo && v*10 <= hi) out.cm.push([f, v, tens(v, true), v < min || !soft.includes('s')]);
      if (v > hi && v/10 >= lo && v/10 <= hi) out.mm.push([f, v, tens(v, false), v > max || !soft.includes('l')]); }
    return out;
  }
  // 方正的家具没有固定的样子，床垫 22 厘米厚、床头板 6 厘米厚都是真的，所以拿填之前的例子来比。没动过的例子不算填错
  function boxed(fs, s, was) {
    const [min, max] = limit(fs[0]), all = fs.map(f => s[f[0]] || 0), tiny = Math.max(...all) < 400 && Math.max(...all) >= 40, out = { cm: [], mm: [] };
    for (const f of fs) { const v = s[f[0]], w = was[f[0]]; if (!(v > 0) || v === w) continue;
      if (v < 400 && v*10 >= min && (tiny || v < min || v*10 >= w/3 && v*10 <= w*3)) out.cm.push([f, v, tens(v, true), tiny || v < min || w >= 1000 && v*10 >= w/2 && v*10 <= w*2]);
      if (v > 3000 && v/10 >= min && v/10 <= max) out.mm.push([f, v, tens(v, false), v > max]); }
    return out;
  }
  // 看整张表。没问题返回 null；有问题返回 { to: 应该用的单位, hits: [{ g, f, v, fix, bad, id }] }，bad 表示这个数本来就不能算
  function slip(S) {
    const sure = new Set(S.sure || []), z = S.sizes[S.shape], fs = SHAPE[S.shape][1], was = { ...Object.fromEntries(fs.map(f => [f[0], f[2]])), ...(S.was && S.was[S.shape]) };
    const groups = [[null, S.shape === 'box' ? boxed(fs, z, was) : ranged(fs, z, SPAN[S.shape])]];
    for (const g of S.gates) if (g.on) groups.push([g, ranged(GATE[g.type][1], g.s, SPAN[g.type], true)]);
    for (const to of ['cm','mm']) { const hits = [];
      for (const [g, r] of groups) { const l = r[to].map(([f, v, fix, firm]) => { const [min, max] = limit(f, g); return { g, f, v, fix, firm, bad: v < min || v > max, id: (g ? g.id : S.shape)+'.'+f[0]+'='+v }; }).filter(h => !sure.has(h.id)); if (l.some(h => h.firm)) hits.push(...l); }
      if (hits.length) return { to, hits }; }
    return null;
  }
  // 按 slip 的结果改过来，并换到对的单位
  function mend(S, u) {
    for (const h of u.hits) (h.g ? h.g.s : S.sizes[S.shape])[h.f[0]] = h.fix;
    if (u.hits.some(h => !h.g) && S.pack > 0) { if (u.to === 'cm' && S.pack <= 5) S.pack = tens(S.pack, true); if (u.to === 'mm' && S.pack >= 100) S.pack = tens(S.pack, false); } // 包装厚没有红框，跟着家具一起改
    S.unit = u.to;
  }
  // 用户说没填错：记住这几个数，不再提醒；数改了会重新看
  function trust(S, u) { S.sure = [...new Set([...(S.sure || []), ...u.hits.map(h => h.id)])].slice(-60); }

  root.Sizes = { SHAPE, PRESET, GATE, used, limit, slip, mend, trust };
})(typeof self !== 'undefined' ? self : globalThis);
