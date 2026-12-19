// Pedagogical stellar disk. Cosine limb darkening over a projected sphere,
// procedural convection texture, coronal falloff. No image of Kepler-69 exists here.
const { createCanvas } = require("@napi-rs/canvas"),
  fs = require("node:fs");
const n = 1600,
  r = n * 0.33;
const cn = createCanvas(n, n),
  ctx = cn.getContext("2d"),
  img = ctx.createImageData(n, n);
let seed = 928,
  random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const tab = Float32Array.from({ length: 1024 * 1024 }, () => random());
const fade = (a) => a * a * (3 - 2 * a);
function f(x, y) {
  let i = Math.floor(x),
    j = Math.floor(y),
    a = fade(x - i),
    b = fade(y - j);
  const s = (j & 1023) * 1024,
    t = ((j + 1) & 1023) * 1024,
    u = i & 1023,
    v = (i + 1) & 1023;
  return ((1 - a) * tab[s + u] + a * tab[s + v]) * (1 - b) + ((1 - a) * tab[t + u] + a * tab[t + v]) * b;
}
const clamp = (t) => Math.max(0, Math.min(1, t));
const palette = [
  [119, 25, 3],
  [209, 55, 9],
  [251, 95, 19],
  [255, 142, 50],
  [255, 189, 91],
  [255, 227, 159],
  [255, 248, 212],
];
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const x = (i - n / 2) / r,
      y = (j - n / 2) / r,
      d = Math.hypot(x, y),
      k = 4 * (j * n + i);
    if (d > 1.5) continue;
    const a = Math.atan2(x, y),
      noise = random() - 0.5;
    const mu = Math.sqrt(Math.max(0, 1 - d * d)),
      z = 1 / (0.7 + mu * 0.3);
    let u = x * z + 4,
      v = y * z + 2;
    const twist = f(u * 4, v * 4) * 0.042 + f(u * 19, v * 19) * 0.014;
    u += twist;
    v -= twist;
    let turb = 0;
    for (let f0 = 1; f0 <= 64; f0 *= 2)
      turb += (f(u * 8 * f0, v * 8 * f0) - 0.5) * (0.9 + 0.12 * Math.log2(f0));
    const edge = d - 1 - 0.005 * turb;
    let col,
      alpha = 1;
    if (edge < 0) {
      const spot = f(u * 9, v * 9) * 0.3 + f(u * 6, v * 6) * 0.7;
      const gran = f(u * 235, v * 235) - 0.5;
      const brightness = clamp(
        0.64 +
          0.19 * mu -
          0.42 * (1 - mu) +
          turb * 0.094 +
          0.067 * noise +
          gran * 0.27 -
          0.52 * clamp((0.19 - spot) * 7) +
          0.37 * Math.exp(edge * 70),
      );
      const h = brightness * 5.999,
        p = h | 0;
      col = palette[p].map((v, l) => v + (palette[p + 1][l] - v) * (h - p));
    } else {
      const strand =
        (f(a * 54, 9 + edge * 42) + f(a * 152, 32 + edge * 9) + f(a * 512, 17 + edge * 7)) / 3;
      const flame = clamp(0.45 + 0.32 * turb + 0.32 * strand);
      alpha =
        clamp(
          0.88 * Math.exp(-edge * 36) * flame +
            0.51 * Math.exp(-edge * 9) * (0.5 + strand * 0.75) +
            (0.18 + 0.06 * noise) * Math.exp(-edge * 4),
        ) * clamp((1.5 - d) / 0.15);
      col = [255, 84 + Math.exp(-edge * 24) * flame * 95, 26 + 45 * Math.exp(-edge * 55)];
    }
    for (let c = 0; c < 3; c++) img.data[k + c] = col[c];
    img.data[k + 3] = 255 * alpha;
  }
ctx.putImageData(img, 0, 0);
fs.writeFileSync("docs/sun.webp", cn.toBuffer("image/webp", 91));
