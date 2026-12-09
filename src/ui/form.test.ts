import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { beamFromCatalogue, type Beam, type CatalogueBeam } from '../beam';
import { formToBeam, type Form, type Row } from './form';

const catalogue = JSON.parse(readFileSync(new URL('../../test-cases/beams.json', import.meta.url), 'utf8'));

/** How a student would type a catalogue position: "3*l/2" → "3l/2". */
const typed = (expr: string) => expr.replace(/\*l/g, 'l').replace(/\s+/g, '');
/** How a student would type a catalogue value: "sqrt(2)*F" → "sqrt(2)F", "2*q" → "2q". */
const typedValue = (v: string) => v.replace(/\*/g, '');

function formFromCatalogue(b: CatalogueBeam): Form {
  let id = 1;
  const rows: Row[] = b.items.map((it) => {
    const r: Row = { id: id++, kind: it.kind as Row['kind'], s: typed(it.at ?? it.from!) };
    if (it.name) r.name = it.name;
    if (it.to) r.s2 = typed(it.to);
    if (it.value) r.value = typedValue(it.value);
    if (it.dir != null) r.dir = it.dir;
    if (it.side) r.side = it.side;
    if (it.imposed) r.imposed = { ...it.imposed };
    return r;
  });
  // length and origin: the left end sits at `from`, so the origin is −from from the left end
  return { length: typed(`(${b.to}) - (${b.from})`), originFromLeft: typed(`-(${b.from})`), rows };
}

function sameBeam(a: Beam, b: Beam) {
  const eq = (x: { equals(o: unknown): boolean } | undefined, y: unknown) => (x == null ? y == null : x.equals(y));
  expect(eq(a.from, b.from) && eq(a.to, b.to)).toBe(true);
  expect(a.constraints.length).toBe(b.constraints.length);
  a.constraints.forEach((c, i) => {
    const d = b.constraints[i];
    expect([c.kind, c.name]).toEqual([d.kind, d.name]);
    expect(c.at.equals(d.at)).toBe(true);
    for (const k of ['u', 'w', 'phi'] as const) expect(eq(c.imposed?.[k], d.imposed?.[k])).toBe(true);
  });
  expect(a.hinges.map((h) => h.at.evaluate())).toEqual(b.hinges.map((h) => h.at.evaluate()));
  expect(a.loads.length).toBe(b.loads.length);
  a.loads.forEach((l, i) => {
    const m = b.loads[i] as typeof l;
    expect(l.kind).toBe(m.kind);
    expect(l.value.equals(m.value)).toBe(true);
    if ('at' in l && 'at' in m) expect(l.at.equals(m.at)).toBe(true);
    if ('from' in l && 'from' in m) expect(l.from.equals(m.from) && l.to.equals(m.to)).toBe(true);
    if ('dir' in l && 'dir' in m) expect(l.dir).toBe(m.dir);
    if (l.kind === 'couple' && m.kind === 'couple') expect(l.side).toBe(m.side);
  });
}

describe('formToBeam: every catalogue beam typed in the builder', () => {
  for (const c of catalogue.cases) {
    it(c.id, () => {
      const r = formToBeam(formFromCatalogue(c.beam));
      expect(r.ok, JSON.stringify(!r.ok && r.errors)).toBe(true);
      if (r.ok) sameBeam(r.beam, beamFromCatalogue(c.beam));
    });
  }
});

describe('formToBeam: row-level errors', () => {
  const form = (rows: Row[]): Form => ({ length: '2l', originFromLeft: '0', rows });
  it('rejects a position that is not a multiple of l', () => {
    const r = formToBeam(form([{ id: 7, kind: 'pin', name: 'A', s: '3x' }]));
    expect(r).toEqual({ ok: false, errors: [{ rowId: 7, message: 'Position "3x" is not a multiple of l (e.g. 3l/2).' }] });
  });
  it('rejects a value that is not a multiple of an allowed symbol', () => {
    for (const v of ['abc', '3', 'q', 'Fl'])
      expect(formToBeam(form([{ id: 2, kind: 'force', s: 'l', value: v, dir: 270 }]))).toEqual({ ok: false, errors: [{ rowId: 2, message: `Value "${v}" must be a multiple of F, ql or m/l, e.g. F, 2F, F/2.` }] });
  });
  it('reads symbolic load values', () => {
    const ok = (kind: 'force' | 'couple' | 'dforce' | 'dcouple', v: string, latex: string) => {
      const r = formToBeam(form([{ id: 2, kind, s: '0', s2: 'l', value: v, dir: 270 }]));
      expect(r.ok && r.beam.loads[0].value.toLatex()).toBe(latex);
    };
    ok('force', '-3/2 ql', '-\\frac{3}{2}ql');
    ok('force', '2F', '2F');
    ok('force', 'sqrt(2)F', '\\sqrt{2}F');
    ok('couple', 'ql²', 'ql^{2}');
    ok('couple', 'Fl/2', '\\frac{1}{2}Fl');
    ok('dforce', 'q', 'q');
    ok('dcouple', 'm', 'm');
  });
  it('rejects a bad beam length', () => {
    const r = formToBeam({ length: 'zero', originFromLeft: '0', rows: [] });
    expect(r).toEqual({ ok: false, errors: [{ rowId: null, message: 'Length "zero" is not a multiple of l (e.g. 4l).' }] });
  });
  it('accepts the usual ways of typing positions', () => {
    const r = formToBeam(form([
      { id: 1, kind: 'pin', name: 'A', s: '0' },
      { id: 2, kind: 'hinge', s: 'l/2' },
      { id: 3, kind: 'roller', name: 'B', s: '3l/2' },
      { id: 4, kind: 'force', s: '2 l', value: '-3/2 ql', dir: 315 },
    ]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.beam.constraints[1].at.evaluate()).toBeCloseTo(1.5);
    expect(r.beam.loads[0].value.toLatex()).toBe('-\\frac{3}{2}ql');
  });
});

describe('formToBeam: automatic letters left to right', () => {
  const ex1 = (extra: Row[]): Form => ({
    length: '4l', originFromLeft: 'l',
    rows: [{ id: 1, kind: 'pin', name: 'B', s: '0' }, { id: 2, kind: 'roller', name: 'C', s: '2l' }, { id: 3, kind: 'force', s: '-l', value: 'F', dir: 270 }, ...extra],
  });
  it('names an unnamed roller at the right end D (points A, B, C, D from the left)', () => {
    const r = formToBeam(ex1([{ id: 4, kind: 'roller', name: '', s: '3l' }]));
    expect(r.ok && r.beam.constraints.map((c) => c.name)).toEqual(['B', 'C', 'D']);
  });
  it('letters every unnamed constraint by position', () => {
    const r = formToBeam({ length: '2l', originFromLeft: '0', rows: [{ id: 1, kind: 'roller', name: '', s: '2l' }, { id: 2, kind: 'fixed', name: '', s: '0' }, { id: 3, kind: 'hinge', s: 'l' }] });
    expect(r.ok && r.beam.constraints.map((c) => c.name)).toEqual(['C', 'A']);
  });
  it('keeps names you typed and avoids reusing them', () => {
    const r = formToBeam({ length: '2l', originFromLeft: '0', rows: [{ id: 1, kind: 'pin', name: 'B', s: '0' }, { id: 2, kind: 'roller', name: '', s: 'l' }] });
    expect(r.ok && r.beam.constraints.map((c) => c.name)).toEqual(['B', 'C']);
  });
});
