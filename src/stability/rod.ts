// A rigid rod pinned at its base with springs and dead loads chosen by the user (Lecture 14).
// θ is the angle from the vertical, clockwise positive: the point at height a moves to (a sinθ, a cosθ).
// V(θ) is a combination of six functions with exact symbolic coefficients in k, l, P, so V′, V″,
// the equilibrium path P_eq(θ) and the critical load are written exactly, as on paper.
import { Scalar, parseScalar } from '../algebra';
import type { Block, Step } from '../methods/types';
import type { StabilitySystem } from './systems';

export type RodRow =
  | { id: number; kind: 'rot'; value: string }
  | { id: number; kind: 'spring'; at: string; value: string; dir: 'h' | 'v' }
  | { id: number; kind: 'force'; at: string; value: string; dir: 'down' | 'up' | 'left' | 'right' }
  | { id: number; kind: 'couple'; value: string };

/** A row without its id (examples, tests). */
export type RodRowData = RodRow extends infer R ? (R extends RodRow ? Omit<R, 'id'> : never) : never;

export type RodItem =
  | { kind: 'rot'; k: Scalar }
  | { kind: 'spring'; at: Scalar; k: Scalar; dir: 'h' | 'v' }
  | { kind: 'force'; at: Scalar; P: Scalar; dir: 'down' | 'up' | 'left' | 'right' }
  | { kind: 'couple'; C: Scalar };

const P = Scalar.sym('P'), L = Scalar.sym('l');
const HALF = Scalar.num(1, 2);

/* ---------- parsing ---------- */

