// Stability page (Lecture 14): build a rigid rod with springs and loads, or study the two-rod arch;
// follow the symbolic solution, then explore a load on the diagrams.
import { useMemo, useState } from 'preact/hooks';
import { ROD_EXAMPLES, analyzeRod, rodSteps, rowsToItems, type RodItem, type RodRow, type RodRowData } from '../stability/rod';
import { ARCH_STEPS, SLIDER_STEPS } from '../stability/steps';
import { arch, archLimitAngle, equilibria, slider, sliderLimitAngle, type ArchParams, type Equilibrium, type StabilitySystem } from '../stability/systems';
import type { Step } from '../methods/types';
import { parseAngleSymbol, renameAngle, type AngleSymbol } from '../stability/angleSymbol';
import {
  SAMPLE_PHI0, TWO_ROD_EXAMPLES, analyzeTwoRod, rowsToItems as rowsToTwoRod, twoRodSteps,
  type Domain, type TwoRodItem, type TwoRodRow, type TwoRodRowData,
} from '../stability/twoRod';
import { Stepper } from './Stepper';
import { Tex } from './Tex';

const STABLE = 'var(--green)', UNSTABLE = 'var(--red)';
const fmt = (x: number, d = 3) => (Math.abs(x) < 5e-12 ? '0' : x.toFixed(d));
const toDeg = (r: number) => (r * 180) / Math.PI;

// ---------- drawing helpers ----------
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

/** Arrow of length 36 pointing at (x, y) along (dx, dy), label at its tail. */
function Arrow({ x, y, dx, dy, label }: { x: number; y: number; dx: number; dy: number; label: string }) {
  const tx = x - dx * 36, ty = y - dy * 36, px = -dy, py = dx;
  return (
    <g stroke={UNSTABLE} fill={UNSTABLE}>
      <line x1={tx} y1={ty} x2={x - dx * 4} y2={y - dy * 4} stroke-width="2" />
      <path d={`M${x} ${y} L${x - dx * 10 + px * 5} ${y - dy * 10 + py * 5} L${x - dx * 10 - px * 5} ${y - dy * 10 - py * 5} Z`} stroke="none" />
      <text x={dx ? tx - dx * 5 : tx - 8} y={dy ? ty + (dy > 0 ? 4 : -4) : ty - 8} font-size="13" stroke="none" text-anchor={dx > 0 || !dx ? 'end' : 'start'} dominant-baseline="middle">{label}</text>
    </g>
  );
}

function Wall({ x1, y1, x2, y2, side }: { x1: number; y1: number; x2: number; y2: number; side: 1 | -1 }) {
  const vertical = x1 === x2;
  return (
    <g stroke="var(--ink)">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke-width="2" />
      {[0, 1, 2, 3].map((i) => {
        const t = 0.15 + i * 0.25, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        return vertical ? <line key={i} x1={x} y1={y} x2={x + 7 * side} y2={y - 7} /> : <line key={i} x1={x} y1={y} x2={x + 7} y2={y - 7 * side} />;
      })}
    </g>
  );
}

/** "\frac{1}{2}P" → "1/2 P" style text for SVG labels. */
const plain = (latex: string) => latex
  .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2 ').replace(/\^\{2\}/g, '²').replace(/\^\{(\d+)\}/g, '^$1')
  .replace(/[{}\\]/g, '').replace(/^-/, '−').replace(/\s+$/, '').replace(/ ([a-zA-Z])/g, '$1');

function RodSketch({ items }: { items: RodItem[] }) {
  const W = 340, H = 280, bx = 120, by = 236, Lp = 180, t = 0.32;
  const pt = (a: number) => ({ x: bx + a * Lp * Math.sin(t), y: by - a * Lp * Math.cos(t) });
  const tip = pt(1);
  const frac = (s: { evaluate: () => number }) => s.evaluate();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="sketch" role="img" aria-label="Sketch of the rod">
      <line x1={bx} y1={by} x2={bx} y2={by - Lp - 16} stroke="var(--muted)" stroke-dasharray="4 4" />
      <path d={`M${bx} ${by - 70} A70 70 0 0 1 ${bx + 70 * Math.sin(t)} ${by - 70 * Math.cos(t)}`} fill="none" stroke="var(--blue)" />
      <text x={bx + 12} y={by - 82} font-size="13" fill="var(--blue)" text-anchor="middle">θ</text>
      <line x1={bx} y1={by} x2={tip.x} y2={tip.y} stroke="var(--ink)" stroke-width="5" stroke-linecap="round" />
      <text x={(bx + tip.x) / 2 - 18} y={(by + tip.y) / 2 + 4} font-size="13" fill="var(--blue)">l</text>
      {items.map((it, i) => {
        if (it.kind === 'rot')
          return (
            <g key={i}>
              <path d={`M${bx + 4} ${by} a9 9 0 1 1 -9 -9 a15 15 0 1 1 -7 25`} fill="none" stroke="var(--muted)" stroke-width="1.6" />
              <text x={bx - 30} y={by + 4} font-size="12" fill="var(--muted)" text-anchor="end">{plain(it.k.toLatex())}</text>
            </g>
          );
        if (it.kind === 'spring') {
          const p = pt(frac(it.at));
          if (it.dir === 'h')
            return (
              <g key={i}>
                <path d={zigzag(p.x, p.y, 316, p.y, 6, 5)} fill="none" stroke="var(--muted)" stroke-width="1.6" />
                <Wall x1={316} y1={p.y - 16} x2={316} y2={p.y + 16} side={1} />
                <text x={(p.x + 316) / 2} y={p.y - 12} font-size="12" fill="var(--muted)" text-anchor="middle">{plain(it.k.toLatex())}</text>
              </g>
            );
          return (
            <g key={i}>
              <path d={zigzag(p.x, p.y, p.x, 22, 6, 5)} fill="none" stroke="var(--muted)" stroke-width="1.6" />
              <Wall x1={p.x - 18} y1={22} x2={p.x + 18} y2={22} side={-1} />
              <text x={p.x + 12} y={(p.y + 22) / 2} font-size="12" fill="var(--muted)">{plain(it.k.toLatex())}</text>
            </g>
          );
        }
        if (it.kind === 'force') {
          const p = pt(frac(it.at));
          const d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[it.dir];
          return <Arrow key={i} x={p.x} y={p.y} dx={d[0]} dy={d[1]} label={plain(it.P.toLatex())} />;
        }
        const p = pt(0.74), ccw = it.C.evaluate() > 0;
        return (
          <g key={i} stroke={UNSTABLE} fill="none">
            <path d={`M${p.x + 20} ${p.y + 8} A22 22 0 1 ${ccw ? 0 : 1} ${p.x - 20} ${p.y + 8}`} stroke-width="1.8" />
            <path d={ccw ? `M${p.x - 20} ${p.y + 8} l-5 -8 l9 1 Z` : `M${p.x + 20} ${p.y + 8} l5 -8 l-9 1 Z`} fill={UNSTABLE} stroke="none" />
            <text x={p.x + 26} y={p.y - 14} font-size="13" fill={UNSTABLE} stroke="none">{plain(it.C.toLatex())}</text>
          </g>
        );
      })}
      <path d={`M${bx} ${by} l-11 18 h22 Z`} fill="var(--sheet)" stroke="var(--ink)" />
      <line x1={bx - 18} y1={by + 18} x2={bx + 18} y2={by + 18} stroke="var(--ink)" stroke-width="2" />
      <circle cx={bx} cy={by} r="4.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
    </svg>
  );
}

