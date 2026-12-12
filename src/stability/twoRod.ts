// Two rigid rods AB and BC of length l: pin at A (origin), internal hinge at B, roller at C on the x₁ axis
// (Lecture 14 exercise 2, Lecture 23 exercises 3, 4, 4′, 5). One degree of freedom: α_AB = φ, α_BC = −φ,
// so B = (l cosφ, l sinφ) and C = (2l cosφ, 0). The springs are unloaded at φ = φ₀ (a symbol, or 0).
// V(φ) is a combination of four functions with exact symbolic coefficients in k, l and the load,
// so V′, V″, the equilibrium path and the critical loads are written exactly, as on the board.
import { Scalar, parseScalar } from '../algebra';
import type { Block, Step } from '../methods/types';
import type { AngleSymbol } from './angleSymbol';
import type { StabilitySystem } from './systems';

export type TwoRodRow =
  | { id: number; kind: 'axial'; value: string }
  | { id: number; kind: 'rotB'; value: string }
  | { id: number; kind: 'rotA'; value: string }
  | { id: number; kind: 'forceB'; value: string; dir: 'down' | 'up' | 'left' | 'right' }
  | { id: number; kind: 'forceC'; value: string; dir: 'left' | 'right' };

export type TwoRodRowData = TwoRodRow extends infer R ? (R extends TwoRodRow ? Omit<R, 'id'> : never) : never;

export type TwoRodItem =
  | { kind: 'axial'; k: Scalar }
  | { kind: 'rotB'; k: Scalar }
  | { kind: 'rotA'; k: Scalar }
  | { kind: 'forceB'; Q: Scalar; dir: 'down' | 'up' | 'left' | 'right' }
  | { kind: 'forceC'; Q: Scalar; dir: 'left' | 'right' };

export type Domain = 'full' | 'half';
export const DOMAIN_TEX: Record<Domain, string> = { full: '(-\\pi, \\pi]', half: '\\left(-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2}\\right)' };

const L = Scalar.sym('l'), HALF = Scalar.num(1, 2);

/* ---------- parsing ---------- */

