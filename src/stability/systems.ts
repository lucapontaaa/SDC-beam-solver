// One-degree-of-freedom rigid systems with springs (Lecture 14: principle of minimum potential energy).
// Everything here is dimensionless: the load is λ = P / (load unit) and the energy is V / (energy unit),
// so the numbers do not depend on the values of k and l.

export type SystemId = 'rod' | 'arch' | 'slider' | 'tworod';

export interface ArchParams {
  /** initial angle of the rods, in radians */
  alpha0: number;
  /** small-α₀ polynomial expansion instead of the exact energy */
  approx: boolean;
}

/** A curve of non-trivial equilibria, given as load λ(q) along the coordinate. */
export interface Branch { from: number; to: number; load: (q: number) => number }

export interface StabilitySystem {
  id: SystemId;
  name: string;
  /** symbol of the Lagrangian coordinate */
  coord: 'θ' | 'α' | 'φ';
  coordTex: string;
  /** range of the coordinate studied in the lecture */
  domain: [number, number];
  /** LaTeX of the unit of P (λ = P / unit) and of V */
  loadUnitTex: string;
  energyUnitTex: string;
  V: (q: number, lambda: number) => number;
  dV: (q: number, lambda: number) => number;
  d2V: (q: number, lambda: number) => number;
  /** critical (bifurcation) or limit (snap-through) load, in load units */
  ref: number;
  refKind: 'critical' | 'limit' | 'none';
  refTex: string;
  /** non-trivial branches; `trivial` adds the straight configuration q = 0, in equilibrium for every load */
  branches: Branch[];
  trivial: boolean;
  /** where the configurations in equilibrium for every load sit (default: q = 0) */
  trivialAt?: number[];
  /** domain ends that are equilibria too (φ = π when the range is (−π, π]) */
  fixedRoots?: number[];
  /** horizontal coordinate of the equilibrium path diagram */
  pathX: (q: number) => number;
  pathXTex: string;
  /** axis label of the equilibrium path diagram */
  pathLabel: string;
  /** name of the load parameter (P or F) */
  loadName: string;
  /** coordinate range drawn in the diagrams */
  plotRange: [number, number];
  /** slider and diagram range of P / ref, and lowest P / ref drawn */
  maxRatio: number;
  yMin: number;
}

const HALF_PI = Math.PI / 2;

/** Exact limit load of the two-rod arch, in units of kl: 4(1 − cos^{2/3}α₀)^{3/2}. */
export const archLimitLoad = ({ alpha0, approx }: ArchParams) =>
  approx ? (4 * alpha0 ** 3) / (3 * Math.sqrt(3)) : 4 * (1 - Math.cbrt(Math.cos(alpha0)) ** 2) ** 1.5;

/** Angle where stability changes (limit point): arccos(cos^{1/3}α₀), or α₀/√3 when approximated. */
export const archLimitAngle = ({ alpha0, approx }: ArchParams) =>
  approx ? alpha0 / Math.sqrt(3) : Math.acos(Math.cbrt(Math.cos(alpha0)));

export function arch(p: ArchParams): StabilitySystem {
  const c0 = Math.cos(p.alpha0), s0 = Math.sin(p.alpha0), a0 = p.alpha0;
  const span = Math.min(2.4 * a0, 1.5);
  const common = {
    id: 'arch' as const, name: 'Two-rod arch + spring', coord: 'α' as const, coordTex: '\\alpha',
    domain: [-HALF_PI, HALF_PI] as [number, number], loadUnitTex: 'kl', energyUnitTex: 'kl^2',
    ref: archLimitLoad(p), refKind: 'limit' as const, refTex: 'P_{lim}',
    trivial: false, pathXTex: '\\delta / l', pathLabel: 'δ / l, downward displacement of B', loadName: 'P', plotRange: [-span, span] as [number, number], maxRatio: 1.6, yMin: -1.8,
  };
  if (p.approx)
    return {
      ...common,
      V: (a, L) => 0.5 * (a * a - a0 * a0) ** 2 + L * (a - a0),
      dV: (a, L) => 2 * a * (a * a - a0 * a0) + L,
      d2V: (a) => 6 * a * a - 2 * a0 * a0,
      branches: [{ from: -HALF_PI, to: HALF_PI, load: (a) => 2 * (a0 * a0 - a * a) * a }],
      pathX: (a) => a0 - a,
    };
  return {
    ...common,
    V: (a, L) => 2 * (Math.cos(a) - c0) ** 2 + L * (Math.sin(a) - s0),
    dV: (a, L) => -4 * (Math.cos(a) - c0) * Math.sin(a) + L * Math.cos(a),
    d2V: (a, L) => 4 * Math.sin(a) ** 2 - 4 * (Math.cos(a) - c0) * Math.cos(a) - L * Math.sin(a),
    branches: [{ from: -HALF_PI, to: HALF_PI, load: (a) => 4 * (Math.cos(a) - c0) * Math.tan(a) }],
    pathX: (a) => s0 - Math.sin(a),
  };
}

