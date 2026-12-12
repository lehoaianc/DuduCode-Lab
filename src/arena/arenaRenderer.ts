import {
  PART_CATALOG,
  type ArenaObject,
  type FloorLinePath,
  type GhostWaypoint,
  type GoalZone,
  type Obstacle,
  type ProjectileSnapshot,
  type RobotConfig,
  type RobotSnapshot,
  type SensorColor,
  type SensorReadingsSnapshot,
} from '../engine';
import {
  FIELD_ELEMENT_CATALOG,
  FIELD_TILE_M,
  type ElementColor,
  type FieldElement,
  type FieldElementType,
  type FieldLayout,
} from './fieldTypes';

export interface ArenaTransform {
  readonly sizePx: number;
  readonly marginPx: number;
  readonly fieldPx: number;
  readonly scale: number;
  readonly widthM: number;
  readonly heightM: number;
}

export interface ArenaRenderState {
  readonly layout: FieldLayout;
  readonly robotConfig: RobotConfig;
  readonly robotSnapshot: RobotSnapshot;
  readonly sensorReadings: SensorReadingsSnapshot;
  readonly objects: readonly ArenaObject[];
  readonly projectiles: readonly ProjectileSnapshot[];
  readonly ghostTrail: readonly GhostWaypoint[];
  readonly goalScores: Readonly<Record<string, number>>;
  readonly showTrail: boolean;
  readonly isEditable: boolean;
  readonly selectedElementId: string | null;
  readonly robotSelected: boolean;
  readonly hoverGhost: {
    readonly type: FieldElementType;
    readonly x: number;
    readonly y: number;
    readonly rotationRad: number;
    readonly color: ElementColor;
    readonly tier: 1 | 2;
  } | null;
  readonly animTimeSec: number;
}

const PIECE_COLORS: Readonly<Record<Exclude<SensorColor, 'none'>, { fill: string; stroke: string; light: string }>> = {
  red: { fill: '#EF4444', stroke: '#991B1B', light: '#FCA5A5' },
  blue: { fill: '#2563EB', stroke: '#1E3A8A', light: '#93C5FD' },
  yellow: { fill: '#F59E0B', stroke: '#92400E', light: '#FDE68A' },
  black: { fill: '#18181B', stroke: '#09090B', light: '#52525B' },
};

export function computeArenaTransform(
  sizePx: number,
  widthM: number,
  heightM: number
): ArenaTransform {
  const marginPx = Math.max(22, Math.round(sizePx * 0.055));
  const fieldPx = Math.max(40, sizePx - marginPx * 2);
  const scale = fieldPx / Math.max(widthM, heightM);
  return {
    sizePx,
    marginPx,
    fieldPx,
    scale,
    widthM,
    heightM,
  };
}

export function worldToCanvas(
  tx: ArenaTransform,
  wx: number,
  wy: number
): { x: number; y: number } {
  return {
    x: tx.marginPx + wx * tx.scale,
    y: tx.marginPx + (tx.heightM - wy) * tx.scale,
  };
}

export function canvasToWorld(
  tx: ArenaTransform,
  px: number,
  py: number
): { x: number; y: number } {
  return {
    x: (px - tx.marginPx) / tx.scale,
    y: tx.heightM - (py - tx.marginPx) / tx.scale,
  };
}

