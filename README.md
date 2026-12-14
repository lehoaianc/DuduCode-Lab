# DuduCode Lab

An in-browser 3D robotics and Python simulation lab built around hardware–software co-design. Learners assemble modular 3D robots, test deterministic physics, program autonomous control in Python, and inspect equivalent FIRST Tech Challenge (FTC) Java — with zero installation or sign-up.

> **Live Demo:** _[Add Vercel URL after deployment]_

---

## Three Integrated Workspaces

| Workspace | Purpose | Key Capabilities |
|---|---|---|
| **3D CAD** | Assemble your robot | 18 modular parts across 4 chassis frames, 4 drivetrains, 6 two-slot manipulators, and 4 independent sensors, with live PBR preview and unlocked Python API deck. |
| **Missions** | Structured progression | 10 unlocked challenges (Beginner → Intermediate → Advanced) teaching drivetrains, ultrasonic braking, line following, magnetic pickup, catapult arcs, linear lifts, GPS, and color sorting. |
| **Sandbox** | Open experimentation | 360×360 cm interactive physics arena with placeable/stackable obstacles, game pieces, goals, floor lines, autonomous scripts, and live keyboard/gamepad tele-operation. |

---

## Engineering Highlights

- **Pure-TypeScript Engine Boundary (`src/engine/`):** Lexer, recursive-descent parser, AST, virtual machine, static analyzer, physics engine, and Java transpiler have zero React, DOM, or Three.js dependencies.
- **Zero-Freeze 30 Hz Python VM (`TickVM`):** Runs a teaching-focused Python subset (`if/elif/else`, `while`, `for ... in range`, functions, built-ins, and 27 hardware APIs) on an explicit continuation stack with a 250-instruction/tick budget so infinite loops never freeze the browser.
- **Static Pre-Flight Hardware Validation & FTC Java Transpiler:** Walks the AST before execution to verify every API call against the mounted robot configuration, flag missing parts or invalid arity/types, and compile scripts into `@Autonomous` `LinearOpMode` or `@TeleOp` `OpMode` Java.
- **Synchronized 3D Rendering & 2D/3D Physics:** Procedural Three.js PBR assemblies share mounting geometry with a compound-OBB physics solver modeling Grip, Omni, Mecanum strafing, Tank Treads traction, vertical stacking, catapult projectile trajectories, 3-channel IR line sensing, ultrasonic raycasts, and RGB object detection.
- **Bilingual Localization & Automated Verification:** Complete English and Vietnamese (`EN` / `VI`) parity across UI, diagnostics, and missions, verified by **160 automated Vitest tests across 20 test suites** (including end-to-end VM solvability tests for all 10 missions and a full command × hardware matrix).

---

## Tech Stack

React 19 · TypeScript 5.8 · Three.js (`@react-three/fiber`, `@react-three/drei`) · Zustand 5 · Tailwind CSS 4 · Vite 6 · Vitest 3

---

## Quick Start

```bash
npm install
npm run dev      # Local dev server (http://localhost:5173)
npm test         # Run all 160 automated Vitest tests
npm run build    # Type-check and build production bundle in dist/
```

---

## License

Released under the [MIT License](LICENSE). Copyright © 2026 Le Hoai An.