function ArchSketch({ alpha0, label = 'α₀' }: { alpha0: number; label?: string }) {
  const W = 340, H = 220, ox = 50, ax = 290, y = 170, half = (ax - ox) / 2, a = Math.min(Math.max(alpha0, 0.15), 1.0);
  const bx = ox + half, by = y - half * Math.tan(a);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="sketch" role="img" aria-label="Sketch of the two-rod arch">
      <path d={zigzag(ox, y, ax, y, 8, 5)} fill="none" stroke="var(--muted)" stroke-width="1.6" />
      <line x1={ox} y1={y} x2={bx} y2={by} stroke="var(--ink)" stroke-width="5" stroke-linecap="round" />
      <line x1={ax} y1={y} x2={bx} y2={by} stroke="var(--ink)" stroke-width="5" stroke-linecap="round" />
      <circle cx={bx} cy={by} r="5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
      <path d={`M${ox} ${y} l-10 17 h20 Z`} fill="var(--sheet)" stroke="var(--ink)" />
      <line x1={ox - 17} y1={y + 17} x2={ox + 17} y2={y + 17} stroke="var(--ink)" stroke-width="2" />
      <circle cx={ox} cy={y} r="4.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
      <path d={`M${ax} ${y} l-10 14 h20 Z`} fill="var(--sheet)" stroke="var(--ink)" />
      <circle cx={ax - 5} cy={y + 18} r="3.5" fill="none" stroke="var(--ink)" /><circle cx={ax + 5} cy={y + 18} r="3.5" fill="none" stroke="var(--ink)" />
      <line x1={ax - 17} y1={y + 23} x2={ax + 17} y2={y + 23} stroke="var(--ink)" stroke-width="2" />
      <path d={`M${ox + 40} ${y} A40 40 0 0 0 ${ox + 40 * Math.cos(a)} ${y - 40 * Math.sin(a)}`} fill="none" stroke="var(--blue)" />
      <text x={ox + 45} y={y - 9} font-size="13" fill="var(--blue)">{label}</text>
      <Arrow x={bx} y={by - 7} dx={0} dy={1} label="P" />
      <text x={ox - 22} y={y + 5} font-size="13" fill="var(--muted)">O</text>
      <text x={ax + 12} y={y + 5} font-size="13" fill="var(--muted)">A</text>
      <text x={bx + 12} y={by + 6} font-size="13" fill="var(--muted)">B</text>
      <text x={(ox + bx) / 2 - 16} y={(y + by) / 2 - 2} font-size="13" fill="var(--blue)">l</text>
      <text x={(ax + bx) / 2 + 9} y={(y + by) / 2 - 2} font-size="13" fill="var(--blue)">l</text>
      <text x={bx} y={y + 22} font-size="12" fill="var(--muted)" text-anchor="middle">k</text>
    </svg>
  );
}

// ---------- diagrams ----------
const PW = 520, PH = 280, PX0 = 52, PX1 = PW - 16, PY0 = 16, PY1 = PH - 34;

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

const refLabel = (sys: StabilitySystem) => (sys.refKind === 'critical' ? `${sys.loadName}_cr` : sys.refKind === 'limit' ? `${sys.loadName}_lim` : '');
const angleTicks = (a: number, b: number) =>
  ([[-Math.PI, '−π'], [-Math.PI / 2, '−π/2'], [0, '0'], [Math.PI / 2, 'π/2'], [Math.PI, 'π']] as [number, string][]).filter(([v]) => v >= a - 1e-9 && v <= b + 1e-9);

/** Symbolic landmarks on the coordinate axis: the table and the ticks refer to them, never to numbers. */
interface Mark { q: number; tex: string; plain: string }
const ROD_MARKS: Mark[] = [
  { q: -Math.PI, tex: '-\\pi', plain: '−π' }, { q: -Math.PI / 2, tex: '-\\tfrac{\\pi}{2}', plain: '−π/2' }, { q: 0, tex: '0', plain: '0' },
  { q: Math.PI / 2, tex: '\\tfrac{\\pi}{2}', plain: 'π/2' }, { q: Math.PI, tex: '\\pi', plain: 'π' },
];
/** Where an equilibrium sits, written with the landmarks: "φ = −x" or "0 < φ₂ < φ*". */
function whereTex(q: number, i: number, coordTex: string, marks: Mark[]) {
  const on = marks.find((m) => Math.abs(m.q - q) < 1e-6);
  if (on) return `${coordTex} = ${on.tex}`;
  const lo = [...marks].reverse().find((m) => m.q < q), hi = marks.find((m) => m.q > q);
  const c = `${coordTex}_{${i}}`;
  return [lo && `${lo.tex} < `, c, hi && ` < ${hi.tex}`].filter(Boolean).join('');
}

function Dot({ cx, cy, e }: { cx: number; cy: number; e: Equilibrium }) {
  const ok = e.stability === 'stable';
  return <circle cx={cx} cy={cy} r="5.5" fill={ok ? STABLE : 'var(--sheet)'} stroke={ok ? STABLE : UNSTABLE} stroke-width="2.2" />;
}

