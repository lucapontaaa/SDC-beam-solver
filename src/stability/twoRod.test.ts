import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { parseAngleSymbol } from './angleSymbol';
import { equilibria } from './systems';
import { TWO_ROD_EXAMPLES, analyzeTwoRod, rowsToItems, twoRodSteps, type TwoRodRowData } from './twoRod';

const phi0 = parseAngleSymbol('φ₀', 'phi')!;
const solve = (rows: TwoRodRowData[], rest: typeof phi0 | null, domain: 'full' | 'half') => {
  const p = rowsToItems(rows.map((r, i) => ({ ...r, id: i + 1 }) as never));
  expect(p.errors).toEqual([]);
  const an = analyzeTwoRod(p.items, p.load, rest, domain);
  const steps = twoRodSteps(p.items, an, p.load, rest, domain);
  const tex = steps.flatMap((s) => [s.result ?? '', ...s.blocks.map((b) => (b.kind === 'eq' ? b.latex : b.text))]);
  return { an, steps, all: tex.join('\n') };
};
const results = (steps: { title: string; result?: string }[]) => Object.fromEntries(steps.map((s) => [s.title, s.result]));

describe('two rods with a hinge (Lecture 23)', () => {
  it('ex. 3: spring A–C, force F at C to the right', () => {
    const { an, steps } = solve([{ kind: 'axial', value: 'k' }, { kind: 'forceC', value: 'F', dir: 'right' }], phi0, 'full');
    const r = results(steps);
    expect(r['Total potential energy']).toBe('V(\\varphi) = 2kl^{2}\\,(\\cos\\varphi - \\cos{\\varphi_0})^2 - 2Fl\\,(\\cos\\varphi - \\cos{\\varphi_0})');
    expect(r['Equilibrium configurations']).toBe('\\varphi = 0,\\ \\varphi = \\pi \\ \\ \\forall F; \\qquad F_{eq}(\\varphi) = 2kl\\,(\\cos\\varphi - \\cos{\\varphi_0})');
    expect(an.trivial.map((t) => [t.tex, t.regime, t.crTex])).toEqual([['0', 'above', '2kl\\,(1 - \\cos{\\varphi_0})'], ['\\pi', 'never', null]]);
    expect(an.branchStability).toBe('stable'); // V″(φ_eq) = 4kl² sin²φ_eq > 0
    // F < F_cr: φ = 0 unstable, ±φ_eq stable, φ = π unstable; F > F_cr: φ = 0 stable, φ = π unstable
    const below = equilibria(an.system, 0.5 * an.system.ref).map((e) => [Math.round(e.q * 1e6) / 1e6, e.stability]);
    expect(below.filter(([, s]) => s === 'stable').length).toBe(2);
    expect(below).toContainEqual([0, 'unstable']);
    expect(below).toContainEqual([Math.round(Math.PI * 1e6) / 1e6, 'unstable']);
    const above = equilibria(an.system, 1.5 * an.system.ref).map((e) => [Math.round(e.q * 1e6) / 1e6, e.stability]);
    expect(above).toEqual([[0, 'stable'], [Math.round(Math.PI * 1e6) / 1e6, 'unstable']]);
  });

  it('ex. 4: rotational spring at B, force F down at B', () => {
    const { an, steps } = solve([{ kind: 'rotB', value: 'k' }, { kind: 'forceB', value: 'F', dir: 'down' }], phi0, 'half');
    const r = results(steps);
    expect(r['Total potential energy']).toBe('V(\\varphi) = 2k\\,(\\varphi - {\\varphi_0})^2 + Fl\\,(\\sin\\varphi - \\sin{\\varphi_0})');
    expect(r['Equilibrium configurations']).toBe('F_{eq}(\\varphi) = \\dfrac{-4k\\,(\\varphi - {\\varphi_0})}{l\\,\\cos\\varphi}');
    expect(an.trivial).toEqual([]);
    expect(an.branchStability).toBe('stable');
    // one equilibrium for every F > 0, between −π/2 and φ₀, tending to −π/2
    for (const lam of [0.5, 3, 50]) {
      const e = equilibria(an.system, lam);
      expect(e.length).toBe(1);
      expect(e[0].stability).toBe('stable');
      expect(e[0].q).toBeLessThan(Math.PI / 6);
    }
    expect(equilibria(an.system, 500)[0].q).toBeLessThan(-1.4);
  });

  it("ex. 4′: as ex. 4 with φ₀ = 0", () => {
    const { steps } = solve([{ kind: 'rotB', value: 'k' }, { kind: 'forceB', value: 'F', dir: 'down' }], null, 'half');
    expect(results(steps)['Total potential energy']).toBe('V(\\varphi) = 2k\\,\\varphi^2 + Fl\\,\\sin\\varphi');
  });

  it('ex. 5: rotational spring at B, compressive P at C', () => {
    const { an, steps } = solve([{ kind: 'rotB', value: 'k' }, { kind: 'forceC', value: 'P', dir: 'left' }], null, 'full');
    const r = results(steps);
    expect(r['Total potential energy']).toBe('V(\\varphi) = 2k\\,\\varphi^2 + 2Pl\\,(\\cos\\varphi - 1)');
    expect(r['Equilibrium configurations']).toBe('\\varphi = 0 \\ \\ \\forall P; \\qquad P_{eq}(\\varphi) = 2\\frac{k}{l}\\,\\dfrac{\\varphi}{\\sin\\varphi}');
    expect(an.trivial.map((t) => [t.d2Tex, t.regime, t.crTex, t.branchSide, t.branchStability])).toEqual([['4k - 2Pl', 'below', '2\\frac{k}{l}', 'above', 'stable']]);
    expect(r['Critical load at φ = 0']).toBe('P_{cr} = 2\\frac{k}{l}');
    expect(an.branchStability).toBe('stable');
    expect(equilibria(an.system, 0.5 * an.system.ref).map((e) => e.stability)).toEqual(['stable']);
    expect(equilibria(an.system, 2 * an.system.ref).map((e) => e.stability)).toEqual(['stable', 'unstable', 'stable']);
  });

  it('Lecture 14 ex. 2: the arch, with a snap-through', () => {
    const { an, steps } = solve([{ kind: 'axial', value: 'k' }, { kind: 'forceB', value: 'P', dir: 'down' }], phi0, 'half');
    expect(results(steps)['Equilibrium configurations']).toBe('P_{eq}(\\varphi) = \\dfrac{4kl\\,(\\cos\\varphi - \\cos{\\varphi_0})\\sin\\varphi}{\\cos\\varphi}');
    expect(an.branchStability).toBe('mixed');
    // limit load 4kl(1 − cos^{2/3}φ₀)^{3/2}: three equilibria just below it, one above
    const lim = 4 * (1 - Math.cbrt(Math.cos(Math.PI / 6)) ** 2) ** 1.5;
    expect(equilibria(an.system, 0.98 * lim).length).toBe(3);
    expect(equilibria(an.system, 1.02 * lim).length).toBe(1);
  });

  it('writes every example as valid LaTeX', () => {
    for (const ex of TWO_ROD_EXAMPLES) {
      const rest = ex.rest === '0' ? null : parseAngleSymbol(ex.rest, 'phi');
      const { all } = solve(ex.rows, rest, ex.domain);
      const chunks = all.split('\n').flatMap((t) => (t.includes('$') ? t.split('$').filter((_, i) => i % 2) : [t])).filter(Boolean);
      for (const c of chunks) expect(() => katex.renderToString(c, { throwOnError: true }), c).not.toThrow();
    }
  });

  it('refuses what it cannot solve', () => {
    const err = (rows: TwoRodRowData[]) => rowsToItems(rows.map((r, i) => ({ ...r, id: i + 1 }) as never)).errors.map((e) => e.message);
    expect(err([{ kind: 'axial', value: '3' }])[0]).toMatch(/multiple of k/);
    expect(err([{ kind: 'axial', value: 'k' }, { kind: 'forceB', value: 'F', dir: 'down' }, { kind: 'forceC', value: 'P', dir: 'left' }])).toEqual(['Use one load symbol for all the loads, F or P (e.g. F and 2F).']);
    expect(err([{ kind: 'forceB', value: 'F', dir: 'down' }])[0]).toMatch(/at least one spring/);
    expect(err([{ kind: 'rotB', value: 'k' }])[0]).toMatch(/Add a load/);
  });
});
