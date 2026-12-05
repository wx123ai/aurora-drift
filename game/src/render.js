// Everything the player sees: the sector, the ship, the HUD, the log and
// the minimap, painted on one canvas. No images, no fonts fetched: every
// planet, star and nebula is drawn from code.
import { VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function craterSpots(seed, count) {
  const next = createRandom(seed);
  return Array.from({ length: count }, () => ({
    x: (next() - 0.5) * 1.1,
    y: (next() - 0.5) * 1.1,
    r: 0.08 + next() * 0.16,
  }));
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  // Parallax starfield, fixed for the whole game.
  const starNext = createRandom(1337);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 110; i += 1) {
      stars.push({
        x: starNext() * (WORLD.width + 800),
        y: starNext() * (WORLD.height + 800),
        layer,
        size: 0.6 + starNext() * (layer + 0.8),
        twinkle: starNext() * Math.PI * 2,
      });
    }
  }

  // Nebula, painted once to an offscreen canvas.
  const nebula = document.createElement('canvas');
  nebula.width = VIEW.width;
  nebula.height = VIEW.height;
  const nctx = nebula.getContext('2d');
  const blobs = [
    [300, 180, 420, 'rgba(88, 60, 180, 0.20)'],
    [1000, 120, 380, 'rgba(20, 120, 140, 0.18)'],
    [700, 560, 460, 'rgba(180, 70, 90, 0.13)'],
    [150, 600, 300, 'rgba(60, 90, 200, 0.15)'],
    [1150, 580, 340, 'rgba(200, 140, 60, 0.10)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const gradient = nctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = gradient;
    nctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function cameraFor(ship) {
    const x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    const y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
    return { x, y };
  }

  function drawPlanet(site, cam, time) {
    // Culling uses screen coordinates; drawing uses world coordinates,
    // because the caller has already translated the context by -cam.
    const screenX = site.x - cam.x;
    const screenY = site.y - cam.y;
    if (screenX < -160 || screenX > VIEW.width + 160 || screenY < -160 || screenY > VIEW.height + 160) return;
    const x = site.x;
    const y = site.y;
    const r = site.radius;
    const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.9);
    glow.addColorStop(0, site.color + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, site.color);
    body.addColorStop(1, '#0a0a18');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    if (site.kind === 'gas') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.5, r * 0.28, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.25, r * 0.2, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (site.kind === 'crystal') {
      // A thin ring of shard-light around the spires.
      ctx.strokeStyle = 'rgba(201, 140, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.35, r * 0.3, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (site.kind === 'ocean') {
      // A bright ice cap across the top of the world ocean.
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.55, r * 0.62, r * 0.26, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'lava') {
      // Heat glow breathing under the cracked crust.
      const heat = 0.25 + 0.2 * Math.sin(time * 2.1);
      ctx.fillStyle = `rgba(255, 122, 60, ${heat.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'lava' || site.kind === 'crystal' || site.kind === 'ruin') {
      for (const spot of craterSpots(hashString(site.id), 6)) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(x + spot.x * r, y + spot.y * r, spot.r * r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (site.kind === 'anomaly') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      ctx.strokeStyle = `rgba(95, 242, 214, ${0.4 + 0.5 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 8 + pulse * 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Label: name always, reward once scanned, check once surveyed.
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const label = site.surveyed ? `✓ ${site.name}` : site.name;
    ctx.fillText(label, x, y - r - 10);
    if (site.scanned && !site.surveyed && site.kind !== 'base') {
      ctx.font = '11px monospace';
      ctx.fillStyle = '#ffd479';
      ctx.fillText(`survey ${site.data} data · ${site.credits}cr`, x, y + r + 18);
    }
  }

  function drawShip(ship, thrusting, time) {
    const x = ship.x;
    const y = ship.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (thrusting) {
      const flicker = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
      const flame = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
      flame.addColorStop(0, '#ffd479');
      flame.addColorStop(0.5, '#ff7a3c');
      flame.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flicker, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Sleek survey dart: long nose, swept wings, teal hull.
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-6, -3);
    ctx.lineTo(-12, -12);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-12, 12);
    ctx.lineTo(-6, 3);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#19c2b8';
    ctx.beginPath();
    ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function bar(x, y, width, label, value, max, color) {
    ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
    ctx.fillRect(x, y, width, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 62, y + 6, width - 70, 10);
    ctx.fillStyle = color;
    ctx.fillRect(x + 62, y + 6, (width - 70) * Math.max(0, Math.min(1, value / max)), 10);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 6, y + 15);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(value)}`, x + width - 6, y + 15);
    ctx.textAlign = 'left';
  }

  function drawHud(world, time) {
    const ship = world.ship;
    const timeLeft = Math.max(0, 360 - world.time);
    const sol = Math.min(12, Math.ceil(world.time / 30) || 1);
    const blink = Math.sin(time * 6) > 0;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, 30);
    bar(12, 4, 190, 'FUEL', ship.fuel, 100, ship.fuel < 25 ? (blink ? '#ff5d5d' : '#ffb347') : '#ffb347');
    bar(212, 4, 190, 'HULL', ship.hull, 100, ship.hull < 30 ? (blink ? '#ff5d5d' : '#7ddc6a') : '#7ddc6a');
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#ffd479';
    ctx.fillText(`DATA ${world.data}`, 420, 19);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(`${world.credits}cr`, 520, 19);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`SURVEYED ${world.surveyedCount}/10`, 600, 19);
    // Warnings a captain cannot miss.
    if (world.status === 'play') {
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      if (ship.fuel < 25 && blink) {
        ctx.fillStyle = '#ff8a7a';
        ctx.fillText('LOW FUEL — dock at Port Meridian or scoop at Hollow Choir', VIEW.width / 2, 68);
      } else if (ship.hull < 30 && blink) {
        ctx.fillStyle = '#ff8a7a';
        ctx.fillText('HULL CRITICAL — steer clear of the asteroids', VIEW.width / 2, 68);
      }
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = timeLeft < 60 ? '#ff8a7a' : '#c9d6e8';
    const minutes = Math.floor(timeLeft / 60);
    const seconds = Math.floor(timeLeft % 60).toString().padStart(2, '0');
    ctx.textAlign = 'right';
    ctx.fillText(`SOL ${sol}/12 · ${minutes}:${seconds}`, VIEW.width - 14, 19);
    ctx.textAlign = 'left';

    // Objective line.
    const target = world.sites.find((s) => s.id === world.targetId) ?? null;
    if (target && world.status === 'play') {
      ctx.font = '12px monospace';
      ctx.fillStyle = 'rgba(201, 214, 232, 0.95)';
      const dist = Math.round(Math.hypot(ship.x - target.x, ship.y - target.y) / 10);
      ctx.fillText(`OBJECTIVE — survey ${target.name}  ·  ${dist} km  ·  click a planet to retarget  ·  H — help`, 12, 50);
    }
  }

  function drawLog(world) {
    const entries = world.log.slice(-5);
    ctx.font = '12px monospace';
    let y = VIEW.height - 18 - (entries.length - 1) * 18;
    for (const entry of entries) {
      ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
      const text = `SOL ${entry.sol}  ${entry.text}`;
      const width = ctx.measureText(text).width + 12;
      ctx.fillRect(12, y - 13, width, 17);
      ctx.fillStyle = '#c9d6e8';
      ctx.fillText(text, 18, y);
      y += 18;
    }
  }

  function drawMinimap(world) {
    const w = 190;
    const h = 132;
    const x = VIEW.width - w - 12;
    const y = VIEW.height - h - 12;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x, y, w, h);
    const sx = w / 2600;
    const sy = h / 1800;
    for (const site of world.sites) {
      if (!site.revealed) continue;
      ctx.fillStyle = site.surveyed ? '#7ddc6a' : site.color;
      ctx.beginPath();
      ctx.arc(x + site.x * sx, y + site.y * sy, site.kind === 'base' ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const rock of world.asteroids) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + rock.x * sx - 1, y + rock.y * sy - 1, 2, 2);
    }
    const ship = world.ship;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x + ship.x * sx + 6, y + ship.y * sy);
    ctx.lineTo(x + ship.x * sx - 4, y + ship.y * sy - 4);
    ctx.lineTo(x + ship.x * sx - 4, y + ship.y * sy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('SECTOR MAP', x + 6, y + 12);
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7fd4ff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('HOW TO FLY', VIEW.width / 2, 180);
    ctx.fillStyle = '#e8eef7';
    ctx.font = '16px monospace';
    const lines = [
      'Survey all 10 sites before the 12 sols run out.',
      '',
      'WASD / arrows — thrust      SHIFT — boost burn (2.2x fuel)',
      'E — scan nearby sites      F — hold to survey / refuel',
      'Click a planet — retarget      P — pause      M — mute',
      'R — restart      H — close this help',
      '',
      'Fly through supply caches for +20 fuel, +10cr.',
      'Refuel at Port Meridian for 10cr. Scoop fuel at Hollow Choir.',
      '',
      'Press H to keep flying.',
    ];
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 230 + i * 28);
    });
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 54px monospace';
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.fillStyle = '#e8eef7';
    ctx.font = '16px monospace';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 300 + i * 26);
    });
    ctx.textAlign = 'left';
  }

  return {
    draw(world, screen, best, ui) {
      const time = world.time;
      const cam = cameraFor(world.ship);
      const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
      gradient.addColorStop(0, '#050914');
      gradient.addColorStop(0.6, '#0a1024');
      gradient.addColorStop(1, '#120a24');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.drawImage(nebula, -cam.x * 0.02, -cam.y * 0.02);

      // Stars with parallax.
      for (const star of stars) {
        const parallax = 0.25 + star.layer * 0.25;
        let sx = (star.x - cam.x * parallax) % (VIEW.width + 40);
        if (sx < -20) sx += VIEW.width + 40;
        let sy = (star.y - cam.y * parallax) % (VIEW.height + 40);
        if (sy < -20) sy += VIEW.height + 40;
        const alpha = 0.45 + 0.4 * Math.sin(time * 1.5 + star.twinkle);
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.fillRect(sx, sy, star.size, star.size);
      }

      // Target line from the ship to its objective.
      const target = world.sites.find((s) => s.id === world.targetId) ?? null;
      if (target && screen === SCREEN_PLAY) {
        ctx.strokeStyle = 'rgba(127, 212, 255, 0.4)';
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(world.ship.x - cam.x, world.ship.y - cam.y);
        ctx.lineTo(target.x - cam.x, target.y - cam.y);
        ctx.stroke();
        ctx.setLineDash([]);
        // When the objective is off-screen, an arrow at the edge points at it.
        const tx = target.x - cam.x;
        const ty = target.y - cam.y;
        if (tx < 0 || tx > VIEW.width || ty < 30 || ty > VIEW.height) {
          const cx = Math.max(24, Math.min(VIEW.width - 24, tx));
          const cy = Math.max(54, Math.min(VIEW.height - 24, ty));
          const angle = Math.atan2(ty - (world.ship.y - cam.y), tx - (world.ship.x - cam.x));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.fillStyle = '#7fd4ff';
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-8, -9);
          ctx.lineTo(-8, 9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7fd4ff';
          ctx.fillText(target.name, cx, cy + 26);
          ctx.textAlign = 'left';
        }
      }

      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      for (const site of world.sites) {
        if (site.revealed) drawPlanet(site, cam, time);
      }
      // A pulsing ring marks the objective, so the eye finds it at a glance.
      if (target && screen === SCREEN_PLAY) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        ctx.strokeStyle = `rgba(127, 212, 255, ${0.45 + 0.35 * pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.radius + 14 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Supply caches: glowing cargo pods, worth a detour.
      for (const cache of world.caches) {
        if (cache.taken) continue;
        const bob = Math.sin(time * 2 + cache.x) * 4;
        ctx.save();
        ctx.translate(cache.x, cache.y + bob);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = 'rgba(255, 212, 121, 0.25)';
        ctx.fillRect(-14, -14, 28, 28);
        ctx.fillStyle = '#ffd479';
        ctx.fillRect(-9, -9, 18, 18);
        ctx.fillStyle = '#7a5a1a';
        ctx.fillRect(-3, -9, 6, 18);
        ctx.restore();
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd479';
        ctx.fillText('SUPPLY CACHE', cache.x, cache.y + bob + 30);
        ctx.textAlign = 'left';
      }
      // Asteroids.
      for (const rock of world.asteroids) {
        ctx.save();
        ctx.translate(rock.x, rock.y);
        ctx.rotate(rock.angle);
        ctx.fillStyle = '#8a7f74';
        ctx.beginPath();
        for (let i = 0; i < rock.verts.length; i += 1) {
          const a = (i / rock.verts.length) * Math.PI * 2;
          const r = rock.r * rock.verts[i];
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(-rock.r * 0.2, -rock.r * 0.2, rock.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Scan pulses.
      for (const pulse of world.pulses) {
        ctx.strokeStyle = `rgba(127, 212, 255, ${Math.max(0, 1 - pulse.r / pulse.maxR)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, pulse.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Particles.
      for (const p of world.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      drawShip(world.ship, ui.thrusting, time);
      ctx.restore();

      // Survey / refuel progress ring around the ship.
      const progress = world.survey ?? world.refuel;
      if (progress) {
        const sx = world.ship.x - cam.x;
        const sy = world.ship.y - cam.y;
        const total = world.survey ? 3 : 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(sx, sy, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd479';
        ctx.beginPath();
        ctx.arc(sx, sy, 30, -Math.PI / 2, -Math.PI / 2 + (progress.progress / total) * Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(world.survey ? 'SURVEYING…' : 'REFUELLING…', sx, sy - 40);
        ctx.textAlign = 'left';
      }

      drawHud(world, time);
      drawLog(world);
      drawMinimap(world);
      if (ui.help && screen === SCREEN_PLAY) drawHelp();

      // Dock hint.
      if (ui.dockHint && screen === SCREEN_PLAY) {
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd479';
        ctx.fillText(ui.dockHint, VIEW.width / 2, VIEW.height - 150);
        ctx.textAlign = 'left';
      }
      if (world.dockMessageTime > 0) {
        ctx.font = '13px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(world.dockMessage, VIEW.width / 2, VIEW.height - 128);
        ctx.textAlign = 'left';
      }

      if (screen === SCREEN_TITLE) {
        const roster = world.sites.filter((s) => s.kind !== 'base' && s.id !== 'anomaly');
        const rosterLine = (list) => list.map((s) => `· ${s.name} ${s.data}`).join('   ');
        overlay('AURORA DRIFT', [
          'Survey the Veil Reach — 10 sites, 12 sols, one ship.',
          '',
          rosterLine(roster.slice(0, 5)),
          rosterLine(roster.slice(5)),
          'Derelict K-9 or Vesper Ruin hides a hidden signal — the Veil Anomaly.',
          '',
          'WASD / arrows — thrust    SHIFT — boost burn    E — scan',
          'F — hold to survey / refuel    Click a planet to retarget',
          'P — pause    M — mute    H — help    Fly through supply caches for fuel + credits',
          '',
          `Best score: ${best}`,
          '',
          'Press ENTER or click to launch',
        ], '#7fd4ff');
      } else if (screen === SCREEN_PAUSED) {
        overlay('PAUSED', [
          'WASD / arrows — thrust    SHIFT — boost    E — scan    F — survey / refuel',
          'Click a planet to retarget    M — mute    R — restart',
          '',
          'Press P to keep flying.',
        ], '#c9d6e8');
      } else if (screen === SCREEN_OVER) {
        overlay('MISSION OVER', [
          world.reason,
          '',
          `Sites surveyed: ${world.surveyedCount} / 10     Data: ${world.data}     Credits: ${world.credits}`,
          `Final score: ${world.data + world.credits * 2 + Math.round(world.ship.hull)}`,
          '',
          'Press R to fly again',
        ], '#ff8a7a');
      } else if (screen === SCREEN_COMPLETE) {
        const surveyed = world.sites.filter((s) => s.surveyed).map((s) => s.name).join(' · ');
        overlay('SECTOR CHARTED', [
          'All 10 sites surveyed. The Veil Reach is yours, Captain.',
          surveyed,
          '',
          `Data: ${world.data}     Credits: ${world.credits}     Hull: ${Math.round(world.ship.hull)}`,
          `Final score: ${world.data + world.credits * 2 + Math.round(world.ship.hull)}`,
          '',
          'Press R to fly again',
        ], '#7ddc6a');
      }
    },
    cameraFor,
  };
}
