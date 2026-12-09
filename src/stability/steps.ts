// Symbolic solution of each system, written as the lecture does it (k, l, P, α₀ stay letters).
import type { Block, Step } from '../methods/types';
import type { SystemId } from './systems';

const txt = (text: string): Block => ({ kind: 'text', text });
const eq = (latex: string): Block => ({ kind: 'eq', latex });

const rotational: Step[] = [
  {
    title: 'Kinematics',
    blocks: [
      txt('Rigid rod ($\\varepsilon = \\kappa = 0$) of length $l$, pinned at $s = 0$ with a rotational spring of stiffness $k$; dead load $\\underline F = -P\\,\\underline e_2$, $P > 0$, at $s = l$.'),
      eq('\\varepsilon = \\kappa = 0 \\;\\Rightarrow\\; \\alpha(s) \\equiv \\alpha(0), \\qquad \\underline x(0) = \\underline 0'),
      txt('One scalar parameter describes the configuration (1 DoF). Use the angle from the vertical $\\theta = \\tfrac{\\pi}{2} - \\alpha \\in [-\\pi, \\pi]$.'),
    ],
    result: '\\text{1 DoF: } \\theta \\in [-\\pi, \\pi]',
  },
  {
    title: 'Total potential energy',
    blocks: [
      txt('Elastic energy of the spring, which reacts with $M_0 = k\\theta$:'),
      eq('V_{el}(\\theta) = \\tfrac12 k\\theta^2'),
      txt('Work of the dead load from $0$ to $\\theta$: the tip goes down by $l - l\\cos\\theta$.'),
      eq('W_{ext} = (-P\\underline e_2)\\cdot\\big(\\underline x_\\theta(l) - \\underline x_0(l)\\big) = (0, -P)\\cdot\\big((l\\sin\\theta,\\ l\\cos\\theta) - (0,\\ l)\\big) = Pl(1 - \\cos\\theta)'),
    ],
    result: 'V(\\theta) = V_{el} - W_{ext} = \\tfrac12 k\\theta^2 - Pl\\,(1 - \\cos\\theta)',
  },
  {
    title: 'Equilibrium configurations',
    blocks: [
      txt('Equilibria are the stationary points of $V$:'),
      eq("V'(\\theta) = k\\theta - Pl\\sin\\theta = 0 \\quad\\Longleftrightarrow\\quad \\mathcal M_0 = k\\theta - Pl\\sin\\theta = 0"),
      txt('$\\theta = 0$ is an equilibrium for every $P$. For $\\theta \\neq 0$ the equation reads $\\dfrac{k}{Pl}\\theta = \\sin\\theta$: a line through the origin meets $\\sin\\theta$ away from $0$ only if its slope $k/(Pl) < 1$.'),
      eq('P_{eq}(\\theta) = \\frac{k}{l}\\,\\frac{\\theta}{\\sin\\theta}'),
    ],
    result: '\\theta = 0\\ \\ \\forall P; \\qquad \\pm\\theta_{eq} \\neq 0 \\text{ exist for } P > \\frac{k}{l},\\ \\ \\theta_{eq} \\to \\pm\\pi \\text{ as } \\frac{Pl}{k} \\to \\infty',
  },
  {
    title: 'Stability',
    blocks: [
      eq("V''(\\theta) = k - Pl\\cos\\theta"),
      txt('Case $\\theta = 0$:'),
      eq("V''(0) = k - Pl \\gtrless 0 \\quad\\text{for}\\quad P \\lessgtr \\frac{k}{l}"),
      txt('Case $\\theta_{eq} \\neq 0$, with $P = P_{eq}$:'),
      eq("V''(\\theta_{eq}) = k - P_{eq}\\,l\\cos\\theta_{eq} > 0 \\iff \\frac{k}{P_{eq}l} > \\cos\\theta_{eq}"),
      txt('Always true: $\\cos\\theta_{eq}$ is the slope of $\\sin\\theta$ at $\\theta_{eq}$, smaller than the slope $k/(P_{eq}l)$ of the line that cuts it there.'),
    ],
    result: '\\theta = 0 \\text{ stable for } P < P_{cr},\\ \\text{unstable for } P > P_{cr}; \\quad \\pm\\theta_{eq} \\text{ always stable}',
  },
  {
    title: 'Critical load and bifurcation',
    blocks: [
      eq('P_{cr} = \\frac{k}{l}'),
      txt('For $P > P_{cr}$ there are three equilibria under the same load: the straight one (unstable) and $\\pm\\theta_{eq}$ (stable). The branches leave $\\theta = 0$ at $P_{cr}$ with growing load: a stable symmetric bifurcation (lateral instability).'),
    ],
    result: 'P_{cr} = \\frac{k}{l} \\quad \\text{(stable symmetric bifurcation)}',
  },
];

