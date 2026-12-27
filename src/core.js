// 通用搬家计算器：几何和路径搜索。单位 mm、度。网页、后台线程和核对脚本共用这一份。
// 家具坐标：x 长、y 深、z 高，原点在外框中心。现场坐标：z 朝上。
(function (root) {
  const D = Math.PI / 180, F = 9000, CAP = 80;

  // ---------- 家具：若干凸块拼成 ----------
  function hull(p) {
    p = p.map(q => [Math.round(q[0]*1e4)/1e4, Math.round(q[1]*1e4)/1e4]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = ps => { const o = []; for (const q of ps) { while (o.length > 1) { const a = o[o.length-2], b = o[o.length-1]; if ((b[0]-a[0])*(q[1]-a[1]) - (b[1]-a[1])*(q[0]-a[0]) <= 1e-6) o.pop(); else break; } o.push(q); } o.pop(); return o; };
    const r = half(p).concat(half(p.slice().reverse())); return r.length > 2 ? r : p;
  }
  // 俯视轮廓（逆时针凸多边形）从 z0 拉高到 z1
  function prism(poly, z0, z1) {
    poly = hull(poly); const n = poly.length, v = [], E = [], fc = [];
    for (const z of [z0, z1]) for (const q of poly) v.push([q[0], q[1], z]);
    for (let i = 0; i < n; i++) { const j = (i+1)%n; E.push(i, j, i+n, j+n, i, i+n); fc.push([i, j, j+n, i+n]); }
    fc.push([...Array(n).keys()].reverse(), [...Array(n).keys()].map(i => i+n));
    return { v, E, fc };
  }
  const rect = (a, b, c, d) => [[a,b],[c,b],[c,d],[a,d]];
  function arcAngle(L, P, w) { // 弧形沙发：外弧弦长 L、总进深 P、座深 w，求半张角
    let lo = .05, hi = Math.PI/2; const dep = a => { const R = L/2/Math.sin(a); return R-(R-w)*Math.cos(a); };
    if (dep(hi) <= P) return hi; for (let i = 0; i < 50; i++) { const m = (lo+hi)/2; dep(m) < P ? lo = m : hi = m; } return lo;
  }
  function furniture(type, s) {
    const X = s.L/2, Y = (type === 'round' ? s.L : s.W)/2, Z = s.H/2, P = [];
    let sym = false;
    if (type === 'box') { P.push(prism(rect(-X,-Y,X,Y), -Z, Z)); sym = true; }
    if (type === 'round') { const c = []; for (let i = 0; i < 20; i++) { const a = i*18*D, r = X/Math.cos(9*D); c.push([Math.cos(a)*r, Math.sin(a)*r]); } P.push(prism(c, -Z, Z)); sym = true; }
    if (type === 'sofa') { // 靠背在 +y 一侧
      const aw = s.ah > s.sh ? s.aw : 0;
      P.push(prism(rect(-X,-Y,X,Y), -Z, -Z+s.sh), prism(rect(-X,Y-s.bd,X,Y), -Z+s.sh, Z));
      if (aw) for (const [a, b] of [[-X,-X+aw],[X-aw,X]]) P.push(prism(rect(a,-Y,b,Y-s.bd), -Z+s.sh, -Z+s.ah));
    }
    if (type === 'lsofa') { P.push(prism(rect(-X,Y-s.sd,X,Y), -Z, Z), prism(rect(-X,-Y,-X+s.cw,Y-s.sd), -Z, Z)); } // 贵妃位朝 -y 伸出
    if (type === 'curve') {
      const a = arcAngle(s.L, s.W, s.sd), R = s.L/2/Math.sin(a), r = Math.max(1, R-s.sd), n = 7, q = [];
      for (let i = 0; i <= n; i++) { const t = -a+2*a*i/n; q.push([Math.sin(t), Math.cos(t)]); }
      const k = 1/Math.cos(a/n), off = R-Y; // 外弧用外切折线，算大不算小
      for (let i = 0; i < n; i++) { const A = q[i], B = q[i+1], m = [(A[0]+B[0])/2, (A[1]+B[1])/2], ml = Math.hypot(...m), M = [m[0]/ml*R, m[1]/ml*R];
        P.push(prism([[A[0]*r*Math.cos(a/n), A[1]*r*Math.cos(a/n)-off], [B[0]*r*Math.cos(a/n), B[1]*r*Math.cos(a/n)-off], [B[0]*R, B[1]*R-off], [M[0]+(B[0]-A[0])/4*k, M[1]+(B[1]-A[1])/4*k-off], [M[0]-(B[0]-A[0])/4*k, M[1]-(B[1]-A[1])/4*k-off], [A[0]*R, A[1]*R-off]], -Z, Z)); }
      let y0 = 1e9, y1 = -1e9; for (const p of P) for (const v of p.v) { y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
      for (const p of P) for (const v of p.v) v[1] = (v[1]-(y0+y1)/2)*s.W/(y1-y0); // 外框和填的尺寸对齐
    }
    return body(P, sym);
  }
  function body(parts, sym) {
    const b = { parts, sym, n: 0, lo: [1e9,1e9,1e9], hi: [-1e9,-1e9,-1e9], pan: [], E: [], off: [] };
    for (const p of parts) { b.off.push(b.n); for (const q of p.v) for (let i = 0; i < 3; i++) { b.lo[i] = Math.min(b.lo[i], q[i]); b.hi[i] = Math.max(b.hi[i], q[i]); } for (const e of p.E) b.E.push(e+b.n); b.n += p.v.length; }
    // 把原点挪到外框正中
    const m = [0,1,2].map(i => (b.lo[i]+b.hi[i])/2); for (const p of parts) for (const q of p.v) for (let i = 0; i < 3; i++) q[i] -= m[i];
    b.size = [0,1,2].map(i => b.hi[i]-b.lo[i]); b.R = 0;
    for (const p of parts) for (const q of p.v) b.R = Math.max(b.R, Math.hypot(...q));
    // 三种“板面”坐标：k 是横着的厚度方向。u,v 在板面内，w 是厚度
    for (let k = 0; k < 3; k++) { const u = [], v = [], w = []; for (const p of parts) for (const q of p.v) { if (k === 1) { u.push(q[0]); v.push(q[2]); w.push(q[1]); } else if (k === 0) { u.push(q[1]); v.push(q[2]); w.push(-q[0]); } else { u.push(q[0]); v.push(q[1]); w.push(-q[2]); } } b.pan.push({ u, v, w }); }
    b.X = new Float64Array(b.n); b.Y = new Float64Array(b.n); b.Z = new Float64Array(b.n);
    return b;
  }
  // 姿态：phi 板面内转（一头抬高），rho 板面往后倒，psi 水平转向
  function rot(b, k, ph, rh, ps) {
    const cp = Math.cos(ph*D), sp = Math.sin(ph*D), cr = Math.cos(rh*D), sr = Math.sin(rh*D), cs = Math.cos(ps*D), ss = Math.sin(ps*D), { u, v, w } = b.pan[k];
    let mz = 1e9, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < b.n; i++) {
      const a = u[i]*cp-v[i]*sp, c = u[i]*sp+v[i]*cp, z = c*cr-w[i]*sr, h = w[i]*cr+c*sr, X = a*cs-h*ss, Y = a*ss+h*cs;
      b.X[i] = X; b.Y[i] = Y; b.Z[i] = z; if (z < mz) mz = z; if (z > z1) z1 = z; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
    for (let i = 0; i < b.n; i++) b.Z[i] -= mz;
    b.x0 = x0; b.x1 = x1; b.y0 = y0; b.y1 = y1; b.h = z1-mz; b.mz = mz;
  }
  function matrix(k, ph, rh, ps) { // 返回家具 x、y、z 轴在现场里的方向
    const cp = Math.cos(ph*D), sp = Math.sin(ph*D), cr = Math.cos(rh*D), sr = Math.sin(rh*D), cs = Math.cos(ps*D), ss = Math.sin(ps*D);
    const U = [cp*cs-sp*sr*ss, cp*ss+sp*sr*cs, sp*cr], V = [-sp*cs-cp*sr*ss, -sp*ss+cp*sr*cs, cp*cr], W = [-cr*ss, cr*cs, -sr], N = W.map(a => -a);
    return k === 1 ? [U, W, V] : k === 0 ? [N, U, V] : [U, V, N];
  }

  // ---------- 现场 ----------
  function lift(s) { return { mode: 0, cd: s.cd, cw: s.cw, ch: s.ch, dw: s.dw, dh: s.dh, dl: s.off == null ? (s.cw-s.dw)/2 : s.off, wt: s.wt || 150, hall: s.hall || 5000, hh: 2700 }; }
  // 楼梯：左边下段上来，在平台转 180 度，进右边上段。梯井当实墙
  function stairs(s) { const { fw, ld, lw, cl, cf } = s, run = 2700; return { mode: 1, fw, ld, lw, cl, cf, slope: s.rise/s.going, run, mid: lw/2, box: [0, lw, 0, ld+run], obs: [[-F,-F,0,F],[lw,-F,F,F],[-F,-F,F,0],[fw,ld,lw-fw,F]] }; }
  // 直角拐弯：从下面走上来（净宽 a），右转进另一条（净宽 b）
  function corner(s, reach) { const { a, b, ch } = s, m = reach+500; return { mode: 2, kind: 'corner', a, b, ch, box: [0, a+m, -m, b], obs: [[-F,-F,0,F],[-F,b,F,F],[a,-F,F,0]] }; }
  // 门：y<-wt 是门外，y>0 是门里。门外、门里都可以有正对的墙，门里也可以是窄过道
  function door(s, reach) {
    const { dw, dh, ch } = s, wt = s.wt || 200, m = reach+400, D0 = s.D > 0 ? s.D : 0, A = s.in === 'wall' ? s.A : 0, hw = s.in === 'hall' ? s.hw : 0, hl = hw ? (s.hl == null ? (hw-dw)/2 : s.hl) : 0;
    const O = [[-F,-wt,0,0],[dw,-wt,F,0]]; if (D0) O.push([-F,-F,F,-wt-D0]); if (A) O.push([-F,A,F,F]); if (hw) O.push([-F,0,-hl,F],[hw-hl,0,F,F]);
    return { mode: 2, kind: 'door', dw, dh, ch, wt, D: D0, A, hw, hl, box: [Math.min(dw/2-m, -200), Math.max(dw/2+m, dw+200), -wt-(D0 ? Math.min(D0,m) : m), A ? Math.min(A,m) : m], obs: O };
  }
  const env = (type, s, b) => type === 'lift' ? lift(s) : type === 'stairs' ? stairs(s) : type === 'corner' ? corner(s, 2*b.R) : door(s, 2*b.R);

  // ---------- 电梯：任意倾斜，落地搬 ----------
  let LO = 0, HI = 0;
  function liftFree(b, e, xc, c) { // 此姿态下左右位置的可行区间
    const w0 = -e.wt-c, w1 = c, tc = c > 0 ? c : 2*c, top = e.dh-tc, dl = e.dl+c, dr = e.dl+e.dw-c, X = b.X, Y = b.Y, Z = b.Z, E = b.E; let lo = -3000, hi = 6000;
    if (xc+b.x1 > e.cd-c || xc+b.x0 < -e.wt-e.hall+(e.hall < 4999 ? c : 0)) return false;
    for (let i = 0; i < b.n; i++) {
      const x = xc+X[i], y = Y[i], z = Z[i]; let l, h;
      if (x > w1) { if (z > e.ch-tc) return false; l = c-y; h = e.cw-c-y; }
      else if (x >= w0) { if (z > top) return false; l = dl-y; h = dr-y; }
      else { if (z > e.hh) return false; continue; }
      if (l > lo) lo = l; if (h < hi) hi = h;
    }
    if (lo > hi) return false;
    if (xc+b.x0 < w1) for (let k = 0; k < E.length; k += 2) {
      const i = E[k], j = E[k+1], xa = xc+X[i], xb = xc+X[j];
      for (let q = 0; q < 2; q++) { const p = q ? w1 : w0;
        if ((xa-p)*(xb-p) < 0) { const f = (p-xa)/(xb-xa), y = Y[i]+f*(Y[j]-Y[i]), z = Z[i]+f*(Z[j]-Z[i]); if (z > top) return false; if (dl-y > lo) lo = dl-y; if (dr-y < hi) hi = dr-y; } }
    }
    LO = lo; HI = hi; return lo <= hi;
  }
  class Vec { constructor(w, T = Float32Array) { this.w = w; this.T = T; this.a = new T(w*16384); this.n = 0; } grow() { const b = new this.T(this.a.length*2); b.set(this.a); this.a = b; } }
  // ph、rh：允许的角度清单；wrap 表示首尾相接。从轿厢里往外搜，找到就把路线倒过来
  function searchLift(b, k, e, c, ph, rh, pw, dt, dx, may) {
    const NA = Math.round(360/dt), NP = ph.length, NR = rh.length, X0 = -e.wt-Math.min(e.hall, 2*b.R+200), NX = Math.floor((e.cd-X0)/dx)+1, tc = c > 0 ? c : 2*c;
    const vis = new Uint8Array(Math.ceil(NA*NP*NR*NX/8)+1), q = new Vec(7), id = (x,p,r,s) => ((s*NR+r)*NP+p)*NX+x;
    const push = (x,p,r,s,o) => { if ((q.n+1)*7 > q.a.length) q.grow(); const a = q.a, i = q.n++*7; a[i] = x; a[i+1] = p; a[i+2] = r; a[i+3] = s; a[i+4] = LO; a[i+5] = HI; a[i+6] = o; };
    const ok = (p, r) => !may || may(k, ph[p], rh[r]);
    for (let r = 0; r < NR; r++) for (let p = 0; p < NP; p++) { if (!ok(p, r)) continue; rot(b, k, ph[p], rh[r], 0); if (b.h > e.ch-tc) continue;
      for (let s = 0; s < NA; s++) { rot(b, k, ph[p], rh[r], s*dt); if (b.x1-b.x0 > e.cd-2*c || b.y1-b.y0 > e.cw-2*c) continue;
        for (let x = Math.max(0, Math.ceil((c-b.x0-X0)/dx)); x < NX; x++) { const xc = X0+x*dx; if (xc+b.x1 > e.cd-c) break; if (liftFree(b, e, xc, c)) { const I = id(x,p,r,s); vis[I>>>3] |= 1<<(I&7); push(x,p,r,s,-1); } } } }
    const stat = q.n;
    for (let h = 0; h < q.n; h++) {
      const o = h*7, x = q.a[o], p = q.a[o+1], r = q.a[o+2], s = q.a[o+3], l0 = q.a[o+4], h0 = q.a[o+5];
      rot(b, k, ph[p], rh[r], s*dt);
      if (X0+x*dx+b.x1 < -e.wt-c) { const path = []; for (let i = h; i >= 0; i = q.a[i*7+6]) { const a = q.a, g = i*7; path.push([X0+a[g]*dx, 0, ph[a[g+1]], rh[a[g+2]], a[g+3]*dt, a[g+4], a[g+5]]); }
        const last = path.length-1; let y = Math.min(path[last][6], Math.max(path[last][5], e.dl+e.dw/2));
        for (let i = last; i >= 0; i--) { y = Math.min(path[i][6], Math.max(path[i][5], y)); path[i][1] = y; path[i].length = 5; }
        return { ok: true, stat, n: q.n, path: unwrap(path, [2,4], b.sym && NP > 1 && pw ? 180 : 360) }; }
      for (let m = 0; m < 8; m++) {
        let x2 = x, p2 = p, r2 = r, s2 = s; const g = m&1 ? 1 : -1;
        if (m < 2) x2 -= g; else if (m < 4) { s2 = (s+g+NA)%NA; } else if (m < 6) { if (NP < 2) continue; p2 = p+g; if (pw) p2 = (p2+NP)%NP; } else { if (NR < 2) continue; r2 += g; }
        if (x2 < 0 || x2 >= NX || p2 < 0 || p2 >= NP || r2 < 0 || r2 >= NR) continue;
        const I = id(x2,p2,r2,s2); if (vis[I>>>3] & 1<<(I&7) || m > 3 && !ok(p2, r2)) continue;
        rot(b, k, ph[p2], rh[r2], s2*dt);
        if (liftFree(b, e, X0+x2*dx, c) && Math.max(LO,l0) <= Math.min(HI,h0)) { vis[I>>>3] |= 1<<(I&7); push(x2,p2,r2,s2,h); }
      }
    }
    return { ok: false, stat, n: q.n };
  }
  // 严格判断：不管怎么转，这件能不能整个待在轿厢里。返回 true 表示证明了放不下
  function neverFits(b, e, nmax = 60000) {
    const st = [[b.sym ? 90 : 180, b.sym ? 90 : 180, 0, 90, 90, 90]]; let n = 0;
    while (st.length) {
      if (++n > nmax) return false; const [p, dp, r, dr, s, ds] = st.pop(), t = 2*b.R*(dp+dr+ds)*D;
      rot(b, 1, p, r, s); const ex = b.x1-b.x0, ey = b.y1-b.y0;
      if (ex <= e.cd && ey <= e.cw && b.h <= e.ch) return false;
      if (ex-t > e.cd || ey-t > e.cw || b.h-t > e.ch) continue;
      if (dp+dr+ds < 1.5) return false;
      if (dp >= dr && dp >= ds) st.push([p-dp/2,dp/2,r,dr,s,ds],[p+dp/2,dp/2,r,dr,s,ds]); else if (dr >= ds) st.push([p,dp,r-dr/2,dr/2,s,ds],[p,dp,r+dr/2,dr/2,s,ds]); else st.push([p,dp,r,dr,s-ds/2,ds/2],[p,dp,r,dr,s+ds/2,ds/2]);
    }
    return true;
  }

  // ---------- 楼梯、拐角、门：不往侧面倒，可以水平转向、一头抬高 ----------
  // 某个 phi 下的外形：每块的地面投影（凸多边形）和侧影的上下沿
  function shape(b, k, phi) {
    rot(b, k, phi, 0, 0); const P = [], u0 = b.x0, u1 = b.x1, cut = []; let T0 = 1e9, T1 = -1e9;
    b.parts.forEach((p, i) => { const o = b.off[i], m = p.v.length, a = [], q = []; for (let j = 0; j < m; j++) { a.push([b.X[o+j], b.Y[o+j]]); q.push([b.X[o+j], b.Z[o+j]]); T0 = Math.min(T0, b.Y[o+j]); T1 = Math.max(T1, b.Y[o+j]); } P.push(hull(a)); cut.push(hull(q)); });
    const us = []; for (const h of cut) for (const q of h) us.push(q[0]); const m = Math.ceil((u1-u0)/100); for (let j = 0; j <= m; j++) us.push(u0+(u1-u0)*j/m); us.sort((a, c) => a-c);
    const U = [], L = [], H = []; let last = -1e9;
    for (const u of us) { let lo = 1e9, hi = -1e9; for (const h of cut) for (let i = 0; i < h.length; i++) { const A = h[i], B = h[(i+1)%h.length]; if ((A[0]-u)*(B[0]-u) <= 1e-9) { if (Math.abs(A[0]-B[0]) < 1e-6) { lo = Math.min(lo,A[1],B[1]); hi = Math.max(hi,A[1],B[1]); } else { const f = Math.max(0, Math.min(1, (u-A[0])/(B[0]-A[0]))), z = A[1]+(B[1]-A[1])*f; if (z < lo) lo = z; if (z > hi) hi = z; } } }
      if (lo > 1e8) continue; if (u-last < 1) { const n = U.length-1; L[n] = Math.min(L[n], lo); H[n] = Math.max(H[n], hi); } else { U.push(u); L.push(lo); H.push(hi); last = u; } }
    return { P, U, L, H, T0, T1, h: b.h, mz: b.mz };
  }
  function turn(g, yaw) { // 再加上水平转向，得到只差平移的外形
    const C = Math.cos(yaw*D), S = Math.sin(yaw*D); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const Q = g.P.map(p => { const n = p.length, X = p.map(q => q[0]*C-q[1]*S), Y = p.map(q => q[0]*S+q[1]*C), nx = [], ny = [], d = []; let a = 1e9, c = -1e9, e = 1e9, f = -1e9;
      for (let i = 0; i < n; i++) { const j = (i+1)%n, l = Math.hypot(X[j]-X[i], Y[j]-Y[i]) || 1, u = (Y[j]-Y[i])/l, v = (X[i]-X[j])/l; nx.push(u); ny.push(v); d.push(u*X[i]+v*Y[i]); a = Math.min(a,X[i]); c = Math.max(c,X[i]); e = Math.min(e,Y[i]); f = Math.max(f,Y[i]); }
      x0 = Math.min(x0,a); x1 = Math.max(x1,c); y0 = Math.min(y0,e); y1 = Math.max(y1,f); return { n, nx: Float64Array.from(nx), ny: Float64Array.from(ny), d: Float64Array.from(d), x0: a, x1: c, y0: e, y1: f }; });
    return { g, C, S, Q, x0, x1, y0, y1 };
  }
  const interp = (U, A, u) => { let i = 1; while (i < U.length-1 && U[i] < u) i++; const f = Math.max(0, Math.min(1, (u-U[i-1])/((U[i]-U[i-1]) || 1))); return A[i-1]+(A[i]-A[i-1])*f; };
  let ZF = 0; // 楼梯上家具最低能放到的高度
  function gap(e, t, x, y, cut) { // 有正负的余量：正数是离最近的墙、门框、顶还有多少，负数是卡进去多少
    let m = CAP*2;
    for (const p of t.Q) { const a = x+p.x0, c = x+p.x1, l = y+p.y0, h = y+p.y1;
      for (const o of e.obs) { let g = Math.max(o[0]-c, a-o[2], o[1]-h, l-o[3]); if (g >= m) continue;
        for (let i = 0; i < p.n; i++) { const nx = p.nx[i], ny = p.ny[i], v = (nx > 0 ? o[0] : o[2])*nx+(ny > 0 ? o[1] : o[3])*ny-nx*x-ny*y-p.d[i]; if (v > g) g = v; }
        if (g < m) { m = g; if (m < cut) return -1e9; } } }
    const { U, L, H, T0, T1, h } = t.g, { C, S } = t;
    if (e.mode === 2) {
      let z = e.ch-h; if (e.kind === 'door' && y+t.y1 > -e.wt && y+t.y0 < 0) { // 门头：只看此刻在门洞里的那一段
        const w0 = Math.min(T0*C, T1*C), w1 = Math.max(T0*C, T1*C); let a = -e.wt-y-w1, c = -y-w0, top = -1;
        if (Math.abs(S) < 1e-6) { if (a < 0 && c > 0) top = h; } else { a /= S; c /= S; if (a > c) [a, c] = [c, a]; a = Math.max(a, U[0]); c = Math.min(c, U[U.length-1]); if (a <= c) { top = Math.max(interp(U,H,a), interp(U,H,c)); for (let i = 0; i < U.length; i++) if (U[i] > a && U[i] < c && H[i] > top) top = H[i]; } }
        if (top >= 0) z = Math.min(z, e.dh-top); }
      if (z < 0) z /= 2; return Math.min(m, z);
    }
    let lo = -1e9, hi = 1e9; const at = (X, Y, l, h2) => { let f, c; if (Y <= e.ld) { f = 0; c = e.cl; } else { const s = e.slope*(Y-e.ld); f = X < e.mid ? -s : s; c = f+e.cf; } if (f-l > lo) lo = f-l; if (c-h2 < hi) hi = c-h2; };
    const kink = Math.min(e.cl, e.cf), edge = (l, h2) => { if (-l > lo) lo = -l; if (kink-h2 < hi) hi = kink-h2; }; // 平台边线：踏步口和梯段顶的起点都在这里
    for (const w of [T0, T1]) { for (let i = 0; i < U.length; i++) at(x+U[i]*C-w*S, y+U[i]*S+w*C, L[i], H[i]); if (Math.abs(S) > 1e-3) { const u = (e.ld-y-w*C)/S; if (u > U[0] && u < U[U.length-1]) edge(interp(U,L,u), interp(U,H,u)); } }
    if (Math.abs(C) > 1e-3) for (let i = 0; i < U.length; i++) { const w = (e.ld-y-U[i]*S)/C; if (w > T0 && w < T1) edge(L[i], H[i]); }
    ZF = lo; let z = hi-lo; if (z < 0) z /= 2; return Math.min(m, z);
  }
  // 起点、终点
  const enter = (e, t, x, y) => e.mode === 1 ? y+t.y0 > e.ld && y+t.y0 < e.ld+300 && x+t.x1 < e.mid : e.kind === 'corner' ? y+t.y1 < 0 && y+t.y1 > -300 : y+t.y1 < -e.wt && y+t.y1 > -e.wt-300 && x > -500 && x < e.dw+500;
  const leave = (e, t, x, y) => e.mode === 1 ? y+t.y0 > e.ld && x+t.x0 > e.mid : e.kind === 'corner' ? x+t.x0 > e.a : y+t.y0 > 0;
  // 楼梯段上长边顺着坡度走；很方的东西哪边着地都行
  function lies(b, k, e, phi, yaw, end, up) {
    if (e.mode !== 1 || up) return true; const [L, B] = k === 1 ? [b.size[0],b.size[2]] : k === 0 ? [b.size[1],b.size[2]] : [b.size[0],b.size[1]];
    const tilt = (end ? 1 : -1)*Math.atan(e.slope)/D*Math.sin(yaw*D), dv = base => Math.abs((((phi-base-tilt)%180)+270)%180-90); if (Math.abs(Math.sin(yaw*D)) < .8) return false;
    return L > 1.25*B ? dv(0) <= 9 : B > 1.25*L ? dv(90) <= 9 : Math.min(dv(0),dv(90)) <= 9;
  }
  // 找最窄处最宽的走法：每次先走余量最大的格子
  function searchPlan(b, k, e, phis, wrap, dt, dx, cut, up) {
    const NP = phis.length, NT = Math.round(360/dt), [X0,X1,Y0,Y1] = e.box, NX = Math.floor((X1-X0)/dx)+1, NY = Math.floor((Y1-Y0)/dx)+1, tot = NX*NY*NT*NP;
    const G = phis.map(p => shape(b, k, p)), TT = new Array(NP*NT), tt = (p, t) => TT[p*NT+t] || (TT[p*NT+t] = turn(G[p], t*dt)), vis = new Uint8Array(Math.ceil(tot/8)+1);
    const Q = 4, NB = Math.ceil((CAP+200)/Q)+2, head = new Int32Array(NB).fill(-1), tail = new Int32Array(NB).fill(-1), q = new Vec(3, Float64Array); let top = -1; // 每格：编号、来路、同桶下一个
    const level = g => Math.max(0, Math.min(NB-1, Math.floor((Math.min(g,CAP)+200)/Q))), id = (i,j,t,p) => ((p*NT+t)*NY+j)*NX+i;
    const push = (I, from, l) => { if ((q.n+1)*3 > q.a.length) q.grow(); const n = q.n++, a = q.a; a[n*3] = I; a[n*3+1] = from; a[n*3+2] = -1; if (tail[l] >= 0) a[tail[l]*3+2] = n; else head[l] = n; tail[l] = n; if (l > top) top = l; vis[I>>>3] |= 1<<(I&7); };
    for (let p = 0; p < NP; p++) for (let t = 0; t < NT; t++) { if (!lies(b, k, e, phis[p], t*dt, 0, up)) continue; const s = tt(p,t);
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0+i*dx, y = Y0+j*dx; if (!enter(e, s, x, y)) continue; const g = gap(e, s, x, y, cut); if (g >= cut) push(id(i,j,t,p), -1, level(g)); } }
    const stat = q.n;
    while (top >= 0) {
      const h = head[top]; if (h < 0) { top--; continue; } head[top] = q.a[h*3+2]; if (head[top] < 0) tail[top] = -1;
      const l0 = top, I = q.a[h*3], i = I%NX, r = Math.floor(I/NX), j = r%NY, r2 = Math.floor(r/NY), t = r2%NT, p = Math.floor(r2/NT), x = X0+i*dx, y = Y0+j*dx;
      if (leave(e, tt(p,t), x, y) && lies(b, k, e, phis[p], t*dt, 1, up)) { const path = []; for (let n = h; n >= 0; n = q.a[n*3+1]) { const J = q.a[n*3], a = Math.floor(J/NX), c = Math.floor(a/NY); path.push([X0+J%NX*dx, Y0+a%NY*dx, c%NT*dt, phis[Math.floor(c/NT)]]); } return { ok: true, stat, n: q.n, c: l0*Q-200, path: unwrap(unwrap(path.reverse(), [2], 360), [3], wrap && b.sym ? 180 : 360) }; }
      for (let m = 0; m < 8; m++) {
        let i2 = i, j2 = j, t2 = t, p2 = p; const d = m&1 ? 1 : -1;
        if (m < 2) i2 += d; else if (m < 4) j2 -= d; else if (m < 6) t2 = (t+d+NT)%NT; else { if (NP < 2) continue; p2 = p+d; if (wrap) p2 = (p2+NP)%NP; }
        if (i2 < 0 || j2 < 0 || i2 >= NX || j2 >= NY || p2 < 0 || p2 >= NP) continue;
        const J = id(i2,j2,t2,p2); if (vis[J>>>3] & 1<<(J&7)) continue; vis[J>>>3] |= 1<<(J&7);
        const g = gap(e, tt(p2,t2), X0+i2*dx, Y0+j2*dx, cut); if (g >= cut) push(J, h, Math.min(l0, level(g)));
      }
    }
    return { ok: false, stat, n: q.n };
  }

  // ---------- 核验、抄近路、细调 ----------
  function unwrap(path, ks, per = 360) { for (let i = 1; i < path.length; i++) for (const k of ks) path[i][k] -= Math.round((path[i][k]-path[i-1][k])/per)*per; return path; }
  function meter(b, k, e) { // 给出任意姿态的余量，路线核验都用它，不用网格
    if (e.mode === 0) return (q, top = CAP*2) => { rot(b, k, q[2], q[3], q[4]); const ok = c => liftFree(b, e, q[0], c) && q[1] >= LO-1e-6 && q[1] <= HI+1e-6; let a = -70, h = Math.min(CAP*2, top); if (ok(h)) return h; if (!ok(a)) return a; for (let i = 0; i < 9; i++) { const m = (a+h)/2; ok(m) ? a = m : h = m; } return a; };
    const cache = new Map(); return q => { const w = Math.round(q[3]*4), g = cache.get(w) || (cache.set(w, shape(b, k, w/4)), cache.get(w)); return gap(e, turn(g, q[2]), q[0], q[1], -1e9); };
  }
  const mix = (a, b, f) => a.map((v, i) => v+(b[i]-v)*f);
  const span = (a, b) => { let s = Math.hypot(a[0]-b[0], a[1]-b[1]); for (let i = 2; i < a.length; i++) s += Math.abs(a[i]-b[i])*12; return s; };
  function seg(mt, a, b, step, stop = -1e9) { const n = Math.ceil(span(a,b)/step); let m = 1e9; for (let i = 0; i <= n; i++) { const g = mt(mix(a, b, n ? i/n : 0), m); if (g < m) { m = g; if (m < stop) return m; } } return m; }
  const least = (mt, path, step = 8) => { let m = 1e9; for (let i = 0; i+1 < path.length; i++) m = Math.min(m, seg(mt, path[i], path[i+1], step)); return m; };
  // 电梯的起点和终点要整个在门外、整个在轿厢里，不能靠卡在门洞里多占几毫米。终点停在轿厢前后正中，
  // 起点停在门外正中（门外很深就离门近一点），这样离墙的余量就是前后每边的余量
  const settle = (b, k, e, q, end) => { rot(b, k, q[2], q[3], q[4]); return [end ? (e.cd-b.x0-b.x1)/2 : -e.wt-b.x1-Math.min(CAP, (e.hall-b.x1+b.x0)/2), ...q.slice(1)]; };
  function refine(b, k, e, path, c, ms, up, may) {
    const mt = meter(b, k, e); let s = 7; const rnd = () => (s = (s*16807)%2147483647)/2147483647; path = path.slice(); if (e.mode === 0) path = [settle(b, k, e, path[0], false), ...path, settle(b, k, e, path[path.length-1], true)]; const t1 = Date.now();
    for (let n = 0; n < 500 && path.length > 2 && Date.now()-t1 < ms*.5; n++) { let i = Math.floor(rnd()*path.length), j = Math.floor(rnd()*path.length); if (i > j) [i,j] = [j,i]; if (j-i < 2) continue; if (seg(mt, path[i], path[j], 25, c-4) >= c-4) path.splice(i+1, j-i-1); }
    const p = path.map(q => q.slice()), n = p.length, sg = []; for (let i = 0; i+1 < n; i++) sg.push(seg(mt, p[i], p[i+1], 14));
    const can = (q, j) => {
      if (e.mode === 0) return !may || may(k, q[2], q[3]); if (may && !may(k, q[3], 0)) return false; if (j > 0 && j < n-1) return true;
      const t = turn(shape(b, k, q[3]), q[2]); if (!lies(b, k, e, q[3], q[2], j ? 1 : 0, up)) return false; return j ? leave(e, t, q[0], q[1]) : enter(e, t, q[0], q[1]);
    };
    const t0 = Date.now(), fix = e.mode && path.every(q => q[3] === path[0][3]);
    while (Date.now()-t0 < ms && Math.min(...sg) < CAP) {
      const m = Math.min(...sg), at = sg.indexOf(m); let j = at+(rnd() > .5 ? 1 : 0); if (rnd() > .8) j = Math.floor(rnd()*n);
      const w = [1,.3,.08][Math.floor(rnd()*3)]; let q = p[j].map((v, i) => fix && i === 3 ? v : v+(rnd()-.5)*w*(i < 2 ? 160 : 14)); if (!can(q, j)) continue; if (e.mode === 0 && (!j || j === n-1)) q = settle(b, k, e, q, j > 0);
      const o = Math.min(j ? sg[j-1] : 999, j < n-1 ? sg[j] : 999), lim = Math.min(o, m+15)-10, a = j ? seg(mt, p[j-1], q, 14, lim) : 999, z = j < n-1 && a >= lim ? seg(mt, q, p[j+1], 14, lim) : a < lim ? -1e9 : 999, v = Math.min(a, z);
      if (v > o || v > m+15 && v >= o-10 && rnd() > .3) { p[j] = q; if (j) sg[j-1] = a; if (j < n-1) sg[j] = z; }
    }
    return { c: Math.min(CAP, Math.floor(least(mt, p, 6))), path: p };
  }

  // ---------- 一关一关判断 ----------
  const range = (a, b, d) => { const o = []; for (let v = a; v < b-1e-6; v += d) o.push(v); return o; };
  const upAxis = (k, ph, rh) => matrix(k, ph, rh, 0)[2][2];
  // opt: up 必须立着搬；ms 细调时间；tell(文字, 当前最好)
  function solve(type, s, b, opt = {}) {
    const e = env(type, s, b), up = !!opt.up, may = up ? (k, p, r) => upAxis(k, p, r) > .7 : null, ms = opt.ms || 700, fine = opt.fine || 1, tell = opt.tell || (() => {}), LOW = type === 'lift' ? -60 : -120;
    const thin = Math.min(...b.size), wide = [...b.size].sort((x, y) => y-x); let proof = '';
    const hole = type === 'lift' || type === 'door' ? [e.dw, e.dh] : type === 'stairs' ? [e.fw, e.cf] : [Math.min(e.a, e.b), e.ch];
    if (inball(b) > Math.min(...hole)) proof = type === 'stairs' ? '最薄的地方也比梯段净宽大' : type === 'corner' ? '最薄的地方也比走廊窄边大' : '最薄的地方也比门洞的短边大';
    if (proof) return { c: null, proof };
    let best = null; const good = 55, keep = (r, k, pen, c) => { const f = refine(b, k, e, r.path, c, ms, up, may), v = Math.min(f.c, good+5)-pen; if (!best || v > best.v) best = { v, k, c: f.c, path: f.path }; };
    if (type === 'lift') {
      const lev = [70, 50, 35, 22, 12, 4, -4, -14, -30, LOW];
      const climb = (run, pen) => { // 在比目前最好更宽的几档里二分
        let L = lev.filter(c => !best || c-pen > best.v+4), hit = null, lo = 0, hi = L.length-1; if (!L.length) return; let a = run(L[hi]); if (!a.ok) return; hit = [a, L[hi]]; hi--;
        while (lo <= hi) { const m = (lo+hi)>>1; a = run(L[m]); if (a.ok) { hit = [a, L[m]]; hi = m-1; } else lo = m+1; } keep(hit[0], hit[0].k, pen, hit[1]); };
      const st = up ? [[1,0]] : [[1,0],[0,90],[1,90]].concat(b.sym ? [] : [[1,180],[0,270],[1,270]]);
      tell('先试不倾斜的放法'); st.forEach(([k, p], i) => { if (!best || best.v < good) climb(c => ({ ...searchLift(b, k, e, c, [p], [0], 0, 3, 15), k }), [0,4,8,8,8,10][i]); });
      if (!best || best.v < 35) { tell('再试一头抬高、靠着斜放'); const all = range(0, b.sym ? 180 : 360, 5), lean = range(-90, 91, 5), ks = [0,1,2].sort((x, y) => b.size[[0,1,2][x]]-b.size[y]);
        for (const k of ks) climb(c => ({ ...searchLift(b, k, e, c, all, [0], 1, 4, 20, may), k }), 6);
        for (const k of ks) for (const p of b.sym ? [0,90] : [0,90,180,270]) climb(c => ({ ...searchLift(b, k, e, c, [p], lean, 0, 4, 20, may), k }), 8); }
      if (!best && neverFits(b, e)) return { c: null, proof: '怎么转都放不进轿厢' };
      if (!best || best.v < 22) { tell('最后试各种斜着转的走法，这一步最慢'); const k = b.size.indexOf(thin); climb(c => ({ ...searchLift(b, k, e, c, range(0, b.sym ? 180 : 360, 6), range(-90, 91, 6), 1, 6, 30, may), k }), 10); }
      if (best && best.c > -26 && best.c < 20) { tell('差一点，再细算一遍'); const k = b.size.indexOf(thin), at = [best.c+22, best.c+14, best.c+7, best.c+3].filter(c => c < 45);
        for (const c of at) { const r = searchLift(b, k, e, c, range(0, b.sym ? 180 : 360, 3), range(-90, 91, 3), 1, 3, 15, may); if (r.ok) { keep(r, k, 10, c); break; } } }
    } else {
      const cut = p => best ? Math.max(LOW, best.v+p+3) : LOW;
      const pass = fine => {
      if (type !== 'stairs') {
        const st = up ? [[1,0]] : [[1,0],[0,90],[1,90]].concat(b.sym ? [] : [[1,180],[0,270],[1,270]]);
        if (fine < 1.5) tell('先试不倾斜的放法'); st.forEach(([k, p], i) => { if (best && best.v >= good) return; const pen = [0,4,10,8,8,12][i], r = searchPlan(b, k, e, [p], false, 3/fine, 30/fine, cut(pen), up); if (r.ok) keep(r, k, pen, r.c); });
      }
      if (!best || best.v < (type === 'stairs' ? 99 : 35)) { if (fine < 1.5) tell(type === 'stairs' ? '试各种转身和抬高的走法' : '再试一头抬高的走法');
        const ks = [1,2,0].filter(k => (up ? k !== 2 : true) && b.size[[0,1,2][k]] < (type === 'stairs' ? e.fw+60 : 1e9)); if (type === 'stairs' && !up) ks.sort((x, y) => b.size[x]-b.size[y]);
        const all = up ? range(-40, 41, 10/fine) : range(0, b.sym ? 180 : 360, 10/fine);
        for (const [i, k] of ks.entries()) { if (best && best.v >= good) break; const pen = type === 'stairs' ? i*5 : 8, r = searchPlan(b, k, e, all, !up, 6/fine, 50/fine, cut(pen), up); if (r.ok) keep(r, k, pen, r.c); } }
      };
      pass(fine); if (best && best.c > -60 && best.c < 25 && fine < 1.5) { tell('差一点，换更细的格子再算一遍'); pass(1.6); }
    }
    return best ? { c: best.c, k: best.k, path: best.path } : { c: null, proof: '' };
  }
  // 装得进家具的最大球的直径（保守取每个凸块最薄的方向）
  const inball = b => Math.max(...b.parts.map(p => { let m = 1e9; for (const f of p.fc) { const A = p.v[f[0]], B = p.v[f[1]], C = p.v[f[2]], u = B.map((v, i) => v-A[i]), w = C.map((v, i) => v-A[i]), n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]], l = Math.hypot(...n), c = [0,1,2].map(i => p.v.reduce((s, q) => s+q[i], 0)/p.v.length); m = Math.min(m, 2*Math.abs(n.reduce((s, v, i) => s+v/l*(c[i]-A[i]), 0))); } return m; }));

  // 姿态换成现场里的位置和朝向
  function pose(b, k, e, q) {
    if (e.mode === 0) { rot(b, k, q[2], q[3], q[4]); return { p: [q[0], q[1], -b.mz], M: matrix(k, q[2], q[3], q[4]) }; }
    const g = shape(b, k, q[3]); let z = 0; if (e.mode === 1) { ZF = 0; gap(e, turn(g, q[2]), q[0], q[1], -1e9); z = ZF; } return { p: [q[0], q[1], z-g.mz], M: matrix(k, q[3], 0, q[2]) };
  }
  const place = (b, f) => b.parts.map(p => p.v.map(v => [0,1,2].map(i => f.p[i]+f.M[0][i]*v[0]+f.M[1][i]*v[1]+f.M[2][i]*v[2])));
  function dense(path, n) { const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i-1]+span(path[i-1], path[i])); const o = []; let k = 0; for (let i = 0; i < n; i++) { const t = L[L.length-1]*i/(n-1); while (k < L.length-2 && L[k+1] < t) k++; o.push(mix(path[k], path[k+1] || path[k], (t-L[k])/((L[k+1]-L[k]) || 1))); } return o; }

  root.Core = { CAP, furniture, body, prism, env, solve, meter, pose, place, dense, mix, least, neverFits, inball, matrix, searchLift, searchPlan };
})(typeof self !== 'undefined' ? self : globalThis);
