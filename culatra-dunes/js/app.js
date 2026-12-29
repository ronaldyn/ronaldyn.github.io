/* Culatra dunes: linked views over the replayed paper run. No dependencies. */
(() => {
"use strict";
const C = window.CULATRA, $ = (s) => document.querySelector(s);
const N = C.n, ND = C.nd, NW = C.wk.length;
const dec = (s, k) => {
  const b = atob(s), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return Float32Array.from(new Int16Array(u.buffer), (v) => v / k);
};
const F = { shore: dec(C.shore, 10), dune: dec(C.dune, 10) };
const CUM = Object.fromEntries(Object.entries(C.cum).map(([k, v]) => [k, dec(v, 10)]));
const at = (m, d, t) => F[m][d * N + t];             // t is zero-based, T1 = eastern tip
const S = { day: ND - 1, tr: 65, metric: "dune", cs: 2, drv: "dur" };
const t0 = Date.parse(C.start + "T00:00Z");
const fmtD = (d, o = { day: "numeric", month: "short", year: "numeric" }) => new Date(t0 + d * 864e5).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
const num = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace("-", "−");
const sgn = (v, d = 1) => (v >= 0.5 * 10 ** -d ? "+" : "") + num(v, d);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- drawing helpers ---------- */
const el = (n, a = {}, text) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", n);
  for (const k in a) e.setAttribute(k, a[k]);
  if (text != null) e.textContent = text;
  return e;
};
function stage(sel, h, m) {
  const box = $(sel), w = Math.max(260, box.clientWidth), svg = el("svg", { viewBox: `0 0 ${w} ${h}`, height: h, role: "img" });
  box.querySelectorAll("svg").forEach((s) => s.remove());
  box.prepend(svg);
  return { svg, w, h, x0: m[3], x1: w - m[1], y0: m[0], y1: h - m[2], add: (n, a, t) => svg.appendChild(el(n, a, t)) };
}
const lin = (a, b, c, d) => { const f = (v) => c + ((v - a) / (b - a)) * (d - c); f.inv = (p) => a + ((p - c) / (d - c)) * (b - a); return f; };
function ticks(a, b, n = 5) {
  const raw = (b - a) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= raw), out = [];
  for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) out.push(+v.toFixed(6));
  return out;
}
function yAxis(g, y, a, b, unit, n = 5) {
  ticks(a, b, n).forEach((v, i, all) => {
    g.add("line", { x1: g.x0, x2: g.x1, y1: y(v), y2: y(v), class: v === 0 ? "axis" : "grid" });
    g.add("text", { x: g.x0 - 8, y: y(v) + 4, "text-anchor": "end", class: "tick" }, num(v, 0) + (i === all.length - 1 ? unit : ""));
  });
}
const path = (pts) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
const tip = $("#tip");
function showTip(ev, head, rows) {
  tip.replaceChildren();
  tip.append(Object.assign(document.createElement("div"), { textContent: head }));
  for (const [v, l] of rows) { const d = document.createElement("div"), b = document.createElement("b"); b.textContent = v; d.append(b, " " + l); tip.append(d); }
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = clamp(ev.clientX + 14, 8, innerWidth - w - 8) + "px";
  tip.style.top = (ev.clientY - h - 14 < 8 ? ev.clientY + 18 : ev.clientY - h - 14) + "px";
}
const hideTip = () => { tip.hidden = true; };
function hover(node, move, click) {
  node.addEventListener("pointermove", move); node.addEventListener("pointerleave", hideTip);
  if (click) { node.addEventListener("click", click); node.style.cursor = "pointer"; }
}
const px = (ev, svg) => { const r = svg.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
const legend = (sel, items) => $(sel).replaceChildren(...items.map(([c, l, line]) => { const li = document.createElement("li"), i = document.createElement("i"); i.style.background = c; if (line) i.className = "ln"; li.append(i, l); return li; }));

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
let RAMP;
const readRamp = () => { RAMP = ["--neg", "--mid", "--pos"].map((v) => hex(css(v))); };
function rgb(v, lim = 50) {
  const u = clamp(v / lim, -1, 1), a = RAMP[1], b = u < 0 ? RAMP[0] : RAMP[2], k = Math.abs(u) ** 0.7;
  return a.map((c, i) => Math.round(c + (b[i] - c) * k));
}
const col = (v) => `rgb(${rgb(v).join()})`;

/* transect axis shared by every alongshore chart: west (T85) on the left */
const trX = (g) => lin(N + 0.5, 0.5, g.x0, g.x1);
function trAxis(g, x, first = 1) {
  const y = g.y1 + 18, small = g.w < 520;
  for (const t of small ? [80, 60, 40, 20] : [80, 70, 60, 50, 40, 30, 20, 10]) if (t >= first) g.add("text", { x: x(t), y, "text-anchor": "middle", class: "tick" }, "T" + t);
  g.add("text", { x: g.x0, y: y + 18 }, "West, jetty");
  g.add("text", { x: g.x1, y: y + 18, "text-anchor": "end" }, first > 1 ? "East" : "East, spit");
}
const pickT = (g, x, p) => clamp(Math.round(x.inv(p)), 1, N);

/* ---------- map ---------- */
let mapBars = [], mapSel, mapLine;
const EXAG = 6;
function drawMap() {
  const W = $("#map").clientWidth, small = W < 620, k = (W - (small ? 36 : 90)) / 6950, h = small ? 190 : 300;
  const g = stage("#map", h, [0, 0, 0, 0]), ox = small ? 14 : 40, oy = h * 0.6;
  const X = (i) => ox + C.x[i] * k, Y = (i) => oy - C.y[i] * k * 0.9, ids = [...Array(N).keys()];
  g.svg.setAttribute("aria-label", "Plan view of Culatra with change drawn at each transect");
  g.add("rect", { x: 0, y: 0, width: W, height: h, rx: 6, fill: css("--water") });
  // land: a schematic band behind the measured 2009 shoreline
  const line = ids.slice(10).map((i) => [X(i), Y(i)]);
  const defs = g.add("defs"), lg = el("linearGradient", { id: "sand", x1: 0, y1: 1, x2: 0, y2: 0 });
  lg.append(el("stop", { offset: "35%", "stop-color": css("--sand") }), el("stop", { offset: "100%", "stop-color": css("--sand"), "stop-opacity": 0 })); defs.append(lg);
  const back = small ? 26 : 58;
  g.add("path", { d: path([...line, ...line.map((p, q) => [p[0], p[1] - back * Math.min(1, 0.12 + q / 26)]).reverse()]) + "Z", fill: "url(#sand)" });
  mapBars = ids.map((i) => g.add("line", { x1: X(i), y1: Y(i), "stroke-width": Math.max(2, 100 * k * 0.62) }));
  g.add("path", { d: path(ids.map((i) => [X(i), Y(i)])), fill: "none", stroke: css("--sand-line"), "stroke-width": 2 });
  mapSel = g.add("circle", { r: 6, fill: css("--surface"), stroke: css("--ink"), "stroke-width": 2.5 });
  g.add("text", { x: small ? 10 : 20, y: h - 14, class: "strong" }, "Atlantic Ocean");
  if (!small) {
    g.add("text", { x: W * 0.4, y: 26, class: "strong" }, "Ria Formosa lagoon");
    g.add("text", { x: X(84) - 14, y: Y(84) - 72 }, "Jetty");
    g.add("text", { x: W - 16, y: 26, "text-anchor": "end" }, "Armona inlet");
    const nx = W - 34, ny = h - 40, a = C.north * Math.PI / 180, ax = Math.sin(a) * 18, ay = Math.cos(a) * 18;   // north in the rotated frame
    g.add("line", { x1: nx - ax, y1: ny + ay, x2: nx + ax, y2: ny - ay, stroke: css("--ink"), "stroke-width": 2 });
    g.add("text", { x: nx + ax * 1.7, y: ny - ay * 1.7 + 4, "text-anchor": "middle", class: "strong" }, "N");
    const sb = 1000 * k; g.add("line", { x1: nx - 60 - sb, x2: nx - 60, y1: h - 18, y2: h - 18, stroke: css("--ink"), "stroke-width": 2 });
    g.add("text", { x: nx - 60 - sb / 2, y: h - 25, "text-anchor": "middle" }, "1 km");
  }
  const near = (ev) => { const p = px(ev, g.svg); let b = 0, bd = 1e9; for (const i of ids) { const d = (X(i) - p[0]) ** 2 + (0.35 * (Y(i) - p[1])) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  hover(g.add("rect", { x: 0, y: 0, width: W, height: h, fill: "transparent" }), (ev) => {
    const i = near(ev); showTip(ev, `Transect T${i + 1}, ${fmtD(S.day)}`, [[sgn(at("dune", S.day, i)) + " m", "dune foot"], [sgn(at("shore", S.day, i)) + " m", "shoreline"]]);
  }, (ev) => set({ tr: near(ev) }));
  mapLine = { X, Y, k };
  paintMap();
}
function paintMap() {
  const { X, Y, k } = mapLine;
  mapBars.forEach((b, i) => {
    const v = at(S.metric, S.day, i), L = v * k * EXAG;
    b.setAttribute("x2", X(i) + C.nx[i] * L); b.setAttribute("y2", Y(i) - C.ny[i] * L); b.setAttribute("stroke", col(v));
  });
  mapSel.setAttribute("cx", X(S.tr)); mapSel.setAttribute("cy", Y(S.tr));
  $("#map-title").textContent = (S.metric === "dune" ? "Dune foot" : "Shoreline") + " change since 7 November 2009";
  $("#map-sub").textContent = `Bars point seaward for advance and landward for retreat, drawn ${EXAG} times their true length.`;
}

/* ---------- heatmap ---------- */
let heat;
function drawHeat() {
  const h = 330, g = stage("#heat", h, [6, 8, 42, 40]), box = $("#heat");
  g.svg.setAttribute("aria-label", "Change through time at every transect");
  const x = lin(0, ND - 1, g.x0, g.x1), y = lin(0.5, N + 0.5, g.y0, g.y1);
  const off = document.createElement("canvas"); off.width = ND; off.height = N;
  const ctx = off.getContext("2d"), im = ctx.createImageData(ND, N);
  for (let d = 0; d < ND; d++) for (let t = 0; t < N; t++) { const c = rgb(at(S.metric, d, t)), q = 4 * (t * ND + d); im.data.set([c[0], c[1], c[2], 255], q); }
  ctx.putImageData(im, 0, 0);
  box.querySelectorAll("canvas").forEach((c) => c.remove());
  const cv = document.createElement("canvas"), r = devicePixelRatio || 1; cv.width = (g.x1 - g.x0) * r; cv.height = (g.y1 - g.y0) * r;
  Object.assign(cv.style, { left: g.x0 + "px", top: g.y0 + "px", width: g.x1 - g.x0 + "px", height: g.y1 - g.y0 + "px" });
  const c2 = cv.getContext("2d"); c2.imageSmoothingEnabled = false; c2.drawImage(off, 0, 0, cv.width, cv.height);
  box.append(cv);
  for (const t of [1, 20, 40, 60, 80]) g.add("text", { x: g.x0 - 8, y: y(t) + 4, "text-anchor": "end", class: "tick" }, "T" + t);
  timeAxis(g, x); C.storms.forEach((s) => g.add("rect", { x: x(s.a) - 1, y: g.y1 + 2, width: Math.max(2, x(s.b) - x(s.a)), height: 5, fill: css("--ink") }));
  g.add("text", { x: g.x0, y: g.y1 + 40 }, "Dark ticks mark storms");
  const o = el("svg", { viewBox: `0 0 ${g.w} ${h}`, height: h, style: "position:absolute;inset:0;pointer-events:none" }); box.append(o);
  const v = o.appendChild(el("line", { y1: g.y0, y2: g.y1, class: "cross" })), hl = o.appendChild(el("line", { x1: g.x0, x2: g.x1, class: "cross" }));
  const pos = (ev) => { const b = cv.getBoundingClientRect(); return [clamp(Math.floor((ev.clientX - b.left) / b.width * ND), 0, ND - 1), clamp(Math.floor((ev.clientY - b.top) / b.height * N), 0, N - 1)]; };
  hover(cv, (ev) => { const [d, t] = pos(ev); showTip(ev, `T${t + 1}, ${fmtD(d)}`, [[sgn(at(S.metric, d, t)) + " m", S.metric === "dune" ? "dune foot" : "shoreline"]]); }, (ev) => { const [d, t] = pos(ev); set({ day: d, tr: t }); });
  heat = { x, y, v, hl }; paintHeat();
  $("#heat-sub").textContent = (S.metric === "dune" ? "Dune foot" : "Shoreline") + " change in metres, on the same colour scale as the map. Click to jump to a place and date.";
}
function paintHeat() {
  heat.v.setAttribute("x1", heat.x(S.day)); heat.v.setAttribute("x2", heat.x(S.day));
  heat.hl.setAttribute("y1", heat.y(S.tr + 1)); heat.hl.setAttribute("y2", heat.y(S.tr + 1));
}
function timeAxis(g, x) {
  const ms = [["2010-01-01", "Jan 2010"], ["2010-07-01", "Jul"], ["2011-01-01", "Jan 2011"], ["2011-07-01", "Jul"]];
  for (const [d, l] of ms) g.add("text", { x: x((Date.parse(d + "T00:00Z") - t0) / 864e5), y: g.y1 + 22, "text-anchor": "middle" }, l);
}

/* ---------- selected transect ---------- */
let ser;
function drawSeries() {
  const h = 330, g = stage("#series", h, [6, 8, 24, 44]), x = lin(0, ND - 1, g.x0, g.x1), i = S.tr;
  g.svg.setAttribute("aria-label", `Shoreline and dune foot through time at transect ${i + 1}`);
  const mid = (g.y1 + g.y0) / 2, cur = [];
  [["shore", "Shoreline", C.obsShore, "--s1", g.y0 + 22, mid - 10], ["dune", "Dune foot", C.obsDune, "--s2", mid + 34, g.y1]].forEach(([m, name, ob, c, a, b]) => {
    const o = ob.v.map((r, q) => [ob.d[q], r[i]]).filter((p) => p[1] != null);
    const vals = [...Array(ND).keys()].map((d) => at(m, d, i)), all = vals.concat(o.map((p) => p[1]), [0]);
    let lo = Math.min(...all), hi = Math.max(...all); const pad = Math.max(3, (hi - lo) * 0.08); lo -= pad; hi += pad;
    const y = lin(lo, hi, b, a); yAxis(g, y, lo, hi, " m", 3);
    C.storms.forEach((s) => g.add("rect", { x: x(s.a), y: a, width: Math.max(2, x(s.b) - x(s.a)), height: b - a, fill: css("--storm") }));
    g.add("path", { d: path(vals.map((v, d) => [x(d), y(v)])), fill: "none", stroke: css(c), "stroke-width": 2 });
    o.forEach((p) => g.add("circle", { cx: x(p[0]), cy: y(p[1]), r: 4, fill: css("--surface"), stroke: css(c), "stroke-width": 2 }));
    const t = g.add("text", { x: g.x0, y: a - 9 }); t.append(el("tspan", { class: "strong" }, name), el("tspan", { dx: 8 }, o.length > 2 ? `r = ${num(ob.r[i], 2)}, RMSE ${num(ob.rmse[i])} m against satellite` : "no satellite positions here"));
    cur.push([g.add("circle", { r: 5, fill: css(c), stroke: css("--surface"), "stroke-width": 2 }), y, m]);
  });
  timeAxis(g, x);
  const v = g.add("line", { y1: g.y0 + 22, y2: g.y1, class: "cross" }), day = (ev) => clamp(Math.round(x.inv(px(ev, g.svg)[0])), 0, ND - 1);
  hover(g.add("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0, fill: "transparent" }), (ev) => {
    const d = day(ev), st = C.storms.find((s) => d >= Math.floor(s.a) && d <= Math.ceil(s.b)); showTip(ev, fmtD(d) + (st ? `, storm ${st.n}` : ""), [[sgn(at("shore", d, i)) + " m", "shoreline"], [sgn(at("dune", d, i)) + " m", "dune foot"], [num(C.hs[d]) + " m", "highest wave height that day"]]);
  }, (ev) => set({ day: day(ev) }));
  ser = { x, v, cur }; paintSeries();
  $("#series-title").textContent = `Transect T${i + 1}`;
}
function paintSeries() {
  ser.v.setAttribute("x1", ser.x(S.day)); ser.v.setAttribute("x2", ser.x(S.day));
  ser.cur.forEach(([c, y, m]) => { c.setAttribute("cx", ser.x(S.day)); c.setAttribute("cy", y(at(m, S.day, S.tr))); });
}

/* ---------- sand budget ---------- */
const week = () => { let b = 0; for (let k = 0; k < NW; k++) if (Math.abs(C.wk[k] - S.day) < Math.abs(C.wk[b] - S.day)) b = k; return b; };
let lastWeek = -1;
function drawBudget() {
  const g = stage("#budget", 400, [8, 8, 44, 56]), x = trX(g), w = week(), v = (k, i) => CUM[k][w * N + i]; lastWeek = w;
  g.svg.setAttribute("aria-label", "Sand gained and lost by the beach at each transect, by process");
  const lo = -450, hi = 250, y = lin(lo, hi, 292, g.y0), y2 = lin(0, 80, g.y1, 318), bw = Math.max(1.5, (g.x1 - g.x0) / N - 2);
  yAxis(g, y, lo, hi, "", 7); const parts = [["dSds", "--s1"], ["qs", "--s2"], ["qw", "--s3"]];
  const xs = x(S.tr + 1); g.add("rect", { x: xs - bw / 2 - 2, y: g.y0, width: bw + 4, height: g.y1 - g.y0, fill: css("--storm") });
  for (let i = 0; i < N; i++) {
    let up = 0, dn = 0; const X = x(i + 1) - bw / 2;
    for (const [k, c] of parts) { const a = v(k, i); if (Math.abs(a) < 1) continue; const s = a > 0 ? up : dn; const p = y(s), q = y(s + a); if (a > 0) up += a; else dn += a; g.add("rect", { x: X, width: bw, y: Math.min(p, q), height: Math.max(0.5, Math.abs(p - q) - 0.6), fill: css(c) }); }
    const o = v("ql", i); if (o > 0.5) g.add("rect", { x: X, width: bw, y: y2(o), height: g.y1 - y2(o), fill: css("--s4") });
  }
  g.add("line", { x1: g.x0, x2: g.x1, y1: g.y1, y2: g.y1, class: "axis" });
  g.add("text", { x: g.x0 - 8, y: y2(60) + 4, "text-anchor": "end", class: "tick" }, "60"); g.add("line", { x1: g.x0, x2: g.x1, y1: y2(60), y2: y2(60), class: "grid" });
  g.add("text", { x: g.x0 - 8, y: g.y1 + 4, "text-anchor": "end", class: "tick" }, "0"); g.add("text", { x: g.x0 + 4, y: 316 }, "Washed over the dune, on its own scale");
  trAxis(g, x);
  hover(g.add("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0, fill: "transparent" }), (ev) => {
    const i = pickT(g, x, px(ev, g.svg)[0]) - 1; showTip(ev, `T${i + 1}, cubic metres per metre of coast`, [[sgn(v("dSds", i), 0), "alongshore drift"], [sgn(v("qs", i), 0), "from the dune"], [sgn(v("qw", i), 0), "wind to the dune"], [num(v("ql", i), 0), "washed over"]]);
  }, (ev) => set({ tr: pickT(g, x, px(ev, g.svg)[0]) - 1 }));
  $("#budget-sub").textContent = `Cubic metres per metre of coast gained or lost by the beach, up to ${fmtD(C.wk[w])}.`;
}

/* ---------- Cs experiment ---------- */
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, hot = (a) => mean(a.slice(41, 77));
const csTxt = (c) => { const e = Math.floor(Math.log10(c) + 1e-9); return (c / 10 ** e).toFixed(1) + " × 10" + String(e).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]); };
function drawCs() {
  const g = stage("#cs", 320, [16, 84, 48, 48]), n = C.csRuns.length, x = lin(-0.4, n - 0.6, g.x0, g.x1), y = lin(-60, 25, g.y1, g.y0), half = (x(1) - x(0)) / 2;
  g.svg.setAttribute("aria-label", "Average hotspot dune and shoreline change for five impact coefficients");
  g.add("rect", { x: Math.max(g.x0, x(S.cs) - half), y: g.y0, width: Math.min(g.x1, x(S.cs) + half) - Math.max(g.x0, x(S.cs) - half), height: g.y1 - g.y0, fill: css("--storm") });
  yAxis(g, y, -60, 25, " m", 5);
  for (const [k, c, l] of [["shore", "--s1", "Shoreline"], ["dune", "--s2", "Dune foot"]]) {
    const v = C.csRuns.map((r) => hot(r[k]));
    g.add("path", { d: path(v.map((a, i) => [x(i), y(a)])), fill: "none", stroke: css(c), "stroke-width": 2.5 });
    v.forEach((a, i) => g.add("circle", { cx: x(i), cy: y(a), r: i === S.cs ? 7 : 5, fill: css(c), stroke: css("--surface"), "stroke-width": 2 }));
    g.add("text", { x: x(n - 1) + 14, y: y(v[n - 1]) + 4, class: "strong" }, l);
  }
  C.csRuns.forEach((r, i) => {
    g.add("text", { x: x(i), y: g.y1 + 20, "text-anchor": "middle", class: i === S.cs ? "strong" : "", ...(g.w < 480 && { style: "font-size:11px" }) }, g.w < 480 ? r.cs.toExponential(1) : csTxt(r.cs));
    if (g.w >= 480 && (i === 2 || i === 3)) g.add("text", { x: x(i), y: g.y1 + 38, "text-anchor": "middle" }, i === 2 ? "calibrated" : "default");
    const b = g.add("rect", { x: x(i) - half, y: g.y0, width: 2 * half, height: g.y1 - g.y0 + 40, fill: "transparent", tabindex: 0, role: "button", "aria-label": `Impact coefficient ${csTxt(r.cs)}` });
    const pick = () => { S.cs = i; drawCs(); drawCsl(); };
    hover(b, (ev) => showTip(ev, "Cs = " + csTxt(r.cs), [[sgn(hot(r.shore)) + " m", "shoreline"], [sgn(hot(r.dune)) + " m", "dune foot"]]), pick);
    b.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); document.querySelectorAll("#cs [role=button]")[i].focus(); } });
  });
  const r = C.csRuns[S.cs], d = hot(r.dune), s = hot(r.shore), c0 = C.csRuns[2];
  $("#cs-v").textContent = csTxt(r.cs); $("#cs-tag").textContent = ["", "", "calibrated in the paper", "default in Larson et al. (2016)", ""][S.cs];
  $("#cs-d").textContent = sgn(d) + " m"; $("#cs-s").textContent = sgn(s) + " m";
  $("#cs-text").textContent = S.cs === 2 ? "The value that best matched observed dune losses. The dune retreats, and the beach nearly holds its position."
    : `Compared with the calibrated run, the dune retreats ${num(Math.abs(d - hot(c0.dune)))} m ${d < hot(c0.dune) ? "more" : "less"} and the beach ends ${num(Math.abs(s - hot(c0.shore)))} m further ${s > hot(c0.shore) ? "seaward" : "landward"}.`;
}
function lines(sel, h, sets, lo, hi, label, first = 1) {   // first: easternmost transect drawn
  const g = stage(sel, h, [10, 8, 44, 48]), x = lin(N + 0.5, first - 0.5, g.x0, g.x1), y = lin(lo, hi, g.y1, g.y0);
  g.svg.setAttribute("aria-label", label); yAxis(g, y, lo, hi, " m");
  sets.forEach(([v, c, , w]) => g.add("path", { d: path(v.slice(first - 1).map((a, i) => [x(i + first), y(a)])), fill: "none", stroke: css(c), "stroke-width": w || 2.25, "stroke-linejoin": "round" }));
  trAxis(g, x, first); const c = g.add("line", { y1: g.y0, y2: g.y1, class: "cross", visibility: "hidden" });
  const o = g.add("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0, fill: "transparent" });
  hover(o, (ev) => { const t = Math.max(first, pickT(g, x, px(ev, g.svg)[0])); c.setAttribute("visibility", "visible"); c.setAttribute("x1", x(t)); c.setAttribute("x2", x(t)); showTip(ev, "T" + t, sets.map(([v, , l]) => [sgn(v[t - 1]) + " m", l])); });
  o.addEventListener("pointerleave", () => c.setAttribute("visibility", "hidden"));
  return { g, x, y };
}
function drawCsl() {
  const r = C.csRuns[S.cs], b = C.csRuns[2], sets = S.cs === 2 ? [[b.shore, "--s1", "calibrated run"]] : [[b.shore, "--axis", "calibrated run"], [r.shore, "--s1", "Cs = " + csTxt(r.cs)]];
  const all = C.csRuns.flatMap((q) => q.shore.slice(37)), { g, x } = lines("#csl", 270, sets, Math.min(...all) - 5, Math.max(...all) + 5, "Shoreline change through the hotspot for the chosen coefficient", 38);
  g.svg.insertBefore(el("rect", { x: x(77.5), y: g.y0, width: x(41.5) - x(77.5), height: g.y1 - g.y0, fill: css("--storm") }), g.svg.firstChild);
  g.add("text", { x: x(77) + 6, y: g.y0 + 14 }, "Dune hotspot"); legend("#csl-legend", sets.map(([, c, l]) => [css(c), l, 1]));
  $("#csl-sub").textContent = "Net change over the two years, metres. Positive is seaward.";
}

/* ---------- storm lab: hourly dune module (Stockdon runup, Larson impact), two substeps per hour ---------- */
const SPY = 365 * 86400;
function storm(p) {
  const maxslope = 1 / 15, A = 0.2, cs = 7.5e-5, h0 = 5.7, sub = 2, dt = 1 / 24 / 365 / sub;
  let wb = p.wb, qs = 0, ql = 0, twl = -9, ret = 0, over = false, hit = false;
  const df = p.foot * Math.min(maxslope / (p.foot / wb), 1), DH = Math.max(p.crest, df + 0.2) - df, sq = Math.sqrt(p.hs * 9.81 / (2 * Math.PI) * p.tp ** 2);
  for (let k = 0; k < p.dur * sub; k++) {
    const sl = Math.min(df / Math.max(wb, 1e-3), 0.5), R = 2 * 1.1 * sq * (0.35 * sl + Math.sqrt(0.563 * sl * sl + 0.004) / 2), e = p.swl + R - df;
    twl = Math.max(twl, p.swl + R);
    if (e <= 0) continue;
    hit = true; const q = Math.min(4 * cs * e * Math.min(e, DH) / p.tp * SPY, 5 * DH / dt), a = Math.max(e / DH - 1, 0) / A;
    if (a > 0) over = true;
    const s = q / (1 + a), l = q * a / (1 + a); qs += s * dt; ql += l * dt; ret += (s + l) / DH * dt; wb += s / h0 * dt + (s + l) / DH * dt;
  }
  return { twl, qs, ql, ret, df, DH, regime: over ? 2 : hit ? 1 : 0 };
}
const form = $("#lab-form");
function drawLab() {
  const p = {}; for (const i of form.querySelectorAll("input")) { p[i.name] = +i.value; i.previousElementSibling.textContent = `${num(+i.value, +i.step < 1 ? 1 : 0)} ${i.dataset.u}`; }
  p.crest = Math.max(p.crest, p.foot + 0.3); const r = storm(p);
  $("#lab-regime").textContent = ["The dune is out of reach", "Waves cut the dune front", "Water passes over the crest"][r.regime];
  $("#lab-why").textContent = ["Runup stops below the dune foot, so nothing erodes.", "Runup passes the dune foot. The eroded sand goes to the beach.", "Part of the eroded sand is carried landward and lost to the beach."][r.regime];
  $("#l-twl").textContent = num(r.twl) + " m"; $("#l-ret").textContent = num(r.ret) + " m"; $("#l-qs").textContent = num(r.qs) + " m³/m"; $("#l-ql").textContent = num(r.ql) + " m³/m";
  const g = stage("#profile", 340, [12, 10, 30, 44]), W = 75, x = lin(-35, p.wb + W, g.x0, g.x1), y = lin(-2.5, Math.max(8, r.twl + 0.5, p.crest + 0.8), g.y1, g.y0), top = Math.max(8, r.twl + 0.5, p.crest + 0.8);
  g.svg.setAttribute("aria-label", "Cross-section of beach and dune showing how high the water reaches");
  const face = 6, slope = p.foot / p.wb, dx = Math.min(r.ret, W - face - 4), end = p.wb + W, bed = Math.max(-2.5, -35 * slope);
  yAxis(g, y, -2.5, top, " m", 6);
  g.add("path", { d: path([[x(-35), y(p.swl)], [x(clamp(p.swl / slope, -35, p.wb)), y(p.swl)], [x(0), y(0)], [x(-35), y(bed)]].slice(0, p.swl > 0 ? 4 : 2)) + (p.swl > 0 ? "Z" : `L${x(-35)} ${y(bed)}Z`), fill: css("--s1"), "fill-opacity": 0.35 });
  g.add("path", { d: path([[x(-35), y(bed)], [x(0), y(0)], [x(p.wb), y(p.foot)], [x(p.wb + face), y(p.crest)], [x(end), y(p.crest)], [x(end), g.y1], [x(-35), g.y1]]) + "Z", fill: css("--sand") });
  if (dx > 0.05) g.add("path", { d: path([[x(p.wb), y(p.foot)], [x(p.wb + face), y(p.crest)], [x(p.wb + face + dx), y(p.crest)], [x(p.wb + dx), y(p.foot)]]) + "Z", fill: css("--s2") });
  g.add("path", { d: path([[x(-35), y(bed)], [x(0), y(0)], [x(p.wb), y(p.foot)], [x(p.wb + face), y(p.crest)], [x(end), y(p.crest)]]), fill: "none", stroke: css("--sand-line"), "stroke-width": 2 });
  g.add("line", { x1: g.x0, x2: g.x1, y1: y(r.twl), y2: y(r.twl), stroke: css("--s1"), "stroke-width": 2 });
  g.add("text", { x: g.x0 + 4, y: y(r.twl) - 7, class: "strong" }, "Highest water reach");
  if (dx > 0.05) { const lx = x(p.wb + face + dx / 2), right = lx > g.x1 - 60; g.add("text", { x: right ? g.x1 : lx, y: y((p.foot + p.crest) / 2) + 4 + (r.ret < 14 ? 34 : 0), "text-anchor": right ? "end" : "middle", class: "strong" }, r.ret < 14 ? "" : "Eroded"); }
  g.add("text", { x: x(p.wb / 2), y: g.y1 + 20, "text-anchor": "middle" }, "Beach"); g.add("text", { x: x(p.wb + W * 0.6), y: g.y1 + 20, "text-anchor": "middle" }, "Dune"); g.add("text", { x: g.x0, y: g.y1 + 20 }, "Sea");
}

/* ---------- drivers ---------- */
const DRV = [["qs", "Sand removed from the dune", "0.73", "m³/m"], ["dur", "Storm duration", "0.48", "h"], ["twl", "Highest water reach", "weak", "m"], ["rms", "Average wave height", "< 0.48", "m"], ["dir", "Peak wave direction", "0.04", "°"], ["berm", "Beach width before the storm", "0.02", "m"]];
function drawDrivers() {
  $("#drv tbody").replaceChildren(...DRV.map(([k, l, pv]) => {
    const tr = document.createElement("tr"); tr.setAttribute("aria-selected", k === S.drv);
    const cells = [document.createElement("td"), document.createElement("td"), document.createElement("td"), document.createElement("td")], b = document.createElement("button");
    b.type = "button"; b.textContent = l; b.setAttribute("aria-pressed", k === S.drv); b.onclick = () => { S.drv = k; drawDrivers(); $(`#drv tr[aria-selected=true] button`).focus({ preventScroll: true }); };
    const s = document.createElement("span"); s.className = "bar"; s.style.width = C.cor[k] / 0.8 * 100 + "%";
    cells[0].append(b); cells[1].append(s); cells[2].textContent = pv; cells[3].textContent = num(C.cor[k], 2); tr.append(...cells); return tr;
  }));
  const [k, l, , u] = DRV.find((d) => d[0] === S.drv), g = stage("#scatter", 360, [10, 12, 44, 48]), xs = C.sr[k], ys = C.sr.retreat;
  const xl = Math.min(...xs), xh = Math.max(...xs), p = (xh - xl) * 0.04, yl = Math.min(...ys) - 1, yh = Math.max(...ys) + 1, x = lin(xl - p, xh + p, g.x0, g.x1), y = lin(yl, yh, g.y1, g.y0);
  g.svg.setAttribute("aria-label", `Dune retreat against ${l.toLowerCase()}`); yAxis(g, y, yl, yh, " m", 6);
  ticks(xl, xh, 6).forEach((v) => g.add("text", { x: x(v), y: g.y1 + 18, "text-anchor": "middle", class: "tick" }, num(v, xh - xl < 4 ? 1 : 0)));
  g.add("text", { x: (g.x0 + g.x1) / 2, y: g.y1 + 38, "text-anchor": "middle" }, `${l} (${u})`);
  const f = document.createDocumentFragment(); xs.forEach((v, i) => f.append(el("circle", { cx: x(v).toFixed(1), cy: y(ys[i]).toFixed(1), r: 3.5, fill: css("--s1"), "fill-opacity": 0.35 }))); g.svg.append(f);
  const m = g.add("circle", { r: 7, fill: "none", stroke: css("--ink"), "stroke-width": 2, visibility: "hidden" }), o = g.add("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0, fill: "transparent" });
  hover(o, (ev) => { const q = px(ev, g.svg); let b = 0, bd = 1e9; xs.forEach((v, i) => { const d = (x(v) - q[0]) ** 2 + (y(ys[i]) - q[1]) ** 2; if (d < bd) { bd = d; b = i; } }); m.setAttribute("cx", x(xs[b])); m.setAttribute("cy", y(ys[b])); m.setAttribute("visibility", "visible"); const st = C.storms[C.sr.storm[b] - 1]; showTip(ev, `Storm ${st.n}, ${fmtD(st.a)}, T${C.sr.tr[b]}`, [[num(ys[b]) + " m", "dune retreat"], [num(xs[b]) + " " + u, l.toLowerCase()]]); });
  o.addEventListener("pointerleave", () => m.setAttribute("visibility", "hidden"));
  $("#sc-title").textContent = `Dune retreat against ${l.toLowerCase()}, r = ${num(C.cor[k], 2)}`;
}

/* ---------- validation ---------- */
function drawVal() {
  const mod = [...Array(N).keys()].map((i) => at("shore", ND - 1, i)), all = mod.concat(C.lidar);
  const sets = [[C.lidar, "--ink", "measured by LiDAR"], [mod, "--s1", "model"]];
  lines("#val", 300, sets, Math.min(...all) - 5, Math.max(...all) + 5, "Modelled and measured net shoreline change"); legend("#val-legend", sets.map(([, c, l]) => [css(c), l[0].toUpperCase() + l.slice(1), 1]));
}
function table(sel, head, rows) {
  const t = $(sel), mk = (tag, cells) => { const r = document.createElement("tr"); cells.forEach((c) => { const d = document.createElement(tag); d.textContent = c; r.append(d); }); return r; };
  const h = document.createElement("thead"), b = document.createElement("tbody"); h.append(mk("th", head)); b.append(...rows.map((r) => mk("td", r))); t.replaceChildren(h, b);
}
const HEAD = ["Transect", "Dune foot height (m)", "Dune crest height (m)", "Beach width 2009 (m)", "Shoreline change, model (m)", "Shoreline change, LiDAR (m)", "Dune foot change, model (m)", "Alongshore drift (m3/m)", "Dune to beach (m3/m)", "Washed over (m3/m)"];
const ROWS = [...Array(N).keys()].map((i) => { const e = (NW - 1) * N + i; return ["T" + (i + 1), C.foot[i], C.crest[i], C.berm[i], at("shore", ND - 1, i).toFixed(1), C.lidar[i].toFixed(1), at("dune", ND - 1, i).toFixed(1), CUM.dSds[e].toFixed(1), CUM.qs[e].toFixed(1), CUM.ql[e].toFixed(1)]; });

/* ---------- state ---------- */
function set(ch) {
  const old = { ...S }; Object.assign(S, ch);
  $("#day").value = S.day; $("#date").textContent = fmtD(S.day); $("#day").setAttribute("aria-valuetext", fmtD(S.day)); $("#tr").value = S.tr;
  document.querySelectorAll("[data-metric]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.metric === S.metric));
  document.querySelectorAll("[data-stop]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.stop - 1 === S.tr));
  paintMap(); if (old.metric !== S.metric) drawHeat(); else paintHeat();
  if (old.tr !== S.tr) drawSeries(); else paintSeries();
  if (old.tr !== S.tr || week() !== lastWeek) drawBudget();
}
let raf = 0, last = 0, fd = 0;
function stop() { cancelAnimationFrame(raf); raf = 0; $("#play").textContent = "Play 2009–2011"; }
function step(ts) { if (last) fd += (ts - last) * 0.045; last = ts; if (fd >= ND - 1) { set({ day: ND - 1 }); return stop(); } const d = Math.floor(fd); if (d !== S.day) set({ day: d }); raf = requestAnimationFrame(step); }
$("#play").onclick = () => { if (raf) return stop(); fd = S.day >= ND - 1 ? 0 : S.day; last = 0; $("#play").textContent = "Pause"; raf = requestAnimationFrame(step); };
$("#day").max = ND - 1; $("#day").oninput = (e) => { stop(); set({ day: +e.target.value }); };
$("#tr").append(...[...Array(N).keys()].reverse().map((i) => new Option("T" + (i + 1), i))); $("#tr").onchange = (e) => set({ tr: +e.target.value });
document.querySelectorAll("[data-metric]").forEach((b) => (b.onclick = () => set({ metric: b.dataset.metric })));
document.querySelectorAll("[data-stop]").forEach((b) => (b.onclick = () => set({ tr: +b.dataset.stop - 1 })));
form.addEventListener("input", drawLab); form.addEventListener("reset", () => setTimeout(drawLab)); form.addEventListener("submit", (e) => e.preventDefault());
$("#csv").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[HEAD, ...ROWS].map((r) => r.map((c) => (/,/.test(c) ? `"${c}"` : c)).join(",")).join("\n")], { type: "text/csv" })); a.download = "culatra_transects.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); };
$("#copy").onclick = async (e) => { try { await navigator.clipboard.writeText($("#cite").textContent); e.target.textContent = "Copied"; } catch { getSelection().selectAllChildren($("#cite")); e.target.textContent = "Selected, press Ctrl+C"; } setTimeout(() => (e.target.textContent = "Copy citation"), 2500); };

function drawAll() {
  readRamp(); $("#ramp").style.background = `linear-gradient(90deg, ${[-50, -30, -15, -5, 0, 5, 15, 30, 50].map(col).join()})`;
  legend("#budget-legend", [[css("--s1"), "Alongshore drift"], [css("--s2"), "From the dune"], [css("--s3"), "Wind to the dune"], [css("--s4"), "Washed over the dune"]]);
  drawMap(); drawHeat(); drawSeries(); drawBudget(); drawCs(); drawCsl(); drawLab(); drawDrivers(); drawVal(); set({});
}
const theme = (m) => { document.documentElement.dataset.theme = m; $("#theme").textContent = m === "dark" ? "Light mode" : "Dark mode"; };
let saved = null; try { saved = localStorage.getItem("theme"); } catch { /* storage blocked */ }
theme(saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
$("#theme").onclick = () => { const m = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; theme(m); try { localStorage.setItem("theme", m); } catch { /* storage blocked */ } drawAll(); };
table("#table", HEAD, ROWS);
drawAll();
let rw = innerWidth, rt; addEventListener("resize", () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rt); rt = setTimeout(drawAll, 120); });
})();
