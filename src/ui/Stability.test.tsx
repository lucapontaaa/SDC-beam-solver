// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { App } from '../App';

afterEach(() => { cleanup(); history.replaceState(null, '', '/'); });

const rows = () => within(screen.getByRole('table', { name: 'Equilibria at this load' })).getAllByRole('row').slice(1).map((r) => r.lastElementChild!.textContent);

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

  it('lists the equilibria at the chosen load and their stability', () => {
    history.replaceState(null, '', '/#stability');
    render(<App />);
    expect(rows()).toEqual(['stable', 'unstable', 'stable']); // default P = 1.5 P_cr
    fireEvent.input(screen.getByLabelText('Load ratio'), { target: { value: '0.5' } });
    expect(rows()).toEqual(['stable']);
  });

  it('shows the snap-through of the arch', () => {
    history.replaceState(null, '', '/#stability');
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Two-rod arch + spring' }));
    expect(rows()).toEqual(['stable', 'unstable', 'stable']);
    fireEvent.input(screen.getByLabelText('Load ratio'), { target: { value: '1.2' } });
    expect(rows()).toEqual(['stable']);
  });
});