function PathPlot({ sys, ratio, eqs, marks }: { sys: StabilitySystem; ratio: number; eqs: Equilibrium[]; marks?: Mark[] }) {
  const [qa, qb] = sys.plotRange;
  const xs = [sys.pathX(qa), sys.pathX(qb)];
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymax = sys.maxRatio + 0.2, ymin = sys.yMin;
  const X = (x: number) => PX0 + ((x - xmin) / (xmax - xmin)) * (PX1 - PX0);
  const Y = (y: number) => PY1 - ((y - ymin) / (ymax - ymin)) * (PY1 - PY0);
  const inRange = (p: { x: number; y: number }) => p.y >= PY0 - 1 && p.y <= PY1 + 1;
  const curves: { d: string; ok: boolean }[] = [];
  for (const br of sys.branches) {
    const pts = [];
    for (let i = 0; i <= 900; i++) {
      const q = qa + ((qb - qa) * i) / 900, L = br.load(q);
      pts.push({ x: X(sys.pathX(q)), y: Y(L / sys.ref), ok: sys.d2V(q, L) > 0 });
    }
    curves.push(...polylines(pts, inRange));
  }
  if (sys.trivial) {
    for (const q0 of sys.trivialAt ?? [0]) {
      const pts = [];
      for (let i = 0; i <= 400; i++) {
        const r = ymin + ((ymax - ymin) * i) / 400;
        pts.push({ x: X(sys.pathX(q0)), y: Y(r), ok: sys.d2V(q0, r * sys.ref) > 0 });
      }
      curves.push(...polylines(pts, inRange));
    }
  }
  const ticksX: [number, string][] = marks && sys.pathXTex === sys.coordTex
    ? marks.filter((m) => m.q >= Math.min(qa, qb) && m.q <= Math.max(qa, qb)).map((m) => [m.q, m.plain])
    : marks
    ? marks.filter((m) => !m.plain.includes('*') && !m.plain.includes('π')).filter((m) => m.q >= Math.min(qa, qb) && m.q <= Math.max(qa, qb)).map((m) => [sys.pathX(m.q), `${sys.coord} = ${m.plain}`])
    : angleTicks(xmin, xmax);
  const ref = refLabel(sys);
  return (
    <figure class="panel plot" data-plot="path">
      <figcaption>{sys.trivial ? 'Bifurcation diagram' : 'Equilibrium path'}</figcaption>
      <svg viewBox={`0 0 ${PW} ${PH}`} class="paper" role="img" aria-label="Equilibrium path diagram">
        {ymin < 0 && <line x1={PX0} y1={Y(0)} x2={PX1} y2={Y(0)} stroke="var(--muted)" />}
        <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke="var(--muted)" />
        <line x1={X(0)} y1={PY0} x2={X(0)} y2={PY1} stroke="var(--grid-strong)" />
        {ref && <line x1={PX0} y1={Y(1)} x2={PX1} y2={Y(1)} stroke="var(--muted)" stroke-dasharray="2 4" />}
        {ref && <text x={PX0 - 6} y={Y(1) + 4} font-size="12" fill="var(--muted)" text-anchor="end">{ref}</text>}
        <text x={PX0 - 6} y={Y(0) + 4} font-size="12" fill="var(--muted)" text-anchor="end">0</text>
        {ticksX.map(([v, t], i) => <text key={i} x={X(v)} y={PH - 16} font-size="12" fill="var(--muted)" text-anchor="middle">{t}</text>)}
        <text x={PX1} y={PH - 2} font-size="12" fill="var(--muted)" text-anchor="end">{sys.pathLabel}</text>
        <text x={PX0 + 6} y={PY0 + 4} font-size="12" fill="var(--muted)">{ref ? `${sys.loadName} / ${ref}` : `${sys.loadName} / ${plain(sys.loadUnitTex)}`}</text>
        {curves.map((c, i) => <path key={i} d={c.d} fill="none" stroke={c.ok ? STABLE : UNSTABLE} stroke-width="2.6" stroke-dasharray={c.ok ? undefined : '7 5'} stroke-linecap="round" />)}
        <line x1={PX0} y1={Y(ratio)} x2={PX1} y2={Y(ratio)} stroke="var(--blue)" stroke-width="1.4" />
        {eqs.filter((e) => e.q >= Math.min(qa, qb) && e.q <= Math.max(qa, qb)).map((e, i) => <Dot key={i} cx={X(sys.pathX(e.q))} cy={Y(ratio)} e={e} />)}
      </svg>
      <p class="note legend"><span class="key stable" />stable <span class="key unstable" />unstable <span class="key load" />chosen load</p>
    </figure>
  );
}

function EnergyPlot({ sys, lambda, eqs, marks }: { sys: StabilitySystem; lambda: number; eqs: Equilibrium[]; marks?: Mark[] }) {
  const [qa, qb] = sys.plotRange;
  const samples = Array.from({ length: 401 }, (_, i) => { const q = qa + ((qb - qa) * i) / 400; return { q, v: sys.V(q, lambda) }; });
  const vmin = Math.min(...samples.map((s) => s.v)), vmax = Math.max(...samples.map((s) => s.v));
  const pad = (vmax - vmin || 1) * 0.08;
  const X = (q: number) => PX0 + ((q - qa) / (qb - qa)) * (PX1 - PX0);
  const Y = (v: number) => PY1 - ((v - vmin + pad) / (vmax - vmin + 2 * pad)) * (PY1 - PY0);
  const d = samples.map((s, i) => `${i ? 'L' : 'M'}${X(s.q)} ${Y(s.v)}`).join(' ');
  return (
    <figure class="panel plot" data-plot="energy">
      <figcaption>Potential energy V({sys.coord}) at the chosen load</figcaption>
      <svg viewBox={`0 0 ${PW} ${PH}`} class="paper" role="img" aria-label="Potential energy diagram">
        <line x1={X(0)} y1={PY0} x2={X(0)} y2={PY1} stroke="var(--grid-strong)" />
        <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke="var(--muted)" />
        <path d={d} fill="none" stroke="var(--blue)" stroke-width="2.4" />
        {eqs.filter((e) => e.q >= qa && e.q <= qb).map((e, i) => <Dot key={i} cx={X(e.q)} cy={Y(sys.V(e.q, lambda))} e={e} />)}
        <text x={PX0 - 6} y={PY0 + 10} font-size="12" fill="var(--muted)" text-anchor="end">V</text>
        {(marks ? marks.filter((m) => m.q >= qa && m.q <= qb).map((m) => [m.q, m.plain] as [number, string]) : angleTicks(qa, qb)).map(([v, t], i) => <text key={i} x={X(v)} y={PH - 16} font-size="12" fill="var(--muted)" text-anchor="middle">{t}</text>)}
        <text x={PX1} y={PH - 2} font-size="12" fill="var(--muted)" text-anchor="end">{sys.coord}</text>
      </svg>
      <p class="note">Minima of V are stable equilibria, maxima unstable.</p>
    </figure>
  );
}

