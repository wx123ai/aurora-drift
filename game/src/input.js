// Keyboard and mouse, read fresh every frame. No game rules here:
// the loop turns keys into a thrust vector and edge-triggered actions.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_DOCK = 'dock';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';
export const ACTION_HELP = 'help';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!keys.has(event.code)) pressed.add(event.code);
    keys.add(event.code);
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  function held(...codes) {
    return codes.some((code) => keys.has(code));
  }

  return {
    /** Thrust vector for this frame, -1..1 on each axis. */
    thrust() {
      let tx = 0;
      let ty = 0;
      if (held('KeyA', 'ArrowLeft')) tx -= 1;
      if (held('KeyD', 'ArrowRight')) tx += 1;
      if (held('KeyW', 'ArrowUp')) ty -= 1;
      if (held('KeyS', 'ArrowDown')) ty += 1;
      return { tx, ty };
    },
    scanHeld() {
      return held('KeyE');
    },
    dockHeld() {
      return held('KeyF');
    },
    /** Hold Shift for a hard burn: 1.6x thrust, 2.2x fuel. */
    boost() {
      return held('ShiftLeft', 'ShiftRight');
    },
    /** True once for a key pressed since the last frame. */
    action(name) {
      const map = {
        [ACTION_CONFIRM]: ['Enter', 'Space'],
        [ACTION_PAUSE]: ['KeyP', 'Escape'],
        [ACTION_SCAN]: ['KeyE'],
        [ACTION_DOCK]: ['KeyF'],
        [ACTION_MUTE]: ['KeyM'],
        [ACTION_RESTART]: ['KeyR'],
        [ACTION_HELP]: ['KeyH'],
      };
      return (map[name] ?? []).some((code) => pressed.has(code));
    },
    /** Click position in canvas pixels since the last frame, or null. */
    takeClick() {
      const value = click;
      click = null;
      return value;
    },
    mouse() {
      return mouse;
    },
    /** Clear edge-triggered presses after the frame reads them. */
    endFrame() {
      pressed.clear();
    },
  };
}
