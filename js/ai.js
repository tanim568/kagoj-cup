/* Kagoj Cup - computer player. It tries hundreds of taps in the same physics the game uses,
   and arranges its cards the same way you do: inside its own zones, clear of the ball. */
(function (root) {
  const Ph = typeof module !== 'undefined' ? require('./physics.js') : root.Phys;
  const { P, clamp } = Ph;
  const SKILL = {
    easy:   { ang: 0.15, pow: 0.15, tries: 110, check: 0, moves: 1 },
    normal: { ang: 0.1, pow: 0.1, tries: 240, check: 6, moves: 4 },
    hard:   { ang: 0.06, pow: 0.06, tries: 420, check: 10, moves: 6 }
  };
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;
  const goalZ = team => team === 0 ? -P.HL : P.HL;

  /* Who kicks next from here? rules: {zones:true} or {zones:false} */
  const ownerAt = (s, x, z, kicked, rules) => rules.zones ? Ph.zoneOwner(z, kicked) : Ph.nearest(s, x, z).team;

  function simulate(s, kicker, shot) {
    const q = Ph.clone(s), k = q.cards[s.cards.indexOf(kicker)];
    if (k) Object.assign(k, Ph.kickerPose(q.ball, shot.angle));
    Ph.tap(q, k, shot.angle, shot.power, shot.curl, shot.loft);
    return Ph.run(q, 5, 1 / 100);
  }
  function value(q, team, rules) {
    if (q.goal === team) return 1000 - q.t * 20;
    if (q.goal >= 0) return -1000;
    const b = q.ball, prog = team === 0 ? -b.z : b.z;
    if (q.out) { const k = Ph.restart(q.out, q.touch === undefined ? team : q.touch); return (k.team === team ? 40 : -110) + prog; }
    return ownerAt(q, b.x, b.z, team, rules) === team ? 70 + prog * 6 - Math.abs(b.x) * 2 : -80 + prog * 2;
  }
  function randomShot(s, team) {
    const b = s.ball, angle = Math.random() < 0.7 ? Math.atan2((Math.random() * 2 - 1) * 6 - b.x, goalZ(team) - b.z) : Math.atan2((Math.random() * 2 - 1) * 9 - b.x, (team ? 1 : -1) * (2 + Math.random() * 12));
    return { angle, power: 0.1 + Math.random() * 0.85, curl: Math.random() < 0.55 ? 0 : Math.random() * 2 - 1, loft: Math.random() < 0.6 ? Math.random() * 0.45 : Math.random() };
  }
  /* Generator so the browser can spread the thinking over several frames */
  function* think(s, kicker, team, rules, level) {
    const sk = SKILL[level] || SKILL.normal, list = [];
    for (let i = 0; i < sk.tries; i++) { const shot = randomShot(s, team); shot.v = value(simulate(s, kicker, shot), team, rules); list.push(shot); if (i % 12 === 11) yield; }
    list.sort((a, b) => b.v - a.v); const top = list.slice(0, 8);
    if (sk.check) for (const shot of top) { let sum = 0; for (let i = 0; i < sk.check; i++) sum += value(simulate(s, kicker, shake(shot, sk)), team, rules); shot.v = sum / sk.check; yield; }
    top.sort((a, b) => b.v - a.v); return top[0];
  }
  const shake = (shot, sk) => ({ ...shot, angle: shot.angle + gauss() * sk.ang, power: clamp(shot.power + gauss() * sk.pow, 0.05, 1) });
  const finish = gen => { let r; do r = gen.next(); while (!r.done); return r.value; };

  /* Where may a card stand? Its own stripe in zone mode, out of the keeper's box, four fingers from the ball */
  const CLEAR = 2.9;
  function legalMove(s, c, x, z, rules, attacking) {
    const sd = c.team === 0 ? 1 : -1;
    if (c.gk) { x = clamp(x, -3.4, 3.4); z = sd * clamp(z * sd, P.HL - 2.6, P.HL - 0.9); }
    else {
      x = clamp(x, -P.HW + 1, P.HW - 1); z = clamp(z, -P.HL + 1, P.HL - 1);
      if (rules.zones) { const m = Ph.zoneMid(c.zone), h = P.ZONE / 2 - 0.85; z = clamp(z, m - h, m + h); }
      if (Math.abs(x) < 4.6 && Math.abs(z) > P.HL - 2.9) z = Math.sign(z) * (P.HL - 2.9);
    }
    const keep = attacking ? 2.4 : CLEAR; let dx = x - s.ball.x, dz = z - s.ball.z; const d = Math.hypot(dx, dz) || 0.01;
    if (d < keep && !c.gk) {
      if (rules.zones) { const room = Math.sqrt(Math.max(0, keep * keep - dz * dz)), q = dx < 0 ? -1 : 1; x = s.ball.x + q * room; if (Math.abs(x) > P.HW - 1) x = s.ball.x - q * room; }
      else { x = s.ball.x + dx / d * keep; z = s.ball.z + dz / d * keep; }
    }
    return { x, z, a: Math.atan2(s.ball.x - x, s.ball.z - z) };
  }

  /* One improvement to a side's formation before the kick. The defence closes lanes, the attack opens them. */
  function arrange(s, kicker, atk, team, rules) {
    const b = s.ball, gz = goalZ(atk), shots = [], sign = team === atk ? -1 : 1;
    for (let i = 0; i < 40; i++) { const sh = randomShot(s, atk); if (i < 20) { sh.angle = Math.atan2((i / 19 * 2 - 1) * 2.4 - b.x, gz - b.z); sh.curl = 0; sh.loft = i % 2 ? 0.2 : 0.5; sh.power = 0.75; } shots.push(sh); }
    const danger = (q, k) => shots.reduce((n, sh) => n + (simulate(q, k, sh).goal === atk ? 1 : 0), 0) * sign;
    const mine = s.cards.filter(c => c.team === team && c !== kicker); if (!mine.length) return null;
    let best = null, bd = danger(s, kicker) - 0.5;
    for (let i = 0; i < 16; i++) {
      const c = mine[Math.random() * mine.length | 0]; let x, z;
      if (c.gk) { x = Math.random() * 4 - 2; z = -goalZ(team) * 0.93; }
      else { z = rules.zones ? Ph.zoneMid(c.zone) + (Math.random() - 0.5) * 3 : b.z + (gz - b.z) * (0.2 + Math.random() * 0.6); const f = clamp((z - b.z) / (gz - b.z), 0, 1); x = b.x * (1 - f) + (Math.random() * 7 - 3.5); }
      const spot = legalMove(s, c, x, z, rules, team === atk), q = Ph.clone(s), qc = q.cards[s.cards.indexOf(c)]; Object.assign(qc, spot);
      if (q.cards.some(o => o !== qc && Math.hypot(o.x - qc.x, o.z - qc.z) < 1.9)) continue;
      const d = danger(q, q.cards[s.cards.indexOf(kicker)]); if (d < bd) { bd = d; best = { card: c, ...spot }; }
    }
    return best;
  }

  const api = { SKILL, think, finish, shake, arrange, simulate, value, legalMove, ownerAt, CLEAR, gauss };
  if (typeof module !== 'undefined') module.exports = api; else root.AI = api;
})(typeof window !== 'undefined' ? window : globalThis);