function Explore({ sys, limitTex, initialRatio, marks }: { sys: StabilitySystem; limitTex?: string; initialRatio: number; marks?: Mark[] }) {
  const [ratio, setRatio] = useState(initialRatio);
  const r = Math.min(ratio, sys.maxRatio);
  const lambda = r * sys.ref;
  const eqs = useMemo(() => equilibria(sys, lambda), [sys, lambda]);
  const ref = refLabel(sys);
  const refTex = `${sys.loadName}_{${sys.refKind === 'critical' ? 'cr' : 'lim'}}`;
  return (
    <section class="explore" aria-labelledby="explore-title">
      <h2 id="explore-title">Explore a load</h2>
      <div class="panel">
        <div class="slider">
          <label for="load-ratio">{ref ? `${sys.loadName} / ${ref}` : `${sys.loadName} / ${plain(sys.loadUnitTex)}`}</label>
          <input id="load-ratio" type="range" min="0" max={sys.maxRatio} step="0.01" value={r} aria-label="Load ratio" onInput={(e) => setRatio(Number(e.currentTarget.value))} />
          <output data-testid="load-value"><Tex latex={ref ? `${sys.loadName} = ${r.toFixed(2)}\\,${refTex}` : `${sys.loadName} = ${r.toFixed(2)}\\,${sys.loadUnitTex.replace('k/l', '\\frac{k}{l}')}`} /></output>
        </div>
        {limitTex && <p class="note limit"><Tex fit latex={limitTex} /></p>}
        <div class="table-scroll">
          <table class="eq-table" aria-label="Equilibria at this load">
            <thead><tr><th scope="col">Equilibrium</th><th scope="col">V″</th><th scope="col">Stability</th></tr></thead>
            <tbody>
              {eqs.map((e, i) => (
                <tr key={i}>
                  <td><Tex latex={whereTex(e.q, i + 1, sys.coordTex, marks ?? ROD_MARKS)} /></td>
                  <td><Tex latex={e.stability === 'critical' ? "V'' = 0" : e.stability === 'stable' ? "V'' > 0" : "V'' < 0"} /></td>
                  <td class={`stab ${e.stability}`}>{e.stability === 'critical' ? 'critical (V″ = 0)' : e.stability}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div class="plots">
        <PathPlot sys={sys} ratio={r} eqs={eqs} marks={marks} />
        <EnergyPlot sys={sys} lambda={lambda} eqs={eqs} marks={marks} />
      </div>
    </section>
  );
}

// ---------- rod builder ----------
const ROW_LABEL: Record<RodRow['kind'], string> = { rot: 'Rotational spring', spring: 'Spring', force: 'Force', couple: 'Couple' };
const withIds = (rows: RodRowData[]): RodRow[] => rows.map((r, i) => ({ ...r, id: i + 1 }) as RodRow);

function RodBuilder() {
  const [rows, setRows] = useState<RodRow[]>(() => withIds(ROD_EXAMPLES[0].rows));
  const parsed = useMemo(() => rowsToItems(rows), [rows]);
  const ok = parsed.errors.length === 0;
  const analysis = useMemo(() => (ok && parsed.items.length ? analyzeRod(parsed.items) : null), [parsed, ok]);
  const hasSpring = parsed.items.some((i) => i.kind === 'rot' || i.kind === 'spring');
  const ready = !!analysis && hasSpring && analysis.hasLoad;
  const steps = useMemo(() => (ready ? rodSteps(parsed.items, analysis!) : []), [ready, parsed, analysis]);
  const key = JSON.stringify(rows.map(({ id: _id, ...r }) => r));

  const update = (id: number, patch: Partial<RodRow>) => setRows((rs) => rs.map((r) => (r.id === id ? ({ ...r, ...patch } as RodRow) : r)));
  const remove = (id: number) => setRows((rs) => rs.filter((r) => r.id !== id));
  const add = (kind: RodRow['kind']) => setRows((rs) => {
    const id = Math.max(0, ...rs.map((r) => r.id)) + 1;
    const row: RodRow = kind === 'rot' ? { id, kind, value: 'k' }
      : kind === 'spring' ? { id, kind, at: 'l', value: 'k', dir: 'h' }
        : kind === 'force' ? { id, kind, at: 'l', value: 'P', dir: 'down' }
          : { id, kind, value: 'Pl' };
    return [...rs, row];
  });

  let status: { ok: boolean; text: string };
  if (!ok) status = { ok: false, text: 'Fix the highlighted rows.' };
  else if (!hasSpring) status = { ok: false, text: 'Add a spring: without one the rod has no elastic energy.' };
  else if (!analysis?.hasLoad) status = { ok: false, text: 'Add a force or a couple proportional to P.' };
  else if (analysis.Pcr) status = { ok: true, text: 'Critical load found. The solution is below.' };
  else status = { ok: true, text: analysis.trivial ? 'No critical load for P > 0. The solution is below.' : 'The straight rod is not an equilibrium (imperfect system). The solution is below.' };

  return (
    <>
      <div class="builder">
        <div class="panel paper-panel">
          {ok ? <RodSketch items={parsed.items} /> : <p class="note">Fix the highlighted rows to see the sketch.</p>}
        </div>
        <div class="panel">
          <div class="examples">
            <span class="note">Start from</span>
            {ROD_EXAMPLES.map((ex) => <button key={ex.name} class="ghost" onClick={() => setRows(withIds(ex.rows))}>{ex.name}</button>)}
          </div>
          <div class="table-scroll">
            <table class="elements stack-table">
              <thead><tr><th scope="col">Element</th><th scope="col">Height s</th><th scope="col">Value</th><th scope="col">Direction</th><th scope="col"><span class="sr">Remove</span></th></tr></thead>
              {rows.map((r) => {
                const errs = parsed.errors.filter((e) => e.rowId === r.id);
                return (
                  <tbody key={r.id} class={errs.length ? 'bad' : ''}>
                    <tr>
                      <td data-label="">{ROW_LABEL[r.kind]}</td>
                      <td data-label="Height s">{r.kind === 'spring' || r.kind === 'force'
                        ? <input class="short" aria-label={`Height of row ${r.id}`} value={r.at} onInput={(e) => update(r.id, { at: e.currentTarget.value })} />
                        : <span class="note">{r.kind === 'rot' ? 'base' : 'anywhere'}</span>}</td>
                      <td data-label="Value"><input class="short" aria-label={`Value of row ${r.id}`} value={r.value} onInput={(e) => update(r.id, { value: e.currentTarget.value })} /></td>
                      <td data-label="Direction">
                        {r.kind === 'spring' && (
                          <select aria-label={`Direction of row ${r.id}`} value={r.dir} onChange={(e) => update(r.id, { dir: e.currentTarget.value as 'h' | 'v' })}>
                            <option value="h">horizontal</option><option value="v">vertical</option>
                          </select>
                        )}
                        {r.kind === 'force' && (
                          <select aria-label={`Direction of row ${r.id}`} value={r.dir} onChange={(e) => update(r.id, { dir: e.currentTarget.value as 'down' })}>
                            <option value="down">↓ down</option><option value="up">↑ up</option><option value="right">→ right</option><option value="left">← left</option>
                          </select>
                        )}
                        {r.kind === 'couple' && <span class="note">counter-clockwise positive</span>}
                        {r.kind === 'rot' && <span class="note">—</span>}
                      </td>
                      <td data-label=""><button class="icon" aria-label={`Remove row ${r.id}`} onClick={() => remove(r.id)}>✕</button></td>
                    </tr>
                    {errs.length > 0 && <tr class="err-row"><td colSpan={5}>{errs.map((e, i) => <p key={i} class="msg err">{e.message}</p>)}</td></tr>}
                  </tbody>
                );
              })}
            </table>
          </div>
          <div class="add">
            {(Object.keys(ROW_LABEL) as RodRow['kind'][]).map((k) => <button key={k} class="ghost" onClick={() => add(k)}>+ {ROW_LABEL[k]}</button>)}
          </div>
          <p class="note">Heights are multiples of l from the base: <code>l</code>, <code>l/2</code>. Stiffnesses in k: <code>k</code>, <code>2k</code>. Forces in P: <code>P</code>, <code>P/2</code>. Couples in Pl.</p>
          <p role="status" class={`msg ${status.ok ? 'ok' : 'err'}`}>{status.text}</p>
        </div>
      </div>
      {ready && (
        <>
          <section aria-labelledby="solution-title">
            <h2 id="solution-title">Solution</h2>
            <Stepper key={key} steps={steps} />
          </section>
          <Explore key={key} sys={analysis!.system} initialRatio={analysis!.Pcr ? 1.5 : 1} />
        </>
      )}
    </>
  );
}

// ---------- preset systems (two-rod arch, inclined spring on a guide) ----------
function SliderSketch({ phi0, label = 'φ₀' }: { phi0: number; label?: string }) {
  const W = 340, H = 230, ox = 44, oy = 70, gx = 270, f = Math.min(Math.max(phi0, 0.12), 0.75);
  const sy = oy + (gx - ox) * Math.tan(f);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="sketch" role="img" aria-label="Sketch of the spring on a vertical guide">
      <line x1={ox} y1={oy} x2={326} y2={oy} stroke="var(--muted)" stroke-dasharray="4 4" />
      <text x={322} y={oy - 8} font-size="12" fill="var(--muted)" text-anchor="end">x₁</text>
      <line x1={gx + 9} y1={24} x2={gx + 9} y2={H - 14} stroke="var(--ink)" stroke-width="2" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <line key={i} x1={gx + 9} y1={40 + i * 26} x2={gx + 16} y2={33 + i * 26} stroke="var(--ink)" />)}
      <path d={zigzag(ox, oy, gx, sy, 7, 6)} fill="none" stroke="var(--muted)" stroke-width="1.8" />
      <rect x={gx - 7} y={sy - 10} width="12" height="20" rx="2" fill="var(--sheet)" stroke="var(--ink)" stroke-width="1.6" />
      <circle cx={gx} cy={sy} r="3.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="1.6" />
      <path d={`M${ox} ${oy} l-10 17 h20 Z`} fill="var(--sheet)" stroke="var(--ink)" />
      <line x1={ox - 17} y1={oy + 17} x2={ox + 17} y2={oy + 17} stroke="var(--ink)" stroke-width="2" />
      <circle cx={ox} cy={oy} r="4.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
      <path d={`M${ox + 60} ${oy} A60 60 0 0 1 ${ox + 60 * Math.cos(f)} ${oy + 60 * Math.sin(f)}`} fill="none" stroke="var(--blue)" />
      <text x={ox + 66} y={oy + 16} font-size="13" fill="var(--blue)">{label}</text>
      <text x={(ox + gx) / 2 + 4} y={(oy + sy) / 2 + 22} font-size="13" fill="var(--muted)">K</text>
      <text x={ox - 22} y={oy + 5} font-size="13" fill="var(--muted)">O</text>
      <line x1={ox} y1={H - 22} x2={gx} y2={H - 22} stroke="var(--blue)" />
      <path d={`M${ox} ${H - 22} l7 -4 v8 Z M${gx} ${H - 22} l-7 -4 v8 Z`} fill="var(--blue)" />
      <text x={(ox + gx) / 2} y={H - 28} font-size="13" fill="var(--blue)" text-anchor="middle">L</text>
      <Arrow x={gx} y={sy + 12} dx={0} dy={-1} label="F" />
    </svg>
  );
}

