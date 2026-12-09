// Stability page (Lecture 14): pick a 1-DoF system, follow the symbolic solution, then explore a load.
import { useMemo, useState } from 'preact/hooks';
import { STEPS } from '../stability/steps';
import {
  archLimitAngle, equilibria, makeSystem, type ArchParams, type Equilibrium, type StabilitySystem, type SystemId,
} from '../stability/systems';
import { Stepper } from './Stepper';
import { Tex } from './Tex';

const SYSTEMS: { id: SystemId; label: string }[] = [
  { id: 'rotational', label: 'Rod + rotational spring' },
  { id: 'translational', label: 'Rod + translational spring' },
  { id: 'arch', label: 'Two-rod arch + spring' },
];
const MAX_RATIO: Record<SystemId, number> = { rotational: 3, translational: 2, arch: 1.6 };
const STABLE = 'var(--ok)', UNSTABLE = 'var(--load)';
const fmt = (x: number, d = 3) => (Math.abs(x) < 5e-12 ? '0' : x.toFixed(d));
const toDeg = (r: number) => (r * 180) / Math.PI;

// ---------- sketches ----------
function zigzag(x1: number, y1: number, x2: number, y2: number, n = 6, amp = 6) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  const pts = [`M${x1} ${y1}`, `L${x1 + ux * len * 0.2} ${y1 + uy * len * 0.2}`];
  for (let i = 0; i < n; i++) {
    const t = 0.2 + (0.6 * (i + 0.5)) / n, s = i % 2 ? -1 : 1;
    pts.push(`L${x1 + ux * len * t - uy * amp * s} ${y1 + uy * len * t + ux * amp * s}`);
  }
  pts.push(`L${x1 + ux * len * 0.8} ${y1 + uy * len * 0.8}`, `L${x2} ${y2}`);
  return pts.join(' ');
}

const Arrow = ({ x, y }: { x: number; y: number }) => (
  <g stroke={UNSTABLE} fill={UNSTABLE}>
    <line x1={x} y1={y - 38} x2={x} y2={y - 6} stroke-width="2" />
    <path d={`M${x - 5} ${y - 10} L${x} ${y - 1} L${x + 5} ${y - 10} Z`} />
    <text x={x + 7} y={y - 26} font-size="13" stroke="none">P</text>
  </g>
);

