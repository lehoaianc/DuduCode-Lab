import {
  FIELD_ELEMENT_CATALOG,
  FIELD_HEIGHT_M,
  FIELD_WIDTH_M,
  type FieldElement,
  type FieldElementType,
  type FieldLayout,
} from '../arena/fieldTypes';
import type { MissionDefinition } from './missionTypes';

function el(
  id: string,
  type: FieldElementType,
  x: number,
  y: number,
  overrides: Partial<Omit<FieldElement, 'id' | 'type' | 'x' | 'y'>> = {}
): FieldElement {
  const meta = FIELD_ELEMENT_CATALOG[type];
  return {
    id,
    type,
    x,
    y,
    baseY: overrides.baseY ?? 0,
    supportId: overrides.supportId ?? null,
    rotationRad: meta.supportsRotation ? (overrides.rotationRad ?? 0) : 0,
    color: overrides.color ?? meta.defaultColor,
    tier: overrides.tier ?? meta.defaultTier,
    widthM: overrides.widthM ?? meta.defaultWidthM,
    heightM: overrides.heightM ?? meta.defaultHeightM,
    radiusM: overrides.radiusM ?? meta.defaultRadiusM,
  };
}

function makeLayout(
  startX: number,
  startY: number,
  headingDeg: number,
  elements: readonly FieldElement[]
): FieldLayout {
  return {
    widthM: FIELD_WIDTH_M,
    heightM: FIELD_HEIGHT_M,
    startPose: {
      position: { x: startX, y: startY },
      headingRad: (headingDeg * Math.PI) / 180,
    },
    elements,
  };
}

