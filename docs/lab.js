"use strict";
const $ = (id) => document.getElementById(id),
  num = (n) => n.toLocaleString("en-US");
const tabs = [...document.querySelectorAll("[data-view]")];
const canvas = $("plot"),
  ctx = canvas.getContext("2d");
let grids,
  source,
  result,
  solution,
  engine,
  view = "raw",
  generation = 0;
let key = "k69",
  sigma = 0,
  stage = "k69",
  busy = false;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
function motion(paused) {
  document.querySelector(".orbit").classList.toggle("paused", paused);
  $("motion").textContent = paused ? "▷" : "Ⅱ";
  $("motion").setAttribute("aria-label", paused ? "Play orbit" : "Pause orbit");
  $("motion").title = $("motion").getAttribute("aria-label");
}
motion(reduced);
$("motion").onclick = () => motion(!document.querySelector(".orbit").classList.contains("paused"));
async function fetchData(url, json = false) {
  const r = await fetch(url);
  if (!r.ok) throw Error("Could not load " + url);
  return json ? r.json() : r.text();
}
const gridData = fetchData("data/grids.json", true);
const periodText = (p) => Number(p.toFixed(5)) + " d";
function setButtons() {
  $("run").disabled = !source;
  $("run").textContent = !source
    ? "Loading observations…"
    : busy
      ? "Stop search"
      : result
        ? "Restart search"
        : "Scan " + grids[key].label + " →";
  $("second").hidden = !(result && key === "k69" && stage === "k69" && !busy && result.fit[4] > 0);
  $("run").hidden = !$("second").hidden;
  $("second").textContent = sigma ? "Mask peak and search again →" : "Mask b and find c →";
  $("save").hidden = !result || busy;
  $("reset").hidden = busy || (!result && !sigma);
  $("noise").disabled = busy;
  $("fit").hidden = !result || busy;
  for (const b of tabs) b.disabled = b.dataset.view !== "raw" && (!result || busy);
}
function show(v) {
  view = v;
  for (const b of tabs) b.setAttribute("aria-pressed", String(v === b.dataset.view));
  draw();
}
function stop() {
  if (engine) engine.terminate();
  engine = null;
  busy = false;
  $("progress").hidden = true;
}
function reset(clearNoise = true) {
  stop();
  stage = key;
  result = solution = null;
  if (clearNoise) {
    $("noise").value = 0;
    sigma = 0;
    $("db").value = "0 ppm";
  }
  $("speed").textContent = "Local calculation · WebAssembly";
  $("headline").textContent = "Look for a repeating dip";
  $("explain").textContent =
    key === "local"
      ? "Your CSV stays on this device. Run the search again or change the settings below."
      : "A planet blocks a little light as it crosses its star. Scan for a repeating drop in brightness.";
  if (source) {
    const g = grids[key];
    $("readout").textContent =
      num(source[0].length) +
      " observations · " +
      num(g.trials) +
      " trial periods from " +
      g.lo +
      " to " +
      g.hi +
      " days";
    $("object").textContent = key === "local" ? "LOCAL CSV" : "KIC " + g.kic + "   /   " + g.label;
  }
  setButtons();
  show("raw");
}
async function load(star, runNow = false) {
  const id = ++generation;
  key = star;
  $("local-option").hidden = true;
  $("raw").hidden = false;
  $("star").value = star;
  source = null;
  reset();
  $("object").textContent = "NASA KEPLER";
  $("readout").textContent = "Reading observations…";
  $("raw").href = "data/" + star + ".csv";
  try {
    const [g, csv] = await Promise.all([gridData, fetchData($("raw").href)]);
    if (id !== generation) return;
    grids = g;
    source = curve(csv);
    reset();
    if (runNow) run(false);
  } catch (e) {
    if (id === generation) {
      $("readout").textContent = "Could not load observations. Check the connection and reload.";
      $("run").textContent = "Retry";
      $("run").disabled = false;
    }
  }
}
function run(second) {
  if (!source) {
    load(key, true);
    return;
  }
  if (busy) {
    reset(false);
    return;
  }
  if (matchMedia("(max-width:679px)").matches && $("lab").getBoundingClientRect().top < -40)
    $("lab").scrollIntoView();
  const omit = second ? result.fit : null;
  if (second) solution = omit;
  else solution = null;
  stage = second ? "k69c" : key;
  const grid = grids[stage];
  stop();
  busy = true;
  result = null;
  setButtons();
  show("raw");
  $("speed").textContent = "Rust / Wasm · on this device";
  $("headline").textContent = second ? "Looking past the first shadow" : "Testing orbital periods";
  $("explain").textContent =
    (second ? "Masking the first signal. " : "") +
    "Trying " +
    num(grid.trials) +
    " periods between " +
    grid.lo +
    " and " +
    grid.hi +
    " days. Each trial tests " +
    grid.durations.length +
    " transit lengths.";
  $("progress").hidden = false;
  $("progress").value = 0;
  $("readout").textContent = "Starting the search…";
  const fail = (msg) => {
    reset(false);
    $("readout").textContent = "Search stopped. " + msg;
  };
  try {
    const worker = (engine = new Worker("worker.js"));
    worker.onerror = () => {
      if (engine === worker) fail("Check WebAssembly support and reload.");
    };
    worker.onmessage = ({ data: d }) => {
      if (engine !== worker) return;
      if (d.error) {
        fail(d.error);
        return;
      }
      if (d.done) {
        $("progress").value = d.done / d.total;
        $("readout").textContent = "Testing period " + num(d.done) + " of " + num(d.total);
        return;
      }
      stop();
      result = d;
      const [p, e, w, depth, score, n] = d.fit;
      if (!score) {
        fail("No valid dimming box was found.");
        return;
      }
      const match =
        Math.abs(p - { hat7: 2.204735, k69: 13.722, k69c: 242.47 }[stage]) <
        { hat7: 0.002, k69: 0.01, k69c: 0.5 }[stage];
      const planet = { hat7: "HAT-P-7 b", k69: "Kepler-69 b", k69c: "Kepler-69 c" }[stage];
      $("headline").textContent =
        key === "local"
          ? "Strongest repeating dip"
          : match
            ? "Period matches " + planet
            : "A different peak wins";
      $("explain").textContent = second
        ? "Excluded " +
          num(source[0].length - d.t.length) +
          " points near the first crossing. The new scan covers 200–270 days."
        : key === "k69"
          ? "A dip repeats every " + Number(p.toFixed(4)) + " days. Mask it to find a slower orbit."
          : "The strongest dip repeats every " +
            Number(p.toFixed(5)) +
            " days. Add noise and test whether it still stands out.";
      $("readout").textContent =
        num(n) +
        " of " +
        num(d.t.length) +
        " measurements inside the fitted dip" +
        (sigma ? " · noise added" : "");
      $("speed").textContent =
        num(grid.trials) + " periods · " + (d.ms / 1000).toFixed(2) + " s on device";
      $("period").textContent = periodText(p);
      $("depth").textContent = Math.round(depth) + " ppm";
      $("length").textContent = (w * 24).toFixed(2) + " h";
      $("score").textContent = score.toFixed(1);
      setButtons();
      show("fold");
    };
    worker.postMessage({ t: source[0], y: source[1], grid, sigma, omit });
  } catch (e) {
    fail(e.message);
  }
}
function readLocalCurve(text) {
  const lines = text.trim().split(/\r?\n/);
  if (/^time(?:_days|_bkjd)?\s*,\s*flux(?:_ppm)?$/i.test(lines[0].trim())) lines.shift();
  if (lines.length < 6 || lines.length > 100000)
    throw Error("Choose a file with 6 to 100,000 data rows.");
  const t = new Float64Array(lines.length),
    y = new Float64Array(lines.length);
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  let highest = 0;
  for (let j = 0; j < lines.length; j++) {
    const pair = lines[j].split(",").map((s) => s.trim());
    if (pair.length !== 2 || !pair.every((s) => decimal.test(s)))
      throw Error(
        "Expected two numbers on data row " +
          (j + 1) +
          ". Use time_days,flux_ppm as the optional header.",
      );
    t[j] = Number(pair[0]);
    y[j] = Number(pair[1]);
    if (Math.abs(t[j]) > 1e7 || Math.abs(y[j]) > 1e6)
      throw Error(
        "Check the units on data row " +
          (j + 1) +
          ". Use days and relative brightness within ±1,000,000 ppm.",
      );
    if (j && t[j] < t[j - 1])
      throw Error("Sort observations by time. Data row " + (j + 1) + " is out of order.");
    highest = Math.max(highest, Math.abs(y[j]));
  }
  if (t[0] === t[t.length - 1]) throw Error("The light curve must cover more than one instant.");
  return { curve: [t, y], peak: highest };
}

