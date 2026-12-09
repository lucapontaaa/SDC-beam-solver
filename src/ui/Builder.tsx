// Beam builder (variant B of the prototype): table of elements + read-only live sketch.
import { useMemo, useState } from 'preact/hooks';
import { analyze, type Analysis, type Beam } from '../beam';
import { DIRECTIONS, KIND_LABEL, SYMBOL_MENU, formToBeam, type Form, type Row, type RowKind } from './form';
import { Sketch } from './Sketch';

/** What the site opens on: an empty beam of length l with the origin at its left end. */
export const EMPTY_FORM: Form = { length: 'l', originFromLeft: '0', rows: [] };

const IMPOSABLE: Record<'fixed' | 'pin' | 'roller', ('u' | 'w' | 'phi')[]> = { fixed: ['u', 'w', 'phi'], pin: ['u', 'w'], roller: ['w'] };
const IMPOSED_LABEL = { u: 'u', w: 'w', phi: 'φ' };

export function describeAnalysis(a: Analysis): { ok: boolean; text: string } {
  switch (a.status) {
    case 'invalid': return { ok: false, text: a.errors.join(' ') };
    case 'labile': return { ok: false, text: `Labile: ${a.reason}` };
    case 'out_of_scope': return { ok: false, text: a.reason };
    case 'ok': {
      const d = a.degree;
      if (d.total === 0) return { ok: true, text: 'Isostatic (degree 0).' };
      return { ok: true, text: `Hyperstatic, degree ${d.total} = ${d.flexural} flexural + ${d.axial} axial.` };
    }
  }
}

