// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { App } from '../App';

afterEach(() => { cleanup(); history.replaceState(null, '', '/'); });

const rows = () => within(screen.getByRole('table', { name: 'Equilibria at this load' })).getAllByRole('row').slice(1).map((r) => r.lastElementChild!.textContent);
const openStability = () => { history.replaceState(null, '', '/#stability'); render(<App />); };
const allSteps = () => fireEvent.click(screen.getByRole('button', { name: 'Show all steps' }));

describe('Stability section', () => {
  it('opens from the tab and keeps the beam builder when going back', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '+ Fixed support' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Stability' }));
    expect(location.hash).toBe('#stability');
    expect(screen.getByText('Kinematics')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Beams' }));
    expect(screen.getByLabelText('Position of row 1')).toBeTruthy();
  });

  it('starts from exercise 1 and lists the equilibria at the chosen load', () => {
    openStability();
    expect(rows()).toEqual(['stable', 'unstable', 'stable']); // P = 1.5 P_cr
    fireEvent.input(screen.getByLabelText('Load ratio'), { target: { value: '0.5' } });
    expect(rows()).toEqual(['stable']);
  });

  it('rebuilds the solution when the rod changes', () => {
    openStability();
    fireEvent.click(screen.getByRole('button', { name: 'Spring at mid-height' }));
    allSteps();
    expect(screen.getByText('Critical load').closest('.step')!.querySelector('.result [data-latex]')!.getAttribute('data-latex')).toMatch(/^P_\{cr\} = \\frac\{1\}\{4\}kl \\quad/);
    fireEvent.input(screen.getByLabelText('Height of row 1'), { target: { value: 'l' } });
    allSteps();
    expect(screen.getByText('Critical load').closest('.step')!.querySelector('.result [data-latex]')!.getAttribute('data-latex')).toMatch(/^P_\{cr\} = kl \\quad/);
  });

  it('explains what is wrong with a row', () => {
    openStability();
    fireEvent.input(screen.getByLabelText('Value of row 2'), { target: { value: 'k' } });
    expect(screen.getByText(/must be a positive multiple of P/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Fix the highlighted rows.');
    expect(screen.queryByText('Explore a load')).toBeNull();
  });

  it('adds and removes elements', () => {
    openStability();
    fireEvent.click(screen.getByRole('button', { name: 'Remove row 1' }));
    expect(screen.getByText(/Add a spring/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Spring' }));
    expect(screen.getByText('Critical load found. The solution is below.')).toBeTruthy();
  });

  it('shows the snap-through of the arch', () => {
    openStability();
    fireEvent.click(screen.getByRole('tab', { name: 'Two-rod arch' }));
    expect(rows()).toEqual(['stable', 'unstable', 'stable']);
    fireEvent.input(screen.getByLabelText('Load ratio'), { target: { value: '1.2' } });
    expect(rows()).toEqual(['stable']);
  });

  it('solves the spring on a vertical guide with a snap-through', () => {
    openStability();
    fireEvent.click(screen.getByRole('tab', { name: 'Spring on a guide' }));
    expect(screen.getByLabelText('Load ratio')).toBeTruthy();
    expect(rows()).toEqual(['stable', 'unstable', 'stable']); // F = 0.5 F_lim
    fireEvent.input(screen.getByLabelText('Load ratio'), { target: { value: '1.2' } });
    expect(rows()).toEqual(['stable']);
    allSteps();
    expect(screen.getByText('Small φ₀: equilibrium for F ≠ 0')).toBeTruthy();
  });

  it('asks for no numeric data in any exercise', () => {
    openStability();
    for (const tab of ['Build a rod', 'Two-rod arch', 'Spring on a guide']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect(document.querySelectorAll('input[type=number]').length).toBe(0);
      expect(screen.queryByLabelText('Initial angle in degrees')).toBeNull();
    }
  });

  it('writes the solution with the symbol typed for the initial angle', () => {
    openStability();
    fireEvent.click(screen.getByRole('tab', { name: 'Spring on a guide' }));
    fireEvent.input(screen.getByLabelText('Symbol of the initial angle'), { target: { value: 'x' } });
    allSteps();
    const tex = [...document.querySelectorAll('[data-latex]')].map((e) => e.getAttribute('data-latex')).join(' ');
    expect(tex).toContain('\\cos{x}');
    expect(tex).not.toContain('\\varphi_0');
    expect(tex).toContain('F_{lim} = KL\\,\\big((\\cos{x})^{-2/3} - 1\\big)^{3/2}');
    // equilibria at F = 0.5 F_lim, located with the symbols, no numbers
    const where = [...document.querySelectorAll('.eq-table tbody tr td:first-child [data-latex]')].map((e) => e.getAttribute('data-latex'));
    expect(where).toEqual(['-\\tfrac{\\pi}{2} < \\varphi_{1} < -{x}', '0 < \\varphi_{2} < \\varphi^*', '\\varphi^* < \\varphi_{3} < {x}']);
    fireEvent.input(screen.getByLabelText('Symbol of the initial angle'), { target: { value: '20' } });
    expect(screen.getByText(/is not a symbol/)).toBeTruthy();
  });

  it('builds the Lecture 23 exercises with two rods', () => {
    openStability();
    fireEvent.click(screen.getByRole('tab', { name: 'Build two rods' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lecture 23, ex. 5' }));
    expect(screen.getByText('Critical load found. The solution is below.')).toBeTruthy();
    expect(rows()).toEqual(['stable']); // P = 0.5 P_cr
    fireEvent.input(screen.getByLabelText('Load ratio'), { target: { value: '2' } });
    expect(rows()).toEqual(['stable', 'unstable', 'stable']);
    allSteps();
    expect(screen.getByText('Critical load at φ = 0')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lecture 23, ex. 4' }));
    expect(screen.getByText('The solution is below.')).toBeTruthy();
    fireEvent.input(screen.getByLabelText('Rest angle of the springs'), { target: { value: '7' } });
    expect(screen.getByText(/is not a symbol/)).toBeTruthy();
  });
});
