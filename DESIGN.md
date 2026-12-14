# DuduCode Lab — Sunlit STEM Studio Design System (`DESIGN.md`)

## 1. Aesthetic Direction

**Sunlit STEM Studio** is a bright, tactile robotics workbench inspired by LEGO SPIKE, Tinkercad, Playdate, and Teenage Engineering industrial clarity paired with physical keycap press physics.

- **Cohesive Brand Flow:** Deep Studio Teal (`#0F766E`) anchors the top header and flows consistently across the app via Architectural Sage-Teal panel containers (`#DDEBE7`, `#A6C9C1` border), Mist Ivory-White (`#F6FAF8` / `#F7F5EE`) cards & telemetry chips, and muted sage (`#C6DBD5` / `#CFE0DB` / `#E8F1EE`) recessed tracks set against the Sand-Stone (`#EAE6DC`) canvas.
- **Navigation Order & Views:**
  - Top-left warm Amber-Gold **Home (house) button** + `DuduCode Lab` brand mark returns to the single-screen **Home** launcher from any workspace.
  - Center workspace switcher ordered consistently everywhere: **`3D CAD`** → **`Missions`** → **`Sandbox`**.
- **Strictly Forbidden:**
  - Dark sci-fi neon / cyberpunk glows or washed-out white-on-white glare.
  - Generic SaaS landing bloat, fake metrics, or marketing buzzwords.
  - Sparkle emojis (`✨`) or `<Sparkles>` icons anywhere in the UI.
  - Any "Battery" stat bar or readout inside the CAD UI or Robot Summary.

---

## 2. Surface Hierarchy

| Tier | Surface Role | Hex / Value | Treatment |
|---|---|---|---|
| **Header** | **Top Studio Navigation Bar** | `#0F766E` | Deep Studio Teal with `2px` bottom bevel `#0B5B55`, Amber-Gold (`#FBBF24`) Home house badge, recessed `#0B5B55` workspace switch (`3D CAD` · `Missions` · `Sandbox`), and `Sound` / `EN·VI` controls. |
| **Tier 1** | **Outer Canvas & Home Drafting Mat** | `#EAE6DC` | Flat warm Sand-Stone across workspaces; low-contrast architectural drafting grid (`.hw-drafting-surface`) with corner `+` crosshairs and a soft studio glow behind the Home 3D turntable. |
| **Tier 2** | **Panel Containers** | `#DDEBE7` | Architectural Sage-Teal containers (`Part Workbench`, `CodingWorkspace`, `MissionBriefDeck`, `FieldToolkitBar`) framed by `1.5px solid #A6C9C1` borders and `#CFE0DB` header bands. |
| **Tier 2b** | **Tactile Cards, Dock Tiles & Wells** | `#F6FAF8` / `#F7F5EE` | Crisp ivory cards and 3-column Home studio dock modules (`1.5px solid #1E3A36` border, solid `4px` offset keycap depth, colored top rail, monochrome architectural line-art motifs). |
| **Tier 3** | **3D Robotics Lab & Competition Field** | `#7E8B9A` / `#25313E` | Enclosed daylight studio lab and 360×360 cm FTC-style arena floor (`CadViewport`, `ArenaViewport3D`, `HeroRobotStage`) with procedural PBR materials and contact shadows. |

---

## 3. Tactile Keycap Physics & Category Palette

- **Keycaps (`.hw-keycap`):** Physical `3px` bottom lip (`border-b-[3px]`) depressing smoothly on press (`active:translate-y-[2px]`), respecting `@media (prefers-reduced-motion: reduce)`.
- **Primary Ink:** `#132A27` | **Secondary Ink:** `#3F5B56` | **Muted Ink:** `#4E6B66`
- **Category Accents:**
  - **Chassis:** `#0F766E` (bevel `#115E59`, tint `#E6F7F5`)
  - **Drivetrain:** `#2563EB` (bevel `#1D4ED8`, tint `#EFF6FF`)
  - **Manipulator:** `#EA580C` (bevel `#C2410C`, tint `#FFF7ED`)
  - **Sensor:** `#7C3AED` (bevel `#5B21B6`, tint `#F5F3FF`)
- **Typography:** `Baloo 2` / `Plus Jakarta Sans` / `Quicksand` / `Be Vietnam Pro` for display and bilingual UI copy + `JetBrains Mono` (`tabular-nums`) for code, spec strips, telemetry, and camera controls.

---

## 4. 3D Mechanical & Workspace Architecture

1. **18 Modular Hardware Parts:** 4 chassis frames (`Scout`, `U-Channel`, `Cargo`, `Titan`), 4 drivetrains (`Grip`, `Omni`, `Mecanum`, `Tank Treads`), 6 manipulators across 2 deterministic slots (Front: `Roller Intake`, `Servo Claw`, `Magnetic Picker`, `Pusher Plow`; Top: `Catapult Launcher`, `Linear Slide Lift`), and 4 independent sensors (`Distance`, `Color`, `Line Follower`, `GPS`).
2. **Synchronized Code Editor:** Single shared scroll-container CSS Grid architecture (`PythonCodeEditor.tsx`) with light/dark themes, live pre-flight diagnostics (`DiagnosticsConsole.tsx`), hardware-grouped sample commands (`CommandHelperPalette.tsx`), and FTC Java export modal (`JavaExportModal.tsx`).
3. **Locked Missions & Free-Play Sandbox:** Both share the same 3D arena renderer and `Physics2DWorld` simulation loop; Missions lock field editing to deterministic presets with live objective tracking, simple hints, and centered completion feedback.
