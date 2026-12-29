// Animated breakwater cross-section. Levels, slope and rock size are to scale; the water motion is illustrative.
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;

function fitCanvas(cv) {
  const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  }
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  return { c, w, h, d };
}

// Repeatable random numbers, so the rocks keep their shapes while sizes change
function seeded(n) { return () => (n = (n * 16807) % 2147483647) / 2147483647; }

class Scene {
  constructor(id, opts) {
    this.cv = document.getElementById(id);
    this.o = { Hs: 4.56, cot: 2, D50: 1.45, top: 18.04, q: 0, fx: 0.7, tall: 27, span: 60, labels: true, ...opts };
    this.drops = []; this.visible = false; this.last = 0; this.clock = 2.2; this.key = '';
    this.sizeWatch = new ResizeObserver(() => { this.key = ''; this.draw(0); });
    this.sizeWatch.observe(this.cv);
    this.viewWatch = new IntersectionObserver(e => {
      const was = this.visible; this.visible = e[0].isIntersecting;
      if (this.visible && !was && !STILL) requestAnimationFrame(t => { this.last = t; this.loop(t); });
    });
    this.viewWatch.observe(this.cv);
  }
  set(o) { Object.assign(this.o, o); this.key = ''; if (STILL || !this.visible) this.draw(0); }
  loop(t) {
    if (!this.visible) return;
    const dt = Math.min((t - this.last) / 1000, 0.05); this.last = t; this.clock += dt; this.draw(dt);
    requestAnimationFrame(n => this.loop(n));
  }
  X(x) { return this.ox + x * this.s; }
  Y(z) { return this.oy - z * this.s; }

