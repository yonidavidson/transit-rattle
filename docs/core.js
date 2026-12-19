"use strict";
function curve(csv) {
  const data = csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(",").map(Number));
  return [Float64Array.from(data, (r) => r[0]), Float64Array.from(data, (r) => r[1])];
}
function inject(y, sigma) {
  // Deterministic normal deviates, common across noise levels.
  let seed = 97123;
  const u = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 1) / 4294967297;
  return y.map((v) => v + sigma * Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()));
}
function mask(api, t, y, row) {
  const keep = [];
  for (let i = 0; i < t.length; i++) if (!api.exclude(t[i], row[0], row[1], row[2])) keep.push(i);
  return [Float64Array.from(keep, (i) => t[i]), Float64Array.from(keep, (i) => y[i])];
}
function scan(api, t, y, g, progress = () => {}) {
  const { lo, hi, trials, bins, durations } = g;
  if (!api.prepare(t.length, durations.length, trials)) throw Error("Unsupported input size");
  [t, y, durations].forEach((v, i) =>
    new Float64Array(api.memory.buffer, api.buffer(i), v.length).set(v),
  );
  const start = performance.now();
  const chunk = Math.max(20, Math.floor(3500000 / (t.length + bins * durations.length)));
  for (let a = 0; a < trials; a += chunk) {
    const b = Math.min(a + chunk, trials);
    if (!api.compute(lo, hi, bins, a, b)) throw Error("Invalid light curve or period grid");
    progress(b, trials);
  }
  const winner = api.winner(),
    ms = performance.now() - start;
  const rows = new Float64Array(api.memory.buffer, api.buffer(3), 6 * trials).slice();
  return { winner, rows, fit: rows.slice(6 * winner, 6 * winner + 6), ms };
}
if (typeof module === "object") module.exports = { curve, inject, mask, scan };
