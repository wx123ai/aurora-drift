// Screenshot scenes: each one plays the real rules forward from a fresh
// world for a fixed time, steered by a simple autopilot, so the frame is
// what a short game really looks like — and the same seed always gives
// the same frame. No hand-placed poses, no composited images.
import { STEP } from './config.js';
import { dockableSite, nearestUnsurveyed, siteById, stepWorld } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 48;
const COMPLETE_LIMIT_SECONDS = 330;
const SAMPLE = STEP;

/** Where the pilot wants to go next: the nearest unsurveyed site, or a
 *  refuel stop when fuel runs low. Fuel is a route decision, not an afterthought. */
function chooseTarget(world) {
  const ship = world.ship;
  if (ship.fuel < 28) {
    const base = siteById(world, 'meridian');
    const gas = siteById(world, 'hollow');
    if (world.credits >= 10) return base;
    if (gas && !gas.surveyed) return gas;
    return base;
  }
  return nearestUnsurveyed(world);
}

/** One step of piloting: steer toward the target, brake and dock at it,
 *  scan when close enough to learn something. */
function pilotInput(world) {
  const ship = world.ship;
  const site = dockableSite(world);
  if (site) {
    const wantDock = site.kind === 'base'
      ? ship.fuel < 100 && world.credits >= 10
      : !site.surveyed;
    if (wantDock) {
      return {
        tx: Math.max(-1, Math.min(1, -ship.vx / 60)),
        ty: Math.max(-1, Math.min(1, -ship.vy / 60)),
        scan: false, dock: true, boost: false, targetId: site.id,
      };
    }
  }
  const target = chooseTarget(world);
  if (!target) return { tx: 0, ty: 0, scan: false, dock: false, boost: false };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const desiredSpeed = Math.min(230, dist * 0.9);
  const dvx = (dx / dist) * desiredSpeed - ship.vx;
  const dvy = (dy / dist) * desiredSpeed - ship.vy;
  const magnitude = Math.hypot(dvx, dvy);
  const tx = magnitude > 15 ? dvx / magnitude : 0;
  const ty = magnitude > 15 ? dvy / magnitude : 0;
  const scan = !target.scanned && dist < 480;
  return { tx, ty, scan, dock: false, boost: false, targetId: target.id };
}

function runFor(world, seconds) {
  for (let t = 0; t < seconds; t += SAMPLE) {
    if (world.status !== 'play') break;
    stepWorld(world, SAMPLE, pilotInput(world));
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: title over a live sector. play: mid-flight, two sites surveyed.
 * discovery: deep in the sector, the anomaly found, a scan going out.
 * complete: every site surveyed, or as far as the pilot got in the time.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    if (world.status === 'complete') return { screen: SCREEN_COMPLETE };
    return { screen: world.status === 'play' ? SCREEN_PLAY : SCREEN_OVER };
  }
  if (name === 'discovery') {
    // Play until the anomaly has just been revealed but not yet surveyed:
    // the frame catches the discovery landing, mid-flight, with a scan going out.
    const anomaly = siteById(world, 'anomaly');
    for (let t = 0; t < 200; t += SAMPLE) {
      if (world.status !== 'play') break;
      stepWorld(world, SAMPLE, pilotInput(world));
      if (anomaly.revealed && !anomaly.surveyed && world.surveyedCount >= 5) break;
    }
    if (world.status === 'complete') return { screen: SCREEN_COMPLETE };
    if (world.status === 'play' && world.ship.fuel > 5) {
      stepWorld(world, SAMPLE, { tx: 0, ty: 0, scan: true, dock: false, boost: false });
    }
    return { screen: world.status === 'play' ? SCREEN_PLAY : SCREEN_OVER };
  }
  if (name === 'complete') {
    runFor(world, COMPLETE_LIMIT_SECONDS);
    if (world.status === 'complete') return { screen: SCREEN_COMPLETE };
    return { screen: world.status === 'play' ? SCREEN_PLAY : SCREEN_OVER };
  }
  // Title: let the sector drift for a few seconds with no input, so the
  // ship stays at Port Meridian and the objective still reads Emberfall.
  for (let t = 0; t < START_SECONDS; t += SAMPLE) {
    stepWorld(world, SAMPLE, { tx: 0, ty: 0, scan: false, dock: false });
  }
  return { screen: SCREEN_TITLE };
}