interface Preset {
  intro: (a: string) => preact.ComponentChildren;
  /** the lecture's symbol for the initial angle, as typed by default, in LaTeX and plain */
  defaultSymbol: string; fromTex: string; fromPlain: string;
  /** Greek name of the coordinate, so the initial angle cannot take its letter */
  coordName: string;
  sampleDeg: number;
  steps: Step[];
  make: (p: ArchParams) => StabilitySystem;
  limitAngle: (p: ArchParams) => number;
  sketch: (angle: number, a: string) => preact.ComponentChildren;
  limitTex: (a: string, approx: boolean) => string;
}

const PRESETS: Record<'arch' | 'slider', Preset> = {
  arch: {
    intro: (a) => <p>Rigid rods <i>OB</i> and <i>AB</i> of length <i>l</i>, pin at <i>O</i>, roller at <i>A</i>. The spring <i>k</i> between <i>O</i> and <i>A</i> is unloaded at the initial angle {a}. Load <i>P</i> at <i>B</i>. Lecture 14, exercise 2.</p>,
    defaultSymbol: 'α₀', fromTex: '\\alpha_0', fromPlain: 'α₀', coordName: 'alpha', sampleDeg: 30,
    steps: ARCH_STEPS, make: arch, limitAngle: archLimitAngle,
    sketch: (angle, a) => <ArchSketch alpha0={angle} label={a} />,
    limitTex: (a, approx) => approx
      ? `P_{lim} \\simeq \\frac{4kl}{3\\sqrt3}\\,${a}^3, \\qquad \\alpha^* \\simeq \\frac{${a}}{\\sqrt3}`
      : `P_{lim} = 4kl\\,\\big(1 - (\\cos${a})^{2/3}\\big)^{3/2}, \\qquad \\alpha^* = \\arccos\\big((\\cos${a})^{1/3}\\big)`,
  },
  slider: {
    intro: (a) => <p>A spring <i>K</i> goes from the pin <i>O</i> (free rotation) to a slider on a vertical guide at distance <i>L</i>. It is unloaded at the angle {a} below the horizontal. A vertical load <i>F</i> pushes the slider.</p>,
    defaultSymbol: 'φ₀', fromTex: '\\varphi_0', fromPlain: 'φ₀', coordName: 'phi', sampleDeg: 20,
    steps: SLIDER_STEPS, make: slider, limitAngle: sliderLimitAngle,
    sketch: (angle, a) => <SliderSketch phi0={angle} label={a} />,
    limitTex: (a, approx) => approx
      ? `F_{lim} \\simeq \\frac{KL}{3\\sqrt3}\\,${a}^3, \\qquad \\varphi^* \\simeq \\frac{${a}}{\\sqrt3}`
      : `F_{lim} = KL\\,\\big((\\cos${a})^{-2/3} - 1\\big)^{3/2}, \\qquad \\varphi^* = \\arccos\\big((\\cos${a})^{1/3}\\big)`,
  },
};