const translational: Step[] = [
  {
    title: 'Kinematics',
    blocks: [
      txt('Rigid rod of length $l$, pinned at the base; at the top a horizontal spring of stiffness $k$ whose end slides on a guide, so it stays horizontal. Dead load $-P\\,\\underline e_2$ at the top.'),
      txt('One parameter, the angle from the vertical $\\theta$. The top moves sideways by $l\\sin\\theta$, which is the elongation of the spring. Study $\\theta \\in (-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2})$.'),
    ],
    result: '\\text{1 DoF: } \\theta \\in \\left(-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2}\\right), \\quad \\Delta L = l\\sin\\theta',
  },
  {
    title: 'Total potential energy',
    blocks: [
      eq('V_{el} = \\tfrac12 k(\\Delta L)^2 = \\tfrac12 k l^2\\sin^2\\theta'),
      eq('W_{ext} = Pl(1 - \\cos\\theta)'),
    ],
    result: 'V(\\theta) = \\tfrac12 kl^2\\sin^2\\theta - Pl\\,(1 - \\cos\\theta)',
  },
  {
    title: 'Equilibrium configurations',
    blocks: [
      eq("V'(\\theta) = kl^2\\sin\\theta\\cos\\theta - Pl\\sin\\theta = l\\sin\\theta\\,(kl\\cos\\theta - P) = 0"),
      txt('$\\sin\\theta = 0$ gives $\\theta = 0$ for every $P$. Otherwise $\\cos\\theta = P/(kl)$, which has solutions only for $P < kl$.'),
      eq('P_{eq}(\\theta) = kl\\cos\\theta, \\qquad \\theta_{eq} = \\pm\\arccos\\frac{P}{kl}'),
    ],
    result: '\\theta = 0\\ \\ \\forall P; \\qquad \\pm\\theta_{eq} = \\pm\\arccos\\tfrac{P}{kl} \\text{ for } 0 < P < kl',
  },
  {
    title: 'Stability',
    blocks: [
      eq("V''(\\theta) = kl^2\\cos 2\\theta - Pl\\cos\\theta"),
      txt('Case $\\theta = 0$:'),
      eq("V''(0) = kl^2 - Pl \\gtrless 0 \\quad\\text{for}\\quad P \\lessgtr kl"),
      txt('Case $\\theta_{eq} \\neq 0$, with $P = kl\\cos\\theta_{eq}$:'),
      eq("V''(\\theta_{eq}) = kl^2(2\\cos^2\\theta_{eq} - 1) - kl^2\\cos^2\\theta_{eq} = -kl^2\\sin^2\\theta_{eq} < 0"),
    ],
    result: '\\theta = 0 \\text{ stable for } P < P_{cr},\\ \\text{unstable for } P > P_{cr}; \\quad \\pm\\theta_{eq} \\text{ always unstable}',
  },
  {
    title: 'Critical load and bifurcation',
    blocks: [
      eq('P_{cr} = kl'),
      txt('The non-trivial branches exist below $P_{cr}$ and are unstable: an unstable (subcritical) symmetric bifurcation. Above $P_{cr}$ there is no stable equilibrium in $(-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2})$.'),
    ],
    result: 'P_{cr} = kl \\quad \\text{(unstable symmetric bifurcation)}',
  },
];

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

export const STEPS: Record<SystemId, Step[]> = { rotational, translational, arch };
