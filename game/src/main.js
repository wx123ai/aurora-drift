// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, mission over and sector charted.
//
// ?seed=N fixes the sector. ?shot=start|play|discovery|complete (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, dockableSite, missionScore, resetWorld, siteById, stepWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { EVENT_CACHE, EVENT_HIT, EVENT_OVER, EVENT_REFUEL, EVENT_REVEAL, EVENT_SCAN, EVENT_SURVEY } from './config.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function playEvents(events) {
  if (events & EVENT_SURVEY) audio.survey();
  if (events & EVENT_SCAN) audio.scan();
  if (events & EVENT_REVEAL) audio.reveal();
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_REFUEL) audio.refuel();
  if (events & EVENT_CACHE) audio.refuel();
  if (events & EVENT_OVER) audio.over();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, readBest(), { thrusting: false, dockHint: '' });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let helpOpen = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Debug hook for play-testing: the live world and screen, read-only.
  window.__aurora = { world, screen: () => screen };

  function restart() {
    resetWorld(world, createRandom(seed));
    screen = SCREEN_PLAY;
  }

  function finishRun() {
    const score = missionScore(world);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    screen = world.status === 'complete' ? SCREEN_COMPLETE : SCREEN_OVER;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    if (input.action(ACTION_MUTE)) audio.toggleMute();

    if (screen === SCREEN_TITLE) {
      if (input.action(ACTION_CONFIRM) || input.takeClick()) {
        audio.unlock();
        screen = SCREEN_PLAY;
      }
      renderer.draw(world, SCREEN_TITLE, best, { thrusting: false, dockHint: '' });
      input.endFrame();
      return;
    }

    if (screen === SCREEN_OVER || screen === SCREEN_COMPLETE) {
      if (input.action(ACTION_RESTART) || input.takeClick()) restart();
      renderer.draw(world, screen, best, { thrusting: false, dockHint: '' });
      input.endFrame();
      return;
    }

    if (input.action(ACTION_PAUSE)) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
    }
    if (screen === SCREEN_PAUSED) {
      renderer.draw(world, SCREEN_PAUSED, best, { thrusting: false, dockHint: '' });
      input.endFrame();
      return;
    }

    // H opens the help overlay; the world waits while it is open.
    if (input.action(ACTION_HELP)) helpOpen = !helpOpen;
    if (helpOpen) {
      renderer.draw(world, SCREEN_PLAY, best, { thrusting: false, dockHint: '', help: true });
      input.endFrame();
      return;
    }

    // Click a planet to retarget.
    const click = input.takeClick();
    if (click) {
      const cam = renderer.cameraFor(world.ship);
      const wx = click.x + cam.x;
      const wy = click.y + cam.y;
      let nearest = null;
      let nearestDistance = 90;
      for (const site of world.sites) {
        if (!site.revealed) continue;
        const d = Math.hypot(site.x - wx, site.y - wy);
        if (d < nearestDistance) { nearestDistance = d; nearest = site; }
      }
      if (nearest) world.targetId = nearest.id;
    }

    const thrust = input.thrust();
    const dockSite = dockableSite(world);
    const dockHint = dockSite
      ? dockSite.kind === 'base'
        ? 'Hold F — refuel at Port Meridian (10cr)'
        : dockSite.surveyed
          ? `${dockSite.name} already surveyed`
          : `Hold F — survey ${dockSite.name}`
      : '';

    accumulator += elapsed;
    let events = 0;
    while (accumulator >= STEP) {
      events |= stepWorld(world, STEP, {
        tx: thrust.tx,
        ty: thrust.ty,
        scan: input.scanHeld(),
        dock: input.dockHeld(),
        boost: input.boost(),
        targetId: world.targetId,
      });
      accumulator -= STEP;
      if (world.status !== 'play') break;
    }
    playEvents(events);
    if (world.status !== 'play') finishRun();

    // Keep the target honest: point at the nearest unsurveyed site when the
    // current target is done, so the objective line always means something.
    const target = siteById(world, world.targetId);
    if (target && (target.surveyed || target.kind === 'base') && world.status === 'play') {
      const next = world.sites.find((s) => s.revealed && !s.surveyed && s.kind !== 'base');
      if (next) world.targetId = next.id;
    }

    renderer.draw(world, SCREEN_PLAY, best, {
      thrusting: thrust.tx !== 0 || thrust.ty !== 0,
      dockHint,
    });
    input.endFrame();
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
