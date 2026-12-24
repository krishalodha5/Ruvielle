import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_META,
  getCategoryMeta,
  normalizeAiObjectAxes,
  normalizeCategory,
  normalizeLayoutPayload,
  normalizeRoomType,
} from './layoutSchema';
import {
  computeLayoutStats,
  computeRoomAreaSqm,
  computeWallGeometry,
  exportLayoutToOBJ,
  metersToPlanSize,
  planSizeToMeters,
  planToWorld,
  worldToPlan,
} from './geometryMath';
import { SAMPLE_LAYOUTS } from './sampleLayouts';

test('planToWorld and worldToPlan round-trip accurately', () => {
  const floorW = 12;
  const floorD = 9;
  const world = planToWorld(250, 750, floorW, floorD);
  assert.equal(world.x, -3);
  assert.equal(world.z, 2.25);

  const back = worldToPlan(world.x, world.z, floorW, floorD);
  assert.ok(Math.abs(back.x - 250) < 0.001);
  assert.ok(Math.abs(back.y - 750) < 0.001);
});

test('planSizeToMeters and metersToPlanSize round-trip accurately', () => {
  const size = planSizeToMeters(200, 100, 10, 8);
  assert.equal(size.width, 2);
  assert.equal(size.depth, 0.8);

  const planSize = metersToPlanSize(size.width, size.depth, 10, 8);
  assert.ok(Math.abs(planSize.width - 200) < 0.001);
  assert.ok(Math.abs(planSize.depth - 100) < 0.001);
});

test('computeWallGeometry produces accurate length and angle', () => {
  const horiz = computeWallGeometry(
    { id: 'w1', x1: 0, y1: 500, x2: 1000, y2: 500, thickness: 0.2, height: 2.7 },
    10,
    8
  );
  assert.equal(horiz.centerX, 0);
  assert.equal(horiz.centerZ, 0);
  assert.equal(horiz.length, 10);
  assert.ok(Math.abs(horiz.angleRad) < 0.001);

  const vert = computeWallGeometry(
    { id: 'w2', x1: 500, y1: 0, x2: 500, y2: 1000, thickness: 0.2, height: 2.7 },
    10,
    8
  );
  assert.equal(vert.length, 8);
  assert.ok(Math.abs(Math.abs(vert.angleRad) - Math.PI / 2) < 0.001);
});

test('normalizeCategory resolves synonyms cleanly without substring false positives', () => {
  assert.equal(normalizeCategory('sectional couch'), 'sofa');
  assert.equal(normalizeCategory('Refrigerator'), 'fridge');
  assert.equal(normalizeCategory('wc'), 'toilet');
  assert.equal(normalizeCategory('unknown_gadget'), 'other');
  assert.equal(normalizeCategory('parked_car'), 'car');
  assert.equal(normalizeCategory('SUV'), 'car');
  assert.equal(normalizeCategory('pickup truck'), 'car');
  assert.equal(normalizeCategory('mountain bike'), 'bicycle');
  assert.equal(normalizeCategory('motorbike'), 'motorcycle');
  assert.equal(normalizeCategory('carpet'), 'rug');
  assert.equal(normalizeCategory('garage door'), 'garage_door');
  assert.equal(normalizeCategory('washing machine'), 'washer');
  assert.equal(normalizeCategory('swimming pool'), 'pool');
  assert.equal(normalizeCategory('oak tree'), 'tree');
  assert.equal(normalizeCategory('grand piano'), 'piano');
  assert.equal(normalizeCategory('treadmill'), 'gym_equipment');
  assert.equal(normalizeCategory('roof truss'), 'beam');
  assert.equal(normalizeCategory('steel_column'), 'column');
  assert.equal(getCategoryMeta('stale_unknown'), CATEGORY_META.other);
});

test('normalizeLayoutPayload infers car and beam categories from label when raw category is other', () => {
  const layout = normalizeLayoutPayload({
    name: 'Garage Plan',
    floorWidthM: 12,
    floorDepthM: 10,
    rooms: [{ name: 'Two-Car Garage', type: 'unknown', x: 0, y: 0, width: 500, depth: 600 }],
    walls: [],
    objects: [
      { category: 'other', label: 'Blue Sedan', x: 250, y: 300, width: 160, depth: 360, confidence: 0.9 },
      { category: 'other', label: 'BBQ Grill', x: 750, y: 300, width: 80, depth: 60, confidence: 0.8 },
      { category: 'other', label: 'Roof Truss', x: 500, y: 500, width: 600, depth: 40, confidence: 0.85 },
    ],
  });
  assert.equal(layout.rooms[0].type, 'garage');
  assert.equal(layout.objects[0].category, 'car');
  assert.equal(layout.objects[1].category, 'other');
  assert.equal(layout.objects[2].category, 'beam');
});

test('normalizeRoomType infers architectural, industrial, and outdoor room types', () => {
  assert.equal(normalizeRoomType('other', 'Master Suite'), 'bedroom');
  assert.equal(normalizeRoomType('bathroom', 'Powder Room'), 'bathroom');
  assert.equal(normalizeRoomType('', 'Meeting Room A'), 'conference');
  assert.equal(normalizeRoomType('', 'Two-Car Garage'), 'garage');
  assert.equal(normalizeRoomType('', 'Front Driveway'), 'driveway');
  assert.equal(normalizeRoomType('', 'Back Garden'), 'garden');
  assert.equal(normalizeRoomType('', 'Laundry Room'), 'laundry');
  assert.equal(normalizeRoomType('', 'Pool Deck'), 'pool_deck');
  assert.equal(normalizeRoomType('', 'Main Warehouse'), 'industrial');
});

