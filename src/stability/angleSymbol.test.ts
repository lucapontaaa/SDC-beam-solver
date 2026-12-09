import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { parseAngleSymbol, renameAngle } from './angleSymbol';
import { ARCH_STEPS, SLIDER_STEPS } from './steps';

describe('symbol of the initial angle', () => {
  it('reads letters, Greek names and subscripts', () => {
    expect(parseAngleSymbol('x', 'phi')).toEqual({ tex: '{x}', plain: 'x' });
    expect(parseAngleSymbol('a0', 'phi')).toEqual({ tex: '{a_0}', plain: 'a₀' });
    expect(parseAngleSymbol('beta_0', 'phi')).toEqual({ tex: '{\\beta_0}', plain: 'β₀' });
    expect(parseAngleSymbol('φ₀', 'phi')).toEqual({ tex: '{\\varphi_0}', plain: 'φ₀' });
    expect(parseAngleSymbol('theta', 'phi')).toEqual({ tex: '{\\theta}', plain: 'θ' });
  });
  it('refuses numbers, the coordinate and letters already in use', () => {
    for (const s of ['', '20', '0.3', 'phi', 'φ', 'K', 'L', 'F', 'x y', 'cos'])
      expect(parseAngleSymbol(s, 'phi')).toBeNull();
    expect(parseAngleSymbol('alpha', 'alpha')).toBeNull();
  });
  it('rewrites every step with the chosen symbol, as valid LaTeX', () => {
    const x = parseAngleSymbol('x', 'phi')!;
    for (const [steps, from, plain] of [[SLIDER_STEPS, '\\varphi_0', 'φ₀'], [ARCH_STEPS, '\\alpha_0', 'α₀']] as const) {
      const out = renameAngle(steps, from, plain, x);
      const all = JSON.stringify(out);
      expect(all).not.toContain(from.replace(/\\/g, '\\\\'));
      expect(all).not.toContain(plain);
      expect(all).toContain('{x}');
      for (const st of out) {
        const tex = [st.result ?? '', ...st.blocks.map((b) => (b.kind === 'eq' ? b.latex : ''))];
        for (const t of st.blocks.flatMap((b) => (b.kind === 'text' ? [...b.text.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]) : []))) tex.push(t);
        for (const t of tex.filter(Boolean)) expect(() => katex.renderToString(t, { throwOnError: true })).not.toThrow();
      }
    }
  });
});