function PresetPanel({ preset }: { preset: Preset }) {
  const [approx, setApprox] = useState(false);
  const [symSrc, setSymSrc] = useState(preset.defaultSymbol);
  const parsed = parseAngleSymbol(symSrc, preset.coordName);
  const sym: AngleSymbol = parsed ?? parseAngleSymbol(preset.defaultSymbol, preset.coordName)!;
  // The solution is symbolic in the initial angle; only the shape of the diagrams needs a sample value.
  const params: ArchParams = { alpha0: (preset.sampleDeg * Math.PI) / 180, approx };
  const sys = useMemo(() => preset.make(params), [preset, approx]);
  const steps = useMemo(() => renameAngle(preset.steps, preset.fromTex, preset.fromPlain, sym), [preset, sym.tex]);
  const a = params.alpha0, aStar = preset.limitAngle(params);
  const star = `${sys.coordTex}^*`;
  const marks: Mark[] = [
    { q: -Math.PI / 2, tex: '-\\tfrac{\\pi}{2}', plain: '−π/2' },
    { q: -a, tex: `-${sym.tex}`, plain: `−${sym.plain}` },
    { q: -aStar, tex: `-${star}`, plain: `−${sys.coord}*` },
    { q: 0, tex: '0', plain: '0' },
    { q: aStar, tex: star, plain: `${sys.coord}*` },
    { q: a, tex: sym.tex, plain: sym.plain },
    { q: Math.PI / 2, tex: '\\tfrac{\\pi}{2}', plain: 'π/2' },
  ];
  return (
    <>
      <div class="builder">
        <div class="panel paper-panel">{preset.sketch(a, sym.plain)}</div>
        <div class="panel">
          {preset.intro(sym.plain)}
          <div class="fields">
            <label>Symbol of the initial angle <input class="short" aria-label="Symbol of the initial angle" value={symSrc} onInput={(e) => setSymSrc(e.currentTarget.value)} /></label>
            <label class="check"><input type="checkbox" checked={approx} onChange={(e) => setApprox(e.currentTarget.checked)} /> Approximate energy for small {sym.plain}</label>
          </div>
          {!parsed && <p class="msg err">"{symSrc}" is not a symbol: type a letter or a Greek name, e.g. x, a0, beta, {preset.defaultSymbol}. It cannot be a number, {sys.coord} itself or a letter the system already uses (k, l, K, L, P, F). The solution uses {sym.plain} meanwhile.</p>}
          <p class="note">The solution is written in {sym.plain}, with nothing numeric to enter. Only the shape of the diagrams below uses a sample {sym.plain}.</p>
        </div>
      </div>
      <section aria-labelledby="solution-title">
        <h2 id="solution-title">Solution</h2>
        <Stepper steps={steps} />
      </section>
      <Explore key={String(approx)} sys={sys} limitTex={preset.limitTex(sym.tex, approx)} initialRatio={0.5} marks={marks} />
    </>
  );
}

// ---------- two rods with a hinge (Lecture 23) ----------
const TWO_ROW_LABEL: Record<TwoRodRow['kind'], string> = {
  axial: 'Spring A–C', rotB: 'Rotational spring at B', rotA: 'Rotational spring at A', forceB: 'Force at B', forceC: 'Force at C',
};
const twoWithIds = (rows: TwoRodRowData[]): TwoRodRow[] => rows.map((r, i) => ({ ...r, id: i + 1 }) as TwoRodRow);

