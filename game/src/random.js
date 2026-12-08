// A small seeded generator (mulberry32) so a ?seed=N match always plays the
// same way: screenshots and replays are reproducible, and the autopilot in
// shots.js can stage a scene deterministically.
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) { return min + next() * (max - min); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
  };
}
