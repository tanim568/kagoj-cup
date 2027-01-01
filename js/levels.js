/* Kagoj Cup - trick shots, set up like the ones in the reels. You shoot toward z = -16.
   cards: [x, z, angle in degrees, keeper?]. Angle 0 faces you, 90 turns the open end to you. */
(function (root) {
  const LEVELS = [
    { name: 'First tap', tip: 'Drag the grass to aim. Hold Tap for power, then let go.', ball: [0, -4], cards: [[1.6, -15, 0, 1]] },
    { name: 'Outside foot', tip: 'One blocker and a keeper. Move the tap spot to one side to bend it.', ball: [0.6, 1], cards: [[0, -6, 0], [0.2, -14.6, 0, 1]] },
    { name: 'Over the top', tip: 'Move the tap spot to the top and the ball pops up.', ball: [0, -3], cards: [[-8.2, -7, 0], [-6.1, -7, 0], [-4.05, -7, 0], [-2.02, -7, 0], [0, -7, 0], [2.02, -7, 0], [4.05, -7, 0], [6.1, -7, 0], [8.2, -7, 0]] },
    { name: 'The wall', tip: 'Three in a row and a keeper. Bend it round the outside.', ball: [2.4, 6], cards: [[0.3, -2, 0], [2.4, -2, 0], [4.5, -2, 0], [1, -14.6, 0, 1]] },
    { name: 'From the byline', tip: 'Almost no angle. Turn the card and bend it in.', ball: [-8, -14.4], cards: [[1.2, -12.6, 40], [0.9, -14.8, 50, 1]] },
    { name: 'Under the fold', tip: 'One card is turned. Keep the tap spot low and roll it through.', ball: [3.2, -1], cards: [[-8.9, -8, 0], [-6.8, -8, 0], [-4.7, -8, 0], [-2.6, -8, 0], [-0.55, -8, 0], [1.6, -8, 102], [3.75, -8, 0], [5.85, -8, 0], [7.95, -8, 0], [-1.9, -15, 0, 1]], low: true },
    { name: 'Touchline bender', tip: 'From the side line, deep in your half.', ball: [9.6, 7], cards: [[6.2, 1.5, 20], [3.6, 2.4, 30], [2.4, -6, 20], [0, -14.8, 10, 1]] },
    { name: 'Full house', tip: 'Everyone is home. Find the gap.', ball: [1, 2], cards: [[1, -2.5, 0], [-1.6, -3.4, 15], [3.8, -3.2, -15], [-4.4, -5, 10], [6, -5.2, -20], [0.2, -7.6, 0], [3.4, -9, 20], [-3, -9.4, -15], [4.8, -12, -10], [-2.2, -12.6, 10], [0.6, -14.8, 0, 1]] }
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else root.LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
