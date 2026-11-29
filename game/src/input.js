// Keyboard input for two players on one keyboard, plus the menu keys.
// Each player has a binding table; the game reads a plain object of held
// buttons every step, and edge detection (just pressed) lives here so a
// held key never fires a move twice.
export const PLAYER_KEYS = {
  ember: {
    left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
    jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
  },
  frost: {
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
    jab: 'Comma', kick: 'Period', special: 'Slash',
  },
};

/** Read a binding table into the buttons the fighter logic understands.
 * `keys` is the Keyboard's `down` set of key codes. */
export function readButtons(keys, binding) {
  return {
    left: keys.has(binding.left),
    right: keys.has(binding.right),
    up: keys.has(binding.up),
    down: keys.has(binding.down),
    jab: keys.has(binding.jab),
    kick: keys.has(binding.kick),
    special: keys.has(binding.special),
  };
}

/**
 * A keyboard state that remembers what was just pressed this step.
 * `press(code)` marks a key down; `release(code)` marks it up; `endStep()`
 * clears the just-pressed set after the game has read it.
 */
export class Keyboard {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
  }

  press(code) {
    if (!this.down.has(code)) this.pressed.add(code);
    this.down.add(code);
  }

  release(code) {
    this.down.delete(code);
  }

  isDown(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  endStep() {
    this.pressed.clear();
  }

  /** True when the player tapped left/right twice quickly: a dash. */
  tapDirection(code, nowMs) {
    const last = this._lastTap?.[code] ?? -1e9;
    this._lastTap = this._lastTap ?? {};
    const doubled = nowMs - last < 280;
    this._lastTap[code] = nowMs;
    return doubled;
  }
}

/** Menu keys the game loop watches: start, rematch, pause, mute. */
export const MENU_KEYS = {
  start: ['Enter', 'Space'],
  rematch: ['KeyR'],
  pause: ['KeyP'],
  mute: ['KeyM'],
};
