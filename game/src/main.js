// Bootstrap: size the canvas, run the fixed-step loop, wire the keys.
// ?shot=start|play|end freezes a scripted scene for screenshots instead
// of playing live; ?seed= is accepted and ignored (the scenes are fixed).
import { STEP, VIEW } from './config.js';
import { Game, SCREEN } from './game.js';
import { Keyboard, MENU_KEYS } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const game = new Game();
window.__emberClash = game; // debug hook: read positions and health live
const keys = new Keyboard();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}
window.addEventListener('resize', resize);
resize();

function describe() {
  if (!status) return;
  if (game.screen === SCREEN.TITLE) status.textContent = 'Ember Clash: press Enter to fight.';
  else if (game.screen === SCREEN.WINNER) status.textContent = `${game.winner.name} wins the match. Press R for a rematch.`;
  else status.textContent = `Round ${game.round}. Ember ${game.ember.health} health, Frost ${game.frost.health} health.`;
}

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  game.sound.unlock();
  keys.press(event.code);
  if (MENU_KEYS.start.includes(event.code) && game.screen === SCREEN.TITLE) game.startMatch();
  else if (MENU_KEYS.rematch.includes(event.code) && game.screen === SCREEN.WINNER) game.startMatch();
  else if (MENU_KEYS.pause.includes(event.code)) {
    if (game.screen === SCREEN.PAUSED) game.screen = game._beforePause ?? SCREEN.FIGHT;
    else if (game.screen === SCREEN.FIGHT || game.screen === SCREEN.INTRO) {
      game._beforePause = game.screen;
      game.screen = SCREEN.PAUSED;
    }
  } else if (MENU_KEYS.mute.includes(event.code)) game.sound.toggleMute();
});
window.addEventListener('keyup', (event) => keys.release(event.code));

if (shot) {
  // Screenshot mode: stage the scene once, draw it, and stop. The frame
  // is a real render of the game's own code, frozen for the camera.
  stageShot(shot, game);
  game.draw(ctx);
  describe();
} else {
  // Live play: a fixed 60 Hz step, decoupled from the frame rate.
  let last = performance.now();
  let acc = 0;
  game.poseForTitle();
  const loop = (now) => {
    const elapsed = Math.min(100, now - last);
    last = now;
    acc += elapsed;
    while (acc >= STEP * 1000) {
      game.step(keys, now);
      acc -= STEP * 1000;
    }
    game.draw(ctx);
    describe();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
