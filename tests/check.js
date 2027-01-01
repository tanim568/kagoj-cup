/* Run with: node tests/check.js   (checks the rules and physics without graphics) */
const Ph = require('../js/physics.js'), AI = require('../js/ai.js'), LEVELS = require('../js/levels.js');
const { P } = Ph, D = Math.PI / 180; let bad = 0;
const ok = (name, c, info = '') => { console.log((c ? 'PASS ' : 'FAIL ') + name + (info !== '' ? '  ' + info : '')); if (!c) bad++; };
const shoot = (ball, cards, a, p, curl = 0, chip = false) => { const s = Ph.makeState(cards, Ph.makeBall(...ball)); Ph.tap(s, null, a, p, curl, chip); return Ph.run(s, 8); };
const wall = a => [Ph.makeCard(1, 1, 0, -6, a)];

ok('straight shot scores', shoot([0, -4], [], Math.PI, 0.7).goal === 0);
ok('wide shot misses', shoot([0, -4], [], Math.PI + 0.5, 0.7).goal === -1);
ok('weak tap stays on the pitch', !Ph.outside(shoot([0, 0], [], Math.PI, 0.1).ball));
ok('card blocks a ground ball', shoot([0, 0], wall(0), Math.PI, 0.9).goal === -1);
ok('chip clears a card', shoot([0, 0], wall(0), Math.PI, 0.55, 0, true).hits === 0);
ok('ball rolls under a turned card', shoot([0, 0], wall(Math.PI / 2), Math.PI, 0.9).goal === 0);
const r = shoot([0, 0], [], Math.PI, 0.6, 1), l = shoot([0, 0], [], Math.PI, 0.6, -1);
ok('bend goes both ways, equally', r.ball.x > 1 && Math.abs(r.ball.x + l.ball.x) < 0.05, r.ball.x.toFixed(2) + ' / ' + l.ball.x.toFixed(2));
let esc = 0; for (let i = 0; i < 3000; i++) { const s = shoot([Math.random() * 18 - 9, Math.random() * 30 - 15], [], Math.random() * 7, Math.random(), Math.random() * 2 - 1); if (Math.abs(s.ball.x) > P.RX || Math.abs(s.ball.z) > P.RZ || !isFinite(s.ball.x) || s.offTable) esc++; }
ok('3000 ground shots: none leave the table', esc === 0, esc);
let stuck = 0; for (let i = 0; i < 400; i++) { const cs = []; for (let k = 0; k < 14; k++) cs.push(Ph.makeCard(k % 2, k, Math.random() * 18 - 9, Math.random() * 28 - 14, Math.random() * 6)); const s = Ph.makeState(cs, Ph.makeBall(0, 0)); Ph.separate(s, null, 0, 0, 2.3); Ph.tap(s, null, Math.random() * 7, 1, 0, Math.random() < 0.3); Ph.run(s, 12); if (!Ph.resting(s) && s.goal < 0) stuck++; }
ok('ball always comes to rest', stuck === 0, stuck);

for (const [i, L] of LEVELS.entries()) {
  let n = 0, straight = 0; const N = 12000;
  const cards = () => L.cards.map((c, k) => Ph.makeCard(1, k, c[0], c[1], c[2] * D, c[3]));
  for (let k = 0; k < N; k++) {
    const a = Math.PI / 2 + Math.random() * Math.PI;
    if (shoot(L.ball, cards(), a, 0.25 + Math.random() * 0.75, Math.random() < .3 ? 0 : Math.random() * 2 - 1, !L.noChip && Math.random() < .3).goal === 0) n++;
    if (shoot(L.ball, cards(), Math.atan2((Math.random() * 2 - 1) * 2.5 - L.ball[0], -16 - L.ball[1]), 0.3 + Math.random() * 0.7).goal === 0) straight++;
  }
  ok(`trick ${i + 1} "${L.name}" can be scored`, n > 4, `${(n / N * 100).toFixed(2)}% of random taps, ${(straight / N * 100).toFixed(1)}% of plain shots at goal`);
}
if (bad) { console.log(bad + ' failed'); process.exit(1); } else console.log('All checks passed');
