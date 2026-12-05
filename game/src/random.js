// Seeded random numbers, so a screenshot seed always builds the same sector.
// Mulberry32: small, fast, deterministic across browsers.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a next() function. */
export function randomInt(next, min, max) {
  return min + Math.floor(next() * (max - min + 1));
}

/** Pick one element of an array. */
export function randomPick(next, items) {
  return items[Math.floor(next() * items.length)];
}
