// 轻量三维画面：只用二维画布，不依赖任何库。单位 mm，z 朝上。
(function (root) {
  const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v/l); }, normal = p => unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
  const rgb = (c, k, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, Math.round(v*k)))).join(',')},${a})`;
  function hull(p) { p = p.slice().sort((a, b) => a[0]-b[0] || a[1]-b[1]); const h = q => { const o = []; for (const r of q) { while (o.length > 1 && (o[o.length-1][0]-o[o.length-2][0])*(r[1]-o[o.length-2][1])-(o[o.length-1][1]-o[o.length-2][1])*(r[0]-o[o.length-2][0]) <= 1e-6) o.pop(); o.push(r); } o.pop(); return o; }; return h(p).concat(h(p.reverse())); }
  class View {
    constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.az = -.6; this.el = .7; this.zoom = 1; this.r = 9000; this.c = [0,0,800]; this.world = []; this.floor = []; this.pts = []; this.W = this.H = 0; }
    size() { const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, root.devicePixelRatio || 1); if (w !== this.W || h !== this.H || d !== this.d) { this.W = w; this.H = h; this.d = d; this.cv.width = Math.round(w*d); this.cv.height = Math.round(h*d); return true; } return false; }
    // az=0 时从 -y 往 +y 看
    cam() { const c = Math.cos(this.el), s = Math.sin(this.el), a = this.az, d = this.r*this.zoom; this.f = [Math.sin(a)*c, Math.cos(a)*c, -s]; this.rt = [Math.cos(a), -Math.sin(a), 0]; this.up = cross(this.rt, this.f); this.eye = this.c.map((v, i) => v-this.f[i]*d); this.k = Math.min(this.W*1.15, this.H*1.5)*1.9; }
    proj(p) { const q = sub(p, this.eye), z = dot(q, this.f); return [this.W/2+dot(q, this.rt)/z*this.k, this.H*.52-dot(q, this.up)/z*this.k, z]; }
    fit() { this.size(); if (!this.W) return; const z = this.zoom; this.zoom = 1; let lo = 1500, hi = 70000; for (let i = 0; i < 22; i++) { this.r = (lo+hi)/2; this.cam(); const ok = this.pts.every(p => { const q = this.proj(p); return q[2] > 200 && q[0] > this.W*.04 && q[0] < this.W*.96 && q[1] > this.H*.07 && q[1] < this.H*.95; }); ok ? hi = this.r : lo = this.r; } this.r = hi; this.zoom = z; }
    path(P) { // 投影并按近平面裁剪
      const o = [], n = P.length, q = P.map(p => { const v = sub(p, this.eye); return [dot(v, this.rt), dot(v, this.up), dot(v, this.f)]; }), N = 120;
      for (let i = 0; i < n; i++) { const a = q[i], b = q[(i+1)%n]; if (a[2] >= N) o.push(a); if ((a[2]-N)*(b[2]-N) < 0) { const t = (N-a[2])/(b[2]-a[2]); o.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, N]); } }
      if (o.length < 2) return false; const g = this.g; g.beginPath(); o.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](this.W/2+v[0]/v[2]*this.k, this.H*.52-v[1]/v[2]*this.k)); return true;
    }
    fill(P, fill, line, w = 1, open) { if (!this.path(P)) return; const g = this.g; if (!open) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } }
    // 家具：先排好块的前后，再画看得见的面
    solid(parts, V, color, line) {
      const n = parts.length, F = parts.map((p, i) => p.fc.map(f => { const P = f.map(j => V[i][j]), N = normal(P); return { P, N, d: dot(N, P[0]) }; })), eye = this.eye, before = Array.from({ length: n }, () => new Set());
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (a === b) continue; for (const f of F[a]) { let mn = 1e9; for (const v of V[b]) mn = Math.min(mn, dot(f.N, v)-f.d); if (mn > -1) { if (dot(f.N, eye)-f.d > 0) before[b].add(a); else before[a].add(b); break; } } }
      const done = new Set(), order = []; while (order.length < n) { let i = [...Array(n).keys()].find(j => !done.has(j) && [...before[j]].every(k => done.has(k))); if (i === undefined) i = [...Array(n).keys()].find(j => !done.has(j)); done.add(i); order.push(i); }
      this.faces = []; const lamp = unit([-.35, -.5, 1]);
      for (const i of order) for (const f of F[i]) { if (dot(f.N, eye)-f.d <= 0) continue; const s = .74+.3*Math.max(0, dot(f.N, lamp))+.06*f.N[0]; this.fill(f.P, rgb(color, s), line, 1.1); this.faces.push(f); }
    }
    shadow(V, z = 0) { // 落在地面上的影子
      const p = []; for (const a of V) for (const q of a) p.push([q[0]+(q[2]-z)*.12, q[1]+(q[2]-z)*.1]); const h = hull(p); if (h.length > 2) this.fill(h.map(q => [q[0], q[1], z]), 'rgba(4,24,22,.38)');
    }
    begin() { this.size(); this.cam(); const g = this.g; g.setTransform(this.d,0,0,this.d,0,0); g.clearRect(0,0,this.W,this.H); g.lineJoin = 'round'; for (const f of this.floor) this.fill(f.P, f.fill, f.line, f.w || 1); }
    // 半透明的墙：挡在家具前面的后画
    walls(mid, front) { for (const w of this.world) { const s = (dot(w.N, this.eye)-w.d)*(dot(w.N, mid)-w.d) < 0; if (s === front) this.fill(w.P, w.fill, w.line, w.w || 1); } }
    ray(x, y) { const u = (x-this.W/2)/this.k, v = (this.H*.52-y)/this.k; return this.f.map((f, i) => f+this.rt[i]*u+this.up[i]*v); }
    hit(x, y) { // 点在家具上时返回那个点
      for (const f of (this.faces || []).slice().reverse()) { const q = f.P.map(p => this.proj(p)); let inside = false; for (let i = 0, j = q.length-1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0]-q[i][0])*(y-q[i][1])/(q[j][1]-q[i][1])+q[i][0]) inside = !inside; if (inside) { const r = this.ray(x, y), t = (f.d-dot(f.N, this.eye))/dot(f.N, r); return this.eye.map((v, i) => v+r[i]*t); } }
      return null;
    }
    plane(x, y, z) { const r = this.ray(x, y); if (Math.abs(r[2]) < .02) return null; const t = (z-this.eye[2])/r[2]; return t > 0 ? this.eye.map((v, i) => v+r[i]*t) : null; }
  }
  // ---------- 现场长什么样 ----------
  const WALL = 'rgba(226,242,237,.10)', EDGE = 'rgba(214,236,229,.42)', FLOOR = '#24605a', DARK = '#1c4f4a', FL = 'rgba(214,236,229,.16)', DOORW = 'rgba(226,242,237,.20)', DOORE = 'rgba(240,250,247,.8)';
  function scene(v, e, reach) {
    v.world = []; v.floor = []; v.pts = [];
    const add = (P, fill = WALL, line = EDGE, w) => { const N = normal(P); v.world.push({ P, N, d: dot(N, P[0]), fill, line, w }); v.pts.push(...P); };
    const fl = (a, b, c, d, z = 0, fill = FLOOR, line = FL) => { const P = [[a,b,z],[c,b,z],[c,d,z],[a,d,z]]; v.floor.push({ P, fill, line }); v.pts.push(...P); };
    const wl = (a, b, c, d, z0, z1, ...o) => add([[a,b,z0],[c,d,z0],[c,d,z1],[a,b,z1]], ...o);
    const box = (a, b, c, d, z0, z1, ...o) => { wl(a,b,c,b,z0,z1,...o); wl(c,b,c,d,z0,z1,...o); wl(c,d,a,d,z0,z1,...o); wl(a,d,a,b,z0,z1,...o); };
    const tiles = (a, b, c, d, fill) => { fl(a,b,c,d,0,fill); for (let x = Math.ceil(a/600)*600; x < c; x += 600) if (x > a) v.floor.push({ P: [[x,b,0],[x,d,0]], line: FL }); for (let y = Math.ceil(b/600)*600; y < d; y += 600) if (y > b) v.floor.push({ P: [[a,y,0],[c,y,0]], line: FL }); };
    if (e.mode === 0) {
      const o = -e.wt-Math.min(e.hall, reach+300), y0 = Math.min(-500, e.dl-600), y1 = Math.max(e.cw+500, e.dl+e.dw+600), H = Math.max(e.ch, e.dh+250);
      tiles(o,y0,-e.wt,y1,FLOOR); fl(-e.wt,e.dl,0,e.dl+e.dw,0,DARK); tiles(0,0,e.cd,e.cw,DARK);
      wl(0,0,e.cd,0,0,e.ch); wl(e.cd,0,e.cd,e.cw,0,e.ch); wl(e.cd,e.cw,0,e.cw,0,e.ch);
      box(-e.wt,y0,0,e.dl,0,H,DOORW,DOORE); box(-e.wt,e.dl+e.dw,0,y1,0,H,DOORW,DOORE); box(-e.wt,e.dl,0,e.dl+e.dw,e.dh,H,DOORW,DOORE);
      v.home = { iso: [.72,.5], top: [Math.PI/2,1.5], side: [0,.1] };
    } else if (e.mode === 1) {
      const n = Math.round(e.run/300), g = e.run/n, r = g*e.slope;
      for (let i = n-1; i >= 0; i--) { const y = e.ld+i*g; fl(0,y,e.fw,y+g,-(i+1)*r,DARK); v.floor.push({ P: [[0,y,-i*r],[e.fw,y,-i*r],[e.fw,y,-(i+1)*r],[0,y,-(i+1)*r]], fill: '#143f3b', line: FL }); }
      tiles(0,0,e.lw,e.ld,FLOOR);
      for (let i = n-1; i >= 0; i--) { const y = e.ld+i*g; fl(e.lw-e.fw,y,e.lw,y+g,(i+1)*r,DARK); v.floor.push({ P: [[e.lw-e.fw,y,i*r],[e.lw,y,i*r],[e.lw,y,(i+1)*r],[e.lw-e.fw,y,(i+1)*r]], fill: '#2d7069', line: FL }); }
      const h = e.run*e.slope, Y = e.ld+e.run; add([[0,0,0],[0,e.ld,0],[0,Y,-h],[0,Y,-h+e.cf],[0,e.ld,e.cf],[0,e.ld,e.cl],[0,0,e.cl]]); wl(0,0,e.lw,0,0,e.cl); add([[e.lw,0,0],[e.lw,e.ld,0],[e.lw,Y,h],[e.lw,Y,h+900],[e.lw,e.ld,e.cl],[e.lw,0,e.cl]]);
      for (const [x, s] of [[e.fw,-1],[e.lw-e.fw,1]]) add([[x,e.ld,0],[x,Y,s*h],[x,Y,s*h+1000],[x,e.ld,1000]], DOORW, DOORE);
      v.home = { iso: [Math.PI-1.12,.4], top: [Math.PI,1.5], side: [Math.PI,.08] };
    } else if (e.kind === 'corner') {
      const m = reach+300; tiles(0,-m,e.a,e.b,FLOOR); tiles(e.a,0,e.a+m,e.b,FLOOR);
      wl(0,-m,0,e.b,0,e.ch); wl(0,e.b,e.a+m,e.b,0,e.ch); wl(e.a,-m,e.a,0,0,e.ch,DOORW,DOORE); wl(e.a,0,e.a+m,0,0,e.ch,DOORW,DOORE);
      v.home = { iso: [.6,.85], top: [0,1.5], side: [0,.1] };
    } else {
      const m = reach+300, y0 = -e.wt-(e.D ? Math.min(e.D,m) : m), y1 = e.A ? Math.min(e.A,m) : m, x0 = e.hw ? -e.hl : -Math.min(m*.7,1700), x1 = e.hw ? e.hw-e.hl : e.dw+Math.min(m*.7,1700), a = -Math.min(m*.7,1700), b = e.dw-a, H = e.ch;
      tiles(a,y0,b,-e.wt,DARK); fl(0,-e.wt,e.dw,0,0,DARK); tiles(x0,0,x1,y1,FLOOR);
      if (e.D && e.D <= m) wl(a,y0,b,y0,0,H); if (e.A && e.A <= m) wl(x0,y1,x1,y1,0,H); if (e.hw) { wl(x0,0,x0,y1,0,H); wl(x1,0,x1,y1,0,H); }
      box(Math.min(a,x0),-e.wt,0,0,0,H,DOORW,DOORE); box(e.dw,-e.wt,Math.max(b,x1),0,0,H,DOORW,DOORE); box(0,-e.wt,e.dw,0,e.dh,H,DOORW,DOORE);
      v.home = { iso: [.55,.62], top: [0,1.5], side: [Math.PI/2,.1] };
    }
    const lo = [1e9,1e9,1e9], hi = [-1e9,-1e9,-1e9]; for (const p of v.pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i],p[i]); hi[i] = Math.max(hi[i],p[i]); } v.c = lo.map((q, i) => (q+hi[i])/2);
  }
  // ---------- 自己挪的时候，家具不出画面 ----------
  // 能挪的范围：现场的地面四周再放宽一点（要能碰到墙、看到变红），起步的位置总算在内。box 是家具占的 { lo, hi }
  const SPARE = 200;
  function room(pts, box) { return [0,1].map(i => [Math.min(box.lo[i], ...pts.map(p => p[i]-SPARE)), Math.max(box.hi[i], ...pts.map(p => p[i]+SPARE))]); }
  // 出去了要往回挪多少。比范围还大就摆正中
  function back(R, box) { return R.map(([a, b], i) => { const lo = box.lo[i], hi = box.hi[i]; return hi-lo >= b-a ? (a+b-lo-hi)/2 : lo < a ? a-lo : hi > b ? b-hi : 0; }); }
  root.View = View; root.Scene = { scene, hull, room, back };
})(typeof self !== 'undefined' ? self : globalThis);
