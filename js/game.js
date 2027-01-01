/* Kagoj Cup - rules, turns, input and screens */
{
  const { P, clamp } = Phys, $ = id => document.getElementById(id), TAU = Math.PI * 2;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kagoj-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kagoj-' + k, JSON.stringify(v)); } catch (e) {} } };
  const pref = Object.assign({ a: 0, b: 1, level: 'normal' }, store.get('pref', {}));
  let stars = store.get('stars', {});
  const TARGET = 3, TAPS = 3;
  const FORM = [[0, 14.9, 1], [-5, 10], [5, 10], [0, 7.5], [-6, 3], [6, 3], [0, 2.7]];   // keeper first, for the near side
  const G = { mode: 'demo', phase: 'idle', s: Phys.makeState(), teams: [TEAMS[0], TEAMS[1]], score: [0, 0], wait: 0, next: null };

  const human = t => G.mode === 'two' ? true : G.mode === 'demo' ? false : t === 0;
  const name = t => G.teams[t].name;
  const say = m => { $('msg').textContent = m; };
  const after = (t, f) => { G.wait = t; G.next = f; };
  const show = (id, v) => { $(id).hidden = !v; };
  function shout(t) { if (G.mode === 'demo') return; const e = $('shout'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  /* ---------- starting things ---------- */
  function start(mode, level) {
    clearAim(); G.mode = mode; G.level = pref.level; G.score = [0, 0]; G.next = null; G.held = null; G.replay = null; G.kicker = null; G.phase = 'idle';
    G.teams = [TEAMS[pref.a], TEAMS[pref.b]];
    for (const id of ['menu', 'tricks', 'end', 'help', 'ready', 'skip', 'controls']) show(id, false);
    show('hud', mode !== 'demo'); show('quit', mode !== 'demo'); show('retry', mode === 'trick'); setChip(false); setCurl(0);
    if (mode === 'demo') { G.level = 'normal'; View.setCamera('menu'); kickoff(Math.random() < .5 ? 0 : 1); }
    if (mode === 'match' || mode === 'two') { View.setCamera('play', { side: 1 }); Sound.whistle(); kickoff(0); }
    if (mode === 'pen') { G.pens = [[], []]; G.round = 0; View.setCamera('pen', { side: 1, penEnd: 1 }); Sound.whistle(); penalty(0); }
    if (mode === 'trick') { G.trick = level; G.tries = 0; View.setCamera('play', { side: 1 }); setTrick(); }
  }
  function newCards(list) { G.s = Phys.makeState(list); View.setCards(list, G.teams); }
  function kickoff(team) {
    const list = [];
    for (const t of [0, 1]) FORM.forEach((f, i) => { const q = t ? -1 : 1; list.push(Phys.makeCard(t, i, f[0] * q, f[1] * q, (t ? 0 : Math.PI) + (Math.random() - .5) * .3, f[2])); });
    newCards(list); G.taps = TAPS; G.first = true; turn(team);
  }

  /* ---------- a turn: step up, block, aim, tap ---------- */
  function turn(team) {
    const s = G.s, b = s.ball; G.turn = team; G.held = null; G.moved = [false, false]; G.ring = null;
    G.kicker = Phys.nearest(s, b.x, b.z, team);
    const ang = Math.atan2(-b.x * .6, (team ? P.HL : -P.HL) - b.z);
    Object.assign(G.kicker, Phys.kickerPose(b, ang), { vx: 0, vz: 0, va: 0 });
    Phys.separate(s, G.kicker, b.x, b.z, 2.5); Sound.place();
    if (G.mode === 'two') View.setCamera('play', { side: team ? -1 : 1 });
    scoreboard(); G.phase = 'step'; say('');
    const rival = 1 - team;
    after(.45, () => {
      if (G.first) { G.first = false; return attack(); }
      if (human(rival)) {
        G.phase = 'defend'; show('ready', true); $('ready').textContent = G.mode === 'two' ? name(rival) + ' ready' : 'Done defending';
        say(`${name(team)} have the ball. ${G.mode === 'two' ? name(rival) + ', s' : 'S'}lide one card to block.`);
      } else {
        const mv = AI.defend(s, G.kicker, team, G.level);
        if (mv) { Object.assign(mv.card, { x: mv.x, z: mv.z, a: mv.a }); Phys.separate(s, mv.card, b.x, b.z, 2.5); Object.assign(G.kicker, Phys.kickerPose(b, G.kicker.a)); Sound.place(); }
        after(mv ? .5 : .1, attack);
      }
    });
  }
  function attack() {
    show('ready', false); G.held = null; const t = G.turn;
    if (human(t)) {
      G.phase = 'aim'; show('controls', true);
      const left = G.taps === 1 ? 'Last tap.' : `${G.taps} taps left.`;
      say(G.mode === 'trick' ? `${LEVELS[G.trick].name}. ${LEVELS[G.trick].tip}` : G.mode === 'pen' ? 'The keeper keeps moving. Pick your moment.' : `${G.mode === 'two' ? name(t) + '. ' : ''}${left} Drag back to shoot, or slide a card first.`);
    } else {
      G.phase = 'think'; if (G.mode !== 'demo') say(`${name(t)} line it up`);
      G.think = { gen: AI.think(G.s, G.kicker, t, G.taps, G.level), t: 0 };
    }
  }
  function strike(sh) {
    const s = G.s; clearAim(); show('controls', false); G.reach = null; G.held = null;
    if (sh.power > .85 && human(G.turn)) sh.angle += AI.gauss() * .05 * (sh.power - .85) / .15;      // over-hit: shaky finger
    if (sh.chip && human(G.turn) && G.mode !== 'trick') sh.angle += AI.gauss() * .025;                 // a chip is never quite as exact
    Object.assign(G.kicker, Phys.kickerPose(s.ball, sh.angle)); s.log = [];
    Phys.tap(s, G.kicker, sh.angle, sh.power, sh.curl, sh.chip); View.tapCard(G.kicker); Sound.tap(sh.power);
    G.phase = 'fly'; G.acc = 0; G.flew = 0; G.last = G.turn; G.rec = []; G.shot = sh; say(''); setCurl(0); setChip(false);
  }
  function settle() {
    const s = G.s, b = s.ball;
    for (const c of s.cards) { c.vx = c.vz = c.va = 0; c.off = 0; }
    if (G.mode === 'trick') return trickDone(false);
    if (G.mode === 'pen') return penDone(false);
    let next, why = '';
    if (s.offTable || Phys.outside(b)) { next = 1 - G.last; G.taps = TAPS; why = s.offTable ? 'Off the table.' : 'Out.'; if (G.mode !== 'demo') Sound.whistle(); }
    else {
      const own = Phys.nearest(s, b.x, b.z); next = own.team;
      if (next === G.last && --G.taps > 0) why = ''; else { why = next === G.last ? 'Three taps used.' : 'Turned over.'; if (next === G.last) next = 1 - next; G.taps = TAPS; }
    }
    const nb = Phys.makeBall(clamp(b.x, -P.HW + .4, P.HW - .4), clamp(b.z, -P.HL + .7, P.HL - .7));
    s.ball = nb; s.offTable = false; G.phase = 'step'; if (why) say(`${why} ${name(next)} ball.`);
    G.ring = { x: nb.x, z: nb.z, color: G.teams[next].a }; after(why ? .9 : .35, () => turn(next));
  }
  function goal(team) {
    const s = G.s; G.score[team]++; scoreboard(); G.phase = 'goal';
    if (G.mode !== 'demo') { shout('Goal!'); if (human(team)) { Sound.cheer(); View.burst(s.ball.x, s.ball.z * .93, [G.teams[team].a, G.teams[team].b, '#f2c230']); } else Sound.groan(); View.bump(.35); say(s.rails ? `${name(team)} score, off the ruler.` : G.shot.chip ? `${name(team)} score with a chip.` : Math.abs(G.shot.curl) > .4 ? `${name(team)} bend it in.` : `${name(team)} score.`); }
    const go = () => {
      if (G.mode === 'demo') return kickoff(1 - team);
      if (G.mode === 'trick') return trickDone(true);
      if (G.mode === 'pen') return penDone(true);
      if (G.score[team] >= TARGET) return finish(team);
      View.setCamera('play', { side: 1 }); kickoff(1 - team);
    };
    after(1.1, () => G.mode === 'demo' ? go() : replay(go));
  }
  function replay(done) {
    G.phase = 'replay'; G.replay = { i: Math.max(0, G.rec.length - 105), done }; G.keep = Phys.clone(G.s); show('skip', true); const e = G.rec[G.rec.length - 1]; View.setCamera('replay'); View.replayCam(Math.sign(e.b[2]), e.b[0], true); say('Replay');
  }
  function endReplay() {
    const r = G.replay; if (!r) return; G.replay = null; show('skip', false); G.phase = 'step'; say('');
    View.setCamera(G.mode === 'pen' ? 'pen' : 'play', { side: 1, snap: true }); r.done();
  }

  /* ---------- penalties ---------- */
  function penalty(team) {
    const list = [Phys.makeCard(team, 6, 0, -9.5 * (team ? -1 : 1), team ? 0 : Math.PI), Phys.makeCard(1 - team, 0, 0, -15.1 * (team ? -1 : 1), team ? Math.PI : 0, 1)], q = team ? -1 : 1;
    for (let i = 1; i < 5; i++) { list.push(Phys.makeCard(0, i, -1.4 - i * 2.2 + 1.1, 1 * q, q > 0 ? Math.PI : 0)); list.push(Phys.makeCard(1, i, 1.4 + i * 2.2 - 1.1, 1 * q, q > 0 ? Math.PI : 0)); }
    newCards(list); G.s.ball = Phys.makeBall(0, -7 * q); G.turn = team; G.kicker = list[0]; G.keeper = list[1]; G.taps = 1; G.kt = Math.random() * 6; G.moved = [true, true];
    Object.assign(G.kicker, Phys.kickerPose(G.s.ball, team ? 0 : Math.PI)); View.setCamera('pen', { side: 1, penEnd: team ? -1 : 1 }); scoreboard(); G.phase = 'step'; say('');
    after(.8, () => { if (team === 0) attack(); else { G.phase = 'save'; G.cpuAt = 2 + Math.random() * 2; say('Drag your keeper to save it.'); } });
  }
  function penDone(hit) {
    const t = G.turn; G.pens[t].push(hit); if (!hit) { shout('Saved'); if (t) Sound.cheer(); else Sound.groan(); }
    G.phase = 'step'; scoreboard();
    const [a, b] = G.pens, n = 5; let win = -1;
    if (a.length <= n && b.length <= n) { const ra = n - a.length, rb = n - b.length; if (G.score[0] > G.score[1] + rb) win = 0; if (G.score[1] > G.score[0] + ra) win = 1; }
    else if (a.length === b.length && G.score[0] !== G.score[1]) win = G.score[0] > G.score[1] ? 0 : 1;
    after(hit ? .2 : 1.1, () => win >= 0 ? finish(win) : penalty(1 - t));
  }
  function movePenKeeper(dt) {
    if (G.mode !== 'pen' || !G.keeper) return;
    if (G.turn === 0 && ['step', 'aim', 'fly'].includes(G.phase) && !G.s.netted) { const sp = AI.SKILL[G.level].keeper; G.kt += dt * sp; G.keeper.x = Math.sin(G.kt) * 1.75; G.keeper.z = -15.1; }
    if (G.phase === 'save') {
      G.cpuAt -= dt; if (G.cpuAt > 0) return;
      const sk = AI.SKILL[G.level], k = G.keeper.x, side = Math.abs(k) < .25 ? (Math.random() < .5 ? -1 : 1) : -Math.sign(k), tx = Math.random() < .12 ? k : side * (1.55 + Math.random() * .6);
      strike({ angle: Math.atan2(tx - G.s.ball.x, P.HL - G.s.ball.z) + AI.gauss() * sk.ang * 1.2, power: .45 + Math.random() * .25, curl: 0, chip: false });
    }
  }

  /* ---------- trick shots ---------- */
  function setTrick() {
    const L = LEVELS[G.trick], D = Math.PI / 180; G.s && (G.next = null);
    const list = [Phys.makeCard(0, 6, L.ball[0], L.ball[1] + 2, Math.PI)]; L.cards.forEach((c, i) => list.push(Phys.makeCard(1, c[3] ? 0 : 1 + i % 6, c[0], c[1], c[2] * D, c[3])));
    newCards(list); G.s.ball = Phys.makeBall(...L.ball); G.turn = 0; G.taps = 1; G.kicker = list[0]; G.moved = [true, true]; G.score = [0, 0]; G.replay = null; G.ring = null; show('skip', false); show('end', false); $('chip').hidden = !!L.noChip;
    Object.assign(G.kicker, Phys.kickerPose(G.s.ball, Math.atan2(-L.ball[0], -P.HL - L.ball[1]))); scoreboard(); View.setCamera('play', { side: 1 }); attack();
  }
  function trickDone(hit) {
    G.tries++;
    if (!hit) { say('Not this time.'); G.phase = 'step'; after(.7, setTrick); return; }
    const n = G.tries === 1 ? 3 : G.tries <= 3 ? 2 : 1, last = G.trick === LEVELS.length - 1; stars[G.trick] = Math.max(stars[G.trick] || 0, n); store.set('stars', stars);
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
    for (const t of [0, 1]) { $('n' + t).textContent = G.mode === 'trick' ? ['Trick ' + (G.trick + 1), 'Try ' + (G.tries + 1)][t] : name(t); $('n' + t).style.setProperty('--c', G.teams[t].a); }
    $('score').textContent = G.mode === 'trick' ? LEVELS[G.trick].name : G.score.join(' – ');
    const mark = l => Array.from({ length: Math.max(5, l.length) }, (_, i) => `<i class="${i < l.length ? (l[i] ? 'in' : 'no') : ''}"></i>`).join('');
    $('pips').innerHTML = G.mode === 'pen' ? mark(G.pens[0]) + '<u></u>' + mark(G.pens[1]) : G.mode === 'trick' ? '' : [1, 2, 3].map(i => `<i class="${i <= G.taps ? 'on' : ''}"></i>`).join('');
  }
  const setCurl = v => { $('curl').value = Math.round(clamp(v, -1, 1) * 100); drawAim(); }, setChip = v => { $('chip').setAttribute('aria-pressed', v); drawAim(); };
  const curl = () => $('curl').value / 100, chip = () => $('chip').getAttribute('aria-pressed') === 'true' && !$('chip').hidden;

  /* ---------- aiming ---------- */
  let drag = null, aim = null;
  function clearAim() { aim = null; View.aim && View.aim(null); $('power').firstElementChild.style.width = 0; }
  function drawAim() {
    if (!aim || G.phase !== 'aim') return;
    const hot = aim.power > .85, bar = $('power').firstElementChild; bar.style.width = aim.power * 100 + '%'; bar.className = hot ? 'hot' : '';
    Object.assign(G.kicker, Phys.kickerPose(G.s.ball, aim.angle));
    const q = Phys.makeState([], { ...G.s.ball }); Phys.tap(q, null, aim.angle, aim.power, curl(), chip());      // same physics as the real shot, minus the cards
    const path = [], max = 15; let d = 0, px = q.ball.x, pz = q.ball.z, mark = .8;
    for (let i = 0; i < 1400 && d < max && !Phys.resting(q); i++) { Phys.step(q, P.DT); d += Math.hypot(q.ball.x - px, q.ball.z - pz); px = q.ball.x; pz = q.ball.z; if (d >= mark) { path.push({ x: px, y: q.ball.y, z: pz }); mark += .52; } }
    View.aim(path.length > 1 ? path : null, aim.angle, hot ? '#ff8a4c' : '#ffffff');
  }
  function setAim(dx, dz) { const l = Math.hypot(dx, dz); if (l < .7) { clearAim(); return; } aim = { angle: Math.atan2(-dx, -dz), power: clamp((l - .7) / 8, 0, 1) }; drawAim(); }
  const shoot = () => { if (aim && G.phase === 'aim') strike({ angle: aim.angle, power: aim.power, curl: curl(), chip: chip() }); };

  const cvs = $('table');
  cvs.addEventListener('pointerdown', e => {
    Sound.wake(); if (e.button || drag) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (G.phase === 'replay') return endReplay();
    const p = View.point(e.clientX, e.clientY); if (!p) return;
    if (G.phase === 'save') { drag = { id: e.pointerId, keeper: true }; G.keeper.x = clamp(p.x, -2.4, 2.4); }
    else if (G.phase === 'aim' || G.phase === 'defend') {
      const team = G.phase === 'aim' ? G.turn : 1 - G.turn;
      if (!G.moved[team]) {
        const mine = G.s.cards.filter(c => c.team === team && c !== G.kicker); let c = View.pick(e.clientX, e.clientY, mine);
        if (!c) c = mine.filter(k => Math.hypot(k.x - p.x, k.z - p.z) < 1.1)[0];
        if (c) { drag = { id: e.pointerId, card: c, ox: c.x, oz: c.z, oa: c.a, px: p.x, pz: p.z, go: false }; G.held = c; G.reach = { x: c.x, z: c.z }; }
      }
      if (!drag && G.phase === 'aim') drag = { id: e.pointerId, px: p.x, pz: p.z };
    }
    if (drag) cvs.setPointerCapture(e.pointerId);
  });
  cvs.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse') { const t = G.phase === 'aim' ? G.turn : G.phase === 'defend' ? 1 - G.turn : -1; cvs.style.cursor = t >= 0 && !G.moved[t] && View.pick(e.clientX, e.clientY, G.s.cards.filter(c => c.team === t && c !== G.kicker)) ? 'grab' : G.phase === 'aim' ? 'crosshair' : 'default'; } return; }
    if (drag.id !== e.pointerId) return; const p = View.point(e.clientX, e.clientY); if (!p) return;
    if (drag.keeper) { if (G.turn === 1 && ['save', 'fly'].includes(G.phase)) G.keeper.x = clamp(p.x, -2.4, 2.4); return; }
    if (drag.card) { const dx = p.x - drag.px, dz = p.z - drag.pz; if (Math.hypot(dx, dz) > .35) drag.go = true; if (drag.go) Object.assign(drag.card, AI.legalMove(G.s, drag.card, drag.ox + dx, drag.oz + dz, drag.ox, drag.oz)); return; }
    if (G.phase === 'aim') setAim(p.x - drag.px, p.z - drag.pz);
  });
  function drop(e, cancel) {
    if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null;
    if (d.card) {
      G.held = null; G.reach = null; if (cancel || !d.go || !['aim', 'defend'].includes(G.phase)) { Object.assign(d.card, { x: d.ox, z: d.oz, a: d.oa }); return; }
      G.moved[d.card.team] = true; Phys.separate(G.s, d.card, G.s.ball.x, G.s.ball.z, 2.5); Object.assign(G.kicker, Phys.kickerPose(G.s.ball, G.kicker.a)); Sound.place();
      if (G.phase === 'defend') { show('ready', false); G.phase = 'step'; after(.35, attack); } else say('Card moved. Now drag back to shoot.');
      return;
    }
    if (!d.keeper) { if (cancel) clearAim(); else shoot(); }
  }
  cvs.addEventListener('pointerup', e => drop(e, false)); cvs.addEventListener('pointercancel', e => drop(e, true));
  cvs.addEventListener('contextmenu', e => e.preventDefault());
  cvs.addEventListener('wheel', e => { if (G.phase === 'aim') { e.preventDefault(); setCurl(curl() + Math.sign(e.deltaY) * .1); } }, { passive: false });
  addEventListener('keydown', e => {
    const k = e.key; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (G.phase === 'replay' && (k === ' ' || k === 'Enter' || k === 'Escape')) { e.preventDefault(); return endReplay(); }
    if (k === 'Escape') { if (!$('help').hidden) return closeHelp(); if (drag && !drag.card) { drag = null; return clearAim(); } return; }
    if (k.toLowerCase() === 'r' && G.mode === 'trick' && G.phase !== 'over') { G.tries += G.phase === 'fly' ? 1 : 0; return setTrick(); }
    if (G.phase !== 'aim' || (e.target.closest && e.target.closest('button,input'))) return;
    const up = G.mode === 'two' && G.turn ? 0 : Math.PI, a = aim || { angle: up, power: .5 }, f = e.shiftKey ? .01 : .04;
    if (k === 'ArrowLeft') a.angle += f; else if (k === 'ArrowRight') a.angle -= f; else if (k === 'ArrowUp') a.power = clamp(a.power + .03, .02, 1); else if (k === 'ArrowDown') a.power = clamp(a.power - .03, .02, 1);
    else if (k === ' ' || k === 'Enter') { e.preventDefault(); Sound.wake(); if (aim) return shoot(); }
    else if (k.toLowerCase() === 'q') return setCurl(curl() - .1); else if (k.toLowerCase() === 'e') return setCurl(curl() + .1); else if (k.toLowerCase() === 'c') return setChip(!chip()); else return;
    e.preventDefault(); aim = a; drawAim();
  });

  /* ---------- buttons ---------- */
  function shirts() {
    for (const q of [0, 1]) { const key = q ? 'b' : 'a', other = q ? 'a' : 'b'; $('club' + q).innerHTML = TEAMS.map((t, i) => `<button data-i="${i}" aria-label="${t.name}" title="${t.name}" aria-pressed="${pref[key] === i}" ${pref[other] === i ? 'disabled' : ''}></button>`).join(''); [...$('club' + q).children].forEach((b, i) => { b.style.backgroundImage = `url(${shirtImg[i]})`; }); $('l' + q).innerHTML = `${q ? 'Rival' : 'Your club'} <span>${TEAMS[pref[key]].name}</span>`; }
    $('level').innerHTML = ['easy', 'normal', 'hard'].map(l => `<button data-v="${l}" aria-pressed="${pref.level === l}">${l[0].toUpperCase() + l.slice(1)}</button>`).join('');
  }
  let shirtImg = [];
  for (const q of [0, 1]) $('club' + q).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pref[q ? 'b' : 'a'] = +b.dataset.i; store.set('pref', pref); shirts(); start('demo'); show('menu', true); $('club' + q).children[b.dataset.i].focus(); });
  $('level').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pref.level = b.dataset.v; store.set('pref', pref); shirts(); } });
  $('menu').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; Sound.wake(); b.dataset.mode === 'tricks' ? openTricks() : start(b.dataset.mode); });
  $('levels').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) { Sound.wake(); start('trick', +b.dataset.l); } });
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => b.closest('#help') ? closeHelp() : openMenu()));
  function closeHelp() { show('help', false); show('menu', true); $('how').focus(); }
  $('how').onclick = () => { show('menu', false); show('help', true); }; $('quit').onclick = openMenu; $('endMenu').onclick = openMenu; $('again').onclick = () => G.again(); $('skip').onclick = endReplay;
  $('ready').onclick = () => { if (G.phase === 'defend') attack(); };
  $('retry').onclick = () => { if (G.phase !== 'over') { if (G.phase === 'fly') G.tries++; setTrick(); } };
  $('chip').onclick = () => { setChip(!chip()); $('chip').blur(); }; $('curl').oninput = drawAim; $('curl').ondblclick = () => setCurl(0);
  const icon = () => { $('sound').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${Sound.on ? '<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>'}</svg>`; $('sound').setAttribute('aria-label', Sound.on ? 'Mute sound' : 'Turn sound on'); };
  $('sound').onclick = () => { Sound.toggle(); icon(); };

  /* ---------- the loop ---------- */
  function record() { const s = G.s; G.rec.push({ b: [s.ball.x, s.ball.y, s.ball.z], c: s.cards.map(c => [c.x, c.z, c.a]) }); if (G.rec.length > 400) G.rec.shift(); }
  function fly(dt) {
    const s = G.s; G.acc = Math.min(G.acc + dt, .1);
    while (G.acc >= 1 / 60) {
      G.acc -= 1 / 60; G.flew += 1 / 60; for (let i = 0; i < 4; i++) Phys.step(s, P.DT); record();
      for (const e of s.log) { if (G.mode !== 'demo' && e.type !== 'goal') Sound.hit(e.type, e.v); if (e.card) View.wobble(e.card, e.v); if (e.v > 15 && e.type !== 'goal' && e.type !== 'net') View.bump(.12); }
      s.log.length = 0;
      if (G.phase !== 'fly') continue;
      if (s.goal >= 0) { goal(s.goal); return; }
      if (Phys.resting(s) || G.flew > 9) { settle(); return; }
    }
  }
  function tick(dt) {
    if (G.next) { G.wait -= dt; if (G.wait <= 0) { const f = G.next; G.next = null; f(); } }
    movePenKeeper(dt);
    if (G.phase === 'fly' || G.phase === 'goal') fly(dt);
    if (G.phase === 'think' && G.think) {
      const t0 = performance.now(), th = G.think; th.t += dt;
      while (!th.best && performance.now() - t0 < 7) { const r = th.gen.next(); if (r.done) th.best = r.value; }
      if (th.best && !th.posed) { th.posed = true; Object.assign(G.kicker, Phys.kickerPose(G.s.ball, th.best.angle)); th.t = 0; }
      if (th.posed && th.t > (G.mode === 'demo' ? .9 : .6)) { G.think = null; strike(AI.shake(th.best, AI.SKILL[G.level])); }
    }
    if (G.replay) {
      const r = G.replay, f = G.rec[Math.min(G.rec.length - 1, r.i | 0)]; r.i += dt * 60 * .45; const b = G.s.ball;
      b.vx = b.vz = 0; [b.x, b.y, b.z] = f.b; G.s.cards.forEach((c, i) => { [c.x, c.z, c.a] = f.c[i]; }); if (r.i > G.rec.length + 8) endReplay();
    }
  }
  let prev = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now; tick(dt);
    View.update(dt, G.s, { fast: ['fly', 'goal', 'replay'].includes(G.phase), held: G.held, ready: G.phase === 'aim' ? G.kicker : null, reach: G.reach, ring: G.phase === 'aim' ? { x: G.s.ball.x, z: G.s.ball.z, color: '#ffd23c' } : G.ring && G.phase === 'step' ? G.ring : null });
    requestAnimationFrame(frame);
  }
  async function boot() {
    try { await document.fonts.load('800 40px "Anek"', 'Aa1'); } catch (e) {}
    shirtImg = TEAMS.map(t => drawJersey(t, '', '', false, false, 128).toDataURL());
    try { View.init(cvs); } catch (e) { document.querySelector('#menu .lead').textContent = 'This game needs WebGL, and this browser has it turned off. Try Chrome, Edge or Firefox.'; console.error(e); return; }
    icon(); shirts(); openMenu(); requestAnimationFrame(frame);
  }
  window.KAGOJ = { G, start, strike, tick, setTrick };
  boot();
}