$("local-form").onsubmit = async (e) => {
  e.preventDefault();
  $("problem").hidden = true;
  $("local-scan").disabled = true;
  const request = generation;
  try {
    const file = $("file").files[0];
    if (!file || file.size > 8 * 1024 * 1024) throw Error("Choose a CSV up to 8 MiB.");
    const lo = $("lo").valueAsNumber,
      hi = $("hi").valueAsNumber,
      trials = $("trials").valueAsNumber,
      bins = Number($("bins").value);
    const durations = $("widths").value.split(",").map(Number);
    if (!(lo < hi)) throw Error("The upper period must be greater than the lower period.");
    if (durations.length > 12 || !durations.every((v) => v > 0 && v < lo))
      throw Error("Use 1–12 positive durations, each shorter than the minimum period.");
    const [g, content] = await Promise.all([gridData, file.text()]);
    if (request !== generation) return;
    const loaded = readLocalCurve(content);
    ++generation;
    grids = g;
    grids.local = { label: "my CSV", lo, hi, trials, bins, durations, peak: loaded.peak };
    key = "local";
    source = loaded.curve;
    $("local-option").hidden = false;
    $("star").value = "local";
    $("raw").hidden = true;
    $("personal").open = false;
    reset();
    $("lab").scrollIntoView();
    run(false);
  } catch (err) {
    $("problem").textContent = err.message;
    $("problem").hidden = false;
  } finally {
    $("local-scan").disabled = false;
  }
};

