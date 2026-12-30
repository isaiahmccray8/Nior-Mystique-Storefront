// Film-like colour, and the slow "photo" render that builds up soft light when the camera holds still.
window.GRADE = `
vec3 nmGrade(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,vec3(1e-6));
  vec3 x=clamp((log2(c)+12.47393)/16.5,0.,1.),a=x*x,b=a*a;
  c=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
  c=pow(max(c,vec3(0.)),vec3(1.30));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.32)*1.16;
  c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return pow(clamp(c,0.,1.),vec3(2.2));}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE + 'vec3 CustomToneMapping( vec3 color ) { return nmGrade( color * toneMappingExposure ); }');

window.Photo = (R, scene, S) => {
  const T = THREE, half = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, ...o }), one = half({ samples: 4 }), sum = half({ depthBuffer: false });
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const sh = f => new T.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 1 }, e: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;uniform float a,e;varying vec2 v;' + f, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const add = sh('void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(24.)),a);}');
  // out: graded, with the faint falloff and grain of a lens
  const out = sh(GRADE + 'void main(){vec3 c=nmGrade(texture2D(t,v).rgb*e);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(.41666))-.055,step(.0031308,c));gl_FragColor=vec4(c,a);}');
  const put = (m, t, a, to) => { m.uniforms.t.value = t.texture; m.uniforms.a.value = a; m.uniforms.e.value = R.toneMappingExposure; quad.material = m; const c = R.autoClear; R.autoClear = false; R.setRenderTarget(to); R.render(qs, qc); R.setRenderTarget(null); R.autoClear = c; };
  let n = 0; const N = matchMedia('(pointer:coarse)').matches ? 40 : 72, P = { N, get n() { return n; } };
  P.reset = () => { if (n) S.lightBack(); n = 0; };
  P.size = (w, h) => { one.setSize(w, h); sum.setSize(w, h); P.reset(); };
  // one more sample: light from a new direction, camera moved a hair across the lens
  P.step = (cam, focus) => {
    if (n >= N) return true; S.lightSample(n, N, focus.point);
    const p = cam.position.clone(), q = cam.quaternion.clone(), r = .011 * focus.dist * Math.sqrt((n + .5) / N), a = n * 2.39996, d = new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(q), f = new T.Vector3(0, 0, -focus.dist).applyQuaternion(q).add(p);
    cam.position.add(d); cam.up.set(0, 1, 0); cam.lookAt(f); const v = cam.view; const jx = ((n * .7549) % 1) - .5, jy = ((n * .5698) % 1) - .5; if (v && v.enabled) { v.offsetX += jx; v.offsetY += jy; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    R.setRenderTarget(one); R.render(scene, cam); R.setRenderTarget(null); put(add, one, 1 / ++n, sum);
    if (v && v.enabled) { v.offsetX -= jx; v.offsetY -= jy; cam.updateProjectionMatrix(); } cam.position.copy(p); cam.quaternion.copy(q); cam.updateMatrixWorld(); if (n >= N) S.lightBack(); return false;
  };
  P.show = () => put(out, sum, Math.min(1, Math.max(0, (n - 5) / 14)), null);
  // small still picture of a scene, for the outfit cards
  const small = half({ samples: 4 }), flat = new T.WebGLRenderTarget(4, 4);
  P.still = (sc, cam, w, h) => { small.setSize(w, h); flat.setSize(w, h); R.setRenderTarget(small); R.render(sc, cam); put(out, small, 1, flat); const b = new Uint8Array(w * h * 4); R.readRenderTargetPixels(flat, 0, 0, w, h, b); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h); for (let y = 0; y < h; y++) I.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < I.data.length; i += 4) I.data[i] = 255; g.putImageData(I, 0, 0); return c.toDataURL('image/jpeg', .86); };
  return P;
};
