// Mannequins, garments, the NM ring and the bag. Units are metres.
// The body comes from js/people.js. Garments are cloth surfaces laid over it; cut lines are painted on a
// mask in (angle, height), where angle 0 is the front, positive is the viewer's right, and +-PI is the back.
window.Clothes = (() => {
  const T = THREE, PI = Math.PI, A = Math.abs, Q = matchMedia('(pointer:coarse)').matches ? .72 : 1;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const S = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t, bell = (x, s) => Math.exp(-(x * x) / (2 * s * s));

  // ---------- noise, for creases and fabric ----------
  const H = new Float32Array(4096); { let s = 12345; for (let i = 0; i < 4096; i++) { s = (s * 16807) % 2147483647; H[i] = s / 2147483647; } }
  const hash = (x, y, z) => H[(x * 73 + y * 179 + z * 283) & 4095];
  function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const l = (a, b, t) => a + (b - a) * t; return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w); }
  const ridge = (x, y, z) => { const n = 1 - A(2 * noise(x, y, z) - 1); return n * n * n; };
  // soft creases: k is how stretched they are down the body, tilt slants them
  const crease = (a, y, f, k, seed, tilt = 0) => { const t = a + tilt * y; return ridge(Math.cos(t) * f + seed, y * f * k, Math.sin(t) * f) * .7 + ridge(Math.cos(t) * f * 2.1, y * f * k * 2 + seed, Math.sin(t) * f * 2.1) * .3; };

  // ---------- geometry helpers ----------
  function build(pos, uv, idx, nor, col) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
    g.setAttribute('color', col ? new T.Float32BufferAttribute(col, 3) : new T.BufferAttribute(new Float32Array(pos.length).fill(1), 3)); return g;
  }
  function merge(list) {
    const pos = [], nor = [], uv = [], idx = [], col = [];
    for (const g of list) { const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); col.push(c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i); }
    return build(pos, uv, idx, nor, col);
  }
  // rows x (cols+1) grid of points, closed around; smooths the seam and darkens the insides of folds
  function grid(rows, cols, at, su = 1, sv = 1) {
    const pos = [], uv = [], idx = [], w = cols + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const p = at(i / cols, j / rows); pos.push(p.x, p.y, p.z); uv.push(i / cols * su, j / rows * sv); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = build(pos, uv, idx), n = g.attributes.normal, c = g.attributes.color;
    for (let j = 0; j <= rows; j++) { const a = j * w, b = a + cols, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
    const R = 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const o = j * w + i; let L = 0; for (const [q, e] of [[R, 0], [-R, 0], [0, R], [0, -R]]) { const k = Math.min(rows, Math.max(0, j + e)) * w + (i + q + cols) % cols; for (let t = 0; t < 3; t++) L += (pos[k * 3 + t] - pos[o * 3 + t]) * n.array[o * 3 + t]; } const v = Math.max(.64, Math.min(1.05, 1 - L * 34)); c.setXYZ(o, v, v, v); }
    return g;
  }
  // tube through points with a radius at each point
  function tube(pts, rad, o = {}) {
    const c = new T.CatmullRomCurve3(pts), rows = Math.round((o.rows || 36) * (o.q || 1)), cols = o.cols || 16, k = pts.length - 1, f = [], up = o.up || V(0, 0, 1);
    for (let j = 0; j <= rows; j++) { const t = j / rows, tan = c.getTangent(t), s = V().crossVectors(up, tan).normalize(), q = V().crossVectors(tan, s).normalize(), i = Math.min(k - 1, Math.floor(t * k)), e = t * k - i, m = e * e * (3 - 2 * e); f.push([c.getPoint(t), s, q, rad[i] + (rad[i + 1] - rad[i]) * m]); }
    return grid(rows, cols, (u, v) => { const [p, s, q, r0] = f[Math.round(v * rows)], a = u * PI * 2, r = r0 * (o.puff ? o.puff(v, a) : 1) + (o.add ? o.add(v, a) : 0); return V().copy(p).addScaledVector(s, Math.cos(a) * r).addScaledVector(q, Math.sin(a) * r * (o.flat || 1)); }, o.su || 1, o.sv || 1);
  }

  // ---------- body ----------
  const BD = BODY_DATA, raw = (b, Ty) => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); return new Ty(u.buffer); }, scaled = (b, k) => Float32Array.from(raw(b, Int16Array), v => v / k);
  // the body is stored as a coarse net of four-sided patches; one round of smoothing gives the close-up version
  const cage = { q: raw(BD.q, Uint16Array), u: raw(BD.uq, Uint16Array) }, shade = (a, k) => Math.pow(a, k);
  function split(q, n) { const m = new Map(), e = new Uint32Array(q.length), ends = [], cnt = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[i % 4 === 3 ? i - 3 : i + 1], k = a < b ? a * 65536 + b : b * 65536 + a; let x = m.get(k); if (x === undefined) { m.set(k, x = cnt.length); cnt.push(0); ends.push(a, b); } cnt[x]++; e[i] = x; }
    const ne = cnt.length, out = new Uint32Array(q.length * 4); for (let i = 0, o = 0; i < q.length; i++) { out[o++] = q[i]; out[o++] = n + e[i]; out[o++] = n + ne + (i >> 2); out[o++] = n + e[i % 4 ? i - 1 : i + 3]; } return { q: out, e, ends, cnt, ne, n }; }
  const soft = (s, q, P, K, smooth) => { const { n, ne, e, ends, cnt } = s, nf = q.length / 4, O = new Float32Array((n + ne + nf) * K); O.set(P);
    for (let f = 0; f < nf; f++) for (let k = 0; k < K; k++) O[(n + ne + f) * K + k] = (P[q[f * 4] * K + k] + P[q[f * 4 + 1] * K + k] + P[q[f * 4 + 2] * K + k] + P[q[f * 4 + 3] * K + k]) / 4;
    const mid = new Float32Array(ne * K); for (let i = 0; i < ne; i++) for (let k = 0; k < K; k++) O[(n + i) * K + k] = mid[i * K + k] = (P[ends[i * 2] * K + k] + P[ends[i * 2 + 1] * K + k]) / 2; if (!smooth) return O;
    const ef = new Float32Array(ne * K), fp = new Float32Array(n * K), fn = new Uint8Array(n), mp = new Float32Array(n * K), val = new Uint8Array(n), edge = new Uint8Array(n);
    for (let i = 0; i < q.length; i++) { fn[q[i]]++; for (let k = 0; k < K; k++) { const c = O[(n + ne + (i >> 2)) * K + k]; ef[e[i] * K + k] += c; fp[q[i] * K + k] += c; } }
    for (let i = 0; i < ne; i++) { const a = ends[i * 2], b = ends[i * 2 + 1]; val[a]++; val[b]++; if (cnt[i] !== 2) edge[a] = edge[b] = 1; for (let k = 0; k < K; k++) { mp[a * K + k] += mid[i * K + k]; mp[b * K + k] += mid[i * K + k]; if (cnt[i] === 2) O[(n + i) * K + k] = (mid[i * K + k] * 2 + ef[i * K + k]) / 4; } }
    for (let i = 0; i < n; i++) if (val[i] && !edge[i]) for (let k = 0; k < K; k++) O[i * K + k] = (fp[i * K + k] / fn[i] + 2 * mp[i * K + k] / val[i] + (val[i] - 3) * P[i * K + k]) / val[i]; return O; };
  const face = (q, P) => { const N = new Float32Array(P.length); for (let i = 0; i < q.length; i += 4) { const [a, b, c, d] = [q[i] * 3, q[i + 1] * 3, q[i + 2] * 3, q[i + 3] * 3], x = P[c] - P[a], y = P[c + 1] - P[a + 1], z = P[c + 2] - P[a + 2], X = P[d] - P[b], Y = P[d + 1] - P[b + 1], Z = P[d + 2] - P[b + 2], l = y * Z - z * Y, m = z * X - x * Z, n = x * Y - y * X; for (const k of [a, b, c, d]) { N[k] += l; N[k + 1] += m; N[k + 2] += n; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; };
  const weld = (q, u) => { const m = new Map(), vi = [], ui = [], I = new Uint32Array(q.length * 1.5), g = i => { const k = q[i] * 131072 + u[i]; let x = m.get(k); if (x === undefined) { m.set(k, x = vi.length); vi.push(q[i]); ui.push(u[i]); } return x; }; for (let i = 0, o = 0; i < q.length; i += 4) { const a = g(i), b = g(i + 1), c = g(i + 2), d = g(i + 3); I[o++] = a; I[o++] = b; I[o++] = c; I[o++] = a; I[o++] = c; I[o++] = d; } return { vi, ui, I }; };
  const P0 = BD.p.map(b => scaled(b, 16000)), UV0 = Float32Array.from(raw(BD.uv, Uint16Array), v => v / 32000), AO0 = Float32Array.from(raw(BD.ao, Uint8Array), v => v / 255), W0 = Float32Array.from(raw(BD.w, Uint8Array)), sp = split(cage.q, W0.length), su = split(cage.u, UV0.length / 2), WL = { lo: weld(cage.q, cage.u), hi: weld(sp.q, su.q) }, U1 = soft(su, cage.u, UV0, 2), A1 = soft(sp, cage.q, AO0, 1), W1 = soft(sp, cage.q, W0, 1);
  const memo = {}, once = (k, f) => memo[k] || (memo[k] = f());
  const bodyOf = (lod, h) => once('d' + lod + h, () => { const hi = lod === 'hi', smooth = soft(sp, cage.q, P0[h], 3, true), P = hi ? smooth : smooth.slice(0, P0[h].length), Nn = face(hi ? sp.q : cage.q, P), { vi, ui, I } = WL[lod], n = vi.length, d = { n, I, p: new Float32Array(n * 3), N: new Float32Array(n * 3), C: new Float32Array(n * 3), uv: new Float32Array(n * 2), w: new Uint8Array(n) }, U = hi ? U1 : UV0, Ao = hi ? A1 : AO0, Wt = hi ? W1 : W0;
    for (let i = 0; i < n; i++) { const v = vi[i], a = Math.min(1, Ao[v] * 1.12); for (let k = 0; k < 3; k++) { d.p[i * 3 + k] = P[v * 3 + k]; d.N[i * 3 + k] = Nn[v * 3 + k]; } d.C[i * 3] = shade(a, .45); d.C[i * 3 + 1] = shade(a, .72); d.C[i * 3 + 2] = shade(a, .82); d.uv[i * 2] = U[ui[i] * 2]; d.uv[i * 2 + 1] = U[ui[i] * 2 + 1]; d.w[i] = Wt[v]; } return d; });
  const D = { get hi() { return bodyOf('hi', 0); }, get lo() { return bodyOf('lo', 0); } };
  // hair, brows, lashes and eyes, already fitted to each of the four heads
  const extra = (part, h) => once('x' + h + (part.id || (part.id = Math.random())), () => { const p = scaled(part.p[h], 16000), i = raw(part.i, Uint16Array), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(scaled(part.uv, 8192), 2)); g.setIndex(new T.BufferAttribute(i, 1)); g.computeVertexNormals();
    const at = new Map(), n = g.attributes.normal; for (let k = 0; k < p.length / 3; k++) { const q = [0, 1, 2].map(c => Math.round(p[k * 3 + c] * 8000)).join(); const v = at.get(q) || [0, 0, 0, []]; v[0] += n.getX(k); v[1] += n.getY(k); v[2] += n.getZ(k); v[3].push(k); at.set(q, v); } for (const v of at.values()) { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[3].forEach(k => n.setXYZ(k, v[0] / l, v[1] / l, v[2] / l)); } return g; });
  const fitT = raw(BD.fit, Uint16Array);
  const FIT = (phi, y, tab = fitT) => { let a = (phi / (2 * PI) % 1 + 1) % 1 * 96, b = Math.min(89.999, Math.max(0, (y - .765) / .0095)); const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, g = (q, r) => tab[r * 96 + q % 96] / 1e5; return mix(mix(g(i, j), g(i + 1, j), u), mix(g(i, j + 1), g(i + 1, j + 1), u), v); };

  // cloth spans hollows instead of sinking into them
  const hullT = new Uint16Array(fitT.length); { const st = 2 * PI / 96, G = [2, 4, 6, 8, 10];
    for (let j = 0; j < 91; j++) for (let i = 0; i < 96; i++) { const at = k => fitT[j * 96 + (i + k + 96) % 96]; let r = at(0); for (const a of G) for (const b of G) { const p = at(-a), q = at(b); r = Math.max(r, p * q * Math.sin((a + b) * st) / (p * Math.sin(a * st) + q * Math.sin(b * st))); } hullT[j * 96 + i] = r; } }
  const SPAN = (f, y) => FIT(f, y, hullT);
  // looser cloth hangs from the bust and the hips rather than following the skin back in
  const hangT = Uint16Array.from(hullT); for (let j = 57; j >= 0; j--) for (let i = 0; i < 96; i++) hangT[j * 96 + i] = Math.max(hangT[j * 96 + i], hangT[(j + 1) * 96 + i] - 230); for (let r = 0; r < 3; r++) { const c = hangT.slice(); for (let j = 0; j < 91; j++) for (let i = 0; i < 96; i++) { let m = 0; for (let k = -3; k < 4; k++) m += c[j * 96 + (i + k + 96) % 96]; hangT[j * 96 + i] = Math.max(hullT[j * 96 + i], m / 7); } }
  const HANG = (f, y) => FIT(f, y, hangT);

  const SW = V(...BD.sh); // where the arm swings from
  const swing = (p, side, k, out) => { if (!k || !out) return p; const x = p.x * side - SW.x, y = p.y - SW.y, c = Math.cos(out * k), s = Math.sin(out * k); p.x = side * (SW.x + x * c - y * s); p.y = SW.y + x * s + y * c; return p; };
  // the stance: weight on one hip, a soft knee, shoulders and head turned a little. Body and clothes share it.
  const POSE = [{ s: 1, h: .22, n: .05 }, { s: -1, h: -.30, n: -.04 }, { s: 1, h: -.16, n: .03 }, { s: -1, h: .10, n: .07 }];
  function warp(p, o) {
    const s = o.s, x = p.x, y = p.y; p.x += s * .020 * bell(y - .95, .30); p.y += s * x * (.075 * bell(y - .93, .13) - .060 * bell(y - 1.40, .12)); p.z += .042 * bell(y - .47, .16) * S(.03, -.05, x * s) - .012 * bell(y - .95, .2);
    const t = o.h * S(1.52, 1.66, y); if (t) { const c = Math.cos(t), q = Math.sin(t), X = p.x, Z = p.z + .01; p.x = X * c + Z * q; p.z = -X * q + Z * c - .01 + o.n * Math.max(0, y - 1.6); } return p;
  }
  function posed(g, pose) { const o = POSE[pose], p = g.attributes.position, n = g.attributes.normal, v = V(), h = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const y = v.y; warp(v, o); p.setXYZ(i, v.x, v.y, v.z); const t = o.h * S(1.52, 1.66, y); if (t) { h.fromBufferAttribute(n, i).applyAxisAngle(V(0, 1, 0), t); n.setXYZ(i, h.x, h.y, h.z); } } g.computeBoundingSphere(); return g; }
  function flesh(d, out, pose) {
    const pos = new Float32Array(d.p), nor = new Float32Array(d.N), v = V(), z = V(0, 0, 1);
    for (let i = 0; i < d.n; i++) if (d.w[i]) { const k = d.w[i] / 255, s = Math.sign(d.p[i * 3]); v.fromArray(pos, i * 3); swing(v, s, k, out).toArray(pos, i * 3); v.fromArray(nor, i * 3).applyAxisAngle(z, s * out * k).toArray(nor, i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(d.C, 3)); g.setAttribute('uv', new T.BufferAttribute(d.uv, 2)); g.setIndex(new T.BufferAttribute(d.I, 1)); return posed(g, pose);
  }
  // trs: under loose trousers the legs are left out, so skin can never show through
  const bodyG = (lod, h, out, pose, trs) => once(`b${lod}${h}${out}${pose}${trs}`, () => { const d = bodyOf(lod, h), g = flesh(d, out, pose); if (trs) { const hid = i => d.w[i] < 8 && d.p[i * 3 + 1] > .2 && d.p[i * 3 + 1] < .97, k = []; for (let t = 0; t < d.I.length; t += 3) if (!(hid(d.I[t]) && hid(d.I[t + 1]) && hid(d.I[t + 2]))) k.push(d.I[t], d.I[t + 1], d.I[t + 2]); g.setIndex(k); } return g; });
  const partG = (id, part, h, pose) => once(`e${id}${h}${pose}`, () => posed(id === 'afro' ? afro(h) : extra(part, h).clone(), pose));
  function afro(h) {
    const e = scaled(BD.parts.eyes.p[h], 16000); let ey = 0, ez = 0; for (let i = 0; i < e.length; i += 3) { ey += e[i + 1]; ez += e[i + 2]; } ey /= e.length / 3; ez /= e.length / 3;
    const cy = ey + .050, cz = ez - .083, P = [], N = [], U = [], I = [], q = V(), n = V(), a = V(), b = V(), rnd = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); }, face = (x, y, z) => { const X = x / .083, Y = (y - (ey - .032)) / .092, Z = (z - (ez + .03)) / .075; return X * X + Y * Y + Z * Z < 1 || (y < ey - .045 && z > cz - .02) || y < ey - .105; };
    const K = 5200; for (let i = 0; i < K; i++) { const u = 1 - 2 * (i + .5) / K, r = Math.sqrt(1 - u * u), t = i * 2.39996, lay = .70 + .30 * Math.pow(rnd(i), .45); n.set(r * Math.cos(t), u, r * Math.sin(t)); q.set(n.x * .137 * lay, cy + n.y * .128 * lay, cz + n.z * .138 * lay); if (face(q.x, q.y, q.z)) continue;
      const s = .013 + .011 * rnd(i + 9000), k = P.length / 3; a.set(rnd(i + 1) - .5, rnd(i + 2) - .5, rnd(i + 3) - .5).cross(n).normalize(); b.crossVectors(n, a).lerp(n, rnd(i + 5) * .8).normalize(); const cu = Math.floor(rnd(i + 7) * 4) / 4, cv = Math.floor(rnd(i + 8) * 4) / 4;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(q.x + (a.x * x + b.x * y) * s, q.y + (a.y * x + b.y * y) * s, q.z + (a.z * x + b.z * y) * s); N.push(n.x + (rnd(k + x) - .5) * .5, n.y, n.z); U.push(cu + (x + 1) / 8, cv + (y + 1) / 8); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const curls = () => once('curls', () => { const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.lineCap = 'round'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (let k = 0; k < 34; k++) { const x = (i + .5) * 256 + (r() - .5) * 130, y = (j + .5) * 256 + (r() - .5) * 130, R = 14 + r() * 34, a = r() * 6.3, l = 22 + r() * 46; g.strokeStyle = `rgb(${l + 9},${l},${l - 4})`; g.lineWidth = 2.2 + r() * 2.6; g.beginPath(); for (let t = 0; t < 26; t++) { const w = a + t * .42, d = R * (1 - t * .022); g.lineTo(x + Math.cos(w) * d + t * (r() - .5) * .4, y + Math.sin(w) * d * .7); } g.stroke(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });
  // stretch fabric: a slice of the body itself, a few millimetres larger, with clean hems
  function tight(y0, y1, off, legsOnly) {
    const d = D.hi, map = new Map(), pos = [], nor = [], uv = [], idx = [], ok = i => d.w[i] < 8 && !(A(d.p[i * 3]) > .19 && d.p[i * 3 + 1] < .95) && d.p[i * 3 + 1] > y0 && d.p[i * 3 + 1] < y1;
    const use = i => { if (!map.has(i)) { map.set(i, pos.length / 3); const e = typeof off === 'function' ? off(d.p[i * 3 + 1]) : off, y = d.p[i * 3 + 1]; let px = d.p[i * 3] + d.N[i * 3] * e, pz = d.p[i * 3 + 2] + d.N[i * 3 + 2] * e; if (y > .83) { const zc = sect(BODY, y)[2], l = Math.hypot(px, pz - zc), f = Math.atan2(px, pz - zc), r = mix(l, Math.max(l, SPAN(f, y) + e), S(.83, .90, y)) / l; px *= r; pz = zc + (pz - zc) * r; } pos.push(px, Math.min(y1, Math.max(y0, y)), pz); nor.push(d.N[i * 3], d.N[i * 3 + 1], d.N[i * 3 + 2]); uv.push(Math.atan2(d.p[i * 3], d.p[i * 3 + 2]) / 6.283 + .5, y); } return map.get(i); };
    for (let t = 0; t < d.I.length; t += 3) { const a = d.I[t], b = d.I[t + 1], c = d.I[t + 2]; if (ok(a) || ok(b) || ok(c)) if (Math.max(d.w[a], d.w[b], d.w[c]) < 8) idx.push(use(a), use(b), use(c)); }
    return build(pos, uv, idx);
  }

  // [height, half width, half depth, z centre], the rough torso used to place painted lines
  const BODY = BD.sect;
  function sect(tab, y) {
    let i = 0; while (i < tab.length - 2 && y > tab[i + 1][0]) i++; const a = tab[Math.max(0, i - 1)], b = tab[i], c = tab[i + 1], d = tab[Math.min(tab.length - 1, i + 2)], h = c[0] - b[0], t = Math.min(1, Math.max(0, (y - b[0]) / h)), out = [];
    for (let k = 1; k < 4; k++) { const m0 = a === b ? 0 : (c[k] - a[k]) / (c[0] - a[0]) * h, m1 = d === c ? 0 : (d[k] - b[k]) / (d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t; out.push((2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1); } return out;
  }
  const onBody = (a, y, e, F = FIT) => { const [rx, rz, zc] = sect(BODY, y), f = Math.atan2(Math.sin(a) * rx, Math.cos(a) * rz), r = F(f, y) + e; return V(Math.sin(f) * r, y, Math.cos(f) * r + zc); };
  // cloth round the body. tab: its own sections (else skin tight); off: gap; fold(a,y): extra radius
  function shell(y0, y1, o = {}) {
    const off = o.off || 0, fold = o.fold || (() => 0);
    return grid(Math.round((o.rows || 60) * Q), Math.round((o.cols || 96) * Q), (u, v) => {
      const a = (u * 2 - 1) * PI, y = y0 + (y1 - y0) * v, e = off + fold(a, y), F = o.snug ? SPAN : HANG; if (!o.tab) return onBody(a, y, e, o.hang ? HANG : SPAN);
      const [rx, rz, zc] = sect(o.tab, y), p = V(Math.sin(a) * (rx + e), y, Math.cos(a) * (rz + e) + zc); { const yy = Math.max(.766, y), bz = sect(BODY, yy)[2], z = p.z - bz, l = Math.hypot(p.x, z), f = Math.atan2(p.x, z), need = F(f, yy) + .003 + off - .05 * (yy - y), k = y < 1.05 || !o.snug ? .010 : .003, r = .5 * (l + need + Math.sqrt((l - need) * (l - need) + k * k)); p.x = Math.sin(f) * r; p.z = Math.cos(f) * r + bz; } return p;
    });
  }
  const ARM = [[BD.sh[0] - .072, BD.sh[1] - .012, BD.sh[2] - .004, .020], [BD.sh[0] - .034, BD.sh[1] - .004, BD.sh[2] - .002, .046], [BD.sh[0] - .002, BD.sh[1] - .034, BD.sh[2] - .002, .055], ...BD.arm.slice(2).map(a => [a[0], a[1], a[2], a[3] * 1.07])];
  function sleeve(side, out, grow, o = {}) {
    const n = o.n || ARM.length, g = tube(ARM.slice(0, n).map(a => V(a[0] * side, a[1], a[2])), ARM.slice(0, n).map((a, i) => a[3] + (typeof grow === 'function' ? grow(i / (n - 1)) : grow)), { rows: 46, cols: 22, q: Q, ...o }), p = g.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = (v.x * side - SW.x) * .17 - (v.y - SW.y) * .985; swing(v, side, S(-.03, .09, d), out); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g;
  }
  const sleeves = (out, grow, o) => [sleeve(1, out, grow, o), sleeve(-1, out, grow, o)];
  const LEG = BD.leg;
  const ball = (x, y, z, sx, sy, sz, a = [24, 16]) => { const g = new T.SphereGeometry(1, ...a); g.scale(sx, sy, sz); g.computeVertexNormals(); g.translate(x, y, z); return g; };
  const cord = (pts, r = .0034) => tube(pts.map(([a, y]) => onBody(a, y, .0045)), pts.map(() => r), { up: V(1, 0, .2), rows: 30, cols: 8 });

  // the body with its arms swung out, before the stance is added
  const swung = (lod, out) => once('s' + lod + out, () => { const d = D[lod], P = new Float32Array(d.p), N = new Float32Array(d.N), v = V(), z = V(0, 0, 1); for (let i = 0; i < d.n; i++) if (d.w[i]) { const k = d.w[i] / 255, q = Math.sign(d.p[i * 3]); swing(v.fromArray(P, i * 3), q, k, out).toArray(P, i * 3); v.fromArray(N, i * 3).applyAxisAngle(z, q * out * k).toArray(N, i * 3); } return { P, N, I: d.I, n: d.n }; });
  // a strap laid on the skin: guide points are pulled onto the nearest bit of body
  function strap(guide, wide, off = .0035, out = .05) {
    const d = swung('hi', out), near = [], c = new T.CatmullRomCurve3(guide.map(g => V(...g))), n = 56, m = 6; for (let i = 0; i < d.n; i++) if (d.P[i * 3 + 1] > 1.28 && d.P[i * 3 + 1] < 1.58) near.push(i);
    const lay = p => { const N = V(), q = V(); for (let k = 0; k < 4; k++) { let w = 0, best = 9; q.set(0, 0, 0); N.set(0, 0, 0); for (const i of near) { const x = d.P[i * 3] - p.x, y = d.P[i * 3 + 1] - p.y, z = d.P[i * 3 + 2] - p.z; best = Math.min(best, x * x + y * y + z * z); } const s2 = best * .6 + .00009;
        for (const i of near) { const x = d.P[i * 3] - p.x, y = d.P[i * 3 + 1] - p.y, z = d.P[i * 3 + 2] - p.z, e = x * x + y * y + z * z - best; if (e > s2 * 6) continue; const g = Math.exp(-e / s2); w += g; q.x += g * d.P[i * 3]; q.y += g * d.P[i * 3 + 1]; q.z += g * d.P[i * 3 + 2]; N.x += g * d.N[i * 3]; N.y += g * d.N[i * 3 + 1]; N.z += g * d.N[i * 3 + 2]; } q.multiplyScalar(1 / w); N.normalize(); p.addScaledVector(N, q.sub(p).dot(N)); } return N; };
    const mid = [], nn = []; for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); nn.push(lay(p)); mid.push(p); }
    for (let k = 0; k < 6; k++) for (let i = 1; i < n; i++) mid[i].lerp(V().addVectors(mid[i - 1], mid[i + 1]).multiplyScalar(.5), .5);
    const pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const t = V().subVectors(mid[Math.min(n, i + 1)], mid[Math.max(0, i - 1)]), b = t.cross(nn[i]).normalize(); for (let j = 0; j <= m; j++) { const e = j / m * 2 - 1, p = mid[i].clone().addScaledVector(b, e * wide / 2), N = lay(p); p.addScaledVector(N, off * (A(e) === 1 ? .1 : 1)); pos.push(p.x, p.y, p.z); uv.push(j / m, i / n); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; idx.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); } return build(pos, uv, idx);
  }
  // cloth over the shoulder joint, so no skin shows where sleeve and body meet
  function yoke(out, off, y0, y1, x0) {
    const d = swung('hi', out), map = new Map(), pos = [], uv = [], idx = [], ok = i => { const x = A(d.P[i * 3]), y = d.P[i * 3 + 1]; return x > x0 && y > y0 && y < y1; };
    const use = i => { if (!map.has(i)) { map.set(i, pos.length / 3); for (let k = 0; k < 3; k++) pos.push(d.P[i * 3 + k] + d.N[i * 3 + k] * off); uv.push(pos[pos.length - 1] * 3, pos[pos.length - 2] * 3); } return map.get(i); };
    for (let t = 0; t < d.I.length; t += 3) { const a = d.I[t], b = d.I[t + 1], c = d.I[t + 2]; if (ok(a) && ok(b) && ok(c)) idx.push(use(a), use(b), use(c)); } return build(pos, uv, idx);
  }
  // one side of a pair of trousers: half the hips at the top, a whole leg below, one piece of cloth
  function pant(side, y0, y1, off, rad, o) {
    const rows = Math.round(o.rows * 1.3 * Q), cols = Math.round(72 * Q / 2) * 2, K = y => S(.70, .80, y), at = y => { let i = 0; while (i < LEG.length - 2 && y < LEG[i + 1][0]) i++; const a = LEG[i], b = LEG[i + 1], t = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0]))); return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)]; };
    const g = grid(rows, cols, (u, v) => { const a = (side > 0 ? u : 1 - u) * 2 * PI, y = y0 + (y1 - y0) * v, k = K(y), [cx, cz, r0] = at(y), sn = Math.sin(a), cs = Math.cos(a), f = o.add ? o.add(1 - v, a * side) * (1 - .75 * S(.78, .9, y)) : 0, R = rad(y, r0) + f, p = V(Math.max(-.0012, cx + sn * R), y, cz + cs * R);
      if (k > 0) { const yy = Math.max(.766, y), q = a <= PI ? onBody(a, yy, off + f * .4, SPAN) : onBody(0, yy, off, SPAN).lerp(onBody(PI, yy, off, SPAN), .5 - .5 * Math.cos(2 * PI - a)).setX(0); q.y = y; if (a > PI) q.z = mix(onBody(PI, yy, off, SPAN).z, onBody(0, yy, off, SPAN).z, (a - PI) / PI); q.x = Math.max(q.x, -.0012); p.lerp(q, k); } p.x *= side; return p; }, 1, 1);
    const n = g.attributes.normal, c = g.attributes.color, w = cols + 1; for (let j = 0; j <= rows; j++) { const k = K(y0 + (y1 - y0) * j / rows); if (k <= 0) continue; for (const [i, z] of [[0, 1], [cols, 1], [cols / 2, -1]]) { const q = j * w + i, x = V(mix(n.getX(q), 0, k), n.getY(q) * .5, mix(n.getZ(q), z, k)).normalize(); n.setXYZ(q, x.x, x.y, x.z); } for (let i = 0; i <= cols; i++) { const q = j * w + i, e = mix(c.getX(q), 1, k * .8); c.setXYZ(q, e, e, e); } }
    return g;
  }

  // ---------- fabric ----------
  // tiny height fields turned into normal maps, one per kind of cloth
  function relief(n, h, k) { const f = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f[y * n + x] = h(x / n, y / n); const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), I = g.createImageData(n, n), at = (x, y) => f[((y + n) % n) * n + (x + n) % n];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (at(x - 1, y) - at(x + 1, y)) * k, Y = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(X, Y, 1), i = (y * n + x) * 4; I.data[i] = (X / l * .5 + .5) * 255; I.data[i + 1] = (Y / l * .5 + .5) * 255; I.data[i + 2] = (1 / l * .5 + .5) * 255; I.data[i + 3] = 255; } g.putImageData(I, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
  // noise that repeats at the tile edge
  const loop = (u, v, f, s) => { const a = noise(u * f, v * f, s), b = noise((u - 1) * f, v * f, s), c = noise(u * f, (v - 1) * f, s), d = noise((u - 1) * f, (v - 1) * f, s); return mix(mix(a, b, u), mix(c, d, u), v); };
  const cells = (u, v, n) => { const X = Math.floor(u * n), Y = Math.floor(v * n); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = (X + i + n) % n, cy = (Y + j + n) % n, dx = X + i + hash(cx, cy, 3) - u * n, dy = Y + j + hash(cx, cy, 7) - v * n, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  const TW = 2 * PI, WEAVE = {
    twill: () => relief(256, (u, v) => (.5 + .5 * Math.sin((u * 16 + v * 16) * TW)) * .6 + .4 * (.5 + .5 * Math.sin((u * 32 - v * 8) * TW)) + loop(u, v, 40, 1) * .5, .9),
    satin: () => relief(256, (u, v) => .5 * Math.sin(v * 64 * TW) + loop(u, v, 60, 2) * .7, .22),
    knit: () => relief(256, (u, v) => { const c = (u * 16) % 1 - .5; return .5 + .5 * Math.cos((v * 20 + A(c) * 1.4) * TW) * (1 - A(c) * 1.2) + loop(u, v, 50, 3) * .5; }, 1.5),
    swim: () => relief(256, (u, v) => .5 * Math.sin(u * 48 * TW) * Math.sin(v * 48 * TW) + loop(u, v, 50, 4) * .4, .45),
    leather: () => relief(256, (u, v) => Math.min(.30, cells(u, v, 26)) * 2.4 + loop(u, v, 60, 5) * .3, 1.1),
    vinyl: () => relief(256, (u, v) => loop(u, v, 6, 6) * 6 + loop(u, v, 14, 9) * 2.4, .35) };
  const KIND = { // scanned cloth, size of one scan in metres, roughness, relief, sheen, how much of the scan's shading to use
    twill: ['wool', .22, .86, .38, .5, 1], suiting: ['suiting', .24, .74, .55, .25, 1], satin: ['crepe', .24, .40, .28, .35, .5], knit: ['fleece', .26, .95, .70, .5, .45], jersey: ['jersey', .24, .90, .60, .35, .9], swim: ['swim', .24, .56, .42, .30, .7], leather: ['leather', .42, .42, .62, 0, .8], velvet: ['velvet', .27, .95, .7, 1, 1], vinyl: [null, .16, .17, .5, 0, 0] };
  const tiled = t => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  // a repeating copy of a scanned picture that fills in once the file arrives
  const scan = (file, x, y, lin = 1) => { const t = tiled(new T.Texture()); t.repeat.set(x, y); t.anisotropy = 8; const src = pic(file, lin), copy = () => { t.source = src.source; t.needsUpdate = true; }; t.colorSpace = src.colorSpace; src.image ? copy() : (src.userData.wait = src.userData.wait || []).push(copy); return t; };
  const weave = (kind, w, h) => { const [f, size] = KIND[kind]; if (!f) { const t = once('w' + kind, WEAVE[kind]).clone(); t.repeat.set(w / size, h / size); t.needsUpdate = true; return t; }
    const t = tiled(new T.Texture()); t.repeat.set(w / size, h / size); t.anisotropy = 8; const src = pic(f + '-n.jpg', 1), copy = () => { t.source = src.source; t.needsUpdate = true; }; src.image ? copy() : (src.userData.wait = src.userData.wait || []).push(copy); return t; };
  // w and h: the real size the 0..1 texture square covers
  function cloth(kind, w, h, maps, o = {}) {
    const [f, , rough, rel, sheen, deep] = KIND[kind], M = sheen ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    const m = new M(Object.assign({ color: '#fff', roughness: rough, side: T.DoubleSide, vertexColors: true, normalMap: weave(kind, w, h), normalScale: new T.Vector2(rel, rel) }, sheen ? { sheen, sheenRoughness: .5, sheenColor: new T.Color('#ffffff') } : {}, maps && maps.alphaMap ? { alphaMap: maps.alphaMap, alphaTest: .5 } : {}, maps && maps.map ? { map: maps.map } : {}, o));
    return f ? threads(m, f, deep) : m;
  }
  // the scan also gives each thread its own shade and shine
  function threads(m, f, deep) { const d = { value: tiled(pic(f + '-d.jpg', 1)) }; m.userData.th = [f, deep]; m.onBeforeCompile = s => { s.uniforms.thr = d; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D thr;\nvoid main() {').replace('#include <map_fragment>', `#include <map_fragment>\nvec3 thd = texture2D( thr, vNormalMapUv ).rgb * 2.;\ndiffuseColor.rgb *= mix( 1., thd.r, ${deep.toFixed(2)} );`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor * mix( 1., thd.g, .7 ), .05, 1. );'); }; m.customProgramCacheKey = () => 'th' + deep; return m; }

  // ---------- painting cut lines and details ----------
  function paint(y0, y1, draw, detail, w = 1024, h = 1024) {
    const mk = (bg, fn, under) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (under) { // halve five times, then double back up: a smooth blur every browser can do
        let q = under; const go = (a, b) => { const c2 = document.createElement('canvas'); c2.width = a; c2.height = b; const x = c2.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, a, b); q = c2; };
        for (let k = 1; k <= 5; k++) go(w >> k, h >> k); for (let k = 4; k >= 1; k--) go(w >> k, h >> k);
        g.globalAlpha = .4; g.globalCompositeOperation = 'multiply'; g.drawImage(q, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } // hems read slightly darker
      g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
      const X = a => (a / PI + 1) * w / 2, Y = y => (1 - (y - y0) / (y1 - y0)) * h, path = p => { g.beginPath(); p.forEach(([a, y], i) => i ? g.lineTo(X(a), Y(y)) : g.moveTo(X(a), Y(y))); };
      fn && fn({ g, X, Y, w, h, band(top, bot) { const p = []; for (let i = 0; i <= 200; i++) { const a = (i / 100 - 1) * PI; p.push([a, top(a)]); } for (let i = 200; i >= 0; i--) { const a = (i / 100 - 1) * PI; p.push([a, bot(a)]); } path(p); g.fill(); },
        poly(p, col) { path(p); if (col) g.fillStyle = col; g.fill(); },
        line(p, wd, col, dash) { const q = new T.CatmullRomCurve3(p.map(q => V(q[0], q[1], 0))).getPoints(60).map(v => [v.x, v.y]); path(q); g.lineWidth = wd; g.setLineDash(dash || []); if (col) g.strokeStyle = col; g.stroke(); g.setLineDash([]); } }); return c; };
    const tex = c => { const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; }, ac = draw && mk('#000', draw), map = tex(mk('#fff', detail, detail === false ? null : ac)); map.colorSpace = T.SRGBColorSpace; return { alphaMap: ac && tex(ac), map };
  }

  // ---------- the NM ring ----------
  const NM = [
    [[-.75, -.46], [-.60, -.12], [-.57, .20], [-.61, .56]], [[-.61, .56], [-.44, -.08], [-.13, -.60]],
    [[-.13, -.60], [-.19, -.20], [-.10, .25], [.14, .51]], [[-.13, -.60], [.12, -.33], [.23, .08], [.14, .51]],
    [[.14, .51], [.31, .25], [.46, -.16]], [[.46, -.16], [.56, .25], [.78, .48]], [[.78, .48], [.60, .12], [.62, -.20], [.79, -.50]]];
  function ring(r, th = .075, cols = 8) {
    const l = [new T.TorusGeometry(r * .95, r * th, cols, 40)];
    for (const s of NM) l.push(new T.TubeGeometry(new T.CatmullRomCurve3(s.map(p => V(p[0] * r, p[1] * r, 0))), 14, r * th * .72, cols - 2));
    return merge(l);
  }
  function drawRing(g, x, y, r, col, w) {
    g.save(); g.translate(x, y); g.strokeStyle = col; g.lineWidth = w || r * .13; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * .95, 0, 7); g.stroke();
    for (const s of NM) { const q = new T.CatmullRomCurve3(s.map(p => V(p[0] * r, -p[1] * r, 0))).getPoints(14); g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); }
    g.restore();
  }

  // ---------- pieces ----------
  const metal = new T.MeshStandardMaterial({ color: '#a39ea0', roughness: .24, metalness: 1 });
  const wave = (n, amp, top, len) => (a, y) => amp * S(top, top - len, y) * (Math.sin(a * n + 1.3 + 1.2 * noise(y * 3, 1, 2)) + .45 * Math.sin(a * (n * 2 - 1) + y * 3));
  const lapels = (depth, wd) => p => { for (const s of [-1, 1]) p.poly([[s * .95, 1.50], [s * .72, 1.40], [s * .36, 1.26], [0, depth], [s * .10, depth + .06], [s * (wd + .02), 1.33], [s * (wd + .32), 1.395], [s * (wd + .20), 1.415], [s * (wd + .36), 1.44], [s * 1.25, 1.50]]); };
  const neck = (w, x, y) => merge([-1, 1].map(s => strap([[s * x, y, .11], [s * (x + .012), 1.43, .085], [s * .082, 1.49, .015], [s * .072, 1.505, -.03], [s * .035, 1.512, -.07], [0, 1.512, -.075]], w, .003)));
  const stitch = 'rgba(0,0,0,.5)';
  const inner = () => ({ g: shell(1.13, 1.372, { off: .005, rows: 26 }), m: cloth('swim', .8, .24, null, { color: '#121013' }) });
  const cuffWrinkle = (seed, amp) => (v, a) => amp * (.25 + S(.35, .55, v)) * (crease(a, v * .55, 2.6, 3.6, seed, 1.5) - .3);
  const LOOKS = {
    suit() {
      const y0 = .765, y1 = 1.53, side = 1.42, m = paint(y0, y1, p => {
        p.band(a => A(a) < 1.6 ? 1.366 : 1.35, a => A(a) < 1.6 ? 1.250 : 1.268);
        p.band(a => A(a) < side ? mix(.968, 1.052, Math.sin(A(a)) / Math.sin(side)) : mix(1.052, 1.03, S(side, PI, A(a))),
          a => { const b = A(a); if (b < side) return b < .2 ? .787 : mix(.80, 1.002, (Math.sin(b) - Math.sin(.2)) / (Math.sin(side) - Math.sin(.2))); const s = (PI - b) / (PI - side); return mix(.79, 1.002, Math.pow(s, 1.2)); });
      }, p => { const c = 'rgba(0,0,0,.30)'; p.line([[-1.5, 1.262], [0, 1.258], [1.5, 1.262]], 2.5, c); p.line([[-1.5, 1.356], [0, 1.356], [1.5, 1.356]], 2.5, c); }, 1536, 1536);
      const c = cloth('swim', .95, .765, m);
      return { y: 1.27, h: 1.25, parts: [{ g: strap([[-.048, 1.335, .11], [-.072, 1.40, .09], [-.108, 1.468, .02], [-.112, 1.48, -.02], [-.088, 1.43, -.085], [-.052, 1.335, -.10]], .034), m: cloth('swim', .034, .3), main: 1 }, { g: merge([1, -1].map(s => cord([[s * 1.0, 1.260], [s * .78, 1.215], [s * .5, 1.165], [s * .28, 1.125], [s * .16, 1.104]])).concat(cord([[0, 1.045], [0, 1.01], [0, .965]]))), m: cloth('swim', .1, .3), main: 1 }, { g: shell(y0, y1, { off: .0052, rows: 150 / Q, cols: 160 / Q }), m: c, main: 1 }], ring: [1.078, .038], cuff: 1 };
    },
    gown() {
      const tab = [[.02, .30, .27, -.03], [.3, .235, .205, -.01], [.6, .200, .170, -.018], [.80, .186, .134, -.022], [.90, .172, .110, -.027], ...BODY.slice(4)], y0 = .02, y1 = 1.53;
      const m = paint(y0, y1, p => { p.band(a => { const b = A(a); return b < 1.5 ? 1.375 - .05 * bell(b, .2) - .06 * S(.9, 1.5, b) : mix(1.315, 1.06, S(1.5, 2.6, b)); }, () => 0); p.poly([[.62, .74], [.50, .4], [.38, 0], [1.02, 0], [.84, .4]], '#000'); }, null, 1024, 2048);
      const w = wave(8, .020, .92, .8);
      return { y: .84, h: 1.95, parts: [{ g: shell(y0, y1, { tab, snug: 1, off: .003, rows: 130, cols: 150, fold: (a, y) => w(a, y) + .010 * S(1.0, .6, y) * crease(a, y, 2.2, .5, 4) + .0045 * S(1.36, 1.2, y) * S(.95, 1.08, y) * crease(a, y, 2.4, 6, 9, 1.1) + .006 * bell(a, .55) * bell(y - 1.29, .05) * Math.sin((y + .10 * a * a) * 120) }), m: cloth('satin', 1.3, 1.51, m), main: 1 }, { g: neck(.009, .056, 1.355), m: cloth('satin', .01, .3), main: 1 }] };
    },
    halo() {
      const tab = [[.68, .188, .128, -.018], [.78, .182, .119, -.020], [.86, .173, .108, -.023], ...BODY.slice(3)], y0 = .68, y1 = 1.53;
      const m = paint(y0, y1, p => { p.band(() => 1.502, () => 0); for (const s of [-1, 1]) p.poly([[s * .10, 1.135], [s * .62, 1.235], [s * 1.5, 1.20], [s * 1.62, 1.12], [s * 1.5, 1.045], [s * .62, 1.0], [s * .10, 1.095]], '#000'); });
      const pull = (a, y) => { const d = Math.hypot(a * .14, y - 1.115), t = Math.atan2(y - 1.115, a * .14); return .0065 * S(.03, .07, d) * S(.26, .09, d) * Math.pow(.5 + .5 * Math.sin(t * 15), 2); };
      return { y: 1.2, h: 1.4, parts: [{ g: shell(y0, y1, { tab, snug: 1, off: .003, rows: 110, cols: 128, fold: (a, y) => pull(a, y) + .004 * S(.98, .85, y) * crease(a, y, 2.4, 5, 3) }), m: cloth('swim', 1, .85, m), main: 1 }, { g: merge(sleeves(.08, t => .005 + .010 * S(.5, .2, t), { add: cuffWrinkle(3, .007), rows: 70 })), m: cloth('swim', .26, .55), main: 1 }, { g: yoke(.08, .0055, 1.36, 1.497, .068), m: cloth('swim', .33, .33), main: 1 }], ring: [1.115, .042], out: .08 };
    },
    trench() {
      const tab = [[.36, .30, .25, -.02], [.6, .265, .205, -.01], [.9, .22, .155, -.006], [1.06, .162, .118, 0], [1.10, .152, .112, 0], [1.16, .162, .120, 0], [1.3, .184, .158, .008], [1.40, .190, .120, -.004], [1.455, .172, .086, -.01], [1.485, .125, .072, -.012], [1.51, .082, .064, -.012], [1.565, .076, .066, -.01]], y0 = .36, y1 = 1.565;
      const m = paint(y0, y1, p => { p.band(() => 1.6, () => 0); p.poly([[-.75, 1.6], [-.55, 1.42], [-.02, 1.17], [.06, 1.17], [.55, 1.42], [.75, 1.6]], '#000'); }, p => {
        p.line([[.12, 1.2], [.12, .9], [.14, .36]], 5, stitch); p.line([[.18, 1.2], [.18, .9], [.20, .36]], 2, stitch, [9, 6]); for (const s of [-1, 1]) { p.line([[s * .9, .98], [s * 1.25, .90]], 9, stitch); p.line([[s * 1.57, 1.45], [s * 1.6, .36]], 3, stitch); } p.line([[-PI, .385], [PI, .385]], 2, stitch, [9, 6]);
        for (const y of [1.0, .86, .72]) for (const a of [-.34, .36]) { p.g.fillStyle = '#888'; p.g.beginPath(); p.g.arc(p.X(a), p.Y(y), 9, 0, 7); p.g.fill(); } }, 1024, 1536);
      const lap = paint(y0, y1, lapels(1.17, .62), false, 1024, 1536), w = wave(6, .013, 1.0, .6), fd = (a, y) => w(a, y) + .013 * S(1.09, 1.0, y) * bell(y - 1.0, .14) * crease(a, y, 3.2, .6, 6) + .009 * bell(y - 1.17, .07) * crease(a, y, 3, 1.6, 2) + .005 * crease(a, y, 2, 2, 8);
      return { y: 1.0, h: 1.75, parts: [{ g: shell(y0, y1, { tab, rows: 110, cols: 140, fold: fd }), m: cloth('vinyl', 1.4, 1.2, m), main: 1 }, { g: shell(y0, y1, { tab, off: .009, rows: 100, cols: 130, fold: fd }), m: cloth('vinyl', 1.4, 1.2, lap), main: 1 },
        { g: merge([...sleeves(.17, t => .013 + .016 * t, { add: cuffWrinkle(7, .017), rows: 80, cols: 28 }), shell(1.075, 1.122, { tab, off: .011, rows: 8, fold: (a, y) => .003 * crease(a, y, 3, 1, 2) })]), m: cloth('vinyl', .4, .5), main: 1 }, inner()], ring: [1.098, .04, .044], out: .17 };
    },
    blazer() {
      const tab = [[.68, .232, .172, -.004], [.85, .222, .162, -.006], [1.0, .192, .140, 0], [1.12, .174, .128, 0], [1.3, .192, .160, .010], [1.40, .200, .122, -.003], [1.445, .198, .092, -.01], [1.478, .142, .074, -.012], [1.51, .084, .064, -.012], [1.555, .074, .062, -.01]], y0 = .68, y1 = 1.555;
      const m = paint(y0, y1, p => { p.band(() => 1.6, () => 0); p.poly([[-.8, 1.6], [-.55, 1.42], [0, 1.08], [.55, 1.42], [.8, 1.6]], '#000'); p.poly([[-.02, 1.05], [-.16, .66], [.16, .66], [.02, 1.05]], '#000'); },
        p => { for (const s of [-1, 1]) { p.line([[s * .72, .97], [s * 1.28, .955]], 13, stitch); p.line([[s * .72, .945], [s * 1.28, .93]], 2, stitch); p.line([[s * .95, 1.33], [s * .98, 1.05], [s * .95, .70]], 3, stitch); } p.line([[.62, 1.285], [.95, 1.30]], 9, stitch); });
      const lap = paint(y0, y1, lapels(1.08, .60), false), fd = (a, y) => .008 * bell(y - 1.08, .08) * crease(a, y, 2.4, 2.2, 5, 1) + .006 * crease(a, y, 1.6, 1, 12);
      return { y: 1.2, h: 1.4, parts: [{ g: shell(y0, y1, { tab, rows: 90, cols: 120, fold: fd }), m: cloth('twill', 1.2, .875, m), main: 1 }, { g: shell(y0, y1, { tab, off: .008, rows: 90, cols: 120, fold: fd }), m: cloth('satin', 1.2, .875, lap), main: 1 }, { g: merge(sleeves(.17, t => .018 + .010 * t, { add: cuffWrinkle(5, .014), rows: 80, cols: 28 })), m: cloth('twill', .32, .55), main: 1 }, inner(), { g: tight(.72, 1.0, .004), m: cloth('swim', 1, 1, null, { color: '#121013' }) }], ring: [1.075, .036, .058], out: .17 };
    },
    // ----- tops -----
    corset() {
      const y0 = .93, y1 = 1.42, m = paint(y0, y1, p => p.band(a => { const b = A(a); return b < 1.4 ? 1.365 + .018 * bell(b - .5, .3) - .022 * bell(b, .14) : mix(1.35, 1.30, S(1.4, 2.4, b)); }, a => .985 - .04 * bell(a, .4)), p => { for (const k of [0, .32, .75, 1.2, 1.7, 2.3]) for (const s of [-1, 1]) for (const e of [-.03, .03]) p.line([[s * k * 1.15 + e, 1.40], [s * k * .9 + e, 1.13], [s * k * 1.1 + e, .94]], 2.5, 'rgba(0,0,0,.45)'); });
      const bone = a => { let v = 0; for (const k of [0, .32, .75, 1.2, 1.7, 2.3]) v = Math.max(v, bell(A(a) - k, .045)); return v; };
      return { y: 1.15, h: .7, parts: [{ g: shell(y0, y1, { off: .015, rows: 60, cols: 180, fold: (a, y) => .0028 * bone(a) + .002 * crease(a, y, 3, 6, 4) }), m: cloth('satin', .85, .49, m), main: 1 }], out: .05 };
    },
    halter() {
      const y0 = 1.2, y1 = 1.53, m = paint(y0, y1, p => { for (const s of [-1, 1]) { p.poly([[s * .06, 1.262], [s * .30, 1.35], [s * .62, 1.40], [s * .78, 1.345], [s * 1.18, 1.262]]); } p.band(() => 1.268, () => 1.252); }, print(5, 2.5));
      return { y: 1.25, h: .6, parts: [{ g: shell(y0, y1, { off: .0045, rows: 60, cols: 112 }), m: cloth('swim', .85, .33, m), main: 1 }, { g: neck(.010, .076, 1.385), m: cloth('swim', .01, .3), main: 1 }] };
    },
    tee() {
      const y0 = 1.065, y1 = 1.53, m = paint(y0, y1, p => p.band(a => 1.503 - .045 * bell(a, .8), () => 0), p => { const g = p.g; g.save(); g.translate(p.X(0), p.Y(1.335)); g.scale(1, 2.0); drawRing(g, 0, 0, 58, 'rgba(255,255,255,1)', 11); drawRing(g, 0, 0, 58, '#1a1015', 8); g.restore(); p.line([[-PI, 1.488], [-1.5, 1.480], [-.7, 1.458], [0, 1.443], [.7, 1.458], [1.5, 1.480], [PI, 1.488]], 3, stitch); p.line([[-PI, 1.08], [PI, 1.08]], 2.5, stitch); });
      return { y: 1.25, h: .7, parts: [{ g: shell(y0, y1, { hang: 1, off: .006, rows: 70, cols: 120, fold: (a, y) => .008 * S(1.32, 1.15, y) * crease(a, y, 2, 3, 6, 1.4) + .002 }), m: cloth('jersey', .9, .465, m), main: 1 }, { g: merge(sleeves(.07, t => .009 + .008 * t, { n: 4, rows: 34, cols: 26, add: cuffWrinkle(2, .006) })), m: cloth('jersey', .3, .22), main: 1 }, { g: yoke(.07, .008, 1.36, 1.470, .10), m: cloth('jersey', .33, .33), main: 1 }], out: .07 };
    },
    hoodie() {
      const tab = [[1.07, .160, .118, 0], [1.10, .180, .138, 0], [1.25, .184, .160, .008], [1.38, .184, .134, 0], [1.45, .165, .090, -.01], [1.482, .12, .074, -.012], [1.51, .086, .068, -.012], [1.54, .082, .066, -.01]], y0 = 1.07, y1 = 1.54;
      const m = paint(y0, y1, null, p => { const g = p.g; g.save(); g.translate(p.X(0), p.Y(1.325)); g.scale(1, 2.1); drawRing(g, 0, 0, 60, '#1a1015', 8); g.restore(); p.line([[-PI, 1.112], [PI, 1.112]], 5, stitch); p.line([[-PI, 1.118], [PI, 1.118]], 2, stitch); });
      const hood = tube(Array.from({ length: 13 }, (_, i) => { const t = (i / 12 * 1.72 - .86) * PI; return V(Math.sin(t) * -.088, 1.485 + .018 * Math.cos(t) - .012 * bell(t, 1), -.026 - Math.cos(t) * .078); }), Array.from({ length: 13 }, (_, i) => .030 + .022 * Math.sin(i / 12 * PI)), { up: V(0, 1, 0), rows: 60, cols: 24, add: (v, a) => .007 * crease(a, v * .5, 2, 5, 3) });
      const cords = [-1, 1].map(s => tube([V(s * .045, 1.47, .085), V(s * .048, 1.41, .128), V(s * .050, 1.32, .148), V(s * .049, 1.25, .149)], [.003, .003, .003, .0045], { up: V(1, 0, 0), cols: 8 }));
      return { y: 1.25, h: .8, parts: [{ g: shell(y0, y1, { tab, rows: 80, cols: 120, fold: (a, y) => .013 * S(1.34, 1.14, y) * (crease(a, y, 1.9, 2.6, 7, 1.2) - .2) + .004 * crease(a, y, 2, 1, 3) }), m: cloth('knit', 1.05, .47, m), main: 1 }, { g: merge([...sleeves(.12, t => t > .92 ? .010 : .019 + .008 * Math.sin(t * 3), { rows: 90, cols: 30, add: cuffWrinkle(9, .022) }), hood]), m: cloth('knit', .34, .55), main: 1 }, { g: merge(cords), m: cloth('knit', .02, .2, null, { color: '#f4eef0' }) }], out: .12 };
    },
    puffer() {
      const q = y => Math.pow(A(Math.sin((y - 1.06) / .068 * PI)), .5), tab = [[1.06, .160, .118, 0], [1.10, .185, .142, 0], [1.25, .19, .148, 0], [1.36, .19, .134, -.002], [1.43, .176, .106, -.008], [1.47, .14, .086, -.01], [1.50, .094, .08, -.008], [1.60, .088, .08, 0]], zip = paint(1.06, 1.6, null, p => { p.line([[0, 1.06], [0, 1.6]], 20, '#5a5456'); p.line([[0, 1.06], [0, 1.6]], 9, '#d8d4d6', [4, 4]); });
      const pf = (v, a) => { const s = Math.pow(A(Math.sin(v * PI * 7.5)), .5); return .84 + .26 * s - .07 * (1 - s) * crease(a, v, 5, 1, 3); };
      return { y: 1.28, h: .85, parts: [{ g: shell(1.06, 1.6, { tab, rows: 130, cols: 140, fold: (a, y) => -.012 + .030 * q(y) - .010 * (1 - q(y)) * crease(a, y, 6, .3, 3) - .007 * q(y) * crease(a, y, 5, 3, 11) }), m: cloth('vinyl', 1.1, .54, zip), main: 1 }, { g: merge(sleeves(.24, t => .032, { rows: 130, cols: 34, puff: pf })), m: cloth('vinyl', .45, .55), main: 1 }], out: .24 };
    },
    // ----- bottoms -----
    trousers() {
      const wide = (y, r) => mix(.122, .100, S(.02, .8, y)), pr = { rows: 90, cols: 64, add: (v, a) => .007 * bell(Math.sin(a) - 1, .06) + S(.12, .5, v) * .012 * crease(a, v * .9, 1.7, .8, 3) + .010 * S(.90, 1, v) * crease(a, v, 2.6, 8, 6) };
      return { y: .55, h: 1.15, parts: [{ g: merge([pant(1, .022, 1.035, .009, wide, pr), pant(-1, .022, 1.035, .009, wide, pr)]), m: cloth('suiting', .7, .9), main: 1 }], out: .04 };
    },
    sarong() {
      const tab = [[.08, .25, .21, -.02], [.4, .215, .175, -.01], [.75, .19, .138, -.016], [.85, .180, .118, -.021], [.92, .171, .108, -.026], [1.0, .150, .098, -.016], [1.03, .140, .092, -.010]], w = wave(7, .013, .95, .8);
      const m = paint(.08, 1.03, p => { p.band(a => .985 + .025 * S(-1.5, 1.3, a), () => 0); p.poly([[1.0, .97], [.78, .75], [.28, .4], [-.25, 0], [1.45, 0], [1.25, .5]], '#000'); }, print(13, 1.35), 1536, 1536), tie = (a, y) => { const d = Math.hypot((a - .95) * .15, y - .995); return .010 * S(.45, .06, d) * Math.pow(.5 + .5 * Math.sin(Math.atan2(y - .995, (a - .95) * .15) * 13), 2); };
      const knot = [ball(.134, 1.0, .062, .022, .018, .022), tube([V(.134, 1.0, .064), V(.158, .93, .092), V(.164, .80, .110), V(.172, .66, .118)], [.007, .018, .023, .028], { flat: .3, rows: 40, cols: 24, add: (v, a) => .006 * v * Math.sin(a * 5) }), tube([V(.134, 1.0, .064), V(.148, .94, .10), V(.146, .84, .12), V(.150, .74, .126)], [.006, .015, .019, .022], { flat: .3, rows: 40, cols: 24, add: (v, a) => .005 * v * Math.sin(a * 4 + 1) })];
      return { y: .55, h: 1.15, parts: [{ g: shell(.08, 1.03, { tab, off: .004, rows: 110, cols: 150, fold: (a, y) => w(a, y) + tie(a, y) + .008 * S(1, .7, y) * crease(a, y, 2.2, .6, 5) }), m: cloth('satin', 1.2, .95, m, { roughness: .6 }), main: 1 }, { g: merge(knot), m: cloth('satin', .2, .3, null, { roughness: .6 }), main: 1 }, { g: tight(.72, 1.0, .0035), m: cloth('swim', 1, 1), main: 1 }] };
    },
    skirt() {
      const tab = [[.70, .190, .132, -.014], [.80, .184, .122, -.018], [.90, .173, .108, -.027], [.96, .162, .104, -.026], [1.03, .140, .092, -.010]], m = paint(.70, 1.04, p => { p.band(() => 1.04, () => 0); p.poly([[.60, .80], [.52, .66], [.86, .66], [.68, .80]], '#000'); }, p => { p.line([[-PI, 1.0], [PI, 1.0]], 4, stitch); p.line([[-PI, .725], [PI, .725]], 2.5, stitch); });
      return { y: .85, h: .75, parts: [{ g: shell(.70, 1.04, { tab, off: .0045, rows: 60, cols: 120, fold: (a, y) => .006 * S(1, .9, y) * crease(a, y, 2.4, 6, 8) }), m: cloth('leather', 1.1, .34, m), main: 1 }, { g: tight(.735, 1.0, .0025), m: cloth('swim', 1, 1), main: 1 }], ring2: 1 };
    },
    joggers() {
      const loose = (y, r) => y < .13 ? .042 : mix(.076, .104, S(.13, .8, y)), pr = { rows: 110, cols: 44, add: (v, a) => .017 * S(.06, .3, v) * (crease(a, v * .85, 1.5, 3.4, 4, 2) - .3) + .022 * S(.72, .92, v) * S(1.0, .95, v) * (crease(a, v, 1.6, 14, 8) - .2) };
      return { y: .55, h: 1.15, parts: [{ g: merge([pant(1, .115, 1.045, .012, loose, pr), pant(-1, .115, 1.045, .012, loose, pr)]), m: cloth('knit', .6, .8), main: 1 }], out: .06 };
    },
    leggings() { return { y: .55, h: 1.15, parts: [{ g: tight(.115, 1.045, .0032), m: cloth('swim', 1, 1), main: 1 }] }; }
  };
  function print(n, k) { return p => { const { g, w, h } = p; for (let j = 0; j < n; j++) for (let i = 0; i < 14; i++) { g.save(); g.translate((i + (j % 2) / 2 + .25) * w / 14, (j + .5) * h / n); g.scale(1, k); drawRing(g, 0, 0, w / 14 * .33, 'rgba(20,6,12,.62)', 4); g.restore(); } }; }

  // ---------- a mannequin that can be redressed ----------
  const SKIN = { deep: '#5e3c2b', brown: '#8f5e43', tan: '#b88465', light: '#dbad92' }, HAIR = { afro: 'Afro', tail: 'Ponytail', braid: 'Braid', long: 'Long', bob: 'Bob', short: 'Short' }, WHO = Object.keys(SKIN), HAIRC = { deep: '#3a322f', brown: '#4a3a34', tan: '#5a4438', light: '#8a6a52' };
  const pics = {}; const pic = (f, lin) => pics[f] || (pics[f] = (() => { const t = new T.Texture(), im = new Image(); let tries = 0; im.onload = () => { t.image = im; t.needsUpdate = true; mannequin.loaded++; (t.userData.wait || []).forEach(w => w()); }; im.onerror = () => { if (++tries < 4) setTimeout(() => im.src = (window.IMG || 'img/') + f + '?' + tries, 400 * tries); else mannequin.loaded++; }; im.crossOrigin = 'anonymous'; const at = (window.IMG || 'img/') + f; fetch(at).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { im.src = URL.createObjectURL(b); }).catch(() => { im.src = at; }); mannequin.wanted++; if (!lin) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })());
  // light passes a little way into skin, so shadow edges turn warm instead of black
  const living = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'vec3 wr = vec3( .20, .085, .05 );\n\treflectedLight.directDiffuse += pow( clamp( ( dot( geometryNormal, directLight.direction ) + wr ) / ( 1. + wr ), 0., 1. ), vec3( 1.15 ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    // hollows and undersides (below the jaw, between fingers) see little of the room, so they shine less
    { float up = dot( normal, viewMatrix[1].xyz ), oc = vColor.g * vColor.g * mix( .12, 1., smoothstep( -.75, .1, up ) ); reflectedLight.indirectSpecular *= oc; sheenSpecularIndirect *= oc; }`); }; return m; };
  const skinM = k => once('skin' + k, () => living(new T.MeshPhysicalMaterial({ map: pic(`skin${WHO.indexOf(k)}.jpg`), normalMap: pic('skin-n.jpg', 1), normalScale: new T.Vector2(.42, .42), roughness: k === 'deep' ? .47 : .52, vertexColors: true, specularIntensity: .75, sheen: .25, sheenRoughness: .5, sheenColor: new T.Color('#ffd9c4') })));
  const eyeM = k => once('eye' + k, () => new T.MeshPhysicalMaterial({ map: pic(k === 'light' ? 'eye1.jpg' : 'eye0.jpg'), color: '#d9d2cc', roughness: .28, clearcoat: 1, clearcoatRoughness: .03 }));
  const browM = () => once('brow', () => new T.MeshStandardMaterial({ map: pic('brow.png'), color: '#4b3a33', roughness: .9, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })), lashM = () => once('lash', () => new T.MeshStandardMaterial({ map: pic('lash.png'), color: '#1a1412', roughness: .9, transparent: true, depthWrite: false, side: T.DoubleSide }));
  const hairM = (h, k) => once('hair' + h + k, () => new T.MeshPhysicalMaterial({ map: h === 'afro' ? curls() : pic(`hair-${h}.webp`), color: h === 'afro' ? '#ffffff' : HAIRC[k], roughness: h === 'afro' ? .85 : .46, side: T.DoubleSide, alphaTest: h === 'afro' ? .3 : .42, alphaToCoverage: h !== 'afro', sheen: .4, sheenColor: new T.Color('#8a6f60'), sheenRoughness: .4 }));
  const pieces = (id, pose) => once('p' + id + pose, () => { const L = once('L' + id, LOOKS[id]); return L.parts.map(p => { const g = posed(p.g.clone(), pose); return { g, m: p.m, main: p.main }; }); });
  // ask for every picture up front, so the first photos are never missing one
  const ready = () => { WHO.forEach(k => { skinM(k); eyeM(k); Object.keys(HAIR).forEach(h => hairM(h, k)); }); lashM(); browM(); Object.values(KIND).forEach(k => k[0] && (pic(k[0] + '-n.jpg', 1), pic(k[0] + '-d.jpg', 1))); };
  const again = a => { const b = a.clone(); if (a.userData.th) threads(b, ...a.userData.th); return b; };
  mannequin.wanted = mannequin.loaded = 0;
  function mannequin(state, pose = 0) {
    const G = new T.Group(), mesh = () => { const o = new T.Mesh(); o.castShadow = o.receiveShadow = true; G.add(o); return o; }, hi = mesh(), lo = mesh(), hd = mesh(), eye = mesh(), lash = mesh(), brow = mesh(), worn = new T.Group(); G.add(worn); eye.castShadow = lash.castShadow = brow.castShadow = false;
    const me = { group: G, state: {}, y: 1, h: 1.95 };
    // state: { full } or { top, bottom }, plus color {piece: hex}, skin, hair
    me.set = s => {
      me.state = s; const ids = s.full ? [s.full] : [s.bottom, s.top].filter(Boolean), L = ids.map(i => once('L' + i, LOOKS[i])), out = Math.max(.05, ...L.map(l => l.out || 0));
      const k0 = SKIN[s.skin] ? s.skin : 'brown', h0 = WHO.indexOf(k0), hr = HAIR[s.hair] ? s.hair : 'tail'; hi.material = lo.material = skinM(k0); eye.material = eyeM(k0); lash.material = lashM(); brow.material = browM(); hd.material = hairM(hr, k0);
      hd.geometry = partG(hr, BD.hair[hr], h0, pose); eye.geometry = partG('eyes', BD.parts.eyes, h0, pose); lash.geometry = partG('lash', BD.parts.lash, h0, pose); brow.geometry = partG('brow', BD.parts.brow, h0, pose);
      const trs = s.bottom === 'trousers' || s.bottom === 'joggers' ? 't' : ''; hi.geometry = bodyG('hi', h0, out, pose, trs); lo.geometry = bodyG('lo', h0, out, pose, trs);
      worn.children.forEach(c => c.userData.own && c.material.dispose()); worn.clear();
      ids.forEach((id, k) => { pieces(id, pose).forEach(p => { const m = p.main ? again(p.m) : p.m; if (p.main) { m.color.set(s.color[id]); if (m.sheen) m.sheenColor.set(s.color[id]).lerp(new T.Color('#fff'), .4); } const o = new T.Mesh(p.g, m); o.castShadow = o.receiveShadow = true; o.userData.own = p.main; worn.add(o); });
        const at = (g, x, y, z, r) => { const q = V(x, y, z); warp(q, POSE[pose]); const o = new T.Mesh(g, metal); o.position.copy(q); o.rotation.x = r || 0; o.castShadow = true; worn.add(o); return o; };
        if (L[k].ring) { const [y, r, ex = 0] = L[k].ring; at(ring(r, .09), 0, y, onBody(0, y, 0).z + .010 + ex); }
        if (L[k].cuff) { // the NM wristband from the sketch
          const c = swing(V(BD.arm[5][0], BD.arm[5][1], BD.arm[5][2]), 1, 1, out); const b = at(new T.CylinderGeometry(.0275, .0255, .05, 32, 1, true), c.x, c.y, c.z, -.2); b.material = once('cuff', () => cloth('leather', .17, .05, null, { color: '#151215', vertexColors: false })); const r = at(ring(.017, .11, 6), c.x + .002, c.y, c.z + .0285, -.2); r.material = once('cuffR', () => new T.MeshStandardMaterial({ color: '#eee', roughness: .35 })); } });
      me.y = s.full ? L[0].y : .95; me.h = s.full ? L[0].h : 1.95; me.near(me.isNear);
    };
    me.isNear = true; me.near = n => { me.isNear = n; hi.visible = n; lo.visible = !n; lash.visible = n; };
    me.set(state); return me;
  }

  // ---------- bag: body geometry (coloured) and metal geometry ----------
  let bagG;
  function bag() {
    if (bagG) return bagG;
    const s = new T.Shape(); s.moveTo(-.15, .15); s.bezierCurveTo(-.17, .02, -.10, 0, 0, 0); s.bezierCurveTo(.10, 0, .17, .02, .15, .15); s.bezierCurveTo(.08, .115, -.08, .115, -.15, .15);
    const b = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .022, bevelSize: .014, bevelSegments: 4, curveSegments: 16 }); b.translate(0, .014, -.025);
    const h = new T.TorusGeometry(.135, .009, 8, 28, PI); h.translate(0, .155, 0);
    const r = ring(.036, .1, 6); r.translate(0, .068, .052);
    return bagG = { body: merge([b, h]), metal: r };
  }
  return { mannequin, bag, ring, drawRing, merge, tube, ball, metal, grid, noise, crease, relief, loop, cells, cloth, weave, threads, pic, scan, ready, SKIN, HAIR, V, S, bell };
})();