$("star").onchange = (e) => load(e.target.value);
$("launch").onclick = () => {
  if (key === "k69" && source) {
    reset();
    run(false);
  } else load("k69", true);
};
$("run").onclick = () => run(false);
$("second").onclick = () => run(true);
$("reset").onclick = () => reset();
$("noise").oninput = (e) => {
  sigma = Number(e.target.value);
  $("db").value = num(sigma) + " ppm";
  reset(false);
};
tabs.forEach((b) => (b.onclick = () => show(b.dataset.view)));
$("save").onclick = () => {
  if (!result) return;
  let csv =
    "period_days," +
    (key === "local" ? "epoch_days" : "epoch_bkjd") +
    ",duration_days,depth_ppm,score,n_in\n";
  for (let i = 0; i < result.rows.length; i += 6)
    csv += result.rows.subarray(i, i + 6).join(",") + "\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = stage + "-" + sigma + "ppm-scan.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  ctx.scale(scale, scale);
  if (!source || w < 10) return;
  const left = key === "local" ? 60 : 43,
    right = w - 13,
    top = 26,
    bottom = h - 29,
    wide = right - left,
    high = bottom - top;
  const x = (u) => left + u * wide,
    y = (v) => bottom - v * high;
  const text = (s, u, v, a = "left", c = "#aebdce") => {
    ctx.font = "11px Mono,monospace";
    ctx.textAlign = a;
    ctx.fillStyle = c;
    ctx.fillText(s, u, v);
  };
  function segment(u, v, s, t, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.lineTo(s, t);
    ctx.stroke();
  }
  function axes(lo, hi, str, start, middle, end) {
    text(str, left, 14);
    for (let j = 0; j < 5; j++) {
      segment(left, y(j / 4), right, y(j / 4), "#263547");
      if (j % 2 === 0)
        text(String(Math.round(lo + ((hi - lo) * j) / 4)), left - 6, y(j / 4) + 4, "right");
    }
    text(start, left, h - 6);
    text(middle, x(0.5), h - 6, "center");
    text(end, right, h - 6, "right");
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, wide, high);
    ctx.clip();
  }
  const t = result ? result.t : source[0],
    a = result ? result.y : sigma ? inject(source[1], sigma) : source[1];
  const orange = "#ffaf69";
  if (view === "raw") {
    const lim =
      Math.ceil(
        ((key === "local" ? Math.max(1, grids.local.peak) * 1.05 : key === "hat7" ? 7400 : 820) +
          sigma * 2.8) /
          100,
      ) * 100;
    const t0 = t[0],
      span = t[t.length - 1] - t0;
    axes(-lim, lim, "Relative brightness · ppm", "0 d", "Elapsed days", Math.round(span) + " d");
    ctx.fillStyle = key === "hat7" ? "#91def674" : "#91def62b";
    for (let j = 0; j < t.length; j++)
      ctx.fillRect(x((t[j] - t0) / span), y(0.5 + a[j] / (2 * lim)), 1.3, 1.5);
    if (solution && result) {
      ctx.fillStyle = "#ffae6985";
      for (const v of source[0]) {
        const z = (v - solution[1]) / solution[0];
        if (Math.abs(z - Math.round(z)) * solution[0] <= solution[2] * 0.8)
          ctx.fillRect(x((v - t0) / span), bottom - 9, 1.5, 9);
      }
    }
    $("hint").textContent =
      solution && result
        ? "Orange ticks mark observations excluded around the first signal."
        : "Each blue dot is one brightness reading. Gaps indicate missing or filtered data." +
          (sigma ? " Added noise is simulated." : "");
  } else if (view === "scan") {
    const g = grids[stage],
      limit = Math.ceil(result.fit[4] * 1.15);
    axes(0, limit, "Box score", g.lo + " d", "Trial period", g.hi + " d");
    const pts = new Float64Array(Math.max(2, Math.round(wide)));
    for (let j = 0; j < g.trials; j++) {
      const k = Math.round((j * (pts.length - 1)) / (g.trials - 1));
      pts[k] = Math.max(pts[k], result.rows[j * 6 + 4]);
    }
    ctx.strokeStyle = "#91def6";
    ctx.beginPath();
    pts.forEach((v, j) => ctx.lineTo(x(j / (pts.length - 1)), y(v / limit)));
    ctx.stroke();
    const pos = result.winner / (g.trials - 1);
    segment(x(pos), bottom, x(pos), y(result.fit[4] / limit), orange, 2);
    text(
      periodText(result.fit[0]),
      x(pos) + (pos > 0.6 ? -6 : 6),
      top + 15,
      pos > 0.6 ? "right" : "left",
      orange,
    );
    $("hint").textContent =
      "Each column shows its strongest fit. The orange line marks the winning period. Smaller peaks can be multiples or fractions of it.";
  } else {
    const [p, e, d, depth] = result.fit,
      half = Math.min(3 * d, p / 2),
      lim = Math.ceil(Math.max(depth * 1.8, sigma * 1.3, 110) / 10) * 10;
    const extent = (half * 24).toFixed(1);
    axes(
      -lim,
      lim,
      "Relative brightness · ppm",
      "−" + extent + " h",
      "Mid-transit",
      "+" + extent + " h",
    );
    const sum = new Float64Array(50),
      n = new Uint32Array(50);
    ctx.fillStyle = "#ffa55b18";
    ctx.fillRect(x(0.5 - d / (4 * half)), top, (wide * d) / (2 * half), high);
    ctx.fillStyle = "#8dd5ed62";
    for (let j = 0; j < t.length; j++) {
      const cycles = (t[j] - e) / p,
        u = 0.5 + ((cycles - Math.round(cycles)) * p) / (2 * half);
      if (u < 0 || u >= 1) continue;
      let k = Math.floor(u * 50);
      sum[k] += a[j];
      n[k]++;
      ctx.fillRect(x(u) - 1, y(0.5 + a[j] / (2 * lim)) - 1, 2, 2);
    }
    ctx.beginPath();
    ctx.strokeStyle = orange;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 50; i++)
      if (n[i]) ctx.lineTo(x((i + 0.5) / 50), y(0.5 + sum[i] / n[i] / (2 * lim)));
    ctx.stroke();
    $("hint").textContent =
      "Orbits stacked at " +
      periodText(p) +
      ". Orange traces the mean brightness. The shaded band marks the fitted crossing.";
  }
  ctx.restore();
  canvas.setAttribute("aria-label", $("hint").textContent);
}
new ResizeObserver(draw).observe(canvas);
document.fonts.ready.then(draw);
load("k69");
fetchData("benchmark.json", true)
  .then((data) => {
    for (const [k, r] of Object.entries(data.cases)) {
      let tr = $("timings").insertRow();
      for (const v of [
        { hat7: "HAT-P-7 b", k69: "Kepler-69 b", k69c: "Kepler-69 c" }[k],
        periodText(r.best.period),
        r.median_seconds.rattle.toFixed(2) + " s",
        r.median_seconds.astropy.toFixed(2) + " s",
      ])
        tr.insertCell().textContent = v;
    }
  })
  .catch(
    () =>
      ($("takeaway").textContent = "Detailed timings are available in the validation report below."),
  );
