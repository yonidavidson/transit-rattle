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
function frame(i, t) {
  q.drawImage(sky, 0, 0);
  const p = smooth((t - 0.06) / 0.85);
  const left = 138,
    right = 1782;
  text("TRANSIT   /   RATTLE", left, 84, 28, "Data", orange);
  text("KEPLER–69    ·    KIC 8692861", right, 84, 26, "Data", soft, "right");
  line(left, 120, right, 120, "#30404d", 1);
  if (i === 0 || i === 11) {
    stellar(1440, 546, 344, 1.9 * Math.sin((t - 0.5) * 1.46), 0.156);
    text(i ? "Search the" : "One star.", left, 465, 161, "Title");
    text(i ? "starlight." : "Two shadows.", left, 636, 157, "Ital", orange);
    text(
      i ? "yonidavidson.github.io/transit-rattle" : "A transit search in real Kepler observations",
      left,
      764,
      37,
      "Body",
      soft,
    );
  } else {
    text(F[i][0], left, 274, 102, "Title");
    if (i === 1) {
      const pos = 2 * Math.sin((t - 0.5) * 2.25);
      stellar(954, 515, 184, pos, 0.15);
      // Approximate limb-darkened occultation for the schematic.
      const flux = (x) =>
        776 +
        120 *
          clamp((1.12 - Math.hypot(x, 0.2)) / 0.25) *
          (0.53 + 0.47 * Math.sqrt(Math.max(0, 0.96 - x * x)));
      const X = (x) => 960 + x * 431;
      path(
        Array.from({ length: 450 }, (_, j) => {
          let x = -1.87 + (3.74 * j) / 449;
          return [X(x), flux(x)];
        }),
        "#405265",
      );
      path(
        Array.from({ length: 450 }, (_, j) => {
          let x = -1.87 + ((pos + 1.87) * j) / 449;
          return [X(x), flux(x)];
        }),
        ice,
        5,
      );
      line(X(pos), 761, X(pos), flux(pos), orange, 2);
      dot(X(pos), flux(pos), 10, orange);
      text("ILLUSTRATION   /   SIZE EXAGGERATED", left, 365, 23, "Data", soft);
    }
    if (i === 2) {
      text("58,938 measurements     /     17 quarters", left, 360, 32, "Data", ice);
      q.fillStyle = "#9bddf043";
      for (let j = 0; j < b.t.length * smooth(t * 1.45); j += 1) {
        let x = left + ((right - left) * (b.t[j] - 131)) / 1461,
          y = 595 - b.y[j] * 0.243;
        if (y > 400 && y < 885) q.fillRect(x, y, 2.7, 2.7);
      }
      line(left, 897, right, 897, soft, 1);
      text("2009", left, 938, 28, "Data");
      text("2013", right, 938, 28, "Data", fg, "right");
    }
    if (i === 3 || i === 4) {
      const mid = i === 3 ? smooth((t - 0.2) * 1.8) : 1;
      const x0 = i === 3 ? 940 : 380 + 1130 * smooth(t * 1.28),
        box = i === 3 ? 940 : x0;
      q.fillStyle = "#ffa45424";
      q.fillRect(box - 92, 365, 184, 484);
      for (let j = 0; j < 6; j++) {
        let center = 940 + (j - 2.5) * (1 - mid) * 188;
        let y = 382 + 79 * j;
        path(
          Array.from({ length: 520 }, (_, k) => {
            let x = left + 3.15 * k;
            return [
              x,
              y +
                41 * clamp((92 - Math.abs(x - center)) / 19) +
                6 * Math.sin(412 * k + 20 * j) +
                3 * Math.cos(160 * k + 3 * j),
            ];
          }),
          ice,
          2.2,
        );
      }
      for (let sign of [-1, 1]) line(box + 92 * sign, 350, box + 92 * sign, 864, orange);
      text(
        i === 3
          ? mid > 0.99
            ? "DIPS ALIGNED"
            : "ADJUSTING THE TRIAL PERIOD"
          : "SLIDING BOX    /    INSIDE VS OUTSIDE",
        left,
        932,
        27,
        "Data",
        orange,
      );
      text("SCHEMATIC", right, 932, 26, "Data", soft, "right");
    }
    if (i === 5 || i === 8) {
      const d = i === 5 ? b : c,
        lo = i === 5 ? 8 : 200,
        hi = i === 5 ? 18 : 270,
        peak = d.fit[4],
        j = d.scores.indexOf(peak);
      const X = (k) => left + ((right - left) * k) / (d.scores.length - 1),
        Y = (s) => 868 - (s * 428) / peak;
      for (let k = 0; k <= 4; k++) line(left, 868 - 107 * k, right, 868 - 107 * k, "#233140", 1);
      let count = Math.floor((d.scores.length - 1) * smooth(t * 1.46));
      const curve = [];
      for (let k = 0; k <= count; k++) curve.push([X(k), Y(d.scores[k])]);
      path(curve, ice, 1.75);
      line(X(count), 410, X(count), 868, orange, 2);
      if (count >= j) {
        dot(X(j), Y(peak), 11, orange);
        text(d.fit[0].toFixed(i === 5 ? 3 : 2) + " days", X(j) + 22, 425, 58, "Title", orange);
      }
      text("BOX SCORE", left, 377, 24, "Data", soft);
      text(lo + " d", left, 919, 29, "Data");
      text("TRIAL ORBITAL PERIOD", 960, 919, 27, "Data", soft, "center");
      text(hi + " d", right, 919, 29, "Data", fg, "right");
    }
    if (i === 6 || i === 7 || i === 9) {
      const d = i === 9 ? c : b,
        [per, e, w, dep] = d.fit;
      const y0 = 564,
        mag = (i === 9 ? 204 : 240) / dep;
      let sums = new Float64Array(60),
        ns = new Uint32Array(60);
      q.save();
      q.beginPath();
      q.rect(left, 360, right - left, 548);
      q.clip();
      for (let j = 0; j < d.t.length; j++) {
        let a = (d.t[j] - e) / per,
          dx = ((a - Math.round(a)) * per) / (w * 6);
        if (Math.abs(dx) >= 0.5) continue;
        const x = 960 + dx * (right - left),
          y = y0 - mag * d.y[j],
          h = Math.floor((dx + 0.5) * 60);
        sums[h] += y;
        ns[h]++;
        q.fillStyle =
          i === 7 && Math.abs(dx) < 1.6 / 12 ? "rgba(255,156,84," + 0.6 * (1 - p) + ")" : "#9addf04c";
        q.fillRect(x, y, 4, 4);
      }
      if (i !== 7) {
        const pts = [];
        for (let j = 0; j < 60 * smooth(t * 1.65); j++)
          if (ns[j]) pts.push([left + ((j + 0.5) * (right - left)) / 60, sums[j] / ns[j]]);
        path(pts, orange, 6);
      } else {
        q.strokeStyle = orange;
        q.lineWidth = 2;
        q.strokeRect(960 - 219, 372, 438, 510);
      }
      q.restore();
      text(
        i === 7
          ? "1,477 POINTS MASKED   /   57,461 LEFT"
          : Math.round(dep) + " PPM   /   " + d.fit[5] + " IN-TRANSIT POINTS",
        left,
        343,
        27,
        "Data",
        orange,
      );
      text("TRANSIT CENTER", 960, 949, 25, "Data", soft, "center");
      text("BRIGHTER ↑", left, 949, 25, "Data", soft);
    }
    if (i === 10) {
      const data = [
        ["SIGNAL", "RATTLE", "ASTROPY"],
        ["Kepler-69 b", "13.722 d", "13.722 d"],
        ["Kepler-69 c", "242.47 d", "242.47 d"],
      ];
      data.forEach((row, j) => {
        const y = 435 + 150 * j;
        line(left, y + 46, right, y + 46, "#384855", 2);
        row.forEach((v, k) =>
          text(
            v,
            [left, 825, 1360][k],
            y,
            j ? 62 : 30,
            j ? "Title" : "Data",
            k === 1 ? orange : k === 2 ? ice : fg,
          ),
        );
      });
      text("Best period on the same grid   /   independent fits", left, 885, 34, "Body", soft);
    }
  }
  line(left, 996, right, 996, "#243143", 1);
  line(left, 996, left + ((right - left) * (i + t)) / 12, 996, orange, 3);
  text("KEPLER   /   NASA, MAST", left, 1040, 22, "Data", soft);
  text(String(i + 1).padStart(2, "0") + "   /   12", right, 1040, 22, "Data", soft, "right");
  q.fillStyle = "rgba(5,9,14," + (1 - Math.min(1, t * 17, (1 - t) * 17)) + ")";
  q.fillRect(0, 0, W, H);
}
(async () => {
  sun = await loadImage("docs/sun.webp");
  for (let i = 0; i < T.length; i++) {
    frame(i, 0.77);
    if (i === 0) fs.writeFileSync("docs/poster.jpg", cn.toBuffer("image/jpeg", 91));
    if (process.env.STILLS) {
      fs.writeFileSync(
        "build/slide" + String(i).padStart(2, "0") + ".jpg",
        cn.toBuffer("image/jpeg", 85),
      );
      continue;
    }
    for (let j = 0; j < T[i]; j++) {
      frame(i, j / T[i]);
      if (!process.stdout.write(cn.data())) await once(process.stdout, "drain");
    }
  }
})();
