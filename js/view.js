/* Kagoj Cup - draws the desk, pitch, cards and ball with Three.js */
const View = (() => {
  const { P } = Phys, T = THREE;
  let R, scene, cam, sun, ball, pitchMat, cards = new Map(), deco, dots, arrow, ring, reachRing, confetti, bits = [], trail = [], texCache = {};
  const camPos = new T.Vector3(0, 30, 30), camLook = new T.Vector3(), wantPos = new T.Vector3(), wantLook = new T.Vector3();
  const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), v3 = new T.Vector3();
  let mode = 'menu', side = 1, clock = 0, shake = 0, calm = false;
  const canvasTex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function woodTex() {
    const [c, g] = cv(1024, 1024); g.fillStyle = '#6b3f22'; g.fillRect(0, 0, 1024, 1024);
    for (let p = 0; p < 4; p++) {
      const y = p * 256; g.fillStyle = ['#70431f', '#643a1f', '#744722', '#683d20'][p]; g.fillRect(0, y, 1024, 254);
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '40,18,6' : '160,100,55'},${rnd(.05, .22)})`; g.lineWidth = rnd(.6, 2.4); const yy = y + rnd(3, 250), a = rnd(2, 9); g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, yy + Math.sin(x / rnd(150, 170) + i) * a * .4); g.stroke(); }
      g.fillStyle = 'rgba(20,8,2,.75)'; g.fillRect(0, y + 253, 1024, 3);
    }
    // desk scratches and ink, as on any school bench
    g.strokeStyle = 'rgba(20,24,70,.5)'; g.lineWidth = 2; g.font = '600 34px "Anek"'; g.fillStyle = 'rgba(18,22,70,.5)';
    g.save(); g.translate(120, 190); g.rotate(-.12); g.fillText('Class 8', 0, 0); g.restore();
    g.save(); g.translate(700, 700); g.rotate(.2); g.fillText('GOAL!', 0, 0); g.strokeRect(-14, -36, 122, 50); g.restore();
    const t = canvasTex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); return t;
  }
  function pitchTex() {
    const S = 48, mw = P.RX * 2, ml = P.RZ * 2, [c, g] = cv(Math.round(mw * S), Math.round(ml * S)), X = x => (x + P.RX) * S, Z = z => (z + P.RZ) * S;
    g.fillStyle = '#17452f'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#3f9b4b' : '#358a42'; g.fillRect(X(-P.HW), Z(-P.HL + i * 3.2), P.HW * 2 * S, 3.2 * S + 1); }
    g.strokeStyle = '#f4f1e4'; g.fillStyle = '#f4f1e4'; g.lineWidth = .13 * S;
    const box = (x, z, w, h) => g.strokeRect(X(x), Z(z), w * S, h * S), arc = (x, z, r, a = 0, b = 7) => { g.beginPath(); g.arc(X(x), Z(z), r * S, a, b); g.stroke(); }, dot = (x, z) => { g.beginPath(); g.arc(X(x), Z(z), .16 * S, 0, 7); g.fill(); };
    box(-P.HW, -P.HL, P.HW * 2, P.HL * 2); g.beginPath(); g.moveTo(X(-P.HW), Z(0)); g.lineTo(X(P.HW), Z(0)); g.stroke(); arc(0, 0, 3.2); dot(0, 0);
    for (const s of [-1, 1]) {
      box(-5.6, s < 0 ? -P.HL : P.HL - 5.2, 11.2, 5.2); box(-3.8, s < 0 ? -P.HL : P.HL - 2, 7.6, 2); dot(0, s * 7);
      g.save(); g.beginPath(); g.rect(0, s < 0 ? Z(-P.HL + 5.2) : 0, c.width, s < 0 ? c.height : Z(P.HL - 5.2)); g.clip(); arc(0, s * (P.HL - 9 + 5.2 - 1.2), 2.6); g.restore();
      for (const q of [-1, 1]) { g.save(); g.beginPath(); g.rect(X(-P.HW), Z(-P.HL), P.HW * 2 * S, P.HL * 2 * S); g.clip(); arc(q * P.HW, s * P.HL, .8); g.restore(); }
    }
    // printed margin
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const s of [1, -1]) {
      g.save(); g.translate(X(0), Z(s * (P.HL + 2.7))); if (s < 0) g.rotate(Math.PI); g.fillStyle = '#f2c230';
      g.font = `800 condensed ${1.0 * S}px "Anek"`; g.fillText('PAPER FOOTBALL', -7.3 * S, -.5 * S); g.fillText('KAGOJ CUP', 7.3 * S, -.5 * S); g.restore();
      g.save(); g.translate(X(s * (P.HW + 1.1)), Z(0)); g.rotate(-s * Math.PI / 2); g.fillStyle = 'rgba(244,241,228,.7)'; g.font = `600 ${.72 * S}px "Anek"`; g.fillText('fold it, stand it, tap it', 0, 0); g.restore();
    }
    // this pitch was folded in a school bag
    for (const [x, y, w, h] of [[c.width / 2 - 5, 0, 10, c.height], [0, c.height / 3 - 5, c.width, 10], [0, c.height * 2 / 3 - 5, c.width, 10]]) {
      const v = w < h, l = v ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
      l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(.45, 'rgba(0,0,0,.2)'); l.addColorStop(.55, 'rgba(255,255,255,.22)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 5000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * c.width, Math.random() * c.height, rnd(2, 14), 1.5); }
    return canvasTex(c);
  }
  function rulerTex(len) {
    const [c, g] = cv(2048, 64); g.fillStyle = '#e9b949'; g.fillRect(0, 0, 2048, 64);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(130,80,10,${rnd(.04, .14)})`; g.fillRect(0, Math.random() * 64, 2048, 1); }
    g.fillStyle = '#3a2408'; g.font = '700 24px "Anek"'; g.textAlign = 'center';
    const n = Math.round(len * 5); for (let i = 1; i < n; i++) { const x = i * 2048 / n; g.fillRect(x - 1, 0, 2, i % 10 ? (i % 5 ? 12 : 18) : 26); if (i % 10 === 0) g.fillText(i / 10, x, 50); }
    return canvasTex(c);
  }
  function panelGeo(back) {
    const w = P.CARD_W / 2, h = P.PANEL, r = .22, s = new T.Shape();
    s.moveTo(-w, 0); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, 0);
    const g = new T.ShapeGeometry(s, 6), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w) / (2 * w), 1 + p.getY(i) / h);
    if (back) g.rotateY(Math.PI); return g;
  }
  let geoF, geoB, inner;
  function cardTex(team, n, name, back, gk) {
    const k = [team.id, n, back, gk].join(); return texCache[k] || (texCache[k] = canvasTex(drawJersey(team, n, name, back, gk)));
  }
  function makeCardMesh(team, n, name, gk) {
    const root = new T.Group(), f = new T.Group(), b = new T.Group();
    const mk = (geo, tex) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex, shadowSide: T.DoubleSide })); m.castShadow = true; m.receiveShadow = true; return [m, new T.Mesh(geo, inner)]; };
    f.add(...mk(geoF, cardTex(team, n, name, false, gk))); b.add(...mk(geoB, cardTex(team, n, name, true, gk)));
    root.add(f, b); root.userData = { f, b }; fold(root, P.FOLD); return root;
  }
  function fold(m, th) { m.userData.f.rotation.x = -th; m.userData.b.rotation.x = th; m.userData.h = P.PANEL * Math.cos(th) + .02; }

  function goalMesh() {
    const g = new T.Group(), white = new T.MeshStandardMaterial({ color: '#f6f3ea', roughness: .6 }), w = P.GOAL_HW, h = P.GOAL_H;
    const bar = (a, b, r = .11) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), 10), white); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = true; g.add(m); };
    const d1 = 1, d2 = P.GOAL_D;
    for (const s of [-w, w]) { bar([s, 0, 0], [s, h, 0]); bar([s, h, 0], [s, h, d1], .06); bar([s, h, d1], [s, 0, d2], .06); bar([s, .06, 0], [s, .06, d2], .06); }
    bar([-w - .1, h, 0], [w + .1, h, 0]); bar([-w, h, d1], [w, h, d1], .06); bar([-w, .06, d2], [w, .06, d2], .06);
    const [c, x] = cv(64, 64); x.strokeStyle = '#fff'; x.lineWidth = 9; x.strokeRect(0, 0, 64, 64);
    const net = (pts, ru, rv) => { const t = canvasTex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(ru, rv); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); q.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); g.add(new T.Mesh(q, new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, alphaTest: .25, side: T.DoubleSide, color: '#efeada' }))); };
    net([[-w, 0, d2], [w, 0, d2], [w, h, d1], [-w, h, d1]], 14, 7); net([[-w, h, d1], [w, h, d1], [w, h, 0], [-w, h, 0]], 14, 3);
    for (const s of [-w, w]) net([[s, 0, 0], [s, 0, d2], [s, h, d1], [s, h, 0]], 5, 7);
    return g;
  }
  function ballMesh() {
    const g = new T.IcosahedronGeometry(P.R, 7), p = g.attributes.position, col = [], base = new T.IcosahedronGeometry(1, 0).attributes.position, tips = [];
    for (let i = 0; i < base.count; i++) tips.push(new T.Vector3().fromBufferAttribute(base, i).normalize());
    for (let i = 0; i < p.count; i += 3) {
      v3.set(0, 0, 0); for (let k = 0; k < 3; k++) v3.add(new T.Vector3().fromBufferAttribute(p, i + k)); v3.normalize();
      const dark = tips.some(t => t.dot(v3) > .93); for (let k = 0; k < 3; k++) dark ? col.push(.03, .03, .04) : col.push(.95, .94, .9);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 })); m.castShadow = true; return m;
  }
  function props() {
    const g = new T.Group(), std = (color, r = .6) => new T.MeshStandardMaterial({ color, roughness: r });
    const pencil = (color, x, z, a) => { const q = new T.Group(), cyl = (r1, r2, h, y, m) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 6), m); o.position.y = y; o.castShadow = true; q.add(o); }; cyl(.42, .42, 11, 0, std(color)); cyl(.1, .42, 1.3, 6.15, std('#e7c38f')); cyl(.01, .1, .35, 6.95, std('#222')); cyl(.43, .43, .7, -5.8, std('#c9c9c9', .3)); cyl(.4, .4, .8, -6.5, std('#e88a8a')); q.rotation.set(Math.PI / 2, 0, a); q.position.set(x, .4, z); g.add(q); };
    pencil('#d3332e', 18.2, -6, .25); pencil('#24598f', -18, 2, -.18);
    const er = new T.Mesh(new T.BoxGeometry(2.6, 1, 4.4), std('#f4f1ea', .9)); er.position.set(-16, .5, 13); er.rotation.y = .4; er.castShadow = true; g.add(er);
    const sl = new T.Mesh(new T.BoxGeometry(2.66, 1.06, 2.6), std('#2f6fb3', .7)); sl.position.set(-15.72, .5, 13.66); sl.rotation.y = .4; g.add(sl);
    return g;
  }

  function init(canvas) {
    try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    scene = new T.Scene(); scene.background = new T.Color('#1d0f07'); scene.fog = new T.Fog('#1d0f07', 55, 110); cam = new T.PerspectiveCamera(38, 1, .5, 200);
    scene.add(new T.HemisphereLight('#fff3dc', '#5a3a24', 1.5));
    sun = new T.DirectionalLight('#ffe7bd', 3.1); sun.position.set(-15, 27, -9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 26, bottom: -26, near: 5, far: 65 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
    const desk = new T.Mesh(new T.PlaneGeometry(150, 150), new T.MeshStandardMaterial({ map: woodTex(), roughness: .75 })); desk.rotation.x = -Math.PI / 2; desk.position.y = -.03; desk.receiveShadow = true; scene.add(desk);
    pitchMat = new T.MeshLambertMaterial({ map: pitchTex() }); const pitch = new T.Mesh(new T.PlaneGeometry(P.RX * 2, P.RZ * 2), pitchMat); pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; scene.add(pitch);
    const rail = (len, x, z, rot) => { const tx = new T.MeshStandardMaterial({ map: rulerTex(len), roughness: .5 }), end = new T.MeshStandardMaterial({ color: '#d9a638', roughness: .6 }), m = new T.Mesh(new T.BoxGeometry(len, P.RAIL_H, .4), [end, end, tx, end, tx, tx]); m.position.set(x, P.RAIL_H / 2, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; scene.add(m); };
    rail(P.RZ * 2 + .8, P.RX + .2, 0, -Math.PI / 2); rail(P.RZ * 2 + .8, -P.RX - .2, 0, Math.PI / 2); rail(P.RX * 2, 0, P.RZ + .2, Math.PI); rail(P.RX * 2, 0, -P.RZ - .2, 0);
    for (const s of [1, -1]) { const g = goalMesh(); g.position.z = s * P.HL; if (s < 0) g.rotation.y = Math.PI; scene.add(g); }
    scene.add(props()); ball = ballMesh(); scene.add(ball);
    geoF = panelGeo(false); geoB = panelGeo(true); inner = new T.MeshLambertMaterial({ color: '#e6dcc4', side: T.BackSide });
    deco = new T.Group(); scene.add(deco);

    const disc = new T.CircleGeometry(.18, 16).rotateX(-Math.PI / 2); dots = new T.InstancedMesh(disc, new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95 }), 30); dots.frustumCulled = false; dots.visible = false; scene.add(dots);
    const as = new T.Shape(); as.moveTo(0, .75); as.lineTo(-.48, -.2); as.lineTo(0, .02); as.lineTo(.48, -.2); arrow = new T.Mesh(new T.ShapeGeometry(as).rotateX(-Math.PI / 2).rotateY(Math.PI), new T.MeshBasicMaterial({ color: '#fff', side: T.DoubleSide })); arrow.visible = false; scene.add(arrow);
    ring = new T.Mesh(new T.RingGeometry(.5, .64, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd23c', transparent: true })); ring.visible = false; scene.add(ring);
    reachRing = new T.Mesh(new T.RingGeometry(AI.REACH - .08, AI.REACH, 72).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .55 })); reachRing.position.y = .03; reachRing.visible = false; scene.add(reachRing);
    confetti = new T.InstancedMesh(new T.PlaneGeometry(.34, .5), new T.MeshLambertMaterial({ side: T.DoubleSide }), 130); confetti.visible = false; confetti.frustumCulled = false; scene.add(confetti);
    for (let i = 0; i < 14; i++) { const m = new T.Mesh(new T.SphereGeometry(P.R * .8, 8, 6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); scene.add(m); trail.push(m); }
    addEventListener('resize', resize); resize();
  }
  function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); aimCamera(true); }

  /* Pull the camera back along one direction until the given points fit the screen */
  function fit(look, dir, pts, top, bottom, edge) {
    const c = cam.clone(); let lo = 8, hi = 130;
    for (let i = 0; i < 18; i++) {
      const d = (lo + hi) / 2; c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld();
      const ok = pts.every(p => { v3.copy(p).project(c); return Math.abs(v3.x) < edge && v3.y < top && v3.y > bottom && v3.z < 1; }); ok ? hi = d : lo = d;
    }
    return look.clone().addScaledVector(dir, hi);
  }
  const V = (x, y, z) => new T.Vector3(x, y, z);
  function aimCamera(snap) {
    if (mode === 'replay') return;
    const tall = cam.aspect < .85;
    if (mode === 'menu') {
      const a = .55 + (calm ? 0 : Math.sin(clock * .09) * .35); wantLook.set(tall ? 0 : -6, 0, tall ? 7 : 1); wantPos.set(Math.sin(a) * 33, tall ? 30 : 20, Math.cos(a) * 33);
      if (tall) wantPos.multiplyScalar(1.15);
    } else {
      const elev = tall ? 1.1 : 1.0, dir = V(0, Math.sin(elev), Math.cos(elev) * side), s = side;
      let pts, look;
      if (mode === 'pen') { look = V(0, 0, -11 * s * penEnd); pts = [V(-6.5, 0, -18 * s * penEnd), V(6.5, 0, -18 * s * penEnd), V(-6.5, 0, -3 * s * penEnd), V(6.5, 0, -3 * s * penEnd)]; }
      else { look = V(0, 0, s * (tall ? 1 : 1.5)); const x = P.RX + .3, z = P.RZ + .2; pts = [V(-x, 0, -z), V(x, 0, -z), V(-x, 0, z), V(x, 0, z), V(0, 2.6, -P.HL * s)]; }
      wantPos.copy(fit(look, dir, pts, tall ? .74 : .84, tall ? -.72 : -.82, .97)); wantLook.copy(look);
    }
    if (snap) { camPos.copy(wantPos); camLook.copy(wantLook); }
  }
  let penEnd = 1;
  function setCamera(m, o = {}) { mode = m; if (o.side) side = o.side; if (o.penEnd) penEnd = o.penEnd; if (m !== 'replay') aimCamera(o.snap); }
  function replayCam(goalSign, bx, snap) {
    const q = bx > 0 ? -1 : 1, tall = cam.aspect < .85; wantPos.set(q * (tall ? 5 : 6.5), tall ? 8.5 : 4.8, goalSign * (P.HL + (tall ? 9 : 6.5))); wantLook.set(bx * .25, .6, goalSign * (P.HL - 4.5)); if (snap) { camPos.copy(wantPos); camLook.copy(wantLook); }
  }

  function setCards(list, teams) {
    for (const m of cards.values()) { scene.remove(m.mesh); }
    cards.clear(); confetti.visible = false;
    for (const c of list) { const t = teams[c.team], mesh = makeCardMesh(t, NUMBERS[c.n % 7], t.squad[c.n % 7], c.gk); scene.add(mesh); cards.set(c, { mesh, x: c.x, z: c.z, a: c.a, lift: 2 + Math.random() * 3, tapT: -1, wob: 0 }); }
    deco.clear();
    for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const t = teams[s], m = makeCardMesh(t, [12, 14, 16, 18][i], 'SUB', false), q = s ? -1 : 1; m.position.set(q * (P.RX + 2.3), m.userData.h - .03, q * (4 + i * 2.7)); m.rotation.y = (q > 0 ? Math.PI : 0) + rnd(-.2, .2); deco.add(m); }
  }
  const info = c => cards.get(c);
  function tapCard(c) { const i = info(c); if (i) i.tapT = 0; }
  function wobble(c, v) { const i = info(c); if (i) i.wob = Math.min(.3, i.wob + v * .014); }

  const lastB = V(0, 0, 0), q1 = new T.Quaternion(), ax = V(0, 0, 0); let trailN = 0;
  function update(dt, s, o) {
    clock += dt;
    for (const c of s.cards) {
      const i = info(c); if (!i) continue; const k = 1 - Math.exp(-dt * (o.fast ? 60 : 11));
      const dx = c.x - i.x, dz = c.z - i.z, far = Math.hypot(dx, dz); i.x += dx * k; i.z += dz * k;
      let da = (c.a - i.a) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; i.a += da * k;
      const up = o.held === c ? .9 : o.fast ? 0 : Math.min(1, far * .7); i.lift += (up - i.lift) * (1 - Math.exp(-dt * 13));
      let th = o.ready === c ? .62 : P.FOLD; i.rest = (i.rest || P.FOLD) + (th - (i.rest || P.FOLD)) * (1 - Math.exp(-dt * 10)); th = i.rest;
      if (i.tapT >= 0) { i.tapT += dt; const t = i.tapT; th = t < .06 ? P.FOLD + (1.44 - P.FOLD) * (t / .06) : t < .42 ? 1.44 : t < .8 ? 1.44 + (P.FOLD - 1.44) * (1 - Math.pow(1 - (t - .42) / .38, 3)) : P.FOLD; if (t >= .8) i.tapT = -1; }
      i.wob *= Math.exp(-dt * 5); th += Math.sin(clock * 42) * i.wob;
      fold(i.mesh, th); i.mesh.position.set(i.x, i.mesh.userData.h + i.lift, i.z); i.mesh.rotation.y = i.a;
    }
    const b = s.ball; ball.position.set(b.x, b.y, b.z); ax.set(b.z - lastB.z, 0, -(b.x - lastB.x)); const d = ax.length(); if (d > .0005 && d < 3) { q1.setFromAxisAngle(ax.normalize(), d / P.R); ball.quaternion.premultiply(q1); }
    lastB.set(b.x, b.y, b.z);
    if (o.fast && Math.hypot(b.vx, b.vz) > 9) { const m = trail[trailN++ % trail.length]; m.position.copy(ball.position); m.material.opacity = .34; m.scale.setScalar(1); }
    for (const m of trail) { m.material.opacity *= Math.exp(-dt * 7); m.scale.multiplyScalar(Math.exp(-dt * 2)); m.visible = m.material.opacity > .01; }
    ring.visible = !!o.ring; if (o.ring) { ring.position.set(o.ring.x, .04, o.ring.z); ring.scale.setScalar(1.15 + Math.sin(clock * 5) * .1); ring.material.color.set(o.ring.color); }
    reachRing.visible = !!o.reach; if (o.reach) { reachRing.position.x = o.reach.x; reachRing.position.z = o.reach.z; }
    if (confetti.visible) { const m = new T.Object3D(); let live = false; bits.forEach((p, i) => { p.vy -= 9 * dt; p.vy = Math.max(p.vy, -3.2); p.x += (p.vx + Math.sin(clock * 3 + i) * 1.2) * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vx *= 1 - dt; p.vz *= 1 - dt; if (p.y > .05) live = true; else p.y = .05; m.position.set(p.x, p.y, p.z); m.rotation.set(p.y > .06 ? clock * p.s : Math.PI / 2, p.s * 2, p.y > .06 ? clock * p.s * .7 : 0); m.updateMatrix(); confetti.setMatrixAt(i, m.matrix); }); confetti.instanceMatrix.needsUpdate = true; if (!live) { bits.ttl -= dt; if (bits.ttl < 0) confetti.visible = false; } }
    if (mode === 'menu') aimCamera();
    const k = 1 - Math.exp(-dt * (mode === 'replay' ? 30 : 3.6)); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    const far = camPos.distanceTo(camLook); scene.fog.near = far + 18; scene.fog.far = far + 75;
    cam.position.copy(camPos); shake *= Math.exp(-dt * 7); if (!calm && shake > .01) cam.position.add(V(rnd(-shake, shake), rnd(-shake, shake), 0)); cam.lookAt(camLook);
    R.render(scene, cam);
  }
  function aim(path, angle, color) {
    dots.visible = arrow.visible = !!path; if (!path) return;
    const m = new T.Matrix4(); for (let i = 0; i < dots.count; i++) { const p = path[i], f = p ? 1 - i / path.length * .5 : 0; m.makeScale(f, 1, f); if (p) m.setPosition(p.x, p.y - P.R + .05, p.z); dots.setMatrixAt(i, m); }
    dots.instanceMatrix.needsUpdate = true; dots.material.color.set(color); arrow.material.color.set(color);
    const e = path[path.length - 1], q = path[path.length - 2] || e; arrow.position.set(e.x, e.y - P.R + .06, e.z); arrow.rotation.y = Math.atan2(e.x - q.x, e.z - q.z);
  }
  function burst(x, z, colors) {
    bits = []; for (let i = 0; i < confetti.count; i++) { bits.push({ x, y: 1, z, vx: rnd(-7, 7), vz: rnd(-7, 7), vy: rnd(6, 15), s: rnd(2, 8) }); confetti.setColorAt(i, new T.Color(colors[i % colors.length])); }
    bits.ttl = 2; confetti.instanceColor.needsUpdate = true; confetti.visible = true;
  }
  const ndc = new T.Vector2();
  function point(px, py) { ndc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); ray.setFromCamera(ndc, cam); const h = ray.ray.intersectPlane(ground, new T.Vector3()); return h && { x: h.x, z: h.z }; }
  function pick(px, py, list) {
    ndc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); ray.setFromCamera(ndc, cam); let best = null, bd = 1e9;
    for (const c of list) { const i = info(c); if (!i) continue; const h = ray.intersectObject(i.mesh, true)[0]; if (h && h.distance < bd) { bd = h.distance; best = c; } }
    return best;
  }
  return { init, update, setCamera, replayCam, setCards, tapCard, wobble, aim, burst, point, pick, bump(v) { shake = Math.min(.5, v); }, screen(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; } };
})();