function Sketch({ id, alpha0 }: { id: SystemId; alpha0: number }) {
  const W = 280, H = 210;
  if (id === 'arch') {
    const ox = 40, ax = 240, y = 165, half = (ax - ox) / 2, a = Math.min(Math.max(alpha0, 0.15), 1.1);
    const bx = ox + half, by = y - half * Math.tan(a);
    return (
      <svg viewBox={`0 0 ${W} ${H}`} class="sketch" aria-label="Two-rod arch sketch">
        <path d={zigzag(ox, y, ax, y, 8, 5)} fill="none" stroke="var(--mut)" stroke-width="1.5" />
        <line x1={ox} y1={y} x2={bx} y2={by} stroke="var(--fg)" stroke-width="4" />
        <line x1={ax} y1={y} x2={bx} y2={by} stroke="var(--fg)" stroke-width="4" />
        <circle cx={bx} cy={by} r="5" fill="var(--card)" stroke="var(--fg)" stroke-width="2" />
        <path d={`M${ox} ${y} l-9 15 h18 Z`} fill="none" stroke="var(--fg)" />
        <circle cx={ox} cy={y} r="4" fill="var(--card)" stroke="var(--fg)" stroke-width="2" />
        <path d={`M${ax} ${y} l-9 13 h18 Z`} fill="none" stroke="var(--fg)" />
        <circle cx={ax - 5} cy={y + 17} r="3" fill="none" stroke="var(--fg)" /><circle cx={ax + 5} cy={y + 17} r="3" fill="none" stroke="var(--fg)" />
        <path d={`M${ox + 34} ${y} A34 34 0 0 0 ${ox + 34 * Math.cos(a)} ${y - 34 * Math.sin(a)}`} fill="none" stroke="var(--acc)" />
        <text x={ox + 38} y={y - 8} font-size="12" fill="var(--acc)">α₀</text>
        <Arrow x={bx} y={by - 6} />
        <text x={ox - 14} y={y + 4} font-size="12" fill="var(--mut)">O</text>
        <text x={ax + 10} y={y + 4} font-size="12" fill="var(--mut)">A</text>
        <text x={bx + 10} y={by + 4} font-size="12" fill="var(--mut)">B</text>
        <text x={(ox + bx) / 2 - 14} y={(y + by) / 2 - 4} font-size="12" fill="var(--acc)">l</text>
        <text x={(ax + bx) / 2 + 8} y={(y + by) / 2 - 4} font-size="12" fill="var(--acc)">l</text>
        <text x={bx - 4} y={y + 20} font-size="12" fill="var(--mut)">k</text>
      </svg>
    );
  }
  const bx = 110, by = 180, L = 130, t = 0.42, tx = bx + L * Math.sin(t), ty = by - L * Math.cos(t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="sketch" aria-label={id === 'rotational' ? 'Rod with rotational spring sketch' : 'Rod with translational spring sketch'}>
      <line x1={bx} y1={by} x2={bx} y2={by - L - 10} stroke="var(--mut)" stroke-dasharray="4 4" />
      <line x1={bx} y1={by} x2={tx} y2={ty} stroke="var(--fg)" stroke-width="4" />
      <path d={`M${bx} ${by - 60} A60 60 0 0 1 ${bx + 60 * Math.sin(t)} ${by - 60 * Math.cos(t)}`} fill="none" stroke="var(--acc)" />
      <text x={bx + 10} y={by - 66} font-size="12" fill="var(--acc)">θ</text>
      <text x={(bx + tx) / 2 + 8} y={(by + ty) / 2 + 14} font-size="12" fill="var(--acc)">l</text>
      <path d={`M${bx} ${by} l-10 16 h20 Z`} fill="none" stroke="var(--fg)" />
      <circle cx={bx} cy={by} r="4" fill="var(--card)" stroke="var(--fg)" stroke-width="2" />
      {id === 'rotational' ? (
        <>
          <path d={`M${bx + 4} ${by} a8 8 0 1 1 -8 -8 a13 13 0 1 1 -6 22`} fill="none" stroke="var(--mut)" stroke-width="1.5" />
          <text x={bx - 38} y={by + 4} font-size="12" fill="var(--mut)">k</text>
        </>
      ) : (
        <>
          <path d={zigzag(tx, ty, 250, ty, 6, 5)} fill="none" stroke="var(--mut)" stroke-width="1.5" />
          <line x1={250} y1={ty - 16} x2={250} y2={ty + 16} stroke="var(--fg)" stroke-width="2" />
          {[0, 1, 2, 3].map((i) => <line key={i} x1={250} y1={ty - 12 + i * 8} x2={258} y2={ty - 18 + i * 8} stroke="var(--fg)" />)}
          <text x={(tx + 250) / 2 - 4} y={ty - 12} font-size="12" fill="var(--mut)">k</text>
          <text x={150} y={by + 14} font-size="11" fill="var(--mut)">spring stays horizontal</text>
        </>
      )}
      <circle cx={tx} cy={ty} r="3" fill="var(--fg)" />
      <Arrow x={tx} y={ty - 4} />
    </svg>
  );
}

// ---------- plots ----------
const PW = 520, PH = 260, PX0 = 46, PX1 = PW - 14, PY0 = 14, PY1 = PH - 30;

function polylines(pts: { x: number; y: number; ok: boolean }[], inRange: (p: { x: number; y: number }) => boolean) {
  const out: { d: string; ok: boolean }[] = [];
  let cur: { d: string[]; ok: boolean } | null = null;
  for (const p of pts) {
    if (!inRange(p)) { if (cur) out.push({ d: cur.d.join(' '), ok: cur.ok }); cur = null; continue; }
    if (!cur || cur.ok !== p.ok) {
      if (cur) { cur.d.push(`L${p.x} ${p.y}`); out.push({ d: cur.d.join(' '), ok: cur.ok }); }
      cur = { d: [`M${p.x} ${p.y}`], ok: p.ok };
    } else cur.d.push(`L${p.x} ${p.y}`);
  }
  if (cur) out.push({ d: cur.d.join(' '), ok: cur.ok });
  return out;
}