const prep = (src: string) => src.trim()
  .replace(/·|×/g, '*')
  .replace(/([kPl])(?=[kPl(])/g, '$1*')
  .replace(/(\d|\))\s*(?=[kPl(])/g, '$1*')
  .replace(/\^/g, '**');

function parse(src: string): Scalar | null {
  if (!src.trim()) return null;
  try { return parseScalar(prep(src)); } catch { return null; }
}

/** Position along the rod: a multiple of l in (0, l]. */
export function parsePosition(src: string): Scalar | null {
  const x = parse(src);
  if (!x || !x.isSingleTerm() || !x.div(L).isConstant()) return null;
  const v = x.div(L).evaluate();
  return v > 0 && v <= 1 + 1e-12 ? x : null;
}

const only = (x: Scalar, allowed: ('k' | 'P' | 'l')[]) =>
  (['F', 'q', 'm', 'EI', 'EA', 'phi0', 'delta', 'phi', 'x', 'k', 'P', 'l'] as const)
    .filter((s) => !allowed.includes(s as 'k' | 'P' | 'l'))
    .every((s) => { const d = x.degreeIn(s); return !d || (d.min === 0 && d.max === 0); });

/** Stiffness: k times a positive number, optionally with powers of l (k, 2k, k/l^2). */
export function parseStiffness(src: string): Scalar | null {
  const x = parse(src);
  if (!x || x.isZero() || !only(x, ['k', 'l'])) return null;
  const d = x.degreeIn('k')!;
  return d.min === 1 && d.max === 1 && x.evaluate() > 0 ? x : null;
}

/** Force: a positive multiple of P (P, 2P, P/2). */
export function parseForce(src: string): Scalar | null {
  const x = parse(src);
  if (!x || !x.isSingleTerm() || !x.div(P).isConstant()) return null;
  return x.evaluate() > 0 ? x : null;
}

/** Couple, counter-clockwise positive: a multiple of Pl (Pl, -Pl/2). */
export function parseCouple(src: string): Scalar | null {
  const x = parse(src);
  if (!x || !x.isSingleTerm() || !x.div(P.mul(L)).isConstant()) return null;
  return x;
}

export interface RodParse { items: RodItem[]; errors: { rowId: number; message: string }[] }

export function rowsToItems(rows: RodRow[]): RodParse {
  const items: RodItem[] = [], errors: RodParse['errors'] = [];
  const err = (rowId: number, message: string) => errors.push({ rowId, message });
  for (const r of rows) {
    if (r.kind === 'rot') {
      const k = parseStiffness(r.value);
      if (!k) err(r.id, `Stiffness "${r.value}" must be k times a positive number, e.g. k or 2k.`);
      else items.push({ kind: 'rot', k });
    } else if (r.kind === 'spring') {
      const at = parsePosition(r.at), k = parseStiffness(r.value);
      if (!at) err(r.id, `Height "${r.at}" must be between 0 and l, e.g. l or l/2.`);
      if (!k) err(r.id, `Stiffness "${r.value}" must be k times a positive number, e.g. k or k/2.`);
      if (at && k) items.push({ kind: 'spring', at, k, dir: r.dir });
    } else if (r.kind === 'force') {
      const at = parsePosition(r.at), F = parseForce(r.value);
      if (!at) err(r.id, `Height "${r.at}" must be between 0 and l, e.g. l or l/2.`);
      if (!F) err(r.id, `Force "${r.value}" must be a positive multiple of P, e.g. P or 2P; set the direction on the right.`);
      if (at && F) items.push({ kind: 'force', at, P: F, dir: r.dir });
    } else {
      const C = parseCouple(r.value);
      if (!C) err(r.id, `Couple "${r.value}" must be a multiple of Pl, e.g. Pl or -Pl/2 (counter-clockwise positive).`);
      else items.push({ kind: 'couple', C });
    }
  }
  return { items, errors };
}

/* ---------- energy as a combination of six functions ---------- */

export type Basis = 'T2' | 'S2' | 'C2' | 'C1' | 'S1' | 'T1';
export type Fn = 'one' | 'th' | 'sin' | 'cos' | 'sin2' | 'cos2' | 'thOverSin';
export type Trig = Partial<Record<Fn, Scalar>>;

const BASES: Basis[] = ['T2', 'S2', 'C2', 'C1', 'S1', 'T1'];
const BASIS_TEX: Record<Basis, string> = {
  T2: '\\theta^2', S2: '\\sin^2\\theta', C2: '(1 - \\cos\\theta)^2', C1: '(1 - \\cos\\theta)', S1: '\\sin\\theta', T1: '\\theta',
};
const BASIS_NUM: Record<Basis, (t: number) => number> = {
  T2: (t) => t * t, S2: (t) => Math.sin(t) ** 2, C2: (t) => (1 - Math.cos(t)) ** 2, C1: (t) => 1 - Math.cos(t), S1: Math.sin, T1: (t) => t,
};
const FN_TEX: Record<Fn, string> = {
  one: '', th: '\\theta', sin: '\\sin\\theta', cos: '\\cos\\theta', sin2: '\\sin 2\\theta', cos2: '\\cos 2\\theta', thOverSin: '\\dfrac{\\theta}{\\sin\\theta}',
};
const FN_NUM: Record<Fn, (t: number) => number> = {
  one: () => 1, th: (t) => t, sin: Math.sin, cos: Math.cos, sin2: (t) => Math.sin(2 * t), cos2: (t) => Math.cos(2 * t),
  thOverSin: (t) => (Math.abs(t) < 1e-8 ? 1 : t / Math.sin(t)),
};
const FN_ORDER: Fn[] = ['one', 'thOverSin', 'th', 'sin', 'sin2', 'cos', 'cos2'];
const D1: Record<Basis, [Fn, number][]> = {
  T2: [['th', 2]], S2: [['sin2', 1]], C2: [['sin', 2], ['sin2', -1]], C1: [['sin', 1]], S1: [['cos', 1]], T1: [['one', 1]],
};
const D2: Record<Basis, [Fn, number][]> = {
  T2: [['one', 2]], S2: [['cos2', 2]], C2: [['cos', 2], ['cos2', -2]], C1: [['cos', 1]], S1: [['sin', -1]], T1: [],
};

export type Energy = Partial<Record<Basis, Scalar>>;

/** Each item's energy contribution, with the LaTeX the step-by-step shows for it. */
export function contributions(items: RodItem[]): { tex: string; energy: Energy }[] {
  return items.map((it) => {
    if (it.kind === 'rot')
      return { tex: `\\text{rotational spring } ${it.k.toLatex()} \\text{ at the base:}\\quad V_{el} = \\tfrac12\\,${it.k.toLatex()}\\,\\theta^2`, energy: { T2: it.k.mul(HALF) } };
    if (it.kind === 'spring') {
      const a = it.at.toLatex(), k = it.k.toLatex(), c = it.k.mul(it.at).mul(it.at).mul(HALF);
      return it.dir === 'h'
        ? { tex: `\\text{horizontal spring } ${k} \\text{ at } s = ${a}:\\quad \\Delta = ${a}\\sin\\theta,\\quad V_{el} = \\tfrac12\\,${k}\\,(${a}\\sin\\theta)^2`, energy: { S2: c } }
        : { tex: `\\text{vertical spring } ${k} \\text{ at } s = ${a}:\\quad \\Delta = ${a}(1 - \\cos\\theta),\\quad V_{el} = \\tfrac12\\,${k}\\,\\big(${a}(1 - \\cos\\theta)\\big)^2`, energy: { C2: c } };
    }
    if (it.kind === 'force') {
      const a = it.at.toLatex(), f = it.P.toLatex(), w = it.P.mul(it.at);
      const arrow = { down: '\\downarrow', up: '\\uparrow', left: '\\leftarrow', right: '\\rightarrow' }[it.dir];
      const head = `\\text{force } ${f}\\,${arrow} \\text{ at } s = ${a}:\\quad `;
      if (it.dir === 'down') return { tex: `${head}W_{ext} = ${f}\\cdot ${a}(1 - \\cos\\theta)`, energy: { C1: w.neg() } };
      if (it.dir === 'up') return { tex: `${head}W_{ext} = -${f}\\cdot ${a}(1 - \\cos\\theta)`, energy: { C1: w } };
      if (it.dir === 'right') return { tex: `${head}W_{ext} = ${f}\\cdot ${a}\\sin\\theta`, energy: { S1: w.neg() } };
      return { tex: `${head}W_{ext} = -${f}\\cdot ${a}\\sin\\theta`, energy: { S1: w } };
    }
    return { tex: `\\text{couple } ${it.C.toLatex()} \\text{ (counter-clockwise)}:\\quad W_{ext} = -\\big(${it.C.toLatex()}\\big)\\,\\theta`, energy: { T1: it.C } };
  });
}

export function totalEnergy(items: RodItem[]): Energy {
  const V: Energy = {};
  for (const { energy } of contributions(items))
    for (const b of BASES) if (energy[b]) V[b] = (V[b] ?? Scalar.ZERO).add(energy[b]!);
  for (const b of BASES) if (V[b]?.isZero()) delete V[b];
  return V;
}

const derive = (V: Energy, table: Record<Basis, [Fn, number][]>): Trig => {
  const out: Trig = {};
  for (const b of BASES) {
    const c = V[b];
    if (!c) continue;
    for (const [f, n] of table[b]) out[f] = (out[f] ?? Scalar.ZERO).add(c.mul(Scalar.num(n)));
  }
  for (const f of Object.keys(out) as Fn[]) if (out[f]!.isZero()) delete out[f];
  return out;
};
export const firstDerivative = (V: Energy) => derive(V, D1);
export const secondDerivative = (V: Energy) => derive(V, D2);

const mapTrig = (t: Trig, g: (c: Scalar) => Scalar): Trig => {
  const out: Trig = {};
  for (const f of Object.keys(t) as Fn[]) { const c = g(t[f]!); if (!c.isZero()) out[f] = c; }
  return out;
};
export const partInP = (t: Trig, power: 0 | 1) => mapTrig(t, (c) => c.coeffOf('P', power));
export const valueAtZero = (t: Trig) => (['one', 'cos', 'cos2'] as Fn[]).reduce((s, f) => s.add(t[f] ?? Scalar.ZERO), Scalar.ZERO)
  .add(t.thOverSin ?? Scalar.ZERO);
const isEmpty = (t: Trig) => Object.keys(t).length === 0;

/* ---------- LaTeX ---------- */

function termTex(c: Scalar, fnTex: string): string {
  const s = c.toLatex();
  if (!fnTex) return s;
  if (!c.isSingleTerm()) return `\\left(${s}\\right)${fnTex}`;
  if (s === '1') return fnTex;
  if (s === '-1') return `-${fnTex}`;
  return `${s}\\,${fnTex}`;
}
function joinTerms(terms: string[]): string {
  if (!terms.length) return '0';
  return terms.reduce((acc, t, i) => (i === 0 ? t : t.startsWith('-') ? `${acc} - ${t.slice(1)}` : `${acc} + ${t}`), '');
}
export const energyTex = (V: Energy) => joinTerms(BASES.filter((b) => V[b]).map((b) => termTex(V[b]!, BASIS_TEX[b])));
export const trigTex = (t: Trig) => joinTerms(FN_ORDER.filter((f) => t[f]).map((f) => termTex(t[f]!, FN_TEX[f])));

/* ---------- equilibrium path ---------- */

export type EquilibriumPath =
  | { kind: 'none' }
  /** P_eq(θ) written as a combination of functions (when B(θ) is a multiple of sinθ) */
  | { kind: 'explicit'; Peq: Trig }
  | { kind: 'ratio'; num: Trig; den: Trig };

/** V′ = A(θ) + P·B(θ) ⇒ P_eq(θ) = −A(θ)/B(θ). */
export function equilibriumPath(dV: Trig): EquilibriumPath {
  const A = partInP(dV, 0), B = partInP(dV, 1);
  if (isEmpty(B)) return { kind: 'none' };
  const keys = Object.keys(B) as Fn[];
  if (keys.length === 1 && keys[0] === 'sin' && B.sin!.isSingleTerm() && Object.keys(A).every((f) => ['th', 'sin', 'sin2'].includes(f))) {
    // divide A by sinθ: θ → θ/sinθ, sinθ → 1, sin2θ → 2cosθ
    // V′ = A(θ) + P·b·sinθ ⇒ P_eq = A(θ) / (−b sinθ)
    const den = B.sin!.neg();
    const out: Trig = {};
    const add = (f: Fn, c: Scalar) => { out[f] = (out[f] ?? Scalar.ZERO).add(c.div(den)); };
    if (A.th) add('thOverSin', A.th);
    if (A.sin) add('one', A.sin);
    if (A.sin2) add('cos', A.sin2.mul(Scalar.num(2)));
    for (const f of Object.keys(out) as Fn[]) if (out[f]!.isZero()) delete out[f];
    return { kind: 'explicit', Peq: out };
  }
  // −A/B, with the sign moved so that the denominator starts with a plus
  const first = FN_ORDER.find((f) => B[f])!;
  const flip = B[first]!.leadingSign() < 0;
  return { kind: 'ratio', num: flip ? A : mapTrig(A, (c) => c.neg()), den: flip ? mapTrig(B, (c) => c.neg()) : B };
}

/* ---------- analysis ---------- */

const ONES = { k: 1, l: 1 };
const numTrig = (t: Trig, P: number) => (q: number) =>
  (Object.keys(t) as Fn[]).reduce((s, f) => s + t[f]!.evaluate({ ...ONES, P }) * FN_NUM[f](q), 0);
const numEnergy = (V: Energy, P: number, q: number) =>
  BASES.reduce((s, b) => s + (V[b] ? V[b]!.evaluate({ ...ONES, P }) * BASIS_NUM[b](q) : 0), 0);

export interface RodAnalysis {
  V: Energy; dV: Trig; d2V: Trig;
  path: EquilibriumPath;
  /** V′(0) = 0: the straight rod is an equilibrium for every P */
  trivial: boolean;
  /** V″(0) = d0 + d1·P */
  d2V0: Scalar;
  Pcr: Scalar | null;
  /** how the straight configuration's stability depends on P */
  straight: 'below' | 'above' | 'always' | 'never' | 'none';
  bifurcation: 'stable' | 'unstable' | null;
  /** stability along the whole non-trivial branch (P_eq > 0), when it does not change */
  branchStability: 'stable' | 'unstable' | 'mixed' | null;
  hasLoad: boolean;
  system: StabilitySystem;
}

export function analyzeRod(items: RodItem[]): RodAnalysis {
  const V = totalEnergy(items);
  const dV = firstDerivative(V), d2V = secondDerivative(V);
  const path = equilibriumPath(dV);
  const hasLoad = !isEmpty(partInP(dV, 1)) || items.some((i) => i.kind === 'force');
  const trivial = valueAtZero(dV).isZero();
  const d2V0 = valueAtZero(d2V);
  const d0 = d2V0.coeffOf('P', 0), d1 = d2V0.coeffOf('P', 1);
  const n0 = d0.evaluate(ONES), n1 = d1.evaluate(ONES);
  let Pcr: Scalar | null = null;
  let straight: RodAnalysis['straight'] = 'none';
  if (trivial) {
    if (d1.isZero()) straight = n0 > 0 ? 'always' : 'never';
    else {
      const pc = d0.neg().evaluate(ONES) / n1;
      if (pc > 1e-12 && d1.isSingleTerm()) Pcr = d0.neg().div(d1);
      if (pc > 1e-12) straight = n1 < 0 ? 'below' : 'above';
      else straight = n1 < 0 ? 'never' : 'always';
    }
  }
  const pcNum = Pcr ? Pcr.evaluate(ONES) : null;

  const A = partInP(dV, 0), B = partInP(dV, 1);
  const fA = numTrig(A, 0), fB = numTrig(B, 0);
  const explicit = path.kind === 'explicit' ? numTrig(path.Peq, 0) : null;
  const load = path.kind === 'none' ? null : (q: number) => (explicit ? explicit(q) : -fA(q) / fB(q));

  let bifurcation: RodAnalysis['bifurcation'] = null;
  if (pcNum && load) {
    const side = (load(0.05) + load(-0.05)) / 2 - pcNum;
    bifurcation = Math.abs(side) < 1e-12 ? null : side > 0 ? 'stable' : 'unstable';
  }

  let branchStability: RodAnalysis['branchStability'] = null;
  if (load) {
    const seen = new Set<string>();
    for (let i = 1; i < 2000; i++) {
      const q = -Math.PI + (2 * Math.PI * i) / 2000;
      if (trivial && Math.abs(q) < 1e-3) continue;
      const lam = load(q);
      if (!Number.isFinite(lam) || lam <= 1e-12) continue;
      const d = numTrig(d2V, lam)(q);
      if (Math.abs(d) > 1e-9) seen.add(d > 0 ? 'stable' : 'unstable');
    }
    branchStability = seen.size === 1 ? ([...seen][0] as 'stable' | 'unstable') : seen.size ? 'mixed' : null;
  }

  const ref = pcNum ?? 1;
  const system: StabilitySystem = {
    id: 'rod', name: 'Rod', coord: 'θ', coordTex: '\\theta',
    domain: [-Math.PI, Math.PI], loadUnitTex: 'k/l', energyUnitTex: 'k',
    V: (q, lam) => numEnergy(V, lam, q),
    dV: (q, lam) => numTrig(dV, lam)(q),
    d2V: (q, lam) => numTrig(d2V, lam)(q),
    ref, refKind: pcNum ? 'critical' : 'none', refTex: Pcr ? `P_{cr} = ${Pcr.toLatex()}` : 'P',
    branches: load ? [{ from: -Math.PI, to: Math.PI, load }] : [],
    trivial,
    pathX: (q) => q, pathXTex: '\\theta', pathLabel: 'θ', loadName: 'P', plotRange: [-Math.PI, Math.PI],
    maxRatio: 3, yMin: pcNum ? 0 : -3,
  };
  return { V, dV, d2V, path, trivial, d2V0, Pcr, straight, bifurcation, branchStability, hasLoad, system };
}

/* ---------- step-by-step ---------- */

const txt = (text: string): Block => ({ kind: 'text', text });
const eq = (latex: string): Block => ({ kind: 'eq', latex });

export function rodSteps(items: RodItem[], a: RodAnalysis): Step[] {
  const steps: Step[] = [];
  steps.push({
    title: 'Kinematics',
    blocks: [
      txt('Rigid rod ($\\varepsilon = \\kappa = 0$) of length $l$, pinned at the base: one degree of freedom, the angle $\\theta$ from the vertical, clockwise positive.'),
      eq('\\underline x(s) = (s\\sin\\theta,\\ s\\cos\\theta): \\quad \\text{sideways } s\\sin\\theta, \\quad \\text{down } s(1 - \\cos\\theta)'),
      txt('Springs keep their direction (their far end slides on a guide), loads are dead loads.'),
    ],
    result: '\\text{1 DoF: } \\theta \\in [-\\pi, \\pi]',
  });
  steps.push({
    title: 'Total potential energy',
    blocks: [txt('Contribution of each element ($V = V_{el} - W_{ext}$):'), ...contributions(items).map((c) => eq(c.tex))],
    result: `V(\\theta) = ${energyTex(a.V)}`,
  });

  const eqBlocks: Block[] = [txt('Equilibria are the stationary points of $V$:'), eq(`V'(\\theta) = ${trigTex(a.dV)} = 0`)];
  if (a.trivial) eqBlocks.push(txt('$V\'(0) = 0$: the straight rod $\\theta = 0$ is an equilibrium for every $P$.'));
  else eqBlocks.push(txt(`$V'(0) = ${valueAtZero(a.dV).toLatex()} \\neq 0$: horizontal loads or couples make the straight rod not an equilibrium (imperfect system).`));
  let eqResult: string;
  if (a.path.kind === 'explicit') {
    eqBlocks.push(txt('Away from $\\theta = 0$ divide by $\\sin\\theta$ and solve for the load:'));
    eqResult = `P_{eq}(\\theta) = ${trigTex(a.path.Peq)}`;
  } else if (a.path.kind === 'ratio') {
    eqBlocks.push(txt('$V\'$ is linear in $P$, $V\' = A(\\theta) + P\\,B(\\theta)$: solve for the load.'));
    eqResult = `P_{eq}(\\theta) = \\dfrac{${trigTex(a.path.num)}}{${trigTex(a.path.den)}}`;
  } else eqResult = '\\text{no load: the only equilibria are the stationary points of } V_{el}';
  steps.push({ title: 'Equilibrium configurations', blocks: eqBlocks, result: eqResult });

  const stBlocks: Block[] = [eq(`V''(\\theta) = ${trigTex(a.d2V)}`)];
  let stResult = '\\text{stable where } V\'\' > 0';
  if (a.trivial) {
    const d0 = a.d2V0.coeffOf('P', 0), dP = a.d2V0.coeffOf('P', 1).mul(Scalar.sym('P'));
    stBlocks.push(txt('Straight rod:'), eq(`V''(0) = ${joinTerms([d0, dP].filter((x) => !x.isZero()).map((x) => (x.isSingleTerm() ? x.toLatex() : `\\left(${x.toLatex()}\\right)`)))}`));
    stResult = {
      below: `\\theta = 0 \\text{ stable for } P < ${a.Pcr?.toLatex()},\\ \\text{unstable for } P > ${a.Pcr?.toLatex()}`,
      above: `\\theta = 0 \\text{ unstable for } P < ${a.Pcr?.toLatex()},\\ \\text{stable for } P > ${a.Pcr?.toLatex()}`,
      always: '\\theta = 0 \\text{ stable for every } P > 0',
      never: '\\theta = 0 \\text{ unstable for every } P > 0',
      none: '',
    }[a.straight];
  }
  if (a.path.kind !== 'none') {
    stBlocks.push(txt('On the other equilibria put $P = P_{eq}(\\theta)$ in $V\'\'$:'));
    stBlocks.push(eq(`V''(\\theta_{eq}) = \\left. V''(\\theta)\\right|_{\\theta = \\theta_{eq},\\ P = P_{eq}(\\theta_{eq})}`));
    if (a.branchStability === 'stable' || a.branchStability === 'unstable') {
      stBlocks.push(txt(`Its sign is the same along the whole branch with $P_{eq} > 0$ (checked numerically over $\\theta$): the non-trivial equilibria are always ${a.branchStability}.`));
      stResult += `; \\quad \\pm\\theta_{eq} \\neq 0 \\text{ always ${a.branchStability}}`;
    } else stBlocks.push(txt('Its sign changes along the branch: the table and the diagram below give it for the chosen load.'));
  }
  steps.push({ title: 'Stability', blocks: stBlocks, result: stResult });

  if (a.trivial && a.Pcr) {
    const kind = a.bifurcation === 'stable'
      ? 'The non-trivial branches leave $\\theta = 0$ with growing load and are stable: stable symmetric bifurcation.'
      : a.bifurcation === 'unstable'
        ? 'The non-trivial branches leave $\\theta = 0$ with decreasing load and are unstable: unstable symmetric bifurcation.'
        : 'Look at the diagram below for the shape of the branches.';
    steps.push({
      title: 'Critical load',
      blocks: [txt('$V\'\'(0) = 0$:'), eq(`P_{cr} = ${a.Pcr.toLatex()}`), txt(kind)],
      result: `P_{cr} = ${a.Pcr.toLatex()}${a.bifurcation ? ` \\quad \\text{(${a.bifurcation} symmetric bifurcation)}` : ''}`,
    });
  }
  return steps;
}


/* ---------- examples ---------- */

export const ROD_EXAMPLES: { name: string; rows: RodRowData[] }[] = [
  { name: 'Rotational spring (exercise 1)', rows: [{ kind: 'rot', value: 'k' }, { kind: 'force', at: 'l', value: 'P', dir: 'down' }] },
  { name: 'Translational spring at the top', rows: [{ kind: 'spring', at: 'l', value: 'k', dir: 'h' }, { kind: 'force', at: 'l', value: 'P', dir: 'down' }] },
  { name: 'Spring at mid-height', rows: [{ kind: 'spring', at: 'l/2', value: 'k', dir: 'h' }, { kind: 'force', at: 'l', value: 'P', dir: 'down' }] },
];
