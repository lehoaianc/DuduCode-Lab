export const en = {
  app: {
    name: 'DuduCode Lab',
    tagline: '3D-to-2D STEM Robotics & Python Studio',
    phaseBadge: 'MakeCode Arcade • Approved Direction',
  },
  nav: {
    cad: '3D CAD',
    cadTab: '3D CAD',
    arena: '2D Arena',
    sandbox: 'Sandbox',
    missions: 'Missions',
    practice: 'Practice',
    soon: 'Soon',
    blocks: 'Blocks',
    python: 'Python',
    homeAria: 'Return to Home',
  },
  accessibility: {
    soundOn: 'Sound On',
    soundOff: 'Muted',
    visualFirstOn: 'Visual-First',
    visualFirstOff: 'Visual-First',
    visualCueNotice: 'Visual-First active — pulse cues replace audio.',
    language: 'EN',
  },
  categories: {
    movement: 'Movement',
    manipulator: 'Manipulator',
    sensor: 'Sensor',
    logic: 'Logic',
    teleop: 'TeleOp',
  },
  modules: {
    heading: 'Modular Architecture Ready',
    engine: 'Pure TypeScript Engine (Lexer, Parser, AST, Tick-VM, Pre-Flight, FTC Java, 2D Physics)',
    cad: 'Procedural 3D CAD Viewport & ViewCube',
    arena: 'HTML5 Canvas 2D Arena, Missions, Freeplay & Mini-Match',
    editor: 'Twin-Mode Blocks <-> Python Editor, Templates & Telemetry',
    i18n: 'Bilingual EN/VI Localization (English Default)',
    utils: 'Web Audio Synth SFX, URL Blueprint Encoder & Autosave',
  },
  showcase: {
    title: 'Approved Studio Theme',
    subtitle:
      'Locked in Option B (MakeCode Arcade) — test EN/VI switching, Visual-First cues, dynamic category part cards, Python command blocks, and tactile 3D Run/Step controls.',
    sectionPart: 'Robot Part Selector',
    sectionCode: 'Python Command Blocks',
    sectionSim: 'Simulation Controls',
    codeThemeLight: 'Light editor',
    codeThemeDark: 'Dark editor',
    breadcrumbStudio: 'Studio',
    breadcrumbProject: 'Starter Rover',
    mountedHardware: 'Mounted Hardware',
    ideFileName: 'main.py',
    ideRuntime: 'DuduCode Python VM',
    liveSpecs: 'What it does',
    installed: 'Mounted',
    selectPart: 'Select',
    run: 'Run',
    pause: 'Pause',
    step: 'Step',
    reset: 'Reset',
    speed: 'Speed',
    tickLabel: 'Tick',
    lineLabel: 'Line',
    visualPulseLabel: 'Visual Cue',
    activeCueExecuting: 'Executing',
    activeCuePaused: 'Ready',
    options: {
      blueprint: {
        badge: 'Option A',
        name: 'SPIKE Cobalt',
        subtitle: 'Vibrant Robotics Studio',
        summary:
          'Deep Cobalt Blue header (#1D4ED8), sky-blue blueprint grid (#E6F0FD), ice-blue panels (#F0F6FF), floating accent cards, emerald 3D Run button (#10B981), and slate-navy code well (#1E293B).',
      },
      toybox: {
        badge: 'Approved',
        name: 'MakeCode Arcade',
        subtitle: 'Playful Teal & Warm Cream',
        summary:
          'Rich Teal header (#0F766E), warm cream canvas (#F4EFE6), mint toolbars (#E3F4F0), dynamic category-colored part cards, and deep teal-slate code well (#163038).',
      },
      cleanlab: {
        badge: 'Option C',
        name: 'Tinkercad Sky',
        subtitle: 'Crisp Engineering Studio',
        summary:
          'Bright Indigo-Navy header (#253B80), drafting-blue gradient (#DCEBFF → #EEF6FF) with white CAD grid, cool mist panels (#E9EFF7), semantic borders, and light-tinted code well (#EEF2F9).',
      },
    },
    parts: {
      mecanum: {
        tabLabel: 'Drivetrain',
        name: 'Mecanum Wheels',
        subtitle: 'Omnidirectional roller wheels',
        specs: ['Strafes sideways without turning', 'Smooth 360° steering'],
      },
      claw: {
        tabLabel: 'Gripper',
        name: 'Servo Claw Gripper',
        subtitle: 'Two-finger robotic hand',
        specs: ['Grabs & lifts heavy objects', 'Opens and closes smoothly'],
      },
      lidar: {
        tabLabel: 'Sensor',
        name: 'Distance Sensor',
        subtitle: 'Front laser rangefinder',
        specs: ['Measures obstacle distance', 'Helps robot avoid walls'],
      },
    },
  },
  engine: {
    parts: {
      scout: 'Scout Frame',
      uchannel: 'U-Channel Frame',
      cargo: 'Cargo Frame',
      titan: 'Titan Frame',
      grip: 'Grip Wheels',
      omni: 'Omni Wheels',
      mecanum: 'Mecanum Wheels',
      treads: 'Tank Treads',
      roller_intake: 'Roller Intake',
      servo_claw: 'Servo Claw',
      magnetic_picker: 'Magnetic Picker',
      pusher_plow: 'Pusher Plow',
      catapult_launcher: 'Catapult Launcher',
      linear_slide_lift: 'Linear Slide Lift',
      distance: 'Distance Sensor',
      color: 'Color Sensor',
      lineFollower: 'Line Follower',
      gps: 'GPS Locator',
    },
    errors: {
      syntax: {
        unexpectedCharacter: 'Unexpected character "{char}" at line {line}.',
        unterminatedString: 'Unterminated string literal at line {line}.',
        inconsistentIndent: 'Inconsistent indentation at line {line}.',
        unexpectedIndent: 'Unexpected indentation at line {line}.',
        expectedIndent: 'Expected an indented block at line {line}.',
        unexpectedToken: 'Unexpected syntax near "{token}" at line {line}.',
        expectedCall: '"{name}" must be called with parentheses () at line {line}.',
        unsupportedFunction: 'Only def on_loop(): is supported (found "{name}") at line {line}.',
        nestedFunction: 'Functions cannot be nested inside another block at line {line}.',
        duplicateFunction: '"{name}" can only be defined once at line {line}.',
        breakOutsideLoop: 'break can only be used inside a loop (line {line}).',
        continueOutsideLoop: 'continue can only be used inside a loop (line {line}).',
        rangeArgs: 'range() takes 1 to 3 arguments (got {received}) at line {line}.',
      },
      runtime: {
        undefinedVariable: 'Variable "{name}" is not defined (line {line}).',
        typeMismatch: 'Type mismatch near "{op}" at line {line}.',
        divisionByZero: 'Cannot divide by zero at line {line}.',
        badArgument: 'Invalid argument passed to {name}() at line {line}.',
        unknownFunction: 'Unknown function "{name}" at line {line}.',
        missingHardware: 'Missing hardware required for {api}() (line {line}).',
        zeroStep: 'range() step cannot be zero at line {line}.',
      },
      preflight: {
        missingPart: '{api}() requires {part} to be mounted (line {line}).',
        unknownApi: 'Unknown robot API "{name}" at line {line}.',
        unknownFunction: 'Unknown function "{name}" at line {line}.',
        wrongArgCount: '{api}() expects {expected} argument(s), got {received} (line {line}).',
        wrongArgType: '{api}() expects {expected}, got {actual} (line {line}).',
        undefinedVariable: 'Variable "{name}" may be used before assignment (line {line}).',
        incompatiblePairing: 'Manipulator pairing conflict: {front} cannot pair with {top} ({reason}).',
      },
    },
  },
  cad: {
    title: '3D Robot Garage',
    selectorTitle: 'Part Workbench',
    resetBuild: 'Reset Build',
    customBuild: 'Custom Build',
    mounted: 'Mounted',
    activeToggle: 'Active',
    mount: 'Mount',
    copiedApi: 'Copied {api}()',
    proLabel: 'Pro',
    conLabel: 'Con',
    partInfoLabel: 'Part details',
    mountedLoadout: 'Current Loadout',
    noneMounted: 'None',
    frontSlotLabel: 'Front Tool',
    topSlotLabel: 'Top / Outtake',
    noneFront: 'No Front Tool',
    noneFrontSub: 'Clean front bumper with no intake or gripper',
    noneTop: 'No Top / Outtake',
    noneTopSub: 'Low-profile center deck with no shooter or lift',
    topSlotLockedHint: 'Slot 2 locked: Pusher Plow uses the full front lane and cannot pair with Top tools.',
    autoPairedNotice: 'Auto-paired {front} in Slot 1 to power {top}.',
    clearedTopNotice: 'Cleared {top} from Slot 2 because {front} cannot feed it.',
    sensorMultiHint: 'Toggle any combination of sensors on your robot.',
    sensorActiveSummary: '{count} active',
    slots: {
      chassis: 'Chassis',
      drivetrain: 'Drivetrain',
      manipulator: 'Manipulator',
      sensor: 'Sensor',
    },
    camera: {
      iso: 'Iso',
      front: 'FRONT',
      top: 'TOP',
      side: 'SIDE',
      reset: 'Reset View',
      resetShort: 'RESET',
      hint: 'Drag to orbit • Scroll to zoom',
    },
    summary: {
      heading: 'Python API Deck',
      unlockedApis: 'Unlocked Python APIs',
      noApis: 'Mount parts to unlock Python commands',
      passivePush: 'Passive Push Bonus',
    },
    visualSnapNotice: 'Snapped {part} into place',
    visualResetNotice: 'Reset to base robot',
    webglFallbackTitle: '3D Preview Unavailable',
    webglFallbackBody:
      'Your browser could not start WebGL. You can still configure robot parts on the right.',
    arenaPlaceholder: {
      badge: 'Phase 4 Preview',
      title: '2D Simulation Arena',
      body: 'Your 3D robot blueprint is saved and ready! In Phase 4, this arena will simulate your Python code with 2D physics, missions, and live sensor rays.',
      backToCad: 'Back to 3D CAD Garage',
    },
    partCards: {
      scout: {
        typeLabel: 'Compact',
        subtitle: 'Compact, nimble frame built for tight turns',
        pro: 'Fastest speed & agility, fits narrow maze gaps.',
        con: 'Light weight (low push force) and 100% battery.',
      },
      uchannel: {
        typeLabel: 'Standard',
        subtitle: 'Open-center frame with balanced handling',
        pro: 'Balanced speed, traction stability, and 120% battery.',
        con: 'Medium width, average push force.',
      },
      cargo: {
        typeLabel: 'Long Wheelbase',
        subtitle: 'Extended wheelbase frame built for steady tracking',
        pro: 'Steady straight tracking, 140% battery endurance.',
        con: 'Longer body, wider turning radius.',
      },
      titan: {
        typeLabel: 'Heavy',
        subtitle: 'Wide armored frame built for heavy pushing',
        pro: 'Strongest push force (moves Heavy Crates) & 160% battery.',
        con: 'Slowest top speed and widest footprint.',
      },
      grip: {
        typeLabel: 'Traction',
        subtitle: 'High-friction rubber wheels for steady driving',
        pro: 'High grip, tracks straight, hard to push sideways.',
        con: 'Cannot strafe; slower turns.',
      },
      omni: {
        typeLabel: '90° Rollers',
        subtitle: 'Cross-roller wheels built for ultra-fast turning',
        pro: 'Fastest pivot turns and agile cornering.',
        con: 'Easily pushed sideways; no strafing.',
      },
      mecanum: {
        typeLabel: 'Holonomic 45°',
        subtitle: 'Angled rollers that move and strafe any way',
        pro: 'Unlocks sideways strafing for quick alignment.',
        con: 'Lower traction and pushing force.',
      },
      treads: {
        typeLabel: 'Tracked',
        subtitle: 'Heavy rubber tracks for maximum pushing power',
        pro: 'Best traction and pushing torque on rough zones.',
        con: 'Slowest top speed and turns.',
      },
      roller_intake: {
        typeLabel: 'Front Intake',
        subtitle: 'Spinning roller bay holding up to 2 game balls',
        pro: 'Collects up to 2 balls fast on any chassis; feeds Catapult.',
        con: 'Only collects balls (not cubes or crates).',
      },
      servo_claw: {
        typeLabel: 'Front Gripper',
        subtitle: 'Dual-finger gripper for Game Cubes and Game Balls',
        pro: 'Grabs colored Game Cubes & balls; pairs with Slide Lift.',
        con: 'Holds 1 item at a time; cannot grab Steel Metal Cubes.',
      },
      magnetic_picker: {
        typeLabel: 'Electromagnet',
        subtitle: 'Overhead crane magnet built exclusively for Metal Cubes',
        pro: 'Drops to snap heavy Metal Cubes cleanly; pairs with Lift.',
        con: 'Only picks up Metal Cubes, not balls or Game Cubes.',
      },
      pusher_plow: {
        typeLabel: 'Passive Front',
        subtitle: 'Angled front scoop to herd multiple objects',
        pro: 'Zero code needed; pushes multiple items at once.',
        con: 'Cannot lift or shoot; blocks Top slot.',
      },
      catapult_launcher: {
        typeLabel: 'Arc Outtake',
        subtitle: 'Rear spring catapult with 2-pocket scoop launching up to 2 balls',
        pro: 'Feeds balls up the ramp and launches up to 2 balls over barriers.',
        con: 'One-way feeder ramp (no intake.reverse); short reload after launch.',
      },
      linear_slide_lift: {
        typeLabel: 'Vertical Elevator',
        subtitle: 'Vertical rail that raises tools to high goals',
        pro: 'Unlocks high-zone scoring and stacking.',
        con: 'Requires Claw or Magnet; slows turns when raised.',
      },
      distance: {
        typeLabel: 'ToF Laser',
        subtitle: 'Measures distance to walls and obstacles ahead',
        pro: 'Simple obstacle detection and auto-stop.',
        con: 'Only measures straight ahead.',
      },
      color: {
        typeLabel: 'Optical RGB',
        subtitle: 'Scans close-range colors of balls and objects ahead',
        pro: 'Identifies and sorts balls or blocks by color right in front.',
        con: 'Short range (~10 cm); must get close to target.',
      },
      lineFollower: {
        typeLabel: 'IR 3-Channel',
        subtitle: 'Tracks dark lines on the floor for smooth pathing',
        pro: 'Smooth line following with left/right offset data.',
        con: 'Detects floor line contrast only, not item colors.',
      },
      gps: {
        typeLabel: 'Field Positioning',
        subtitle: 'Reports exact robot X, Y position and heading',
        pro: 'Navigate directly to any field coordinate.',
        con: 'Does not detect walls or dynamic obstacles.',
      },
    },
  },
  sandbox: {
    title: 'Sandbox Field',
    subtitle: 'Free-form 2D Testing',
    canvasAriaLabel: '3D Sandbox robotics competition field',
    placeHint: 'Click field to place',
    rotateHint: 'R to rotate',
    placement: {
      stackReady: 'Stack on top',
      blockedOverlap: 'Blocked: space occupied',
      blockedRobot: 'Blocked: overlaps robot',
      blockedMaxHeight: 'Blocked: max stack height reached',
      blockedBounds: 'Blocked: outside field boundary',
    },
    controls: {
      run: 'Run',
      pause: 'Pause',
      resume: 'Resume',
      step: 'Step',
      reset: 'Reset',
      speed: 'Speed',
      snapOn: 'Snap On',
      snapOff: 'Free Move',
      trailOn: 'Trail',
      clearField: 'Clear Field',
      gamepad: 'Gamepad',
      teleopFocusHint: 'Click field to use WASD / Arrow / Space keys',
    },
    gamepad: {
      directMode: 'Direct Drive',
      teleopMode: 'TeleOp Keys',
      usbConnected: 'USB Controller',
      drive: 'Drive',
      strafe: 'Strafe',
      primary: 'Action',
      secondary: 'Reverse / Drop',
      liftUp: 'Lift ↑',
      liftDown: 'Lift ↓',
      launch: 'Launch',
      grab: 'Grab / Drop',
      release: 'Release',
      intake: 'Intake',
      reverse: 'Reverse',
      magnet: 'Magnet',
      rod: 'Rod ↑/↓',
    },
    status: {
      idle: 'Ready',
      running: 'Running',
      paused: 'Paused',
      completed: 'Done',
      error: 'Error',
    },
    toolkit: {
      title: 'Field Setup Toolkit',
      colorLabel: 'Color',
      donePlacing: 'Done',
      duplicate: 'Duplicate',
      delete: 'Remove',
      robotPose: 'Robot',
      resetRobot: 'Reset Pose',
      categories: {
        pieces: 'Pieces',
        obstacles: 'Obstacles',
        floor: 'Floor & Lines',
        goals: 'Goals',
      },
      elements: {
        game_ball: 'Game Ball',
        game_cube: 'Game Cube',
        metal_cube: 'Metal Cube',
        heavy_crate: 'Heavy Crate',
        wall: 'Wall Barrier',
        low_barrier: 'Low Curb',
        line_straight: 'Line Straight',
        line_curve: 'Line Curve 90°',
        color_pad: 'Color Pad',
        slip_zone: 'Slip Zone',
        elevated_goal: 'Elevated Goal',
        catapult_basket: 'Catapult Basket',
      },
    },
    telemetry: {
      time: 'Time',
      dist: 'Dist',
      color: 'Color',
      line: 'Line',
      cargo: 'Cargo',
      holding: 'Holding',
      lift: 'Lift',
      catapult: 'Catapult',
      ready: 'Ready',
      reloading: 'Reloading',
      scored: 'Scored',
    },
    camera: {
      iso3d: '3D',
      top: 'TOP',
      follow: 'FOLLOW',
      reset: 'RESET',
      hint: 'Scroll to zoom • Drag empty space to tilt view',
    },
  },
  editor: {
    heading: 'Python Coding Workspace',
    modeAuto: 'Autonomous',
    modeTeleop: 'TeleOp',
    pythonSimplifiedNote:
      'Intentionally simplified from full Python to focus on robot logic and real-time step simulation.',
    pythonInfoAria: 'About this Python environment',
    loadStarter: 'Starter Code',
    loadStarterTitle: 'Load starter script matching your current 3D CAD robot',
    ftcJava: 'Java Code',
    preflightPassMessage: 'Pre-Flight Ready — all commands match your mounted robot hardware.',
    mountPartAction: 'Mount {part}',
    clearConsole: 'Clear',
    emptyConsole: 'Output from print() will appear here when you run your code.',
    instantStopDriveTip:
      'Tip: wheels.drive() / wheels.strafe() set motor speed — add wait(1.0) on the next line so the robot keeps moving.',
    tabs: {
      problems: 'Debug',
      console: 'Console',
    },
    commands: {
      title: 'Sample Commands',
      clickHint: 'Click to insert into code',
      hide: 'Hide',
      show: 'Show',
      allGroups: 'All Mounted',
      insert: 'Insert',
      inserted: 'Inserted',
      copy: 'Copy snippet',
    },
    javaModal: {
      title: 'Java Code Export',
      subtitle: 'Auto-transpiled from your Python code and 3D CAD robot hardware',
      copy: 'Copy Java',
      copied: 'Copied',
      download: 'Download .java',
      close: 'Close',
    },
  },
  missions: {
    arenaTitle: 'Mission Arena',
    selectorAria: 'Select mission',
    selectorTitle: 'Missions',
    prevMission: 'Previous mission',
    nextMission: 'Next mission',
    difficulty: {
      beginner: 'Beginner',
      intermediate: 'Intermediate',
      advanced: 'Advanced',
    },
    hardware: {
      openCad: '3D CAD',
      partsLabel: 'Parts',
    },
    objectivesHeading: 'Objectives',
    hintShow: 'Hint',
    hintTitle: 'Mission Hint',
    starterTitle: 'Load starter code for this mission',
    completeBanner: {
      title: 'Mission Complete!',
      allClearedTitle: 'All 10 Missions Complete!',
      timeLabel: 'Time',
      replay: 'Replay',
      nextMission: 'Next Mission',
    },
  },
  home: {
    eyebrow: '3D ROBOTICS & PYTHON',
    subtitle: 'Build modular robots in 3D, solve guided missions, and code in Python.',
    specs: {
      parts: '18 PARTS',
      missions: '10 MISSIONS',
      field: '360×360 CM FIELD',
    },
    launchers: {
      cad: 'Assemble chassis, wheels, tools & sensors',
      missions: 'Solve 10 step-by-step robotics challenges',
      sandbox: 'Test freely on a 360×360 cm physics field',
    },
    presets: {
      scout: 'Scout',
      launcher: 'Launcher',
      lifter: 'Lifter',
    },
    fallbackTitle: '3D Preview Ready in WebGL Browsers',
    github: 'GitHub',
  },
} as const;

