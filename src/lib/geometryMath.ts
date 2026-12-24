import {
  getCategoryMeta,
  type DetectedObject,
  type FloorPlanLayout,
  type ObjectCategory,
  type RoomZone,
  type WallSegment,
} from './layoutSchema';

export const PLAN_COORD_MAX = 1000;

export function planToWorld(
  nx: number,
  ny: number,
  floorWidthM: number,
  floorDepthM: number
): { x: number; z: number } {
  return {
    x: ((nx / PLAN_COORD_MAX) - 0.5) * floorWidthM,
    z: ((ny / PLAN_COORD_MAX) - 0.5) * floorDepthM,
  };
}

export function worldToPlan(
  wx: number,
  wz: number,
  floorWidthM: number,
  floorDepthM: number
): { x: number; y: number } {
  return {
    x: (wx / floorWidthM + 0.5) * PLAN_COORD_MAX,
    y: (wz / floorDepthM + 0.5) * PLAN_COORD_MAX,
  };
}

export function planSizeToMeters(
  nw: number,
  nd: number,
  floorWidthM: number,
  floorDepthM: number
): { width: number; depth: number } {
  return {
    width: (nw / PLAN_COORD_MAX) * floorWidthM,
    depth: (nd / PLAN_COORD_MAX) * floorDepthM,
  };
}

export function metersToPlanSize(
  widthM: number,
  depthM: number,
  floorWidthM: number,
  floorDepthM: number
): { width: number; depth: number } {
  return {
    width: (widthM / floorWidthM) * PLAN_COORD_MAX,
    depth: (depthM / floorDepthM) * PLAN_COORD_MAX,
  };
}

export function computeWallGeometry(
  wall: WallSegment,
  floorWidthM: number,
  floorDepthM: number
): {
  centerX: number;
  centerZ: number;
  length: number;
  angleRad: number;
  thickness: number;
  height: number;
} {
  const p1 = planToWorld(wall.x1, wall.y1, floorWidthM, floorDepthM);
  const p2 = planToWorld(wall.x2, wall.y2, floorWidthM, floorDepthM);
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const length = Math.hypot(dx, dz);
  // Three.js rotation.y rotates +X toward -Z; atan2(-dz, dx) aligns box length along wall vector.
  const angleRad = Math.atan2(-dz, dx);
  return {
    centerX: (p1.x + p2.x) * 0.5,
    centerZ: (p1.z + p2.z) * 0.5,
    length,
    angleRad,
    thickness: wall.thickness,
    height: wall.height,
  };
}

export function computeRoomAreaSqm(
  room: RoomZone,
  floorWidthM: number,
  floorDepthM: number
): number {
  const { width, depth } = planSizeToMeters(room.width, room.depth, floorWidthM, floorDepthM);
  return Math.max(0, width * depth);
}

export function computeLayoutStats(layout: FloorPlanLayout): {
  totalAreaSqm: number;
  roomCount: number;
  wallCount: number;
  objectCount: number;
  visibleObjectCount: number;
  avgConfidence: number;
  categoryCounts: Record<string, number>;
} {
  const roomAreaSum = layout.rooms.reduce(
    (acc, room) => acc + computeRoomAreaSqm(room, layout.floorWidthM, layout.floorDepthM),
    0
  );
  const totalAreaSqm =
    roomAreaSum > 0 ? roomAreaSum : layout.floorWidthM * layout.floorDepthM;

  const visibleObjectCount = layout.objects.filter((o) => o.visible !== false).length;
  const avgConfidence =
    layout.objects.length > 0
      ? layout.objects.reduce((acc, o) => acc + o.confidence, 0) / layout.objects.length
      : 0;

  const categoryCounts: Record<string, number> = {};
  for (const obj of layout.objects) {
    const group = getCategoryMeta(obj.category).group;
    categoryCounts[group] = (categoryCounts[group] ?? 0) + 1;
  }

  return {
    totalAreaSqm,
    roomCount: layout.rooms.length,
    wallCount: layout.walls.length,
    objectCount: layout.objects.length,
    visibleObjectCount,
    avgConfidence,
    categoryCounts,
  };
}

