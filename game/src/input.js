// input.js — keyboard flight controls and mouse-drag look-around, with
// clickable HUD-free buttons handled by main.js. Keys are layout-friendly
// (WASD + arrows both fly; F runs the fault checklist, X sprays/drops).

export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.hooks = hooks;                 // {toggleCamera, toggleGear, pause, restart}
    this.dragging = false;
    this.lookYaw = 0; this.lookPitch = 0;
    this.lastX = 0; this.lastY = 0;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === 'c') hooks.toggleCamera();
      if (k === 'g') hooks.toggleGear();
      if (k === 'p' || k === 'escape') hooks.pause();
      if (k === 'r') hooks.restart();
      if (k === 'm') hooks.toggleMute();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true; this.lastX = e.clientX; this.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.lookYaw = clampLook(this.lookYaw - (e.clientX - this.lastX) * 0.0042);
      this.lookPitch = clampLook(this.lookPitch + (e.clientY - this.lastY) * 0.0034, 0.75);
      this.lastX = e.clientX; this.lastY = e.clientY;
    });
    const endDrag = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('dblclick', () => { this.lookYaw = 0; this.lookPitch = 0; });
  }

  // Smoothed control deflections for one frame.
  read(dt) {
    const k = this.keys;
    const pitch = (k.has('w') || k.has('arrowup') ? 1 : 0)
                - (k.has('s') || k.has('arrowdown') ? 1 : 0);
    const roll = (k.has('d') || k.has('arrowright') ? 1 : 0)
               - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    const throttleDelta = (k.has('shift') || k.has('=') || k.has('+') ? 1 : 0)
                        - (k.has('control') || k.has('-') ? 1 : 0);
    if (!this.dragging) {               // look eases back to the nose
      this.lookYaw *= Math.pow(0.12, dt);
      this.lookPitch *= Math.pow(0.12, dt);
    }
    return {
      pitch, roll, throttleDelta, brake: k.has(' ') || k.has('b'),
      checklist: k.has('f'), spray: k.has('x'),
    };
  }
}

function clampLook(v, lim = 2.4) { return Math.max(-lim, Math.min(lim, v)); }