test('normalizeLayoutPayload clamps values and rejects empty payloads', () => {
  assert.throws(() => normalizeLayoutPayload(null));
  assert.throws(() => normalizeLayoutPayload({ rooms: [], walls: [], objects: [] }));

  const normalized = normalizeLayoutPayload({
    name: 'Test Loft',
    floorWidthM: 200, // clamped to 45
    floorDepthM: 10,
    walls: [
      { x1: 0, y1: 0, x2: 5, y2: 5 }, // too short, dropped
      { x1: 100, y1: 100, x2: 900, y2: 100, exterior: true },
    ],
    objects: [
      { category: 'couch', label: 'Sofa', x: 1500, y: -20, width: 180, depth: 80, confidence: 1.4 },
    ],
  });

  assert.equal(normalized.floorWidthM, 45);
  assert.equal(normalized.walls.length, 1);
  assert.equal(normalized.objects.length, 1);
  assert.equal(normalized.objects[0].category, 'sofa');
  assert.equal(normalized.objects[0].x, 990);
  assert.equal(normalized.objects[0].y, 10);
  assert.equal(normalized.objects[0].confidence, 1);
});

test('normalizeLayoutPayload enforces industrial height clamps and count caps', () => {
  const rooms = Array.from({ length: 55 }, (_, i) => ({
    name: `Zone ${i}`,
    type: 'industrial',
    x: 0,
    y: 0,
    width: 100,
    depth: 100,
  }));
  const walls = Array.from({ length: 180 }, (_, i) => ({
    x1: 10,
    y1: 10 + (i % 90) * 10,
    x2: 900,
    y2: 10 + (i % 90) * 10,
    height: 15,
  }));
  const objects = Array.from({ length: 220 }, (_, i) => ({
    category: 'beam',
    label: `Truss ${i}`,
    x: 500,
    y: 500,
    width: 600,
    depth: 30,
    height: 20,
  }));

  const normalized = normalizeLayoutPayload({
    name: 'Mega Warehouse',
    floorWidthM: 40,
    floorDepthM: 28,
    wallHeightM: 18,
    rooms,
    walls,
    objects,
  });

  assert.equal(normalized.wallHeightM, 9);
  assert.equal(normalized.rooms.length, 40);
  assert.equal(normalized.walls.length, 140);
  assert.equal(normalized.objects.length, 180);
  assert.equal(normalized.walls[0].height, 9);
  assert.equal(normalized.objects[0].height, 9.5);
});

test('computeRoomAreaSqm and computeLayoutStats work on sample layouts', () => {
  const loft = SAMPLE_LAYOUTS[0];
  const stats = computeLayoutStats(loft);
  assert.ok(stats.totalAreaSqm > 50);
  assert.equal(stats.roomCount, loft.rooms.length);
  assert.equal(stats.wallCount, loft.walls.length);
  assert.equal(stats.objectCount, loft.objects.length);
  assert.ok(stats.avgConfidence > 0.8);

  const area = computeRoomAreaSqm(loft.rooms[0], loft.floorWidthM, loft.floorDepthM);
  assert.ok(area > 10);
});

test('exportLayoutToOBJ emits valid vertices and faces', () => {
  const obj = exportLayoutToOBJ(SAMPLE_LAYOUTS[0]);
  assert.ok(obj.includes('# Ruvielle 3D Layout Export'));
  assert.ok(obj.includes('o Floor_Slab'));
  assert.ok(obj.includes('o Wall_'));
  const vCount = obj.split('\n').filter((line) => line.startsWith('v ')).length;
  const fCount = obj.split('\n').filter((line) => line.startsWith('f ')).length;
  assert.ok(vCount >= 8);
  assert.ok(fCount >= 6);
  assert.equal(vCount / 8, fCount / 6);
});

test('normalizeAiObjectAxes fixes inverted 90/270-degree detections idempotently', () => {
  // TV unit hugging left wall (w=14, d=100, rot=270) should become local (100, 14)
  const tvFixed = normalizeAiObjectAxes('tv_unit', 14, 100, 270);
  assert.deepEqual(tvFixed, { width: 100, depth: 14 });
  // Applying again is a no-op (idempotent)
  assert.deepEqual(normalizeAiObjectAxes('tv_unit', tvFixed.width, tvFixed.depth, 270), tvFixed);

  // Sideways car (defaultW < defaultD) returned as axis-aligned (360 x 150, rot=90)
  const carFixed = normalizeAiObjectAxes('car', 360, 150, 90);
  assert.deepEqual(carFixed, { width: 150, depth: 360 });
  assert.deepEqual(normalizeAiObjectAxes('car', carFixed.width, carFixed.depth, 90), carFixed);

  // Non-rotated or nearly-square objects are left untouched
  assert.deepEqual(normalizeAiObjectAxes('tv_unit', 14, 100, 0), { width: 14, depth: 100 });
  assert.deepEqual(normalizeAiObjectAxes('armchair', 40, 44, 270), { width: 40, depth: 44 });
});
