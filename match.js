"use strict";
const rate = 24000,
  hop = 2400;

// Haar detail energies from short to long time scales, then log-center
// each frame so a constant gain change cancels out.
function fingerprint(samples) {
  const scratch = new Float32Array(2048);
  const frames = [];
  for (let start = 0; start + hop <= samples.length; start += hop) {
    scratch.set(samples.subarray(start, start + scratch.length));
    let bands = [],
      power = 0;
    for (let n = scratch.length; n >= 16; n /= 2) {
      let e = 0;
      for (let i = 0; i < n; i += 2) {
        const a = scratch[i],
          b = scratch[i + 1];
        e += (a - b) ** 2;
        scratch[i / 2] = (a + b) / 2;
      }
      power += e / n;
      bands.push(Math.log(1e-12 + e / n));
    }
    const mean = bands.reduce((a, b) => a + b) / bands.length;
    const norm = Math.hypot(...bands.map((x) => x - mean));
    frames.push(
      power < 1e-9 || norm < 0.001
        ? bands.map(() => 0)
        : bands.map((x) => (x - mean) / norm),
    );
  }
  return frames;
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function locate(query, recording) {
  const q = fingerprint(query),
    r = fingerprint(recording);
  const active = q.filter((v) => dot(v, v) > 0.5).length;
  if (active < 5)
    throw Error("Choose a clip with at least half a second of audible detail.");
  if (recording.length < query.length)
    throw Error("The recording must be at least as long as the clip.");
  const scores = [];
  for (let i = 0; i * hop + query.length <= recording.length; i++) {
    let total = 0;
    for (let j = 0; j < q.length; j++) total += dot(q[j], r[i + j]);
    scores.push(total / active);
  }
  const picks = [];
  for (const [i, score] of Array.from(scores.entries()).sort(
    (a, b) => b[1] - a[1],
  )) {
    if (picks.every((p) => Math.abs(p.frame - i) >= q.length))
      picks.push({ frame: i, score });
    if (picks.length === 3) break;
  }
  return { scores, picks };
}

// Filtered noise with irregular pulses. No recordings or music required.
function fixture(seed = 7) {
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  function texture(seconds) {
    const a = new Float32Array(rate * seconds);
    let low = 0,
      prev = 0,
      alpha,
      high,
      amp;
    for (let i = 0; i < a.length; i++) {
      if (i % 6000 === 0) {
        alpha = Math.pow(10, noise() - 1);
        high = noise() > 0.3;
        amp = 0.35 + noise() * 0.23;
      }
      const x = noise();
      low += alpha * (x - low);
      a[i] =
        amp *
        (high ? (x - prev) / 2 : low / Math.sqrt(alpha)) *
        Math.sin((Math.PI * (i % 6000)) / 6000) ** 2;
      prev = x;
    }
    return a;
  }
  const query = texture(10),
    recording = texture(48);
  const target = noise() > 0 ? 5 : 30;
  const decoy = 35 - target;
  for (let i = 0; i < query.length; i++) {
    recording[target * rate + i] = 0.6 * query[i] + 0.025 * noise();
    recording[decoy * rate + i] = query[(i + 5 * rate) % query.length];
  }
  return { query, recording, target, decoy };
}
if (typeof module !== "undefined")
  module.exports = { rate, fixture, locate, fingerprint, dot };
