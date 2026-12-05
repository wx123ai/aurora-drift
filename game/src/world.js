// The sector itself: the ship, the sites, the asteroids, fuel, hull, time
// and the log. Pure rules — no drawing, no input, no sound. A fixed step
// (1/60 s) makes a shot's autopilot replay exactly the same game.
import {
  ASTEROID_COUNT, ASTEROID_DAMAGE, BOOST_FUEL_MULT, BOOST_MAX_SPEED,
  BOOST_MULT,
  CACHE_COUNT, CACHE_CREDITS, CACHE_FUEL, CACHE_RADIUS, EVENT_CACHE,
  EVENT_HIT, EVENT_OVER, EVENT_REFUEL,
  EVENT_REVEAL, EVENT_SCAN, EVENT_SURVEY, MISSION_SECONDS, REFUEL_COST,
  REFUEL_SECONDS, SCAN_RANGE, SHIP, SITES, SITE_SPOTS, SOL_SECONDS,
  SURVEY_SECONDS, WORLD,
} from './config.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function pushLog(world, text) {
  world.log.push({ sol: Math.max(1, Math.ceil(world.time / SOL_SECONDS)), text });
  if (world.log.length > 40) world.log.shift();
}

function buildSites(next) {
  return SITES.map((site) => {
    const [bx, by] = SITE_SPOTS[site.id];
    const jitter = site.id === 'meridian' ? 0 : 60;
    return {
      ...site,
      x: bx + (next() - 0.5) * jitter,
      y: by + (next() - 0.5) * jitter,
      surveyed: false,
      scanned: site.id === 'meridian',
      revealed: site.id !== 'anomaly',
    };
  });
}

function buildAsteroids(next) {
  const rocks = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    rocks.push({
      x: next() * WORLD.width,
      y: next() * WORLD.height,
      vx: (next() - 0.5) * 36,
      vy: (next() - 0.5) * 36,
      r: 10 + next() * 22,
      angle: next() * Math.PI * 2,
      spin: (next() - 0.5) * 0.6,
      verts: Array.from({ length: 9 }, () => 0.75 + next() * 0.45),
    });
  }
  return rocks;
}

function buildCaches(next) {
  // Fixed neighbourhoods, seeded jitter: a cache is always findable on a
  // sensible route, never on top of a site.
  const spots = [[1050, 560], [1700, 1150], [1150, 1200]];
  return spots.slice(0, CACHE_COUNT).map(([bx, by], i) => ({
    id: `cache-${i}`,
    x: bx + (next() - 0.5) * 160,
    y: by + (next() - 0.5) * 160,
    taken: false,
  }));
}

/** A fresh sector from a seeded random source. */
export function createWorld(next, seed) {
  const world = {
    seed,
    time: 0,
    ship: { x: 300, y: 830, vx: 0, vy: 0, angle: -Math.PI / 2, hull: SHIP.startHull, fuel: SHIP.startFuel },
    sites: buildSites(next),
    asteroids: buildAsteroids(next),
    caches: buildCaches(next),
    particles: [],
    pulses: [],
    log: [],
    data: 0,
    credits: SHIP.startCredits,
    surveyedCount: 0,
    status: 'play', // play | over | complete
    reason: '',
    targetId: 'ember',
    survey: null,
    refuel: null,
    invulnerable: 0,
    scanCooldown: 0,
    dockMessage: '',
    dockMessageTime: 0,
  };
  pushLog(world, 'Launched from Port Meridian. Survey the Veil Reach — 10 sites, 12 sols.');
  pushLog(world, 'Target set: Emberfall. Thrust with WASD, scan with E, dock with F.');
  return world;
}

/** Restart the same sector from its seed. */
export function resetWorld(world, next) {
  const fresh = createWorld(next, world.seed);
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
}

export function siteById(world, id) {
  return world.sites.find((site) => site.id === id) ?? null;
}

export function revealedSites(world) {
  return world.sites.filter((site) => site.revealed);
}

/** Nearest revealed, unsurveyed site — the autopilot's and the HUD's default target. */
export function nearestUnsurveyed(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (!site.revealed || site.surveyed || site.kind === 'base') continue;
    const d = distance(world.ship.x, world.ship.y, site.x, site.y);
    if (d < bestDistance) { bestDistance = d; best = site; }
  }
  return best;
}