export function getRobotRotateHandleWorldPos(
  robotX: number,
  robotY: number,
  headingRad: number,
  config: RobotConfig
): { x: number; y: number } {
  const hitbox = PART_CATALOG[config.chassis].hitbox;
  const dist = Math.max(hitbox.widthM, hitbox.lengthM) / 2 + 0.16;
  return {
    x: robotX + Math.cos(headingRad) * dist,
    y: robotY + Math.sin(headingRad) * dist,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderArenaFrame(
  ctx: CanvasRenderingContext2D,
  sizePx: number,
  state: ArenaRenderState
): ArenaTransform {
  const { layout, robotConfig, robotSnapshot, sensorReadings, objects, projectiles, ghostTrail } = state;
  const tx = computeArenaTransform(sizePx, layout.widthM, layout.heightM);
  const { marginPx, fieldPx, scale } = tx;

  ctx.clearRect(0, 0, sizePx, sizePx);

  // 1. Surrounding studio bezel & perimeter extrusion frame (harmonized with 3D CAD lab)
  ctx.fillStyle = '#25313E';
  ctx.fillRect(0, 0, sizePx, sizePx);

  // Teal accent strip along outer perimeter
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = Math.max(2, marginPx * 0.14);
  ctx.strokeRect(
    marginPx - ctx.lineWidth * 0.9,
    marginPx - ctx.lineWidth * 0.9,
    fieldPx + ctx.lineWidth * 1.8,
    fieldPx + ctx.lineWidth * 1.8
  );

  // Corner aluminum gussets
  const gusset = Math.max(10, marginPx * 0.65);
  ctx.fillStyle = '#94A3B8';
  for (const [gx, gy] of [
    [marginPx - 5, marginPx - 5],
    [marginPx + fieldPx + 5 - gusset, marginPx - 5],
    [marginPx - 5, marginPx + fieldPx + 5 - gusset],
    [marginPx + fieldPx + 5 - gusset, marginPx + fieldPx + 5 - gusset],
  ]) {
    ctx.fillRect(gx, gy, gusset, gusset);
  }

  // Ruler coordinate ticks (0..366 cm)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.max(11, Math.round(sizePx * 0.022))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 6; i++) {
    const cm = Math.round(i * FIELD_TILE_M * 100);
    const pos = marginPx + i * FIELD_TILE_M * scale;
    ctx.fillText(`${cm}`, pos, marginPx * 0.45);
    const yPos = marginPx + (layout.heightM - i * FIELD_TILE_M) * scale;
    ctx.fillText(`${cm}`, marginPx * 0.48, yPos);
  }

  // Clip interior field
  ctx.save();
  ctx.beginPath();
  ctx.rect(marginPx, marginPx, fieldPx, fieldPx);
  ctx.clip();

  // 2. Standard 6x6 Competition EVA Foam Tiles
  const cols = Math.round(layout.widthM / FIELD_TILE_M);
  const rows = Math.round(layout.heightM / FIELD_TILE_M);
  const tilePx = FIELD_TILE_M * scale;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAlt = (r + c) % 2 === 0;
      ctx.fillStyle = isAlt ? '#CFD8E0' : '#C4CFD9';
      ctx.fillRect(marginPx + c * tilePx, marginPx + r * tilePx, tilePx + 0.5, tilePx + 0.5);
    }
  }

  // Tile seam grid lines
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.34)';
  ctx.lineWidth = 1;
  for (let i = 1; i < cols; i++) {
    const x = marginPx + i * tilePx;
    ctx.beginPath();
    ctx.moveTo(x, marginPx);
    ctx.lineTo(x, marginPx + fieldPx);
    ctx.stroke();
  }
  for (let i = 1; i < rows; i++) {
    const y = marginPx + i * tilePx;
    ctx.beginPath();
    ctx.moveTo(marginPx, y);
    ctx.lineTo(marginPx + fieldPx, y);
    ctx.stroke();
  }

  // Faint sub-tile snap grid dots (when editing)
  if (state.isEditable) {
    ctx.fillStyle = 'rgba(15, 118, 110, 0.16)';
    for (let r = 0; r < rows * 2; r++) {
      for (let c = 0; c < cols * 2; c++) {
        const dotX = marginPx + (c + 0.5) * (tilePx / 2);
        const dotY = marginPx + (r + 0.5) * (tilePx / 2);
        ctx.fillRect(dotX - 1, dotY - 1, 2, 2);
      }
    }
  }

  // Center competition crosshair
  const center = worldToCanvas(tx, layout.widthM / 2, layout.heightM / 2);
  ctx.strokeStyle = 'rgba(15, 118, 110, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(center.x - 14, center.y);
  ctx.lineTo(center.x + 14, center.y);
  ctx.moveTo(center.x, center.y - 14);
  ctx.lineTo(center.x, center.y + 14);
  ctx.stroke();

  // Start pose marker pad
  const startPt = worldToCanvas(tx, layout.startPose.position.x, layout.startPose.position.y);
  ctx.save();
  ctx.translate(startPt.x, startPt.y);
  ctx.rotate(-layout.startPose.headingRad);
  ctx.strokeStyle = 'rgba(15, 118, 110, 0.35)';
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 0.2 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 3. Floor Zones (slip zones, color pads, black lines)
  for (const el of layout.elements) {
    if (el.type === 'slip_zone') {
      drawSlipZone(ctx, tx, el.x, el.y, el.widthM, el.heightM);
    } else if (el.type === 'color_pad') {
      drawColorPad(ctx, tx, el.x, el.y, el.widthM, el.heightM, el.color);
    }
  }

  for (const el of layout.elements) {
    if (el.type === 'line_straight') {
      drawFloorLine(ctx, tx, {
        id: el.id,
        kind: 'straight',
        x: el.x,
        y: el.y,
        lengthM: el.widthM,
        widthM: el.heightM,
        rotationRad: el.rotationRad,
      });
    } else if (el.type === 'line_curve') {
      drawFloorLine(ctx, tx, {
        id: el.id,
        kind: 'curve90',
        x: el.x,
        y: el.y,
        radiusM: el.radiusM,
        widthM: 0.06,
        rotationRad: el.rotationRad,
      });
    }
  }

  // 4. Goals (elevated goals & catapult baskets)
  for (const el of layout.elements) {
    if (el.type === 'elevated_goal') {
      const goal: GoalZone = {
        id: el.id,
        kind: 'elevated_goal',
        x: el.x,
        y: el.y,
        widthM: el.widthM,
        heightM: el.heightM,
        levelRequired: el.tier,
        color: el.color,
      };
      drawElevatedGoal(ctx, tx, goal, state.goalScores[el.id] ?? 0);
    } else if (el.type === 'catapult_basket') {
      const goal: GoalZone = {
        id: el.id,
        kind: 'catapult_basket',
        x: el.x,
        y: el.y,
        widthM: el.widthM,
        heightM: el.heightM,
        radiusM: el.radiusM,
        levelRequired: 0,
        color: el.color,
      };
      drawCatapultBasket(ctx, tx, goal, state.goalScores[el.id] ?? 0);
    }
  }

  // 5. Obstacles (walls & low barriers)
  for (const el of layout.elements) {
    if (el.type === 'wall' || el.type === 'low_barrier') {
      const obs: Obstacle = {
        id: el.id,
        kind: el.type,
        x: el.x,
        y: el.y,
        widthM: el.widthM,
        heightM: el.heightM,
        rotationRad: el.rotationRad,
      };
      drawObstacle(ctx, tx, obs);
    }
  }

  // 6. Ghost trail
  if (state.showTrail && ghostTrail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 118, 110, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ghostTrail.forEach((pt, idx) => {
      const p = worldToCanvas(tx, pt.x, pt.y);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  // 7. Ground Pieces (excluding collected & airborne inFlight)
  for (const obj of objects) {
    if (obj.collected || obj.inFlight) continue;
    drawArenaObject(ctx, tx, obj);
  }

  // 8. Distance sensor ray (under robot nose tip)
  if (robotConfig.sensors.distance) {
    drawDistanceRay(ctx, tx, sensorReadings);
  }

  // 9. Robot (all 18 parts faithful to 3D CAD)
  drawRobot2D(ctx, tx, robotConfig, robotSnapshot, sensorReadings, state.animTimeSec);

  // 10. Airborne Catapult Projectiles (drawn above obstacles & robot!)
  for (const proj of projectiles) {
    drawProjectile(ctx, tx, proj);
  }

  // 11. Sandbox Selection & Placement Ghost Overlays
  if (state.isEditable) {
    if (state.selectedElementId) {
      const selected = layout.elements.find((e) => e.id === state.selectedElementId);
      if (selected) drawElementSelectionRing(ctx, tx, selected);
    }
    if (state.robotSelected) {
      drawRobotSelectionOverlay(ctx, tx, robotSnapshot, robotConfig);
    }
    if (state.hoverGhost) {
      drawPlacementGhost(ctx, tx, state.hoverGhost);
    }
  }

  ctx.restore();

  // Crisp inner wall border
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(marginPx, marginPx, fieldPx, fieldPx);

  return tx;
}

function drawSlipZone(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  x: number,
  y: number,
  wM: number,
  hM: number
) {
  const c = worldToCanvas(tx, x, y);
  const w = wM * tx.scale;
  const h = hM * tx.scale;
  ctx.save();
  ctx.translate(c.x, c.y);
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Diagonal ice gleam stripes
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 3;
  for (let i = -w; i < w; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, -h / 2);
    ctx.lineTo(i + h * 0.6, h / 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawColorPad(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  x: number,
  y: number,
  wM: number,
  hM: number,
  color: Exclude<SensorColor, 'none'>
) {
  const c = worldToCanvas(tx, x, y);
  const w = wM * tx.scale;
  const h = hM * tx.scale;
  const palette = PIECE_COLORS[color];
  ctx.save();
  ctx.translate(c.x, c.y);
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = palette.fill;
  ctx.globalAlpha = 0.76;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner matte pad border
  drawRoundedRect(ctx, -w * 0.36, -h * 0.36, w * 0.72, h * 0.72, 5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawFloorLine(ctx: CanvasRenderingContext2D, tx: ArenaTransform, path: FloorLinePath) {
  const c = worldToCanvas(tx, path.x, path.y);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(-path.rotationRad);
  ctx.strokeStyle = '#18181B';
  ctx.fillStyle = '#18181B';
  ctx.lineWidth = Math.max(4, path.widthM * tx.scale);
  ctx.lineCap = 'butt';

  if (path.kind === 'straight') {
    const halfLen = (path.lengthM * tx.scale) / 2;
    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.lineTo(halfLen, 0);
    ctx.stroke();
  } else {
    const rPx = path.radiusM * tx.scale;
    ctx.beginPath();
    ctx.arc(-rPx / 2, rPx / 2, rPx, 0, -Math.PI / 2, true);
    ctx.stroke();
  }
  ctx.restore();
}

function drawElevatedGoal(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  goal: GoalZone,
  scoredCount: number
) {
  const c = worldToCanvas(tx, goal.x, goal.y);
  const w = goal.widthM * tx.scale;
  const h = goal.heightM * tx.scale;
  const palette =
    PIECE_COLORS[goal.color && goal.color !== 'any' && goal.color !== 'none' ? goal.color : 'blue'];

  ctx.save();
  ctx.translate(c.x, c.y);

  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  drawRoundedRect(ctx, -w / 2 + 3, -h / 2 + 4, w, h, 8);
  ctx.fill();

  // Metallic stand base
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = palette.fill;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner raised deck
  drawRoundedRect(ctx, -w * 0.38, -h * 0.38, w * 0.76, h * 0.76, 5);
  ctx.fillStyle = '#F6FAF8';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tier label L1 / L2
  ctx.fillStyle = '#0F766E';
  ctx.font = `800 ${Math.max(10, Math.round(w * 0.28))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`L${goal.levelRequired}`, 0, 0);

  // Live scored count badge
  if (scoredCount > 0) {
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(w * 0.36, -h * 0.36, Math.max(8, w * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(9, Math.round(w * 0.18))}px "JetBrains Mono", monospace`;
    ctx.fillText(`${scoredCount}`, w * 0.36, -h * 0.36);
  }
  ctx.restore();
}

function drawCatapultBasket(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  goal: GoalZone,
  scoredCount: number
) {
  const c = worldToCanvas(tx, goal.x, goal.y);
  const r = (goal.radiusM ?? 0.24) * tx.scale;
  const palette =
    PIECE_COLORS[goal.color && goal.color !== 'any' && goal.color !== 'none' ? goal.color : 'red'];

  ctx.save();
  ctx.translate(c.x, c.y);

  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.arc(2, 3, r, 0, Math.PI * 2);
  ctx.fill();

  // Basket dark basin
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Net mesh spokes
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
    ctx.lineTo(-Math.cos(a) * r * 0.85, -Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();

  // Rim hoop
  ctx.strokeStyle = palette.fill;
  ctx.lineWidth = Math.max(3, r * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  if (scoredCount > 0) {
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(r * 0.65, -r * 0.65, Math.max(8, r * 0.32), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(9, Math.round(r * 0.34))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${scoredCount}`, r * 0.65, -r * 0.65);
  }
  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, tx: ArenaTransform, obs: Obstacle) {
  const c = worldToCanvas(tx, obs.x, obs.y);
  const w = obs.widthM * tx.scale;
  const h = obs.heightM * tx.scale;
  const isLow = obs.kind === 'low_barrier';

  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(-(obs.rotationRad ?? 0));

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  drawRoundedRect(ctx, -w / 2 + 2, -h / 2 + 3, w, h, 4);
  ctx.fill();

  if (isLow) {
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#1E293B';
    for (let sx = -w; sx < w; sx += 14) {
      ctx.beginPath();
      ctx.moveTo(sx, -h / 2);
      ctx.lineTo(sx + 7, -h / 2);
      ctx.lineTo(sx + 2, h / 2);
      ctx.lineTo(sx - 5, h / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.stroke();
  } else {
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Aluminum top ridge
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-w / 2 + 4, -h * 0.2, Math.max(2, w - 8), h * 0.4);
  }
  ctx.restore();
}

function drawArenaObject(ctx: CanvasRenderingContext2D, tx: ArenaTransform, obj: ArenaObject) {
  const c = worldToCanvas(tx, obj.x, obj.y);
  const r = obj.radiusM * tx.scale;
  const palette = PIECE_COLORS[obj.color];

  ctx.save();
  ctx.translate(c.x, c.y);

  if (obj.kind === 'heavy_crate') {
    const s = r * 1.85;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    drawRoundedRect(ctx, -s / 2 + 2, -s / 2 + 2, s, s, 4);
    ctx.fill();

    drawRoundedRect(ctx, -s / 2, -s / 2, s, s, 4);
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cross timber bracing
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.34);
    ctx.lineTo(s * 0.34, s * 0.34);
    ctx.moveTo(s * 0.34, -s * 0.34);
    ctx.lineTo(-s * 0.34, s * 0.34);
    ctx.stroke();
  } else if (obj.kind === 'metal_cube') {
    const s = r * 1.8;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    drawRoundedRect(ctx, -s / 2 + 1.5, -s / 2 + 2, s, s, 3);
    ctx.fill();

    // Brushed steel body
    drawRoundedRect(ctx, -s / 2, -s / 2, s, s, 3);
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Colored core puck + magnet target ring
    ctx.fillStyle = palette.fill;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (obj.kind === 'game_cube') {
    const s = r * 1.85;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    drawRoundedRect(ctx, -s / 2 + 1.5, -s / 2 + 2, s, s, 3);
    ctx.fill();

    drawRoundedRect(ctx, -s / 2, -s / 2, s, s, 3);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    // Game Ball / Cube / Energy Core
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.arc(1.5, 2, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.fill;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glossy specular dot
    ctx.fillStyle = palette.light;
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  if ((obj.elevationLevel ?? 0) > 0) {
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(r * 0.75, -r * 0.75, Math.max(5, r * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, tx: ArenaTransform, proj: ProjectileSnapshot) {
  const ground = worldToCanvas(tx, proj.x, proj.y);
  const start = worldToCanvas(tx, proj.startX, proj.startY);
  const target = worldToCanvas(tx, proj.targetX, proj.targetY);
  const palette = PIECE_COLORS[proj.color];
  const r = 0.048 * tx.scale;
  const liftOffsetPx = proj.arcHeightM * tx.scale * 0.9;

  // Arc trajectory hint
  ctx.save();
  ctx.strokeStyle = 'rgba(234, 88, 12, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.restore();

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.arc(ground.x, ground.y, r * (1 - proj.arcHeightM * 0.6), 0, Math.PI * 2);
  ctx.fill();

  // Elevated ball
  const ballScale = 1 + proj.arcHeightM * 1.1;
  ctx.save();
  ctx.translate(ground.x, ground.y - liftOffsetPx);
  ctx.fillStyle = palette.fill;
  ctx.beginPath();
  ctx.arc(0, 0, r * ballScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawDistanceRay(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  readings: SensorReadingsSnapshot
) {
  const o = worldToCanvas(tx, readings.distanceRay.originX, readings.distanceRay.originY);
  const h = worldToCanvas(tx, readings.distanceRay.hitX, readings.distanceRay.hitY);

  ctx.save();
  const grad = ctx.createLinearGradient(o.x, o.y, h.x, h.y);
  grad.addColorStop(0, 'rgba(124, 58, 237, 0.72)');
  grad.addColorStop(1, 'rgba(124, 58, 237, 0.18)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.lineTo(h.x, h.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Hit dot
  ctx.fillStyle = '#7C3AED';
  ctx.beginPath();
  ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawRobot2D(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  config: RobotConfig,
  snap: RobotSnapshot,
  sensors: SensorReadingsSnapshot,
  animTimeSec: number
) {
  const center = worldToCanvas(tx, snap.x, snap.y);
  const hitbox = PART_CATALOG[config.chassis].hitbox;
  // Length runs along +X (nose -> rear), Width runs along Y (left -> right)
  const L = hitbox.lengthM * tx.scale;
  const W = hitbox.widthM * tx.scale;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(-snap.headingRad);

  // Soft shadow under chassis
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  drawRoundedRect(ctx, -L / 2 + 2, -W / 2 + 3, L, W, 6);
  ctx.fill();

  // ── 1. DRIVETRAIN WHEELS / TREADS ──
  const wheelY = W * 0.46;
  const wheelX = L * 0.31;
  const wheelL = Math.max(8, L * 0.24);
  const wheelW = Math.max(5, W * 0.16);

  if (config.drivetrain === 'treads') {
    const trackL = L * 0.88;
    const trackW = Math.max(7, W * 0.2);
    for (const side of [-1, 1] as const) {
      drawRoundedRect(ctx, -trackL / 2, side * wheelY - trackW / 2, trackL, trackW, 4);
      ctx.fillStyle = '#1F242B';
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else {
    for (const wx of [-wheelX, wheelX]) {
      for (const side of [-1, 1] as const) {
        const wy = side * wheelY;
        drawRoundedRect(ctx, wx - wheelL / 2, wy - wheelW / 2, wheelL, wheelW, 3);
        ctx.fillStyle = '#1F242B';
        ctx.fill();
        if (config.drivetrain === 'mecanum') {
          ctx.strokeStyle = '#60A5FA';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wx - wheelL * 0.25, wy - wheelW * 0.35);
          ctx.lineTo(wx + wheelL * 0.25, wy + wheelW * 0.35);
          ctx.stroke();
        } else if (config.drivetrain === 'omni') {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wx, wy - wheelW * 0.4);
          ctx.lineTo(wx, wy + wheelW * 0.4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#2563EB';
          ctx.fillRect(wx - wheelL * 0.22, wy - wheelW * 0.28, wheelL * 0.44, wheelW * 0.56);
        }
      }
    }
  }

  // ── 2. CHASSIS BODY ──
  const bodyL = L * 0.86;
  const bodyW = W * 0.78;
  drawRoundedRect(ctx, -bodyL / 2, -bodyW / 2, bodyL, bodyW, 6);
  if (config.chassis === 'titan') {
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (config.chassis === 'uchannel') {
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();
    ctx.strokeStyle = '#0F766E';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (config.chassis === 'cargo') {
    ctx.fillStyle = '#F7F6F2';
    ctx.fill();
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cargo bay pocket
    drawRoundedRect(ctx, -bodyL * 0.4, -bodyW * 0.32, bodyL * 0.42, bodyW * 0.64, 4);
    ctx.fillStyle = '#C6DBD5';
    ctx.fill();
  } else {
    ctx.fillStyle = '#F7F6F2';
    ctx.fill();
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Hub module + direction nose chevron
  const hubS = Math.min(bodyL, bodyW) * 0.42;
  drawRoundedRect(ctx, -hubS / 2, -hubS / 2, hubS, hubS, 3);
  ctx.fillStyle = '#115E59';
  ctx.fill();

  // Nose heading arrow
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(bodyL * 0.38, 0);
  ctx.lineTo(bodyL * 0.16, -bodyW * 0.18);
  ctx.lineTo(bodyL * 0.16, bodyW * 0.18);
  ctx.closePath();
  ctx.fill();

  // Visible intake count pips inside robot bay
  if (snap.intakeCount > 0) {
    for (let i = 0; i < snap.intakeCount; i++) {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(-bodyL * 0.24 + (i % 2) * 6, (Math.floor(i / 2) - 0.5) * 6, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── 3. FRONT TOOLS ──
  const frontX = bodyL / 2;
  if (config.frontTool === 'roller_intake') {
    const rollerW = bodyW * 0.92;
    drawRoundedRect(ctx, frontX - 2, -rollerW / 2, 7, rollerW, 3);
    ctx.fillStyle = snap.intakeActive ? '#EA580C' : '#9A3412';
    ctx.fill();
    if (snap.intakeActive) {
      const pulse = Math.sin(animTimeSec * 18) * 2.5;
      ctx.strokeStyle = '#FDBA74';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(frontX + 2, -rollerW * 0.35 + pulse);
      ctx.lineTo(frontX + 2, rollerW * 0.35 + pulse);
      ctx.stroke();
    }
  } else if (config.frontTool === 'servo_claw') {
    const spread = snap.clawClosed ? bodyW * 0.14 : bodyW * 0.32;
    const reach = L * 0.22;
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(frontX, -bodyW * 0.22);
    ctx.lineTo(frontX + reach, -spread);
    ctx.moveTo(frontX, bodyW * 0.22);
    ctx.lineTo(frontX + reach, spread);
    ctx.stroke();
  } else if (config.frontTool === 'magnetic_picker') {
    const armLen = snap.magnetLowered ? L * 0.26 : L * 0.16;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(frontX * 0.4, 0);
    ctx.lineTo(frontX + armLen, 0);
    ctx.stroke();

    ctx.fillStyle = snap.magnetActive ? '#D97706' : '#64748B';
    ctx.beginPath();
    ctx.arc(frontX + armLen, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    if (snap.magnetActive) {
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(frontX + armLen, 0, 8.5 + Math.sin(animTimeSec * 10) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (config.frontTool === 'pusher_plow') {
    const plowW = W * 1.15;
    ctx.fillStyle = '#EA580C';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(frontX, -plowW / 2);
    ctx.lineTo(frontX + 9, -plowW * 0.38);
    ctx.lineTo(frontX + 9, plowW * 0.38);
    ctx.lineTo(frontX, plowW / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ── 4. TOP TOOLS ──
  if (config.topTool === 'catapult_launcher') {
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-bodyL * 0.36, 0);
    ctx.lineTo(bodyL * 0.14, 0);
    ctx.stroke();

    ctx.fillStyle = snap.catapultReady ? '#10B981' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(-bodyL * 0.36, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.topTool === 'linear_slide_lift') {
    const elevScale = 1 + (snap.liftVisualCm / 30) * 0.22;
    ctx.save();
    ctx.scale(elevScale, elevScale);
    drawRoundedRect(ctx, frontX * 0.45, -bodyW * 0.25, 8, bodyW * 0.5, 2);
    ctx.fillStyle = '#EA580C';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // ── 5. MOUNTED SENSORS ──
  if (config.sensors.distance) {
    ctx.fillStyle = '#7C3AED';
    ctx.fillRect(frontX - 3, -7, 5, 14);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(frontX + 1, -5, 2, 3);
    ctx.fillRect(frontX + 1, 2, 2, 3);
  }

  if (config.sensors.color) {
    const colorGlow =
      sensors.color !== 'none' ? PIECE_COLORS[sensors.color].fill : '#C4B5FD';
    ctx.fillStyle = colorGlow;
    ctx.beginPath();
    ctx.arc(frontX + 3, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5B21B6';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  if (config.sensors.lineFollower) {
    const ch = sensors.lineChannels;
    const ledPositions = [
      { y: -6, on: ch.left },
      { y: 0, on: ch.center },
      { y: 6, on: ch.right },
    ];
    for (const led of ledPositions) {
      ctx.fillStyle = led.on ? '#10B981' : '#334155';
      ctx.beginPath();
      ctx.arc(frontX - 5, led.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (config.sensors.gps) {
    ctx.fillStyle = '#7C3AED';
    ctx.beginPath();
    ctx.arc(-bodyL * 0.34, bodyW * 0.32, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}

function drawElementSelectionRing(ctx: CanvasRenderingContext2D, tx: ArenaTransform, el: FieldElement) {
  const c = worldToCanvas(tx, el.x, el.y);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(-el.rotationRad);
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 3]);

  if (el.radiusM > 0 && el.type !== 'line_curve') {
    ctx.beginPath();
    ctx.arc(0, 0, el.radiusM * tx.scale + 7, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const w = el.widthM * tx.scale + 10;
    const h = el.heightM * tx.scale + 10;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRobotSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  snap: RobotSnapshot,
  config: RobotConfig
) {
  const c = worldToCanvas(tx, snap.x, snap.y);
  const hitbox = PART_CATALOG[config.chassis].hitbox;
  const radiusPx = (Math.max(hitbox.widthM, hitbox.lengthM) / 2) * tx.scale + 10;
  const handleWorld = getRobotRotateHandleWorldPos(snap.x, snap.y, snap.headingRad, config);
  const handle = worldToCanvas(tx, handleWorld.x, handleWorld.y);

  ctx.save();
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, radiusPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rotation handle stem + knob
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(handle.x, handle.y);
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(handle.x, handle.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawPlacementGhost(
  ctx: CanvasRenderingContext2D,
  tx: ArenaTransform,
  ghost: NonNullable<ArenaRenderState['hoverGhost']>
) {
  const meta = FIELD_ELEMENT_CATALOG[ghost.type];
  const c = worldToCanvas(tx, ghost.x, ghost.y);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(c.x, c.y);
  ctx.rotate(meta.supportsRotation ? -ghost.rotationRad : 0);

  if (meta.defaultRadiusM > 0 && ghost.type !== 'line_curve') {
    const r = meta.defaultRadiusM * tx.scale;
    ctx.fillStyle = PIECE_COLORS[ghost.color].fill;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F766E';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (ghost.type === 'line_curve') {
    const rPx = meta.defaultRadiusM * tx.scale;
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = Math.max(4, 0.06 * tx.scale);
    ctx.beginPath();
    ctx.arc(-rPx / 2, rPx / 2, rPx, 0, -Math.PI / 2, true);
    ctx.stroke();
  } else {
    const w = meta.defaultWidthM * tx.scale;
    const h = meta.defaultHeightM * tx.scale;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fillStyle =
      ghost.type === 'color_pad' ? PIECE_COLORS[ghost.color].fill : '#0F766E';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}
