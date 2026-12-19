// Render the film from the same native periodograms checked in tests/parity.cjs.
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas"),
  fs = require("fs"),
  { once } = require("events");
const F = require("./script.json"),
  T = require("../build/timing.json"),
  b = require("../build/k69.json"),
  c = require("../build/k69c.json");
const W = 1920,
  H = 1080,
  cn = createCanvas(W, H),
  q = cn.getContext("2d");
for (const [file, name] of [
  ["DMMono-Regular", "Data"],
  ["DMSans", "Body"],
  ["InstrumentSerif-Regular", "Title"],
  ["InstrumentSerif-Italic", "Ital"],
])
  GlobalFonts.registerFromPath("docs/fonts/" + file + ".ttf", name);
const orange = "#ffa454",
  ice = "#9addf0",
  fg = "#fff5dd",
  soft = "#a7b7ca",
  black = "#070c14";
const clamp = (x) => Math.min(1, Math.max(x, 0)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const text = (s, x, y, size, font = "Body", color = fg, align = "left") => {
  q.fillStyle = color;
  q.textAlign = align;
  q.font = size + "px " + font;
  q.fillText(s, x, y);
};
function line(x, y, u, v, col = soft, w = 2) {
  q.strokeStyle = col;
  q.lineWidth = w;
  q.beginPath();
  q.moveTo(x, y);
  q.lineTo(u, v);
  q.stroke();
}
function dot(x, y, r, col) {
  q.fillStyle = col;
  q.beginPath();
  q.arc(x, y, r, 0, Math.PI * 2);
  q.fill();
}
function path(arr, col, w = 3) {
  q.strokeStyle = col;
  q.lineWidth = w;
  q.beginPath();
  arr.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
  q.stroke();
}
const sky = createCanvas(W, H),
  s = sky.getContext("2d");
s.fillStyle = black;
s.fillRect(0, 0, W, H);
let seed = 1337;
function rand() {
  return (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
}
for (let i = 0; i < 800; i++) {
  s.fillStyle = "rgba(197,219,250," + rand() * 0.5 + ")";
  s.fillRect(rand() * W, rand() * H, rand() * 2.7, rand() * 2.7);
}
let sun;
function stellar(x, y, r, pos, sz) {
  q.drawImage(sun, x - r / 0.66, y - r / 0.66, r / 0.33, r / 0.33);
  const px = x + pos * r,
    py = y - 0.2 * r;
  dot(px, py, r * sz + 2, "#ffc688");
  dot(px, py, r * sz, black);
}
const noise = require("../build/noise.json"),
  report = require("../validation/benchmark.json"),
  data = [b, c, require("../build/hat7.json")],
  L = 124,
  R = W - L,
  span = R - L,
  mid = W / 2,
  tau = 2 * Math.PI,
  red = "#ffa28f",
  green = "#94ebc3",
  ghost = "#2d4152";
const number = (n) => n.toLocaleString("en-US");
const enter = (time, start, length = 0.55) => smooth((time - start) / length);
const between = (a, b, p) => a + (b - a) * p;
function fade(alpha, draw) {
  if (alpha <= 0) return;
  q.save();
  q.globalAlpha *= clamp(alpha);
  draw();
  q.restore();
}
function rect(x, y, w, h, fill, r = 0) {
  q.beginPath();
  q.roundRect(x, y, w, h, r);
  q.fillStyle = fill;
  q.fill();
}
function label(str, x, y, color = ice, align = "left", sz = 32) {
  text(str, x, y, sz, "Data", color, align);
}
function arc(x, y, r, a, z, col, width) {
  q.beginPath();
  q.arc(x, y, r, a, z);
  q.strokeStyle = col;
  q.lineWidth = width;
  q.stroke();
}
function clip(x, y, w, h, draw) {
  q.save();
  q.beginPath();
  q.rect(x, y, w, h);
  q.clip();
  draw();
  q.restore();
}
function tip(x, y, dx, dy, color) {
  q.save();
  q.translate(x, y);
  q.rotate(Math.atan2(dy, dx));
  path(
    [
      [-21, -13],
      [0, 0],
      [-21, 13],
    ],
    color,
    5,
  );
  q.restore();
}
const curve = (f, n = 600) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
function transit(t) {
  const pass = t % 4.96;
  const pos = 1.97 * Math.sin((clamp(pass / 4.96) - 0.5) * 2.52);
  const X = (u) => mid + u * 439;
  const flux = (u) =>
    650 +
    116 *
      clamp((1.12 - Math.hypot(u, 0.2)) / 0.25) *
      (0.53 + 0.47 * Math.sqrt(Math.max(0, 0.96 - u * u)));
  fade(1 - enter(t, 4.74, 0.21) + enter(t, 4.96, 0.21), () => stellar(mid, 419, 165, pos, 0.157));
  label("BRIGHTNESS", L, 599, soft);
  label("SIZE EXAGGERATED", R, 599, soft, "right", 27);
  path(
    curve((f) => {
      const u = (f - 0.5) * 3.8;
      return [X(u), flux(u)];
    }),
    "#445665",
    4,
  );
  function draw(u) {
    path(
      curve((f) => {
        let v = between(-1.9, u, f);
        return [X(v), flux(v)];
      }),
      ice,
      7,
    );
    line(X(u), 623, X(u), flux(u), orange, 3);
    dot(X(u), flux(u), 12, orange);
  }
  fade(1 - enter(t, 4.74, 0.21) + enter(t, 4.96, 0.21), () => draw(pos));
  fade(enter(t, 3.11) * (1 - enter(t, 5.25)), () =>
    text("Transit", mid, 704, 59, "Ital", orange, "center"),
  );
}
function light(t) {
  label(number(b.t.length) + " READINGS", L, 328);
  label("KEPLER-69", R, 328, soft, "right");
  const f = enter(t, 0, 4.4),
    w = f * span;
  const X = (j) => L + (span * (b.t[j] - b.t[0])) / (b.t.at(-1) - b.t[0]);
  q.fillStyle = "#a6e5fc5e";
  for (let j = 0; j < b.t.length; j++) {
    const x = X(j),
      y = 540 - b.y[j] * 0.173;
    if (x > L + w) break;
    if (y > 369 && y < 727) q.fillRect(x, y, 3.1, 3.1);
  }
  if (f < 1) line(L + w, 370, L + w, 731, orange, 3);
  line(L, 741, R, 741, ghost, 2);
  label("2009", L, 797, fg);
  label("2013", R, 797, fg, "right");
  fade(enter(t, 4), () => label("TIME", mid, 797, soft, "center"));
}
const dip = (u) => clamp((0.06 - Math.abs(u)) / 0.014);
function stack(t, a) {
  const cut = enter(t, 1.55, 2.05),
    align = enter(t, a[2] - 0.42, 1.78);
  label(
    align > 0.88
      ? "DIPS ALIGNED"
      : cut < 0.98
        ? "CUT THE TIMELINE"
        : align > 0.06
          ? "ADJUSTING THE PERIOD"
          : "TRIAL PERIOD TOO SHORT",
    L,
    327,
    orange,
  );
  label("ILLUSTRATION", R, 327, soft, "right", 27);
  for (let j = 0; j < 6; j++) {
    const y = between(509, 373 + j * 73, cut),
      center = 0.5 + (j - 2.5) * 0.101 * (1 - align);
    const x0 = between(L + (j * span) / 6, L, cut),
      w = between(span / 6, span, cut);
    fade(0.3 + 0.7 * enter(t, j * 0.18, 0.45), () => {
      path(
        curve(
          (f) => [
            x0 + f * w,
            y +
              (36 + 55 * (1 - cut)) * dip(f - center) +
              4 * Math.sin(f * 389 + j * 22) +
              3 * Math.sin(f * 258 + j * 6),
          ],
          350,
        ),
        ice,
        3.5,
      );
      if (cut < 0.99 && j > 0) line(x0, 424, x0, 684, orange, 2);
    });
  }
  fade(align, () => {
    rect(mid - 105, 354, 210, 450, "#ffa45428", 8);
    for (const sign of [-1, 1]) line(mid + sign * 105, 354, mid + sign * 105, 804, orange, 3);
  });
}
function seam(t, a) {
  const split = enter(t, a[1] + 0.15, 1.65),
    join = enter(t, a[3], 1.85);
  label(
    split < 0.99
      ? "CUT AT THE TRANSIT CENTER"
      : join < 0.99
        ? "THE TWO ENDS OF ONE ORBIT"
        : "ONE CONTINUOUS TRANSIT",
    L,
    338,
    orange,
  );
  label("ILLUSTRATION", R, 338, soft, "right", 27);
  // Follow the *same* two halves as the origin of a periodic curve moves.
  const center = 0.5 + 0.5 * split - 0.5 * join,
    extent = span * 0.118,
    x = L + span * center;
  clip(L, 365, span, 445, () => {
    for (let d of [-1, 0, 1]) {
      const offset = x + d * span;
      rect(offset - extent, 415, extent * 2, 338, "#ffa45425", 6);
      line(offset, 393, offset, 781, orange, 3);
      for (let sign of [-1, 1])
        line(offset + sign * extent, 415, offset + sign * extent, 753, "#c07b45", 2);
    }
    const points = curve((f) => {
      let dist = f - center;
      dist -= Math.round(dist);
      return [
        L + span * f,
        472 + 197 * dip(dist * 0.51) + 5 * Math.sin(f * 450) + 3 * Math.cos(f * 178),
      ];
    }, 1050);
    path(points, ice, 5);
  });
  const v = enter(t, 3.2) * (1 - enter(t, 5.4));
  fade(v, () => {
    for (let sign of [-1, 1]) {
      const z = mid + sign * (span / 2 - 100);
      dot(z, 669, 10, orange);
      line(z, 689, z, 755, orange, 3);
    }
  });
}
function bins(t, a) {
  const x = 461,
    y = 523,
    r = 211;
  const advance = enter(t, 0.39, 3.92),
    wrap = enter(t, a[1] + 0.53, 1.45),
    bad = enter(t, a[2], 1.04);
  const theta = (j) => -Math.PI / 2 + ((j + 0.5) * tau) / 8;
  const idx = 7 * advance + wrap + bad;
  for (let j = 0; j < 8; j++) {
    const u = theta(j),
      sensitive = j === 0 || j === 7;
    arc(x, y, r, u - 0.37, u + 0.37, sensitive ? "#7d492e" : "#1d394c", 85);
    arc(x, y, r + 48, u - 0.37, u + 0.37, sensitive ? orange : "#578095", 3);
    text(String(j), x + r * Math.cos(u), y + r * Math.sin(u) + 18, 52, "Data", fg, "center");
  }
  label("ORBIT", x, y + 12, soft, "center", 36);
  dot(x + 145 * Math.cos(theta(idx)), y + 145 * Math.sin(theta(idx)), 13, bad > 0.9 ? red : orange);
  if (wrap > 0) arc(x, y, r + 59, theta(7), theta(7 + wrap), green, 7);
  if (bad > 0) arc(x, y, r + 74, theta(7), theta(7 + 2 * bad), red, 6);
  const dx = 906;
  label("EXAMPLE   /   8 SLOTS", dx, 363, soft);
  text("One dip spans slots 7 and 0.", dx, 446, 63, "Title", fg);
  function row(y, target, color, description) {
    label("7", dx, y, color, "left", 60);
    line(dx + 73, y - 20, dx + 165, y - 20, color, 5);
    tip(dx + 165, y - 20, 1, 0, color);
    label(target, dx + 196, y, color, "left", 60);
    text(description, dx + 301, y - 2, 48, "Body", color);
  }
  fade(enter(t, a[1]), () => row(593, "0", green, "Both halves"));
  fade(enter(t, a[2]), () => row(726, "1", red, "Skips slot 0"));
}
const source = fs.readFileSync("engine/src/bls.rt", "utf8").split("fn next_bin")[1].split("\n");
const rule = source.find((l) => l.includes("bins ≤ index")).trim();
function contract(t, a) {
  const show = enter(t, 0.38, 0.86),
    pass = enter(t, a[2] - 0.2),
    fail = enter(t, a[3] + 0.04);
  label("engine/src/bls.rt    /    next_bin", L, 331, soft);
  rect(L, 375, span, 128, "#10212d", 14);
  fade(show, () => {
    // DM Mono lacks the implication and equivalence glyphs in the source.
    // Draw each one explicitly so the code renders identically on every host.
    const stride = 33;
    let dx = L + 44;
    for (const ch of rule) {
      if (ch === "→") {
        line(dx - 4, 438, dx + 36, 438, ice, 3.5);
        path(
          [
            [dx + 21, 426],
            [dx + 36, 438],
            [dx + 21, 450],
          ],
          ice,
          3.5,
        );
      } else if (ch === "≡") {
        for (let j = -1; j <= 1; j++) line(dx + 1, 439 + j * 10, dx + 31, 439 + j * 10, ice, 3.5);
      } else {
        label(ch, dx, 458, ice, "left", 55);
      }
      dx += stride;
    }
  });
  fade(enter(t, 2.4), () => text("After the last slot, return to zero.", L, 593, 66, "Title"));
  function change(x, v, txt, color, p) {
    fade(p, () => {
      line(x, 652, x + 749, 652, color, 3);
      label("7", x, 746, color, "left", 50);
      line(x + 57, 728, x + 137, 728, color, 4);
      tip(x + 137, 728, 1, 0, color);
      label(v, x + 165, 746, color, "left", 50);
      text(txt, x + 254, 744, 49, "Body", color);
    });
  }
  change(L, "0", "Proof passed", green, pass);
  change(1009, "1", "Proof failed", red, fail);
}
function periodogram(d, p, top = 398, bottom = 730) {
  const [lo, hi] = d === b ? [8, 18] : d === c ? [200, 270] : [2, 5];
  const peak = d.fit[4],
    best = d.scores.indexOf(peak),
    n = d.scores.length - 1;
  const X = (k) => L + (span * k) / n,
    Y = (s) => bottom - ((bottom - top) * s) / peak;
  const last = Math.floor(n * p);
  for (let k = 0; k < 4; k++)
    line(L, bottom - ((bottom - top) * k) / 4, R, bottom - ((bottom - top) * k) / 4, ghost, 2);
  if (last > 0)
    path(
      curve((f) => {
        const k = Math.round(last * f);
        return [X(k), Y(d.scores[k])];
      }, last),
      ice,
      d === noise ? 2.9 : 2.25,
    );
  if (p < 1) line(X(last), top, X(last), bottom, orange, 3);
  if (last >= best) {
    dot(X(best), top, 13, orange);
    text(d.fit[0].toFixed(d === c ? 2 : 3) + " days", X(best) + 33, top + 12, 69, "Title", orange);
  }
  label(lo + " d", L, 792, fg);
  label("TRIAL PERIOD", mid, 792, soft, "center");
  label(hi + " d", R, 792, fg, "right");
}
function box(t, a) {
  const k = enter(t, 1.38, 3.05),
    x = L + span * (0.11 + 0.39 * k);
  label("BOX LEAST SQUARES", L, 334, orange);
  label("ILLUSTRATION", R, 334, soft, "right", 28);
  rect(x - 100, 390, 200, 342, "#ffa45426");
  for (let j = 0; j < 4; j++)
    path(
      curve((f) => [
        L + span * f,
        413 +
          82 * j +
          49 * dip(f - 0.5) +
          6 * Math.sin(f * 628 + j * 13) +
          2 * Math.cos(f * 1100 + j * 7),
      ]),
      ice,
      3,
    );
  for (const z of [x - 100, x + 100]) line(z, 390, z, 732, orange, 4);
  fade(enter(k, 0.78, 0.19), () => label("DIMMER INSIDE THE BOX", mid, 804, orange, "center"));
}
function search(t, a) {
  const scan = enter(t, a[2] - 1.47, 0.69);
  fade(1 - scan, () => box(t, a));
  fade(scan, () => {
    label(number(b.scores.length) + " PERIODS    /    BOX SCORE", L, 313);
    periodogram(b, enter(t, a[2] - 1.14, 3.32));
  });
}
function foldedLayer(d) {
  const [period, epoch, width, depth] = d.fit;
  const layer = createCanvas(W, H),
    ctx = layer.getContext("2d");
  const sums = new Float64Array(60),
    counts = new Uint32Array(60);
  const cut = (span * 0.8) / 6;
  const center = d === b ? 473 : 486;
  for (let j = 0; j < d.t.length; j++) {
    const phase = (d.t[j] - epoch) / period,
      dx = ((phase - Math.round(phase)) * period) / (width * 6);
    if (Math.abs(dx) >= 0.5) continue;
    const x = mid + span * dx,
      y = center - (174 * d.y[j]) / depth,
      slot = Math.floor((0.5 + dx) * 60);
    sums[slot] += y;
    counts[slot]++;
    if (y < 364 || y > 756) continue;
    ctx.fillStyle = Math.abs(x - mid) < cut && d === b ? "#ffc08485" : "#9addf05c";
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  const trace = [];
  for (let k = 0; k < 60; k++)
    if (counts[k]) trace.push([L + (span * (k + 0.5)) / 60, sums[k] / counts[k]]);
  return { layer, trace, cut };
}
const layers = new Map([b, c].map((d) => [d, foldedLayer(d)]));
function folded(d, progress, hide) {
  const { layer, trace, cut } = layers.get(d);
  const caption =
    hide < 0.5
      ? Math.round(d.fit[3]) + " PPM    /    " + number(d.fit[5]) + " IN TRANSIT"
      : number(b.t.length - c.t.length) + " MASKED    /    " + number(c.t.length) + " LEFT";
  label(caption, L, 332, orange);
  label("BRIGHTER", R - 48, 332, soft, "right", 28);
  line(R - 14, 341, R - 14, 298, soft, 3);
  tip(R - 14, 298, 0, -1, soft);
  for (let y = 402; y <= 756; y += 104) line(L, y, R, y, "#243343", 1);
  q.drawImage(layer, 0, 0);
  fade(1 - clamp(hide * 3), () => path(trace.slice(0, Math.ceil(progress * trace.length)), orange, 7));
  fade(hide, () => {
    rect(mid - cut, 361, cut * 2, 403, "#101924");
    for (let x of [mid - cut, mid + cut]) line(x, 361, x, 764, orange, 4);
    label("MASKED", mid, 576, orange, "center", 40);
  });
  label("TRANSIT CENTER", mid, 815, soft, "center", 28);
}
function mask(t, a) {
  folded(b, enter(t, 0.12, 2.8), enter(t, a[2], 2.27));
}
function second(t, a) {
  const p = enter(t, a[1] - 0.68, 0.73);
  fade(1 - p, () => {
    label(number(c.scores.length) + " PERIODS    /    BOX SCORE", L, 313);
    periodogram(c, enter(t, 0, 3.23));
  });
  fade(p, () => folded(c, enter(t, a[1] - 0.19, 2.65), 0));
}
function timing(t, a) {
  const med = report.cases.k69c.median_seconds,
    save = Math.round(100 * (1 - med.rattle / med.astropy));
  const transition = enter(t, a[1] - 0.6, 0.77);
  fade(1 - transition, () => {
    [b, c].forEach((d, j) => {
      const y = 450 + j * 167;
      text("Kepler-69 " + (j ? "c" : "b"), L, y, 75, "Title", fg);
      text(d.fit[0].toFixed(j ? 2 : 3) + " days", 843, y, 75, "Title", orange);
      line(L, y + 51, R, y + 51, ghost, 2);
    });
    label("RATTLE AND ASTROPY   /   SAME WINNING PERIODS", L, 792, ice);
  });
  fade(transition, () => {
    label("KEPLER-69 c   /   MEDIAN OF 5 RUNS   /   ONE LINUX MACHINE", L, 319, soft, "left", 31);
    for (let [j, who, key, col] of [
      [0, "Astropy", "astropy", ice],
      [1, "Native Rattle", "rattle", orange],
    ]) {
      const v = med[key],
        y = 415 + 135 * j,
        f = enter(t, a[1 + j] - 0.28, j ? 1.49 : 2.44),
        x = 513;
      text(who, L, y + 23, 53, "Body", col);
      rect(x, y - 20, 997, 44, "#1d2b39", 8);
      if (f > 0) rect(x, y - 20, (997 * f * v) / med.astropy, 44, col, 8);
      fade(enter(f, 0.5, 0.45), () => label(v.toFixed(2) + " s", R, y + 19, col, "right", 52));
    }
    fade(enter(t, a[3] - 0.34), () => text(save + "% less search time", L, 704, 103, "Ital", orange));
    fade(enter(t, a[4] - 0.38), () =>
      text(
        "Timed build with proofs off    /    Different binning in each method",
        L,
        797,
        40,
        "Body",
        fg,
      ),
    );
  });
}
function browser(t, a) {
  const count = data.reduce((total, d) => total + d.scores.length, 0);
  const f = enter(t, a[1] - 0.14, 4.14),
    end = enter(t, a[2] - 0.43);
  const x = 232,
    w = 365,
    y = 282,
    h = 527;
  rect(x, y, w, h, "#537086", 48);
  rect(x + 5, y + 5, w - 10, h - 10, "#09131f", 44);
  rect(x + 128, y + 23, w - 256, 14, ghost, 7);
  label("KEPLER-69", x + w / 2, y + 103, soft, "center", 31);
  const pts = layers.get(b).trace;
  const trace = pts.map(([u, v]) => [x + 20 + ((w - 40) * (u - L)) / span, y + 230 + (v - 470) * 0.45]);
  path(trace, ghost, 5);
  path(trace.slice(0, Math.ceil(trace.length * enter(t, 0.23, 3.08))), ice, 5);
  fade(enter(t, 2), () => text("13.722 days", x + w / 2, y + 419, 61, "Title", orange, "center"));
  rect(x + 117, y + h - 37, w - 234, 9, soft, 6);
  label("IN YOUR BROWSER", 759, 339, soft);
  text("Rust to WebAssembly", 757, 445, 85, "Title");
  fade(enter(t, a[1] - 1.32), () => {
    label("6 OUTPUTS PER PERIOD", 759, 557, ice);
    text(number(Math.round(f * count)) + " trials", 756, 682, 112, "Title", orange);
  });
  fade(end, () => text("All six values matched on every trial.", 758, 788, 46, "Body", green));
}
function control(t, a) {
  const p = enter(t, a[2] - 0.83, 0.73);
  fade(1 - p, () => {
    label("THE SOFTWARE GUARANTEE", L, 360, soft);
    text("Last slot", L, 556, 122, "Title");
    line(560, 514, 835, 514, orange, 6);
    tip(835, 514, 1, 0, orange);
    text("Slot zero", 916, 556, 122, "Ital", orange);
    fade(enter(t, a[1]), () => text("The wraparound contract passed.", L, 727, 64, "Body", green));
  });
  fade(p, () => {
    const reveal = t >= a[3] + 0.7;
    label(
      reveal ? "NO PLANET ADDED   /   NOISE ONLY" : "601 TRIAL PERIODS   /   BOX SCORE",
      L,
      305,
      reveal ? orange : ice,
    );
    periodogram(noise, enter(t, a[2] - 0.64, 1.66));
  });
}
const scenes = {
  transit,
  light,
  fold: stack,
  seam,
  bins,
  contract,
  search,
  mask,
  second,
  timing,
  browser,
  noise: control,
};
function frame(i, time) {
  const { id, title } = F[i],
    a = T[i].cues,
    duration = T[i].frames / 24;
  const phase = time / duration;
  q.drawImage(sky, 0, 0);
  if (id === "open" || id === "try") {
    const start = id === "open";
    stellar(1450, 495, 338, 1.6 * Math.sin((phase - 0.5) * 1.64), 0.141);
    text(start ? "One star." : "Your turn.", L, 435, 170, "Title");
    text(start ? "Two shadows." : "Find both.", L, 622, 165, "Ital", orange);
    if (start) {
      text("A search for planets in Rattle", L, 744, 53, "Body", soft);
    } else {
      label("Scan Kepler-69     /     Mask b and find c", L, 725, ice, "left", 36);
      label("yonidavidson.github.io/transit-rattle", L, 806, fg, "left", 34);
    }
  } else {
    let head = title;
    if (id === "second" && time >= a[2] - 0.29) head = "Kepler-69 c";
    if (id === "mask" && time < a[2] - 0.3) head = "Kepler-69 b";
    if (id === "noise" && time < a[2] - 0.54) head = "What did we prove?";
    text(head, L, 213, 103, "Title");
    scenes[id](time, a);
  }
  label("TRANSIT   /   RATTLE", L, 79, orange, "left", 29);
  const chapters = [
    "KEPLER-69",
    "ILLUSTRATION",
    "NASA   /   KEPLER",
    "THE METHOD",
    "THE METHOD",
    "WHY RATTLE?",
    "WHY RATTLE?",
    "KEPLER-69",
    "KEPLER-69",
    "KEPLER-69",
    "BENCHMARK",
    "CROSS-CHECK",
    "CONTROL",
    "KEPLER   /   NASA, MAST",
  ];
  label(
    chapters[i] + "     " + String(i + 1).padStart(2, "0") + " / " + T.length,
    R,
    79,
    soft,
    "right",
    27,
  );
  // Keep the bottom fifth free for both browser and embedded captions.
  const pct = (T[i].frame + time * 24) / (T.at(-1).frame + T.at(-1).frames);
  rect(0, H - 5, W * pct, 5, orange);
  const opacity =
    1 -
    Math.min(
      enter(time, 0, id === "open" ? 0.73 : 0.23),
      enter(duration - time, 0, id === "try" ? 1.68 : 0.23),
    );
  if (opacity > 0) rect(0, 0, W, H, "rgba(5,9,14," + opacity + ")");
}
(async () => {
  sun = await loadImage("docs/sun.webp");
  for (let i = 0; i < T.length; i++) {
    const shot = T[i];
    if (shot.id !== F[i].id || shot.cues.length !== F[i].cues.length)
      throw Error("Stale timing at " + i);
    if (process.env.STILLS) {
      for (let j = 0; j < shot.cues.length; j++) {
        frame(i, Math.min(shot.frames / 24 - 0.82, shot.cues[j] + 1.22));
        fs.writeFileSync("build/" + shot.id + j + ".jpg", cn.toBuffer("image/jpeg", 90));
      }
      if (i === 0) {
        frame(0, 7.87);
        fs.writeFileSync("docs/poster.jpg", cn.toBuffer("image/jpeg", 92));
      }
      continue;
    }
    console.error(shot.id, shot.frame, shot.frames);
    for (let j = 0; j < shot.frames; j++) {
      frame(i, j / 24);
      if (!process.stdout.write(cn.data())) await once(process.stdout, "drain");
    }
  }
})();