/** Site close enough to dock with, or null. */
export function dockableSite(world) {
  for (const site of world.sites) {
    if (!site.revealed) continue;
    if (distance(world.ship.x, world.ship.y, site.x, site.y) < site.radius + 64) return site;
  }
  return null;
}

function spawnParticles(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: 0.5 + Math.random() * 0.5, maxLife: 1, color, size: 1.5 + Math.random() * 2 });
  }
  if (world.particles.length > 300) world.particles.splice(0, world.particles.length - 300);
}

function finishSurvey(world, site) {
  site.surveyed = true;
  world.survey = null;
  world.data += site.data;
  world.credits += site.credits;
  world.surveyedCount += 1;
  let events = EVENT_SURVEY;
  pushLog(world, `Surveyed ${site.name}: +${site.data} data, +${site.credits}cr. ${site.blurb}`);
  spawnParticles(world, site.x, site.y, 26, site.color, 90);
  if (site.kind === 'gas') {
    world.ship.fuel = Math.min(100, world.ship.fuel + 50);
    pushLog(world, 'Scooped hydrogen from the gas giant: +50 fuel.');
  }
  if ((site.id === 'derelict' || site.id === 'ruin') && !siteById(world, 'anomaly').revealed) {
    const anomaly = siteById(world, 'anomaly');
    anomaly.revealed = true;
    events |= EVENT_REVEAL;
    pushLog(world, 'NEW SIGNAL: the Veil Anomaly, far north. Something is out there.');
  }
  if (world.surveyedCount >= 10) {
    world.status = 'complete';
    world.reason = 'Sector fully surveyed.';
    events |= EVENT_OVER;
    pushLog(world, 'ALL 10 SITES SURVEYED. The Veil Reach is charted. Mission complete.');
  }
  return events;
}

/**
 * Advance the world one fixed step.
 * input: { tx, ty } thrust -1..1, scan and dock booleans, targetId optional.
 * Returns an event bitmask for sounds.
 */
