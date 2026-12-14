import {
  PART_CATALOG,
  SENSOR_IDS,
  type PartId,
  type PartSlot,
  type RobotConfig,
} from '../engine';
import { getTranslations, type Locale } from '../i18n';

export type CommandReturnBadge = 'num' | 'bool' | 'str';

export interface SampleCommand {
  readonly id: string;
  readonly label: string;
  readonly snippet: string;
  readonly description: string;
  readonly paramHint?: string;
  readonly returns?: CommandReturnBadge;
}

export interface CommandGroup {
  readonly id: string;
  readonly partId: PartId | 'core';
  readonly slot: PartSlot | 'core';
  readonly title: string;
  readonly subtitle: string;
  readonly color: string;
  readonly passiveNote?: string;
  readonly commands: readonly SampleCommand[];
}

const SLOT_HEX: Readonly<Record<PartSlot | 'core', string>> = {
  chassis: '#0F766E',
  drivetrain: '#2563EB',
  manipulator: '#EA580C',
  sensor: '#7C3AED',
  core: '#D97706',
};

type LocalizedPair = { readonly en: string; readonly vi: string };

function pick(locale: Locale, pair: LocalizedPair): string {
  return locale === 'vi' ? pair.vi : pair.en;
}

export function getCommandGroupsForRobot(config: RobotConfig, locale: Locale): CommandGroup[] {
  const t = getTranslations(locale);
  const groups: CommandGroup[] = [];

  // 1. Drivetrain Group
  const drivePart = PART_CATALOG[config.drivetrain];
  const driveCommands: SampleCommand[] = [
    {
      id: 'wheels.drive',
      label: 'wheels.drive(speed)',
      snippet: 'wheels.drive(80)\nwait(1.0)\nwheels.drive(0)',
      paramHint: pick(locale, { en: '% power (-100 to 100)', vi: '% công suất (-100 đến 100)' }),
      description: pick(locale, {
        en: 'Drive at % motor power continuously (follow with wait() to set duration).',
        vi: 'Chạy liên tục theo % công suất (dùng kèm wait() để giữ thời gian chạy).',
      }),
    },
    {
      id: 'wheels.stop',
      label: 'wheels.drive(0)',
      snippet: 'wheels.drive(0)',
      paramHint: pick(locale, { en: '0 = brake', vi: '0 = phanh dừng' }),
      description: pick(locale, {
        en: 'Stop the drive motors smoothly.',
        vi: 'Dừng động cơ di chuyển.',
      }),
    },
    {
      id: 'wheels.turn',
      label: 'wheels.turn(degrees)',
      snippet: 'wheels.turn(90)',
      paramHint: pick(locale, { en: '+ left, - right', vi: '+ trái, - phải' }),
      description: pick(locale, {
        en: 'Rotate robot in place by degrees.',
        vi: 'Xoay robot tại chỗ theo góc độ.',
      }),
    },
  ];

  if (drivePart.holonomic) {
    driveCommands.push({
      id: 'wheels.strafe',
      label: 'wheels.strafe(speed)',
      snippet: 'wheels.strafe(60)\nwait(1.0)\nwheels.strafe(0)',
      paramHint: pick(locale, { en: '-100 left, +100 right', vi: '-100 trái, +100 phải' }),
      description: pick(locale, {
        en: 'Slide sideways without turning (Mecanum only).',
        vi: 'Trượt ngang không cần xoay đầu (chỉ Mecanum).',
      }),
    });
  }

  groups.push({
    id: `part:${config.drivetrain}`,
    partId: config.drivetrain,
    slot: 'drivetrain',
    title: t.engine.parts[config.drivetrain],
    subtitle: t.cad.slots.drivetrain,
    color: SLOT_HEX.drivetrain,
    commands: driveCommands,
  });

  // 2. Front Manipulator Group (if mounted)
  if (config.frontTool !== 'none') {
    const frontId = config.frontTool;
    let commands: SampleCommand[] = [];
    let passiveNote: string | undefined;

    switch (frontId) {
      case 'roller_intake': {
        const intakeCommands: SampleCommand[] = [
          {
            id: 'intake.on',
            label: 'intake.on()',
            snippet: 'intake.on()',
            description: pick(locale, {
              en: 'Spin front rollers to collect balls (up to 2).',
              vi: 'Bật trục cuộn để hút tối đa 2 bóng vào khoang.',
            }),
          },
          {
            id: 'intake.off',
            label: 'intake.off()',
            snippet: 'intake.off()',
            description: pick(locale, {
              en: 'Stop the intake roller motor.',
              vi: 'Tắt động cơ trục cuộn hút bóng.',
            }),
          },
        ];
        if (config.topTool !== 'catapult_launcher') {
          intakeCommands.push({
            id: 'intake.reverse',
            label: 'intake.reverse()',
            snippet: 'intake.reverse()',
            description: pick(locale, {
              en: 'Eject all collected balls out the front.',
              vi: 'Đẩy toàn bộ bóng trong khoang ra phía trước.',
            }),
          });
        }
        intakeCommands.push({
          id: 'intake.count',
          label: 'intake.count()',
          snippet: 'count = intake.count()',
          returns: 'num',
          description: pick(locale, {
            en: 'Number of balls currently stored inside (max 2).',
            vi: 'Số lượng bóng đang chứa trong khoang (tối đa 2).',
          }),
        });
        commands = intakeCommands;
        break;
      }

      case 'servo_claw':
        commands = [
          {
            id: 'claw.grab',
            label: 'claw.grab()',
            snippet: 'claw.grab()',
            returns: 'bool',
            description: pick(locale, {
              en: 'Close gripper fingers on a Game Cube or Game Ball.',
              vi: 'Đóng kẹp Servo để gắp Khối màu hoặc Bóng thi đấu.',
            }),
          },
          {
            id: 'claw.release',
            label: 'claw.release()',
            snippet: 'claw.release()',
            description: pick(locale, {
              en: 'Open fingers and drop the held piece.',
              vi: 'Mở kẹp để thả vật đang giữ.',
            }),
          },
          {
            id: 'claw.is_holding',
            label: 'claw.is_holding()',
            snippet: 'holding = claw.is_holding()',
            returns: 'bool',
            description: pick(locale, {
              en: 'True while the claw holds an object.',
              vi: 'Trả về True khi kẹp đang giữ vật.',
            }),
          },
        ];
        break;

      case 'magnetic_picker':
        commands = [
          {
            id: 'magnet.down',
            label: 'magnet.down()',
            snippet: 'magnet.down()',
            description: pick(locale, {
              en: 'Lower the crane rod down to cube height.',
              vi: 'Hạ trục nam châm xuống sát khối kim loại.',
            }),
          },
          {
            id: 'magnet.on',
            label: 'magnet.on()',
            snippet: 'magnet.on()',
            returns: 'bool',
            description: pick(locale, {
              en: 'Energize electromagnet to snap metal cube.',
              vi: 'Bật nam châm điện để hút khối kim loại.',
            }),
          },
          {
            id: 'magnet.up',
            label: 'magnet.up()',
            snippet: 'magnet.up()',
            description: pick(locale, {
              en: 'Raise the rod while holding the metal cube.',
              vi: 'Nâng trục nam châm lên mang theo khối.',
            }),
          },
          {
            id: 'magnet.off',
            label: 'magnet.off()',
            snippet: 'magnet.off()',
            description: pick(locale, {
              en: 'Turn off magnet to release held cube.',
              vi: 'Tắt nam châm để thả khối kim loại.',
            }),
          },
          {
            id: 'magnet.is_holding',
            label: 'magnet.is_holding()',
            snippet: 'holding = magnet.is_holding()',
            returns: 'bool',
            description: pick(locale, {
              en: 'True when a metal cube is attached.',
              vi: 'Trả về True khi đang giữ khối kim loại.',
            }),
          },
        ];
        break;

      case 'pusher_plow':
        passiveNote = pick(locale, {
          en: 'Passive hardware — herds balls and pushes heavy crates on contact with zero code.',
          vi: 'Cơ cấu thụ động — tự động gom bóng và ủi thùng nặng khi chạm mà không cần lệnh.',
        });
        break;
    }

    groups.push({
      id: `part:${frontId}`,
      partId: frontId,
      slot: 'manipulator',
      title: t.engine.parts[frontId],
      subtitle: t.cad.frontSlotLabel,
      color: SLOT_HEX.manipulator,
      passiveNote,
      commands,
    });
  }

  // 3. Top / Outtake Manipulator Group (if mounted)
  if (config.topTool !== 'none') {
    const topId = config.topTool;
    const commands: SampleCommand[] =
      topId === 'catapult_launcher'
        ? [
            {
              id: 'catapult.launch',
              label: 'catapult.launch()',
              snippet: 'catapult.launch()',
              returns: 'bool',
              description: pick(locale, {
                en: 'Lob up to 2 collected balls over barriers.',
                vi: 'Phóng tối đa 2 bóng đã hút qua rào chắn.',
              }),
            },
            {
              id: 'catapult.is_ready',
              label: 'catapult.is_ready()',
              snippet: 'ready = catapult.is_ready()',
              returns: 'bool',
              description: pick(locale, {
                en: 'True after the 0.6s spring reload finishes.',
                vi: 'Trả về True khi máy bắn nạp xong (0.6s).',
              }),
            },
          ]
        : [
            {
              id: 'lift.set_level',
              label: 'lift.set_level(level)',
              snippet: 'lift.set_level(1)',
              paramHint: pick(locale, { en: '0 (ground), 1, or 2', vi: '0 (sàn), 1, hoặc 2' }),
              description: pick(locale, {
                en: 'Raise or lower the linear slide to target tier.',
                vi: 'Nâng hoặc hạ thang trượt đến tầng mục tiêu.',
              }),
            },
            {
              id: 'lift.height',
              label: 'lift.height()',
              snippet: 'h = lift.height()',
              returns: 'num',
              description: pick(locale, {
                en: 'Current slide height in cm (0, 15, or 30).',
                vi: 'Độ cao hiện tại tính bằng cm (0, 15, 30).',
              }),
            },
          ];

    groups.push({
      id: `part:${topId}`,
      partId: topId,
      slot: 'manipulator',
      title: t.engine.parts[topId],
      subtitle: t.cad.topSlotLabel,
      color: SLOT_HEX.manipulator,
      commands,
    });
  }

  // 4. Enabled Sensor Groups
  for (const sensorId of SENSOR_IDS) {
    if (!config.sensors[sensorId]) continue;
    let commands: SampleCommand[] = [];

    switch (sensorId) {
      case 'distance':
        commands = [
          {
            id: 'sensor.distance',
            label: 'sensor.distance()',
            snippet: 'dist = sensor.distance()',
            returns: 'num',
            description: pick(locale, {
              en: 'Forward laser distance in cm (0–400).',
              vi: 'Khoảng cách tia laser phía trước theo cm (0–400).',
            }),
          },
          {
            id: 'sensor.distance.loop',
            label: 'while sensor.distance() > 35:',
            snippet: 'while sensor.distance() > 35:\n    wait(0.05)',
            description: pick(locale, {
              en: 'Keep driving until 35 cm from an obstacle.',
              vi: 'Chờ tới khi cách vật cản 35 cm rồi mới chạy tiếp.',
            }),
          },
        ];
        break;

      case 'color':
        commands = [
          {
            id: 'color.read',
            label: 'color.read()',
            snippet: 'c = color.read()',
            returns: 'str',
            description: pick(locale, {
              en: 'Returns "red", "blue", "yellow", or "none".',
              vi: 'Trả về "red", "blue", "yellow", hoặc "none".',
            }),
          },
          {
            id: 'color.has_object',
            label: 'color.has_object()',
            snippet: 'found = color.has_object()',
            returns: 'bool',
            description: pick(locale, {
              en: 'True when an object is right in front of sensor.',
              vi: 'Trả về True khi có vật ở sát trước cảm biến.',
            }),
          },
        ];
        break;

      case 'lineFollower':
        commands = [
          {
            id: 'line.on_line',
            label: 'line.on_line()',
            snippet: 'on_line = line.on_line()',
            returns: 'bool',
            description: pick(locale, {
              en: 'True when any IR channel sees a black floor line.',
              vi: 'Trả về True khi mắt đọc thấy vạch đen trên sàn.',
            }),
          },
          {
            id: 'line.offset',
            label: 'line.offset()',
            snippet: 'err = line.offset()',
            returns: 'num',
            description: pick(locale, {
              en: 'Line offset from -1.0 (left) to +1.0 (right).',
              vi: 'Độ lệch vạch từ -1.0 (trái) đến +1.0 (phải).',
            }),
          },
        ];
        break;

      case 'gps':
        commands = [
          {
            id: 'gps.x',
            label: 'gps.x()',
            snippet: 'x = gps.x()',
            returns: 'num',
            description: pick(locale, {
              en: 'Robot X coordinate in cm (0–360).',
              vi: 'Tọa độ X của robot theo cm (0–360).',
            }),
          },
          {
            id: 'gps.y',
            label: 'gps.y()',
            snippet: 'y = gps.y()',
            returns: 'num',
            description: pick(locale, {
              en: 'Robot Y coordinate in cm (0–360).',
              vi: 'Tọa độ Y của robot theo cm (0–360).',
            }),
          },
          {
            id: 'gps.angle',
            label: 'gps.angle()',
            snippet: 'heading = gps.angle()',
            returns: 'num',
            description: pick(locale, {
              en: 'Robot heading angle in degrees (0–360).',
              vi: 'Góc hướng hiện tại của robot (0–360 độ).',
            }),
          },
        ];
        break;
    }

    groups.push({
      id: `part:${sensorId}`,
      partId: sensorId,
      slot: 'sensor',
      title: t.engine.parts[sensorId],
      subtitle: t.cad.slots.sensor,
      color: SLOT_HEX.sensor,
      commands,
    });
  }

  // 5. Core Control & Logic Group
  groups.push({
    id: 'core:logic',
    partId: 'core',
    slot: 'core',
    title: pick(locale, { en: 'Control & Logic', vi: 'Điều khiển & Logic' }),
    subtitle: pick(locale, { en: 'Core Python', vi: 'Python cơ bản' }),
    color: SLOT_HEX.core,
    commands: [
      {
        id: 'builtin.wait',
        label: 'wait(seconds)',
        snippet: 'wait(1.0)',
        paramHint: pick(locale, { en: 'duration in sec', vi: 'thời gian (giây)' }),
        description: pick(locale, {
          en: 'Pause script execution while motors keep running.',
          vi: 'Chờ theo giây trong khi động cơ vẫn chạy.',
        }),
      },
      {
        id: 'builtin.print',
        label: 'print(value)',
        snippet: 'print("Ready")',
        description: pick(locale, {
          en: 'Write text or sensor values to the Console tab.',
          vi: 'In chữ hoặc giá trị cảm biến ra tab Console.',
        }),
      },
      {
        id: 'logic.for_square',
        label: 'for i in range(4):',
        snippet: 'for i in range(4):\n    wheels.drive(70)\n    wait(0.6)\n    wheels.drive(0)\n    wheels.turn(90)',
        description: pick(locale, {
          en: 'Repeat a block N times (drives a square path).',
          vi: 'Lặp lại khối lệnh N lần (chạy hình vuông).',
        }),
      },
    ],
  });

  return groups;
}

