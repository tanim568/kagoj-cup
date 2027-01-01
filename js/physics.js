/* Kagoj Cup - physics. No graphics in here, so it also runs in Node for the tests.
   Table plane is x (left/right) and z (away/toward you). y is height above the table.
   Team 0 shoots toward z = -HL, team 1 shoots toward z = +HL. */
(function (root) {
  const P = {
    HW: 10, HL: 16,            // half width / half length of the pitch
    RX: 17, RZ: 23.5,          // how far a ball can roll away
    ZONE: 32 / 6,              // the pitch is six stripes; each side owns every other one
    RAIL_H: 1.0,
    GOAL_HW: 2.7, GOAL_H: 2.05, GOAL_D: 1.9,
    R: 0.3,                    // ball radius
    G: 34, FRICTION: 15,       // gravity, mat drag
    CARD_W: 2.05, PANEL: 2.05, FOLD: 0.62, // card width, panel length, half fold angle
    VMIN: 6, VMAX: 42,
    DT: 1 / 240
  };
  P.CARD_H = P.PANEL * Math.cos(P.FOLD);
  P.CARD_D = P.PANEL * Math.sin(P.FOLD);   // half depth of the tent at the table
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hyp = Math.hypot;

  const makeCard = (team, n, x, z, a, gk) => ({ team, n, x, z, a, gk: !!gk, vx: 0, vz: 0, va: 0, off: 0 });
  const makeBall = (x = 0, z = 0) => ({ x, y: P.R, z, vx: 0, vy: 0, vz: 0, curl: 0 });
  const makeState = (cards = [], ball = makeBall()) => ({ cards, ball, t: 0, goal: -1, out: null, hits: 0, netted: false, log: null });
  const clone = s => ({ ...s, ball: { ...s.ball }, cards: s.cards.map(c => ({ ...c })), log: null });

  /* Where the kicking card stands: just behind the ball, facing the shot. */
  function kickerPose(ball, angle) {
    const d = P.CARD_D + P.R + 0.06;
    return { x: ball.x - Math.sin(angle) * d, z: ball.z - Math.cos(angle) * d, a: angle };
  }

  /* One slap of the finger on the folded card.
     power 0..1  how high the finger came from
     curl -1..1  which side of the card was hit (positive bends right of travel)
     loft 0..1   low on the card = skims the mat, on the fold = pops up in the air */
  function tap(s, kicker, angle, power, curl, loft) {
    const p = clamp(power, 0, 1), l = clamp(loft || 0, 0, 1), v = (P.VMIN + (P.VMAX - P.VMIN) * p) * (1 - 0.3 * l), b = s.ball;
    b.vx = Math.sin(angle) * v; b.vz = Math.cos(angle) * v;
    b.vy = 1 + l * (7.5 + 6 * p);
    b.y = P.R; b.curl = curl || 0;
    if (kicker) kicker.off = 0.6;       // the card cannot touch its own shot at first
    s.goal = -1; s.out = null; s.touch = kicker ? kicker.team : undefined; s.hits = 0; s.netted = false; s.t = 0;
  }

  function bounce(b, nx, nz, e, grip) {
    const vn = b.vx * nx + b.vz * nz;
    if (vn >= 0) return 0;
    b.vx -= (1 + e) * vn * nx; b.vz -= (1 + e) * vn * nz;
    b.vx *= grip; b.vz *= grip; b.curl *= 0.35;
    return -vn;
  }
  const emit = (s, type, v, c) => { if (s.log) s.log.push({ type, v, x: s.ball.x, z: s.ball.z, card: c }); };

  /* ball against a fixed wall segment; used for the net */
  function wall(s, x1, z1, x2, z2, e, type) {
    const b = s.ball, dx = x2 - x1, dz = z2 - z1;
    const k = clamp(((b.x - x1) * dx + (b.z - z1) * dz) / (dx * dx + dz * dz), 0, 1);
    const nx = b.x - x1 - dx * k, nz = b.z - z1 - dz * k, d = hyp(nx, nz);
    if (d >= P.R || d < 1e-6) return;
    b.x += nx / d * (P.R - d); b.z += nz / d * (P.R - d);
    const v = bounce(b, nx / d, nz / d, e, type === 'net' ? 0.35 : 0.95);
    if (v > 1) emit(s, type, v);
  }

  function hitCard(s, c, dt) {
    const b = s.ball;
    if (c.off > 0) { c.off -= dt; return; }
    const px = b.x - c.x, pz = b.z - c.z;
    if (px * px + pz * pz > 4) return;
    const top = b.y - P.R * 0.5;
    if (top > P.CARD_H) return;
    const fx = Math.sin(c.a), fz = Math.cos(c.a), ux = fz, uz = -fx;
    const ls = px * ux + pz * uz, lt = px * fx + pz * fz;
    const reach = P.CARD_D * (1 - clamp(top, 0, P.CARD_H) / P.CARD_H);
    for (const side of [1, -1]) {
      const qs = clamp(ls, -P.CARD_W / 2, P.CARD_W / 2), qt = side * reach;
      let ns = ls - qs, nt = lt - qt, d = hyp(ns, nt);
      if (d >= P.R || d < 1e-6) continue;
      ns /= d; nt /= d;
      const nx = ns * ux + nt * fx, nz = ns * uz + nt * fz, push = P.R - d;
      b.x += nx * push; b.z += nz * push;
      const v = bounce(b, nx, nz, 0.42, 0.88);
      if (v > 0.4) {
        if (nt * side > 0.5 && v > 9) b.vy += v * 0.14;   // the sloping panel kicks a hard ball up
        c.vx -= nx * v * 0.16; c.vz -= nz * v * 0.16;
        c.va += clamp(ls * nt * v * 0.05, -4, 4) * -1;
        s.hits++; s.touch = c.team; emit(s, 'card', v, c);
      }
    }
  }

  function step(s, dt) {
    const b = s.ball; s.t += dt;
    const sp = hyp(b.vx, b.vz);
    if (sp > 0.01) {
      if (b.curl) {                                       // bend the path
        const w = -b.curl * 1.75 * dt, cs = Math.cos(w), sn = Math.sin(w), vx = b.vx;
        b.vx = vx * cs + b.vz * sn; b.vz = -vx * sn + b.vz * cs;
        b.curl *= 1 - 0.55 * dt;
      }
      if (b.y <= P.R + 0.02) {
        const k = Math.max(0, sp - P.FRICTION * (s.netted ? 3 : 1) * dt) / sp;
        b.vx *= k; b.vz *= k;
      }
    }
    b.x += b.vx * dt; b.z += b.vz * dt;
    if (b.y > P.R || b.vy > 0) {
      b.vy -= P.G * dt; b.y += b.vy * dt;
      if (b.y < P.R) {
        b.y = P.R;
        if (b.vy < -2.2) { emit(s, 'bounce', -b.vy); b.vy *= -0.42; b.vx *= 0.93; b.vz *= 0.93; } else b.vy = 0;
      }
    }
    for (const c of s.cards) hitCard(s, c, dt);

    // goals: posts, bar, net
    const az = Math.abs(b.z), sg = b.z < 0 ? -1 : 1;
    if (az > P.HL - 1) {
      const gz = P.HL * sg, bz = (P.HL + P.GOAL_D) * sg, w = P.GOAL_HW;
      if (b.y < P.GOAL_H) {
        for (const sx of [-w, w]) {
          const nx = b.x - sx, nz = b.z - gz, d = hyp(nx, nz), m = P.R + 0.1;
          if (d < m && d > 1e-6) {
            b.x += nx / d * (m - d); b.z += nz / d * (m - d);
            const v = bounce(b, nx / d, nz / d, 0.7, 1); if (v > 1) emit(s, 'post', v);
          }
          wall(s, sx, gz + 0.15 * sg, sx, bz, 0.15, 'net');
        }
        wall(s, -w, bz, w, bz, 0.15, 'net');
        if (s.goal < 0 && Math.abs(b.x) < w && az > P.HL + P.R && az < P.HL + P.GOAL_D) {
          s.goal = sg < 0 ? 0 : 1; s.netted = true; emit(s, 'goal', sp);
        }
      } else if (Math.abs(b.x) < w && b.y < P.GOAL_H + P.R && az > P.HL - 0.1 && az < P.HL + P.GOAL_D) {
        if (az < P.HL + 0.35) { b.vz *= -0.5; b.z = (P.HL - 0.12) * sg; emit(s, 'post', 12); } // crossbar
        else if (b.vy < 0) { b.vy = 3; b.vz = 6 * sg; b.y = P.GOAL_H + P.R; }
      }
    }
    // over a line is out, in the air or on the mat
    if (!s.out && s.goal < 0 && (Math.abs(b.x) > P.HW + P.R || az > P.HL + P.R)) { s.out = { x: b.x, z: b.z }; emit(s, 'out', sp); }
    // the table cushions only keep the ball from rolling away
    const mx = P.RX - P.R, mz = P.RZ - P.R;
    if (Math.abs(b.x) > mx) { const q = Math.sign(b.x); b.x = mx * q; if (bounce(b, -q, 0, 0.35, 0.7) > 1) emit(s, 'cushion', 8); }
    if (Math.abs(b.z) > mz) { const q = Math.sign(b.z); b.z = mz * q; if (bounce(b, 0, -q, 0.35, 0.7) > 1) emit(s, 'cushion', 8); }
    // cards that were knocked slide to a stop
    for (const c of s.cards) {
      const v = hyp(c.vx, c.vz);
      if (v > 0.01 || Math.abs(c.va) > 0.01) {
        c.x = clamp(c.x + c.vx * dt, -P.RX + 1, P.RX - 1); c.z = clamp(c.z + c.vz * dt, -P.RZ + 1, P.RZ - 1);
        c.a += c.va * dt;
        const k = Math.max(0, v - 22 * dt) / (v || 1); c.vx *= k; c.vz *= k;
        c.va -= clamp(c.va, -14 * dt, 14 * dt);
      }
    }
  }
  const resting = s => (hyp(s.ball.vx, s.ball.vz) < 0.12 && s.ball.y <= P.R + 0.01 && Math.abs(s.ball.vy) < 0.1);

  function run(s, maxT = 6, dt = P.DT) {
    for (let t = 0; t < maxT; t += dt) { step(s, dt); if (resting(s) || s.goal >= 0 || s.out) break; }
    return s;
  }
  /* Zones. Stripe 0 is in front of team 0's goal, stripe 5 in front of team 1's. Team 0 owns 0, 2, 4. */
  const zoneAt = z => clamp(Math.floor((P.HL - z) / P.ZONE), 0, 5);
  const zoneMid = i => P.HL - (i + 0.5) * P.ZONE;
  /* "Ball fully in their zone? Zone switch. Still in yours? Kick again." */
  const zoneOwner = (z, kicked) => zoneAt(z - P.R) % 2 === kicked || zoneAt(z + P.R) % 2 === kicked ? kicked : 1 - kicked;

  /* Where play restarts after the ball went out. lastTeam touched it last. Team 0 attacks z < 0. */
  function restart(out, lastTeam) {
    if (Math.abs(out.z) <= P.HL + P.R) return { kind: 'Kick in', team: 1 - lastTeam, x: Math.sign(out.x) * (P.HW - 0.1), z: clamp(out.z, -P.HL + 1, P.HL - 1) };
    const sg = Math.sign(out.z), defender = sg < 0 ? 1 : 0, sx = Math.sign(out.x) || 1;
    if (lastTeam === defender) return { kind: 'Corner kick', team: 1 - defender, x: sx * (P.HW - 0.3), z: sg * (P.HL - 0.3) };
    return { kind: 'Goal kick', team: defender, x: 0, z: sg * (P.HL - 3.2) };
  }

  /* Distance from ball to the nearest edge of a card: decides who owns the ball */
  function cardDist(c, x, z) {
    const px = x - c.x, pz = z - c.z, fx = Math.sin(c.a), fz = Math.cos(c.a);
    const ls = Math.abs(px * fz - pz * fx), lt = Math.abs(px * fx + pz * fz);
    return hyp(Math.max(0, ls - P.CARD_W / 2), Math.max(0, lt - P.CARD_D));
  }
  function nearest(s, x, z, team = -1) {
    let best = null, bd = 1e9;
    for (const c of s.cards) { if (team >= 0 && c.team !== team) continue; const d = cardDist(c, x, z); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  /* Nudge cards apart, and away from a fixed point, after a card is put down by hand */
  function separate(s, fixed, px, pz, keep) {
    for (let it = 0; it < 12; it++) {
      for (const c of s.cards) {
        if (c === fixed) continue;
        if (px !== undefined) { const dx = c.x - px, dz = c.z - pz, d = hyp(dx, dz) || 0.01; if (d < keep) { c.x += dx / d * (keep - d) + 0.001; c.z += dz / d * (keep - d); } }
        for (const o of s.cards) {
          if (o === c) continue;
          const dx = c.x - o.x || 0.01, dz = c.z - o.z, d = hyp(dx, dz) || 0.01, m = 2.05;
          if (d < m) { c.x += dx / d * (m - d) * 0.6; c.z += dz / d * (m - d) * 0.6; }
        }
        c.x = clamp(c.x, -P.HW - 0.6, P.HW + 0.6); c.z = clamp(c.z, -P.HL + 0.4, P.HL - 0.4);
      }
    }
  }

  const api = { P, clamp, makeCard, makeBall, makeState, clone, kickerPose, tap, step, run, resting, restart, zoneAt, zoneMid, zoneOwner, cardDist, nearest, separate };
  if (typeof module !== 'undefined') module.exports = api; else root.Phys = api;
})(typeof window !== 'undefined' ? window : globalThis);
