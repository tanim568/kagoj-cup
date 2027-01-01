/* Kagoj Cup - trick shots. You shoot up the table (toward z = -16).
   cards: [x, z, angle in degrees, keeper?]. Angle 0 faces you, 90 turns the open end to you. */
(function (root) {
  const LEVELS = [
    { name: 'First tap', tip: 'Drag back anywhere on the table, then let go.', ball: [0, -3], cards: [[1.5, -15, 0, 1]] },
    { name: 'Over the top', tip: 'Shut from side to side. Switch to a chip.', ball: [0, -1], cards: [[-8.2, -7, 0], [-6.1, -7, 0], [-4.05, -7, 0], [-2.02, -7, 0], [0, -7, 0], [2.02, -7, 0], [4.05, -7, 0], [6.1, -7, 0], [8.2, -7, 0]] },
    { name: 'The wall', tip: 'No chipping here. Set some bend and go around them.', ball: [0, 3], noChip: true, cards: [[-2.1, -7, 0], [0, -7, 0], [2.1, -7, 0], [0.4, -14.9, 0, 1]] },
    { name: 'Nutmeg', tip: 'One card is turned. The ball fits under the fold.', ball: [3.2, -2], noChip: true, cards: [[-8.9, -8, 0], [-6.8, -8, 0], [-4.7, -8, 0], [-2.6, -8, 0], [-0.55, -8, 0], [1.6, -8, 102], [3.75, -8, 0], [5.85, -8, 0], [7.95, -8, 0], [10.05, -8, 0], [-1.9, -15, 0, 1]] },
    { name: 'Off the ruler', tip: 'The straight road is closed. The rulers are not.', ball: [-5, 0], noChip: true, cards: [[-4.4, -4, 0], [-2.3, -3.4, 20], [-0.6, -2.1, 45], [0.4, -0.2, 75], [1.5, -14.9, 0, 1]] },
    { name: 'No angle', tip: 'From the byline. Bend it back in.', ball: [-8.6, -15.3], cards: [[-5.2, -13.4, 75], [-1.3, -14.7, 30, 1], [0.6, -11, 20]] },
    { name: 'Long way round', tip: 'From deep on the wing, along the ground.', ball: [9, 8.5], noChip: true, cards: [[6.4, 2, 20], [4, 2.8, 30], [2.6, -6, 20], [0, -14.9, 10, 1]] },
    { name: 'Full house', tip: 'Twelve cards. There is a way through.', ball: [1, 4], cards: [[1, -0.5, 0], [-1.4, -1.5, 15], [3.4, -1.2, -15], [-4, -4, 10], [5.8, -4.2, -20], [0.2, -5.6, 0], [3.4, -8, 20], [-3, -8.4, -15], [-5.6, -9.5, 30], [4.6, -11, -10], [-1.6, -12, 10], [0.9, -14.9, 0, 1]] }
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else root.LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
