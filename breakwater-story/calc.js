// Design formulas, ported from the project's SMath worksheets. SI units throughout.
const G = 9.81, RHO_R = 2640, RHO_W = 1025, SWL = 6.04, BED = -5;
const DELTA = RHO_R / RHO_W - 1;

// Rock Manual damage limits for the 1/1000-year storm, by slope 1:cot
const SD = [[1.5, 5], [2, 6], [3, 9], [4, 12]];
function damageLimit(cot) {
  for (let i = 1; i < SD.length; i++) {
    const [a, A] = SD[i - 1], [b, B] = SD[i];
    if (cot <= b) return A + (B - A) * (cot - a) / (b - a);
  }
  return 12;
}

const breaker = (Hs, T, cot, g = G) => (1 / cot) / Math.sqrt(2 * Math.PI * Hs / (g * T * T));

// Van der Meer rock armour stability
function armour({ Hs, Tm, cot, hours, P }) {
  const tan = 1 / cot, xi = breaker(Hs, Tm, cot), N = hours * 3600 / Tm;
  const xiCr = (6.2 * P ** 0.31 * Math.sqrt(tan)) ** (1 / (P + 0.5));
  const dmg = (damageLimit(cot) / Math.sqrt(N)) ** 0.2;
  const plunging = xi < xiCr;
  const Ns = plunging ? 6.49 * P ** 0.18 * dmg * xi ** -0.5
                      : 0.97 * P ** -0.13 * dmg * Math.sqrt(cot) * xi ** P;
  const D50 = Hs / (DELTA * Ns);
  return { D50, M50: RHO_R * D50 ** 3, xi, xiCr, N, plunging };
}

// EurOtop (2016) mean overtopping, m3/s per m. The lower of the two equations applies.
const T_OVER = Hs => 4.9 * Math.sqrt(Hs); // period relation used in the freeboard worksheet
function overtopping({ Hs, Rc, cot = 2, gf = 0.55, Tm = T_OVER(Hs) }) {
  const xi = breaker(Hs, Tm, cot), k = Math.sqrt(G * Hs ** 3), r = Math.max(Rc, 0);
  const plunging = k * 0.023 / Math.sqrt(1 / cot) * xi * Math.exp(-((2.7 * r / (xi * Hs * gf)) ** 1.3));
  const surging = k * 0.09 * Math.exp(-((1.5 * r / (Hs * gf)) ** 1.3));
  return { plunging, surging, q: Math.min(plunging, surging) };
}
// Freeboard at which the chosen equation gives q
function freeboard({ Hs, q = 0.005, cot = 2, gf = 0.55, Tm = T_OVER(Hs), eq }) {
  const xi = breaker(Hs, Tm, cot), k = Math.sqrt(G * Hs ** 3);
  return eq === 'plunging'
    ? xi * Hs * gf / 2.7 * Math.log(k * 0.023 / Math.sqrt(1 / cot) * xi / q) ** (1 / 1.3)
    : Hs * gf / 1.5 * Math.log(k * 0.09 / q) ** (1 / 1.3);
}

// Crown wall loads: Molines & Medina overtopping, then Molines forces
function wallForce({ Hs, T, wall = 18, crest = 16.04, crestW = 5, face = 6.5, gf = 0.55 }) {
  const g = 9.807, h = SWL - BED, Rc = wall - SWL, Ac = crest - SWL, xi = breaker(Hs, T, 2, g);
  const lam = (1.2 - 0.05 * xi * Math.sqrt(Rc / Hs)) * (1 + 2 * Math.exp(-35 * Rc / h))
    * Math.max(0.95, 0.85 + 0.13 * crestW / Hs) * (0.85 + 0.15 * Ac / Rc) * Math.max(1, 1.2 - 0.5 * Rc / h);
  const Q = Math.exp(lam * (-1.6 - 2.6 * Rc / (Hs * gf))), L = Math.log10(Q);
  return { q: Q * Math.sqrt(g * Hs ** 3),
    F: (4.23 + 0.6 * L) * 0.5 * RHO_W * g * face ** 2,
    M: (1.27 + 0.18 * L) * RHO_W * g * face ** 3 };
}

// Wave height at the toe: log fit through the 20 SwanOne results
const toeHs = years => 0.0702 * Math.log(years) + 4.1188;

const MARCH = { Hs: 4.56, Tm: 5.8 * Math.sqrt(4.56), cot: 2, hours: 3, P: 0.3 };
const MAY = { Hs: 5.97, Tm: 4.6 * Math.sqrt(5.97), cot: 2, hours: 1, P: 0.37 };
const MIXED = { Hs: 5.97, Tm: 5.8 * Math.sqrt(5.97), cot: 2, hours: 3, P: 0.3 };
