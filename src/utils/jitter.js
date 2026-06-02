// Deterministic pseudo-random jitter based on project id.
// Uses a mixing hash (fmix32 style) that avalanches all bits,
// so sequential integer IDs scatter naturally rather than forming a grid.

function mix32(n) {
  // Murmurhash3 finalizer — strong bit avalanche
  // Each step uses >>> 0 to keep the value as an unsigned 32-bit integer,
  // because Math.imul returns a signed int and JS bitwise ops can go negative.
  let h = n >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h = (h ^ (h >>> 13)) >>> 0
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  return h
}

function hashTwo(id) {
  // Produce two independent 32-bit values from an id string
  let seed = 0
  const s = String(id)
  for (let i = 0; i < s.length; i++) {
    seed = Math.imul(seed ^ s.charCodeAt(i), 0x9e3779b9) >>> 0
  }
  const h1 = mix32(seed)
  const h2 = mix32(seed ^ 0xdeadbeef)
  return [h1, h2]
}

// Returns a circular scatter within maxDegrees radius.
// Using polar coords ensures natural round clusters rather than a square grid.
export function jitter(id, maxDegrees = 0.8) {
  const [h1, h2] = hashTwo(id)

  // Map h1 → angle [0, 2π), h2 → radius [0, maxDegrees]
  // Use sqrt of the radius fraction so dots fill the circle uniformly
  const angle = (h1 / 0xffffffff) * 2 * Math.PI
  const r = Math.sqrt(h2 / 0xffffffff) * maxDegrees

  return {
    lat: Math.sin(angle) * r,
    lng: Math.cos(angle) * r,
  }
}
