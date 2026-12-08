// Pocket Five — keyboard and mouse input.
// WASD / arrows move, Space shoots, X passes, Shift sprints.
// A mouse click passes toward the click point, or shoots when the
// carrier is in range of the goal. P pauses, R restarts, M mutes.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered keys, drained each frame
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this._onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    };
    this._onKeyUp = (event) => {
      this.keys.delete(event.key.toLowerCase());
    };
    this._onMouseMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    };
    this._onMouseDown = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.clickX = event.clientX - rect.left;
      this.mouse.clickY = event.clientY - rect.top;
      this.mouse.clicked = true;
    };
    // Touch taps count as clicks, so the game plays on a touchscreen too.
    this._onTouchStart = (event) => {
      const touch = event.changedTouches[0];
      if (!touch) return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.clickX = touch.clientX - rect.left;
      this.mouse.clickY = touch.clientY - rect.top;
      this.mouse.clicked = true;
    };
    this._onBlur = () => {
      this.keys.clear();
      this.pressed.clear();
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    canvas.addEventListener('touchstart', this._onTouchStart, { passive: true });
  }

  /** Movement direction from keys, normalised, or null when idle. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x === 0 && y === 0) return null;
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  /** True once for the frame the key went down. */
  wasPressed(...keys) {
    for (const key of keys) {
      if (this.pressed.has(key)) return true;
    }
    return false;
  }

  /** True once for the frame the mouse was clicked. */
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  /** Clear edge-triggered state at the end of a frame. */
  endFrame() {
    this.pressed.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    this.canvas.removeEventListener('touchstart', this._onTouchStart);
  }
}
