import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { breakLatex } from './breakLatex';
import { ARCH_STEPS, SLIDER_STEPS } from '../stability/steps';

describe('line breaks for long formulas', () => {
  const s = 'a = b \\;\\Rightarrow\\; c, \\qquad \\left(d = e\\right) \\quad f';
  it('leaves level 0 alone', () => expect(breakLatex(s, 0)).toBe(s));
  it('puts the parts joined by \\qquad / \\quad on separate lines, keeping spacing commands', () => {
    expect(breakLatex(s, 1)).toBe('\\begin{gathered}a = b \\;\\Rightarrow\\; c \\\\[4pt] \\left(d = e\\right) \\\\[4pt] f\\end{gathered}');
  });
  it('then breaks each part at its top-level relations, aligned on the sign', () => {
    expect(breakLatex(s, 2)).toBe('\\begin{gathered}\\begin{aligned}a &= b \\\\ &\\;\\Rightarrow\\; c\\end{aligned} \\\\[4pt] \\left(d = e\\right) \\\\[4pt] f\\end{gathered}');
  });
  it('never splits inside braces, \\left…\\right or environments', () => {
    const t = 'V(\\alpha) = \\frac{a = b}{2} + \\left.\\Big(k\\Big)\\right|_{P = P_{eq}} = \\begin{cases} 1 = 1 \\end{cases}';
    expect(breakLatex(t, 2).match(/&=/g)?.length).toBe(2);
  });
  it('keeps every stability formula valid LaTeX at every level', () => {
    for (const st of [...ARCH_STEPS, ...SLIDER_STEPS])
      for (const t of [st.result ?? '', ...st.blocks.map((b) => (b.kind === 'eq' ? b.latex : ''))].filter(Boolean))
        for (const level of [0, 1, 2, 3]) {
          const out = breakLatex(t, level);
          expect(() => katex.renderToString(out, { throwOnError: true }), out).not.toThrow();
          expect(out, 'a spacing command lost its backslash').not.toMatch(/(^|[^\\]);\\Rightarrow/);
        }
  });
});
