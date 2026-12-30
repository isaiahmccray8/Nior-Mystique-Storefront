// Walking, tapping, the piece panel, charms and the frame loop.
(async () => {
  const $ = id => document.getElementById(id), T = window.THREE, PI = Math.PI;
  const fail = m => { $('wait').hidden = false; $('wt').textContent = m; };
  if (!T) return fail('The 3D part could not load. Check your connection and open the page again.');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
  document.body.classList.toggle('touch', touch);
  try { await Promise.race([Promise.all([document.fonts.load('100px Italiana', 'NIOR MYSTIQUE'), document.fonts.load('500 16px Jost')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }

  let R; try { R = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { return fail('This browser cannot show 3D. Try the latest Safari or Chrome.'); }
  R.toneMapping = T.CustomToneMapping; R.toneMappingExposure = 1.42; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .08, 70); cam.rotation.order = 'YXZ';
  const say = async t => { $('wt').textContent = t; await new Promise(r => setTimeout(r, 30)); }; await say('Opening the store…');
  const S = buildStore(scene, R), photo = Photo(R, scene, S);

  // ---------- the models ----------
  const PIECE = {}, HOME = {}, first = {}; CATALOG.forEach(c => { PIECE[c.id] = c; first[c.id] = c.colors[0]; });
  const hex = o => Object.fromEntries(CATALOG.map(c => [c.id, COLORS[o[c.id] || first[c.id]].hex]));
  const SPOT = { // x, z, direction it faces, plinth height
    left: [-.62, 4.3, -.16], right: [.62, 4.3, .16], a: [-7.0, 6.6, PI / 2 + .1, .16], b: [-7.2, 2.9, PI / 2, .16], c: [-7.0, -.9, PI / 2 - .1, .16], d: [-2.1, -8.0, .1, .16], e: [2.2, -8.0, -.1, .16], f: [7.0, -1.2, -PI / 2 + .1, .16], g: [7.2, 2.6, -PI / 2, .16], h: [7.0, 6.4, -PI / 2 - .1, .16] };
  const P = {}, order = [], every = [];
  const dress = m => m.fig.set({ ...m.look.wear, color: hex(m.look.color), skin: m.look.skin, hair: m.look.hair });
  const copy = o => JSON.parse(JSON.stringify(o));
  // a look from storage is only used if every part of it still exists
  const sound = l => { if (!l || typeof l !== 'object' || !l.wear) return null; const ok = (i, s) => PIECE[i] && PIECE[i].slot === s, w = ok(l.wear.full, 'full') ? { full: l.wear.full } : ok(l.wear.top, 'top') && ok(l.wear.bottom, 'bottom') ? { top: l.wear.top, bottom: l.wear.bottom } : null; if (!w) return null; const color = {}; for (const k in l.color || {}) if (PIECE[k] && PIECE[k].colors.includes(l.color[k])) color[k] = l.color[k]; return { wear: w, color, skin: Clothes.SKIN[l.skin] ? l.skin : 'brown', hair: Clothes.HAIR[l.hair] ? l.hair : 'tail' }; };
  for (let i = 0; i < STANDS.length; i++) {
    const d = STANDS[i], [x, z, ry, h] = SPOT[d.id]; await say(`Dressing the models, ${i + 1} of ${STANDS.length}`); if (h) S.plinth(x, z, .58, h);
    const look = { wear: d.wear, color: d.color || {}, skin: d.skin, hair: d.hair }, fig = Clothes.mannequin({ ...look.wear, color: hex(look.color), skin: look.skin, hair: look.hair }, i % 4), g = fig.group; g.position.set(x, h ? h + .03 : S.heroY, z); g.rotation.y = ry; scene.add(g); every.push(fig);
    const k = new T.Mesh(new T.CylinderGeometry(.42, .42, 1.95, 10), new T.MeshBasicMaterial()); k.position.y = .95; k.visible = false; k.userData.stand = d.id; g.add(k); S.picks.push(k);
    P[d.id] = { id: d.id, name: d.name, fig, group: g, base: ry, look, start: copy(look) }; order.push(d.id); Object.values(d.wear).forEach(w => HOME[w] = HOME[w] || d.id);
  }
  for (const s of S.shows) { const f = Clothes.mannequin({ full: s.look, color: { ...hex({}), [s.look]: s.hex }, skin: s.look === 'gown' ? 'deep' : 'brown', hair: s.look === 'gown' ? 'afro' : 'tail' }, 1); f.group.position.set(s.x, s.y, s.z); f.group.rotation.y = s.ry; f.group.scale.setScalar(s.scale); scene.add(f.group); f.away = true; every.push(f); S.hideInMirror.push(f.group); }
  P.bag = { id: 'bag', bag: true, group: S.bag.group, base: .1, look: { color: {} } }; order.splice(6, 0, 'bag'); S.bag.tint(COLORS[first.bag].hex);
  { const k = new T.Mesh(new T.SphereGeometry(.45, 8, 8), new T.MeshBasicMaterial()); k.position.copy(S.bag.group.position).y += .2; k.visible = false; k.userData.stand = 'bag'; scene.add(k); S.picks.push(k); }
  S.picks.forEach(k => { if (k.userData.piece === 'bag') k.userData.stand = 'bag'; if (k.userData.piece === 'suit') k.userData.stand = 'left'; });
  S.far = on => every.forEach(f => { if (on) { f.was = f.isNear; f.near(false); } else f.near(f.was); });

  // the pictures of skin, hair and cloth have to be here before anything is photographed
  { const M = Clothes.mannequin; Clothes.ready(); for (let i = 0; i < 400 && M.loaded < M.wanted; i++) await say(`Bringing in the fabrics, ${M.loaded} of ${M.wanted}`); }
  // small pictures for the outfit cards
  const CARD = {}; {
    const sc = new T.Scene(), c = new T.PerspectiveCamera(24, .75, .1, 20), L = new T.DirectionalLight('#fff0e4', 2.6), f = Clothes.mannequin({ full: 'suit', color: hex({}), skin: 'brown', hair: 'tail' }, 0); sc.background = new T.Color('#cfc6c0'); L.position.set(2, 3, 3); sc.add(new T.HemisphereLight('#fff', '#c8b8ae', 1.7), L, f.group); sc.environment = null;
    const list = CATALOG.filter(p => p.slot !== 'bag'); for (let i = 0; i < list.length; i++) { const p = list[i]; if (i % 3 === 0) await say(`Hanging the clothes, ${i + 1} of ${list.length}`); f.set({ ...(p.slot === 'full' ? { full: p.id } : p.slot === 'top' ? { top: p.id, bottom: 'leggings' } : { top: 'tee', bottom: p.id }), color: { ...hex({}), ...(p.slot === 'bottom' ? { tee: '#e6dcd2' } : {}) }, skin: 'brown', hair: 'tail' }); const [y, z] = p.slot === 'full' ? [.93, 4.9] : p.slot === 'top' ? [1.27, 2.35] : [.58, 3.2]; c.position.set(.25, y + .08, z); c.lookAt(0, y, 0); CARD[p.id] = photo.still(sc, c, 168, 224); }
  }
  await say('Turning on the lights…'); every.forEach(f => f.near(false)); S.bakeFloor(); S.capture(); R.shadowMap.needsUpdate = true;

  // ---------- state ----------
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('nm-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('nm-' + k, JSON.stringify(v)); } catch (e) { } } };
  const list = v => Array.isArray(v) ? v : [];
  let looks = list(store.get('looks', [])).map(sound).filter(Boolean).slice(0, 12); const found = new Set(list(store.get('charms', [])).filter(i => S.charms[i]));
  const me = { x: 0, z: 21, yaw: 0, pitch: .06 }, vel = { x: 0, z: 0 }, keys = {}, joy = { x: 0, y: 0 };
  let mode = 'street', cur = null, tab = 'full', sel = null, goal = null, walk = null, noir = false, W = 1, H = 1, tall = false, off = { x: 0, y: 0 }, offTo = { x: 0, y: 0 }, tipT = 0, level = 0, tick = 0;
  const eye = 1.6, pos = new T.Vector3(me.x, eye, me.z), look = new T.Vector3();

  function size() {
    W = innerWidth; H = innerHeight; tall = W / H < .8; R.setPixelRatio(dpr); R.setSize(W, H, false); photo.size(Math.round(W * dpr), Math.round(H * dpr)); cam.aspect = W / H; cam.fov = tall ? 68 : 58;
    if (mode === 'street' && !goal) { me.z = tall ? 23.2 : 21; pos.set(0, eye, me.z); }
    cam.updateProjectionMatrix(); if (cur) focus(true);
  }
  let dpr = Math.min(devicePixelRatio || 1, touch ? 1.8 : 2);
  const tip = (t, ms = 5000) => { $('tip').textContent = t; $('tip').hidden = !t; clearTimeout(tipT); if (t) tipT = setTimeout(() => $('tip').hidden = true, ms); };
  const count = () => { $('cc').textContent = found.size + ' of 5'; $('mood').hidden = found.size < 5; S.charms.forEach((c, i) => c.visible = !found.has(i)); };
  const setNoir = on => { noir = on; S.setNoir(on); $('mood').setAttribute('aria-pressed', on); $('mood').textContent = on ? 'Lights on' : 'Noir mode'; };
  function take(i) { if (found.has(i)) return; found.add(i); store.set('charms', [...found]); count(); if (found.size === 5) { setNoir(true); tip('All five charms found. You unlocked Noir mode.', 7000); } else tip(`Charm found. ${5 - found.size} left.`); }
  const hud = () => { const w = mode === 'walk'; $('stick').hidden = !(w && touch); $('bar').hidden = mode === 'street' || (mode === 'piece' && tall); $('start').hidden = mode !== 'street'; $('piece').hidden = mode !== 'piece'; };

  // ---------- camera moves ----------
  const angle = (a, b) => { let d = (b - a) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };
  function glide(path, yaw, pitch, sec, done) { goal = { path: new T.CatmullRomCurve3([pos.clone(), ...path]), y0: me.yaw, dy: angle(me.yaw, yaw), p0: me.pitch, dp: pitch - me.pitch, t: still ? 1 : 0, sec, done }; walk = null; }
  const spot = { point: new T.Vector3(), dist: 3 }, fresh = () => { photo.reset(); R.shadowMap.needsUpdate = true; };
  function focus(quick) {
    const m = P[cur], g = m.group.position, box = $('piece').getBoundingClientRect(), low = innerWidth <= 760 && !(H <= 520 && W >= 560), pw = low ? W : W - box.width, ph = low ? H - box.height : H; offTo = low ? { x: 0, y: box.height / 2 } : { x: box.width / 2, y: 0 };
    let y = .25, h = .85; if (!m.bag) { const s = m.fig; y = s.y; h = s.h; if (tab === 'top') { y = 1.25; h = 1.05; } else if (tab === 'bottom') { y = .62; h = 1.3; } else if (tab === 'model') { y = 1.42; h = .95; } }
    const tan = Math.tan(cam.fov * PI / 360), d = Math.max(h * 1.12 / (2 * tan) * H / ph, (h > .9 ? .95 : .72) / (2 * tan) * H / pw), a = m.base, ty = g.y + y, to = new T.Vector3(g.x + Math.sin(a) * d, ty + .06, g.z + Math.cos(a) * d), mid = pos.clone().lerp(to, .5); mid.y = Math.max(eye, ty); spot.point.set(g.x, ty, g.z); spot.dist = d - .1;
    for (const [bx, bz, r] of S.blocks) if (r > 1.9) { const dx = mid.x - bx, dz = mid.z - bz, l = Math.hypot(dx, dz) || 1; if (l < r + .6) { mid.x = bx + dx / l * (r + .6); mid.z = bz + dz / l * (r + .6); } } // go around the tower and podium
    const near = pos.distanceTo(to) < 3 && mode === 'piece'; glide(quick || near ? [to] : [mid, to], a, -.06 / d, quick ? .5 : near ? .8 : Math.min(2.4, .8 + pos.distanceTo(to) * .13)); photo.reset();
  }
  const wornIn = (m, t) => m.bag ? 'bag' : t === 'full' ? m.look.wear.full || m.look.wear.top : t === 'model' ? sel : m.look.wear[t];
  function open(id, piece, quick) {
    if (cur && cur !== id) P[cur].group.rotation.y = P[cur].base; cur = id; const m = P[id];
    if (piece && !m.bag && PIECE[piece].slot !== 'bag') { tab = PIECE[piece].slot; if (!Object.values(m.look.wear).includes(piece)) wear(piece, true); } else if (!m.bag) tab = m.look.wear.full ? 'full' : 'top';
    sel = piece && !m.bag ? piece : wornIn(m, tab); mode = 'piece'; tip(''); paint(); hud(); focus(quick); showCard();
  }
  function close() { if (!cur) return; const m = P[cur]; m.group.rotation.y = m.base; fresh(); cur = null; mode = 'walk'; offTo = { x: 0, y: 0 };
    let x = pos.x, z = pos.z; for (let i = 0; i < 60 && !S.free(x, z); i++) { const a = i * 2.4, r = i * .07; x = pos.x + Math.cos(a) * r; z = pos.z + Math.sin(a) * r; }
    glide([new T.Vector3(x, eye, z)], me.yaw, 0, .6); hud(); }

  // ---------- dressing ----------
  const keepLooks = () => store.set('worn', Object.fromEntries(order.filter(i => i !== 'bag').map(i => [i, P[i].look])));
  function wear(id, quiet) { const m = P[cur], s = PIECE[id].slot, w = m.look.wear; if (s === 'full') m.look.wear = { full: id }; else m.look.wear = { top: s === 'top' ? id : w.top || m.top || 'tee', bottom: s === 'bottom' ? id : w.bottom || m.bottom || 'leggings' }; Object.assign(m, m.look.wear.top ? m.look.wear : {}); sel = id; dress(m); S.applyEnv(); keepLooks(); fresh(); if (!quiet) paint(); }

  // ---------- panel ----------
  const SKINS = { deep: 'Deep', brown: 'Brown', tan: 'Tan', light: 'Light' };
  function paint() {
    const m = P[cur], c = PIECE[sel], k = m.look.color[sel] || first[sel], model = tab === 'model' && !m.bag, x = $('cards').scrollLeft;
    $('tag').textContent = c.real ? 'Nior Mystique piece' : 'Mock-up'; $('tag').className = c.real ? 'real' : ''; $('tag').hidden = model; $('nm').textContent = model ? 'Model' : c.name; $('tx').textContent = model ? 'Pick a skin tone and hair.' : (!c.real && innerWidth <= 760 ? 'Mock-up. ' : '') + c.text;
    $('tabs').hidden = !!m.bag; for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.t === tab);
    const on = m.bag ? [] : Object.values(m.look.wear), cards = m.bag || model ? [] : CATALOG.filter(p => p.slot === tab); $('cards').hidden = !cards.length; if ($('cards').dataset.t !== tab) $('cards').dataset.t = ''; 
    if ($('cards').dataset.t === tab) for (const b of $('cards').children) b.setAttribute('aria-pressed', on.includes(b.dataset.p)); else { $('cards').innerHTML = cards.map(p => `<button data-p="${p.id}" aria-pressed="${on.includes(p.id)}"><img src="${CARD[p.id]}" alt=""><span>${p.short || p.name}</span></button>`).join(''); $('cards').dataset.t = tab; $('cards').scrollLeft = 0; }
    $('colors').hidden = model; $('cn').textContent = COLORS[k].name; $('sw').innerHTML = c.colors.map(i => `<button data-c="${i}" aria-label="${COLORS[i].name}" aria-pressed="${i === k}" style="background:${COLORS[i].hex}"></button>`).join('');
    $('body').hidden = !model; if (model) { $('skin').innerHTML = Object.keys(SKINS).map(i => `<button data-s="${i}" aria-label="${SKINS[i]}" aria-pressed="${i === m.look.skin}" style="background:${Clothes.SKIN[i]}"></button>`).join(''); $('hair').innerHTML = Object.entries(Clothes.HAIR).map(([i, n]) => `<button data-h="${i}" class="plain" aria-pressed="${i === m.look.hair}">${n}</button>`).join(''); }
    $('ph').hidden = model || !c.photos; $('ph').innerHTML = c.photos && !model ? c.photos[k].map(p => `<img src="${PHOTOS[p]}" alt="${p === 'sketch' ? 'Front and back drawing of the swimsuit' : 'Product picture, ' + COLORS[k].name}">`).join('') : '';
    $('save').hidden = !!m.bag; $('save').textContent = !m.bag && looks.some(l => same(l, m.look)) ? 'Saved' : 'Save look';
  }
  const same = (a, b) => { const f = l => JSON.stringify([l.wear.full, l.wear.top, l.wear.bottom, ...Object.values(l.wear).map(i => l.color[i] || first[i]), l.skin, l.hair]); return f(a) === f(b); };
  const showCard = () => { const b = $('cards').querySelector('[aria-pressed=true]'); if (b) $('cards').scrollLeft = b.offsetLeft - $('cards').clientWidth / 2 + b.offsetWidth / 2; };
  $('tabs').onclick = e => { const t = e.target.dataset.t; if (!t) return; tab = t; const m = P[cur]; sel = t === 'model' ? sel : m.look.wear[t] || sel; paint(); showCard(); focus(); };
  $('cards').onclick = e => { const b = e.target.closest('button'); if (b) { wear(b.dataset.p); focus(); } };
  const again = (box, q) => { const b = $(box).querySelector(q); b && b.focus({ preventScroll: true }); };
  $('sw').onclick = e => { const c = e.target.dataset.c; if (!c) return; const m = P[cur]; m.look.color[sel] = c; if (m.bag) S.bag.tint(COLORS[c].hex); else { dress(m); S.applyEnv(); keepLooks(); } fresh(); paint(); again('sw', `[data-c=${c}]`); };
  $('skin').onclick = e => { const c = e.target.dataset.s; if (!c) return; const m = P[cur]; m.look.skin = c; dress(m); S.applyEnv(); keepLooks(); fresh(); paint(); again('skin', `[data-s=${c}]`); };
  $('hair').onclick = e => { const c = e.target.dataset.h; if (!c) return; const m = P[cur]; m.look.hair = c; dress(m); S.applyEnv(); keepLooks(); fresh(); paint(); again('hair', `[data-h=${c}]`); };
  $('save').onclick = () => { const l = P[cur].look, i = looks.findIndex(x => same(x, l)); if (i < 0) looks = [copy(l), ...looks].slice(0, 12); else looks.splice(i, 1); store.set('looks', looks); paint(); };
  $('next').onclick = () => { open(order[(order.indexOf(cur) + 1) % order.length]); $('piece').scrollTop = 0; };
  $('shut').onclick = close; $('mood').onclick = () => { setNoir(!noir); photo.reset(); };
  const shutList = () => { $('list').hidden = true; $('all').focus(); }, title = l => Object.values(l.wear).map(i => PIECE[i].short || PIECE[i].name).join(' and ');
  const listAll = () => { const row = c => `<button data-i="${c.id}">${CARD[c.id] ? `<img src="${CARD[c.id]}" alt="">` : `<i style="background:${COLORS[c.colors[0]].hex}"></i>`}${c.name}<small>${c.real ? 'Real piece' : 'Mock-up'}</small></button>`, S2 = [['full', 'Full looks'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['bag', 'Bags']];
    $('items').innerHTML = (looks.length ? '<h3>Your saved looks</h3>' + looks.map((l, i) => `<button data-l="${i}"><img src="${CARD[Object.values(l.wear)[0]]}" alt="">${title(l)}</button>`).join('') : '') + S2.map(([k, n]) => `<h3>${n}</h3>` + CATALOG.filter(c => c.slot === k).map(row).join('')).join('') + '<button id="undo" class="plain">Put every model back in her first outfit</button>'; };
  $('all').onclick = () => { listAll(); $('list').hidden = false; $('list').scrollTop = 0; $('x').focus({ preventScroll: true }); };
  $('x').onclick = shutList; $('items').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('list').hidden = true;
    if (b.id === 'undo') { order.forEach(i => { if (i !== 'bag') { P[i].look = copy(P[i].start); dress(P[i]); } }); S.applyEnv(); keepLooks(); fresh(); if (cur) open(cur); return; }
    if (b.dataset.l) { const m = P.left; m.look = copy(looks[b.dataset.l]); dress(m); S.applyEnv(); keepLooks(); open('left'); return; }
    const id = b.dataset.i; if (id === 'bag') return open('bag'); open(order.find(i => i !== 'bag' && Object.values(P[i].look.wear).includes(id)) || HOME[id] || 'f', id); };
  $('enter').onclick = () => { mode = 'in'; hud(); $('bar').hidden = false; glide([new T.Vector3(0, eye, 15.5), new T.Vector3(0, eye, 12), new T.Vector3(0, eye, 9.4)], 0, 0, 4.2, () => { mode = 'walk'; hud(); tip(touch ? 'Move with the left circle and drag to look. Tap a model to change her outfit.' : 'Walk with the arrow keys or WASD and drag to look. Click a model to change her outfit.', 9000); }); };

  // ---------- input ----------
  const V = $('view'), ray = new T.Raycaster(), fp = new T.Plane(new T.Vector3(0, 1, 0), 0); let drag = null;
  V.onpointerdown = e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, t: performance.now() }; try { V.setPointerCapture(e.pointerId); } catch (x) { } };
  V.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy);
    if (mode === 'piece') { P[cur].group.rotation.y += dx * .011; fresh(); } else if (mode === 'walk' && !goal) { const k = touch ? .0052 : .0036; me.yaw += dx * k; me.pitch = Math.max(-1.1, Math.min(1.25, me.pitch + dy * k)); } };
  V.onpointerup = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.m < 9 && performance.now() - d.t < 600) tap(e.clientX, e.clientY); };
  V.onpointercancel = () => drag = null;
  function tap(x, y) {
    if (mode !== 'walk' && mode !== 'piece') return;
    ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const h = ray.intersectObjects(S.picks, false).filter(q => !(q.object.userData.charm !== undefined && found.has(q.object.userData.charm)))[0];
    if (h) { const u = h.object.userData; if (u.charm !== undefined) { if (h.distance < 7) take(u.charm); return; } if (u.stand && u.stand !== cur) open(u.stand); return; }
    if (mode === 'walk') { const p = ray.ray.intersectPlane(fp, new T.Vector3()); if (p && p.distanceTo(pos) < 16) walk = { x: p.x, z: p.z, stuck: 0 }; }
  }
  const st = $('stick'), nub = st.firstElementChild; let sid = null;
  const sm = e => { const b = st.getBoundingClientRect(); let x = (e.clientX - b.left - 62) / 46, y = (e.clientY - b.top - 62) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  const so = () => { sid = null; joy.x = joy.y = 0; nub.style.transform = ''; };
  st.onpointerdown = e => { sid = e.pointerId; try { st.setPointerCapture(sid); } catch (x) { } sm(e); }; st.onpointermove = e => e.pointerId === sid && sm(e); st.onpointerup = st.onpointercancel = so;
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('list').hidden) shutList(); else close(); } if (/^(Arrow|Key[WASD])/.test(e.code) && !e.metaKey && !e.ctrlKey) { if (mode === 'piece' && $('list').hidden) { if (/ArrowRight/.test(e.code)) $('next').click(); return; } keys[e.code] = 1; if (mode === 'walk') e.preventDefault(); } });
  addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; so(); }); addEventListener('resize', size);
  document.addEventListener('gesturestart', e => e.preventDefault());

  // ---------- frame loop ----------
  function step(dt, time) {
    if (goal) {
      goal.t = Math.min(1, goal.t + dt / goal.sec); const t = goal.t, e = t * t * (3 - 2 * t); goal.path.getPoint(e, pos); me.yaw = goal.y0 + goal.dy * e; me.pitch = goal.p0 + goal.dp * e;
      if (t >= 1) { const d = goal.done; goal = null; me.x = pos.x; me.z = pos.z; d && d(); }
    } else if (mode === 'walk' && $('list').hidden) {
      let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x; me.yaw -= ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 1.9;
      const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } let vx = -Math.sin(me.yaw) * f + Math.cos(me.yaw) * s, vz = -Math.cos(me.yaw) * f - Math.sin(me.yaw) * s;
      if (l > .05) walk = null; else if (walk) { const dx = walk.x - me.x, dz = walk.z - me.z, d = Math.hypot(dx, dz); if (d < .15 || walk.stuck > .4) walk = null; else { vx = dx / d * Math.min(1, d * 1.5); vz = dz / d * Math.min(1, d * 1.5); } }
      const k = 1 - Math.exp(-dt * 9); vel.x += (vx * 2.9 - vel.x) * k; vel.z += (vz * 2.9 - vel.z) * k;
      const nx = me.x + vel.x * dt, nz = me.z + vel.z * dt, ox = me.x, oz = me.z;
      if (S.free(nx, nz)) { me.x = nx; me.z = nz; } else if (S.free(nx, me.z)) me.x = nx; else if (S.free(me.x, nz)) me.z = nz;
      else { // slide around round things
        for (const [bx, bz, r] of S.blocks) { const dx = nx - bx, dz = nz - bz, q = Math.hypot(dx, dz); if (q < r) { const X = bx + dx / q * (r + .01), Z = bz + dz / q * (r + .01); if (S.free(X, Z)) { me.x = X; me.z = Z; } } } }
      if (walk) walk.stuck = Math.hypot(me.x - ox, me.z - oz) < dt * .25 ? walk.stuck + dt : 0;
      pos.set(me.x, eye, me.z); S.charms.forEach((c, i) => { if (!found.has(i) && Math.hypot(c.position.x - me.x, c.position.z - me.z) < 1.1) take(i); });
    }
    const q = 1 - Math.exp(-dt * 7); off.x += (offTo.x - off.x) * q; off.y += (offTo.y - off.y) * q;
    if (Math.abs(off.x) + Math.abs(off.y) > .5) cam.setViewOffset(W, H, off.x, off.y, W, H); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    cam.position.copy(pos); cam.rotation.set(me.pitch, me.yaw, 0); cam.updateMatrixWorld();
    const calm = mode === 'piece' && !goal && !drag && Math.abs(offTo.x - off.x) + Math.abs(offTo.y - off.y) < .6;
    if (!calm && photo.n) photo.reset(); if (calm && photo.n >= photo.N && photo.done) return;
    if (!still && !calm) { S.spin.forEach(([o, v]) => o.rotation.y += v * dt); S.charms.forEach((c, i) => { c.rotation.y += dt * 1.6; }); }
    every.forEach(f => { if (!f.away) f.near(f.group.position.distanceToSquared(pos) < (touch ? 9 : 20)); });
    if (calm) { // holding still: let the picture develop
      if (!photo.n) S.reflect(cam, still ? 0 : (S.t = time)); if (photo.n < 20) R.render(scene, cam); photo.done = false; photo.step(cam, spot); photo.show(); if (photo.n >= photo.N) photo.done = true;
    } else { if (level < 3 || ++tick % 2) S.reflect(cam, still ? 0 : time); R.render(scene, cam); }
  }
  let last = 0, acc = 0, n = 0;
  function frame(t) {
    requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; step(Math.min(.05, Math.max(.001, raw)), t / 1000);
    if (raw < .25 && !document.hidden && mode !== 'piece') { acc += raw; if (++n === 80) { const a = acc / n; if (a > .026 && level < 4) { level++; if (level === 2) { S.setMirror(384); S.floorMirror = false; } dpr = Math.max(.8, dpr * .8); R.setPixelRatio(dpr); R.setSize(W, H, false); photo.size(Math.round(W * dpr), Math.round(H * dpr)); } acc = n = 0; } }
  }

  // a new version of the page puts you back where you were
  const hot = window.claude && window.claude.hot;
  const start = d => {
    size(); count(); if (d && d.in) { mode = 'walk'; if (S.free(+d.x, +d.z)) { me.x = +d.x; me.z = +d.z; me.yaw = +d.yaw || 0; } else me.z = 9.4; me.pitch = 0; pos.set(me.x, eye, me.z); }
    const worn = store.get('worn', {}) || {}; order.forEach(i => { const l = i !== 'bag' && sound(worn[i]); if (l) { P[i].look = l; dress(P[i]); } }); S.applyEnv(); R.shadowMap.needsUpdate = true;
    hud(); step(.016, 0); $('wait').hidden = true; requestAnimationFrame(frame);
  };
  if (hot && hot.snapshot) hot.snapshot(() => ({ in: mode !== 'street', x: me.x, z: me.z, yaw: me.yaw }));
  window.NMStore = { photo, order, get cur() { return cur; }, S, me, pos, cam, open, close, step, R, scene, P, get mode() { return mode; }, setNoir, info: () => R.info.render };
  hot && hot.ready ? hot.ready(start) : start((hot && hot.data) || {});
})();
