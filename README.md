# Kagoj Cup

A 3D tabletop paper football game, inspired by the folded-card football in the Tap Goal reels. The clubs, names, jerseys and art are made up.

## Run it

Double-click `index.html`. No install, no internet, no Unreal, no Blender. Chrome, Edge or Firefox all work.

## How it plays

Follows the official "How to play" video for the tabletop game.

- **Zone mode**: the pitch has six stripes, owned in turn by each side. Ball stops in yours, you kick again. Fully in theirs, they kick
- **Setup**: before every kick both sides arrange their cards, each in its own stripe, four fingers clear of the ball
- **Time limit**: 40 seconds, then a yellow card. Two yellows cost a player (not the keeper)
- **Out of play**: kick-in, corner, or a goal kick by the keeper
- **Free play**: no zones, nearest card kicks, three touches each
- Not included: handball fouls (there are no hands here) and substitutions

## Files

| File | What it does |
| --- | --- |
| `js/physics.js` | Ball, folded cards, goals, out of play. No graphics, so it can be tested alone |
| `js/ai.js` | Computer player: tries hundreds of taps and arranges its cards in the same physics, then adds a shaky finger |
| `js/levels.js` | The eight trick shots, as plain numbers |
| `js/teams.js` | Clubs, squads and the code that prints each jersey |
| `js/view.js` | Mat, zones, cards, camera (Three.js) |
| `js/audio.js` | All sounds, made in code |
| `js/game.js` | Rules, turns, input, screens |
| `tests/check.js` | `node tests/check.js` checks the physics and that every trick can be scored |

## Easy things to change

- Ball feel: `FRICTION`, `VMAX` and the `1.75` in `step` for bend in `js/physics.js`
- Goals to win, time limit, formations: `TARGET`, `LIMIT` and `FORMS` in `js/game.js`
- Computer skill: the `SKILL` table in `js/ai.js`
- A new trick: add a line to `js/levels.js`, then run the tests
- A new club: add a line to `js/teams.js`

## How the Futurepedia games are made

The prompts are short, but they are not vague. The three read for this project (Mini Golf, Chess, Tabletop Defense) share one recipe:

1. Name the tools: JavaScript, Three.js, WebGL, in a browser.
2. Describe one small, finishable game, not a genre.
3. List the exact rules and the feedback the player sees.
4. Say how it ends: a scorecard, or a win and loss screen.
5. Make the AI prove it: a playable build, one success, one failure, then fix the worst problem.
6. Use original assets, and save the source.

They then suggest starting with flat placeholder pieces, and asking for one revision at a time, playing between each.

## Next prompts to try, one at a time

1. "Add a cup: eight clubs, three rounds, with a bracket screen. Save progress between visits."
2. "Add substitutions: when the ball is out of play, let me swap a card for one from my bench."
3. "Add an online match with a room code. Keep the physics the same on both sides and show whose turn it is."

## Credits

Three.js (MIT) and the Anek Bangla font (OFL). Licences are in `vendor/`.
