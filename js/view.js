/* Kagoj Cup - draws the floor, mat, zones, cards and ball with Three.js */
const View = (() => {
  const { P } = Phys, T = THREE;
  let R, scene, cam, sun, ball, pitchMat, pitches, goals = [], bars = [], flash, land, cross, cards = new Map(), deco, dots, arrow, ring, reachRing, confetti, bits = [], trail = [], texCache = {};
  const camPos = new T.Vector3(0, 30, 30), camLook = new T.Vector3(), wantPos = new T.Vector3(), wantLook = new T.Vector3();
  const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), v3 = new T.Vector3();
  let mode = 'menu', side = 1, clock = 0, shake = 0, calm = false;
  const canvasTex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function pitchTex(blue) {
    const S = 44, mw = MX * 2, ml = MZ * 2, [c, g] = cv(Math.round(mw * S), Math.round(ml * S)), X = x => (x + MX) * S, Z = z => (z + MZ) * S;
    g.fillStyle = '#1f8fe6'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#2459d6'; g.fillRect(0, 0, c.width, c.height / 2);
    for (let i = 0; i < 6; i++) { g.fillStyle = blue ? '#1763c4' : i % 2 ? '#62b83a' : '#2f8f3c'; g.fillRect(X(-P.HW), Z(-P.HL + i * P.ZONE), P.HW * 2 * S, P.ZONE * S + 1); }
    g.strokeStyle = '#f4f1e4'; g.fillStyle = '#f4f1e4'; g.lineWidth = .13 * S;
    const box = (x, z, w, h) => g.strokeRect(X(x), Z(z), w * S, h * S), arc = (x, z, r, a = 0, b = 7) => { g.beginPath(); g.arc(X(x), Z(z), r * S, a, b); g.stroke(); }, dot = (x, z) => { g.beginPath(); g.arc(X(x), Z(z), .16 * S, 0, 7); g.fill(); };
    box(-P.HW, -P.HL, P.HW * 2, P.HL * 2); g.beginPath(); g.moveTo(X(-P.HW), Z(0)); g.lineTo(X(P.HW), Z(0)); g.stroke(); arc(0, 0, blue ? 2.2 : 3.2); dot(0, 0);
    if (blue) for (const s of [-1, 1]) { g.save(); g.beginPath(); g.rect(X(-P.HW), Z(-P.HL), P.HW * 2 * S, P.HL * 2 * S); g.clip(); arc(0, s * P.HL, 6.4); g.restore(); dot(0, s * 8); }
    else for (const s of [-1, 1]) {
      box(-6.2, s < 0 ? -P.HL : P.HL - P.ZONE, 12.4, P.ZONE); box(-3.8, s < 0 ? -P.HL : P.HL - 2.3, 7.6, 2.3);
      g.save(); g.beginPath(); g.rect(0, s < 0 ? Z(-P.HL + P.ZONE) : 0, c.width, s < 0 ? c.height : Z(P.HL - P.ZONE)); g.clip(); arc(0, s * (P.HL - P.ZONE + .9), 2.5); g.restore();
      for (const q of [-1, 1]) { g.save(); g.beginPath(); g.rect(X(-P.HW), Z(-P.HL), P.HW * 2 * S, P.HL * 2 * S); g.clip(); arc(q * P.HW, s * P.HL, .8); g.restore(); }
    }
    // printed margin
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f1f1ee';
    for (const s of [1, -1]) {
      g.save(); g.translate(X(0), Z(s * (P.HL + 1.35))); if (s < 0) g.rotate(Math.PI); g.font = `800 condensed ${1.25 * S}px "Anek"`; g.fillText('KAGOJ CUP', -7 * S, 0);
      g.font = `600 ${.5 * S}px "Anek"`; g.fillText('Fold it. Stand it. Tap it.', 6.8 * S, 0); g.restore();
    }
    // fold lines in the mat
    for (const [x, y, w, h] of [[c.width / 2 - 5, 0, 10, c.height], [0, c.height / 3 - 5, c.width, 10], [0, c.height * 2 / 3 - 5, c.width, 10]]) {
      const v = w < h, l = v ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
      l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(.45, 'rgba(0,0,0,.2)'); l.addColorStop(.55, 'rgba(255,255,255,.22)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 5000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * c.width, Math.random() * c.height, rnd(2, 14), 1.5); }
    return canvasTex(c);
  }
  const MX = 12.4, MZ = 19;     // printed mat on the floor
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
    const [c, x] = cv(64, 64); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'destination-out'; for (const [hx, hy] of [[32, 32], [0, 0], [64, 0], [0, 64], [64, 64]]) { x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(hx + 19 * Math.cos(k * Math.PI / 3 + .52), hy + 19 * Math.sin(k * Math.PI / 3 + .52)); x.fill(); }
    const net = (pts, ru, rv) => { const t = canvasTex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(ru, rv); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); q.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); g.add(new T.Mesh(q, new T.MeshLambertMaterial({ map: t, alphaTest: .5, side: T.DoubleSide, color: '#f4f2ea' }))); };
    net([[-w, 0, d2], [w, 0, d2], [w, h, d1], [-w, h, d1]], 9, 4); net([[-w, h, d1], [w, h, d1], [w, h, 0], [-w, h, 0]], 9, 2);
    for (const s of [-w, w]) net([[s, 0, 0], [s, 0, d2], [s, h, d1], [s, h, 0]], 3, 4);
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
  function carpetTex() {
    const [c, g] = cv(512, 512); g.fillStyle = '#6f7276'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) { const v = rnd(60, 165) | 0; g.fillStyle = `rgba(${v},${v + 1},${v + 4},.5)`; g.fillRect(Math.random() * 512, Math.random() * 512, rnd(1, 4), rnd(1, 3)); }
    const t = canvasTex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(12, 12); return t;
  }

  function init(canvas) {
    try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    scene = new T.Scene(); scene.background = new T.Color('#8b8e92'); scene.fog = new T.Fog('#8b8e92', 60, 130); cam = new T.PerspectiveCamera(42, 1, .5, 200);
    scene.add(new T.HemisphereLight('#ffffff', '#6b6f75', 1.7));
    sun = new T.DirectionalLight('#fffaf0', 2.3); sun.position.set(-15, 27, -9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 26, bottom: -26, near: 5, far: 65 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
    const floor = new T.Mesh(new T.PlaneGeometry(260, 260), new T.MeshLambertMaterial({ map: carpetTex() })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.05; floor.receiveShadow = true; scene.add(floor);
    pitches = [pitchTex(false), pitchTex(true)]; pitchMat = new T.MeshLambertMaterial({ map: pitches[0] }); const pitch = new T.Mesh(new T.PlaneGeometry(MX * 2, MZ * 2), pitchMat); pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; scene.add(pitch);
    for (const s of [1, -1]) { const g = goalMesh(); g.position.z = s * P.HL; if (s < 0) g.rotation.y = Math.PI; scene.add(g); goals.push(g); }
    // a tab of club colour at both ends of every stripe shows whose zone it is
    for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { const b = new T.Mesh(new T.PlaneGeometry(.62, P.ZONE - .3), new T.MeshBasicMaterial({ color: '#fff' })); b.rotation.x = -Math.PI / 2; b.position.set(q * (P.HW + .62), .02, Phys.zoneMid(i)); b.userData.i = i; scene.add(b); bars.push(b); }
    flash = new T.Mesh(new T.PlaneGeometry(P.HW * 2, P.ZONE), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); flash.rotation.x = -Math.PI / 2; flash.position.y = .015; scene.add(flash);
    ball = ballMesh(); scene.add(ball);
    geoF = panelGeo(false); geoB = panelGeo(true); inner = new T.MeshLambertMaterial({ color: '#e6dcc4', side: T.BackSide });
    deco = new T.Group(); scene.add(deco);

    const disc = new T.CircleGeometry(.18, 16).rotateX(-Math.PI / 2); dots = new T.InstancedMesh(disc, new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95 }), 90); dots.frustumCulled = false; dots.visible = false; scene.add(dots);
    const as = new T.Shape(); as.moveTo(0, .75); as.lineTo(-.48, -.2); as.lineTo(0, .02); as.lineTo(.48, -.2); arrow = new T.Mesh(new T.ShapeGeometry(as).rotateX(-Math.PI / 2).rotateY(Math.PI), new T.MeshBasicMaterial({ color: '#fff', side: T.DoubleSide })); arrow.visible = false; scene.add(arrow);
    land = new T.Mesh(new T.RingGeometry(.42, .62, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true })); land.renderOrder = 4; land.visible = false; scene.add(land);
    cross = new T.Group(); for (const a of [.785, -.785]) { const m = new T.Mesh(new T.PlaneGeometry(1.1, .2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff4a2e', depthTest: false, transparent: true })); m.rotation.y = a; m.renderOrder = 4; cross.add(m); } cross.visible = false; scene.add(cross);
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
    if (mode === 'replay') { goals.forEach(g => g.visible = true); return; }
    const tall = cam.aspect < .85;
    const near = mode === 'kick' ? (side > 0 ? 0 : 1) : -1; goals.forEach((g, i) => g.visible = !(i === near && Math.abs(kick.z - P.HL * side) < 9));
    if (mode === 'kick') {
      // behind and above the ball, looking at the goal
      const gx = -kick.x * .75, gz = -P.HL * side - kick.z, l = Math.hypot(gx, gz) || 1, fx = gx / l, fz = Math.min(gz / l * side, -.45) * side, n = Math.hypot(fx, fz), back = tall ? 13.5 : 11, up = tall ? 17.5 : 12.5;
      wantPos.set(kick.x - fx / n * back, up, kick.z - fz / n * back); wantLook.set(kick.x + fx / n * (tall ? 5 : 5.6), 0, kick.z + fz / n * (tall ? 5 : 5.6));
    } else if (mode === 'menu') {
      const a = .55 + (calm ? 0 : Math.sin(clock * .09) * .35); wantLook.set(tall ? 0 : -6, 0, tall ? 7 : 1); wantPos.set(Math.sin(a) * 33, tall ? 30 : 20, Math.cos(a) * 33);
      if (tall) wantPos.multiplyScalar(1.15);
    } else {
      const elev = tall ? 1.1 : 1.0, dir = V(0, Math.sin(elev), Math.cos(elev) * side), s = side;
      let pts, look;
      if (mode === 'pen') { look = V(0, 0, 8 * s); pts = [V(-7.5, 0, 18.6 * s), V(7.5, 0, 18.4 * s), V(-7.5, 0, -2 * s), V(7.5, 0, -2 * s)]; }
      else { look = V(0, 0, s * (tall ? 1 : 1.5)); const x = MX + .2, z = MZ + .2; pts = [V(-x, 0, -z), V(x, 0, -z), V(-x, 0, z), V(x, 0, z), V(0, 2.6, -P.HL * s)]; }
      wantPos.copy(fit(look, dir, pts, tall ? .74 : .84, tall ? -.72 : -.82, .97)); wantLook.copy(look);
    }
    if (snap) { camPos.copy(wantPos); camLook.copy(wantLook); }
  }
  const kick = { x: 0, z: 0 };
  function setCamera(m, o = {}) { mode = m; if (o.side) side = o.side; if (o.ball) { kick.x = o.ball.x; kick.z = o.ball.z; } if (m !== 'replay') aimCamera(o.snap); }
  function replayCam(goalSign, bx, snap) {
    const q = bx > 0 ? -1 : 1, tall = cam.aspect < .85; wantPos.set(q * (tall ? 5 : 6.5), tall ? 8.5 : 4.8, goalSign * (P.HL + (tall ? 9 : 6.5))); wantLook.set(bx * .25, .6, goalSign * (P.HL - 4.5)); if (snap) { camPos.copy(wantPos); camLook.copy(wantLook); }
  }

  function setCards(list, teams) {
    for (const m of cards.values()) { scene.remove(m.mesh); }
    cards.clear(); confetti.visible = false;
    for (const c of list) { const t = teams[c.team], mesh = makeCardMesh(t, NUMBERS[c.n % 7], t.squad[c.n % 7], c.gk); scene.add(mesh); cards.set(c, { mesh, x: c.x, z: c.z, a: c.a, lift: 2 + Math.random() * 3, tapT: -1, wob: 0 }); }
    bars.forEach(b => b.material.color.set(teams[b.userData.i % 2].a));
  }
  const info = c => cards.get(c);
  function tapCard(c) { const i = info(c); if (i) i.tapT = 0; }
  function setPitch(blue) { pitchMat.map = pitches[blue ? 1 : 0]; pitchMat.needsUpdate = true; }
  function drop(c) { const i = cards.get(c); if (i) { scene.remove(i.mesh); cards.delete(c); } }
  function showZones(on) { bars.forEach(b => b.visible = on); }
  function flashZone(i, color) { flash.position.z = Phys.zoneMid(i); flash.material.color.set(color); flash.material.opacity = .75; }
  function wobble(c, v) { const i = info(c); if (i) i.wob = Math.min(.3, i.wob + v * .014); }

  const lastB = V(0, 0, 0), q1 = new T.Quaternion(), ax = V(0, 0, 0); let trailN = 0;
  function update(dt, s, o) {
    clock += dt;
    for (const c of s.cards) {
      const i = info(c); if (!i) continue; const k = 1 - Math.exp(-dt * (o.fast ? 60 : 11));
      const dx = c.x - i.x, dz = c.z - i.z, far = Math.hypot(dx, dz); i.x += dx * k; i.z += dz * k;
      let da = (c.a - i.a) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; i.a += da * k;
      const up = o.held === c ? .9 : o.fast ? 0 : Math.min(1, far * .7); i.lift += (up - i.lift) * (1 - Math.exp(-dt * 13));
      let th = P.FOLD;
      if (i.tapT >= 0) { i.tapT += dt; const t = i.tapT; th = t < .06 ? P.FOLD + (1.44 - P.FOLD) * (t / .06) : t < 1.1 ? 1.44 : t < 1.45 ? 1.44 + (P.FOLD - 1.44) * (1 - Math.pow(1 - (t - 1.1) / .35, 3)) : P.FOLD; if (t >= 1.45) i.tapT = -1; }
      i.wob *= Math.exp(-dt * 5); th += Math.sin(clock * 42) * i.wob;
      fold(i.mesh, th); i.mesh.position.set(i.x, i.mesh.userData.h + i.lift, i.z); i.mesh.rotation.y = i.a;
    }
    flash.material.opacity *= Math.exp(-dt * 1.7); flash.visible = flash.material.opacity > .02;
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
  /* path of the ball, and what is at the end of it: a card (cross), or a landing spot (ring in the colour of whoever kicks next) */
  function aim(path, color, end) {
    dots.visible = !!path; arrow.visible = !!path && !end; land.visible = !!(end && end.ring); cross.visible = !!(end && end.hit); if (!path) return;
    const m = new T.Matrix4(); for (let i = 0; i < dots.count; i++) { const p = path[i], f = p ? 1 - i / path.length * .35 : 0; m.makeScale(f, 1, f); if (p) m.setPosition(p.x, p.y - P.R + .05, p.z); dots.setMatrixAt(i, m); }
    dots.instanceMatrix.needsUpdate = true; dots.material.color.set(color);
    const e = path[path.length - 1], q = path[path.length - 2] || e; arrow.position.set(e.x, e.y - P.R + .06, e.z); arrow.rotation.y = Math.atan2(e.x - q.x, e.z - q.z);
    if (land.visible) { land.position.set(end.x, .06, end.z); land.material.color.set(end.ring); } if (cross.visible) cross.position.set(end.x, .1 + (end.y || 0), end.z);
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
  return { drop, showZones, flashZone, setPitch, init, update, setCamera, replayCam, setCards, tapCard, wobble, aim, burst, point, pick, bump(v) { shake = Math.min(.5, v); }, screen(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; } };
})();