function PathPlot({ sys, ratio, eqs }: { sys: StabilitySystem; ratio: number; eqs: Equilibrium[] }) {
  const [qa, qb] = sys.plotRange;
  const xs = [sys.pathX(qa), sys.pathX(qb)];
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymax = MAX_RATIO[sys.id] + 0.2, ymin = sys.id === 'arch' ? -ymax : 0;
  const X = (x: number) => PX0 + ((x - xmin) / (xmax - xmin)) * (PX1 - PX0);
  const Y = (y: number) => PY1 - ((y - ymin) / (ymax - ymin)) * (PY1 - PY0);
  const inRange = (p: { x: number; y: number }) => p.y >= PY0 - 1 && p.y <= PY1 + 1;
  const curves: { d: string; ok: boolean }[] = [];
  for (const br of sys.branches) {
    const pts = [];
    for (let i = 0; i <= 800; i++) {
      const q = qa + ((qb - qa) * i) / 800, L = br.load(q);
      pts.push({ x: X(sys.pathX(q)), y: Y(L / sys.ref), ok: sys.d2V(q, L) > 0 });
    }
    curves.push(...polylines(pts, inRange));
  }
  if (sys.trivial) {
    const pts = [];
    for (let i = 0; i <= 400; i++) {
      const r = ymin + ((ymax - ymin) * i) / 400;
      pts.push({ x: X(sys.pathX(0)), y: Y(r), ok: sys.d2V(0, r * sys.ref) > 0 });
    }
    curves.push(...polylines(pts, inRange));
  }
  const ticksX = sys.id === 'arch'
    ? [xmin, 0, xmax].map((v) => ({ v, t: fmt(v, 2) }))
    : sys.id === 'rotational'
      ? [[-Math.PI, '−π'], [-Math.PI / 2, '−π/2'], [0, '0'], [Math.PI / 2, 'π/2'], [Math.PI, 'π']].map(([v, t]) => ({ v: v as number, t: t as string }))
      : [[-Math.PI / 2, '−π/2'], [-Math.PI / 4, '−π/4'], [0, '0'], [Math.PI / 4, 'π/4'], [Math.PI / 2, 'π/2']].map(([v, t]) => ({ v: v as number, t: t as string }));
  const refName = sys.refKind === 'critical' ? 'P_cr' : 'P_lim';
  return (
    <div class="card" data-plot="path">
      <h2>{sys.trivial ? 'Bifurcation diagram' : 'Equilibrium path'}</h2>
      <svg viewBox={`0 0 ${PW} ${PH}`} style={{ width: '100%', height: 'auto', display: 'block' }} aria-label="Equilibrium path diagram">
        <line x1={PX0} y1={Y(0)} x2={PX1} y2={Y(0)} stroke="var(--mut)" />
        <line x1={X(0)} y1={PY0} x2={X(0)} y2={PY1} stroke="var(--line)" />
        <line x1={PX0} y1={Y(1)} x2={PX1} y2={Y(1)} stroke="var(--line)" stroke-dasharray="2 4" />
        <text x={PX0 - 4} y={Y(1) + 4} font-size="11" fill="var(--mut)" text-anchor="end">{refName}</text>
        <text x={PX0 - 4} y={Y(0) + 4} font-size="11" fill="var(--mut)" text-anchor="end">0</text>
        {ticksX.map(({ v, t }, i) => <text key={i} x={X(v)} y={PH - 14} font-size="11" fill="var(--mut)" text-anchor="middle">{t}</text>)}
        <text x={PX1} y={PH - 2} font-size="11" fill="var(--mut)" text-anchor="end">{sys.id === 'arch' ? 'δ / l (downward displacement of B)' : 'θ'}</text>
        <text x={PX0 + 4} y={PY0 + 2} font-size="11" fill="var(--mut)">P / {refName}</text>
        {curves.map((c, i) => <path key={i} d={c.d} fill="none" stroke={c.ok ? STABLE : UNSTABLE} stroke-width="2.4" stroke-dasharray={c.ok ? undefined : '6 4'} />)}
        <line x1={PX0} y1={Y(ratio)} x2={PX1} y2={Y(ratio)} stroke="var(--acc)" stroke-dasharray="3 3" />
        {eqs.filter((e) => e.q >= Math.min(qa, qb) && e.q <= Math.max(qa, qb)).map((e, i) => <circle key={i} cx={X(sys.pathX(e.q))} cy={Y(ratio)} r="5" fill={e.stability === 'stable' ? STABLE : 'var(--card)'} stroke={e.stability === 'stable' ? STABLE : UNSTABLE} stroke-width="2" />)}
      </svg>
      <p class="hint">Solid green: stable. Dashed red: unstable. Blue line: the chosen load; dots: its equilibria.</p>
    </div>
  );
}

