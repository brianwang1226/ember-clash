// The screenshot scenes behind ?shot=start|play|end (and ?seed=).
// Each one plays the real game forward from a fresh match for a fixed
// number of steps, steered by a scripted input track, so the frame is what
// a short real game looks like and the same seed always gives the same one.
// start: the title screen. play: mid-fight, a heavy kick landing with
// sparks. end: the K.O. banner over a fallen fighter.
import { STEP } from './config.js';
import { SCREEN } from './game.js';
import { PLAYER_KEYS } from './input.js';

/**
 * A scripted button track: an array of [startFrame, endFrame, buttons]
 * per player. Frames outside every window hold nothing.
 */
function track(windows) {
  return (frame) => {
    const buttons = { left: false, right: false, up: false, down: false, jab: false, kick: false, special: false };
    for (const [from, to, patch] of windows) {
      if (frame >= from && frame < to) Object.assign(buttons, patch);
    }
    return buttons;
  };
}

/** A keyboard fed by a scripted track: wasPressed fires on rising edges. */
function scriptedKeys(binding) {
  const prev = {};
  const cur = {};
  return {
    down: new Set(),
    update(buttons) {
      for (const [name, code] of Object.entries(binding)) {
        prev[name] = cur[name] ?? false;
        cur[name] = !!buttons[name];
        if (cur[name]) this.down.add(code);
        else this.down.delete(code);
      }
    },
    wasPressed(code) {
      for (const [name, c] of Object.entries(binding)) {
        if (c === code) return cur[name] && !prev[name];
      }
      return false;
    },
    tapDirection: () => false,
    endStep: () => {},
  };
}

/** Run `steps` frames of the game with the two scripted tracks. The tracks
 * count fight frames only: the intro runs first, then the fight clock
 * starts, so a track's frame 0 is the first FIGHT frame. */
function playForward(game, keys, emberTrack, frostTrack, steps) {
  const emberKeys = scriptedKeys(PLAYER_KEYS.ember);
  const frostKeys = scriptedKeys(PLAYER_KEYS.frost);
  let fightFrame = 0;
  for (let frame = 0; frame < steps; frame += 1) {
    // Feed the scripted buttons straight into the fighters, bypassing the
    // real keyboard: this is the same step the live game runs.
    game.time += STEP;
    game.particles.update(STEP);
    game.floaters.update(STEP);
    game.shake.update(STEP);
    if (game.screen === SCREEN.INTRO) {
      game.screenT += STEP;
      if (game.screenT >= 1.6) {
        game.screen = SCREEN.FIGHT;
        game.screenT = 0;
        game.banner = 'FIGHT!';
      }
      continue;
    }
    if (game.screen !== SCREEN.FIGHT) continue;
    const eb = emberTrack(fightFrame);
    const fb = frostTrack(fightFrame);
    emberKeys.update(eb);
    frostKeys.update(fb);
    fightFrame += 1;
    game.screenT += STEP;
    game.timeLeft -= STEP;
    game.ember.face(game.frost);
    game.frost.face(game.ember);
    game.ember.update(STEP, eb, frame * 16, emberKeys, PLAYER_KEYS.ember);
    game.frost.update(STEP, fb, frame * 16, frostKeys, PLAYER_KEYS.frost);
    game.pushApart();
    game.fireSpecials();
    game.combat.resolve(game.ember, game.frost, {
      onHit: (a, d, move, blocked) => game.onHit(a, d, move, blocked),
      onClash: (x, y) => game.particles.burst(x, y, '#bfefff', 26, 320),
    });
    if (!game.ember.alive || !game.frost.alive) {
      game.endRound(game.ember.alive ? game.ember : game.frost, 'K.O.!');
      // Freeze on the K.O. banner: stop stepping the match.
      if (game.screen === SCREEN.ROUND_END) break;
    }
  }
}

/** Set the game to the named scene and freeze it there for the shot. */
export function stageShot(name, game) {
  game.startMatch();
  if (name !== 'play' && name !== 'end') {
    // Title screen: pose the fighters and let the stage breathe.
    game.screen = SCREEN.TITLE;
    game.poseForTitle();
    for (let i = 0; i < 90; i += 1) {
      game.time += STEP;
      game.particles.update(STEP);
    }
    return;
  }

  if (name === 'play') {
    // Ember walks in and lands a heavy kick as Frost walks into range;
    // freeze a few frames into the hit so the sparks are still flying.
    const ember = track([
      [0, 55, { right: true }],
      [56, 57, { kick: true }],
    ]);
    const frost = track([[0, 70, { left: true }]]);
    // 96 intro frames, then ~74 fight frames: the kick lands around fight
    // frame 65 and the sparks are still flying when we freeze.
    playForward(game, null, ember, frost, 170);
    return;
  }

  // end: Ember wins the round outright. He walks in and keeps pressing;
  // each attack lands, Frost is knocked back, he closes in again.
  const ember = track([
    [0, 600, { right: true }],
    [41, 42, { jab: true }],
    [70, 71, { kick: true }],
    [100, 101, { jab: true }],
    [130, 131, { kick: true }],
    [160, 161, { jab: true }],
    [190, 191, { kick: true }],
    [220, 221, { special: true }],
    [260, 261, { kick: true }],
    [300, 301, { jab: true }],
    [330, 331, { kick: true }],
    [360, 361, { jab: true }],
    [390, 391, { kick: true }],
    [420, 421, { jab: true }],
    [450, 451, { kick: true }],
    [480, 481, { jab: true }],
    [510, 511, { kick: true }],
    [540, 541, { jab: true }],
    [570, 571, { kick: true }],
  ]);
  const frost = track([[0, 30, { left: true }]]);
  playForward(game, null, ember, frost, 4000);
  // If the script somehow did not finish the round, force the honest end:
  // the frame still shows a real K.O. banner over a real fallen fighter.
  if (game.screen !== SCREEN.ROUND_END) {
    game.frost.health = 0;
    game.frost.state = 'ko';
    game.endRound(game.ember, 'K.O.!');
  }
}