function appendBoxToOBJ(
  lines: string[],
  name: string,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  rotYRad: number,
  vertexOffset: number
): number {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const cos = Math.cos(rotYRad);
  const sin = Math.sin(rotYRad);

  const localCorners: Array<[number, number, number]> = [
    [-hx, -hy, -hz],
    [hx, -hy, -hz],
    [hx, hy, -hz],
    [-hx, hy, -hz],
    [-hx, -hy, hz],
    [hx, -hy, hz],
    [hx, hy, hz],
    [-hx, hy, hz],
  ];

  const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '_');
  lines.push(`o ${safeName}`);
  for (const [lx, ly, lz] of localCorners) {
    const wx = cx + lx * cos + lz * sin;
    const wy = cy + ly;
    const wz = cz - lx * sin + lz * cos;
    lines.push(`v ${wx.toFixed(4)} ${wy.toFixed(4)} ${wz.toFixed(4)}`);
  }

  const v = vertexOffset;
  const faces = [
    [v + 1, v + 2, v + 3, v + 4],
    [v + 5, v + 8, v + 7, v + 6],
    [v + 1, v + 5, v + 6, v + 2],
    [v + 3, v + 7, v + 8, v + 4],
    [v + 2, v + 6, v + 7, v + 3],
    [v + 1, v + 4, v + 8, v + 5],
  ];
  for (const f of faces) {
    lines.push(`f ${f[0]} ${f[1]} ${f[2]} ${f[3]}`);
  }

  return vertexOffset + 8;
}

/**
 * Generates a Wavefront .obj representation of the floor slab, walls, and visible furniture/fixtures.
 */
export function exportLayoutToOBJ(layout: FloorPlanLayout): string {
  const lines: string[] = [
    `# Ruvielle 3D Layout Export`,
    `# Project: ${layout.name}`,
    `# Dimensions: ${layout.floorWidthM.toFixed(2)}m x ${layout.floorDepthM.toFixed(2)}m`,
    '',
  ];
  let offset = 0;

  offset = appendBoxToOBJ(
    lines,
    'Floor_Slab',
    0,
    -0.08,
    0,
    layout.floorWidthM,
    0.16,
    layout.floorDepthM,
    0,
    offset
  );

  for (const wall of layout.walls) {
    const g = computeWallGeometry(wall, layout.floorWidthM, layout.floorDepthM);
    if (g.length < 0.05) continue;
    offset = appendBoxToOBJ(
      lines,
      `Wall_${wall.id}`,
      g.centerX,
      g.height * 0.5,
      g.centerZ,
      g.length,
      g.height,
      g.thickness,
      g.angleRad,
      offset
    );
  }

  for (const obj of layout.objects) {
    if (obj.visible === false) continue;
    const pos = planToWorld(obj.x, obj.y, layout.floorWidthM, layout.floorDepthM);
    const size = planSizeToMeters(obj.width, obj.depth, layout.floorWidthM, layout.floorDepthM);
    const rotY = -(obj.rotation * Math.PI) / 180;
    const baseY = obj.category === 'window' ? 0.9 : 0;
    offset = appendBoxToOBJ(
      lines,
      `${obj.category}_${obj.id}`,
      pos.x,
      baseY + obj.height * 0.5,
      pos.z,
      size.width,
      obj.height,
      size.depth,
      rotY,
      offset
    );
  }

  return lines.join('\n');
}

export function createDefaultObject(
  category: ObjectCategory,
  layout: FloorPlanLayout,
  overrides?: Partial<DetectedObject>
): DetectedObject {
  const meta = getCategoryMeta(category);
  const size = metersToPlanSize(
    meta.defaultW,
    meta.defaultD,
    layout.floorWidthM,
    layout.floorDepthM
  );
  return {
    id: `obj-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    label: meta.label,
    category,
    x: 500,
    y: 500,
    width: Math.max(18, Math.round(size.width)),
    depth: Math.max(18, Math.round(size.depth)),
    height: meta.defaultH,
    rotation: 0,
    confidence: 1,
    color: meta.defaultColor,
    visible: true,
    source: 'manual',
    ...overrides,
  };
}