export function Builder({ initial = EMPTY_FORM, onConfirm }: { initial?: Form; onConfirm: (beam: Beam, analysis: Analysis, form: Form) => void }) {
  const [form, setForm] = useState<Form>(initial);
  const conv = useMemo(() => formToBeam(form), [form]);
  const analysis = useMemo(() => (conv.ok ? analyze(conv.beam) : null), [conv]);
  const status = analysis ? describeAnalysis(analysis) : null;
  const canConfirm = conv.ok && status?.ok === true;
  const rowErrors = conv.ok ? [] : conv.errors;

  const update = (id: number, patch: Partial<Row>) =>
    setForm((f) => ({ ...f, rows: f.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const remove = (id: number) => setForm((f) => ({ ...f, rows: f.rows.filter((r) => r.id !== id) }));
  const add = (kind: RowKind) =>
    setForm((f) => {
      const id = Math.max(0, ...f.rows.map((r) => r.id)) + 1;
      const row: Row = { id, kind, s: '0' };
      if (kind === 'fixed' || kind === 'pin' || kind === 'roller') row.name = '';
      if (kind === 'force' || kind === 'dforce') { row.value = SYMBOL_MENU[kind][0][0]; row.dir = 270; }
      if (kind === 'couple' || kind === 'dcouple') row.value = SYMBOL_MENU[kind][0][0];
      if (kind === 'dforce' || kind === 'dcouple') row.s2 = 'l';
      return { ...f, rows: [...f.rows, row] };
    });

  return (
    <div>
      <div class="card row">
        <label>Beam length <input class="s" aria-label="Beam length" value={form.length} onInput={(e) => setForm({ ...form, length: e.currentTarget.value })} /></label>
        <label>Origin of s, from the left end <input class="s" aria-label="Origin of s" value={form.originFromLeft} onInput={(e) => setForm({ ...form, originFromLeft: e.currentTarget.value })} /></label>
        <span class="hint">Everything is symbolic. Positions are multiples of l relative to the origin, e.g. <code>3l/2</code>, <code>-l</code>. Load values are multiples of the load symbols, e.g. <code>F</code>, <code>2F</code>, <code>ql/2</code>, <code>ql²</code>. Imposed values are symbolic: <code>phi</code> for an angle (φ), <code>x</code> for a displacement (u, w).</span>
      </div>

      <div class="card beam-sketch">
        {conv.ok ? <Sketch beam={conv.beam} /> : <div class="hint">Fix the highlighted rows to see the sketch.</div>}
      </div>

      <div class="card">
        <div class="table-scroll">
        <table class="stack-table">
          <thead><tr><th>Element</th><th>s</th><th>Value</th><th>Direction / side</th><th></th></tr></thead>
          <tbody>
            {form.rows.map((r) => {
              const err = rowErrors.filter((e) => e.rowId === r.id);
              const isConstraint = r.kind === 'fixed' || r.kind === 'pin' || r.kind === 'roller';
              return (
                <tr key={r.id} class={err.length ? 'bad' : ''}>
                  <td data-label="">
                    {KIND_LABEL[r.kind]}
                    {isConstraint && <input class="n" aria-label={`Name of row ${r.id}`} value={r.name} placeholder="auto" onInput={(e) => update(r.id, { name: e.currentTarget.value })} />}
                  </td>
                  <td data-label="s">
                    <input class="s" aria-label={`Position of row ${r.id}`} value={r.s} onInput={(e) => update(r.id, { s: e.currentTarget.value })} />
                    {r.s2 != null && <> → <input class="s" aria-label={`End of row ${r.id}`} value={r.s2} onInput={(e) => update(r.id, { s2: e.currentTarget.value })} /></>}
                  </td>
                  <td data-label="Value">
                    {r.value != null && (r.kind === 'force' || r.kind === 'couple' || r.kind === 'dforce' || r.kind === 'dcouple') && (
                      <input class="s" aria-label={`Value of row ${r.id}`} value={r.value} placeholder={SYMBOL_MENU[r.kind].map(([l]) => l).join(', ')}
                        title={`A multiple of ${SYMBOL_MENU[r.kind].map(([l]) => l).join(', ')}, e.g. ${SYMBOL_MENU[r.kind][0][0]}, 2${SYMBOL_MENU[r.kind][0][0]}, ${SYMBOL_MENU[r.kind][0][0]}/2`}
                        onInput={(e) => update(r.id, { value: e.currentTarget.value })} />
                    )}
                    {isConstraint && (
                      <span class="hint">
                        imposed{' '}
                        {IMPOSABLE[r.kind as 'fixed'].map((k) => (
                          <label key={k}>{IMPOSED_LABEL[k]} <input class="c" aria-label={`Imposed ${k} of row ${r.id}`} value={r.imposed?.[k] ?? ''} placeholder="—" onInput={(e) => update(r.id, { imposed: { ...r.imposed, [k]: e.currentTarget.value } })} /></label>
                        ))}
                      </span>
                    )}
                  </td>
                  <td data-label="Direction">
                    {(r.kind === 'force' || r.kind === 'dforce') && (
                      <select aria-label={`Direction of row ${r.id}`} value={String(r.dir)} onChange={(e) => update(r.id, { dir: Number(e.currentTarget.value) })}>
                        {DIRECTIONS.map(([d, label]) => <option key={d} value={String(d)}>{label}</option>)}
                      </select>
                    )}
                    {r.kind === 'couple' && (
                      <>
                        <span class="hint">+ counter-clockwise </span>
                        <select aria-label={`Side of row ${r.id}`} value={r.side ?? ''} onChange={(e) => update(r.id, { side: e.currentTarget.value as Row['side'] })}>
                          <option value="">(not on a hinge)</option><option value="left">left of hinge</option><option value="right">right of hinge</option>
                        </select>
                      </>
                    )}
                    {err.map((e, i) => <div key={i} class="msg err">{e.message}</div>)}
                  </td>
                  <td data-label=""><button class="icon" aria-label={`Remove row ${r.id}`} onClick={() => remove(r.id)}>✕</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        <div class="add">
          {(Object.keys(KIND_LABEL) as RowKind[]).map((k) => <button key={k} class="ghost" onClick={() => add(k)}>+ {KIND_LABEL[k]}</button>)}
        </div>
      </div>

      <div class="card row">
        {rowErrors.filter((e) => e.rowId === null).map((e, i) => <span key={i} class="msg err">{e.message}</span>)}
        {status && (form.rows.length === 0
          ? <span role="status" class="hint">Add supports and loads to build the beam.</span>
          : <span role="status" class={`msg ${status.ok ? 'ok' : 'err'}`}>{status.text}</span>)}
        <span style={{ flex: 1 }} />
        <button class="primary" disabled={!canConfirm} onClick={() => conv.ok && analysis && onConfirm(conv.beam, analysis, form)}>Confirm structure</button>
      </div>
    </div>
  );
}