  structure(w, h, d) { // rock and concrete, redrawn only when the design changes
    const o = this.o, off = this.off = document.createElement('canvas');
    off.width = w * d; off.height = h * d;
    const c = off.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
    const X = x => this.X(x), Y = z => this.Y(z), crest = o.top - 2, slab = o.top - 6.5, D = o.D50;
    const run = (crest - BED) * o.cot, L = Math.hypot(o.cot, 1), rnd = seeded(77);
    const poly = (pts, fill) => { c.beginPath(); pts.forEach(([x, z], i) => i ? c.lineTo(X(x), Y(z)) : c.moveTo(X(x), Y(z))); c.closePath(); c.fillStyle = fill; c.fill(); };
    const rearRun = (slab - BED) * 2;
    // core
    poly([[-run, BED], [0, crest], [5, crest], [5, slab], [13, slab], [13 + rearRun, BED]], '#57514a');
    const rock = (x, z, r, base) => {
      const n = 7, a0 = rnd() * 6.3, p = [];
      for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, k = r * (0.84 + rnd() * 0.3); p.push([X(x + Math.cos(a) * k), Y(z + Math.sin(a) * k)]); }
      const tone = base + rnd() * 13;
      c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath();
      c.fillStyle = `hsl(32 9% ${tone}%)`; c.fill();
      if (r * this.s > 4) { // lit upper face
        c.save(); c.clip(); c.beginPath(); c.ellipse(X(x - r * .3), Y(z + r * .45), r * this.s * .85, r * this.s * .6, -.4, 0, 7);
        c.fillStyle = `hsl(36 14% ${tone + 11}%)`; c.fill(); c.restore();
      }
    };
    const layer = (start, size, base) => {
      for (let row = 1; row >= 0; row--) {
        const dep = start + (row + .5) * size;
        for (let a = (row ? .5 : 0) * size; a < run / o.cot * L; a += size)
          rock((-a * o.cot + dep) / L, crest + (-a - dep * o.cot) / L, size * .58, base);
        for (let x = size * .7; x < 5 - size * .2; x += size) rock(x, crest - dep, size * .58, base);
      }
    };
    layer(2 * D, D / 2, 36);
    // rear armour, simplified
    for (let a = 0; a < rearRun; a += D) rock(13 + a, slab - a / 2 - D * .35, D * .56, 42);
    // toe
    const tx = -(crest + 3.5) * o.cot;
    for (let x = tx - 5; x < tx + 2; x += .7) for (let z = BED + .4; z < -3.4; z += .6) rock(x, z, .42, 40);
    layer(0, D, 50);
    // crown wall
    poly([[5, slab], [5, o.top], [6.3, o.top], [6.9, slab + 1.2], [13, slab + 1.2], [13, slab]], '#cfd6d3');
    poly([[5.9, o.top], [6.3, o.top], [6.9, slab + 1.2], [13, slab + 1.2], [13, slab], [6.4, slab]], '#a5b0ae');
    // a person, 1.75 m tall
    const px = X(10), pz = slab + 1.2, u = this.s;
    c.fillStyle = '#e0442e'; c.beginPath(); c.roundRect(px - .24 * u, Y(pz + 1.42), .48 * u, .72 * u, .14 * u); c.fill();
    c.fillStyle = '#0a2a30'; c.fillRect(px - .19 * u, Y(pz + .74), .16 * u, .74 * u); c.fillRect(px + .03 * u, Y(pz + .74), .16 * u, .74 * u);
    c.beginPath(); c.arc(px, Y(pz + 1.6), .16 * u, 0, 7); c.fill();
    // seabed
    c.fillStyle = '#b79f78'; c.fillRect(0, Y(BED), w, h);
    c.fillStyle = '#9d8662'; c.fillRect(0, Y(BED) + this.s * .9, w, h);
  }

  surface(x, t, front) {
    const a = this.o.Hs / 2, w = 2 * Math.PI / 6.5, k = 2 * Math.PI / 42;
    const p = k * (x - front) - w * t, near = Math.exp(-(((x - front) / 13) ** 2));
    return SWL + a * (Math.cos(p) + .28 * Math.cos(2 * p + .5)) * (1 - near * .25) + near * a * (.55 + 1.15 * Math.cos(w * t));
  }

  draw(dt) {
    const { c, w, h, d } = fitCanvas(this.cv), o = this.o, t = this.clock;
    if (!w || !h) return;
    const s = this.s = Math.min(h / o.tall, w / o.span);
    this.ox = w * o.fx; this.oy = h - 6.8 * s;
    const key = [w, h, JSON.stringify(o)].join();
    if (key !== this.key) { this.structure(w, h, d); this.key = key; }
    const Y = z => this.Y(z), wl = Y(SWL);

    let g = c.createLinearGradient(0, 0, 0, wl);
    g.addColorStop(0, '#0b3f47'); g.addColorStop(1, '#5fa3a3');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // distant swell
    [['#4c9294', 5.2, 90, .25, 2.1], ['#2f7c82', 3.4, 64, .4, 1.4]].forEach(([col, up, len, sp, amp], j) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, wl - up * s * .5 - Math.sin((x / s) * 6.283 / len + t * sp + j * 2) * amp * s * .5);
      c.lineTo(w, h); c.fill();
    });
    // sea in front of the wall
    const front = -(o.top - 2 - SWL) * o.cot, x0 = -this.ox / s, x1 = 5, pts = [];
    for (let x = x0; x <= x1; x += .5) pts.push([this.X(x), Y(this.surface(x, t, front))]);
    const water = () => { c.beginPath(); c.moveTo(0, h); pts.forEach(p => c.lineTo(...p)); c.lineTo(this.X(x1), h); c.closePath(); };
    g = c.createLinearGradient(0, wl - 4 * s, 0, h); g.addColorStop(0, '#16808a'); g.addColorStop(1, '#08343c');
    water(); c.fillStyle = g; c.fill();
    c.strokeStyle = '#eefaf7'; c.lineWidth = Math.max(2, s * .2); c.lineJoin = 'round';
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke();
    c.drawImage(this.off, 0, 0, w, h);
    // foam where the water meets the rock
    const up = this.surface(front, t, front), fx = -(o.top - 2 - up) * o.cot;
    if (up < o.top - 2) {
      c.fillStyle = '#f4fffc';
      for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(this.X(fx - i * .55 + .3), Y(up) + Math.sin(i * 2 + t * 3) * s * .22, s * (.52 - i * .04), 0, 7); c.fill(); }
    }
    // spray over the wall; more droplets for more overtopping
    const lps = o.q * 1000;
    if (lps > .05 && Math.cos(2 * Math.PI / 6.5 * t) > .75 && dt) {
      const n = Math.min(12, 1.5 + 2.2 * Math.log10(lps / .05));
      for (let i = 0; i < n * dt * 40; i++) this.drops.push({ x: 4.6 - Math.random() * 2, z: o.top - .8 + Math.random(), u: 2 + Math.random() * 6, v: 3 + Math.random() * 5, r: .08 + Math.random() * .2 });
    }
    c.fillStyle = '#f4fffc';
    this.drops = this.drops.filter(p => {
      p.x += p.u * dt; p.z += p.v * dt; p.v -= 9.81 * dt;
      c.beginPath(); c.arc(this.X(p.x), Y(p.z), p.r * s, 0, 7); c.fill();
      return p.z > (p.x < 13 ? o.top - 5.3 : BED) && p.x < 40;
    });
    if (o.labels) this.label(c, w);
  }

  label(c, w) {
    const o = this.o, f = z => (z < 0 ? '−' : '+') + Math.abs(z).toFixed(1) + ' m';
    c.font = '600 15px Barlow, sans-serif'; c.textBaseline = 'middle';
    const tag = (text, x, y, right) => {
      const tw = c.measureText(text).width + 14; x = Math.max(4, Math.min(w - tw - 4, right ? x - tw : x));
      c.fillStyle = '#072c33'; c.fillRect(x, y - 13, tw, 26); c.fillStyle = '#fff'; c.fillText(text, x + 7, y + 1);
    };
    const wx = this.X(6.6);
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(this.X(5), this.Y(o.top)); c.lineTo(wx + 12, this.Y(o.top)); c.stroke();
    tag(w < 560 ? f(o.top) : 'Wall top ' + f(o.top), wx + 12, this.Y(o.top));
    tag((w < 560 ? 'Water ' : 'Storm water level ') + f(SWL), 12, this.Y(SWL) + this.s * 3.4);
    if (this.s * 1.8 > 14) tag('Seabed ' + f(BED), 12, this.Y(BED) + this.s * .9);
  }
}
