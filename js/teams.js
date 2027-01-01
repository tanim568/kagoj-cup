/* Kagoj Cup - made-up clubs named after rivers of Bangladesh, and the code that prints their jerseys */
const TEAMS = [
  { id: 'surma', name: 'Surma', a: '#c8202f', b: '#f6efe0', ink: '#ffffff', pat: 'sash', gk: '#f0b51c', squad: ['HASON', 'RAFI', 'TUHIN', 'SHAJU', 'NILOY', 'LAL', 'BABUL'] },
  { id: 'padma', name: 'Padma', a: '#6fb7e6', b: '#ffffff', ink: '#12324e', pat: 'plain', gk: '#e8622c', squad: ['MAJHI', 'RUPOM', 'KAJOL', 'ILISH', 'SUMON', 'DHEU', 'RANA'] },
  { id: 'meghna', name: 'Meghna', a: '#f7f4ec', b: '#1b1d22', ink: '#1b1d22', pat: 'stripes', gk: '#2fa39a', squad: ['BADAL', 'MEGH', 'SHUVO', 'KALO', 'JOY', 'ARIF', 'TOPU'] },
  { id: 'jamuna', name: 'Jamuna', a: '#f4c21f', b: '#1c4b9b', ink: '#143a7a', pat: 'hoops', gk: '#d23b6a', squad: ['CHAR', 'POLASH', 'RIDOY', 'SHISIR', 'ASIF', 'MITHU', 'NOYON'] },
  { id: 'karna', name: 'Karnaphuli', a: '#1d2f6f', b: '#d9356b', ink: '#ffffff', pat: 'halves', gk: '#8ccf3f', squad: ['SAMPAN', 'JISAN', 'BONDOR', 'MOHON', 'TAREK', 'DIPU', 'ONTU'] },
  { id: 'teesta', name: 'Teesta', a: '#ee7422', b: '#26201c', ink: '#26201c', pat: 'cross', gk: '#7a59c7', squad: ['UTTAM', 'PAHAR', 'SHEET', 'RONGON', 'JHORNA', 'BIPUL', 'NAYAN'] }
];
const NUMBERS = [1, 4, 5, 8, 7, 11, 10];

function jerseyPattern(g, t, w, h, gk) {
  g.fillStyle = gk ? t.gk : t.a; g.fillRect(0, 0, w, h);
  g.fillStyle = gk ? 'rgba(0,0,0,.16)' : t.b;
  if (gk) { for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(0, i * h / 7); g.lineTo(w / 2, (i + 1) * h / 7); g.lineTo(w, i * h / 7); g.lineTo(w, (i + .45) * h / 7); g.lineTo(w / 2, (i + 1.45) * h / 7); g.lineTo(0, (i + .45) * h / 7); g.fill(); } return; }
  if (t.pat === 'stripes') for (let i = 0; i < 4; i++) g.fillRect(w * (i * 2 + .5) / 8, 0, w / 8, h);
  if (t.pat === 'hoops') for (let i = 0; i < 3; i++) g.fillRect(0, h * (i * 2 + 1) / 7, w, h / 7);
  if (t.pat === 'halves') g.fillRect(w / 2, 0, w / 2, h);
  if (t.pat === 'sash') { g.beginPath(); g.moveTo(0, h * .1); g.lineTo(w * .28, 0); g.lineTo(w, h * .74); g.lineTo(w, h); g.fill(); }
  if (t.pat === 'cross') { g.fillRect(w * .44, 0, w * .12, h); g.fillRect(0, h * .52, w, h * .1); }
  if (t.pat === 'plain') { g.fillRect(0, 0, w * .09, h); g.fillRect(w * .91, 0, w * .09, h); }
}
function drawJersey(t, n, name, back, gk, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), w = size, k = size / 256;
  jerseyPattern(g, t, w, w, gk);
  const ink = gk ? '#16181c' : t.ink, font = (wt, px) => `${wt} ${px * k}px "Anek", "Arial Narrow", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (back) {
    // a plain patch keeps the number readable on busy shirts
    if (!gk && t.pat !== 'plain') { g.fillStyle = t.a; g.beginPath(); g.roundRect(36 * k, 30 * k, 184 * k, 196 * k, 14 * k); g.fill(); }
    g.fillStyle = ink; g.font = font(700, 36); g.fillText(name, w / 2, 66 * k, 170 * k);
    g.font = font(800, 166); g.fillText(n, w / 2, 200 * k, 176 * k);
  } else {
    // collar, a boat badge, small number
    g.fillStyle = gk ? '#16181c' : t.b; g.beginPath(); g.ellipse(w / 2, 0, 52 * k, 44 * k, 0, 0, 7); g.fill();
    g.fillStyle = '#e9e0cb'; g.beginPath(); g.ellipse(w / 2, -4 * k, 39 * k, 34 * k, 0, 0, 7); g.fill();
    g.fillStyle = gk ? '#f6efe0' : t.a; g.strokeStyle = ink; g.lineWidth = 5 * k;
    g.beginPath(); g.roundRect(98 * k, 92 * k, 60 * k, 72 * k, [8 * k, 8 * k, 30 * k, 30 * k]); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.moveTo(108 * k, 134 * k); g.quadraticCurveTo(128 * k, 152 * k, 148 * k, 134 * k); g.lineTo(142 * k, 146 * k); g.lineTo(114 * k, 146 * k); g.fill();
    g.beginPath(); g.moveTo(129 * k, 102 * k); g.lineTo(129 * k, 132 * k); g.lineTo(112 * k, 132 * k); g.fill();
    g.font = font(800, 50); g.fillText(n, 206 * k, 226 * k);
  }
  // paper: soft fold shade at the ridge, fibres, worn edge
  const sh = g.createLinearGradient(0, 0, 0, w); sh.addColorStop(0, 'rgba(255,255,255,.35)'); sh.addColorStop(.05, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(40,20,0,.12)');
  g.fillStyle = sh; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * w, 1 + Math.random() * 9 * k, 1); }
  return c;
}
