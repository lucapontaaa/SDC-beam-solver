// KaTeX rendering. `Tex` renders one formula; `RichText` renders text with $…$ inline math.
// With `fit`, a formula wider than its box is broken into lines (see breakLatex) instead of scrolling,
// which matters on a phone.
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { breakLatex } from './breakLatex';

const render = (latex: string, display: boolean) => {
  try {
    return katex.renderToString(latex, { displayMode: display, throwOnError: false });
  } catch {
    return latex;
  }
};

export function Tex({ latex, display = false, fit = false }: { latex: string; display?: boolean; fit?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [level, setLevel] = useState(0);
  const shown = fit ? breakLatex(latex, level) : latex;

  useLayoutEffect(() => {
    if (!fit) return;
    setLevel(0);
  }, [latex, fit]);

  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!fit || !el || !box || typeof ResizeObserver === 'undefined') return;
    const check = () => {
      if (box.clientWidth === 0 || box.scrollWidth <= box.clientWidth + 1) return;
      for (let next = level + 1; next <= 3; next++) if (breakLatex(latex, next) !== shown) { setLevel(next); return; }
    };
    check();
    let lastW = box.clientWidth;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth > lastW + 1 && level > 0) setLevel(0); // wider again: try the one-line form
      else check();
      lastW = box.clientWidth;
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [latex, fit, level, shown]);

  return <span ref={ref} class={display ? 'tex tex-display' : 'tex'} data-latex={latex} dangerouslySetInnerHTML={{ __html: render(shown, display) }} />;
}

export function RichText({ text }: { text: string }) {
  const parts = text.split('$');
  return <span>{parts.map((p, i) => (i % 2 ? <Tex key={i} latex={p} /> : <span key={i}>{p}</span>))}</span>;
}
