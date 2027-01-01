/* Kagoj Cup - rules, turns, input and screens */
{
  const { P, clamp } = Phys, $ = id => document.getElementById(id), TAU = Math.PI * 2;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kagoj-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kagoj-' + k, JSON.stringify(v)); } catch (e) {} } };
  const pref = Object.assign({ a: 0, b: 1, level: 'normal', zones: true, form: 0 }, store.get('pref3', {}));
  let stars = store.get('stars2', {});
  const TARGET = 3, CHARGE = 1.25, LIMIT = 40, FREE_TOUCHES = 3;
  const FORMS = [[2, 3, 1], [3, 2, 1], [1, 3, 2], [2, 2, 2]], SPREAD = { 1: [0], 2: [-3.4, 3.4], 3: [-5.6, 0, 5.6] };
  const G = { mode: 'demo', phase: 'idle', s: Phys.makeState(), teams: [TEAMS[0], TEAMS[1]], score: [0, 0], wait: 0, next: null, plan: [], rules: { zones: true } };

  const human = t => G.mode === 'two' ? true : G.mode === 'demo' ? false : t === 0;
  const name = t => G.teams[t].name;
  const after = (t, f) => { G.wait = t; G.next = f; };
  const show = (id, v) => { $(id).hidden = !v; };
  const say = m => { if (G.mode === 'demo') m = ''; $('msg').textContent = m; show('msg', !!m); };
  function banner(title, text) { if (G.mode === 'demo') return; const b = $('banner'); b.innerHTML = `<b>${title}</b><span>${text}</span>`; b.hidden = false; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); clearTimeout(banner.t); banner.t = setTimeout(() => { b.hidden = true; }, 3200); }
  function shout(t) { if (G.mode === 'demo') return; const e = $('shout'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  /* ---------- starting things ---------- */
  function start(mode, level) {
    drag = null; G.hold = null; G.mode = mode; G.level = pref.level; G.score = [0, 0]; G.next = null; G.replay = null; G.kicker = null; G.phase = 'idle'; G.plan = []; G.ring = null; G.cards = [[], []]; G.out = [0, 0];
    G.teams = [TEAMS[pref.a], TEAMS[pref.b]]; G.rules = { zones: mode === 'demo' || pref.zones }; G.forms = [FORMS[pref.form], FORMS[mode === 'two' ? pref.form : Math.random() * FORMS.length | 0]];
    clearAim(); View.setPitch(mode === 'pen'); View.showZones(G.rules.zones && (mode === 'match' || mode === 'two' || mode === 'demo'));
    for (const id of ['menu', 'tricks', 'end', 'help', 'skip', 'kick', 'ready', 'msg', 'banner', 'clock']) show(id, false);
    show('hud', mode !== 'demo'); show('quit', mode !== 'demo'); show('retry', mode === 'trick');
    if (mode === 'demo') { G.level = 'normal'; View.setCamera('menu'); kickoff(Math.random() < .5 ? 0 : 1); }
    if (mode === 'match' || mode === 'two') { Sound.whistle(); kickoff(0); }
    if (mode === 'pen') { G.pens = [[], []]; Sound.whistle(); penalty(0); }
    if (mode === 'trick') { G.trick = level; G.tries = 0; setTrick(); }
  }
  function newCards(list) { G.s = Phys.makeState(list); View.setCards(list, G.teams); }
  /* formations: defence, midfield, attack, each row in its own stripe */
  function kickoff(team) {
    const list = [];
    for (const t of [0, 1]) {
      const q = t ? -1 : 1, a = t ? 0 : Math.PI; list.push(Phys.makeCard(t, 0, 0, 14.9 * q, a, 1)); let n = 1, gone = G.out[t];
      G.forms[t].forEach((k, row) => SPREAD[k].forEach(x => { const c = Phys.makeCard(t, n++, x * q, 0, a + (Math.random() - .5) * .3); c.zone = t ? 5 - row * 2 : row * 2; c.z = Phys.zoneMid(c.zone); list.push(c); }));
      while (gone-- > 0) list.splice(list.map(c => c.team).lastIndexOf(t), 1);
    }
    newCards(list); G.touches = FREE_TOUCHES; banner('Kick off', `${name(team)} start. ${G.rules.zones ? 'Land it in your own stripe to kick again.' : 'No zones: the nearest card kicks.'}`); setup(team);
  }

  /* ---------- before every kick both sides arrange their cards ---------- */
  function pickKicker(team, keeper) {
    const s = G.s, b = s.ball, mine = s.cards.filter(c => c.team === team); if (keeper) return mine.find(c => c.gk);
    const same = G.rules.zones ? mine.filter(c => !c.gk && c.zone === Phys.zoneAt(b.z)) : [], d = c => Math.hypot(c.x - b.x, c.z - b.z);
    return (same.length ? same : mine.filter(c => !c.gk || d(c) < 4)).sort((p, q) => d(p) - d(q))[0];
  }
  const fixKicker = () => Object.assign(G.kicker, Phys.kickerPose(G.s.ball, G.angle), { vx: 0, vz: 0, va: 0 });
  function look() { const side = G.mode === 'two' && G.turn ? -1 : 1; View.setCamera(G.top || !human(G.turn) ? 'play' : 'kick', { side, ball: G.s.ball }); }
  function setup(team, keeper) {
    const s = G.s, b = s.ball; G.turn = team; G.ring = null; G.lift = 0; G.bend = 0; G.loft = .2; G.top = false; drag = null; G.hold = null; pad();
    G.kicker = pickKicker(team, keeper); G.angle = Math.atan2(-b.x * .7, (team ? P.HL : -P.HL) - b.z); fixKicker();
    for (const c of s.cards) if (c !== G.kicker) Object.assign(c, AI.legalMove(s, c, c.x, c.z, G.rules, c.team === team), { vx: 0, vz: 0, va: 0, off: 0 });
    spread(); Sound.place(); scoreboard(); if (G.mode !== 'demo') look();
    G.plan = []; for (const t of [1 - team, team]) if (!human(t)) for (let i = 0, n = t === team ? 1 : AI.SKILL[G.level].moves; i < n; i++) G.plan.push(t); G.planT = .55;
    G.clock = LIMIT; G.phase = 'setup'; show('kick', human(team)); show('ready', !human(team) && G.mode !== 'demo'); drawAim();
    say(human(team) ? `${G.mode === 'two' ? name(team) + ' to kick. ' : ''}Drag your cards to set up. Drag the grass to aim. Hold Tap, then let go.` : G.mode === 'demo' ? '' : `${name(team)} to kick. Drag your cards to block, then press Ready.`);
  }
  /* cards may not stand on each other; they shuffle sideways inside their stripe */
  function spread(fixed) {
    const cs = G.s.cards;
    for (let it = 0; it < 14; it++) for (const c of cs) { if (c === fixed || c === G.kicker || c.gk) continue; for (const o of cs) { if (o === c) continue; const dx = c.x - o.x || .01, dz = c.z - o.z, d = Math.hypot(dx, dz); if (d < 2.05) c.x = clamp(c.x + Math.sign(dx) * (2.06 - d) * .7, -P.HW + 1, P.HW - 1); } }
  }
  function runPlan(dt) {                       // the computer arranges one card at a time, where you can see it
    if (!G.plan.length) return true; G.planT -= dt; if (G.planT > 0) return false;
    const t = G.plan.shift(), m = AI.arrange(G.s, G.kicker, G.turn, t, G.rules); if (m) { Object.assign(m.card, { x: m.x, z: m.z, a: m.a }); spread(m.card); Sound.place(); drawAim(); } G.planT = m ? (G.mode === 'demo' ? .25 : .45) : .02; return false;
  }
  function timeUp() {                          // too long to set up: yellow card, and two yellows make a red
    const t = G.turn, other = 1 - t, who = human(t) ? t : other; G.cards[who].push('y'); Sound.whistle(); G.clock = LIMIT;
    if (G.cards[who].filter(c => c === 'y').length % 2 === 0) { const left = G.s.cards.filter(c => c.team === who && !c.gk && c !== G.kicker); G.out[who]++; if (left.length) { G.s.cards.splice(G.s.cards.indexOf(left[left.length - 1]), 1); View.drop(left[left.length - 1]); } banner('Red card', `Two yellows. ${name(who)} lose a player.`); }
    else banner('Yellow card', `${name(who)} took too long to set up.`);
    scoreboard(); drawAim();
  }
  function ready() {                           // you have set up: the computer takes its kick
    if (G.phase !== 'setup' || human(G.turn)) return; show('ready', false); say(''); drag = null; G.phase = 'think'; G.t = 0; G.cpu = { gen: G.mode === 'pen' ? null : AI.think(G.s, G.kicker, G.turn, G.rules, G.level) };
    if (G.mode === 'pen') { const k = G.s.cards.find(c => c.gk && c.team === 0).x, side = Math.abs(k) < .3 ? (Math.random() < .5 ? -1 : 1) : -Math.sign(k); G.cpu.best = { angle: Math.atan2(side * (1.2 + Math.random() * .9), P.HL), power: .55 + Math.random() * .25, curl: (Math.random() - .5) * .3, loft: Math.random() * .25 }; }
  }
  function cpuKick(dt) {
    const c = G.cpu, t0 = performance.now(); G.t += dt; while (c.gen && performance.now() - t0 < 7) { const q = c.gen.next(); if (q.done) { c.best = q.value; c.gen = null; } }
    if (!c.best) return; const d = Math.atan2(Math.sin(c.best.angle - G.angle), Math.cos(c.best.angle - G.angle)); G.angle += clamp(d, -dt * 3, dt * 3); fixKicker();
    if (Math.abs(d) < .02 && G.t > (G.mode === 'demo' ? .5 : .9)) strike(G.mode === 'pen' ? { ...c.best, angle: c.best.angle + AI.gauss() * AI.SKILL[G.level].ang * .7 } : AI.shake(c.best, AI.SKILL[G.level]));
  }

  /* ---------- the tap ---------- */
  function strike(sh) {
    const s = G.s, t = G.turn; drag = null; G.hold = null; G.plan = []; clearAim(); for (const id of ['kick', 'ready', 'clock', 'msg']) show(id, false);
    if (human(t)) sh.angle += AI.gauss() * (.008 + .022 * sh.power) * (G.level === 'easy' ? .6 : 1);       // harder taps are less exact
    G.angle = sh.angle; Object.assign(G.kicker, Phys.kickerPose(s.ball, sh.angle)); s.log = [];
    Phys.tap(s, G.kicker, sh.angle, sh.power, sh.curl, sh.loft); View.tapCard(G.kicker); Sound.tap(sh.power);
    G.phase = 'fly'; G.acc = 0; G.flew = 0; G.last = t; G.rec = []; G.shot = sh; G.outT = 0; G.lift = 0;
  }
  function settle() {
    const s = G.s, b = s.ball; if (G.mode === 'trick') return trickDone(false); if (G.mode === 'pen') return penDone(false);
    let next, title, text, x = b.x, z = b.z, keeper = false;
    if (s.out) {
      const r = Phys.restart(s.out, s.touch === undefined ? G.last : s.touch); next = r.team; x = r.x; z = r.z; keeper = r.kind === 'Goal kick'; title = r.kind; G.touches = FREE_TOUCHES;
      text = keeper ? `The ${name(next)} keeper takes it.` : r.kind === 'Corner kick' ? `Off a defender. ${name(next)} take it.` : `Over the side. ${name(next)} kick it in.`;
    } else {
      next = AI.ownerAt(s, b.x, b.z, G.last, G.rules); const again = next === G.last;
      if (G.rules.zones) { title = again ? 'Kick again' : 'Zone switch'; text = again ? `Still in a ${name(next)} zone.` : `The ball is in a ${name(next)} zone. Their kick.`; View.flashZone(again && Phys.zoneAt(b.z) % 2 !== next ? (Phys.zoneAt(b.z - P.R) % 2 === next ? Phys.zoneAt(b.z - P.R) : Phys.zoneAt(b.z + P.R)) : Phys.zoneAt(b.z), G.teams[next].a); }
      else if (again && --G.touches <= 0) { next = 1 - next; G.touches = FREE_TOUCHES; title = 'Three touches'; text = `${name(next)} ball.`; } else if (!again) { G.touches = FREE_TOUCHES; title = 'Turned over'; text = `${name(next)} are nearest. Their kick.`; } else { title = 'Kick again'; text = `${name(next)} are nearest.`; }
    }
    s.ball = Phys.makeBall(clamp(x, -P.HW, P.HW), clamp(z, -P.HL + .3, P.HL - .3)); s.out = null; G.phase = 'step'; banner(title, text);
    G.ring = { x: s.ball.x, z: s.ball.z, color: G.teams[next].a }; after(1, () => setup(next, keeper));
  }
  function goal(team) {
    const s = G.s; G.score[team]++; scoreboard(); G.phase = 'goal';
    if (G.mode !== 'demo') { shout('Goal!'); if (human(team)) { Sound.cheer(); View.burst(s.ball.x, s.ball.z * .93, [G.teams[team].a, G.teams[team].b, '#ffffff']); } else Sound.groan(); View.bump(.3); }
    const go = () => { if (G.mode === 'demo') return kickoff(1 - team); if (G.mode === 'trick') return trickDone(true); if (G.mode === 'pen') return penDone(true); if (G.score[team] >= TARGET) return finish(team); kickoff(1 - team); };
    after(1.1, () => G.mode === 'demo' ? go() : replay(go));
  }
  function replay(done) {
    G.phase = 'replay'; G.replay = { i: Math.max(0, G.rec.length - 95), done }; show('skip', true); const e = G.rec[G.rec.length - 1]; View.setCamera('replay'); View.replayCam(Math.sign(e.b[2]), e.b[0], true);
  }
  function endReplay() { const r = G.replay; if (!r) return; G.replay = null; show('skip', false); G.phase = 'step'; View.setCamera('play', { side: 1, snap: true }); r.done(); }

  /* ---------- penalties: from the centre spot, keeper only ---------- */
  function penalty(team) {
    const q = team ? -1 : 1, list = [Phys.makeCard(team, 6, 0, 2.2 * q, team ? 0 : Math.PI), Phys.makeCard(1 - team, 0, 0, -14.9 * q, team ? Math.PI : 0, 1)];
    for (let i = 1; i < 4; i++) for (const e of [-1, 1]) { const c = Phys.makeCard(1 - team, i, e * 8.6, (-3 - i * 2.2) * q, e * Math.PI / 2); list.push(c); }
    for (const [i, x] of [[1, -5.5], [2, 5.5]]) list.push(Phys.makeCard(team, i, x, 1.6 * q, team ? 0 : Math.PI));
    newCards(list); G.turn = team; G.kicker = list[0]; G.plan = []; G.lift = 0; G.bend = 0; G.loft = .1; G.top = false; pad(); G.angle = team ? 0 : Math.PI; fixKicker(); drag = null; G.clock = LIMIT; G.phase = 'setup';
    if (!human(1 - team)) { list[1].x = (Math.random() * 2 - 1) * 1.5; list[1].a += (Math.random() - .5) * .9; } team ? View.setCamera('pen', { side: 1 }) : look(); scoreboard(); show('kick', !team); show('ready', !!team); drawAim();
    say(team ? 'Drag your keeper into place, then press Ready.' : 'Drag the grass to aim. Hold Tap, then let go.');
  }
  function penDone(hit) {
    const t = G.turn; G.pens[t].push(hit); if (!hit) { shout(G.s.hits ? 'Saved' : 'Missed'); if (t) Sound.cheer(); else Sound.groan(); }
    G.phase = 'step'; scoreboard(); const [a, b] = G.pens, n = 5; let win = -1;
    if (a.length <= n && b.length <= n) { const ra = n - a.length, rb = n - b.length; if (G.score[0] > G.score[1] + rb) win = 0; if (G.score[1] > G.score[0] + ra) win = 1; }
    else if (a.length === b.length && G.score[0] !== G.score[1]) win = G.score[0] > G.score[1] ? 0 : 1;
    after(hit ? .2 : 1.1, () => win >= 0 ? finish(win) : penalty(1 - t));
  }

  /* ---------- trick shots ---------- */
  function setTrick() {
    const L = LEVELS[G.trick], D = Math.PI / 180, list = [Phys.makeCard(0, 6, L.ball[0], L.ball[1] + 2, Math.PI)], keep = G.keep && G.keep.n === G.trick ? G.keep : null;
    L.cards.forEach((c, i) => list.push(Phys.makeCard(1, c[3] ? 0 : 1 + i % 6, c[0], c[1], c[2] * D, c[3])));
    newCards(list); G.s.ball = Phys.makeBall(...L.ball); G.next = null; G.turn = 0; G.kicker = list[0]; G.plan = []; G.score = [0, 0]; G.replay = null; G.ring = null; G.lift = 0; G.top = false; drag = null; G.hold = null; show('skip', false); show('end', false);
    G.bend = keep ? keep.bend : 0; G.loft = keep ? keep.loft : .2; pad(); G.angle = keep ? keep.angle : Math.atan2(-L.ball[0], -P.HL - L.ball[1]); fixKicker(); scoreboard(); look(); G.phase = 'setup'; show('kick', true); say(L.tip); drawAim();
  }
  function trickDone(hit) {
    G.tries++; G.keep = { n: G.trick, angle: G.angle, bend: G.sent ? G.sent.bend : 0, loft: G.sent ? G.sent.loft : .2 };
    if (!hit) { banner(G.s.hits ? 'Blocked' : 'Wide', 'Your aim is kept. Adjust and go again.'); G.phase = 'step'; after(.7, setTrick); return; }
    const n = G.tries === 1 ? 3 : G.tries <= 3 ? 2 : 1, last = G.trick === LEVELS.length - 1; stars[G.trick] = Math.max(stars[G.trick] || 0, n); store.set('stars2', stars);
    G.phase = 'over'; $('endT').textContent = ['', 'In the net', 'Lovely', 'First try'][n]; $('endP').innerHTML = starRow(n); $('again').textContent = last ? 'All trick shots' : 'Next trick'; G.again = () => last ? openTricks() : start('trick', G.trick + 1); show('end', true); $('again').focus();
  }
  const starRow = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  function openTricks() {
    if (G.mode !== 'demo') start('demo'); show('menu', false); show('tricks', true);
    $('levels').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}">${i + 1}. ${l.name}${starRow(stars[i] || 0)}</button>`).join('');
  }
  function openMenu() { start('demo'); show('menu', true); const n = Object.values(stars).reduce((a, b) => a + b, 0); $('starsum').textContent = n ? `${n} of ${LEVELS.length * 3} stars` : '8 puzzles'; }
  function finish(w) {
    G.phase = 'over'; Sound.whistle(); const me = G.mode !== 'two';
    $('endT').textContent = me ? (w === 0 ? 'You win the cup' : `${name(1)} win`) : `${name(w)} win`; $('endP').textContent = `${name(0)} ${G.score[0]}, ${name(1)} ${G.score[1]}${G.mode === 'pen' ? ' on penalties' : ''}.`;
    $('again').textContent = 'Play again'; const m = G.mode; G.again = () => start(m); show('end', true); $('again').focus();
  }

  /* ---------- on-screen pieces ---------- */
  function scoreboard() {
    if (G.mode === 'demo') return;
    for (const t of [0, 1]) { const e = $('n' + t); e.textContent = G.mode === 'trick' ? ['Trick ' + (G.trick + 1), 'Try ' + (G.tries + 1)][t] : name(t); e.style.setProperty('--c', G.teams[t].a); e.classList.toggle('turn', G.mode !== 'trick' && G.turn === t); for (const c of G.cards[t]) e.insertAdjacentHTML('beforeend', `<i class="yc"></i>`); }
    $('score').textContent = G.mode === 'trick' ? LEVELS[G.trick].name : G.score.join(' – ');
    const mark = l => Array.from({ length: Math.max(5, l.length) }, (_, i) => `<i class="${i < l.length ? (l[i] ? 'in' : 'no') : ''}"></i>`).join('');
    $('pips').innerHTML = G.mode === 'pen' ? mark(G.pens[0]) + '<u></u>' + mark(G.pens[1]) : '';
  }
  /* the little card: where your finger lands on it */
  function pad() { $('dot').style.left = 50 + G.bend * 38 + '%'; $('dot').style.top = 88 - G.loft * 76 + '%'; }
  function padAt(e) { const b = $('pad').getBoundingClientRect(); let u = clamp(((e.clientX - b.left) / b.width - .5) / .38, -1, 1); if (Math.abs(u) < .1) u = 0; G.bend = u; G.loft = clamp((.88 - (e.clientY - b.top) / b.height) / .76, 0, 1); pad(); drawAim(); }
  const curl = () => -G.bend;                 // tap the right side and the ball bends left
  function clearAim() { View.aim && View.aim(null); }
  function drawAim() {
    if (G.phase !== 'setup' || !human(G.turn)) return; fixKicker();
    const q = Phys.clone(G.s), k = q.cards[G.s.cards.indexOf(G.kicker)], max = G.mode === 'pen' ? 7 : G.mode === 'trick' ? 11 : G.level === 'hard' ? 9 : 60, path = []; Phys.tap(q, k, G.angle, G.hold ? Math.max(.03, G.lift) : .5, curl(), G.loft);
    let d = 0, px = q.ball.x, pz = q.ball.z, m = .7, end = null;
    for (let i = 0; i < 2000; i++) {
      Phys.step(q, P.DT); const b = q.ball; d += Math.hypot(b.x - px, b.z - pz); px = b.x; pz = b.z; if (d >= m && path.length < 88) { path.push({ x: b.x, y: b.y, z: b.z }); m += .55; }
      if (q.hits) { end = { hit: true, x: b.x, y: b.y, z: b.z }; break; } if (q.goal >= 0) { end = { ring: '#ffffff', x: b.x, z: b.z }; break; } if (q.out) { end = { hit: true, x: b.x, y: 0, z: b.z }; break; } if (d > max) break;
      if (Phys.resting(q)) { const o = G.mode === 'match' || G.mode === 'two' ? AI.ownerAt(q, b.x, b.z, G.turn, G.rules) : G.turn; end = { ring: G.teams[o].a, x: b.x, z: b.z }; break; }
    }
    View.aim(path.length > 1 ? path : null, '#ffffff', end);
  }

  /* ---------- input ---------- */
  let drag = null;
  const around = p => Math.atan2(G.s.ball.x - p.x, G.s.ball.z - p.z), cvs = $('table');
  function movable(e, p) {
    const sides = [0, 1].filter(human), ok = c => sides.includes(c.team) && c !== G.kicker && (G.mode !== 'pen' || c.gk), mine = G.mode === 'trick' ? [] : G.s.cards.filter(ok);
    return View.pick(e.clientX, e.clientY, mine) || mine.map(c => [c, Math.hypot(c.x - p.x, c.z - p.z)]).filter(q => q[1] < 1.4).sort((a, b) => a[1] - b[1]).map(q => q[0])[0] || (G.mode === 'pen' && G.turn === 1 ? mine[0] : null);
  }
  function holdStart() { if (G.phase === 'setup' && human(G.turn) && !G.hold) { Sound.wake(); G.hold = { t: 0 }; G.lift = 0; } }
  function holdEnd(fire) { if (!G.hold) return; const t = G.hold.t, p = G.lift; G.hold = null; G.lift = 0; $('fill').style.height = 0; if (fire && t > .05 && G.phase === 'setup') { G.sent = { bend: G.bend, loft: G.loft }; strike({ angle: G.angle, power: Math.max(.03, p), curl: curl(), loft: G.loft }); } else drawAim(); }
  cvs.addEventListener('pointerdown', e => {
    Sound.wake(); if (e.button || drag) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (G.phase === 'replay') return endReplay(); if (G.phase !== 'setup') return; const p = View.point(e.clientX, e.clientY); if (!p) return;
    const c = movable(e, p); if (c) drag = { id: e.pointerId, c, dx: c.x - p.x, dz: c.z - p.z, x0: e.clientX, y0: e.clientY, go: false }; else if (human(G.turn)) drag = { id: e.pointerId, a: around(p), from: G.angle };
    if (drag) try { cvs.setPointerCapture(e.pointerId); } catch (x) {}
  });
  cvs.addEventListener('pointermove', e => {
    const p = View.point(e.clientX, e.clientY); if (!p) return;
    if (!drag) { if (e.pointerType === 'mouse') cvs.style.cursor = G.phase !== 'setup' ? 'default' : movable(e, p) ? 'grab' : human(G.turn) ? 'ew-resize' : 'default'; return; }
    if (drag.id !== e.pointerId || G.phase !== 'setup') return;
    if (drag.c) { if (!drag.go && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return; drag.go = true; const m = AI.legalMove(G.s, drag.c, p.x + drag.dx, p.z + drag.dz, G.rules, drag.c.team === G.turn); Object.assign(drag.c, m); drawAim(); return; }
    let da = around(p) - drag.a; da = Math.atan2(Math.sin(da), Math.cos(da)); G.angle = drag.from + da; drawAim();
  });
  function drop(e) { if (!drag || drag.id !== e.pointerId) return; if (drag.c && drag.go && G.phase === 'setup') { spread(drag.c); Sound.place(); drawAim(); } drag = null; }
  cvs.addEventListener('pointerup', drop); cvs.addEventListener('pointercancel', drop); cvs.addEventListener('contextmenu', e => e.preventDefault());
  { const t = $('tap'); t.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { t.setPointerCapture(e.pointerId); } catch (x) {} holdStart(); });
    t.addEventListener('pointerup', e => { const b = t.getBoundingClientRect(), m = 60; holdEnd(e.clientX > b.left - m && e.clientX < b.right + m && e.clientY > b.top - m && e.clientY < b.bottom + m); }); t.addEventListener('pointercancel', () => holdEnd(false)); t.addEventListener('contextmenu', e => e.preventDefault());
    const d = $('pad'); let on = false; d.addEventListener('pointerdown', e => { on = true; try { d.setPointerCapture(e.pointerId); } catch (x) {} padAt(e); }); d.addEventListener('pointermove', e => { if (on) padAt(e); }); for (const n of ['pointerup', 'pointercancel']) d.addEventListener(n, () => { on = false; }); }
  addEventListener('keydown', e => {
    const k = e.key, l = k.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (G.phase === 'replay' && (k === ' ' || k === 'Enter' || k === 'Escape')) { e.preventDefault(); return endReplay(); }
    if (k === 'Escape') { if (!$('help').hidden) return closeHelp(); return holdEnd(false); }
    if (l === 'r' && G.mode === 'trick' && G.phase !== 'over') { if (G.phase === 'fly') G.tries++; return setTrick(); }
    const btn = e.target.closest && e.target.closest('button'); if (G.phase !== 'setup' || (btn && btn.id !== 'tap')) return;
    if (!human(G.turn)) { if (k === 'Enter') ready(); return; }
    const f = e.shiftKey ? .006 : .025;
    if (k === 'ArrowLeft') G.angle += f; else if (k === 'ArrowRight') G.angle -= f; else if (k === 'ArrowUp') G.loft = clamp(G.loft + .08, 0, 1); else if (k === 'ArrowDown') G.loft = clamp(G.loft - .08, 0, 1);
    else if (l === 'q') G.bend = clamp(G.bend - .1, -1, 1); else if (l === 'e') G.bend = clamp(G.bend + .1, -1, 1); else if (l === 'v') return topView(); else if (k === ' ') { if (!e.repeat) holdStart(); } else return;
    e.preventDefault(); pad(); drawAim();
  });
  addEventListener('keyup', e => { if (e.key === ' ') holdEnd(true); });
  function topView() { if (G.phase === 'setup' && human(G.turn)) { G.top = !G.top; look(); } }

  /* ---------- buttons ---------- */
  function shirts() {
    for (const q of [0, 1]) { const key = q ? 'b' : 'a', other = q ? 'a' : 'b'; $('club' + q).innerHTML = TEAMS.map((t, i) => `<button data-i="${i}" aria-label="${t.name}" title="${t.name}" aria-pressed="${pref[key] === i}" ${pref[other] === i ? 'disabled' : ''}></button>`).join(''); [...$('club' + q).children].forEach((b, i) => { b.style.backgroundImage = `url(${shirtImg[i]})`; }); $('l' + q).innerHTML = `${q ? 'Rival' : 'Your club'} <span>${TEAMS[pref[key]].name}</span>`; }
    $('level').innerHTML = ['easy', 'normal', 'hard'].map(l => `<button data-v="${l}" aria-pressed="${pref.level === l}">${l[0].toUpperCase() + l.slice(1)}</button>`).join('');
  }
  function rules() { $('rules').innerHTML = [[true, 'Zone mode'], [false, 'Free play']].map(([v, n]) => `<button data-v="${v}" aria-pressed="${pref.zones === v}">${n}</button>`).join(''); $('form').innerHTML = FORMS.map((f, i) => `<button data-v="${i}" aria-pressed="${pref.form === i}">${f.join('-')}</button>`).join(''); }
  $('rules').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pref.zones = b.dataset.v === 'true'; store.set('pref3', pref); rules(); } });
  $('form').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pref.form = +b.dataset.v; store.set('pref3', pref); rules(); } });
  let shirtImg = [];
  for (const q of [0, 1]) $('club' + q).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pref[q ? 'b' : 'a'] = +b.dataset.i; store.set('pref3', pref); shirts(); start('demo'); show('menu', true); $('club' + q).children[b.dataset.i].focus(); });
  $('level').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pref.level = b.dataset.v; store.set('pref3', pref); shirts(); } });
  $('menu').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; Sound.wake(); b.dataset.mode === 'tricks' ? openTricks() : start(b.dataset.mode); });
  $('levels').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) { Sound.wake(); start('trick', +b.dataset.l); } });
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => b.closest('#help') ? closeHelp() : openMenu()));
  function closeHelp() { show('help', false); show('menu', true); $('how').focus(); }
  $('how').onclick = () => { show('menu', false); show('help', true); }; $('quit').onclick = openMenu; $('endMenu').onclick = openMenu; $('again').onclick = () => G.again(); $('skip').onclick = endReplay;
  $('view').onclick = () => { topView(); $('view').blur(); }; $('ready').onclick = ready;
  $('retry').onclick = () => { if (G.phase !== 'over') { if (G.phase === 'fly') G.tries++; setTrick(); } };
  const icon = () => { $('sound').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${Sound.on ? '<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>'}</svg>`; $('sound').setAttribute('aria-label', Sound.on ? 'Mute sound' : 'Turn sound on'); };
  $('sound').onclick = () => { Sound.toggle(); icon(); };

  /* ---------- the loop ---------- */
  function record() { const s = G.s; G.rec.push({ b: [s.ball.x, s.ball.y, s.ball.z], c: s.cards.map(c => [c.x, c.z, c.a]) }); if (G.rec.length > 400) G.rec.shift(); }
  function fly(dt) {
    const s = G.s; G.acc = Math.min(G.acc + dt, .1);
    while (G.acc >= 1 / 60) {
      G.acc -= 1 / 60; G.flew += 1 / 60; for (let i = 0; i < 4; i++) Phys.step(s, P.DT); record();
      for (const e of s.log) {
        if (e.type === 'out') { if (G.mode !== 'demo' && G.mode !== 'trick' && G.phase === 'fly') Sound.whistle(); continue; }
        if (G.mode !== 'demo' && e.type !== 'goal') Sound.hit(e.type === 'cushion' ? 'card' : e.type, e.v); if (e.card) View.wobble(e.card, e.v); if (e.v > 20 && e.type === 'card') View.bump(.1);
      }
      s.log.length = 0; if (G.phase !== 'fly') continue;
      if (s.goal >= 0) { goal(s.goal); return; }
      if (s.out) G.outT += 1 / 60;
      if ((Phys.resting(s) && G.flew > .55) || G.outT > .8 || G.flew > 9) { settle(); return; }
    }
  }
  function tick(dt) {
    if (G.next) { G.wait -= dt; if (G.wait <= 0) { const f = G.next; G.next = null; f(); } }
    if (G.phase === 'setup') {
      const done = runPlan(dt); if (G.mode === 'demo' && done) ready();
      if ((G.mode === 'match' || G.mode === 'two') && !G.hold && $('help').hidden) { G.clock -= dt; show('clock', G.clock < 11); $('clock').textContent = Math.ceil(G.clock); if (G.clock <= 0) timeUp(); }
      if (G.hold) { G.hold.t += dt; G.lift = Math.min(1, G.hold.t / CHARGE); $('fill').style.height = G.lift * 100 + '%'; drawAim(); }
    } else if (G.phase === 'think') cpuKick(dt);
    if (G.phase === 'fly' || G.phase === 'goal') fly(dt);
    if (G.replay) {
      const r = G.replay, f = G.rec[Math.min(G.rec.length - 1, r.i | 0)]; r.i += dt * 60 * .35; const b = G.s.ball;
      b.vx = b.vz = 0; [b.x, b.y, b.z] = f.b; G.s.cards.forEach((c, i) => { [c.x, c.z, c.a] = f.c[i]; }); if (r.i > G.rec.length + 8) endReplay();
    }
  }
  let prev = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now; tick(dt);
    View.update(dt, G.s, { fast: ['fly', 'goal', 'replay'].includes(G.phase), held: drag && drag.c && drag.go ? drag.c : null, ring: G.phase === 'step' ? G.ring : null });
    requestAnimationFrame(frame);
  }
  async function boot() {
    try { await document.fonts.load('800 40px "Anek"', 'Aa1'); } catch (e) {}
    shirtImg = TEAMS.map(t => drawJersey(t, '', '', false, false, 128).toDataURL());
    try { View.init(cvs); } catch (e) { document.querySelector('#menu .lead').textContent = 'This game needs WebGL, and this browser has it turned off. Try Chrome, Edge or Firefox.'; console.error(e); return; }
    icon(); shirts(); rules(); openMenu(); requestAnimationFrame(frame);
  }
  window.KAGOJ = { G, start, strike, tick, setTrick, ready, FORMS };
  boot();
}