function TwoRodSketch({ items, phi0, restLabel, load }: { items: TwoRodItem[]; phi0: number; restLabel: string | null; load: string }) {
  const W = 360, H = 220, ax = 50, ay = 150, l = 120;
  const bx = ax + l * Math.cos(phi0), by = ay - l * Math.sin(phi0), cx = ax + 2 * l * Math.cos(phi0);
  const has = (k: TwoRodItem['kind']) => items.find((i) => i.kind === k);
  const fB = items.filter((i) => i.kind === 'forceB') as Extract<TwoRodItem, { kind: 'forceB' }>[];
  const fC = items.filter((i) => i.kind === 'forceC') as Extract<TwoRodItem, { kind: 'forceC' }>[];
  const dirv = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] } as const;
  const lbl = (q: { Q: { toLatex: () => string } }) => plain(q.Q.toLatex()) || load;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="sketch" role="img" aria-label="Sketch of the two rods">
      <line x1={20} y1={ay} x2={W - 14} y2={ay} stroke="var(--muted)" stroke-dasharray="4 4" />
      <text x={W - 16} y={ay - 8} font-size="12" fill="var(--muted)" text-anchor="end">x₁</text>
      {has('axial') && <path d={zigzag(ax, ay + 1, cx, ay + 1, 8, 6)} fill="none" stroke="var(--muted)" stroke-width="1.8" />}
      <line x1={ax} y1={ay} x2={bx} y2={by} stroke="var(--ink)" stroke-width="3" />
      <line x1={bx} y1={by} x2={cx} y2={ay} stroke="var(--ink)" stroke-width="3" />
      {has('rotB') && <path d={`M${bx - 11} ${by + 4} a11 11 0 1 1 22 0`} fill="none" stroke="var(--muted)" stroke-width="1.8" />}
      {has('rotA') && <path d={`M${ax - 15} ${ay - 3} a15 15 0 0 1 15 -15`} fill="none" stroke="var(--muted)" stroke-width="1.8" />}
      <path d={`M${ax} ${ay} l-10 17 h20 Z`} fill="var(--sheet)" stroke="var(--ink)" />
      <line x1={ax - 17} y1={ay + 17} x2={ax + 17} y2={ay + 17} stroke="var(--ink)" stroke-width="2" />
      <circle cx={ax} cy={ay} r="4.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
      <path d={`M${cx} ${ay} l-10 13 h20 Z`} fill="var(--sheet)" stroke="var(--ink)" />
      <circle cx={cx - 5} cy={ay + 17} r="3" fill="none" stroke="var(--ink)" /><circle cx={cx + 5} cy={ay + 17} r="3" fill="none" stroke="var(--ink)" />
      <line x1={cx - 17} y1={ay + 22} x2={cx + 17} y2={ay + 22} stroke="var(--ink)" stroke-width="2" />
      <circle cx={cx} cy={ay} r="4.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
      <circle cx={bx} cy={by} r="4.5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2" />
      <text x={ax - 14} y={ay - 10} font-size="13" fill="var(--muted)">A</text>
      <text x={bx + 8} y={by - 8} font-size="13" fill="var(--muted)">B</text>
      <text x={cx + 10} y={ay - 10} font-size="13" fill="var(--muted)">C</text>
      {restLabel && <>
        <path d={`M${ax + 46} ${ay} A46 46 0 0 0 ${ax + 46 * Math.cos(phi0)} ${ay - 46 * Math.sin(phi0)}`} fill="none" stroke="var(--blue)" />
        <text x={ax + 52} y={ay - 8} font-size="13" fill="var(--blue)">{restLabel}</text>
      </>}
      {fB.map((f, i) => { const [dx, dy] = dirv[f.dir]; return <Arrow key={`b${i}`} x={bx - dx * 6} y={by - dy * 6} dx={dx} dy={dy} label={lbl(f)} />; })}
      {fC.map((f, i) => { const [dx] = dirv[f.dir]; return <Arrow key={`c${i}`} x={cx + (dx > 0 ? 48 : 8)} y={ay - 22} dx={dx} dy={0} label={lbl(f)} />; })}
    </svg>
  );
}

