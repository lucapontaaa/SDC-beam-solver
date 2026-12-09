// One-degree-of-freedom rigid systems with springs (Lecture 14: principle of minimum potential energy).
// Everything here is dimensionless: the load is λ = P / (load unit) and the energy is V / (energy unit),
// so the numbers do not depend on the values of k and l.

export type SystemId = 'rod' | 'arch';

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
  coord: 'θ' | 'α';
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
  /** horizontal coordinate of the equilibrium path diagram */
  pathX: (q: number) => number;
  pathXTex: string;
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
    trivial: false, pathXTex: '\\delta / l', plotRange: [-span, span] as [number, number], maxRatio: 1.6, yMin: -1.8,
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
  return roots.map((q) => {
    const d2V = sys.d2V(q, lambda);
    return { q, d2V, stability: classify(d2V) };
  });
}
