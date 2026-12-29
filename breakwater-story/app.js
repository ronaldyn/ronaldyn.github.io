{
const $ = id => document.getElementById(id);
const f = (n, d = 1) => n.toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d });

// Buttons where one is pressed at a time
function choices(id, items, pick, start) {
  const box = $(id);
  const press = i => [...box.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  items.forEach(([label, value], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = () => { press(i); pick(value); };
    box.append(b);
  });
  press(start);
  return press;
}
function sliders(id, list, state, changed) {
  $(id).innerHTML = list.map(s => `<div class="slider"><label for="${id}-${s.k}"><span>${s.name}</span><output for="${id}-${s.k}"></output></label><input type="range" id="${id}-${s.k}" min="${s.min}" max="${s.max}" step="${s.step}"></div>`).join('');
  const show = () => list.forEach(s => {
    const e = $(`${id}-${s.k}`), text = s.text(state[s.k]);
    e.value = state[s.k]; e.setAttribute('aria-valuetext', text); e.previousElementSibling.lastElementChild.textContent = text;
  });
  list.forEach(s => $(`${id}-${s.k}`).oninput = e => { state[s.k] = +e.target.value; show(); changed(true); });
  show();
  return show;
}

/* Hero */
new Scene('hero', { tall: 40, span: 62, fx: .66, q: .0015, labels: false });

/* Storms: Hm0 2 km offshore, Hm0 at the toe from SwanOne */
const storms = [[8.32,4.291],[8.1,4.318],[8,4.25],[7.85,4.25],[7.65,4.242],[7.5,4.285],[7.45,4.193],[7.3,4.288],[7.2,4.25],[7.1,4.365],[7.05,4.18],[7.04,4.23],[6.95,4.265],[6.9,4.267],[6.86,4.221],[6.75,4.035],[6.7,4.283],[6.66,4.179],[6.55,4.192],[6.5,4.312]];
const offshore = { 1: 6.06, 50: 8.95, 100: 9.04, 500: 10.08, 1000: 10.53 };
let year = 500;
$('stormTable').innerHTML = '<thead><tr><th>Storm<th>2 km offshore (m)<th>At the breakwater (m)</thead><tbody>' + storms.map((s, i) => `<tr><td>${i + 1}<td>${f(s[0], 2)}<td>${f(s[1], 2)}`).join('') + '</tbody>';

function slopegraph() {
  const box = $('slopegraph'), W = box.clientWidth, H = Math.min(460, Math.max(340, W * .68)), l = 48, r = W - 48, t = 44, b = H - 18;
  const y = v => b - (v - 3) / 8 * (b - t), off = offshore[year], toe = toeHs(year);
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Twenty storms: wave heights of 6.5 to 8.3 metres offshore become 4.0 to 4.4 metres at the breakwater" font-size="15" fill="var(--ink)">
  <text x="${l}" y="18" font-weight="600">2 km offshore</text><text x="${r}" y="18" text-anchor="end" font-weight="600">At the breakwater</text>
  ${[4, 6, 8, 10].map(v => `<line x1="${l}" x2="${r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 10}" y="${y(v) + 5}" text-anchor="end" fill="var(--soft)">${v} m</text>`).join('')}
  ${storms.map(s => `<line x1="${l}" y1="${y(s[0])}" x2="${r}" y2="${y(s[1])}" stroke="var(--sea)" stroke-width="2" opacity=".5"/>`).join('')}
  <line x1="${l}" y1="${y(off)}" x2="${r}" y2="${y(toe)}" stroke="var(--buoy)" stroke-width="4"/>
  <circle cx="${l}" cy="${y(off)}" r="6" fill="var(--buoy)" stroke="#fff" stroke-width="2"/><circle cx="${r}" cy="${y(toe)}" r="6" fill="var(--buoy)" stroke="#fff" stroke-width="2"/>
  <text x="${l + 16}" y="${y(off) - 9}" font-weight="600">1-in-${year.toLocaleString('en')}-year storm</text>
  ${storms.map((s, i) => `<line data-i="${i}" x1="${l}" y1="${y(s[0])}" x2="${r}" y2="${y(s[1])}" stroke="transparent" stroke-width="12"/>`).join('')}
  </svg><div class="tip"></div>`;
  const tip = box.lastChild;
  box.onpointermove = e => {
    const i = e.target.dataset?.i; tip.style.opacity = i ? 1 : 0;
    if (!i) return;
    tip.textContent = `Storm ${+i + 1}: ${f(storms[i][0], 2)} m → ${f(storms[i][1], 2)} m`;
    const q = box.getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min(e.clientX - q.left + 12, W - tip.offsetWidth)) + 'px'; tip.style.top = e.clientY - q.top - 40 + 'px';
  };
  box.onpointerleave = () => tip.style.opacity = 0;
}
function setYear(v) {
  year = v; $('yOff').textContent = f(offshore[v]) + ' m'; $('yToe').textContent = f(toeHs(v)) + ' m';
  $('yText').textContent = v === 1 ? 'Even the storm you expect every year is near the limit of what this depth lets through.'
    : `Offshore, the waves are ${f(offshore[v] - 6.06)} m higher than in a yearly storm. At the breakwater they gain only ${f(toeHs(v) - toeHs(1))} m.`;
  slopegraph();
}
choices('years', [['1 year', 1], ['50 years', 50], ['100 years', 100], ['500 years', 500], ['1,000 years', 1000]], setYear, 3);
setYear(500);
const chartWatch = new ResizeObserver(() => { if ($('slopegraph').firstChild?.clientWidth !== +$('slopegraph').firstChild?.viewBox?.baseVal.width) slopegraph(); });
chartWatch.observe($('slopegraph'));

/* XBeach playback */
const dist = XB.x.map(x => Math.abs(x) * Math.SQRT2); // the grid runs at 45 degrees
const total = dist[dist.length - 1], end = dist.length - 1;
const slider = $('xt'); slider.max = XB.t.length - 1;
let frame = 14, playing = false, before = 0;
const bedAt = (i, k) => XB.zb[k + 1][i];
function drawXB() {
  const { c, w, h } = fitCanvas($('xb')); if (!w) return;
  const k = Math.floor(frame), X = d => d / total * w, Y = z => 14 + (14 - z) / 55 * (h - 40), H = XB.H[k], Z = XB.zs[k];
  c.clearRect(0, 0, w, h);
  const line = fn => dist.forEach((d, i) => i ? c.lineTo(X(d), Y(fn(i))) : c.moveTo(X(d), Y(fn(i))));
  const back = fn => { for (let i = end; i >= 0; i--) c.lineTo(X(dist[i]), Y(fn(i))); };
  const area = (a, b, col) => { c.beginPath(); line(a); back(b); c.closePath(); c.fillStyle = col; c.fill(); };
  area(i => Z[i], i => bedAt(i, k), '#0f6d78');
  area(i => Z[i] + H[i] / 2, i => Z[i] - H[i] / 2, '#d5ebe7');
  c.beginPath(); line(i => Z[i]); c.strokeStyle = '#0e7c86'; c.lineWidth = 2; c.stroke();
  area(i => bedAt(i, k), () => -60, '#b79f78');
  c.beginPath(); line(i => XB.zb[0][i]); c.setLineDash([6, 5]); c.strokeStyle = '#072c33'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
  c.fillStyle = '#e0442e'; c.fillRect(w - 6, Y(12), 6, Y(XB.zb[0][end]) - Y(12));
  c.font = '600 15px Barlow, sans-serif'; c.fillStyle = '#fff';
  c.fillText('2.9 km offshore', 12, 22); c.textAlign = 'right'; c.fillText('Breakwater', w - 14, 22); c.textAlign = 'left';
  c.fillStyle = '#072c33'; c.fillText('Original seabed', Math.min(w * .45, w - 130), Y(-31));
  const s = XB.t[k], drop = XB.zb[0][end - 1] - bedAt(end - 1, k);
  $('xtime').textContent = `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} min`;
  slider.value = k; slider.setAttribute('aria-valuetext', $('xtime').textContent);
  $('xnote').textContent = s < 1300 ? 'The first waves are still crossing the shelf. The water at the breakwater is calm.'
    : s < 2600 ? `The storm has arrived. Waves are ${f(H[0])} m offshore and ${f(H[end])} m at the breakwater.`
    : `In the model, the seabed at the breakwater is now ${f(drop)} m lower than it started. Real sand would not do this in six hours, so we only use the arrival, not the later wave heights.`;
}
function tick(t) {
  if (!playing) return;
  frame += Math.min(t - before, 100) / 1000 * (frame < 26 ? 5 : 22); before = t;
  if (frame >= XB.t.length - 1) { frame = XB.t.length - 1; stop(); }
  drawXB(); if (playing) requestAnimationFrame(tick);
}
function stop() { playing = false; $('play').textContent = 'Play'; }
$('play').onclick = () => {
  if (playing) return stop();
  if (frame >= XB.t.length - 1) frame = 0;
  playing = true; $('play').textContent = 'Pause'; requestAnimationFrame(t => { before = t; tick(t); });
};
slider.oninput = () => { stop(); frame = +slider.value; drawXB(); };
[['Before the storm', 3], ['Storm arrives', 14], ['After six hours', XB.t.length - 1]].forEach(([name, k]) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => { stop(); frame = k; drawXB(); }; $('jumps').append(b);
});
const xbWatch = new ResizeObserver(drawXB); xbWatch.observe($('xb'));

/* Rock armour */
const rock = { ...MARCH }, rockScene = new Scene('rockScene', { fx: .78 });
function drawRock(byHand) {
  const a = armour(rock), t = a.M50 / 1000;
  if (byHand) pressPreset(-1);
  $('rMass').textContent = f(t) + ' tonnes';
  $('rSize').textContent = `median rock, ${f(a.D50, 2)} m across`;
  $('rText').textContent = `That is about ${f(t / 1.5, t < 3 ? 1 : 0)} family cars per rock. ${rock.hours === 1 ? 'A 1-hour storm' : `A ${rock.hours}-hour storm`} brings ${f(a.N, 0)} waves.`;
  rockScene.set({ Hs: rock.Hs, cot: rock.cot, D50: a.D50 });
}
const pressPreset = choices('presets', [['March design', MARCH], ['May revision', MAY], ['May wave, March assumptions', MIXED]], p => { Object.assign(rock, p); showRock(); drawRock(); }, 0);
const showRock = sliders('rockSliders', [
  { k: 'Hs', name: 'Wave height', min: 3, max: 7, step: .01, text: v => f(v, 2) + ' m' },
  { k: 'Tm', name: 'Wave period', min: 8, max: 16, step: .1, text: v => f(v) + ' s' },
  { k: 'hours', name: 'Storm length', min: 1, max: 6, step: 1, text: v => v + ' h' },
  { k: 'cot', name: 'Slope', min: 1.5, max: 4, step: .1, text: v => '1:' + f(v) },
  { k: 'P', name: 'Permeability of the core', min: .1, max: .6, step: .01, text: v => f(v, 2) }], rock, drawRock);
drawRock();

/* Overtopping */
const top = { top: 18.04, Hs: 4.56 }, topScene = new Scene('topScene', { fx: .78 });
function drawTop() {
  const { q } = overtopping({ Hs: top.Hs, Rc: top.top - SWL }), l = q * 1000, need = SWL + freeboard({ Hs: top.Hs, eq: 'surging' });
  $('oQ').textContent = (l < .001 ? '< 0.001' : l < .1 ? f(l, 3) : l < 10 ? f(l) : f(l, 0)) + ' l/s';
  $('oBar').style.width = Math.max(1, Math.min(100, (Math.log10(Math.max(l, 1e-3)) + 3) / 6 * 100)) + '%';
  $('oBar').className = l > 5 ? 'over' : '';
  const gap = top.top - need;
  $('oText').textContent = gap >= 0 ? `Passes. This wave needs a top at +${f(need)} m, so there is ${f(gap)}\u00a0m to spare.` : `Too low. This wave needs a top at +${f(need)} m, ${f(-gap)}\u00a0m higher.`;
  topScene.set({ Hs: top.Hs, top: top.top, q });
}
sliders('topSliders', [
  { k: 'top', name: 'Top of the wall', min: 9, max: 20, step: .01, text: v => '+' + f(v) + ' m' },
  { k: 'Hs', name: 'Wave height', min: 3, max: 7, step: .01, text: v => f(v, 2) + ' m' }], top, drawTop);
drawTop();

/* March against May */
const m1 = wallForce({ Hs: MARCH.Hs, T: MARCH.Tm }), m2 = wallForce({ Hs: MAY.Hs, T: MAY.Tm });
$('bars').innerHTML = [['Wave height', MARCH.Hs, MAY.Hs, 2, 'm'], ['Push on the wall', m1.F / 1e3, m2.F / 1e3, 0, 'kN'], ['Overturning moment', m1.M / 1e3, m2.M / 1e3, 0, 'kNm']]
  .map(([n, a, b, d, u]) => `<div><h3>${n}</h3><p><span>March</span><b>${f(a, d)} ${u}</b></p><i style="width:${a / b * 100}%"></i><p><span>May</span><b>${f(b, d)} ${u}</b></p><i class="may" style="width:100%"></i><strong>+${f((b / a - 1) * 100, 0)}%</strong></div>`).join('');

$('lMass').textContent = `${f(armour(MIXED).M50 / 1000, 0)}-tonne rock, about twice as heavy`;
$('lTop').textContent = `+${f(SWL + freeboard({ Hs: 4.56, eq: 'surging' }))} m, not +18 m`;
}