$("proof").textContent =
  "The full native build passed its proof checks for bin indices, transit widths and wraparound. A separate mathematical model checks that a scan chooses the first highest score. These guarantees cover specific rules in the program. The full numerical search still needs testing.";

const movie = $("movie");
// Keep captions clear of diagrams and playback controls on small screens.
// In full screen the browser draws the same WebVTT track over the movie.
const track = movie.querySelector("track").track;
const cc = $("captions");
function displayCaption() {
  $("spoken").textContent = track.mode === "hidden" ? track.activeCues?.[0]?.text || "" : "";
  cc.setAttribute("aria-pressed", String(track.mode !== "disabled"));
}
function placeCaptions() {
  if (track.mode !== "disabled") {
    track.mode =
      document.fullscreenElement === movie || movie.webkitDisplayingFullscreen ? "showing" : "hidden";
  }
  displayCaption();
}
track.mode = "hidden";
track.addEventListener("cuechange", displayCaption);
movie.textTracks.addEventListener("change", displayCaption);
movie.addEventListener("play", () => (cc.parentElement.hidden = false));
document.addEventListener("fullscreenchange", placeCaptions);
movie.addEventListener("webkitbeginfullscreen", placeCaptions);
movie.addEventListener("webkitendfullscreen", placeCaptions);
cc.onclick = () => {
  track.mode = track.mode === "disabled" ? "hidden" : "disabled";
  displayCaption();
};

const chapters = [...document.querySelectorAll(".chapters [data-start]")];
function showChapter() {
  const active = chapters
    .filter((button) => Number(button.dataset.start) <= movie.currentTime + 0.01)
    .at(-1);
  for (const button of chapters) {
    if (active === button) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
}
movie.addEventListener("timeupdate", showChapter);
movie.addEventListener("playing", () => ($("play-error").hidden = true));
for (const button of chapters) {
  button.onclick = () => {
    movie.currentTime = Number(button.dataset.start);
    movie.play().catch((error) => {
      if (error.name !== "AbortError") $("play-error").hidden = false;
    });
    movie.scrollIntoView({ block: "nearest" });
  };
}
