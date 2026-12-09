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

/** Spring from a pin to a slider on a vertical guide (lecture board exercise), symbols as on the board. */
export const SLIDER_STEPS: Step[] = [
  {
    title: 'Kinematics',
    blocks: [
      txt('A spring of stiffness $K$ goes from the pin $O$ (free rotation) to a slider on the vertical guide $x_1 = L$; a vertical load $F$ acts on the slider. The spring is unloaded at the angle $\\varphi_0$ below the horizontal.'),
      txt('One parameter, the angle $\\varphi$ of the spring below the horizontal, $\\varphi \\in (-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2})$:'),
      eq('x_2(\\varphi) = -L\\tan\\varphi, \\qquad \\text{spring length } \\frac{L}{\\cos\\varphi}, \\qquad \\text{rest length } \\frac{L}{\\cos\\varphi_0}'),
    ],
    result: '\\text{1 DoF: } \\varphi \\in \\left(-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2}\\right)',
  },
  {
    title: 'Total potential energy',
    blocks: [
      eq('V_{el} = \\tfrac12 K\\left(\\frac{L}{\\cos\\varphi} - \\frac{L}{\\cos\\varphi_0}\\right)^2 = \\tfrac12 KL^2\\left(\\frac{1}{\\cos\\varphi} - \\frac{1}{\\cos\\varphi_0}\\right)^2'),
      txt('The slider moves from $-L\\tan\\varphi_0$ to $-L\\tan\\varphi$:'),
      eq('W_{ext} = F\\underline e_2\\cdot\\big(\\underline x(\\varphi) - \\underline x(\\varphi_0)\\big) = -FL(\\tan\\varphi - \\tan\\varphi_0)'),
    ],
    result: 'V(\\varphi) = \\tfrac12 KL^2\\left(\\frac{1}{\\cos\\varphi} - \\frac{1}{\\cos\\varphi_0}\\right)^2 + FL(\\tan\\varphi - \\tan\\varphi_0)',
  },
  {
    title: 'Equilibrium configurations',
    blocks: [
      eq("\\frac{dV}{d\\varphi} = \\tfrac12 KL^2\\left(\\frac{-2}{\\cos^3\\varphi}(-\\sin\\varphi) + \\frac{2(-\\sin\\varphi)}{\\cos^2\\varphi\\cos\\varphi_0}\\right) + \\frac{FL}{\\cos^2\\varphi} = \\frac{L}{\\cos^2\\varphi}\\big(F - F_{eq}(\\varphi)\\big)"),
      eq('\\frac{F_{eq}(\\varphi)}{KL} = \\frac{\\sin\\varphi}{\\cos\\varphi_0} - \\tan\\varphi'),
    ],
    result: 'F = 0:\\ \\varphi = 0,\\ \\varphi = \\pm\\varphi_0; \\qquad \\frac{F_{eq}(\\varphi)}{KL} = \\frac{\\sin\\varphi}{\\cos\\varphi_0} - \\tan\\varphi',
  },
  {
    title: 'Stability',
    blocks: [
      txt('Differentiate $V\' = \\frac{L}{\\cos^2\\varphi}(F - F_{eq})$ and use $F = F_{eq}$:'),
      eq("V''(\\varphi_{eq}) = -\\frac{L}{\\cos^2\\varphi_{eq}}\\,\\frac{dF_{eq}}{d\\varphi}, \\qquad \\frac{dF_{eq}}{d\\varphi} = KL\\left(\\frac{\\cos\\varphi}{\\cos\\varphi_0} - \\frac{1}{\\cos^2\\varphi}\\right) = KL\\,\\frac{\\cos^3\\varphi - \\cos\\varphi_0}{\\cos^2\\varphi\\cos\\varphi_0}"),
      eq('|\\varphi| > \\varphi^* = \\arccos\\big((\\cos\\varphi_0)^{1/3}\\big) \\;\\Rightarrow\\; \\text{stable}, \\qquad |\\varphi| < \\varphi^* \\;\\Rightarrow\\; \\text{unstable}'),
    ],
    result: '\\text{stable} \\iff \\frac{dF_{eq}}{d\\delta} > 0 \\iff |\\varphi_{eq}| > \\arccos\\big((\\cos\\varphi_0)^{1/3}\\big)',
  },
  {
    title: 'Limit load (snap-through)',
    blocks: [
      txt('At $\\varphi^*$, $\\cos^3\\varphi^* = \\cos\\varphi_0$, so $\\dfrac{\\sin\\varphi^*}{\\cos\\varphi_0} - \\tan\\varphi^* = \\tan\\varphi^*\\left(\\dfrac{1}{\\cos^2\\varphi^*} - 1\\right) = \\tan^3\\varphi^*$:'),
      eq('F_{lim} = KL\\tan^3\\varphi^* = KL\\left((\\cos\\varphi_0)^{-2/3} - 1\\right)^{3/2}'),
      txt('Pushing the slider up with a controlled force, when $F$ reaches $F_{lim}$ the spring snaps through to the stable branch on the other side ($\\varphi < -\\varphi_0$).'),
    ],
    result: 'F_{lim} = KL\\left((\\cos\\varphi_0)^{-2/3} - 1\\right)^{3/2} \\quad \\text{(snap-through)}',
  },
  {
    title: 'Small φ₀: equilibrium for F ≠ 0',
    blocks: [
      txt('For $\\varphi_0 \\ll 1$: $\\dfrac{1}{\\cos\\varphi} - \\dfrac{1}{\\cos\\varphi_0} \\simeq \\dfrac{\\varphi^2 - \\varphi_0^2}{2}$, $\\tan\\varphi - \\tan\\varphi_0 \\simeq \\varphi - \\varphi_0$.'),
      eq('V \\simeq \\tfrac18 KL^2(\\varphi^2 - \\varphi_0^2)^2 + FL(\\varphi - \\varphi_0)'),
      eq("V' = \\tfrac12 KL^2\\,\\varphi(\\varphi^2 - \\varphi_0^2) + FL = 0 \\;\\Rightarrow\\; \\frac{F_{eq}(\\varphi)}{KL} = \\tfrac12\\,\\varphi\\,(\\varphi_0^2 - \\varphi^2)"),
      txt('For a given $F$ the equilibria are the real roots of the cubic $\\varphi^3 - \\varphi_0^2\\varphi + \\dfrac{2F}{KL} = 0$: three for $|F| < F_{lim}$, one for $|F| > F_{lim}$.'),
      eq("V'' = \\tfrac12 KL^2(3\\varphi^2 - \\varphi_0^2) \\gtrless 0 \\quad\\text{for}\\quad |\\varphi| \\gtrless \\frac{\\varphi_0}{\\sqrt3}, \\qquad F_{lim} \\simeq \\frac{KL}{3\\sqrt3}\\,\\varphi_0^3"),
    ],
    result: '\\varphi^* \\simeq \\frac{\\varphi_0}{\\sqrt3}, \\qquad F_{lim} \\simeq \\frac{KL}{3\\sqrt3}\\,\\varphi_0^3',
  },
];
