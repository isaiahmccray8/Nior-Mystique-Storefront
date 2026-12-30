// The building: walls, chrome ceiling, tower, checkout, sofa, tubes, rails, signs and lights.
window.buildStore = (scene, renderer) => {
  const T = THREE, PI = Math.PI, C = Clothes;
  const S = { picks: [], blocks: [], spin: [], glow: [], shows: [], charms: [] };
  const A = 10, B = 12, H = 4.5, DOOR = 1.3;
  const PINK = '#a83458', INK = '#0d0b0d', PLASTER = '#e9e0d8', touch = matchMedia('(pointer:coarse)').matches;
  const std = (color, roughness = .7, metalness = 0, o = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const lit = (color, k = 1, o = {}) => { const m = new T.MeshBasicMaterial({ color, ...o }); m.color.multiplyScalar(k * 2.4); S.glow.push(m); return m; };
  const add = (g, m, x = 0, y = 0, z = 0, cast = true, to = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };
  const cyl = (r, h, seg = 64, r2 = r) => new T.CylinderGeometry(r, r2, h, seg);
  const canvas = (w, h, fn, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return Object.assign(t, o); };
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);

  const chrome = std('#e6e2e3', .07, 1), gloss = std(INK, .13), pink = std(PINK, .24), white = std('#ebe5df', .38), dark = std('#161316', .5);
  const N = C.noise, L = C.loop, wallN = C.relief(512, (u, v) => L(u, v, 7, 3) * 3 + L(u, v, 22, 5) * 1.5 + L(u, v, 90, 8) * .5, 1.5), stoneN = C.relief(256, (u, v) => L(u, v, 5, 2) * 1.2 + L(u, v, 60, 4) * .14, .5);
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; }, bump = (m, t, x, y, k) => { m.normalMap = rep(t, x, y); m.normalScale = new T.Vector2(k, k); return m; };

  // plaster mottling shared by walls and floor
  const mottle = canvas(512, 512, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * w, r = 10 + rnd() * 50; for (const dx of [0, -w, w]) for (const dy of [0, -w, w]) { if (x + dx < -60 || x + dx > w + 60 || y + dy < -60 || y + dy > w + 60) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); const k = i % 2 ? '120,95,85' : '255,255,255'; q.addColorStop(0, `rgba(${k},.021)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } }, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping });
  const tex = (t, x, y) => { const c = t.clone(); c.wrapS = c.wrapT = T.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };

  // ---------- shell of the room ----------
  const outline = (() => { // superellipse, evenly spaced
    const raw = [], q = v => Math.sign(v) * Math.sqrt(Math.abs(v)), out = [];
    for (let i = 0; i <= 6000; i++) { const t = i / 6000 * PI * 2; raw.push([A * q(Math.cos(t)), B * q(Math.sin(t))]); }
    let L = 0; const d = raw.map((p, i) => i ? L += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]) : 0);
    for (let k = 0, i = 0; k <= 280; k++) { while (i < 6000 && d[i] < L * k / 280) i++; out.push(raw[i]); } return out;
  })();
  { // walls with a cove at the top
    const rows = []; for (let y = 0; y < 3.35; y += .14) rows.push([y, 0]); rows.push([3.4, 0]); for (let i = 1; i <= 8; i++) { const a = i / 8 * PI / 2; rows.push([3.4 + 1.15 * Math.sin(a), 1.15 * (1 - Math.cos(a))]); }
    const pos = [], uv = [], idx = [], col = [], n = outline.length;
    rows.forEach(([y, inset]) => outline.forEach(([x, z], i) => { const k = 1 - inset / 10.5; pos.push(x * k, y, z * k); uv.push(i / 14, (y + inset) / 4); const near = Math.min(A - Math.abs(x) + .01, 99), corner = Math.exp(-(Math.abs(Math.abs(x) - 8.6) ** 2 + (Math.abs(z) - 10.4) ** 2) / 3), pool = Math.pow(.5 + .5 * Math.cos((i - 5) / 10 * PI * 2), 3) * Math.exp(-(((y - 3.1) / 1.05) ** 2)), v = (.80 + .20 * Math.min(1, y / .5)) * (1 - .13 * corner) * (.93 + .30 * pool) - (y > 3.9 ? (y - 3.9) * .14 : 0); col.push(v, v * .992, v * .978); }));
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) {
      if (outline[i][1] > 0 && Math.abs(outline[i][0] + outline[i + 1][0]) / 2 < 1.9 && rows[j][0] < 3.3) continue;
      const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, std('#ffffff', .92, 0, { side: T.DoubleSide, map: C.scan('plaster.jpg', 1.5, 1.7, 0), normalMap: C.scan('plaster-n.jpg', 1.5, 1.7), normalScale: new T.Vector2(.7, .7), vertexColors: true, color: new T.Color(1.16, 1.15, 1.14) }), 0, 0, 0, false);
  }
  const blob = (cx, cz, r, k, ph) => { const p = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI * 2, e = r * (1 + .16 * Math.sin(a * 2 + ph) + .09 * Math.sin(a * 3 + ph * 2)); p.push(new T.Vector2(cx + Math.cos(a) * e * k, cz + Math.sin(a) * e)); } return p; };
  // floor: honed terrazzo with a river of hand-laid pebbles. aoMap is filled by S.bakeFloor.
  const floors = [], aoRT = new T.WebGLRenderTarget(touch ? 768 : 1280, touch ? 768 : 1280, { type: T.HalfFloatType, generateMipmaps: false }), fr = { t: { value: null }, m: { value: new T.Matrix4() }, k: { value: 0 } };
  const floorMat = (o, wet) => { const m = std('#fff', .5, 0, o); aoRT.texture.channel = 1; m.aoMap = aoRT.texture; m.onBeforeCompile = s => { s.uniforms.fT = fr.t; s.uniforms.fM = fr.m; s.uniforms.fK = fr.k;
      s.vertexShader = s.vertexShader.replace('void main() {', 'uniform mat4 fM;varying vec4 fQ;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nfQ = fM * modelMatrix * vec4( transformed, 1.0 );');
      // a blurred reflection that strengthens at low angles, as polished stone does
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D fT;uniform float fK;varying vec4 fQ;\nvoid main() {').replace('#include <opaque_fragment>', `if(fK>0.){vec2 u=fQ.xy/fQ.w+normal.xz*.0;vec3 q=vec3(0.);float w=0.;for(int i=0;i<9;i++){float a=float(i)*2.4,r=sqrt(float(i)/9.);vec2 o=vec2(cos(a),sin(a))*r*vec2(.007,.016);q+=min(texture2D(fT,clamp(u+o,.002,.998)).rgb,vec3(3.));w+=1.;}float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);outgoingLight+=q/w*fK*${wet}*(.05+.62*pow(1.-nv,3.6));}\n#include <opaque_fragment>`); }; return m; };
  const uv1 = g => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / 24 + .5; u[i * 2 + 1] = .5 - p.getZ(i) / 28; } g.setAttribute('uv1', new T.BufferAttribute(u, 2)); return g; };
  {
    const f = new T.PlaneGeometry(22, 26); f.rotateX(-PI / 2); floors.push(add(uv1(f), floorMat({ map: C.scan('terrazzo.jpg', 9, 10.6, 0), normalMap: C.scan('terrazzo-n.jpg', 9, 10.6), roughness: .34 }, '1.'), 0, 0, 0, false));
    // pebbles: rounded cells with grout between them
    const n = touch ? 512 : 1024, K = 30, hgt = (u, v) => { const e = C.cells(u, v, K); return Math.min(1, Math.max(0, (e - .05) / .32)); }, E = new Float32Array(n * n);
    const peb = canvas(n, n, (g, w) => { const I = g.createImageData(w, w), hs = (x, y, k) => { const s = Math.sin((x * 127.1 + y * 311.7 + k * 74.7)) * 43758.5; return s - Math.floor(s); };
      const pt = []; for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) pt.push([hs(x, y, 1) * .82 + .09, hs(x, y, 2) * .82 + .09, hs(x, y, 3), hs(x, y, 4)]);
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = x / w * K, v = y / w * K, X = Math.floor(u), Y = Math.floor(v); let a = 9, b = 9, id; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = pt[(Y + j + K) % K * K + (X + i + K) % K], d = Math.hypot(X + i + c[0] - u, Y + j + c[1] - v); if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d; }
        const h = Math.min(1, Math.max(0, (b - a - .05) / .30)), s = h * h * (3 - 2 * h); E[y * w + x] = Math.sqrt(h); const t = id[2], vein = (L(x / w, y / w, 40, 3 + (t * 9 | 0)) - .5) * 22; let l = 196 + t * 44 + vein, r = l, gg = l - 6 - id[3] * 7, bb = l - 13 - id[3] * 15; if (t < .05) { r = 74 + vein; gg = 66 + vein; bb = 64 + vein; } else if (t < .11) { r = 196 + vein; gg = 148 + vein; bb = 146 + vein; }
        const i = (y * w + x) * 4; I.data[i] = 158 + (r - 158) * s; I.data[i + 1] = 147 + (gg - 147) * s; I.data[i + 2] = 138 + (bb - 138) * s; I.data[i + 3] = 255; } g.putImageData(I, 0, 0); });
    peb.wrapS = peb.wrapT = T.RepeatWrapping; peb.repeat.set(.42, .42); const pn = C.relief(512, (u, v) => E[(v * n | 0) * n + (u * n | 0)], 1.6); pn.repeat.set(.42, .42);
    const pts = [[-1.7, -12.2], [-1.9, -10], [-3.2, -7.5], [-3.6, -4.5], [-4.6, -1.5], [-5.2, 2], [-3.6, 5.2], [-3.9, 8], [-6.6, 10.4], [-5, 11.8], [5.4, 11.9], [7, 10], [4.6, 7.6], [4.4, 4.4], [6, 1.2], [5.3, -2.4], [3.4, -5], [3.7, -8], [2.4, -10], [2.1, -12.2]].map(p => new T.Vector3(p[0], -p[1], 0));
    const g = new T.ShapeGeometry(new T.Shape(new T.CatmullRomCurve3(pts, true).getPoints(160).map(v => new T.Vector2(v.x, v.y)))); g.rotateX(-PI / 2); const pm = floorMat({ map: peb, normalMap: pn, roughness: .36 }, '.8'); pm.normalScale = new T.Vector2(.5, .5); floors.push(add(uv1(g), pm, 0, .006, 0, false)); }
  // ceiling slab with two organic openings; liquid chrome sits above them
  const ceil = new T.Shape(outline.filter((_, i) => i % 2 === 0).map(p => new T.Vector2(p[0] * .96, p[1] * .96)));
  const holes = [blob(.3, 1.2, 5.2, .98, .6), blob(-4.6, -7.1, 2.5, 1.2, 2.2)];
  holes.forEach(h => ceil.holes.push(new T.Path(h)));
  const cg = new T.ExtrudeGeometry(ceil, { depth: .28, bevelEnabled: false, curveSegments: 4 }); cg.rotateX(PI / 2);
  const slab = add(cg, std('#ffffff', .94, 0, { map: C.scan('plaster.jpg', .42, .42, 0), normalMap: C.scan('plaster-n.jpg', .42, .42), normalScale: new T.Vector2(.5, .5) }), 0, H + .28, 0, false);
  const lampG = new T.CircleGeometry(.085, 20); lampG.rotateX(PI / 2);
  const spots = []; outline.forEach(([x, z], i) => { if (i % 10 === 5) spots.push([x * .8, z * .83]); });
  const lamps = new T.InstancedMesh(lampG, lit('#fff3ea', 1.6), spots.length); spots.forEach(([x, z], i) => lamps.setMatrixAt(i, new T.Matrix4().makeTranslation(x, H - .006, z))); scene.add(lamps);

  // liquid mirror: a real reflection of the room, rippled
  const MY = H + .2, rt = new T.WebGLRenderTarget(768, 768, { type: T.HalfFloatType, samples: 2 });
  const mm = new T.ShaderMaterial({
    uniforms: { t: { value: rt.texture }, m: { value: new T.Matrix4() }, time: { value: 0 }, k: { value: 1 } }, side: T.DoubleSide,
    vertexShader: 'uniform mat4 m;varying vec4 q;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=m*p;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D t;uniform float time,k;varying vec4 q;varying vec3 w;
      vec2 rip(vec2 p){p*=1.5;float s=time*.12;return vec2(sin(p.x*1.7+sin(p.y*1.3+s)*1.8)+.5*sin(p.y*3.9+p.x*1.1-s),cos(p.y*1.6+sin(p.x*1.5-s)*1.7)+.5*cos(p.x*4.3-p.y+s));}
      void main(){vec2 r=rip(w.xz);vec2 u=q.xy/q.w+r*.022*k;vec3 c=texture2D(t,clamp(u,.002,.998)).rgb;
      float g=pow(.5+.25*(r.x+r.y)*.6,3.);gl_FragColor=vec4(c*vec3(.90,.87,.89)+g*.10,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const mirrors = holes.map(h => { const g = new T.ShapeGeometry(new T.Shape(h)); g.rotateX(PI / 2); const o = new T.Mesh(g, mm); o.position.y = MY; scene.add(o); return o; });
  const vc = new T.PerspectiveCamera(), hideInMirror = S.hideInMirror = [slab, lamps, ...mirrors];
  const mirrored = (cam, h, rt, m, hide, w, ht) => {
    vc.fov = cam.fov; vc.aspect = cam.aspect; vc.near = .1; vc.far = 60; vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), p = cam.position;
    f.y *= -1; u.y *= -1; vc.position.set(p.x, 2 * h - p.y, p.z); vc.up.copy(u); vc.lookAt(p.x + f.x, 2 * h - p.y + f.y, p.z + f.z); vc.updateMatrixWorld();
    m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    hide.forEach(o => o.visible = false); R0.setRenderTarget(rt); R0.clear(); R0.render(scene, vc); R0.setRenderTarget(null); hide.forEach(o => o.visible = true);
  };
  const R0 = renderer, rf = new T.WebGLRenderTarget(512, 512, { type: T.HalfFloatType }), underFloor = [...floors]; fr.t.value = rf.texture; S.floorMirror = !touch;
  S.reflect = (cam, time) => {
    mm.uniforms.time.value = time; if (cam.position.y > MY) return; S.far && S.far(true); const env = fr.k.value; fr.k.value = 0;
    mirrored(cam, MY, rt, mm.uniforms.m.value, hideInMirror);
    if (S.floorMirror && cam.position.z < 13.4) { mirrored(cam, 0, rf, fr.m.value, underFloor); fr.k.value = 1; } S.far && S.far(false);
  };
  S.setMirror = n => rt.setSize(n, n);

  // ---------- lettering ----------
  const word = (g, s, x, y, px, col = '#fff') => { g.font = `${px}px Italiana, Didot, "Bodoni 72", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = col; g.lineWidth = px * .028; g.lineJoin = 'round'; g.fillText(s, x, y); g.strokeText(s, x, y); };
  const sign = (s, w, h, px) => { const m = lit('#fff', 1.15, { transparent: true, map: canvas(2048, Math.round(2048 * h / w), (g, W, HH) => word(g, s, W / 2, HH / 2, px)), depthWrite: false }); return new T.Mesh(new T.PlaneGeometry(w, h), m); };

  // ---------- street front ----------
  {
    const f = new T.Shape(); f.moveTo(-9, 0); f.lineTo(-9, 5.9); f.lineTo(9, 5.9); f.lineTo(9, 0); f.closePath();
    const arch = (c, w, h) => { const p = new T.Path(); p.moveTo(c - w, 0.001); p.lineTo(c - w, h - w); p.absarc(c, h - w, w, PI, 0, true); p.lineTo(c + w, 0.001); p.closePath(); return p; };
    const win = (c, w, y0, y1, r) => { const p = new T.Path(); p.moveTo(c - w + r, y0); p.lineTo(c + w - r, y0); p.absarc(c + w - r, y0 + r, r, -PI / 2, 0); p.absarc(c + w - r, y1 - r, r, 0, PI / 2); p.absarc(c - w + r, y1 - r, r, PI / 2, PI); p.absarc(c - w + r, y0 + r, r, PI, PI * 1.5); return p; };
    f.holes.push(arch(0, DOOR, 3.15), win(-3.7, 1.35, .45, 3.35, .7), win(3.7, 1.35, .45, 3.35, .7));
    const face = add(new T.ExtrudeGeometry(f, { depth: .3, bevelEnabled: false, curveSegments: 24 }), std('#17131a', .22), 0, 0, 13.5, false);
    const t = new T.Shape(); t.moveTo(-2.2, 0); t.lineTo(-2.2, 4.2); t.lineTo(2.2, 4.2); t.lineTo(2.2, 0); t.closePath(); t.holes.push(arch(0, DOOR, 3.15));
    add(new T.ExtrudeGeometry(t, { depth: 1.75, bevelEnabled: false, curveSegments: 24 }), pink, 0, 0, 11.8, false);
    for (const s of [-1, 1]) { // window boxes
      const b = new T.BoxGeometry(2.9, 3.3, 1.25); const o = add(b, std(s < 0 ? '#e07b9a' : '#efe4de', .8, 0, { side: T.BackSide, emissive: s < 0 ? '#d2406e' : '#f7e9e2', emissiveIntensity: .35 }), 3.7 * s, 1.9, 12.87, false); o.receiveShadow = false;
      S.shows.push({ look: s < 0 ? 'halo' : 'gown', hex: s < 0 ? COLORS.noir.hex : COLORS.rose.hex, x: 3.7 * s, y: .45, z: 12.95, ry: -.18 * s, scale: s < 0 ? 1.18 : 1.18 });
    }
    const n = sign('NIOR MYSTIQUE', 5, .72, 270); n.position.set(0, 4.35, 13.83); scene.add(n);
    const r = add(C.ring(.42, .07, 10), lit('#fff', 1.15), 0, 5.2, 13.84, false);
    const street = new T.PlaneGeometry(60, 30); street.rotateX(-PI / 2); add(street, std('#2a2328', .38), 0, -.012, 27.8, false);
    const g = canvas(256, 256, (c, w) => { const q = c.createRadialGradient(w / 2, 0, 10, w / 2, 0, w); q.addColorStop(0, 'rgba(255,196,206,.75)'); q.addColorStop(1, 'rgba(210,64,110,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    const p = new T.PlaneGeometry(9, 6); p.rotateX(-PI / 2); const gl = new T.Mesh(p, new T.MeshBasicMaterial({ map: g, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .55 })); gl.position.set(0, .004, 16.8); scene.add(gl);
    hideInMirror.push(face, n, r, gl);
  }

  // ---------- soft contact shadows ----------
  const soft = canvas(128, 128, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, w * .28, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(40,18,24,.62)'); q.addColorStop(1, 'rgba(40,18,24,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  const softM = new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }), softG = new T.PlaneGeometry(1, 1); softG.rotateX(-PI / 2);
  S.ground = (x, z, r, y = .012) => { if (z < 12) return; const m = new T.Mesh(softG, softM); m.position.set(x, y, z); m.scale.set(r * 2.7, 1, r * 2.7); m.renderOrder = 1; scene.add(m); };
  const block = (x, z, r) => S.blocks.push([x, z, r]);
  const plinth = (x, z, r, h, m = white) => { add(cyl(r, h), m, x, h / 2 + .03, z); add(cyl(r * .94, .03), chrome, x, .015, z); S.ground(x, z, r); block(x, z, r + .28); };
  S.plinth = plinth;

  // ---------- bags (instanced everywhere, plus one hero) ----------
  const bagSpots = [], cols = ['rose', 'noir', 'silver', 'wine', 'blush', 'pearl'];
  const putBag = (x, y, z, ry, s = 1, c) => bagSpots.push([x, y, z, ry, s, c || cols[bagSpots.length % cols.length]]);

  // hero podium for the real swimsuit
  { const x = 0, z = 4.2; add(cyl(1.75, .1, 96), chrome, x, .05, z); add(cyl(1.45, .16, 96), pink, x, .18, z); S.ground(x, z, 1.8); block(x, z, 2.05);
    const halo = new T.TorusGeometry(1.3, .035, 12, 96); halo.rotateX(PI / 2); add(halo, lit('#fff', 1.4), x, 3.2, z, false);
    for (const a of [.5, 2.6, 4.7]) add(cyl(.006, 1.5, 6), chrome, x + Math.cos(a) * 1.3, 3.95, z + Math.sin(a) * 1.3, false);
    const r = add(C.ring(.5, .06, 12), std('#e9e4e6', .08, 1), x, 3.2, z, false); S.spin.push([r, .35]); S.heroY = .26; }

  // display tower
  { const x = 0, z = -2.6, drum = (y0, y1, r, m) => add(cyl(r, y1 - y0, 96), m, x, (y0 + y1) / 2, z);
    drum(0, .1, 1.75, chrome); drum(.1, .85, 1.5, pink); drum(1.42, 1.86, 1.5, pink); drum(2.42, 2.5, 1.5, pink); drum(3.12, 3.2, 1.5, pink); drum(3.2, 4.72, .5, chrome); drum(.85, 3.1, .5, chrome);
    for (const [y, h] of [[1.40, .02], [2.40, .02]]) add(cyl(1.35, h, 64), lit('#ffe9ee', 1.3), x, y, z, false);
    const band = canvas(4096, 256, (g, w, h) => { g.fillStyle = PINK; g.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { word(g, 'NIOR MYSTIQUE', (i + .43) * w / 3, h * .53, 148); C.drawRing(g, (i + .93) * w / 3, h / 2, 66, '#fff', 8); } }, { wrapS: T.RepeatWrapping });
    const b = add(new T.CylinderGeometry(1.56, 1.56, .64, 96, 1, true), std('#fff', .35, 0, { map: band, emissive: '#fff', emissiveMap: band, emissiveIntensity: .35 }), x, 2.81, z); S.spin.push([b, .09]);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const a = (i + j * .5) / 9 * PI * 2; putBag(x + Math.sin(a) * 1.14, [.85, 1.86][j], z + Math.cos(a) * 1.14, a, 1.15); }
    S.ground(x, z, 1.8); block(x, z, 2.05);
    const pick = add(cyl(1.55, 2.4, 24), new T.MeshBasicMaterial(), x, 1.3, z, false); pick.visible = false; pick.userData.piece = 'bag'; S.picks.push(pick); }

  // checkout drum
  { const x = 6.1, z = -7.4, G = new T.Group(); G.position.set(x, 0, z); G.rotation.y = -.72; scene.add(G); const a0 = -.82, w = 1.64, r = 1.95;
    const part = (g, m, y, cast = true) => add(g, m, 0, y, 0, cast, G);
    part(cyl(r, 1.02, 96), gloss, .51); part(cyl(r, 1.5, 96), gloss, 3.2);
    part(new T.CylinderGeometry(r, r, 1.45, 72, 1, true, a0 + w, PI * 2 - w), std(INK, .16, 0, { side: T.DoubleSide }), 1.74);
    part(new T.CylinderGeometry(r * .82, r * .82, 1.45, 48, 1, true, a0 - .5, w + 1), lit(PINK, 1.25, { side: T.BackSide }), 1.74, false).rotation.y = PI;
    for (const s of [-1, 1]) { const e = part(cyl(.05, 1.45, 16), chrome, 1.74); e.position.x = Math.sin(w / 2) * r * s * .99; e.position.z = Math.cos(w / 2) * r * .99; }
    const t = canvas(2048, 400, (g, W, h) => { word(g, 'NIOR MYSTIQUE', W / 2, h / 2, 215); });
    const s = part(new T.CylinderGeometry(r + .012, r + .012, .55, 64, 1, true, -.72, 1.44), lit('#fff', 1.15, { map: t, transparent: true, depthWrite: false }), 3.05, false); s.renderOrder = 2;
    const box = (sx, sy, sz, m, px, py, pz, ry = 0) => { const o = add(new T.BoxGeometry(sx, sy, sz), m, px, py, pz, true, G); o.rotation.y = ry; return o; };
    for (const [px, h, c] of [[-.75, .42, white], [-.42, .3, pink], [.8, .36, gloss]]) { box(h * .75, h, .16, c, px, 1.02 + h / 2, 1.25, px * .3); const q = add(C.ring(h * .2, .1, 6), c === white ? gloss : chrome, px, 1.02 + h * .5, 1.36, false, G); q.rotation.y = px * .3; const hd = add(new T.TorusGeometry(h * .2, .008, 6, 20, PI), chrome, px, 1.02 + h, 1.25, false, G); hd.rotation.y = px * .3; }
    box(.42, .28, .03, dark, .2, 1.24, 1.3, .1); add(cyl(.09, .02, 24), dark, .2, 1.03, 1.3, true, G);
    S.ground(x, z, 2); block(x, z, 2.3); S.till = [x, z]; }

  // bubble sofa on a chrome disc
  { const x = -5.9, z = -6.9, m = new T.MeshPhysicalMaterial({ color: '#a82a52', roughness: .95, sheen: 1, sheenRoughness: .35, sheenColor: new T.Color('#ff9fbd') }); m.normalMap = C.weave('velvet', 1.6, 1); m.normalScale = new T.Vector2(.8, .8); C.threads(m, 'velvet', 1); add(cyl(2.25, .08, 96), chrome, x, .04, z); S.ground(x, z, 2.3); block(x, z, 2.1);
    const p = []; for (const [n, r, y, s] of [[13, 1.46, .32, .40], [10, 1.02, .62, .39], [6, .56, .86, .37], [1, 0, 1.06, .36]]) for (let i = 0; i < n; i++) { const a = (i + n * .13) / n * PI * 2; p.push([Math.cos(a) * r, y, Math.sin(a) * r, s * (.92 + rnd() * .16)]); }
    const I = new T.InstancedMesh(new T.SphereGeometry(1, 28, 20), m, p.length), M = new T.Matrix4(); p.forEach((q, i) => { M.makeScale(q[3], q[3] * .88, q[3]); M.setPosition(x + q[0], q[1] + .08, z + q[2]); I.setMatrixAt(i, M); }); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; scene.add(I); }

  // coloured tubes across the back
  { const ms = [chrome, std('#5e0f27', .25), pink, gloss, std('#eba9ba', .3), chrome, std('#5e0f27', .25), gloss, pink, std('#eba9ba', .3), chrome]; const r = .46;
    ms.forEach((m, i) => { const x = (i - 5) * .98, z = -11.05 + Math.abs(i - 5) * .055, up = i % 2, gaps = up ? [[1.05, 1.6], [2.2, 2.75]] : [[1.5, 2.05]]; let y = 0;
      for (const [a, b] of [...gaps, [H, H]]) { if (a > y) add(cyl(r, a - y, 40), m, x, (a + y) / 2, z); if (b > a) { add(cyl(.1, b - a, 20), lit('#ffe3ea', 1.2), x, (a + b) / 2, z - .22, false); putBag(x, a, z + .12, 0, .95); } y = b; } });
    for (let i = 0; i < 5; i++) S.ground((i - 2) * 2.1, -10.9, .8); }

  // curved rails with hanging clothes on the left wall
  { const drape = (len, W, seed, slv) => { const Vv = C.V, w = v => { let i = 0; while (i < W.length - 2 && v > W[i + 1][0]) i++; const t = Math.min(1, (v - W[i][0]) / (W[i + 1][0] - W[i][0])), e = t * t * (3 - 2 * t); return W[i][1] + (W[i + 1][1] - W[i][1]) * e; };
      const g = [C.grid(34, 44, (u, v) => { const a = -u * PI * 2, q = w(v), x = Math.cos(a) * q, d = .010 + .016 * Math.min(1, v * 6) + .008 * v; return Vv(x, -len * v - .055 * Math.pow(Math.abs(x) / .2, 1.3) * (1 - v), Math.sin(a) * d + (.004 + .020 * v) * Math.sin(x * (34 + seed * 5) + seed * 2 + v * 2) + .02 * v * (N(x * 9, v * 3, seed) - .5)); }, 1, len / .5)];
      if (slv) for (const s of [-1, 1]) g.push(C.tube([Vv(s * .17, -.05, 0), Vv(s * .215, -.12, .004), Vv(s * .225, -.32, .012), Vv(s * .215, -slv, .02)], [.02, .05, .042, .036], { flat: .45, rows: 24, cols: 14, add: (v, a) => .010 * C.crease(a, v, 2, 2.5, seed) })); return C.merge(g); };
    const kinds = [drape(1.12, [[0, .185], [.12, .175], [.38, .13], [1, .25]], 1), drape(.70, [[0, .2], [.15, .20], [1, .20]], 2, .58), drape(1.05, [[0, .16], [.1, .17], [1, .19]], 3), drape(.98, [[0, .2], [.2, .19], [.5, .17], [1, .23]], 4, .62), drape(.62, [[0, .19], [.2, .18], [1, .19]], 5, .5)], fab = ['satin', 'knit', 'twill', 'vinyl', 'leather'].map(k => { const m = C.cloth(k, .9, .5); m.side = T.DoubleSide; return m; });
    const items = [[], [], [], [], []], hooks = [], seq = ['noir', 'noir', 'wine', 'rose', 'rose', 'blush', 'pearl', 'pearl', 'silver', 'noir'];
    const rail = (pts) => { const c = new T.CatmullRomCurve3(pts), L = c.getLength(); add(new T.TubeGeometry(c, 40, .02, 10), chrome); for (const e of [pts[0], pts[pts.length - 1]]) add(cyl(.02, e.y, 12), chrome, e.x, e.y / 2, e.z);
      const n = Math.floor(L / .098) - 3; for (let i = 0; i < n; i++) { const t = (i + 2) / (n + 3); const p = c.getPointAt(t), d = c.getTangentAt(t), k = Math.floor(i / 3) % 5; items[k].push([p, Math.atan2(d.x, d.z) + (rnd() - .5) * .34, seq[(i / 2 | 0) % seq.length]]); hooks.push(p); } };
    const V = (x, y, z) => new T.Vector3(x, y, z);
    rail([V(-9.1, 1.72, 9.0), V(-8.95, 1.80, 7.4), V(-9.1, 1.82, 5.6), V(-9.2, 1.72, 4.4)]); rail([V(-9.2, 1.72, 3.6), V(-9.05, 1.82, 2.2), V(-9.0, 1.80, .4), V(-9.2, 1.72, -.8)]);
    const D = new T.Object3D(); kinds.forEach((g, k) => { const I = new T.InstancedMesh(g, fab[k], items[k].length); items[k].forEach(([p, ry, c], i) => { D.position.set(p.x, p.y - .1, p.z); D.rotation.y = ry; D.updateMatrix(); I.setMatrixAt(i, D.matrix); I.setColorAt(i, new T.Color(COLORS[c].hex)); }); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; scene.add(I); });
    const hk = new T.InstancedMesh(cyl(.004, .12, 5), chrome, hooks.length); hooks.forEach((p, i) => hk.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, p.y - .06, p.z))); hk.frustumCulled = false; scene.add(hk);
    const big = add(C.ring(.95, .055, 12), std('#e9e4e6', .1, 1), -9.62, 3.05, 1.9, false); big.rotation.y = PI / 2; }

  // glowing niches with bags on the right wall
  { const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0); s.absarc(x + w - r, y + h - r, r, 0, PI / 2); s.absarc(x + r, y + h - r, r, PI / 2, PI); s.absarc(x + r, y + r, r, PI, PI * 1.5); return s; };
    for (const [y, z, w] of [[2.85, 1.4, 7.4], [1.95, 1.4, 7.4], [1.05, 1.4, 7.4]]) {
      const o = rr(w, .74, .37), i = rr(w - .1, .64, .32); o.holes.push(i);
      const fr = add(new T.ExtrudeGeometry(o, { depth: .3, bevelEnabled: false, curveSegments: 16 }), white, 9.95, y, z, false); fr.rotation.y = -PI / 2;
      const bk = add(new T.ShapeGeometry(rr(w - .1, .64, .32), 16), lit(y === 1.95 ? '#f3a3ba' : '#fff0ec', 1), 9.8, y, z, false); bk.rotation.y = -PI / 2;
      for (let k = 0; k < 9; k++) putBag(9.72, y - .32, z + (k - 4) * .76, -PI / 2, 1.25); }
    const pick = add(new T.BoxGeometry(.4, 2.8, 7.4), new T.MeshBasicMaterial(), 9.8, 1.95, 1.4, false); pick.visible = false; pick.userData.piece = 'bag'; S.picks.push(pick);
    // posters of the real swimsuit over the sofa
    [['black', -4.4], ['pink', -2.6]].forEach(([k, z]) => { const t = new T.TextureLoader().load(PHOTOS[k]); t.colorSpace = T.SRGBColorSpace; const s = rr(1.42, 2.1, .4), g = new T.ShapeGeometry(s, 16), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 1.42 + .5, u.getY(i) / 2.1 + .5);
      const o = add(g, lit('#fff', .95, { map: t }), -9.66, 2.0, z, false); o.rotation.y = PI / 2; const f = rr(1.52, 2.2, .45); f.holes.push(rr(1.42, 2.1, .4)); const e = add(new T.ExtrudeGeometry(f, { depth: .09, bevelEnabled: false }), gloss, -9.74, 2.0, z, false); e.rotation.y = PI / 2; const p = o; p.userData.piece = 'suit'; p.userData.color = k === 'black' ? 'noir' : 'rose'; S.picks.push(p); }); }

  // bag stand
  { const x = 4.1, z = -1.6; add(cyl(.62, .8, 64), new T.MeshStandardMaterial({ color: '#fbe9ee', roughness: .1, transparent: true, opacity: .38 }), x, .45, z, false); add(cyl(.64, .06, 64), chrome, x, .87, z); add(cyl(.66, .06, 64), chrome, x, .03, z); S.ground(x, z, .66); block(x, z, .95);
    const g = C.bag(), G = new T.Group(); G.position.set(x, .9, z); G.scale.setScalar(1.7); G.rotation.y = .1; scene.add(G); const m = std(COLORS.rose.hex, .36, 0, { normalMap: C.weave('leather', 1, 1), normalScale: new T.Vector2(.55, .55) }); add(g.body, m, 0, 0, 0, true, G); add(g.metal, C.metal, 0, 0, 0, true, G); S.bag = { group: G, tint: c => m.color.set(c), y: .25, h: .85 }; }

  // shelf bags stand in lit niches, so only the others throw a shadow
  { const g = C.bag(), bm = std('#fff', .36, 0, { normalMap: C.weave('leather', 1, 1), normalScale: new T.Vector2(.55, .55) }), D = new T.Object3D();
    for (const shelf of [true, false]) { const L = bagSpots.filter(q => (q[0] > 9.5) === shelf), b = new T.InstancedMesh(g.body, bm, L.length), m = new T.InstancedMesh(g.metal, C.metal, L.length);
      L.forEach(([x, y, z, ry, s, c], i) => { D.position.set(x, y, z); D.rotation.y = ry; D.scale.setScalar(s); D.updateMatrix(); b.setMatrixAt(i, D.matrix); m.setMatrixAt(i, D.matrix); b.setColorAt(i, new T.Color(COLORS[c].hex)); });
      b.castShadow = !shelf; b.receiveShadow = true; b.frustumCulled = m.frustumCulled = false; scene.add(b, m); } }

  // hidden charms
  { const g = C.ring(.11, .1, 8); [[-7.6, .95, 9.0], [8.6, 1.2, -4.2], [-3.4, .8, -9.4], [3.5, 1.1, -9.6], [6.4, .7, 8.9]].forEach(([x, y, z], i) => { const o = add(g, std('#ff5c92', .2, .6, { emissive: '#d2406e', emissiveIntensity: .7 }), x, y, z, false); const k = add(new T.SphereGeometry(.3, 8, 8), new T.MeshBasicMaterial(), 0, 0, 0, false, o); k.visible = false; k.userData.charm = i; S.picks.push(k); S.charms.push(o); }); }

  // ---------- light ----------
  const DAY = { hemi: .85, sun: 2.3, p1: 7, p2: 12, env: .72 }, NIGHT = { hemi: .07, sun: .34, p1: 22, p2: 17, env: .42 }; let now = DAY;
  const hemi = new T.HemisphereLight('#fff8f1', '#cdb9ae', DAY.hemi), sun = new T.DirectionalLight('#fff0e2', DAY.sun), p1 = new T.PointLight('#ff4f8b', DAY.p1, 7), p2 = new T.PointLight('#ffb6c8', DAY.p2, 8), KEY = new T.Vector3(4.5, 13, 8), aim = sun.target;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .014; sun.shadow.radius = 6; scene.add(hemi, sun, aim, p1, p2); p1.position.set(4.3, 1.9, -5.6);
  const frame = (d, c, r) => { sun.shadow.normalBias = r < 5 ? .003 : .014; sun.shadow.bias = r < 5 ? -.0006 : -.0004; aim.position.copy(c); sun.position.copy(d).setLength(17).add(c); aim.updateMatrixWorld(); sun.updateMatrixWorld(); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .5, far: 34 }); sun.shadow.camera.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; };
  const mid = new T.Vector3(0, 0, .5), dome = (i, n) => { const u = (i + .5) / n, r = Math.sqrt(u) * .95, a = i * 2.39996; return new T.Vector3(r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)); };
  S.lightBack = () => { hemi.intensity = now.hemi; sun.intensity = now.sun; frame(KEY, mid, 14.5); }; S.lightBack();
  // photo render: two samples in five come from the wide lamp overhead, the rest from the whole ceiling
  S.lightSample = (i, n, c) => { const key = i % 5 < 2; hemi.intensity = now.hemi * .30; const d = dome((i * 7) % n, n); if (key) { d.multiplyScalar(.42).add(KEY.clone().normalize()); d.y = Math.max(.3, d.y); sun.intensity = now.sun * 2.5; } else sun.intensity = now.hemi * .70 * 1.5 / .6; frame(d, c, 3.6); };
  // how much of the ceiling each bit of floor can see
  S.bakeFloor = () => {
    const n = touch ? 40 : 80, g = new T.PlaneGeometry(24, 28); g.rotateX(-PI / 2); const m = new T.MeshLambertMaterial({ color: '#fff', transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }), o = new T.Mesh(g, m); o.position.y = .01; o.receiveShadow = true; scene.add(o);
    const cam = new T.OrthographicCamera(-12, 12, 14, -14, .98, 1.02); cam.position.y = 1.01; cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const keep = [scene.background, p1.intensity, p2.intensity, sun.color.clone(), renderer.autoClear, sun.shadow.radius]; scene.background = null; hemi.intensity = p1.intensity = p2.intensity = 0; sun.color.set('#fff'); sun.shadow.radius = 3; floors.forEach(f => f.visible = false); lampsOff(true);
    renderer.setRenderTarget(aoRT); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; sun.intensity = PI * 1.5 / n; for (let i = 0; i < n; i++) { frame(dome(i, n), mid, 15); renderer.render(scene, cam); } renderer.setRenderTarget(null);
    [scene.background, p1.intensity, p2.intensity, , renderer.autoClear, sun.shadow.radius] = keep; sun.color.copy(keep[3]); floors.forEach(f => f.visible = true); lampsOff(false); scene.remove(o); g.dispose(); m.dispose(); S.lightBack();
  };
  const glowy = []; const lampsOff = on => { if (!glowy.length) scene.traverse(o => { if (o.isMesh && o.material.isMeshBasicMaterial && o.visible) glowy.push(o); }); glowy.forEach(o => o.visible = !on); };
  scene.background = new T.Color('#0f0a0d');
  // reflections and bounce light come from a picture of the store itself
  const cube = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }), cc = new T.CubeCamera(.1, 60, cube); cc.position.set(.2, 1.9, .9); let envRT;
  S.applyEnv = () => { const seen = new Set(); scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); m.envMapIntensity = now.env * (m.metalness > .5 ? 1.5 : 1); } }); };
  S.capture = () => { const pm = new T.PMREMGenerator(renderer), k = fr.k.value; fr.k.value = 0; S.applyEnv(); for (let i = 0; i < 2; i++) { S.far && S.far(true); mirrors.forEach(m => m.visible = false); cc.update(renderer, scene); mirrors.forEach(m => m.visible = true); S.far && S.far(false); const e = pm.fromCubemap(cube.texture); scene.environment = e.texture; envRT && envRT.dispose(); envRT = e; } fr.k.value = k; pm.dispose(); };
  S.setNoir = on => { now = on ? NIGHT : DAY; S.lightBack(); hemi.color.set(on ? '#b06a92' : '#fff8f1'); p1.intensity = now.p1; p1.distance = on ? 13 : 7; p2.intensity = now.p2; p2.position.set(on ? -3.5 : 0, on ? 3 : 2.7, on ? 3 : 13); p2.distance = on ? 15 : 8; p2.color.set(on ? '#ff3d86' : '#ffb6c8'); S.capture(); };
  p2.position.set(0, 2.7, 13);

  // where feet may go
  S.free = (x, z) => {
    const inside = Math.pow(Math.abs(x) / 8.7, 4) + Math.pow(Math.abs(z) / 10.7, 4) < 1, hall = Math.abs(x) < .95 && z > 9.5 && z < 14.6, out = Math.abs(x) < 6 && z > 14.2 && z < 25;
    return (inside || hall || out) && S.blocks.every(b => (x - b[0]) ** 2 + (z - b[1]) ** 2 > b[2] ** 2);
  };
  return S;
};
