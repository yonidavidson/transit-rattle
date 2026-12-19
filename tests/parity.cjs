const { curve, mask, scan } = require("../docs/core.js"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const api = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync("docs/transit.wasm")))
  .exports;
const grids = require("../docs/data/grids.json");
let t, y, r;
for (const [key, g] of Object.entries(grids)) {
  if (key === "k69c") [t, y] = mask(api, t, y, r.fit);
  else [t, y] = curve(fs.readFileSync("docs/data/" + key + ".csv", "utf8"));
  r = scan(api, t, y, g);
  let input = [g.lo, g.hi, g.trials, g.bins, 1, ...g.durations].join(" ") + "\n";
  for (let k = 0; k < t.length; k++) input += t[k] + "," + y[k] + "\n";
  const p = spawnSync(process.env.TRANSIT_BIN || "build/transit", [], {
    input,
    encoding: "utf8",
    maxBuffer: 16e6,
  });
  assert.equal(p.status, 0, p.stderr);
  const native = p.stdout
    .trim()
    .split("\n")
    .slice(1)
    .flatMap((l) => l.split(",").map(Number));
  assert.equal(native.length, r.rows.length);
  assert.equal(+p.stderr.trim().split(/\s+/)[0], r.winner);
  let max = 0;
  native.forEach((n, i) => {
    const err = Math.abs(n - r.rows[i]);
    max = Math.max(err, max);
    assert.ok(
      err < 1e-8,
      key + " row " + Math.floor(i / 6) + " col " + (i % 6) + ": " + n + " vs " + r.rows[i],
    );
  });
  console.log(key, t.length, g.trials, "best", r.fit[0], "max abs error", max);
  if (process.env.FILM)
    fs.writeFileSync(
      "build/" + key + ".json",
      JSON.stringify({
        scores: native.filter((v, i) => i % 6 === 4),
        fit: native.slice(r.winner * 6, r.winner * 6 + 6),
        t: Array.from(t),
        y: Array.from(y),
      }),
    );
}
