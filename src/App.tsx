import { useEffect, useState } from 'preact/hooks';
import type { Analysis, Beam } from './beam';
import { solveMethodA, solveMethodC, type MethodOutcome } from './methods';
import { Builder, describeAnalysis } from './ui/Builder';
import type { Form } from './ui/form';
import { Results } from './ui/Results';
import { siteTitle } from './site';
import { StabilityPage } from './ui/Stability';

type Section = 'beam' | 'stability';
const sectionFromHash = (): Section => (typeof location !== 'undefined' && location.hash === '#stability' ? 'stability' : 'beam');

interface Confirmed { beam: Beam; analysis: Analysis; form: Form; outcome: MethodOutcome; method: string }

export function App() {
  const [form, setForm] = useState<Form | undefined>(undefined);
  const [confirmed, setConfirmed] = useState<Confirmed | null>(null);
  const [section, setSection] = useState<Section>(sectionFromHash);
  useEffect(() => {
    const onHash = () => setSection(sectionFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = (next: Section) => {
    setSection(next);
    history.replaceState(null, '', next === 'stability' ? '#stability' : location.pathname + location.search);
  };

  const onConfirm = (beam: Beam, analysis: Analysis, f: Form) => {
    setForm(f);
    // default method: isostatic → (a) equilibrium + elastic line; hyperstatic → (c) 4th-order elastic line
    const hyper = analysis.status === 'ok' && analysis.degree.total > 0;
    setConfirmed({
      beam, analysis, form: f,
      outcome: hyper ? solveMethodC(beam) : solveMethodA(beam),
      method: hyper ? '4th-order elastic line' : 'Equilibrium + elastic line',
    });
  };

  return (
    <main class="wrap">
      <header class="masthead">
        <div>
          <h1>{siteTitle}</h1>
          <p class="sub">{section === 'beam'
            ? 'Straight beams for Scienza delle costruzioni: build the beam, confirm it, read the exam-style solution.'
            : 'Stability of rigid systems with springs: minimum potential energy, critical load, bifurcation, snap-through.'}</p>
        </div>
        <nav class="sections" role="tablist" aria-label="Section">
          <button role="tab" aria-selected={section === 'beam'} onClick={() => go('beam')}>Beams</button>
          <button role="tab" aria-selected={section === 'stability'} onClick={() => go('stability')}>Stability</button>
        </nav>
      </header>
      {section === 'stability' && <StabilityPage />}
      <div hidden={section !== 'beam'}>
      {!confirmed && <Builder initial={form} onConfirm={onConfirm} />}
      {confirmed && confirmed.outcome.ok && (
        <Results
          beam={confirmed.beam}
          analysis={confirmed.analysis}
          results={confirmed.outcome.results}
          steps={confirmed.outcome.steps}
          method={confirmed.method}
          onEdit={() => setConfirmed(null)}
        />
      )}
      {confirmed && !confirmed.outcome.ok && (
        <div class="card">
          <p class="msg ok">{describeAnalysis(confirmed.analysis).text}</p>
          <p class="msg err">{confirmed.outcome.reason}</p>
          <button onClick={() => setConfirmed(null)}>← Edit structure</button>
        </div>
      )}
      </div>
    </main>
  );
}