export const MISSION_CATALOG: readonly MissionDefinition[] = [
  // ───────────────────────────────────────────────────────────────────────────
  // M01 — First Auto Drive (Beginner)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm01',
    code: 'M01',
    difficulty: 'beginner',
    title: {
      en: 'First Auto Drive',
      vi: 'Chuyến Xe Tự Hành Đầu Tiên',
    },
    summary: {
      en: 'Drive through an L-shaped corridor, turn 90°, and park on the Blue Pad.',
      vi: 'Chạy qua hành lang chữ L, rẽ 90° và đỗ gọn vào Ô Xanh Dương.',
    },
    brief: {
      en: 'Use wheels.drive(), wait(), and wheels.turn(90) to navigate around the wall corner and stop cleanly inside the Blue Color Pad.',
      vi: 'Dùng wheels.drive(), wait() và wheels.turn(90) để đi qua góc tường và dừng gọn bên trong Ô Màu Xanh Dương.',
    },
    hint: {
      en: 'Drive forward with wheels.drive(), turn left with wheels.turn(90), then drive into the Blue Pad and stop.',
      vi: 'Chạy thẳng bằng wheels.drive(), rẽ trái với wheels.turn(90), rồi chạy vào Ô Xanh Dương và dừng lại.',
    },
    featuredParts: ['grip'],
    requirements: {
      drivetrain: ['grip', 'omni', 'mecanum', 'treads'],
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.75, 1.0, 0, [
      // Outer lower/right L-corridor walls + inner corner guide
      el('m01_wall_bot1', 'wall', 1.25, 0.52),
      el('m01_wall_bot2', 'wall', 1.85, 0.52),
      el('m01_wall_bot3', 'wall', 2.45, 0.52),
      el('m01_wall_right1', 'wall', 2.95, 1.0, { rotationRad: Math.PI / 2 }),
      el('m01_wall_right2', 'wall', 2.95, 1.6, { rotationRad: Math.PI / 2 }),
      el('m01_wall_right3', 'wall', 2.95, 2.2, { rotationRad: Math.PI / 2 }),
      el('m01_wall_inner1', 'wall', 1.65, 1.48),
      el('m01_wall_inner2', 'wall', 1.92, 1.98, { rotationRad: Math.PI / 2 }),
      el('m01_pad_goal', 'color_pad', 2.45, 2.55, { color: 'blue' }),
    ]),
    objectives: [
      {
        id: 'm01_park_blue',
        label: {
          en: 'Park on Blue Pad',
          vi: 'Đỗ vào Ô Xanh Dương',
        },
        condition: { kind: 'robot_in_pad', padId: 'm01_pad_goal', requireStopped: true },
      },
    ],
    starterCode: {
      en: [
        '# M01: Drive East, turn +90 deg, and park on the Blue Pad',
        'wheels.drive(80)',
        'wait(0.8)',
        'wheels.drive(0)',
        '# TODO: finish driving to the corner, turn 90, and reach the pad',
      ].join('\n'),
      vi: [
        '# M01: Chạy sang phải, rẽ +90 độ và đỗ vào Ô Xanh Dương',
        'wheels.drive(80)',
        'wait(0.8)',
        'wheels.drive(0)',
        '# TODO: chạy tiếp tới góc, xoay 90 độ rồi tiến vào ô đích',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M02 — Wall Sense & Turn (Beginner)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm02',
    code: 'M02',
    difficulty: 'beginner',
    title: {
      en: 'Wall Sense & Turn',
      vi: 'Cảm Biến Tường & Rẽ Hướng',
    },
    summary: {
      en: 'Use the Distance Sensor laser to brake before a wall and turn onto the Yellow Pad.',
      vi: 'Dùng tia laser Cảm biến Khoảng cách để phanh trước tường và rẽ vào Ô Vàng.',
    },
    brief: {
      en: 'Drive forward while sensor.distance() > 45, stop cleanly without hitting the front barrier, then turn +90° and park on the Yellow Pad.',
      vi: 'Chạy thẳng trong khi sensor.distance() > 45, phanh dừng trước tường chắn rồi rẽ +90° để đỗ vào Ô Vàng.',
    },
    hint: {
      en: 'Drive forward with while sensor.distance() > 50:, stop before the wall, turn left with wheels.turn(90), then drive onto the Yellow Pad.',
      vi: 'Chạy thẳng với while sensor.distance() > 50:, dừng trước tường, rẽ trái wheels.turn(90) rồi tiến vào Ô Vàng.',
    },
    featuredParts: ['distance', 'grip'],
    requirements: {
      sensors: ['distance'],
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: true, color: false, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.75, 1.8, 0, [
      el('m02_wall_front1', 'wall', 2.45, 1.5, { rotationRad: Math.PI / 2 }),
      el('m02_wall_front2', 'wall', 2.45, 2.1, { rotationRad: Math.PI / 2 }),
      el('m02_wall_south', 'wall', 1.8, 1.15),
      el('m02_pad_goal', 'color_pad', 1.82, 2.85, { color: 'yellow' }),
    ]),
    objectives: [
      {
        id: 'm02_park_yellow',
        label: {
          en: 'Park on Yellow Pad',
          vi: 'Đỗ vào Ô Vàng',
        },
        condition: { kind: 'robot_in_pad', padId: 'm02_pad_goal', requireStopped: true },
      },
    ],
    starterCode: {
      en: [
        '# M02: Stop automatically before the wall using Distance Sensor',
        'wheels.drive(75)',
        'while sensor.distance() > 55:',
        '    wait(0.05)',
        'wheels.drive(0)',
        '# TODO: turn +90 and drive onto the Yellow Pad',
      ].join('\n'),
      vi: [
        '# M02: Tự động phanh trước tường bằng Cảm biến Khoảng cách',
        'wheels.drive(75)',
        'while sensor.distance() > 55:',
        '    wait(0.05)',
        'wheels.drive(0)',
        '# TODO: rẽ +90 độ và chạy vào Ô Vàng',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M03 — Line Track Run (Beginner)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm03',
    code: 'M03',
    difficulty: 'beginner',
    title: {
      en: 'Line Track Run',
      vi: 'Bám Vạch Đen Về Đích',
    },
    summary: {
      en: 'Follow a curved black line track using the 3-channel Line Follower sensor.',
      vi: 'Bám theo đường vạch đen uốn cong bằng Cảm biến Dò vạch 3 kênh.',
    },
    brief: {
      en: 'Use line.on_line() and line.offset() inside an if/elif/else loop to steer smoothly around two 90° curves into the Blue Pad.',
      vi: 'Dùng line.on_line() và line.offset() cùng cấu trúc if/elif/else để ôm cua mượt qua hai khúc quanh 90° tới Ô Xanh Dương.',
    },
    hint: {
      en: 'Keep driving while line.on_line() is True, and use line.offset() with wheels.turn() to follow the curves to the Blue Pad.',
      vi: 'Giữ xe chạy khi line.on_line() đúng, dùng line.offset() kết hợp wheels.turn() để ôm cua tới Ô Xanh Dương.',
    },
    featuredParts: ['lineFollower', 'grip'],
    requirements: {
      sensors: ['lineFollower'],
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: true, gps: false },
    },
    layout: makeLayout(0.75, 1.2, 0, [
      // Continuous stitched track:
      // (0.6..1.2, 1.2) -> (1.2..1.8, 1.2) -> curve90(2.1, 1.5, -PI/2): (1.8,1.2) to (2.4,1.8)
      // -> straight(2.4, 2.1, PI/2): (2.4,1.8) to (2.4,2.4)
      // -> curve90(2.1, 2.7, 0): (2.4,2.4) to (1.8,3.0)
      // -> straight(1.5, 3.0, 0): (1.8,3.0) to (1.2,3.0) -> Blue Pad (0.95, 3.0)
      el('m03_line_1', 'line_straight', 0.9, 1.2, { rotationRad: 0 }),
      el('m03_line_2', 'line_straight', 1.5, 1.2, { rotationRad: 0 }),
      el('m03_curve_1', 'line_curve', 2.1, 1.5, { rotationRad: -Math.PI / 2 }),
      el('m03_line_3', 'line_straight', 2.4, 2.1, { rotationRad: Math.PI / 2 }),
      el('m03_curve_2', 'line_curve', 2.1, 2.7, { rotationRad: 0 }),
      el('m03_line_4', 'line_straight', 1.5, 3.0, { rotationRad: 0 }),
      el('m03_pad_goal', 'color_pad', 0.95, 3.0, { color: 'blue' }),
    ]),
    objectives: [
      {
        id: 'm03_finish_pad',
        label: {
          en: 'Follow line & park on Blue Pad',
          vi: 'Bám vạch & đỗ vào Ô Xanh',
        },
        condition: { kind: 'robot_in_pad', padId: 'm03_pad_goal', requireStopped: true },
      },
    ],
    starterCode: {
      en: [
        '# M03: Follow the black line using line.on_line() and line.offset()',
        'wheels.drive(55)',
        'while line.on_line():',
        '    err = line.offset()',
        '    if err > 0.25:',
        '        wheels.turn(-10)',
        '    # TODO: add elif err < -0.25: to turn left on curves',
        '    wait(0.05)',
        '# TODO: drive onto the Blue Pad and stop with wheels.drive(0)',
      ].join('\n'),
      vi: [
        '# M03: Bám vạch đen bằng line.on_line() và line.offset()',
        'wheels.drive(55)',
        'while line.on_line():',
        '    err = line.offset()',
        '    if err > 0.25:',
        '        wheels.turn(-10)',
        '    # TODO: thêm nhánh elif err < -0.25: để rẽ trái ở khúc cua',
        '    wait(0.05)',
        '# TODO: chạy thêm vào Ô Xanh Dương rồi dừng bằng wheels.drive(0)',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M04 — Heavy Freight Push (Intermediate)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm04',
    code: 'M04',
    difficulty: 'intermediate',
    title: {
      en: 'Heavy Freight Push',
      vi: 'Đẩy Thùng Hàng Hạng Nặng',
    },
    summary: {
      en: 'Mount Tank Treads & Pusher Plow to shove two Heavy Crates onto target pads.',
      vi: 'Trang bị Xích xe tăng & Lưỡi ủi để đẩy hai Thùng nặng vào ô mục tiêu.',
    },
    brief: {
      en: 'Heavy Crates resist light robots (requires Push Power >= 3). Combine Tank Treads + Pusher Plow to push each crate cleanly past the center curb onto its target pad.',
      vi: 'Thùng nặng đẩy bật robot yếu (cần Lực đẩy >= 3). Kết hợp Xích xe tăng + Lưỡi ủi để đẩy từng thùng vượt qua gờ chia làn vào đúng ô màu.',
    },
    hint: {
      en: 'Mount Tank Treads and Pusher Plow, line up behind each heavy crate, and drive straight to push it onto its target pad.',
      vi: 'Gắn Xích xe tăng và Lưỡi ủi, căn thẳng sau từng thùng nặng rồi chạy thẳng đẩy vào ô đích.',
    },
    featuredParts: ['treads', 'pusher_plow'],
    requirements: {
      drivetrain: ['treads'],
      frontTool: 'pusher_plow',
      minPushPower: 3,
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'treads',
      frontTool: 'pusher_plow',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.75, 1.8, 0, [
      el('m04_crate_top', 'heavy_crate', 1.55, 2.35),
      el('m04_crate_bot', 'heavy_crate', 1.55, 1.25),
      el('m04_curb_mid', 'low_barrier', 2.1, 1.8),
      el('m04_pad_top', 'color_pad', 2.7, 2.35, { color: 'yellow' }),
      el('m04_pad_bot', 'color_pad', 2.7, 1.25, { color: 'red' }),
    ]),
    objectives: [
      {
        id: 'm04_crate_yellow',
        label: {
          en: 'Crate on Yellow Pad',
          vi: 'Thùng vào Ô Vàng',
        },
        condition: {
          kind: 'objects_in_pad',
          padId: 'm04_pad_top',
          objectKind: 'heavy_crate',
          minCount: 1,
        },
      },
      {
        id: 'm04_crate_red',
        label: {
          en: 'Crate on Red Pad',
          vi: 'Thùng vào Ô Đỏ',
        },
        condition: {
          kind: 'objects_in_pad',
          padId: 'm04_pad_bot',
          objectKind: 'heavy_crate',
          minCount: 1,
        },
      },
    ],
    starterCode: {
      en: [
        '# M04: Use Tank Treads + Pusher Plow to push both Heavy Crates',
        '# Top lane is around y = 235, bottom lane is around y = 125',
        'wheels.turn(90)',
        'wheels.drive(75)',
        'wait(0.8)',
        'wheels.drive(0)',
        'wheels.turn(-90)',
        '# TODO: push the top crate onto the Yellow Pad, then push the bottom crate onto Red',
      ].join('\n'),
      vi: [
        '# M04: Dùng Xích xe tăng + Lưỡi ủi đẩy cả hai Thùng nặng',
        '# Làn trên ở y = 235, làn dưới ở y = 125',
        'wheels.turn(90)',
        'wheels.drive(75)',
        'wait(0.8)',
        'wheels.drive(0)',
        'wheels.turn(-90)',
        '# TODO: đẩy thùng trên vào Ô Vàng, rồi sang đẩy thùng dưới vào Ô Đỏ',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M05 — Mecanum Magnet Bay (Intermediate)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm05',
    code: 'M05',
    difficulty: 'intermediate',
    title: {
      en: 'Mecanum Magnet Bay',
      vi: 'Khoang Từ Mecanum',
    },
    summary: {
      en: 'Strafe sideways with Mecanum Wheels and use the Magnetic Picker to deliver 2 Metal Cubes.',
      vi: 'Trượt ngang bằng Bánh Mecanum và dùng Nam châm điện giao 2 Khối kim loại vào khoang.',
    },
    brief: {
      en: 'Two Blue Metal Cubes sit at y = 250 and y = 110. Use wheels.strafe() to align without turning, grab each cube with magnet.down() + magnet.on(), strafe back to y = 180, and drop both inside the walled Blue Bay.',
      vi: 'Hai Khối kim loại nằm ở y = 250 và y = 110. Dùng wheels.strafe() trượt ngang căn hàng, gắp bằng magnet.down() + magnet.on(), trượt lại y = 180 và thả cả hai vào Khoang Xanh.',
    },
    hint: {
      en: 'Use wheels.strafe() to line up with each metal cube, pick it up with magnet.down() and magnet.on(), then drop it in the Blue Bay with magnet.off().',
      vi: 'Dùng wheels.strafe() trượt ngang tới từng khối kim loại, hút bằng magnet.down() và magnet.on(), rồi thả vào Khoang Xanh với magnet.off().',
    },
    featuredParts: ['mecanum', 'magnetic_picker'],
    requirements: {
      drivetrain: ['mecanum'],
      frontTool: 'magnetic_picker',
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'mecanum',
      frontTool: 'magnetic_picker',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.8, 1.8, 0, [
      el('m05_metal_top', 'metal_cube', 1.55, 2.5, { color: 'blue' }),
      el('m05_metal_bot', 'metal_cube', 1.55, 1.1, { color: 'blue' }),
      // Generous 0.98m vertical opening between y = 2.35 and y = 1.25 framing the Blue Bay Pad
      el('m05_bay_top', 'wall', 2.7, 2.35),
      el('m05_bay_bot', 'wall', 2.7, 1.25),
      el('m05_bay_back', 'wall', 3.06, 1.8, { rotationRad: Math.PI / 2 }),
      el('m05_pad_bay', 'color_pad', 2.7, 1.8, { color: 'blue' }),
    ]),
    objectives: [
      {
        id: 'm05_deliver_metal',
        label: {
          en: '2 Metal Cubes in Blue Bay',
          vi: '2 Khối kim loại vào Khoang Xanh',
        },
        condition: {
          kind: 'objects_in_pad',
          padId: 'm05_pad_bay',
          objectKind: 'metal_cube',
          minCount: 2,
        },
      },
    ],
    starterCode: {
      en: [
        '# M05: Strafe to each Metal Cube, pick it up, and drop it in the Blue Bay',
        'wheels.strafe(-80)',
        'wait(0.8)',
        'wheels.strafe(0)',
        'wheels.drive(70)',
        'wait(0.6)',
        'wheels.drive(0)',
        'magnet.down()',
        'magnet.on()',
        '# TODO: lift rod, strafe back to center bay, drive in, and magnet.off()',
      ].join('\n'),
      vi: [
        '# M05: Trượt ngang tới từng Khối kim loại, hút lên rồi thả vào Khoang Xanh',
        'wheels.strafe(-80)',
        'wait(0.8)',
        'wheels.strafe(0)',
        'wheels.drive(70)',
        'wait(0.6)',
        'wheels.drive(0)',
        'magnet.down()',
        'magnet.on()',
        '# TODO: nâng trục, trượt về giữa khoang, tiến vào và tắt nam châm magnet.off()',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M06 — Intake & High Launch (Intermediate — Stacked Catapult Basket)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm06',
    code: 'M06',
    difficulty: 'intermediate',
    title: {
      en: 'Intake & High Launch',
      vi: 'Hút Bóng & Bắn Rổ Trên Cao',
    },
    summary: {
      en: 'Collect 2 balls with the Roller Intake and launch them over a curb into a stacked basket.',
      vi: 'Thu 2 bóng bằng Cuộn hút rồi phóng qua gờ chắn vào Rổ bắn đặt trên Thùng nặng.',
    },
    brief: {
      en: 'Turn on intake.on(), drive forward to scoop both Red Game Balls up the ramp, brake cleanly behind the Low Curb, and fire catapult.launch() into the elevated Catapult Basket.',
      vi: 'Bật intake.on(), chạy tới cuộn cả 2 Bóng Đỏ lên dốc máy bắn, dừng trước Gờ thấp rồi nhấn catapult.launch() phóng vào Rổ bắn đặt trên cao.',
    },
    hint: {
      en: 'Turn on intake.on(), drive forward to collect both red balls, stop before the curb, then fire with catapult.launch().',
      vi: 'Bật intake.on(), chạy thẳng hút cả 2 bóng đỏ, dừng trước gờ chắn rồi bắn bằng catapult.launch().',
    },
    featuredParts: ['roller_intake', 'catapult_launcher'],
    requirements: {
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.75, 1.8, 0, [
      el('m06_ball_1', 'game_ball', 1.2, 1.8, { color: 'red' }),
      el('m06_ball_2', 'game_ball', 1.48, 1.8, { color: 'red' }),
      el('m06_curb', 'low_barrier', 1.92, 1.8, { rotationRad: Math.PI / 2 }),
      // Stacked structure: Heavy Crate base + Catapult Basket stacked cleanly on top (baseY = 0.19)
      el('m06_crate_base', 'heavy_crate', 2.45, 1.8),
      el('m06_basket_top', 'catapult_basket', 2.45, 1.8, {
        color: 'red',
        baseY: 0.19,
        supportId: 'm06_crate_base',
      }),
    ]),
    objectives: [
      {
        id: 'm06_score_basket',
        label: {
          en: '2 Red Balls in Raised Basket',
          vi: '2 Bóng Đỏ vào Rổ trên cao',
        },
        condition: {
          kind: 'objects_in_goal',
          goalId: 'm06_basket_top',
          color: 'red',
          minCount: 2,
        },
      },
    ],
    starterCode: {
      en: [
        '# M06: Scoop both Red Balls and launch over the curb into the stacked basket',
        'intake.on()',
        'wheels.drive(75)',
        'wait(0.8)',
        'wheels.drive(0)',
        '# TODO: check intake.count(), stop intake, and call catapult.launch()',
      ].join('\n'),
      vi: [
        '# M06: Hút cả 2 Bóng Đỏ rồi bắn qua gờ vào rổ trên cao',
        'intake.on()',
        'wheels.drive(75)',
        'wait(0.8)',
        'wheels.drive(0)',
        '# TODO: kiểm tra intake.count(), tắt cuộn hút rồi gọi catapult.launch()',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M07 — Claw & Sky Lift (Intermediate — Stacked Elevated Goal)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm07',
    code: 'M07',
    difficulty: 'intermediate',
    title: {
      en: 'Claw & Sky Lift',
      vi: 'Kẹp Servo & Thang Nâng Tầng Cao',
    },
    summary: {
      en: 'Grab Game Cubes with the Servo Claw and raise the Linear Slide Lift to score at height.',
      vi: 'Dùng Kẹp Servo gắp Khối màu và nâng Thang trượt lên đặt vào hai Đài cao.',
    },
    brief: {
      en: 'Score the Yellow Cube onto the L1 Elevated Goal, then grab the Blue Cube and raise lift.set_level(2) to score onto the Stacked High Goal resting atop a Heavy Crate.',
      vi: 'Đặt Khối Vàng lên Đài cao tầng 1, sau đó gắp Khối Xanh Dương và nâng lift.set_level(2) để đặt lên Đài cao xếp chồng trên Thùng nặng.',
    },
    hint: {
      en: 'Grab each cube with claw.grab(), raise the lift with lift.set_level(1) or lift.set_level(2), drive close to the goal, and drop it with claw.release().',
      vi: 'Kẹp từng khối bằng claw.grab(), nâng thang với lift.set_level(1) hoặc lift.set_level(2), tiến sát đài rồi thả bằng claw.release().',
    },
    featuredParts: ['servo_claw', 'linear_slide_lift'],
    requirements: {
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.75, 1.8, 0, [
      el('m07_cube_yellow', 'game_cube', 1.48, 2.5, { color: 'yellow' }),
      el('m07_goal_l1', 'elevated_goal', 2.55, 2.5, { tier: 1, color: 'yellow' }),
      el('m07_cube_blue', 'game_cube', 1.48, 1.1, { color: 'blue' }),
      // Stacked Elevated Goal on Heavy Crate (effective height = 0.19 + 0.18 = 0.37m -> requires L2)
      el('m07_crate_base', 'heavy_crate', 2.55, 1.1),
      el('m07_goal_sky', 'elevated_goal', 2.55, 1.1, {
        tier: 1,
        color: 'blue',
        baseY: 0.19,
        supportId: 'm07_crate_base',
      }),
    ]),
    objectives: [
      {
        id: 'm07_score_yellow',
        label: {
          en: 'Yellow Cube on L1 Goal',
          vi: 'Khối Vàng lên Đài tầng 1',
        },
        condition: {
          kind: 'objects_in_goal',
          goalId: 'm07_goal_l1',
          color: 'yellow',
          minCount: 1,
        },
      },
      {
        id: 'm07_score_blue',
        label: {
          en: 'Blue Cube on Stacked Goal',
          vi: 'Khối Xanh lên Đài xếp chồng',
        },
        condition: {
          kind: 'objects_in_goal',
          goalId: 'm07_goal_sky',
          color: 'blue',
          minCount: 1,
        },
      },
    ],
    starterCode: {
      en: [
        '# M07: Grab Yellow Cube -> lift level 1 -> score; then Blue Cube -> lift level 2',
        'wheels.turn(90)',
        'wheels.drive(70)',
        'wait(0.75)',
        'wheels.drive(0)',
        'wheels.turn(-90)',
        '# TODO: drive to Yellow Cube, claw.grab(), lift.set_level(1), drive to goal, claw.release()',
      ].join('\n'),
      vi: [
        '# M07: Gắp Khối Vàng -> nâng tầng 1 -> ghi điểm; rồi Khối Xanh -> nâng tầng 2',
        'wheels.turn(90)',
        'wheels.drive(70)',
        'wait(0.75)',
        'wheels.drive(0)',
        'wheels.turn(-90)',
        '# TODO: tiến tới Khối Vàng, claw.grab(), lift.set_level(1), tới đài rồi claw.release()',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M08 — GPS Waypoint Patrol (Advanced)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm08',
    code: 'M08',
    difficulty: 'advanced',
    title: {
      en: 'GPS Waypoint Patrol',
      vi: 'Tuần Tra Tọa Độ GPS',
    },
    summary: {
      en: 'Use GPS Locator coordinates (x, y) to patrol around a central wall barrier.',
      vi: 'Dùng Định vị GPS (x, y) để tuần tra qua các điểm mốc quanh tường chắn giữa sân.',
    },
    brief: {
      en: 'Start at (75, 85). Read gps.x() and gps.y() in loops to navigate cleanly around the center wall island: visit Red (275, 85), visit Yellow (275, 275), and park on Blue (85, 275).',
      vi: 'Xuất phát tại (75, 85). Đọc gps.x() và gps.y() trong vòng lặp để đi vòng qua dải tường giữa sân: qua Ô Đỏ (275, 85), Ô Vàng (275, 275) và dừng ở Ô Xanh Dương (85, 275).',
    },
    hint: {
      en: 'Use gps.x() and gps.y() in while loops to go around the center wall, pass over the Red and Yellow pads, and stop on Blue.',
      vi: 'Dùng gps.x() và gps.y() trong vòng lặp while để đi vòng qua tường giữa, qua Ô Đỏ, Ô Vàng rồi dừng ở Ô Xanh.',
    },
    featuredParts: ['gps', 'omni'],
    requirements: {
      sensors: ['gps'],
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'omni',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: false, gps: true },
    },
    layout: makeLayout(0.75, 0.85, 0, [
      el('m08_wall_c1', 'wall', 1.5, 1.8),
      el('m08_wall_c2', 'wall', 2.1, 1.8),
      el('m08_pad_red', 'color_pad', 2.75, 0.85, { color: 'red' }),
      el('m08_pad_yellow', 'color_pad', 2.75, 2.75, { color: 'yellow' }),
      el('m08_pad_blue', 'color_pad', 0.85, 2.75, { color: 'blue' }),
    ]),
    objectives: [
      {
        id: 'm08_visit_red',
        label: {
          en: 'Pass Red Pad',
          vi: 'Qua Ô Đỏ',
        },
        condition: { kind: 'robot_visited_pad', padId: 'm08_pad_red' },
      },
      {
        id: 'm08_visit_yellow',
        label: {
          en: 'Pass Yellow Pad',
          vi: 'Qua Ô Vàng',
        },
        condition: { kind: 'robot_visited_pad', padId: 'm08_pad_yellow' },
      },
      {
        id: 'm08_park_blue',
        label: {
          en: 'Park on Blue Pad',
          vi: 'Đỗ ở Ô Xanh',
        },
        condition: { kind: 'robot_in_pad', padId: 'm08_pad_blue', requireStopped: true },
      },
    ],
    starterCode: {
      en: [
        '# M08: Navigate with GPS coordinates around the central wall',
        'wheels.drive(85)',
        'while gps.x() < 270:',
        '    wait(0.05)',
        'wheels.drive(0)',
        'print("At Red:", gps.x(), gps.y())',
        '# TODO: turn +90 to reach Yellow (275, 275), then +90 to park on Blue (85, 275)',
      ].join('\n'),
      vi: [
        '# M08: Điều hướng bằng tọa độ GPS vòng qua tường trung tâm',
        'wheels.drive(85)',
        'while gps.x() < 270:',
        '    wait(0.05)',
        'wheels.drive(0)',
        'print("Tai O Do:", gps.x(), gps.y())',
        '# TODO: quay +90 tới Ô Vàng (275, 275), rồi quay +90 đỗ vào Ô Xanh (85, 275)',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M09 — Smart Color Sorter (Advanced)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm09',
    code: 'M09',
    difficulty: 'advanced',
    title: {
      en: 'Smart Color Sorter',
      vi: 'Phân Loại Bóng Thông Minh',
    },
    summary: {
      en: 'Scan each Game Ball with the Color Sensor and route it to its matching Color Pad.',
      vi: 'Quét màu từng Bóng thi đấu bằng Cảm biến Màu và đưa về đúng Ô màu tương ứng.',
    },
    brief: {
      en: 'Three Game Balls sit along the top row (y = 275 at x = 135, 205, 275), while the target Color Pads sit along the bottom row (Yellow 135, Red 205, Blue 275). Travel along the clear center lane (y = 180), scan each ball with color.read(), and deliver it to its matching pad using intake.reverse().',
      vi: 'Ba Bóng thi đấu đặt ở hàng trên (y = 275 tại x = 135, 205, 275), còn các Ô màu đích nằm ở hàng dưới (Vàng 135, Đỏ 205, Xanh 275). Di chuyển trên trục giữa thông thoáng (y = 180), quét màu bằng color.read() rồi đưa từng bóng về đúng ô bằng intake.reverse().',
    },
    hint: {
      en: 'Drive to each ball, check color.read(), scoop it with intake.on(), move to the matching color pad, and drop it with intake.reverse().',
      vi: 'Tiến tới từng bóng, đọc màu bằng color.read(), hút bằng intake.on(), tới ô cùng màu rồi thả bằng intake.reverse().',
    },
    featuredParts: ['color', 'roller_intake', 'mecanum'],
    requirements: {
      drivetrain: ['mecanum'],
      frontTool: 'roller_intake',
      sensors: ['color'],
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'mecanum',
      frontTool: 'roller_intake',
      topTool: 'none',
      sensors: { distance: false, color: true, lineFollower: false, gps: false },
    },
    layout: makeLayout(0.75, 1.8, 0, [
      el('m09_ball_red', 'game_ball', 1.35, 2.75, { color: 'red' }),
      el('m09_ball_blue', 'game_ball', 2.05, 2.75, { color: 'blue' }),
      el('m09_ball_yellow', 'game_ball', 2.75, 2.75, { color: 'yellow' }),
      // Shuffled target pads along bottom row so color branching routes cleanly via center lane
      el('m09_pad_yellow', 'color_pad', 1.35, 0.85, { color: 'yellow' }),
      el('m09_pad_red', 'color_pad', 2.05, 0.85, { color: 'red' }),
      el('m09_pad_blue', 'color_pad', 2.75, 0.85, { color: 'blue' }),
    ]),
    objectives: [
      {
        id: 'm09_red_match',
        label: {
          en: 'Red Ball on Red Pad',
          vi: 'Bóng Đỏ trên Ô Đỏ',
        },
        condition: {
          kind: 'objects_in_pad',
          padId: 'm09_pad_red',
          objectKind: 'ball',
          color: 'red',
          minCount: 1,
        },
      },
      {
        id: 'm09_blue_match',
        label: {
          en: 'Blue Ball on Blue Pad',
          vi: 'Bóng Xanh Dương trên Ô Xanh Dương',
        },
        condition: {
          kind: 'objects_in_pad',
          padId: 'm09_pad_blue',
          objectKind: 'ball',
          color: 'blue',
          minCount: 1,
        },
      },
      {
        id: 'm09_yellow_match',
        label: {
          en: 'Yellow Ball on Yellow Pad',
          vi: 'Bóng Vàng trên Ô Vàng',
        },
        condition: {
          kind: 'objects_in_pad',
          padId: 'm09_pad_yellow',
          objectKind: 'ball',
          color: 'yellow',
          minCount: 1,
        },
      },
    ],
    starterCode: {
      en: [
        '# M09: Scan each ball along the top row (y = 275) and sort to bottom pads (y = 85)',
        'wheels.drive(70)',
        'wait(0.75)',
        'wheels.drive(0)',
        'wheels.turn(90)',
        'wheels.drive(50)',
        'while not color.has_object():',
        '    wait(0.05)',
        'wheels.drive(0)',
        'c = color.read()',
        'print("Scanned:", c)',
        '# TODO: intake ball, back up, strafe to matching pad X (Yellow=135, Red=205, Blue=275), turn -180, intake.reverse()',
      ].join('\n'),
      vi: [
        '# M09: Quét từng bóng ở hàng trên (y = 275) và phân loại về ô hàng dưới (y = 85)',
        'wheels.drive(70)',
        'wait(0.75)',
        'wheels.drive(0)',
        'wheels.turn(90)',
        'wheels.drive(50)',
        'while not color.has_object():',
        '    wait(0.05)',
        'wheels.drive(0)',
        'c = color.read()',
        'print("Mau quet:", c)',
        '# TODO: hút bóng, lùi lại, trượt sang X của ô màu (Vàng=135, Đỏ=205, Xanh=275), quay -180, intake.reverse()',
      ].join('\n'),
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // M10 — Grand Robotics Finale (Advanced Capstone)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'm10',
    code: 'M10',
    difficulty: 'advanced',
    title: {
      en: 'Grand Robotics Finale',
      vi: 'Thử Thách Tổng Hợp Chung Kết',
    },
    summary: {
      en: 'Combine Mecanum strafing, Color sensing, Servo Claw, and Linear Slide Lift to score both elevated goals and park.',
      vi: 'Phối hợp Mecanum, Cảm biến Màu, Kẹp Servo và Thang nâng để ghi điểm cả hai Đài cao và về bãi đỗ.',
    },
    brief: {
      en: 'Combine GPS positioning and Color sensing around the central wall barrier: scan and grab the Red Cube (y = 255) and score it onto the Red L1 Goal (y = 95), score the Blue Cube (y = 105) onto the Blue L2 Goal (y = 265), then park on the center Yellow Pad (290, 180).',
      vi: 'Kết hợp định vị GPS và Cảm biến Màu vượt qua tường chắn giữa sân: kẹp Khối Đỏ (y = 255) đặt lên Đài Đỏ tầng 1 (y = 95), đưa Khối Xanh (y = 105) lên Đài Xanh tầng 2 (y = 265), rồi đỗ trên Ô Vàng (290, 180).',
    },
    hint: {
      en: 'Use wheels.strafe() and gps.x()/gps.y() to go around the wall, grab each cube with claw.grab(), check color.read(), raise lift.set_level(), and place it on its matching goal.',
      vi: 'Dùng wheels.strafe() và gps.x()/gps.y() đi vòng qua tường, gắp khối bằng claw.grab(), đọc color.read(), nâng lift.set_level() rồi đặt vào đúng đài màu.',
    },
    featuredParts: ['mecanum', 'servo_claw', 'linear_slide_lift', 'color', 'gps'],
    requirements: {
      drivetrain: ['mecanum'],
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
      sensors: ['color', 'gps'],
    },
    recommendedConfig: {
      chassis: 'scout',
      drivetrain: 'mecanum',
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
      sensors: { distance: false, color: true, lineFollower: false, gps: true },
    },
    layout: makeLayout(0.75, 1.8, 0, [
      el('m10_cube_red', 'game_cube', 1.38, 2.55, { color: 'red' }),
      el('m10_cube_blue', 'game_cube', 1.38, 1.05, { color: 'blue' }),
      el('m10_wall_center', 'wall', 1.95, 1.8, { rotationRad: Math.PI / 2 }),
      el('m10_curb_top', 'low_barrier', 1.95, 3.28, { rotationRad: Math.PI / 2 }),
      el('m10_curb_bot', 'low_barrier', 1.95, 0.32, { rotationRad: Math.PI / 2 }),
      el('m10_goal_blue', 'elevated_goal', 2.9, 2.65, { tier: 2, color: 'blue' }),
      el('m10_goal_red', 'elevated_goal', 2.9, 0.95, { tier: 1, color: 'red' }),
      el('m10_pad_finish', 'color_pad', 2.9, 1.8, { color: 'yellow' }),
    ]),
    objectives: [
      {
        id: 'm10_score_red',
        label: {
          en: 'Red Cube on Red L1 Goal',
          vi: 'Khối Đỏ lên Đài Đỏ tầng 1',
        },
        condition: {
          kind: 'objects_in_goal',
          goalId: 'm10_goal_red',
          color: 'red',
          minCount: 1,
        },
      },
      {
        id: 'm10_score_blue',
        label: {
          en: 'Blue Cube on Blue L2 Goal',
          vi: 'Khối Xanh lên Đài Xanh tầng 2',
        },
        condition: {
          kind: 'objects_in_goal',
          goalId: 'm10_goal_blue',
          color: 'blue',
          minCount: 1,
        },
      },
      {
        id: 'm10_park_yellow',
        label: {
          en: 'Park on Yellow Pad',
          vi: 'Đỗ vào Ô Vàng',
        },
        condition: { kind: 'robot_in_pad', padId: 'm10_pad_finish', requireStopped: true },
      },
    ],
    starterCode: {
      en: [
        '# M10: Capstone — Use GPS + Color + Claw + Lift + Mecanum!',
        'wheels.strafe(-80)',
        'while gps.y() < 252:',
        '    wait(0.05)',
        'wheels.strafe(0)',
        'wheels.drive(60)',
        'while not color.has_object():',
        '    wait(0.05)',
        'wheels.drive(0)',
        'print("Cube color:", color.read())',
        '# TODO: claw.grab(), clear center wall (gps.x() < 230), lift, score, repeat & park on Yellow',
      ].join('\n'),
      vi: [
        '# M10: Chung kết — Phối hợp GPS + Màu + Kẹp + Thang nâng + Mecanum!',
        'wheels.strafe(-80)',
        'while gps.y() < 252:',
        '    wait(0.05)',
        'wheels.strafe(0)',
        'wheels.drive(60)',
        'while not color.has_object():',
        '    wait(0.05)',
        'wheels.drive(0)',
        'print("Mau khoi:", color.read())',
        '# TODO: claw.grab(), vượt tường giữa (gps.x() < 230), nâng thang ghi 2 khối rồi đỗ vào Ô Vàng',
      ].join('\n'),
    },
  },
];

export function getMissionById(id: string): MissionDefinition {
  return MISSION_CATALOG.find((m) => m.id === id) ?? MISSION_CATALOG[0];
}
