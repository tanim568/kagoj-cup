/* Run with: node tests/check.js   (checks the rules and physics without graphics) */
const Ph = require('../js/physics.js'), LEVELS = require('../js/levels.js');
const { P } = Ph, D = Math.PI / 180, PI = Math.PI; let bad = 0;
const ok = (name, c, info = '') => { console.log((c ? 'PASS ' : 'FAIL ') + name + (info !== '' ? '  ' + info : '')); if (!c) bad++; };
const shoot = (ball, cards, a, p, curl = 0, loft = 0.2) => { const s = Ph.makeState(cards, Ph.makeBall(...ball)); Ph.tap(s, null, a, p, curl, loft); return Ph.run(s, 8); };
const wall = a => [Ph.makeCard(1, 1, 0, -6, a)];
ok('straight shot scores', shoot([0, -4], [], PI, 0.6).goal === 0);
ok('wide shot goes out for a goal kick', (s => s.goal < 0 && Ph.restart(s.out, 0).kind === 'Goal kick')(shoot([0, -4], [], PI + 0.5, 0.9)));
ok('off a defender over the goal line is a corner', Ph.restart({ x: 5, z: -17 }, 1).kind === 'Corner kick' && Ph.restart({ x: 5, z: -17 }, 1).team === 0);
ok('over the side line is a kick-in for the other side', Ph.restart({ x: 11, z: 3 }, 0).kind === 'Kick in' && Ph.restart({ x: 11, z: 3 }, 0).team === 1);
ok('zones alternate, and a ball on the line stays yours', [0, 1, 2, 3, 4, 5].every(i => Ph.zoneAt(Ph.zoneMid(i)) === i) && Ph.zoneOwner(Ph.zoneMid(1), 0) === 1 && Ph.zoneOwner(Ph.zoneMid(2), 0) === 0 && Ph.zoneOwner(P.HL - P.ZONE - 0.2, 0) === 0 && Ph.zoneOwner(P.HL - P.ZONE - 0.2, 1) === 1);
ok('soft tap stays on the pitch', !shoot([0, 0], [], PI, 0.1).out);
ok('a low tap is blocked by a card', shoot([0, 0], wall(0), PI, 0.7, 0, 0).goal === -1);
ok('a tap on the fold clears a card', shoot([0, 0], wall(0), PI, 0.5, 0, 1).hits === 0);
ok('a low tap rolls under a turned card', shoot([0, 0], wall(PI / 2), PI, 0.7, 0, 0).goal === 0);
const r = shoot([0, 8], [], PI, 0.35, 1), l = shoot([0, 8], [], PI, 0.35, -1);
ok('bend goes both ways, equally', r.ball.x > 1 && Math.abs(r.ball.x + l.ball.x) < 0.05, r.ball.x.toFixed(2) + ' / ' + l.ball.x.toFixed(2));
let stuck = 0; for (let i = 0; i < 400; i++) { const cs = []; for (let k = 0; k < 14; k++) cs.push(Ph.makeCard(k % 2, k, Math.random() * 18 - 9, Math.random() * 28 - 14, Math.random() * 6)); const s = Ph.makeState(cs); Ph.separate(s, null, 0, 0, 2.3); Ph.tap(s, null, Math.random() * 7, 1, 0, Math.random()); for (let t = 0; t < 12 && !Ph.resting(s); t += P.DT) Ph.step(s, P.DT); if (!Ph.resting(s) || !isFinite(s.ball.x) || Math.abs(s.ball.x) > P.RX || Math.abs(s.ball.z) > P.RZ) stuck++; }
ok('ball always stops, and stays on the table', stuck === 0, stuck);
for (const [i, L] of LEVELS.entries()) {
  const N = 9000, n = { plain: 0, bend: 0, high: 0 };
  for (let k = 0; k < N; k++) for (const how in n) {
    const s = shoot(L.ball, L.cards.map((c, q) => Ph.makeCard(1, q, c[0], c[1], c[2] * D, c[3])), PI / 2 + Math.random() * PI, 0.15 + Math.random() * 0.8, how === 'bend' ? Math.random() * 2 - 1 : 0, how === 'high' ? 0.5 + Math.random() * 0.5 : Math.random() * 0.45);
    if (s.goal === 0) n[how]++;
  }
  ok(`trick ${i + 1} "${L.name}" can be scored`, n.plain + n.bend + n.high > 12, Object.entries(n).map(([k, v]) => k + ' ' + (v / N * 100).toFixed(2) + '%').join(', '));
}
if (bad) { console.log(bad + ' failed'); process.exit(1); } else console.log('All checks passed');
