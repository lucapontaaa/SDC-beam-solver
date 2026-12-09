import { describe, expect, it } from 'vitest';
import katex from 'katex';
import type { Step } from '../methods/types';
import { ROD_EXAMPLES, analyzeRod, energyTex, parseCouple, parseForce, parsePosition, parseStiffness, rodSteps, rowsToItems, trigTex, type RodRow, type RodRowData } from './rod';
import { equilibria } from './systems';

let n = 0;
const rows = (rs: RodRowData[]) => rs.map((r) => ({ ...r, id: ++n }) as RodRow);
const solve = (rs: RodRowData[]) => {
  const { items, errors } = rowsToItems(rows(rs));
  expect(errors).toEqual([]);
  return { items, a: analyzeRod(items) };
};
const summary = (eqs: ReturnType<typeof equilibria>) => eqs.map((e) => [Number(e.q.toFixed(4)), e.stability]);
const allTex = (steps: Step[]) => steps.flatMap((s) => [
  ...s.blocks.flatMap((b) => (b.kind === 'eq' ? [b.latex] : b.text.split('$').filter((_, i) => i % 2))),
  ...(s.result ? [s.result] : []),
]);

describe('inputs', () => {
  it('reads positions, stiffnesses, forces and couples', () => {
    expect(parsePosition('l/2')?.toLatex()).toBe('\\frac{1}{2}l');
    expect(parsePosition('2l')).toBeNull();
    expect(parsePosition('0')).toBeNull();
    expect(parseStiffness('2k')?.toLatex()).toBe('2k');
    expect(parseStiffness('k/l^2')?.toLatex()).toBe('\\frac{k}{l^{2}}');
    expect(parseStiffness('P')).toBeNull();
    expect(parseForce('P/2')?.toLatex()).toBe('\\frac{1}{2}P');
    expect(parseForce('-P')).toBeNull();
    expect(parseForce('k')).toBeNull();
    expect(parseCouple('-Pl/2')?.toLatex()).toBe('-\\frac{1}{2}Pl');
    expect(parseCouple('P')).toBeNull();
  });
  it('reports every bad row', () => {
    const { errors } = rowsToItems(rows([{ kind: 'spring', at: '3l', value: 'P', dir: 'h' }]));
    expect(errors.map((e) => e.message)).toHaveLength(2);
  });
});

describe('rotational spring (lecture 14, exercise 1)', () => {
  const { items, a } = solve(ROD_EXAMPLES[0].rows);
  it('writes V, V′, V″ and the equilibrium path as in the lecture', () => {
    expect(energyTex(a.V)).toBe('\\frac{1}{2}k\\,\\theta^2 + Pl\\,(1 - \\cos\\theta)'.replace('+ Pl', '- Pl'));
    expect(trigTex(a.dV)).toBe('k\\,\\theta - Pl\\,\\sin\\theta');
    expect(trigTex(a.d2V)).toBe('k - Pl\\,\\cos\\theta');
    expect(a.path.kind === 'explicit' && trigTex(a.path.Peq)).toBe('\\frac{k}{l}\\,\\dfrac{\\theta}{\\sin\\theta}');
    expect(a.Pcr?.toLatex()).toBe('\\frac{k}{l}');
    expect(a.straight).toBe('below');
    expect(a.bifurcation).toBe('stable');
    expect(a.branchStability).toBe('stable');
  });
  it('states the lecture conclusion in the stability step', () => {
    const st = rodSteps(items, a).find((x) => x.title === 'Stability')!;
    expect(st.blocks.some((b) => b.kind === 'eq' && b.latex === "V''(0) = k - Pl")).toBe(true);
    expect(st.result).toBe('\\theta = 0 \\text{ stable for } P < \\frac{k}{l},\\ \\text{unstable for } P > \\frac{k}{l}; \\quad \\pm\\theta_{eq} \\neq 0 \\text{ always stable}');
  });
  it('finds the equilibria of the lecture', () => {
    expect(summary(equilibria(a.system, 0.5))).toEqual([[0, 'stable']]);
    const eqs = equilibria(a.system, 2);
    expect(eqs.map((e) => e.stability)).toEqual(['stable', 'unstable', 'stable']);
    expect(eqs[2].q / Math.sin(eqs[2].q)).toBeCloseTo(2, 9);
  });
  it('steps are valid LaTeX', () => {
    for (const t of allTex(rodSteps(items, a))) expect(() => katex.renderToString(t, { throwOnError: true }), t).not.toThrow();
  });
});

describe('translational spring at the top', () => {
  const { a } = solve(ROD_EXAMPLES[1].rows);
  it('P_eq = kl cosθ, P_cr = kl, unstable bifurcation', () => {
    expect(a.path.kind === 'explicit' && trigTex(a.path.Peq)).toBe('kl\\,\\cos\\theta');
    expect(a.Pcr?.toLatex()).toBe('kl');
    expect(a.bifurcation).toBe('unstable');
    expect(a.branchStability).toBe('unstable');
    expect(summary(equilibria(a.system, 0.5))).toEqual([[-1.0472, 'unstable'], [0, 'stable'], [1.0472, 'unstable']]);
    expect(summary(equilibria(a.system, 1.5)).filter(([q]) => Math.abs(q as number) < Math.PI / 2)).toEqual([[0, 'unstable']]);
  });
});

describe('other rods', () => {
  it('spring at mid-height: P_cr = kl/4', () => {
    expect(solve(ROD_EXAMPLES[2].rows).a.Pcr?.toLatex()).toBe('\\frac{1}{4}kl');
  });
  it('rotational + translational springs add up: P_cr = k/l + kl', () => {
    const { a } = solve([{ kind: 'rot', value: 'k' }, { kind: 'spring', at: 'l', value: 'k', dir: 'h' }, { kind: 'force', at: 'l', value: 'P', dir: 'down' }]);
    expect(a.Pcr?.toLatex()).toBe('kl + \\frac{k}{l}');
  });
  it('a pulling load (up) never destabilises the straight rod', () => {
    const { a } = solve([{ kind: 'rot', value: 'k' }, { kind: 'force', at: 'l', value: 'P', dir: 'up' }]);
    expect(a.Pcr).toBeNull();
    expect(a.straight).toBe('always');
  });
  it('a horizontal load removes the straight equilibrium (imperfect system)', () => {
    const { items, a } = solve([{ kind: 'rot', value: 'k' }, { kind: 'force', at: 'l', value: 'P', dir: 'right' }]);
    expect(a.trivial).toBe(false);
    expect(a.path.kind === 'ratio' && `${trigTex(a.path.num)} / ${trigTex(a.path.den)}`).toBe('k\\,\\theta / l\\,\\cos\\theta');
    for (const t of allTex(rodSteps(items, a))) expect(() => katex.renderToString(t, { throwOnError: true }), t).not.toThrow();
    // kθ = Pl cosθ: one equilibrium leaning right, stable
    const eqs = equilibria(a.system, 1);
    expect(eqs.filter((e) => e.stability === 'stable').some((e) => Math.abs(e.q - 0.7391) < 1e-3)).toBe(true);
  });
  it('vertical spring and couple are accepted', () => {
    const { items, a } = solve([{ kind: 'spring', at: 'l', value: 'k', dir: 'v' }, { kind: 'rot', value: 'k' }, { kind: 'couple', value: 'Pl' }]);
    for (const t of allTex(rodSteps(items, a))) expect(() => katex.renderToString(t, { throwOnError: true }), t).not.toThrow();
  });
});