function TwoRodBuilder() {
  const first = TWO_ROD_EXAMPLES[1];
  const [rows, setRows] = useState<TwoRodRow[]>(() => twoWithIds(first.rows));
  const [restSrc, setRestSrc] = useState(first.rest);
  const [domain, setDomain] = useState<Domain>(first.domain);
  const parsed = useMemo(() => rowsToTwoRod(rows), [rows]);
  const restZero = restSrc.trim() === '0';
  const rest = restZero ? null : parseAngleSymbol(restSrc, 'phi');
  const restOk = restZero || !!rest;
  const ok = parsed.errors.length === 0 && restOk;
  const analysis = useMemo(() => (ok ? analyzeTwoRod(parsed.items, parsed.load, rest, domain) : null), [parsed, ok, rest?.tex, domain]);
  const steps = useMemo(() => (analysis ? twoRodSteps(parsed.items, analysis, parsed.load, rest, domain) : []), [analysis]);
  const key = JSON.stringify([rows.map(({ id: _id, ...r }) => r), rest?.tex ?? '0', domain]);
  const phiS = rest ? SAMPLE_PHI0 : 0;

  const update = (id: number, patch: Partial<TwoRodRow>) => setRows((rs) => rs.map((r) => (r.id === id ? ({ ...r, ...patch } as TwoRodRow) : r)));
  const remove = (id: number) => setRows((rs) => rs.filter((r) => r.id !== id));
  const add = (kind: TwoRodRow['kind']) => setRows((rs) => {
    const id = Math.max(0, ...rs.map((r) => r.id)) + 1;
    const load = rs.find((r) => r.kind === 'forceB' || r.kind === 'forceC')?.value.match(/[FP]/)?.[0] ?? 'F';
    const row: TwoRodRow = kind === 'forceB' ? { id, kind, value: load, dir: 'down' }
      : kind === 'forceC' ? { id, kind, value: load, dir: 'left' }
        : { id, kind, value: 'k' };
    return [...rs, row];
  });
  const load = parsed.load;
  const rowErrors = parsed.errors.filter((e) => e.rowId == null);
  let status: { ok: boolean; text: string };
  if (!restOk) status = { ok: false, text: `"${restSrc}" is not a symbol: type 0 or a letter or Greek name, e.g. φ₀, a, beta.` };
  else if (parsed.errors.some((e) => e.rowId != null)) status = { ok: false, text: 'Fix the highlighted rows.' };
  else if (rowErrors.length) status = { ok: false, text: rowErrors[0].message };
  else if (analysis!.trivial.some((t) => t.crTex)) status = { ok: true, text: 'Critical load found. The solution is below.' };
  else status = { ok: true, text: 'The solution is below.' };

  const marks: Mark[] = [
    { q: -Math.PI, tex: '-\\pi', plain: '−π' }, { q: -Math.PI / 2, tex: '-\\tfrac{\\pi}{2}', plain: '−π/2' },
    ...(rest ? [{ q: -phiS, tex: `-${rest.tex}`, plain: `−${rest.plain}` }] : []),
    { q: 0, tex: '0', plain: '0' },
    ...(rest ? [{ q: phiS, tex: rest.tex, plain: rest.plain }] : []),
    { q: Math.PI / 2, tex: '\\tfrac{\\pi}{2}', plain: 'π/2' }, { q: Math.PI, tex: '\\pi', plain: 'π' },
  ].filter((m) => domain === 'full' || Math.abs(m.q) <= Math.PI / 2 + 1e-9);

  return (
    <>
      <div class="builder">
        <div class="panel paper-panel">
          {parsed.errors.every((e) => e.rowId == null) ? <TwoRodSketch items={parsed.items} phi0={phiS || 0.32} restLabel={rest ? rest.plain : null} load={load} /> : <p class="note">Fix the highlighted rows to see the sketch.</p>}
        </div>
        <div class="panel">
          <p>Rigid rods <i>AB</i> and <i>BC</i> of length <i>l</i>: pin at <i>A</i>, hinge at <i>B</i>, roller at <i>C</i> on the x₁ axis. Choose springs and loads.</p>
          <div class="examples">
            <span class="note">Start from</span>
            {TWO_ROD_EXAMPLES.map((ex) => <button key={ex.name} class="ghost" onClick={() => { setRows(twoWithIds(ex.rows)); setRestSrc(ex.rest); setDomain(ex.domain); }}>{ex.name}</button>)}
          </div>
          <div class="fields">
            <label>Springs unloaded at φ = <input class="short" aria-label="Rest angle of the springs" value={restSrc} onInput={(e) => setRestSrc(e.currentTarget.value)} /></label>
            <label>Range of φ <select aria-label="Range of φ" value={domain} onChange={(e) => setDomain(e.currentTarget.value as Domain)}>
              <option value="full">(−π, π]</option><option value="half">(−π/2, π/2)</option>
            </select></label>
          </div>
          <div class="table-scroll">
            <table class="elements stack-table">
              <thead><tr><th scope="col">Element</th><th scope="col">Value</th><th scope="col">Direction</th><th scope="col"><span class="sr">Remove</span></th></tr></thead>
              {rows.map((r) => {
                const errs = parsed.errors.filter((e) => e.rowId === r.id);
                return (
                  <tbody key={r.id} class={errs.length ? 'bad' : ''}>
                    <tr>
                      <td data-label="">{TWO_ROW_LABEL[r.kind]}</td>
                      <td data-label="Value"><input class="short" aria-label={`Value of row ${r.id}`} value={r.value} onInput={(e) => update(r.id, { value: e.currentTarget.value })} /></td>
                      <td data-label="Direction">
                        {r.kind === 'forceB' && (
                          <select aria-label={`Direction of row ${r.id}`} value={r.dir} onChange={(e) => update(r.id, { dir: e.currentTarget.value as 'down' })}>
                            <option value="down">↓ down</option><option value="up">↑ up</option><option value="right">→ right</option><option value="left">← left</option>
                          </select>
                        )}
                        {r.kind === 'forceC' && (
                          <select aria-label={`Direction of row ${r.id}`} value={r.dir} onChange={(e) => update(r.id, { dir: e.currentTarget.value as 'left' })}>
                            <option value="left">← left</option><option value="right">→ right</option>
                          </select>
                        )}
                        {r.kind !== 'forceB' && r.kind !== 'forceC' && <span class="note">—</span>}
                      </td>
                      <td data-label=""><button class="icon" aria-label={`Remove row ${r.id}`} onClick={() => remove(r.id)}>✕</button></td>
                    </tr>
                    {errs.length > 0 && <tr class="err-row"><td colSpan={4}>{errs.map((e, i) => <p key={i} class="msg err">{e.message}</p>)}</td></tr>}
                  </tbody>
                );
              })}
            </table>
          </div>
          <div class="add">
            {(Object.keys(TWO_ROW_LABEL) as TwoRodRow['kind'][]).map((k) => <button key={k} class="ghost" onClick={() => add(k)}>+ {TWO_ROW_LABEL[k]}</button>)}
          </div>
          <p class="note">Stiffnesses in k: <code>k</code>, <code>2k</code>. Loads in F or P: <code>F</code>, <code>2F</code>, <code>P/2</code>. The rest angle is a symbol (<code>φ₀</code>, <code>a</code>) or <code>0</code> for aligned rods.</p>
          <p role="status" class={`msg ${status.ok ? 'ok' : 'err'}`}>{status.text}</p>
        </div>
      </div>
      {analysis && (
        <>
          <section aria-labelledby="solution-title">
            <h2 id="solution-title">Solution</h2>
            <Stepper key={key} steps={steps} />
          </section>
          <Explore key={key} sys={analysis.system} initialRatio={analysis.system.refKind === 'critical' ? 0.5 : 1} marks={marks} />
        </>
      )}
    </>
  );
}

type Mode = 'rod' | 'tworod' | 'arch' | 'slider';
const MODES: [Mode, string][] = [['rod', 'Build a rod'], ['tworod', 'Build two rods'], ['arch', 'Two-rod arch'], ['slider', 'Spring on a guide']];

export function StabilityPage() {
  const [mode, setMode] = useState<Mode>('rod');
  return (
    <>
      <div class="segmented" role="tablist" aria-label="System">
        {MODES.map(([m, label]) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}>{label}</button>)}
      </div>
      {mode === 'rod' ? <RodBuilder /> : mode === 'tworod' ? <TwoRodBuilder /> : <PresetPanel key={mode} preset={PRESETS[mode]} />}
    </>
  );
}
