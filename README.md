# SDC beam solver

A study tool for *Scienza delle Costruzioni* (Structural Mechanics): build a straight beam, and read the symbolic, step-by-step solution written with the methods and conventions of the course.

**Live:** https://lucapontaaa.github.io/SDC-beam-solver/

<!-- ![screenshot](docs/screenshot.png) -->

## What it does
- **Beam builder:** a single straight beam (length a rational multiple of `l`) with fixed supports, pins, rollers and internal hinges
- **Loads:** concentrated forces (8 directions), concentrated couples, distributed forces and distributed couples
- **Fully symbolic:** positions like `3l/2`, loads in `F`, `q`, imposed displacements and rotations (`φ`, `x`)
- **Classification:** detects labile beams and the degree of indeterminacy (isostatic, hyperstatic up to 3)
- **Methods:** cardinal equations, elastic line (`w″ = M/EI` or `EI·w⁗ = q`), PLV (virtual work) for displacements and redundants
- **Results:** reactions, N / T / M diagrams, deflection, and an on-demand step-by-step solution as it would be written at the exam
- **Stability page:** one-degree-of-freedom rigid systems with springs (rod builder, two-rod arch, inclined spring on a guide), minimum potential energy, critical and limit loads

## Why
I built it while studying for the Scienza delle Costruzioni exam (BSc Biomedical Engineering, University of Padova), to check my hand solutions step by step.

## Tech
TypeScript · Preact · KaTeX · Vite · Vitest · GitHub Actions → GitHub Pages

- Test catalogue in [`test-cases/`](test-cases/)
- Design decisions in [`docs/adr/`](docs/adr/)
- Domain glossary in [`CONTEXT.md`](CONTEXT.md)

## Run locally
```bash
npm install
npm run dev     # local site
npm test        # unit tests
npm run build   # production build
```

## How it was built
Designed and specified by me: domain model, solution methods and test cases. Implementation assisted by AI coding agents (instructions in [`CLAUDE.md`](CLAUDE.md) and [`docs/agents/`](docs/agents/)).