function EnergyPlot({ sys, lambda, eqs }: { sys: StabilitySystem; lambda: number; eqs: Equilibrium[] }) {
  const [qa, qb] = sys.plotRange;
  const samples = Array.from({ length: 401 }, (_, i) => { const q = qa + ((qb - qa) * i) / 400; return { q, v: sys.V(q, lambda) }; });
  const vmin = Math.min(...samples.map((s) => s.v)), vmax = Math.max(...samples.map((s) => s.v));
  const pad = (vmax - vmin || 1) * 0.08;
  const X = (q: number) => PX0 + ((q - qa) / (qb - qa)) * (PX1 - PX0);
  const Y = (v: number) => PY1 - ((v - vmin + pad) / (vmax - vmin + 2 * pad)) * (PY1 - PY0);
  const d = samples.map((s, i) => `${i ? 'L' : 'M'}${X(s.q)} ${Y(s.v)}`).join(' ');
  return (
    <div class="card" data-plot="energy">
      <h2>Total potential energy at this load</h2>
      <svg viewBox={`0 0 ${PW} ${PH}`} style={{ width: '100%', height: 'auto', display: 'block' }} aria-label="Potential energy diagram">
        <line x1={X(0)} y1={PY0} x2={X(0)} y2={PY1} stroke="var(--line)" />
        <path d={d} fill="none" stroke="var(--acc)" stroke-width="2.2" />
        {eqs.filter((e) => e.q >= qa && e.q <= qb).map((e, i) => (
          <circle key={i} cx={X(e.q)} cy={Y(sys.V(e.q, lambda))} r="5" fill={e.stability === 'stable' ? STABLE : 'var(--card)'} stroke={e.stability === 'stable' ? STABLE : UNSTABLE} stroke-width="2" />
        ))}
        <text x={PX0 - 4} y={PY0 + 10} font-size="11" fill="var(--mut)" text-anchor="end">V</text>
        <text x={PX1} y={PH - 8} font-size="11" fill="var(--mut)" text-anchor="end">{sys.coord}</text>
        <text x={X(0)} y={PH - 8} font-size="11" fill="var(--mut)" text-anchor="middle">0</text>
      </svg>
      <p class="hint">Minima of V are stable equilibria, maxima unstable.</p>
    </div>
  );
}

