// Symbolic solution of each system, written as the lecture does it (k, l, P, α₀ stay letters).
import type { Block, Step } from '../methods/types';

const txt = (text: string): Block => ({ kind: 'text', text });
const eq = (latex: string): Block => ({ kind: 'eq', latex });

const arch: Step[] = [
  {
    title: 'Kinematics',
    blocks: [
      txt('Rigid rods $OB$ and $AB$ of length $l$; pin at $O$, roller at $A$; load $-P\\,\\underline e_2$ at $B$. $OA$ is a spring of stiffness $k$ with rest length $L_0 = 2l\\cos\\alpha_0$, unloaded in the reference configuration.'),
      eq('x_2(2l) = l\\sin\\alpha_1 + l\\sin\\alpha_2 = 0 \\;\\Rightarrow\\; \\sin\\alpha_2 = -\\sin\\alpha_1'),
      txt('$\\alpha_2 = -\\pi + \\alpha_1$ gives a spring of length $0$ and is never an equilibrium, so set $\\alpha_1 = \\alpha$, $\\alpha_2 = -\\alpha$ with $\\alpha \\in (-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2})$.'),
    ],
    result: '\\text{1 DoF: } \\alpha \\in \\left(-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2}\\right), \\quad L = 2l\\cos\\alpha',
  },
  {
    title: 'Total potential energy',
    blocks: [
      eq('V_{el} = \\tfrac12 k(2l\\cos\\alpha - 2l\\cos\\alpha_0)^2 = 2kl^2(\\cos\\alpha - \\cos\\alpha_0)^2'),
      txt('$B$ goes from height $l\\sin\\alpha_0$ to $l\\sin\\alpha$:'),
      eq('W_{ext} = (-P\\underline e_2)\\cdot\\big(\\underline x_\\alpha(B) - \\underline x_0(B)\\big) = -Pl(\\sin\\alpha - \\sin\\alpha_0)'),
      txt('Check: if $B$ goes down ($\\sin\\alpha < \\sin\\alpha_0$) the work is positive.'),
    ],
    result: 'V(\\alpha) = 2kl^2(\\cos\\alpha - \\cos\\alpha_0)^2 + Pl\\,(\\sin\\alpha - \\sin\\alpha_0)',
  },
  {
    title: 'Equilibrium configurations',
    blocks: [
      eq("V'(\\alpha) = -4kl^2(\\cos\\alpha - \\cos\\alpha_0)\\sin\\alpha + Pl\\cos\\alpha = l\\cos\\alpha\\,\\big(P - P_{eq}(\\alpha)\\big)"),
      txt('Since $\\cos\\alpha \\neq 0$ in the domain:'),
      eq('P_{eq}(\\alpha) = 4kl\\,(\\cos\\alpha - \\cos\\alpha_0)\\tan\\alpha'),
      txt('Check with equilibrium of $BA$: the spring tension is $H = 2kl(\\cos\\alpha - \\cos\\alpha_0)$ and $\\mathcal M_B(BA) = \\tfrac P2 l\\cos\\alpha - Hl\\sin\\alpha = 0$, i.e. $P = 2H\\tan\\alpha$.'),
    ],
    result: 'P = 0:\\ \\alpha = 0,\\ \\alpha = \\pm\\alpha_0; \\qquad P_{eq}(\\alpha) \\to \\mp\\infty \\text{ for } \\alpha \\to \\pm\\tfrac{\\pi}{2}',
  },
  {
    title: 'Stability',
    blocks: [
      txt('Differentiate $V\' = l\\cos\\alpha\\,(P - P_{eq})$ and use $P = P_{eq}$ at the equilibrium:'),
      eq("V''(\\alpha_{eq}) = -l\\cos\\alpha_{eq}\\,\\frac{dP_{eq}}{d\\alpha}(\\alpha_{eq}), \\qquad \\frac{dP_{eq}}{d\\alpha} = 4kl\\,\\frac{\\cos^3\\alpha - \\cos\\alpha_0}{\\cos^2\\alpha}"),
      txt('Stable where $P_{eq}$ decreases with $\\alpha$, i.e. where it increases with the downward displacement $\\delta = -l(\\sin\\alpha - \\sin\\alpha_0)$:'),
      eq('|\\alpha| > \\alpha^* = \\arccos\\big((\\cos\\alpha_0)^{1/3}\\big) \\;\\Rightarrow\\; \\text{stable}, \\qquad |\\alpha| < \\alpha^* \\;\\Rightarrow\\; \\text{unstable}'),
    ],
    result: "\\text{stable} \\iff \\frac{dP_{eq}}{d\\delta} > 0 \\iff |\\alpha_{eq}| > \\arccos\\big((\\cos\\alpha_0)^{1/3}\\big)",
  },
  {
    title: 'Limit load (snap-through)',
    blocks: [
      txt('The maximum of $P_{eq}$ is at $\\alpha^*$, where $\\cos^3\\alpha^* = \\cos\\alpha_0$:'),
      eq('P_{lim} = P_{eq}(\\alpha^*) = 4kl\\,\\big(1 - (\\cos\\alpha_0)^{2/3}\\big)^{3/2}'),
      txt('Under a controlled load, when $P$ reaches $P_{lim}$ the arch jumps to the stable branch on the other side ($\\alpha < -\\alpha_0$): limit-point instability. Under a controlled displacement $\\delta$ the whole path, unstable part included, can be followed.'),
    ],
    result: 'P_{lim} = 4kl\\,\\big(1 - (\\cos\\alpha_0)^{2/3}\\big)^{3/2} \\quad \\text{(snap-through)}',
  },
  {
    title: 'Approximate energy (small α₀)',
    blocks: [
      txt('Expand around $\\alpha = 0$: $\\cos\\alpha - \\cos\\alpha_0 \\simeq \\tfrac{\\alpha_0^2 - \\alpha^2}{2}$, $\\sin\\alpha - \\sin\\alpha_0 \\simeq \\alpha - \\alpha_0$.'),
      eq('V \\simeq \\tfrac12 kl^2(\\alpha^2 - \\alpha_0^2)^2 + Pl(\\alpha - \\alpha_0)'),
      eq("V' = 2kl^2(\\alpha^3 - \\alpha_0^2\\alpha) + Pl = 0 \\;\\Rightarrow\\; P_{eq}(\\alpha) = 2kl\\,(\\alpha_0^2 - \\alpha^2)\\,\\alpha"),
      eq("V'' = 2kl^2(3\\alpha^2 - \\alpha_0^2) \\gtrless 0 \\quad\\text{for}\\quad |\\alpha| \\gtrless \\frac{\\alpha_0}{\\sqrt3}"),
      eq('P_{lim} \\simeq P_{eq}\\!\\left(\\frac{\\alpha_0}{\\sqrt3}\\right) = \\frac{4kl}{3\\sqrt3}\\,\\alpha_0^3'),
    ],
    result: '\\alpha^* \\simeq \\frac{\\alpha_0}{\\sqrt3}, \\qquad P_{lim} \\simeq \\frac{4kl}{3\\sqrt3}\\,\\alpha_0^3',
  },
];

export const ARCH_STEPS: Step[] = arch;
