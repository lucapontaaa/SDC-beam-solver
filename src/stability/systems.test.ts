import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { STEPS } from './steps';
import { arch, archLimitAngle, archLimitLoad, equilibria, rotationalSpring, translationalSpring } from './systems';

const summary = (eqs: ReturnType<typeof equilibria>) => eqs.map((e) => [Number(e.q.toFixed(4)), e.stability]);
const deg = (d: number) => (d * Math.PI) / 180;

describe('rod + rotational spring (lecture 14, exercise 1)', () => {
  const sys = rotationalSpring();
  it('below P_cr only the straight rod, stable', () => {
    expect(summary(equilibria(sys, 0.5))).toEqual([[0, 'stable']]);
  });
  it('above P_cr the straight rod is unstable and ±θ_eq with θ/sinθ = Pl/k are stable', () => {
    const eqs = equilibria(sys, 2);
    expect(eqs.map((e) => e.stability)).toEqual(['stable', 'unstable', 'stable']);
    expect(eqs[2].q / Math.sin(eqs[2].q)).toBeCloseTo(2, 9);
    expect(eqs[0].q).toBeCloseTo(-eqs[2].q, 9);
  });
  it('θ_eq tends to π for large loads', () => {
    expect(equilibria(sys, 200).at(-1)!.q).toBeGreaterThan(3.1);
  });
});

describe('rod + translational spring', () => {
  const sys = translationalSpring();
  it('below P_cr: straight rod stable, ±arccos(P/kl) unstable', () => {
    expect(summary(equilibria(sys, 0.5))).toEqual([[-1.0472, 'unstable'], [0, 'stable'], [1.0472, 'unstable']]);
  });
  it('above P_cr no stable equilibrium', () => {
    expect(summary(equilibria(sys, 1.5))).toEqual([[0, 'unstable']]);
  });
});

describe('two-rod arch (lecture 14, exercise 2)', () => {
  const p = { alpha0: deg(30), approx: false };
  const sys = arch(p);
  it('unloaded: α = 0 unstable, α = ±α₀ stable', () => {
    expect(summary(equilibria(sys, 0))).toEqual([[-0.5236, 'stable'], [0, 'unstable'], [0.5236, 'stable']]);
  });
  it('limit load is the maximum of P_eq, reached at arccos(cos^{1/3} α₀)', () => {
    const a = archLimitAngle(p);
    expect(Math.cos(a) ** 3).toBeCloseTo(Math.cos(p.alpha0), 12);
    expect(sys.branches[0].load(a)).toBeCloseTo(archLimitLoad(p), 12);
    for (const da of [-1e-3, 1e-3]) expect(sys.branches[0].load(a + da)).toBeLessThan(archLimitLoad(p));
  });
  it('three equilibria just below P_lim, one just above (snap-through)', () => {
    const L = archLimitLoad(p);
    expect(equilibria(sys, 0.99 * L).map((e) => e.stability)).toEqual(['stable', 'unstable', 'stable']);
    const above = equilibria(sys, 1.01 * L);
    expect(above).toHaveLength(1);
    expect(above[0].q).toBeLessThan(-p.alpha0);
    expect(above[0].stability).toBe('stable');
  });
  it('stability changes exactly at ±α*', () => {
    const a = archLimitAngle(p);
    for (const q of [0.9 * a, -0.9 * a]) expect(sys.d2V(q, sys.branches[0].load(q))).toBeLessThan(0);
    for (const q of [1.1 * a, -1.1 * a, 1.5 * p.alpha0]) expect(sys.d2V(q, sys.branches[0].load(q))).toBeGreaterThan(0);
  });
  it('approximate energy: α* = α₀/√3 and P_lim = 4α₀³/(3√3) kl, close to the exact one for small α₀', () => {
    const small = { alpha0: deg(10), approx: true };
    expect(archLimitAngle(small)).toBeCloseTo(small.alpha0 / Math.sqrt(3), 12);
    expect(arch(small).branches[0].load(archLimitAngle(small))).toBeCloseTo(archLimitLoad(small), 12);
    const exact = archLimitLoad({ ...small, approx: false });
    expect(Math.abs(archLimitLoad(small) - exact) / exact).toBeLessThan(0.02);
  });
});

describe('symbolic steps', () => {
  it('every formula is valid LaTeX', () => {
    for (const steps of Object.values(STEPS))
      for (const s of steps) {
        const texts = [
          ...[...s.blocks, ...(s.details ?? [])].flatMap((b) => (b.kind === 'eq' ? [b.latex] : b.text.split('$').filter((_, i) => i % 2))),
          ...(s.result ? [s.result] : []),
        ];
        for (const t of texts) expect(() => katex.renderToString(t, { throwOnError: true }), t).not.toThrow();
      }
  });
});