export function stepWorld(world, dt, input) {
  if (world.status !== 'play') return 0;
  let events = 0;
  world.time += dt;
  world.scanCooldown = Math.max(0, world.scanCooldown - dt);
  world.invulnerable = Math.max(0, world.invulnerable - dt);
  world.dockMessageTime = Math.max(0, world.dockMessageTime - dt);

  const ship = world.ship;
  const boosting = !!input.boost && ship.fuel > 0;
  const thrusting = (input.tx !== 0 || input.ty !== 0) && ship.fuel > 0;
  if (thrusting) {
    const len = Math.hypot(input.tx, input.ty) || 1;
    const accel = SHIP.thrust * (boosting ? BOOST_MULT : 1);
    const ax = (input.tx / len) * accel;
    const ay = (input.ty / len) * accel;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.angle = Math.atan2(input.ty, input.tx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * (boosting ? BOOST_FUEL_MULT : 1) * dt);
    const backX = ship.x - Math.cos(ship.angle) * 16;
    const backY = ship.y - Math.sin(ship.angle) * 16;
    world.particles.push({
      x: backX, y: backY,
      vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 30,
      life: 0.4, maxLife: 0.4, color: '#ffb347', size: 2.5,
    });
  }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = boosting ? BOOST_MAX_SPEED : SHIP.maxSpeed;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (speed > 20) ship.angle = Math.atan2(ship.vy, ship.vx);

  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < -40) rock.x = WORLD.width + 40;
    if (rock.x > WORLD.width + 40) rock.x = -40;
    if (rock.y < -40) rock.y = WORLD.height + 40;
    if (rock.y > WORLD.height + 40) rock.y = -40;
  }

  // Asteroid impacts.
  if (world.invulnerable <= 0) {
    for (const rock of world.asteroids) {
      if (distance(ship.x, ship.y, rock.x, rock.y) < rock.r + SHIP.radius - 2) {
        ship.hull = Math.max(0, ship.hull - ASTEROID_DAMAGE);
        world.invulnerable = 1;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 160;
        ship.vy += Math.sin(push) * 160;
        spawnParticles(world, ship.x, ship.y, 18, '#ff6b5e', 140);
        pushLog(world, `Hull hit by an asteroid: -${ASTEROID_DAMAGE} hull.`);
        events |= EVENT_HIT;
        break;
      }
    }
  }

  // Supply caches: fly through one to take it.
  for (const cache of world.caches) {
    if (cache.taken) continue;
    if (distance(ship.x, ship.y, cache.x, cache.y) < CACHE_RADIUS + SHIP.radius) {
      cache.taken = true;
      ship.fuel = Math.min(100, ship.fuel + CACHE_FUEL);
      world.credits += CACHE_CREDITS;
      spawnParticles(world, cache.x, cache.y, 22, '#ffd479', 110);
      pushLog(world, `Supply cache: +${CACHE_FUEL} fuel, +${CACHE_CREDITS}cr. Someone left it here for a reason.`);
      events |= EVENT_CACHE;
    }
  }

  // Scan: reveal what is nearby and ping the sector.
  if (input.scan && world.scanCooldown <= 0 && ship.fuel >= SHIP.scanFuel) {
    ship.fuel -= SHIP.scanFuel;
    world.scanCooldown = 1.2;
    world.pulses.push({ x: ship.x, y: ship.y, r: 10, maxR: SCAN_RANGE });
    let found = 0;
    for (const site of world.sites) {
      if (!site.revealed || site.scanned) continue;
      if (distance(ship.x, ship.y, site.x, site.y) <= SCAN_RANGE) {
        site.scanned = true;
        found += 1;
        pushLog(world, `Scan: ${site.name} — ${site.kind}, survey worth ${site.data} data.`);
      }
    }
    if (found === 0) pushLog(world, 'Scan: nothing new in range. Fly closer to a site and scan again.');
    events |= EVENT_SCAN;
  }

  // Docking: survey a site, or refuel at home port.
  const site = dockableSite(world);
  if (input.dock && site) {
    if (site.kind === 'base') {
      if (world.credits >= REFUEL_COST && ship.fuel < 100) {
        world.refuel = { progress: (world.refuel?.progress ?? 0) + dt };
        if (world.refuel.progress >= REFUEL_SECONDS) {
          world.credits -= REFUEL_COST;
          ship.fuel = 100;
          world.refuel = null;
          events |= EVENT_REFUEL;
          pushLog(world, 'Refuelled at Port Meridian: fuel 100, -10cr.');
        }
      } else if (ship.fuel >= 100) {
        world.dockMessage = 'Fuel already full.';
        world.dockMessageTime = 1;
      } else {
        world.dockMessage = 'Not enough credits to refuel.';
        world.dockMessageTime = 1;
      }
    } else if (site.surveyed) {
      world.dockMessage = `${site.name} already surveyed.`;
      world.dockMessageTime = 1;
    } else {
      world.survey = { siteId: site.id, progress: (world.survey?.siteId === site.id ? world.survey.progress : 0) + dt };
      if (Math.random() < dt * 6) {
        spawnParticles(world, site.x, site.y, 1, site.color, 40);
      }
      if (world.survey.progress >= SURVEY_SECONDS) {
        events |= finishSurvey(world, site);
      }
    }
  } else {
    world.survey = null;
    world.refuel = null;
  }

  // Particles and pulses age out.
  world.particles = world.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    return p.life > 0;
  });
  world.pulses = world.pulses.filter((p) => {
    p.r += 260 * dt;
    return p.r < p.maxR;
  });

  // Stranded: out of fuel, drifted to a stop, nowhere to refuel.
  if (ship.fuel <= 0 && speed < 10 && !site) {
    world.status = 'over';
    world.reason = 'Out of fuel, adrift in the dark.';
    events |= EVENT_OVER;
    pushLog(world, 'Fuel exhausted. The Kestrel drifts, silent. Mission failed.');
  }
  if (ship.hull <= 0) {
    world.status = 'over';
    world.reason = 'Hull destroyed by asteroids.';
    events |= EVENT_OVER;
    pushLog(world, 'Hull integrity zero. The Kestrel is lost. Mission failed.');
  }
  if (world.time >= MISSION_SECONDS && world.status === 'play') {
    world.status = 'over';
    world.reason = 'The 12 sols ran out.';
    events |= EVENT_OVER;
    pushLog(world, `Time up. ${world.surveyedCount} of 10 sites surveyed.`);
  }

  if (input.targetId) world.targetId = input.targetId;
  return events;
}

/** Score shown at the end: data first, then credits and hull as a bonus. */
export function missionScore(world) {
  return world.data + world.credits * 2 + Math.round(world.ship.hull);
}
