// Line breaks for long formulas on a phone, as one would write them on paper:
// level 1 puts the parts joined by \qquad / \quad / ";" on separate lines,
// level 2 also starts a new line at each top-level "=" or "⇒" of a part, aligned on the sign,
// level 3 also puts each term of a long sum on its own line.

const SEPARATORS = ['\\qquad', '\\quad'];
const RELATIONS = ['\\;\\Rightarrow\\;', '\\Rightarrow', '\\;\\iff\\;', '\\iff', '\\simeq', '='];

/** Splits `latex` at the top level (outside braces, \left…\right and environments) before each match of `at`. */
function splitTop(latex: string, at: string[], keep: boolean): string[] {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < latex.length; i++) {
    const c = latex[i];
    if (c === '\\') {
      const rest = latex.slice(i);
      if (/^\\(left|begin)(?![A-Za-z])/.test(rest)) depth++;
      else if (/^\\(right|end)(?![A-Za-z])/.test(rest)) depth--;
      if (depth === 0) {
        const m = at.find((s) => rest.startsWith(s) && !/[A-Za-z]/.test(rest[s.length] ?? '') );
        if (m) { out.push(latex.slice(start, i)); start = keep ? i : i + m.length; i += m.length - 1; continue; }
      }
      const cmd = rest.match(/^\\([A-Za-z]+|.)/);
      i += (cmd?.[0].length ?? 1) - 1;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (depth === 0 && at.includes(c)) { out.push(latex.slice(start, i)); start = keep ? i : i + 1; }
  }
  out.push(latex.slice(start));
  return out.map((s) => s.trim()).filter((s) => s && s !== ',' && s !== ';');
}

/** Drops a leading/trailing comma or semicolon and a trailing spacing command left by the split. */
function trimJoin(src: string): string {
  let s = src.trim();
  for (;;) {
    const before = s;
    if (s.startsWith(',') || s.startsWith(';')) s = s.slice(1).trim();
    const end = s.slice(-2);
    if (end === '\\,' || end === '\\;' || end === '\\:' || end === '\\!') s = s.slice(0, -2).trim();
    else if ((s.endsWith(',') || s.endsWith(';')) && s[s.length - 2] !== '\\') s = s.slice(0, -1).trim();
    if (s === before) return s;
  }
}

/** Splits a sum before each top-level binary + or − (outside braces, parentheses, \left…\right, environments). */
function splitSum(row: string): string[] {
  const out: string[] = [];
  let depth = 0, paren = 0, start = 0, prev = '';
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (c === '\\') {
      const rest = row.slice(i);
      if (/^\\(left|begin)(?![A-Za-z])/.test(rest)) depth++;
      else if (/^\\(right|end)(?![A-Za-z])/.test(rest)) depth--;
      const cmd = rest.match(/^\\([A-Za-z]+|.)/);
      i += (cmd?.[0].length ?? 1) - 1;
      prev = 'x';
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '(' || c === '[') paren++;
    else if (c === ')' || c === ']') paren--;
    else if ((c === '+' || c === '-') && depth === 0 && paren === 0 && prev && !'=(&^_{+-'.includes(prev)) {
      out.push(row.slice(start, i).trim());
      start = i;
    }
    if (c !== ' ') prev = c;
  }
  out.push(row.slice(start).trim());
  return out.filter(Boolean);
}

export function breakLatex(latex: string, level: number): string {
  if (level <= 0) return latex;
  const parts = splitTop(latex, SEPARATORS, false).map(trimJoin).filter(Boolean);
  const lines = parts.map((p) => {
    if (level < 2) return p;
    const rel = splitTop(p, RELATIONS, true);
    // level 3: long sums go on, one term per line, indented under the sign
    const rows = (r: string, lead: string) => (level < 3 ? [lead + r] : splitSum(r).map((t, k) => (k ? `&\\quad ${t}` : lead + t)));
    if (rel.length < 2) {
      if (level < 3 || splitSum(p).length < 2) return p;
      return `\\begin{aligned}${rows(p, '&').join(' \\\\ ')}\\end{aligned}`;
    }
    return `\\begin{aligned}${rel[0]} ${rel.slice(1).flatMap((r) => rows(r, '&')).join(' \\\\ ')}\\end{aligned}`;
  });
  return lines.length > 1 || level >= 2 ? `\\begin{gathered}${lines.join(' \\\\[4pt] ')}\\end{gathered}` : latex;
}