export function generateStarterCode(config: RobotConfig, locale: Locale): string {
  const lines: string[] = [];

  // 1. Tool mounted (tool-only minimal sample so learners focus on the mechanism without sensor clutter)
  if (config.frontTool !== 'none' || config.topTool !== 'none') {
    if (config.frontTool === 'roller_intake' && config.topTool === 'catapult_launcher') {
      lines.push(
        locale === 'vi'
          ? '# Hút bóng và bắn bằng Máy bắn'
          : '# Collect balls and launch with Catapult',
        'intake.on()',
        'wheels.drive(75)',
        'wait(1.2)',
        'wheels.drive(0)',
        'intake.off()',
        'catapult.launch()'
      );
      return lines.join('\n');
    }

    if (config.frontTool === 'roller_intake') {
      lines.push(
        locale === 'vi'
          ? '# Bật cuộn hút để thu bóng'
          : '# Spin intake rollers to collect balls',
        'intake.on()',
        'wheels.drive(70)',
        'wait(1.0)',
        'wheels.drive(0)',
        'intake.off()',
        'print("Balls:", intake.count())'
      );
      return lines.join('\n');
    }

    if (config.frontTool === 'servo_claw' && config.topTool === 'linear_slide_lift') {
      lines.push(
        locale === 'vi'
          ? '# Kẹp vật, nâng thang, tiến tới và thả vào đài'
          : '# Grab a piece, raise lift, drive forward, and release',
        'wheels.drive(65)',
        'wait(0.8)',
        'wheels.drive(0)',
        'claw.grab()',
        'lift.set_level(2)',
        'wheels.drive(50)',
        'wait(0.4)',
        'wheels.drive(0)',
        'claw.release()'
      );
      return lines.join('\n');
    }

    if (config.frontTool === 'servo_claw') {
      lines.push(
        locale === 'vi'
          ? '# Chạy tới gắp vật bằng Kẹp Servo rồi nhả ra'
          : '# Drive, grab with Servo Claw, move, and release',
        'wheels.drive(65)',
        'wait(0.8)',
        'wheels.drive(0)',
        'claw.grab()',
        'wheels.drive(50)',
        'wait(0.6)',
        'wheels.drive(0)',
        'claw.release()'
      );
      return lines.join('\n');
    }

    if (config.frontTool === 'magnetic_picker' && config.topTool === 'linear_slide_lift') {
      lines.push(
        locale === 'vi'
          ? '# Hút khối kim loại, nâng thang, tiến tới và thả'
          : '# Pick up a metal cube, lift, drive forward, and drop',
        'wheels.drive(65)',
        'wait(0.8)',
        'wheels.drive(0)',
        'magnet.down()',
        'magnet.on()',
        'magnet.up()',
        'lift.set_level(2)',
        'wheels.drive(50)',
        'wait(0.4)',
        'wheels.drive(0)',
        'magnet.off()'
      );
      return lines.join('\n');
    }

    if (config.frontTool === 'magnetic_picker') {
      lines.push(
        locale === 'vi'
          ? '# Hạ nam châm hút khối kim loại rồi nhả'
          : '# Lower magnet to pick up a metal cube and release',
        'wheels.drive(65)',
        'wait(0.8)',
        'wheels.drive(0)',
        'magnet.down()',
        'magnet.on()',
        'magnet.up()',
        'magnet.off()'
      );
      return lines.join('\n');
    }

    if (config.frontTool === 'pusher_plow') {
      lines.push(
        locale === 'vi'
          ? '# Ủi gom vật phía trước và xoay hướng'
          : '# Push items forward with Plow and turn',
        'wheels.drive(75)',
        'wait(1.2)',
        'wheels.drive(0)',
        'wheels.turn(45)',
        'wheels.drive(75)',
        'wait(0.8)',
        'wheels.drive(0)'
      );
      return lines.join('\n');
    }
  }

  // 2. No tool mounted — sensor-only minimal sample
  if (config.sensors.distance) {
    lines.push(
      locale === 'vi'
        ? '# Chạy tới khi cách vật cản 40 cm'
        : '# Drive forward until 40 cm from an obstacle',
      'wheels.drive(75)',
      'while sensor.distance() > 40:',
      '    wait(0.05)',
      'wheels.drive(0)',
      'print("Distance:", sensor.distance())'
    );
    return lines.join('\n');
  }

  if (config.sensors.lineFollower) {
    lines.push(
      locale === 'vi'
        ? '# Dò vạch đen trên sàn bằng cảm biến hồng ngoại'
        : '# Check the 3-channel line follower while driving',
      'wheels.drive(60)',
      'for i in range(10):',
      '    if line.on_line():',
      '        print("Offset:", line.offset())',
      '    wait(0.1)',
      'wheels.drive(0)'
    );
    return lines.join('\n');
  }

  if (config.sensors.color) {
    lines.push(
      locale === 'vi'
        ? '# Quét màu vật thể hoặc ô màu phía trước'
        : '# Scan the color of an object or pad ahead',
      'wheels.drive(65)',
      'wait(0.8)',
      'wheels.drive(0)',
      'print("Color:", color.read())'
    );
    return lines.join('\n');
  }

  if (config.sensors.gps) {
    lines.push(
      locale === 'vi'
        ? '# Đọc tọa độ X, Y và góc hướng bằng GPS'
        : '# Drive and print GPS field coordinates',
      'wheels.drive(75)',
      'wait(0.8)',
      'wheels.drive(0)',
      'print("GPS:", gps.x(), gps.y(), gps.angle())'
    );
    return lines.join('\n');
  }

  // 3. Pure drivetrain starter routine
  if (config.drivetrain === 'mecanum') {
    lines.push(
      locale === 'vi'
        ? '# Di chuyển thẳng và trượt ngang Mecanum'
        : '# Drive forward and strafe sideways with Mecanum',
      'wheels.drive(75)',
      'wait(0.8)',
      'wheels.drive(0)',
      'wheels.strafe(75)',
      'wait(0.8)',
      'wheels.strafe(0)'
    );
    return lines.join('\n');
  }

  lines.push(
    locale === 'vi'
      ? '# Di chuyển cơ bản trong Sandbox'
      : '# Basic drive routine in Sandbox',
    'wheels.drive(80)',
    'wait(1.0)',
    'wheels.drive(0)',
    'wheels.turn(90)',
    'wheels.drive(80)',
    'wait(0.8)',
    'wheels.drive(0)'
  );
  return lines.join('\n');
}