const prep = (src: string) => src.trim()
  .replace(/·|×/g, '*')
  .replace(/([kFPl])(?=[kFPl(])/g, '$1*')
  .replace(/(\d|\))\s*(?=[kFPl(])/g, '$1*')
  .replace(/\^/g, '**');

function parse(src: string): Scalar | null {
  if (!src.trim()) return null;
  try { return parseScalar(prep(src)); } catch { return null; }
}

/** Stiffness: a positive multiple of k (k, 2k, k/2). */
export function parseStiffness(src: string): Scalar | null {
  const x = parse(src);
  if (!x || !x.isSingleTerm() || !x.div(Scalar.sym('k')).isConstant()) return null;
  return x.evaluate() > 0 ? x : null;
}

/** Load: a positive multiple of F or of P (F, 2F, P/2). */
export function parseLoad(src: string): { Q: Scalar; sym: 'F' | 'P' } | null {
  const x = parse(src);
  if (!x || !x.isSingleTerm()) return null;
  for (const sym of ['F', 'P'] as const) if (x.div(Scalar.sym(sym)).isConstant() && x.evaluate() > 0) return { Q: x, sym };
  return null;
}

export interface TwoRodParse { items: TwoRodItem[]; load: 'F' | 'P'; errors: { rowId: number | null; message: string }[] }

export function rowsToItems(rows: TwoRodRow[]): TwoRodParse {
  const items: TwoRodItem[] = [], errors: TwoRodParse['errors'] = [];
  const syms = new Set<'F' | 'P'>();
  for (const r of rows) {
    if (r.kind === 'axial' || r.kind === 'rotB' || r.kind === 'rotA') {
      const k = parseStiffness(r.value);
      if (!k) errors.push({ rowId: r.id, message: `Stiffness "${r.value}" must be a positive multiple of k, e.g. k or 2k.` });
      else items.push(r.kind === 'axial' ? { kind: 'axial', k } : r.kind === 'rotB' ? { kind: 'rotB', k } : { kind: 'rotA', k });
    } else {
      const q = parseLoad(r.value);
      if (!q) { errors.push({ rowId: r.id, message: `Load "${r.value}" must be a positive multiple of F or P, e.g. F or 2F; set the direction on the right.` }); continue; }
      syms.add(q.sym);
      items.push(r.kind === 'forceB' ? { kind: 'forceB', Q: q.Q, dir: r.dir } : { kind: 'forceC', Q: q.Q, dir: r.dir });
    }
  }
  if (syms.size > 1) errors.push({ rowId: null, message: 'Use one load symbol for all the loads, F or P (e.g. F and 2F).' });
  if (!errors.length && !items.some((i) => i.kind === 'axial' || i.kind === 'rotA' || i.kind === 'rotB'))
    errors.push({ rowId: null, message: 'Add at least one spring: without springs nothing holds the rods.' });
  if (!errors.length && !items.some((i) => i.kind === 'forceB' || i.kind === 'forceC'))
    errors.push({ rowId: null, message: 'Add a load at B or at C.' });
  return { items, load: syms.has('P') ? 'P' : 'F', errors };
}

/* ---------- functions of φ ---------- */

/** Energy bases: E = (cosφ − cosφ₀)², R = (φ − φ₀)², S = sinφ − sinφ₀, C = cosφ − cosφ₀. */
export type Basis = 'E' | 'R' | 'S' | 'C';
/** Functions in V′, V″ and the equilibrium path. */
export type Fn = 'one' | 'dphi' | 'Ediff' | 'phiOverSin' | 'Esin' | 'Ecos' | 'sin2' | 'sin' | 'cos';
export type Energy = Partial<Record<Basis, Scalar>>;
export type Trig = Partial<Record<Fn, Scalar>>;

const BASES: Basis[] = ['E', 'R', 'S', 'C'];
const FN_ORDER: Fn[] = ['one', 'dphi', 'Ediff', 'phiOverSin', 'Esin', 'Ecos', 'sin2', 'sin', 'cos'];
const D1: Record<Basis, [Fn, number][]> = { E: [['Esin', -2]], R: [['dphi', 2]], S: [['cos', 1]], C: [['sin', -1]] };
const D2: Record<Basis, [Fn, number][]> = { E: [['sin2', 2], ['Ecos', -2]], R: [['one', 2]], S: [['sin', -1]], C: [['cos', -1]] };

/** LaTeX of the functions, with the rest angle written with the student's symbol (null: φ₀ = 0). */
export function texTables(a: AngleSymbol | null) {
  const c0 = a ? `\\cos${a.tex}` : '1';
  const diff = `(\\cos\\varphi - ${c0})`;
  const basis: Record<Basis, string> = {
    E: `${diff}^2`, R: a ? `(\\varphi - ${a.tex})^2` : '\\varphi^2', S: a ? `(\\sin\\varphi - \\sin${a.tex})` : '\\sin\\varphi', C: diff,
  };
  const fn: Record<Fn, string> = {
    one: '', dphi: a ? `(\\varphi - ${a.tex})` : '\\varphi', Ediff: diff, phiOverSin: '\\dfrac{\\varphi}{\\sin\\varphi}',
    Esin: `${diff}\\sin\\varphi`, Ecos: `${diff}\\cos\\varphi`, sin2: '\\sin^2\\varphi', sin: '\\sin\\varphi', cos: '\\cos\\varphi',
  };
  return { basis, fn };
}

const BASIS_NUM: Record<Basis, (q: number, a: number) => number> = {
  E: (q, a) => (Math.cos(q) - Math.cos(a)) ** 2, R: (q, a) => (q - a) ** 2, S: (q, a) => Math.sin(q) - Math.sin(a), C: (q, a) => Math.cos(q) - Math.cos(a),
};
const FN_NUM: Record<Fn, (q: number, a: number) => number> = {
  one: () => 1, dphi: (q, a) => q - a, Ediff: (q, a) => Math.cos(q) - Math.cos(a),
  phiOverSin: (q) => (Math.abs(q) < 1e-8 ? 1 : q / Math.sin(q)),
  Esin: (q, a) => (Math.cos(q) - Math.cos(a)) * Math.sin(q), Ecos: (q, a) => (Math.cos(q) - Math.cos(a)) * Math.cos(q),
  sin2: (q) => Math.sin(q) ** 2, sin: Math.sin, cos: Math.cos,
};

/* ---------- energy ---------- */

function termTex(c: Scalar, fnTex: string): string {
  const s = c.toLatex();
  if (!fnTex) return s;
  if (!c.isSingleTerm()) return `\\left(${s}\\right)${fnTex}`;
  if (s === '1') return fnTex;
  if (s === '-1') return `-${fnTex}`;
  return `${s}\\,${fnTex}`;
}
/** A coefficient written in front of a bracket: "", "-", "2l\,", "\left(…\right)". */
function factorTex(c: Scalar): string {
  const s = c.toLatex();
  if (s === '1') return '';
  if (s === '-1') return '-';
  return c.isSingleTerm() ? `${s}\\,` : `\\left(${s}\\right)`;
}
function joinTerms(terms: string[]): string {
  if (!terms.length) return '0';
  return terms.reduce((acc, t, i) => (i === 0 ? t : t.startsWith('-') ? `${acc} - ${t.slice(1)}` : `${acc} + ${t}`), '');
}

/** Each element's energy contribution (V = V_el − W_ext), with the LaTeX the steps show. */
export function contributions(items: TwoRodItem[], a: AngleSymbol | null): { tex: string; energy: Energy }[] {
  const T = texTables(a).basis, p0 = a ? a.tex : '0';
  return items.map((it) => {
    if (it.kind === 'axial') {
      const c = it.k.mul(L).mul(L).mul(Scalar.num(2));
      return { tex: `\\text{spring } ${it.k.toLatex()} \\text{ between } A \\text{ and } C:\\quad L = 2l\\cos\\varphi,\\ L_0 = 2l\\cos${a ? a.tex : '0'},\\quad V_{el} = \\tfrac12\\,${it.k.toLatex()}\\,(L - L_0)^2 = ${termTex(c, T.E)}`, energy: { E: c } };
    }
    if (it.kind === 'rotB') {
      const c = it.k.mul(Scalar.num(2));
      return { tex: `\\text{rotational spring } ${it.k.toLatex()} \\text{ at } B:\\quad \\Delta\\varphi = \\alpha_{BC} - \\alpha_{AB} = -2\\varphi,\\quad V_{el} = \\tfrac12\\,${it.k.toLatex()}\\,(\\Delta\\varphi - \\Delta\\varphi_0)^2 = ${termTex(c, T.R)}`, energy: { R: c } };
    }
    if (it.kind === 'rotA') {
      const c = it.k.mul(HALF);
      return { tex: `\\text{rotational spring } ${it.k.toLatex()} \\text{ at } A:\\quad V_{el} = \\tfrac12\\,${it.k.toLatex()}\\,(\\varphi - ${p0})^2 = ${termTex(c, T.R)}`, energy: { R: c } };
    }
    const arrow = { down: '\\downarrow', up: '\\uparrow', left: '\\leftarrow', right: '\\rightarrow' }[it.dir];
    if (it.kind === 'forceB') {
      const vertical = it.dir === 'down' || it.dir === 'up';
      const sign = it.dir === 'up' || it.dir === 'right' ? 1 : -1;
      const w = it.Q.mul(L).mul(Scalar.num(sign));
      return {
        tex: `\\text{force } ${it.Q.toLatex()}\\,${arrow} \\text{ at } B = (l\\cos\\varphi,\\ l\\sin\\varphi):\\quad W_{ext} = ${termTex(w, vertical ? T.S : T.C)}`,
        energy: vertical ? { S: w.neg() } : { C: w.neg() },
      };
    }
    const w = it.Q.mul(L).mul(Scalar.num(it.dir === 'right' ? 2 : -2));
    return { tex: `\\text{force } ${it.Q.toLatex()}\\,${arrow} \\text{ at } C = (2l\\cos\\varphi,\\ 0):\\quad W_{ext} = ${termTex(w, T.C)}`, energy: { C: w.neg() } };
  });
}

export function totalEnergy(items: TwoRodItem[], a: AngleSymbol | null): Energy {
  const V: Energy = {};
  for (const { energy } of contributions(items, a))
    for (const b of BASES) if (energy[b]) V[b] = (V[b] ?? Scalar.ZERO).add(energy[b]!);
  for (const b of BASES) if (V[b]?.isZero()) delete V[b];
  return V;
}

const derive = (V: Energy, table: Record<Basis, [Fn, number][]>): Trig => {
  const out: Trig = {};
  for (const b of BASES) {
    if (!V[b]) continue;
    for (const [f, n] of table[b]) out[f] = (out[f] ?? Scalar.ZERO).add(V[b]!.mul(Scalar.num(n)));
  }
  for (const f of Object.keys(out) as Fn[]) if (out[f]!.isZero()) delete out[f];
  return out;
};
const mapTrig = (t: Trig, g: (c: Scalar) => Scalar): Trig => {
  const out: Trig = {};
  for (const f of Object.keys(t) as Fn[]) { const c = g(t[f]!); if (!c.isZero()) out[f] = c; }
  return out;
};
const isEmpty = (t: Trig) => Object.keys(t).length === 0;

/* ---------- analysis ---------- */

/** A configuration in equilibrium for every load, with V″ there = r + e·g + λ·d (g = (cosφ* − cosφ₀)cosφ*). */
export interface Trivial {
  q: number;
  tex: string;
  /** V″(φ*) written out, and the critical load where it vanishes (null if it never does for λ > 0) */
  d2Tex: string;
  crTex: string | null;
  crNum: number | null;
  /** stability of φ* in the load: stable below the critical load, above it, always, never */
  regime: 'below' | 'above' | 'always' | 'never';
  /** for a critical load: the branch through φ* exists above or below it, and its stability there */
  branchSide: 'above' | 'below' | null;
  branchStability: 'stable' | 'unstable' | null;
}

export type Path =
  | { kind: 'explicit'; eq: Trig }
  | { kind: 'ratio'; num: Trig; den: Trig };

export interface TwoRodAnalysis {
  V: Energy; dV: Trig; d2V: Trig;
  /** V′ = A(φ) + λ·B(φ) */
  A: Trig; B: Trig;
  /** sinφ divides V′: written as sinφ·(…) */
  sinFactor: boolean;
  trivial: Trivial[];
  path: Path;
  branchStability: 'stable' | 'unstable' | 'mixed' | null;
  system: StabilitySystem;
}

/** Sample rest angle for the numbers behind the diagrams and the sign checks (the steps stay symbolic). */
export const SAMPLE_PHI0 = Math.PI / 6;

export function analyzeTwoRod(items: TwoRodItem[], load: 'F' | 'P', a: AngleSymbol | null, domain: Domain): TwoRodAnalysis {
  const V = totalEnergy(items, a);
  const dV = derive(V, D1), d2V = derive(V, D2);
  const A = mapTrig(dV, (c) => c.coeffOf(load, 0)), B = mapTrig(dV, (c) => c.coeffOf(load, 1));
  const phi0 = a ? SAMPLE_PHI0 : 0;
  const ONES = { k: 1, l: 1 };
  const num = (t: Trig, lam: number) => (q: number) =>
    (Object.keys(t) as Fn[]).reduce((s, f) => s + t[f]!.evaluate({ ...ONES, [load]: lam }) * FN_NUM[f](q, phi0), 0);
  const [lo, hi]: [number, number] = domain === 'full' ? [-Math.PI, Math.PI] : [-Math.PI / 2, Math.PI / 2];
  const c0 = a ? `\\cos${a.tex}` : '1';

  // V′ is a multiple of sinφ when the load works only through cosφ (C horizontal) and no rotational spring acts,
  // or the rest angle is 0 with a rotational spring (φ/sinφ then stays finite at 0).
  const sinFactor = (Object.keys(B) as Fn[]).every((f) => f === 'sin') && !!B.sin && (!A.dphi || !a);

  // configurations in equilibrium for every load: B(φ*) = A(φ*) = 0
  const cand: { q: number; tex: string; cos: number }[] = [];
  if (sinFactor) {
    cand.push({ q: 0, tex: '0', cos: 1 });
    if (domain === 'full' && !A.dphi) cand.push({ q: Math.PI, tex: '\\pi', cos: -1 });
  }
  const trivial: Trivial[] = cand.map(({ q, tex, cos }) => {
    const at = (t: Trig) => ({
      r: (t.one ?? Scalar.ZERO).add((t.cos ?? Scalar.ZERO).mul(Scalar.num(cos))),
      e: t.Ecos ?? Scalar.ZERO,
    });
    const { r, e } = at(d2V);
    const r0 = r.coeffOf(load, 0), r1 = r.coeffOf(load, 1), e0 = e.coeffOf(load, 0);
    // g = (cosφ* − cosφ₀)cosφ* = 1 − cosφ₀ at 0, 1 + cosφ₀ at π
    const gTex = a ? (cos > 0 ? `(1 - ${c0})` : `(1 + ${c0})`) : null;
    const gNum = cos > 0 ? 1 - Math.cos(phi0) : 1 + Math.cos(phi0);
    const constPart = a ? r0 : r0.add(e0.mul(Scalar.num(cos > 0 ? 0 : 2)));
    const symPart = a ? e0 : Scalar.ZERO;
    const d0Tex = joinTerms([
      ...(!constPart.isZero() ? [constPart.isSingleTerm() ? constPart.toLatex() : `\\left(${constPart.toLatex()}\\right)`] : []),
      ...(!symPart.isZero() ? [termTex(symPart, gTex!)] : []),
    ]);
    const loadTerm = r1.isZero() ? '' : r1.mul(Scalar.sym(load)).toLatex();
    const d2Tex = joinTerms([d0Tex === '0' ? '' : d0Tex, loadTerm].filter(Boolean));
    const n0 = constPart.evaluate(ONES) + symPart.evaluate(ONES) * (a ? gNum : 0), n1 = r1.evaluate(ONES);
    let crTex: string | null = null, crNum: number | null = null, regime: Trivial['regime'];
    if (Math.abs(n1) < 1e-12) regime = n0 > 0 ? 'always' : 'never';
    else {
      const pc = -n0 / n1;
      if (pc > 1e-12 && r1.isSingleTerm()) {
        crNum = pc;
        const cc = constPart.neg().div(r1), cs = symPart.neg().div(r1);
        crTex = joinTerms([...(!cc.isZero() ? [cc.toLatex()] : []), ...(!cs.isZero() ? [termTex(cs, gTex!)] : [])]);
        regime = n1 < 0 ? 'below' : 'above';
      } else regime = n1 < 0 ? (pc > 0 ? 'below' : 'never') : 'always';
    }
    return { q, tex, d2Tex, crTex, crNum, regime, branchSide: null, branchStability: null };
  });

  // equilibrium path λ_eq(φ) = −A/B, dividing by sinφ when it is a common factor
  let path: Path;
  if (sinFactor) {
    const den = B.sin!.neg();
    const out: Trig = {};
    const add = (f: Fn, c: Scalar) => { out[f] = (out[f] ?? Scalar.ZERO).add(c.div(den)); };
    if (A.Esin) add('Ediff', A.Esin);
    if (A.dphi) add('phiOverSin', A.dphi);
    path = { kind: 'explicit', eq: out };
  } else {
    const first = FN_ORDER.find((f) => B[f])!;
    const flip = B[first]!.leadingSign() < 0;
    let numT = flip ? A : mapTrig(A, (c) => c.neg()), denT = flip ? mapTrig(B, (c) => c.neg()) : B;
    // a one-term denominator: move its coefficient up when that leaves no negative powers (4kl²/l → 4kl)
    const dk = Object.keys(denT) as Fn[];
    if (dk.length === 1) {
      const c = denT[dk[0]]!;
      const moved = mapTrig(numT, (x) => x.div(c));
      const polynomial = (Object.values(moved) as Scalar[]).every((x) => (['k', 'l'] as const).every((s) => (x.degreeIn(s)?.min ?? 0) >= 0));
      if (c.isSingleTerm() && polynomial) { numT = moved; denT = { [dk[0]]: Scalar.num(1) }; }
    }
    path = { kind: 'ratio', num: numT, den: denT };
  }
  const fA = num(A, 0), fB = num(B, 0);
  const eqNum = path.kind === 'explicit' ? num(path.eq, 0) : null;
  const loadAt = (q: number) => (eqNum ? eqNum(q) : -fA(q) / fB(q));

  for (const t of trivial) {
    if (t.crNum == null) continue;
    const h = 0.03, side = (loadAt(t.q + h) + loadAt(t.q - h)) / 2 - t.crNum;
    if (Math.abs(side) < 1e-12) continue;
    t.branchSide = side > 0 ? 'above' : 'below';
    const lam = loadAt(t.q + h), d = num(d2V, lam)(t.q + h);
    t.branchStability = d > 0 ? 'stable' : 'unstable';
  }

  const seen = new Set<string>();
  for (let i = 1; i < 2000; i++) {
    const q = lo + ((hi - lo) * i) / 2000;
    if (trivial.some((t) => Math.abs(q - t.q) < 1e-3 || Math.abs(q + t.q) < 1e-3)) continue;
    const lam = loadAt(q);
    if (!Number.isFinite(lam) || lam <= 1e-9 || Math.abs(fB(q)) < 1e-9) continue;
    const d = num(d2V, lam)(q);
    if (Math.abs(d) > 1e-9) seen.add(d > 0 ? 'stable' : 'unstable');
  }
  const branchStability = seen.size === 1 ? ([...seen][0] as 'stable' | 'unstable') : seen.size ? 'mixed' : null;

  const cr = trivial.find((t) => t.crNum != null);
  const rotational = items.some((i) => i.kind === 'rotA' || i.kind === 'rotB');
  const unitTex = items.find((i) => i.kind === 'axial' || i.kind === 'rotA' || i.kind === 'rotB')!.kind === 'axial' ? 'kl' : 'k/l';
  const energyNum = (q: number, lam: number) => BASES.reduce((s, b) => s + (V[b] ? V[b]!.evaluate({ ...ONES, [load]: lam }) * BASIS_NUM[b](q, phi0) : 0), 0);
  const system: StabilitySystem = {
    id: 'tworod', name: 'Two rods', coord: 'φ', coordTex: '\\varphi',
    domain: [lo, hi], loadUnitTex: unitTex, energyUnitTex: rotational ? 'k' : 'kl^2',
    V: energyNum, dV: (q, lam) => num(dV, lam)(q), d2V: (q, lam) => num(d2V, lam)(q),
    ref: cr?.crNum ?? 1, refKind: cr ? 'critical' : 'none', refTex: cr ? `${load}_{cr} = ${cr.crTex}` : load,
    branches: [{ from: lo, to: hi, load: loadAt }],
    trivial: trivial.length > 0, trivialAt: trivial.map((t) => t.q),
    pathX: (q) => q, pathXTex: '\\varphi', pathLabel: 'φ', loadName: load, plotRange: [lo, hi],
    maxRatio: 3, yMin: cr ? 0 : -3,
    fixedRoots: domain === 'full' ? [Math.PI] : [],
  };
  return { V, dV, d2V, A, B, sinFactor, trivial, path, branchStability, system };
}

/* ---------- step-by-step ---------- */

const txt = (text: string): Block => ({ kind: 'text', text });
const eq = (latex: string): Block => ({ kind: 'eq', latex });

export function twoRodSteps(items: TwoRodItem[], an: TwoRodAnalysis, load: 'F' | 'P', a: AngleSymbol | null, domain: Domain): Step[] {
  const { fn, basis } = texTables(a);
  const trig = (t: Trig) => joinTerms(FN_ORDER.filter((f) => t[f]).map((f) => termTex(t[f]!, fn[f])));
  const energyTex = (V: Energy) => joinTerms(BASES.filter((b) => V[b]).map((b) => termTex(V[b]!, basis[b])));
  const p0 = a ? a.tex : '0';
  const steps: Step[] = [];

  steps.push({
    title: 'Kinematics',
    blocks: [
      txt('Rigid rods $AB$ and $BC$ of length $l$: pin at $A$ (origin), hinge at $B$, roller at $C$ on the $x_1$ axis.'),
      eq('x_2(C) = l\\sin\\alpha_{AB} + l\\sin\\alpha_{BC} = 0 \\;\\Rightarrow\\; \\alpha_{AB} = \\varphi,\\ \\alpha_{BC} = -\\varphi'),
      eq('B(\\varphi) = (l\\cos\\varphi,\\ l\\sin\\varphi), \\qquad C(\\varphi) = (2l\\cos\\varphi,\\ 0)'),
      txt(a ? `The springs are unloaded in the reference configuration $\\varphi = ${p0}$.` : 'The springs are unloaded with the rods aligned, $\\varphi = 0$.'),
    ],
    result: `\\text{1 DoF: } \\varphi \\in ${DOMAIN_TEX[domain]}`,
  });

  steps.push({
    title: 'Total potential energy',
    blocks: [txt('Contribution of each element ($V = V_{el} - W_{ext}$):'), ...contributions(items, a).map((c) => eq(c.tex))],
    result: `V(\\varphi) = ${energyTex(an.V)}`,
  });

  const eqBlocks: Block[] = [txt('Equilibria are the stationary points of $V$:'), eq(`V'(\\varphi) = ${trig(an.dV)} = 0`)];
  let eqResult: string;
  const eqName = `${load}_{eq}(\\varphi)`;
  if (an.path.kind === 'explicit') {
    const inside = trig(an.path.eq);
    eqBlocks.push(txt('$\\sin\\varphi$ is a common factor:'));
    eqBlocks.push(eq(`V'(\\varphi) = ${factorTex(an.B.sin!.neg())}\\Big(${inside} - ${load}\\Big)\\sin\\varphi = 0`));
    const ts = an.trivial.map((t) => `\\varphi = ${t.tex}`).join(',\\ ');
    eqBlocks.push(txt(`Either $\\sin\\varphi = 0$: ${ts ? `$${ts}$ is an equilibrium for every $${load}$ (the rods are aligned with $x_1$).` : 'no equilibrium in the range.'}`));
    eqBlocks.push(txt(`Or $\\sin\\varphi \\neq 0$ and the load is`));
    eqResult = `${ts ? `${ts} \\ \\ \\forall ${load}; \\qquad ` : ''}${eqName} = ${inside}`;
  } else {
    eqBlocks.push(txt(`$V'$ is linear in $${load}$, $V' = A(\\varphi) + ${load}\\,B(\\varphi)$: solve for the load where $B(\\varphi) \\neq 0$.`));
    eqResult = `${eqName} = \\dfrac{${trig(an.path.num)}}{${trig(an.path.den)}}`;
  }
  if (a) eqBlocks.push(txt(`With $${load} = 0$ the reference configuration $\\varphi = ${p0}$ is an equilibrium: the springs are unloaded.`));
  steps.push({ title: 'Equilibrium configurations', blocks: eqBlocks, result: eqResult });

  const stBlocks: Block[] = [eq(`V''(\\varphi) = ${trig(an.d2V)}`)];
  const results: string[] = [];
  for (const t of an.trivial) {
    stBlocks.push(txt(`At $\\varphi = ${t.tex}$:`), eq(`V''(${t.tex}) = ${t.d2Tex}`));
    const cr = t.crTex;
    results.push({
      below: `\\varphi = ${t.tex} \\text{ stable for } ${load} < ${cr},\\ \\text{unstable for } ${load} > ${cr}`,
      above: `\\varphi = ${t.tex} \\text{ unstable for } ${load} < ${cr},\\ \\text{stable for } ${load} > ${cr}`,
      always: `\\varphi = ${t.tex} \\text{ stable for every } ${load} > 0`,
      never: `\\varphi = ${t.tex} \\text{ unstable for every } ${load} > 0`,
    }[t.regime]);
  }
  stBlocks.push(txt(`On the other equilibria put $${load} = ${eqName}$ in $V''$:`));
  stBlocks.push(eq(`V''(\\varphi_{eq}) = \\left. V''(\\varphi)\\right|_{\\varphi = \\varphi_{eq},\\ ${load} = ${load}_{eq}(\\varphi_{eq})}`));
  if (an.branchStability === 'stable' || an.branchStability === 'unstable') {
    stBlocks.push(txt(`Its sign is the same at every equilibrium with $${load}_{eq} > 0$ (checked over $\\varphi$${a ? ` and for several $${p0}$` : ''}): these equilibria are always ${an.branchStability}.`));
    results.push(`\\varphi_{eq} \\text{ always ${an.branchStability}}`);
  } else if (an.branchStability === 'mixed') {
    stBlocks.push(txt(`Its sign changes along the path, at the limit points where $\\dfrac{d${load}_{eq}}{d\\varphi} = 0$: there the equilibrium snaps through. The table and the diagrams below show it for a chosen load.`));
    results.push(`\\varphi_{eq} \\text{ stable or unstable: see the limit points}`);
  }
  steps.push({ title: 'Stability', blocks: stBlocks, result: results.join(', \\qquad ') });

  for (const t of an.trivial.filter((x) => x.crTex)) {
    const side = t.branchSide === 'above' ? `${load} > ${load}_{cr}` : `${load} < ${load}_{cr}`;
    const kind = t.branchSide && t.branchStability
      ? `The other equilibria leave $\\varphi = ${t.tex}$ for $${side}$ and are ${t.branchStability}${t.regime === 'below' && t.branchSide === 'above' && t.branchStability === 'stable' ? ': stable symmetric bifurcation' : t.regime === 'below' && t.branchSide === 'below' && t.branchStability === 'unstable' ? ': unstable symmetric bifurcation' : ''}.`
      : 'Look at the diagram below for the shape of the branches.';
    steps.push({
      title: `Critical load at φ = ${t.tex === '\\pi' ? 'π' : t.tex}`,
      blocks: [txt(`$V''(${t.tex}) = 0$:`), eq(`${load}_{cr} = ${t.crTex}`), txt(kind)],
      result: `${load}_{cr} = ${t.crTex}`,
    });
  }
  return steps;
}

/* ---------- examples ---------- */

export const TWO_ROD_EXAMPLES: { name: string; rows: TwoRodRowData[]; rest: string; domain: Domain }[] = [
  { name: 'Lecture 14, ex. 2 (arch)', rest: 'α₀', domain: 'half', rows: [{ kind: 'axial', value: 'k' }, { kind: 'forceB', value: 'P', dir: 'down' }] },
  { name: 'Lecture 23, ex. 3', rest: 'φ₀', domain: 'full', rows: [{ kind: 'axial', value: 'k' }, { kind: 'forceC', value: 'F', dir: 'right' }] },
  { name: 'Lecture 23, ex. 4', rest: 'φ₀', domain: 'half', rows: [{ kind: 'rotB', value: 'k' }, { kind: 'forceB', value: 'F', dir: 'down' }] },
  { name: "Lecture 23, ex. 4′", rest: '0', domain: 'half', rows: [{ kind: 'rotB', value: 'k' }, { kind: 'forceB', value: 'F', dir: 'down' }] },
  { name: 'Lecture 23, ex. 5', rest: '0', domain: 'full', rows: [{ kind: 'rotB', value: 'k' }, { kind: 'forceC', value: 'P', dir: 'left' }] },
];
