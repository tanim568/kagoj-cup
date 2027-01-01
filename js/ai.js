/* Kagoj Cup - computer player. It looks for a shot by trying hundreds of taps in the
   same physics the game uses, then adds a shaky finger so it can miss. */
(function (root) {
  const Ph = typeof module !== 'undefined' ? require('./physics.js') : root.Phys;
  const { P, clamp } = Ph;
  const SKILL = {
    easy:   { ang: 0.085, pow: 0.12, tries: 110, check: 0, defend: 0.35, keeper: 1.5 },
    normal: { ang: 0.042, pow: 0.07, tries: 240, check: 4, defend: 0.8, keeper: 2.3 },
    hard:   { ang: 0.016, pow: 0.03, tries: 420, check: 8, defend: 1, keeper: 3.2 }
  };
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;
  const goalZ = team => team === 0 ? -P.HL : P.HL;

  function simulate(s, kicker, shot) {
    const q = Ph.clone(s), k = q.cards[s.cards.indexOf(kicker)];
    if (k) Object.assign(k, Ph.kickerPose(q.ball, shot.angle));
    Ph.tap(q, k, shot.angle, shot.power, shot.curl, shot.chip);
    return Ph.run(q, 5, 1 / 100);
  }

  function value(q, team, touches) {
    if (q.goal === team) return 1000 - q.t * 20;
    if (q.goal >= 0) return -1000;
    const b = q.ball, prog = team === 0 ? -b.z : b.z;
    if (q.offTable || Ph.outside(b)) return -120 + prog;
    const own = Ph.nearest(q, b.x, b.z).team === team;
    if (!own) return -90 + prog * 2;
    if (touches <= 1) return prog * 2 - 60;
    return 60 + prog * 5 - Math.abs(b.x) * 3;
  }

  function randomShot(s, team) {
    const b = s.ball, r = Math.random();
    let angle;
    if (r < 0.6) {                                     // at goal, perhaps wide to allow for bend
      angle = Math.atan2((Math.random() * 2 - 1) * 5.5 - b.x, goalZ(team) - b.z);
    } else if (r < 0.75) {                             // off a ruler
      const side = Math.random() < 0.5 ? -1 : 1, m = (P.RX - P.R) * side;
      angle = Math.atan2(2 * m - b.x - (Math.random() * 5 - 2.5), goalZ(team) - b.z);
    } else {                                           // toward a team mate or open space
      const mates = s.cards.filter(c => c.team === team), m = mates[Math.random() * mates.length | 0];
      angle = m ? Math.atan2(m.x - b.x, m.z - b.z) + gauss() * 0.25 : Math.random() * 6.28;
    }
    const c = Math.random();
    return { angle, power: 0.2 + Math.random() * 0.75, curl: c < 0.55 ? 0 : (Math.random() * 2 - 1), chip: Math.random() < 0.2 };
  }

  /* Generator so the browser can spread the thinking over several frames */
  function* think(s, kicker, team, touches, level) {
    const sk = SKILL[level] || SKILL.normal, list = [];
    for (let i = 0; i < sk.tries; i++) {
      const shot = randomShot(s, team);
      shot.v = value(simulate(s, kicker, shot), team, touches); list.push(shot);
      if (i % 12 === 11) yield;
    }
    list.sort((a, b) => b.v - a.v);
    const top = list.slice(0, 8);
    if (sk.check) for (const shot of top) {            // prefer shots that survive a shaky finger
      let sum = 0;
      for (let i = 0; i < sk.check; i++) sum += value(simulate(s, kicker, shake(shot, sk)), team, touches);
      shot.v = sum / sk.check; yield;
    }
    top.sort((a, b) => b.v - a.v);
    return top[0];
  }
  const shake = (shot, sk) => ({ ...shot, angle: shot.angle + gauss() * sk.ang, power: clamp(shot.power + gauss() * sk.pow, 0.05, 1) });
  const finish = gen => { let r; do r = gen.next(); while (!r.done); return r.value; };

  /* How dangerous is this position for the defending side? Share of quick shots that score. */
  function danger(s, kicker, team, shots) {
    let n = 0; for (const sh of shots) if (simulate(s, kicker, sh).goal === team) n++;
    return n;
  }
  /* One defensive move: { card, x, z, a } or null */
  function defend(s, kicker, atk, level) {
    const sk = SKILL[level] || SKILL.normal;
    if (Math.random() > sk.defend) return null;
    const b = s.ball, gz = goalZ(atk), shots = [];
    for (let i = 0; i < 26; i++) { const sh = randomShot(s, atk); if (i < 20) { sh.angle = Math.atan2((i / 19 * 2 - 1) * 2.4 - b.x, gz - b.z); sh.curl = 0; sh.chip = false; sh.power = 0.8; } shots.push(sh); }
    const base = danger(s, kicker, atk, shots); let best = null, bd = base - 0.5;
    const mine = s.cards.filter(c => c.team !== atk);
    for (let i = 0; i < 16; i++) {
      const c = mine[Math.random() * mine.length | 0], f = 0.25 + Math.random() * 0.6;
      let x = b.x + (Math.random() * 3.6 - 1.8 - b.x) * f, z = b.z + (gz - b.z) * f;
      const spot = legalMove(s, c, x, z);
      if (Math.hypot(spot.x - x, spot.z - z) > 1.5) continue;
      const q = Ph.clone(s), qc = q.cards[s.cards.indexOf(c)]; Object.assign(qc, spot);
      Ph.separate(q, qc);
      const d = danger(q, q.cards[s.cards.indexOf(kicker)], atk, shots);
      if (d < bd) { bd = d; best = { card: c, ...spot }; }
    }
    return best;
  }

  /* Rules for sliding a card by hand: limited reach, not on top of the ball, keeper stays home */
  const REACH = 6, CLEAR = 3.2;
  function legalMove(s, c, x, z, ox = c.x, oz = c.z) {
    let dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz);
    if (d > REACH) { x = ox + dx / d * REACH; z = oz + dz / d * REACH; }
    if (c.gk) { const s2 = c.team === 0 ? 1 : -1; x = clamp(x, -4.5, 4.5); z = s2 * clamp(z * s2, P.HL - 4.5, P.HL - 0.9); }
    x = clamp(x, -P.HW + 0.6, P.HW - 0.6); z = clamp(z, -P.HL + 0.9, P.HL - 0.9);
    dx = x - s.ball.x; dz = z - s.ball.z; d = Math.hypot(dx, dz) || 0.01;
    if (d < CLEAR) { x = s.ball.x + dx / d * CLEAR; z = s.ball.z + dz / d * CLEAR; }
    return { x, z, a: Math.atan2(s.ball.x - x, s.ball.z - z) };
  }

  const api = { SKILL, think, finish, shake, defend, simulate, value, legalMove, REACH, gauss };
  if (typeof module !== 'undefined') module.exports = api; else root.AI = api;
})(typeof window !== 'undefined' ? window : globalThis);
