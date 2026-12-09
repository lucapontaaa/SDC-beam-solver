// The letter the student uses for the initial angle of a preset system (α₀, φ₀, x, β …):
// the solution is rewritten with it, as the professor writes it on the board.
import type { Step } from '../methods/types';

export interface AngleSymbol {
  /** LaTeX, always safe to paste after a command: "{x}", "{\\beta_0}" */
  tex: string;
  /** plain text for labels: "x", "β₀" */
  plain: string;
}

const GREEK: Record<string, [string, string]> = {
  alpha: ['\\alpha', 'α'], beta: ['\\beta', 'β'], gamma: ['\\gamma', 'γ'], delta: ['\\delta', 'δ'],
  theta: ['\\theta', 'θ'], phi: ['\\varphi', 'φ'], psi: ['\\psi', 'ψ'], omega: ['\\omega', 'ω'], vartheta: ['\\vartheta', 'ϑ'],
};
const UNICODE_GREEK: Record<string, string> = Object.fromEntries(Object.entries(GREEK).map(([k, [, u]]) => [u, k]));
const SUB = '₀₁₂₃₄₅₆₇₈₉';
/** Letters the systems already use for something else. */
const TAKEN = new Set(['k', 'K', 'l', 'L', 'P', 'F', 'V', 'W', 'e', 'E', 'O', 'A', 'B']);

/**
 * Reads what the student typed for the initial angle: a letter or a Greek name, optionally with a
 * one-digit subscript ("x", "a0", "alpha_0", "β₀", "phi0"). Null if it is not a plain symbol, if it is
 * a number, or if it clashes with the coordinate (without subscript) or the letters of the system.
 */
export function parseAngleSymbol(src: string, coordName: string): AngleSymbol | null {
  let t = src.trim();
  const subU = [...t].findIndex((c) => SUB.includes(c));
  if (subU >= 0) t = t.slice(0, subU) + '_' + SUB.indexOf(t[subU]) + t.slice(subU + 1);
  const m = t.match(/^([A-Za-z]+|[αβγδθφψωϑ])_?(\d)?$/);
  if (!m) return null;
  let [, base, sub] = m;
  if (UNICODE_GREEK[base]) base = UNICODE_GREEK[base];
  let tex: string, plain: string;
  if (GREEK[base]) [tex, plain] = GREEK[base];
  else if (base.length === 1) {
    if (!sub && TAKEN.has(base)) return null;
    tex = base; plain = base;
  } else return null;
  if (!sub && base === coordName) return null;
  if (sub) { tex += `_${sub}`; plain += SUB[Number(sub)]; }
  return { tex: `{${tex}}`, plain };
}

/** The steps with the initial angle written with the student's symbol. */
export function renameAngle(steps: Step[], fromTex: string, fromPlain: string, to: AngleSymbol): Step[] {
  const tex = (s: string) => s.split(fromTex).join(to.tex);
  const text = (s: string) => tex(s).split(fromPlain).join(to.plain);
  return steps.map((st) => ({
    ...st,
    title: text(st.title),
    result: st.result && tex(st.result),
    blocks: st.blocks.map((b) => (b.kind === 'eq' ? { ...b, latex: tex(b.latex) } : { ...b, text: text(b.text) })),
  }));
}
