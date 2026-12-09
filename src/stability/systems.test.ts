import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { ARCH_STEPS, SLIDER_STEPS } from './steps';
import { arch, archLimitAngle, archLimitLoad, equilibria, slider, sliderLimitAngle, sliderLimitLoad } from './systems';

const summary = (eqs: ReturnType<typeof equilibria>) => eqs.map((e) => [Number(e.q.toFixed(4)), e.stability]);
const deg = (d: number) => (d * Math.PI) / 180;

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
    for (const s of ARCH_STEPS) {
        const texts = [
          ...[...s.blocks, ...(s.details ?? [])].flatMap((b) => (b.kind === 'eq' ? [b.latex] : b.text.split('$').filter((_, i) => i % 2))),
          ...(s.result ? [s.result] : []),
        ];
        for (const t of texts) expect(() => katex.renderToString(t, { throwOnError: true }), t).not.toThrow();
    }
  });
});

describe('inclined spring on a vertical guide (board exercise)', () => {
  const p = { alpha0: deg(20), approx: false };
  const sys = slider(p);
  it('V′ and V″ are the derivatives of V', () => {
    for (const q of [-0.9, -0.2, 0.1, 0.5, 1.1]) for (const L of [0, 0.3]) {
      const h = 1e-5;
      expect(sys.dV(q, L)).toBeCloseTo((sys.V(q + h, L) - sys.V(q - h, L)) / (2 * h), 6);
      expect(sys.d2V(q, L)).toBeCloseTo((sys.dV(q + h, L) - sys.dV(q - h, L)) / (2 * h), 5);
    }
  });
  it('unloaded: φ = 0 unstable, φ = ±φ₀ stable', () => {
    expect(summary(equilibria(sys, 0))).toEqual([[-0.3491, 'stable'], [0, 'unstable'], [0.3491, 'stable']]);
  });
  it('limit load KL((cosφ₀)^{-2/3} − 1)^{3/2} = KL tan³φ*, the maximum of F_eq', () => {
    const a = sliderLimitAngle(p), L = sliderLimitLoad(p);
    expect(L).toBeCloseTo(Math.tan(a) ** 3, 12);
    expect(sys.branches[0].load(a)).toBeCloseTo(L, 12);
    expect(equilibria(sys, 0.99 * L)).toHaveLength(3);
    const above = equilibria(sys, 1.01 * L);
    expect(above).toHaveLength(1);
    expect(above[0].q).toBeLessThan(-p.alpha0);
  });
  it('small φ₀: equilibria are the roots of φ³ − φ₀²φ + 2F/(KL) = 0', () => {
    const small = { alpha0: deg(10), approx: true };
    const f0 = small.alpha0, lam = 0.5 * sliderLimitLoad(small);
    const eqs = equilibria(slider(small), lam);
    expect(eqs).toHaveLength(3);
    for (const e of eqs) expect(e.q ** 3 - f0 * f0 * e.q + 2 * lam).toBeCloseTo(0, 12);
    expect(sliderLimitLoad(small)).toBeCloseTo(f0 ** 3 / (3 * Math.sqrt(3)), 12);
    const exact = sliderLimitLoad({ ...small, approx: false });
    expect(Math.abs(sliderLimitLoad(small) - exact) / exact).toBeLessThan(0.03);
  });
  it('steps are valid LaTeX', () => {
    for (const s of SLIDER_STEPS)
      for (const t of [...s.blocks.flatMap((b) => (b.kind === 'eq' ? [b.latex] : b.text.split('$').filter((_, i) => i % 2))), s.result ?? ''])
        expect(() => katex.renderToString(t, { throwOnError: true }), t).not.toThrow();
  });
});