export type PartCardCopy = {
  readonly typeLabel: string;
  readonly subtitle: string;
  readonly pro: string;
  readonly con: string;
};

export type TranslationDictionary = {
  app: {
    name: string;
    tagline: string;
    phaseBadge: string;
  };
  nav: {
    cad: string;
    cadTab: string;
    arena: string;
    sandbox: string;
    missions: string;
    practice: string;
    soon: string;
    blocks: string;
    python: string;
    homeAria: string;
  };
  accessibility: {
    soundOn: string;
    soundOff: string;
    visualFirstOn: string;
    visualFirstOff: string;
    visualCueNotice: string;
    language: string;
  };
  categories: {
    movement: string;
    manipulator: string;
    sensor: string;
    logic: string;
    teleop: string;
  };
  modules: {
    heading: string;
    engine: string;
    cad: string;
    arena: string;
    editor: string;
    i18n: string;
    utils: string;
  };
  showcase: {
    title: string;
    subtitle: string;
    sectionPart: string;
    sectionCode: string;
    sectionSim: string;
    codeThemeLight: string;
    codeThemeDark: string;
    breadcrumbStudio: string;
    breadcrumbProject: string;
    mountedHardware: string;
    ideFileName: string;
    ideRuntime: string;
    liveSpecs: string;
    installed: string;
    selectPart: string;
    run: string;
    pause: string;
    step: string;
    reset: string;
    speed: string;
    tickLabel: string;
    lineLabel: string;
    visualPulseLabel: string;
    activeCueExecuting: string;
    activeCuePaused: string;
    options: {
      blueprint: { badge: string; name: string; subtitle: string; summary: string };
      toybox: { badge: string; name: string; subtitle: string; summary: string };
      cleanlab: { badge: string; name: string; subtitle: string; summary: string };
    };
    parts: {
      mecanum: { tabLabel: string; name: string; subtitle: string; specs: readonly string[] };
      claw: { tabLabel: string; name: string; subtitle: string; specs: readonly string[] };
      lidar: { tabLabel: string; name: string; subtitle: string; specs: readonly string[] };
    };
  };
  engine: {
    parts: {
      scout: string;
      uchannel: string;
      cargo: string;
      titan: string;
      grip: string;
      omni: string;
      mecanum: string;
      treads: string;
      roller_intake: string;
      servo_claw: string;
      magnetic_picker: string;
      pusher_plow: string;
      catapult_launcher: string;
      linear_slide_lift: string;
      distance: string;
      color: string;
      lineFollower: string;
      gps: string;
    };
    errors: {
      syntax: {
        unexpectedCharacter: string;
        unterminatedString: string;
        inconsistentIndent: string;
        unexpectedIndent: string;
        expectedIndent: string;
        unexpectedToken: string;
        expectedCall: string;
        unsupportedFunction: string;
        nestedFunction: string;
        duplicateFunction: string;
        breakOutsideLoop: string;
        continueOutsideLoop: string;
        rangeArgs: string;
      };
      runtime: {
        undefinedVariable: string;
        typeMismatch: string;
        divisionByZero: string;
        badArgument: string;
        unknownFunction: string;
        missingHardware: string;
        zeroStep: string;
      };
      preflight: {
        missingPart: string;
        unknownApi: string;
        unknownFunction: string;
        wrongArgCount: string;
        wrongArgType: string;
        undefinedVariable: string;
        incompatiblePairing: string;
      };
    };
  };
  cad: {
    title: string;
    selectorTitle: string;
    resetBuild: string;
    customBuild: string;
    mounted: string;
    activeToggle: string;
    mount: string;
    copiedApi: string;
    proLabel: string;
    conLabel: string;
    partInfoLabel: string;
    mountedLoadout: string;
    noneMounted: string;
    frontSlotLabel: string;
    topSlotLabel: string;
    noneFront: string;
    noneFrontSub: string;
    noneTop: string;
    noneTopSub: string;
    topSlotLockedHint: string;
    autoPairedNotice: string;
    clearedTopNotice: string;
    sensorMultiHint: string;
    sensorActiveSummary: string;
    slots: {
      chassis: string;
      drivetrain: string;
      manipulator: string;
      sensor: string;
    };
    camera: {
      iso: string;
      front: string;
      top: string;
      side: string;
      reset: string;
      resetShort: string;
      hint: string;
    };
    summary: {
      heading: string;
      unlockedApis: string;
      noApis: string;
      passivePush: string;
    };
    visualSnapNotice: string;
    visualResetNotice: string;
    webglFallbackTitle: string;
    webglFallbackBody: string;
    arenaPlaceholder: {
      badge: string;
      title: string;
      body: string;
      backToCad: string;
    };
    partCards: {
      scout: PartCardCopy;
      uchannel: PartCardCopy;
      cargo: PartCardCopy;
      titan: PartCardCopy;
      grip: PartCardCopy;
      omni: PartCardCopy;
      mecanum: PartCardCopy;
      treads: PartCardCopy;
      roller_intake: PartCardCopy;
      servo_claw: PartCardCopy;
      magnetic_picker: PartCardCopy;
      pusher_plow: PartCardCopy;
      catapult_launcher: PartCardCopy;
      linear_slide_lift: PartCardCopy;
      distance: PartCardCopy;
      color: PartCardCopy;
      lineFollower: PartCardCopy;
      gps: PartCardCopy;
    };
  };
  sandbox: {
    title: string;
    subtitle: string;
    canvasAriaLabel: string;
    placeHint: string;
    rotateHint: string;
    placement: {
      stackReady: string;
      blockedOverlap: string;
      blockedRobot: string;
      blockedMaxHeight: string;
      blockedBounds: string;
    };
    controls: {
      run: string;
      pause: string;
      resume: string;
      step: string;
      reset: string;
      speed: string;
      snapOn: string;
      snapOff: string;
      trailOn: string;
      clearField: string;
      gamepad: string;
      teleopFocusHint: string;
    };
    gamepad: {
      directMode: string;
      teleopMode: string;
      usbConnected: string;
      drive: string;
      strafe: string;
      primary: string;
      secondary: string;
      liftUp: string;
      liftDown: string;
      launch: string;
      grab: string;
      release: string;
      intake: string;
      reverse: string;
      magnet: string;
      rod: string;
    };
    status: {
      idle: string;
      running: string;
      paused: string;
      completed: string;
      error: string;
    };
    toolkit: {
      title: string;
      colorLabel: string;
      donePlacing: string;
      duplicate: string;
      delete: string;
      robotPose: string;
      resetRobot: string;
      categories: {
        pieces: string;
        obstacles: string;
        floor: string;
        goals: string;
      };
      elements: {
        game_ball: string;
        game_cube: string;
        metal_cube: string;
        heavy_crate: string;
        wall: string;
        low_barrier: string;
        line_straight: string;
        line_curve: string;
        color_pad: string;
        slip_zone: string;
        elevated_goal: string;
        catapult_basket: string;
      };
    };
    telemetry: {
      time: string;
      dist: string;
      color: string;
      line: string;
      cargo: string;
      holding: string;
      lift: string;
      catapult: string;
      ready: string;
      reloading: string;
      scored: string;
    };
    camera: {
      iso3d: string;
      top: string;
      follow: string;
      reset: string;
      hint: string;
    };
  };
  editor: {
    heading: string;
    modeAuto: string;
    modeTeleop: string;
    pythonSimplifiedNote: string;
    pythonInfoAria: string;
    loadStarter: string;
    loadStarterTitle: string;
    ftcJava: string;
    preflightPassMessage: string;
    mountPartAction: string;
    clearConsole: string;
    emptyConsole: string;
    instantStopDriveTip: string;
    tabs: {
      problems: string;
      console: string;
    };
    commands: {
      title: string;
      clickHint: string;
      hide: string;
      show: string;
      allGroups: string;
      insert: string;
      inserted: string;
      copy: string;
    };
    javaModal: {
      title: string;
      subtitle: string;
      copy: string;
      copied: string;
      download: string;
      close: string;
    };
  };
  missions: {
    arenaTitle: string;
    selectorAria: string;
    selectorTitle: string;
    prevMission: string;
    nextMission: string;
    difficulty: {
      beginner: string;
      intermediate: string;
      advanced: string;
    };
    hardware: {
      openCad: string;
      partsLabel: string;
    };
    objectivesHeading: string;
    hintShow: string;
    hintTitle: string;
    starterTitle: string;
    completeBanner: {
      title: string;
      allClearedTitle: string;
      timeLabel: string;
      replay: string;
      nextMission: string;
    };
  };
  home: {
    eyebrow: string;
    subtitle: string;
    specs: {
      parts: string;
      missions: string;
      field: string;
    };
    launchers: {
      cad: string;
      missions: string;
      sandbox: string;
    };
    presets: {
      scout: string;
      launcher: string;
      lifter: string;
    };
    fallbackTitle: string;
    github: string;
  };
};
