# DuduCode Lab

**DuduCode Lab** is an in-browser 3D robotics and Python simulation lab built on hardware–software co-design. Learners assemble modular 3D robots, test deterministic physics on a competition-style field, write autonomous or tele-operated Python scripts, and inspect equivalent FIRST Tech Challenge (FTC) Java — with zero installation or sign-up.

- **Live Web App:** https://duducode-lab.vercel.app
- **Source Code:** https://github.com/lehoaianc/DuduCode-Lab

---

## Why DuduCode Lab?

Physical robotics kits cost hundreds of dollars per team, limiting how often students can experiment with drivetrain trade-offs, sensors, and control code. DuduCode Lab brings the full **assemble → program → simulate** loop into a single browser workspace where software must match mounted hardware: trying to call `wheels.strafe()`, `catapult.launch()`, or `color.read()` without mounting the corresponding part fails static pre-flight validation with actionable diagnostics.

---

## Core Workspaces

| Workspace | What You Do | Key Capabilities |
|---|---|---|
| **3D CAD** | Assemble your robot | 18 modular parts across **4 Chassis** (Scout, U-Channel, Cargo, Titan), **4 Drivetrains** (Grip, Omni, Mecanum, Tank Treads), **6 two-slot Manipulators** (Roller Intake, Servo Claw, Magnetic Picker, Pusher Plow, Catapult Launcher, Linear Slide Lift), and **4 independent Sensors** (Distance, Color, Line Follower, GPS), with live PBR orbit preview and dynamic Python API mapping. |
| **Missions** | Learn step by step | 10 unlocked progressive challenges (**Beginner M01–M03**, **Intermediate M04–M07**, **Advanced M08–M10**) with deterministic preset arenas, live objective checklists, hardware readiness indicators linked to 3D CAD, mission hints, starter scaffolds, and local completion tracking. |
| **Sandbox** | Experiment freely | 360×360 cm interactive physics arena with placeable game pieces, barriers, curbed lanes, floor lines, color/slip pads, and stackable elevated goals & baskets; supports `0.5x / 1x / 2x` speed, ghost trails, live sensor rays, Gamepad driving, and Autonomous scripts. |

---

## Engineering Highlights

- **Pure-TypeScript Engine (`src/engine/`):** Strict separation between the simulation core (lexer, recursive-descent parser, AST, Tick VM, Pre-Flight Checker, 2D Physics, FTC Java transpiler) and the React / Three.js UI.
- **Deterministic Step-by-Step Python VM (`TickVM`):** Executes a teaching-focused Python subset (`while`, `for ... in range`, `if/elif/else`, `on_loop()`, built-ins, and 27 hardware APIs) at 30 Hz on an explicit continuation stack with a 250-instruction/tick budget so infinite loops never freeze the browser.
- **Pre-Flight Hardware Validation:** Statically inspects the parsed AST prior to execution to catch missing hardware parts, incompatible manipulator pairings, and argument arity/type errors before the robot moves.
- **Live Python → FTC Java Transpiler:** Compiles DuduCode Lab scripts and robot configurations into idiomatic `@Autonomous` `LinearOpMode` or `@TeleOp` `OpMode` Java code for real competition transfer.
- **Synchronized Three.js & Compound-OBB Physics:** Shared mounting geometry aligns procedural 3D PBR meshes with 2D OBB collisions, traction physics, vertical stacking clearances, parabolic catapult arcs, 3-channel IR line sensing, ultrasonic raycasting, and RGB object detection.
- **Bilingual Localization & Automated Test Suite:** Full English / Vietnamese (`EN` / `VI`) UI & mission parity, verified by **20 Vitest suites (160 automated tests)** covering end-to-end VM solvability across all 10 missions and a full command × hardware matrix.

---

## Tech Stack & Quick Start

**Stack:** React 19 · TypeScript 5.8 · Three.js (`@react-three/fiber`, `@react-three/drei`) · Zustand 5 · Tailwind CSS 4 · Vite 6 · Vitest 3

```bash
git clone https://github.com/lehoaianc/DuduCode-Lab.git
cd DuduCode-Lab
npm install
npm run dev      # Start local dev server (http://localhost:5173)
npm test         # Run all 160 automated Vitest tests across 20 suites
npm run build    # Type-check and build production bundle in dist/
```

---

## License

Released under the [MIT License](LICENSE). Copyright © 2026 Le Hoai An.