/** Spring from a pin O to a slider on a vertical guide at distance L, vertical load F on the slider.
 *  φ is the angle of the spring below the horizontal, unloaded at φ₀; λ = F/(KL), V in units of KL². */
export const sliderLimitLoad = ({ alpha0, approx }: ArchParams) =>
  approx ? alpha0 ** 3 / (3 * Math.sqrt(3)) : (Math.cos(alpha0) ** (-2 / 3) - 1) ** 1.5;
export const sliderLimitAngle = archLimitAngle;

export function slider(p: ArchParams): StabilitySystem {
  const f0 = p.alpha0, c0 = Math.cos(f0), t0 = Math.tan(f0);
  const span = Math.min(2.4 * f0, 1.4);
  const sec = (q: number) => 1 / Math.cos(q);
  const common = {
    id: 'slider' as const, name: 'Inclined spring on a guide', coord: 'φ' as const, coordTex: '\\varphi',
    domain: [-HALF_PI, HALF_PI] as [number, number], loadUnitTex: 'KL', energyUnitTex: 'KL^2',
    ref: sliderLimitLoad(p), refKind: 'limit' as const, refTex: 'F_{lim}',
    trivial: false, pathXTex: '\\delta / L', pathLabel: 'δ / L, upward displacement of the slider', loadName: 'F',
    plotRange: [-span, span] as [number, number], maxRatio: 1.6, yMin: -1.8,
  };
  if (p.approx)
    return {
      ...common,
      V: (q, L) => 0.125 * (q * q - f0 * f0) ** 2 + L * (q - f0),
      dV: (q, L) => 0.5 * q * (q * q - f0 * f0) + L,
      d2V: (q) => 0.5 * (3 * q * q - f0 * f0),
      branches: [{ from: -HALF_PI, to: HALF_PI, load: (q) => 0.5 * q * (f0 * f0 - q * q) }],
      pathX: (q) => f0 - q,
    };
  return {
    ...common,
    V: (q, L) => 0.5 * (sec(q) - 1 / c0) ** 2 + L * (Math.tan(q) - t0),
    dV: (q, L) => (sec(q) - 1 / c0) * sec(q) * Math.tan(q) + L * sec(q) ** 2,
    d2V: (q, L) => {
      const S = sec(q), T = Math.tan(q);
      return S * S * T * T + (S - 1 / c0) * (S * T * T + S ** 3) + 2 * L * S * S * T;
    },
    branches: [{ from: -HALF_PI, to: HALF_PI, load: (q) => Math.sin(q) / c0 - Math.tan(q) }],
    pathX: (q) => t0 - Math.tan(q),
  };
}

export type Stability = 'stable' | 'unstable' | 'critical';
export interface Equilibrium { q: number; d2V: number; stability: Stability }

export const classify = (d2V: number): Stability => (d2V > 1e-9 ? 'stable' : d2V < -1e-9 ? 'unstable' : 'critical');

/** Every equilibrium q (V′(q) = 0) inside the domain at load λ, from left to right. */
export function equilibria(sys: StabilitySystem, lambda: number, samples = 4000): Equilibrium[] {
  const [a, b] = sys.domain;
  const lo = a + 1e-9, hi = b - 1e-9;
  const f = (q: number) => sys.dV(q, lambda);
  const roots: number[] = [];
  // sample on a grid that contains q = 0 exactly, where the straight configuration lives
  const qs: number[] = [];
  for (let i = 0; i <= samples; i++) qs.push(lo + ((hi - lo) * i) / samples);
  qs.push(0);
  qs.sort((x, y) => x - y);
  let prev = qs[0], fp = f(prev);
  if (fp === 0) roots.push(prev);
  for (let i = 1; i < qs.length; i++) {
    const x = qs[i], fx = f(x);
    if (x === prev) continue;
    if (fx === 0) roots.push(x);
    else if (fp !== 0 && Math.sign(fx) !== Math.sign(fp)) {
      let l = prev, r = x, fl = fp;
      for (let k = 0; k < 100; k++) {
        const m = (l + r) / 2, fm = f(m);
        if (fm === 0) { l = r = m; break; }
        if (Math.sign(fm) === Math.sign(fl)) { l = m; fl = fm; } else r = m;
      }
      roots.push((l + r) / 2);
    }
    prev = x; fp = fx;
  }
  for (const q of sys.fixedRoots ?? [])
    if (Math.abs(f(q)) < 1e-9 && !roots.some((r) => Math.abs(r - q) < 1e-6)) roots.push(q);
  return roots.map((q) => {
    const d2V = sys.d2V(q, lambda);
    return { q, d2V, stability: classify(d2V) };
  });
}
