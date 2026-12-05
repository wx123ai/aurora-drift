// Every number and name that defines the sector and the ship's rules.
// One file, one job: tuning the game means editing this file only.

// World and view
export const WORLD = { width: 2600, height: 1800 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const MISSION_SECONDS = 360; // 12 sols, 30 seconds a sol
export const SOL_SECONDS = 30;

// Ship
export const SHIP = {
  radius: 14,
  thrust: 260, // acceleration, px/s^2
  maxSpeed: 250,
  drag: 0.35, // per second, gentle drift
  thrustFuel: 1.4, // fuel per second at full thrust
  scanFuel: 3,
  surveyFuel: 2,
  startFuel: 100,
  startHull: 100,
  startCredits: 40,
};

// Survey and economy
export const SURVEY_SECONDS = 3;
export const REFUEL_SECONDS = 2;
export const REFUEL_COST = 10;
export const SCAN_RANGE = 520;

// Asteroids
export const ASTEROID_COUNT = 26;
export const ASTEROID_DAMAGE = 8;

// Boost: hold Shift for a hard burn — 1.6x thrust at 2.2x fuel.
export const BOOST_MULT = 1.6;
export const BOOST_FUEL_MULT = 2.2;
export const BOOST_MAX_SPEED = 330;

// Supply caches: drifting cargo pods a captain can fly through.
// Each one is a small route decision of its own.
export const CACHE_COUNT = 3;
export const CACHE_FUEL = 20;
export const CACHE_CREDITS = 10;
export const CACHE_RADIUS = 34;

// Sites worth reaching. The anomaly starts hidden: surveying the derelict
// station reveals it, so one discovery changes the next move.
export const SITES = [
  { id: 'meridian', name: 'Port Meridian', kind: 'base', color: '#7fd4ff', radius: 46, data: 0, credits: 0, blurb: 'Home port. Dock to refuel for 10cr.' },
  { id: 'ember', name: 'Emberfall', kind: 'lava', color: '#ff7a3c', radius: 52, data: 120, credits: 25, blurb: 'Lava rivers under a cracked crust. Heat-shielded cores recovered.' },
  { id: 'tide', name: 'Tideglass', kind: 'ocean', color: '#3fb7ff', radius: 58, data: 140, credits: 30, blurb: 'A world ocean under thin ice. Bioluminescent tides mapped.' },
  { id: 'hollow', name: 'Hollow Choir', kind: 'gas', color: '#e8b45a', radius: 78, data: 110, credits: 20, blurb: 'Gas giant. Scoop fuel here — and listen to the singing storms.' },
  { id: 'crystal', name: 'Crystal Reach', kind: 'crystal', color: '#c98cff', radius: 48, data: 160, credits: 35, blurb: 'Singing crystal spires. Resonance samples worth a fortune.' },
  { id: 'derelict', name: 'Derelict K-9', kind: 'station', color: '#9aa7b5', radius: 40, data: 180, credits: 40, blurb: 'A dead station, crew gone. Its star charts point somewhere new…' },
  { id: 'fungal', name: 'Mycorrh Reach', kind: 'jungle', color: '#7ddc6a', radius: 54, data: 150, credits: 30, blurb: 'Spore forests that glow at dusk. Spores catalogued, samples sealed.' },
  { id: 'ruin', name: 'Vesper Ruin', kind: 'ruin', color: '#ff5d7a', radius: 50, data: 200, credits: 45, blurb: 'A fallen colony, overgrown. Its archive names the Veil Anomaly.' },
  { id: 'glacier', name: "Glacier's End", kind: 'ice', color: '#bfe9ff', radius: 50, data: 130, credits: 28, blurb: 'A frozen world at the edge of the Reach. Ice cores hide old water.' },
  { id: 'dune', name: 'Dune of Echoes', kind: 'desert', color: '#e8c98a', radius: 52, data: 170, credits: 38, blurb: 'Singing dunes under twin suns. The echoes answer back.' },
  { id: 'anomaly', name: 'Veil Anomaly', kind: 'anomaly', color: '#5ff2d6', radius: 44, data: 400, credits: 90, blurb: 'It should not exist. It sings in prime numbers. Surveyed — history made.' },
];

// Fixed layout (seeded jitter is applied in world.js, so the map is stable
// enough to learn and different enough to explore).
export const SITE_SPOTS = {
  meridian: [300, 900],
  ember: [760, 420],
  tide: [1250, 760],
  hollow: [1980, 420],
  crystal: [2250, 1050],
  derelict: [900, 1450],
  fungal: [1550, 1400],
  ruin: [2150, 1550],
  glacier: [420, 180],
  dune: [1850, 900],
  anomaly: [1300, 240],
};

export const BEST_KEY = 'aurora-drift-best';
export const EVENT_SURVEY = 1;
export const EVENT_SCAN = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_REFUEL = 16;
export const EVENT_REVEAL = 32;
export const EVENT_CACHE = 64;
