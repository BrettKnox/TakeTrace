const assert = require("node:assert/strict");
const { fixture, locate, rate } = require("./match.js");

let hits = 0,
  offGrid = 0,
  wins = 0;
for (let seed = 1; seed <= 12; seed++) {
  const { query, recording, target, decoy } = fixture(seed);
  const { scores, picks } = locate(query, recording);
  wins += Number(scores[target * 10] > scores[decoy * 10]);
  hits += Number(picks[0].frame === target * 10);
  const shift = 891;
  const shifted = locate(query, recording.slice(shift));
  offGrid += Number(
    Math.abs(shifted.picks[0].frame / 10 - (target - shift / rate)) < 0.1,
  );
  assert(scores.every((s) => Number.isFinite(s) && Math.abs(s) <= 1.000001));
  assert(
    picks.every((p, i) =>
      picks.slice(0, i).every((prev) => Math.abs(p.frame - prev.frame) >= 100),
    ),
  );
}
console.log({ wins, hits, offGrid });
assert.deepEqual([wins, hits, offGrid], [12, 12, 12]);
const { query } = fixture();
assert.throws(() => locate(new Float32Array(rate), query), /audible/);
assert.throws(() => locate(query, query.slice(1)), /long/);
assert.equal(locate(query, query).picks.length, 1);
console.log(
  "Synthetic noise only. No music, codec or artist classification tests.",
);