// ---------- page ----------
export function StabilityPage() {
  const [id, setId] = useState<SystemId>('rotational');
  const [alpha0Deg, setAlpha0Deg] = useState('30');
  const [approx, setApprox] = useState(false);
  const [ratio, setRatio] = useState(1.5);

  const a0 = Number(alpha0Deg);
  const a0ok = Number.isFinite(a0) && a0 >= 1 && a0 <= 80;
  const params: ArchParams = { alpha0: ((a0ok ? a0 : 30) * Math.PI) / 180, approx };
  const sys = useMemo(() => makeSystem(id, params), [id, params.alpha0, approx]);
  const lambda = ratio * sys.ref;
  const eqs = useMemo(() => equilibria(sys, lambda), [sys, lambda]);
  const refName = sys.refKind === 'critical' ? 'P_{cr}' : 'P_{lim}';
  const pick = (next: SystemId) => { setId(next); setRatio(next === 'arch' ? 0.5 : 1.5); };

  return (
    <>
      <div class="card">
        <div class="row" role="tablist" aria-label="System">
          {SYSTEMS.map((s) => (
            <button key={s.id} role="tab" aria-selected={s.id === id} class={s.id === id ? 'tab on' : 'tab'} onClick={() => pick(s.id)}>{s.label}</button>
          ))}
        </div>
        <div class="row" style={{ marginTop: '10px', alignItems: 'flex-start' }}>
          <Sketch id={id} alpha0={params.alpha0} />
          <div style={{ flex: 1, minWidth: '240px' }}>
            {id === 'rotational' && <p>Rigid rod of length <i>l</i>, pinned at the base with a rotational spring <i>k</i>; dead load <i>P</i> at the top. Lecture 14, exercise 1.</p>}
            {id === 'translational' && <p>Rigid rod of length <i>l</i>, pinned at the base; horizontal spring <i>k</i> at the top whose end slides on a guide, so it stays horizontal; dead load <i>P</i> at the top.</p>}
            {id === 'arch' && (
              <>
                <p>Rigid rods <i>OB</i>, <i>AB</i> of length <i>l</i>, pin at <i>O</i>, roller at <i>A</i>, spring <i>k</i> between <i>O</i> and <i>A</i> unloaded at the initial angle α₀; load <i>P</i> at <i>B</i>. Lecture 14, exercise 2.</p>
                <div class="row">
                  <label>α₀ in degrees (for the diagrams) <input class="c" aria-label="Initial angle in degrees" value={alpha0Deg} onInput={(e) => setAlpha0Deg((e.target as HTMLInputElement).value)} /></label>
                  <label><input type="checkbox" checked={approx} onChange={(e) => setApprox((e.target as HTMLInputElement).checked)} /> approximate energy (small α₀)</label>
                </div>
                {!a0ok && <p class="msg err">α₀ must be a number of degrees between 1 and 80; the diagrams use 30°.</p>}
              </>
            )}
            <p class="hint">The solution is symbolic in k, l, P{id === 'arch' ? ', α₀' : ''}. The diagrams below are drawn in units of <Tex latex={sys.loadUnitTex} /> and do not depend on the values of k and l.</p>
          </div>
        </div>
      </div>

      <Stepper key={id} steps={STEPS[id]} />

      <div class="card">
        <h2>Explore a load</h2>
        <div class="row">
          <label for="load-ratio">P / {sys.refKind === 'critical' ? 'P_cr' : 'P_lim'}</label>
          <input id="load-ratio" type="range" min="0" max={MAX_RATIO[id]} step="0.01" value={ratio} aria-label="Load ratio" onInput={(e) => setRatio(Number((e.target as HTMLInputElement).value))} style={{ flex: 1, minWidth: '160px' }} />
          <span data-testid="load-value"><Tex latex={`P = ${ratio.toFixed(2)}\\,${refName} = ${fmt(lambda)}\\,${sys.loadUnitTex}`} /></span>
        </div>
        {sys.refKind === 'limit' && (
          <p class="hint"><Tex latex={`P_{lim} = ${fmt(sys.ref, 4)}\\,kl,\\quad \\alpha^* = ${fmt(toDeg(archLimitAngle(params)), 2)}^\\circ`} /></p>
        )}
        <table aria-label="Equilibria at this load">
          <thead><tr><th>Equilibrium {sys.coord}</th><th>in degrees</th><th>V″ / <Tex latex={sys.energyUnitTex} /></th><th>Stability</th></tr></thead>
          <tbody>
            {eqs.map((e, i) => (
              <tr key={i}>
                <td>{fmt(e.q, 4)} rad</td>
                <td>{fmt(toDeg(e.q), 2)}°</td>
                <td>{fmt(e.d2V, 4)}</td>
                <td style={{ color: e.stability === 'stable' ? STABLE : e.stability === 'unstable' ? UNSTABLE : 'var(--mut)', fontWeight: 600 }}>
                  {e.stability === 'critical' ? 'critical (V″ = 0)' : e.stability}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div class="grid2">
        <PathPlot sys={sys} ratio={ratio} eqs={eqs} />
        <EnergyPlot sys={sys} lambda={lambda} eqs={eqs} />
      </div>
    </>
  );
}
