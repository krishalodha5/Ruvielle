export type ObjectCategory =
  | 'door'
  | 'window'
  | 'garage_door'
  | 'sofa'
  | 'armchair'
  | 'bed'
  | 'nightstand'
  | 'dining_table'
  | 'coffee_table'
  | 'desk'
  | 'chair'
  | 'kitchen_counter'
  | 'kitchen_island'
  | 'stove'
  | 'fridge'
  | 'sink'
  | 'toilet'
  | 'bathtub'
  | 'shower'
  | 'vanity'
  | 'cabinet'
  | 'bookshelf'
  | 'tv_unit'
  | 'wardrobe'
  | 'plant'
  | 'rug'
  | 'lamp'
  | 'column'
  | 'beam'
  | 'stairs'
  | 'car'
  | 'motorcycle'
  | 'bicycle'
  | 'washer'
  | 'dryer'
  | 'fireplace'
  | 'pool'
  | 'tree'
  | 'bush'
  | 'bench'
  | 'fence'
  | 'patio_umbrella'
  | 'piano'
  | 'gym_equipment'
  | 'other';

export type ObjectGroup =
  | 'opening'
  | 'seating'
  | 'sleeping'
  | 'table'
  | 'kitchen'
  | 'bath'
  | 'storage'
  | 'decor'
  | 'structure'
  | 'vehicle'
  | 'outdoor'
  | 'utility'
  | 'other';

export type RoomType =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'dining'
  | 'bathroom'
  | 'office'
  | 'hallway'
  | 'terrace'
  | 'storage'
  | 'conference'
  | 'garage'
  | 'driveway'
  | 'garden'
  | 'pool_deck'
  | 'laundry'
  | 'exterior'
  | 'industrial';

export interface WallSegment {
  id: string;
  x1: number; // 0..1000 normalized
  y1: number; // 0..1000 normalized
  x2: number; // 0..1000 normalized
  y2: number; // 0..1000 normalized
  thickness: number; // meters
  height: number; // meters
  exterior?: boolean;
}

export interface RoomZone {
  id: string;
  name: string;
  type: RoomType;
  x: number; // 0..1000 top-left
  y: number; // 0..1000 top-left
  width: number; // 0..1000
  depth: number; // 0..1000
}

export interface DetectedObject {
  id: string;
  label: string;
  category: ObjectCategory;
  roomName?: string;
  x: number; // 0..1000 center X
  y: number; // 0..1000 center Y
  width: number; // 0..1000 footprint X
  depth: number; // 0..1000 footprint Y
  height: number; // meters
  rotation: number; // degrees clockwise in 2D plan
  confidence: number; // 0..1
  color?: string;
  visible?: boolean;
  source?: 'sample' | 'vision-ai' | 'manual';
}

export interface FloorPlanLayout {
  id: string;
  name: string;
  subtitle?: string;
  floorWidthM: number;
  floorDepthM: number;
  wallHeightM: number;
  rooms: RoomZone[];
  walls: WallSegment[];
  objects: DetectedObject[];
  sourceImageDataUrl?: string;
  sourceType: 'sample' | 'uploaded';
  analyzedAt?: string;
  summary?: string;
}

export interface CategoryMeta {
  label: string;
  group: ObjectGroup;
  defaultW: number; // meters
  defaultD: number; // meters
  defaultH: number; // meters
  defaultColor: string;
  overlayColor: string;
}

export const CATEGORY_META: Record<ObjectCategory, CategoryMeta> = {
  door: { label: 'Door', group: 'opening', defaultW: 0.9, defaultD: 0.2, defaultH: 2.1, defaultColor: '#8B684C', overlayColor: '#B45309' },
  window: { label: 'Window', group: 'opening', defaultW: 1.6, defaultD: 0.22, defaultH: 1.4, defaultColor: '#7BA7C2', overlayColor: '#0284C7' },
  garage_door: { label: 'Garage Door', group: 'opening', defaultW: 2.8, defaultD: 0.24, defaultH: 2.25, defaultColor: '#64748B', overlayColor: '#92400E' },
  sofa: { label: 'Sofa', group: 'seating', defaultW: 2.2, defaultD: 0.92, defaultH: 0.82, defaultColor: '#5B6770', overlayColor: '#1D4ED8' },
  armchair: { label: 'Armchair', group: 'seating', defaultW: 0.85, defaultD: 0.82, defaultH: 0.8, defaultColor: '#A67C5B', overlayColor: '#1D4ED8' },
  bed: { label: 'Bed', group: 'sleeping', defaultW: 1.8, defaultD: 2.1, defaultH: 0.95, defaultColor: '#D8D4CC', overlayColor: '#4338CA' },
  nightstand: { label: 'Nightstand', group: 'storage', defaultW: 0.5, defaultD: 0.45, defaultH: 0.52, defaultColor: '#A27B58', overlayColor: '#4338CA' },
  dining_table: { label: 'Dining Table', group: 'table', defaultW: 1.8, defaultD: 0.95, defaultH: 0.76, defaultColor: '#9C7654', overlayColor: '#0F766E' },
  coffee_table: { label: 'Coffee Table', group: 'table', defaultW: 1.15, defaultD: 0.65, defaultH: 0.4, defaultColor: '#8C6849', overlayColor: '#0F766E' },
  desk: { label: 'Desk', group: 'table', defaultW: 1.5, defaultD: 0.72, defaultH: 0.75, defaultColor: '#C5AA8B', overlayColor: '#0F766E' },
  chair: { label: 'Chair', group: 'seating', defaultW: 0.5, defaultD: 0.5, defaultH: 0.84, defaultColor: '#4B5563', overlayColor: '#1D4ED8' },
  kitchen_counter: { label: 'Counter', group: 'kitchen', defaultW: 2.2, defaultD: 0.65, defaultH: 0.92, defaultColor: '#D6D9DD', overlayColor: '#047857' },
  kitchen_island: { label: 'Kitchen Island', group: 'kitchen', defaultW: 2.0, defaultD: 0.95, defaultH: 0.92, defaultColor: '#CFD4D9', overlayColor: '#047857' },
  stove: { label: 'Stove / Range', group: 'kitchen', defaultW: 0.75, defaultD: 0.65, defaultH: 0.92, defaultColor: '#374151', overlayColor: '#047857' },
  fridge: { label: 'Refrigerator', group: 'kitchen', defaultW: 0.85, defaultD: 0.74, defaultH: 1.88, defaultColor: '#B8C0C8', overlayColor: '#047857' },
  sink: { label: 'Sink', group: 'bath', defaultW: 0.68, defaultD: 0.52, defaultH: 0.88, defaultColor: '#ECEFF2', overlayColor: '#0369A1' },
  toilet: { label: 'Toilet', group: 'bath', defaultW: 0.42, defaultD: 0.68, defaultH: 0.78, defaultColor: '#F1F3F5', overlayColor: '#0369A1' },
  bathtub: { label: 'Bathtub', group: 'bath', defaultW: 1.7, defaultD: 0.8, defaultH: 0.58, defaultColor: '#F1F4F7', overlayColor: '#0369A1' },
  shower: { label: 'Shower', group: 'bath', defaultW: 1.0, defaultD: 1.0, defaultH: 2.05, defaultColor: '#DCE5EC', overlayColor: '#0369A1' },
  vanity: { label: 'Vanity', group: 'bath', defaultW: 1.1, defaultD: 0.52, defaultH: 0.86, defaultColor: '#90775E', overlayColor: '#0369A1' },
  cabinet: { label: 'Cabinet', group: 'storage', defaultW: 1.2, defaultD: 0.48, defaultH: 0.88, defaultColor: '#8B735B', overlayColor: '#6D28D9' },
  bookshelf: { label: 'Bookshelf', group: 'storage', defaultW: 1.1, defaultD: 0.36, defaultH: 1.95, defaultColor: '#7A5F46', overlayColor: '#6D28D9' },
  tv_unit: { label: 'Media Console', group: 'storage', defaultW: 1.8, defaultD: 0.42, defaultH: 0.52, defaultColor: '#4A5058', overlayColor: '#6D28D9' },
  wardrobe: { label: 'Wardrobe', group: 'storage', defaultW: 1.8, defaultD: 0.62, defaultH: 2.15, defaultColor: '#CFCAC1', overlayColor: '#6D28D9' },
  plant: { label: 'Plant', group: 'decor', defaultW: 0.52, defaultD: 0.52, defaultH: 1.15, defaultColor: '#4F7754', overlayColor: '#15803D' },
  rug: { label: 'Area Rug', group: 'decor', defaultW: 2.6, defaultD: 1.8, defaultH: 0.03, defaultColor: '#C9C2B6', overlayColor: '#64748B' },
  lamp: { label: 'Floor Lamp', group: 'decor', defaultW: 0.42, defaultD: 0.42, defaultH: 1.58, defaultColor: '#D6B889', overlayColor: '#CA8A04' },
  column: { label: 'Column', group: 'structure', defaultW: 0.42, defaultD: 0.42, defaultH: 2.7, defaultColor: '#BFC5CD', overlayColor: '#334155' },
  beam: { label: 'Beam / Truss', group: 'structure', defaultW: 6.0, defaultD: 0.35, defaultH: 0.65, defaultColor: '#4B5563', overlayColor: '#1E293B' },
  stairs: { label: 'Stairs', group: 'structure', defaultW: 1.1, defaultD: 2.8, defaultH: 2.6, defaultColor: '#A78B70', overlayColor: '#334155' },
  car: { label: 'Car', group: 'vehicle', defaultW: 1.9, defaultD: 4.5, defaultH: 1.52, defaultColor: '#3B5978', overlayColor: '#DC2626' },
  motorcycle: { label: 'Motorcycle', group: 'vehicle', defaultW: 0.8, defaultD: 2.1, defaultH: 1.15, defaultColor: '#374151', overlayColor: '#DC2626' },
  bicycle: { label: 'Bicycle', group: 'vehicle', defaultW: 0.6, defaultD: 1.75, defaultH: 1.05, defaultColor: '#0F766E', overlayColor: '#DC2626' },
  washer: { label: 'Washer', group: 'utility', defaultW: 0.68, defaultD: 0.68, defaultH: 0.88, defaultColor: '#E5E9EF', overlayColor: '#475569' },
  dryer: { label: 'Dryer', group: 'utility', defaultW: 0.68, defaultD: 0.68, defaultH: 0.88, defaultColor: '#DCE2E9', overlayColor: '#475569' },
  fireplace: { label: 'Fireplace', group: 'utility', defaultW: 1.4, defaultD: 0.55, defaultH: 1.25, defaultColor: '#525866', overlayColor: '#EA580C' },
  pool: { label: 'Swimming Pool', group: 'outdoor', defaultW: 4.2, defaultD: 2.6, defaultH: 0.18, defaultColor: '#38A3C7', overlayColor: '#0284C7' },
  tree: { label: 'Tree', group: 'outdoor', defaultW: 1.9, defaultD: 1.9, defaultH: 3.1, defaultColor: '#3F6B47', overlayColor: '#166534' },
  bush: { label: 'Bush / Hedge', group: 'outdoor', defaultW: 1.4, defaultD: 0.85, defaultH: 0.95, defaultColor: '#4B7A4B', overlayColor: '#15803D' },
  bench: { label: 'Bench', group: 'outdoor', defaultW: 1.6, defaultD: 0.58, defaultH: 0.82, defaultColor: '#8C6746', overlayColor: '#7C2D12' },
  fence: { label: 'Fence', group: 'outdoor', defaultW: 3.0, defaultD: 0.16, defaultH: 1.25, defaultColor: '#8B735B', overlayColor: '#57534E' },
  patio_umbrella: { label: 'Patio Umbrella', group: 'outdoor', defaultW: 2.4, defaultD: 2.4, defaultH: 2.35, defaultColor: '#D6CEBE', overlayColor: '#CA8A04' },
  piano: { label: 'Piano', group: 'other', defaultW: 1.55, defaultD: 1.8, defaultH: 1.0, defaultColor: '#252B33', overlayColor: '#7C3AED' },
  gym_equipment: { label: 'Gym Equipment', group: 'other', defaultW: 0.9, defaultD: 1.95, defaultH: 1.35, defaultColor: '#3A424D', overlayColor: '#7C3AED' },
  other: { label: 'Other Object', group: 'other', defaultW: 1.0, defaultD: 1.0, defaultH: 0.95, defaultColor: '#6B7280', overlayColor: '#6D28D9' },
};

export const ALL_CATEGORIES = Object.keys(CATEGORY_META) as ObjectCategory[];

/**
 * Safe metadata lookup that falls back cleanly to "other" if an unknown or stale category is encountered.
 */
export function getCategoryMeta(category: unknown): CategoryMeta {
  if (typeof category === 'string' && category in CATEGORY_META) {
    return CATEGORY_META[category as ObjectCategory];
  }
  return CATEGORY_META.other;
}

export const ROOM_FLOOR_COLORS: Record<RoomType, string> = {
  living: '#D8C8B2',
  bedroom: '#D6CBB8',
  dining: '#D4C3AB',
  kitchen: '#D5D9DD',
  bathroom: '#CED7DC',
  office: '#CFC8BC',
  hallway: '#CCC6BC',
  terrace: '#B8B8B2',
  storage: '#C9CDD1',
  conference: '#C9C3B8',
  garage: '#BFC5CC',
  driveway: '#AEB5BE',
  garden: '#A5BC99',
  pool_deck: '#D6D0C4',
  laundry: '#CFD6DC',
  exterior: '#B5C2AD',
  industrial: '#C2C8CF',
};

const CATEGORY_ALIASES: Record<string, ObjectCategory> = {
  // Openings
  entry_door: 'door',
  sliding_door: 'door',
  french_door: 'door',
  glass_window: 'window',
  overhead_door: 'garage_door',
  rollup_door: 'garage_door',
  roll_up_door: 'garage_door',
  // Seating & sleeping
  couch: 'sofa',
  sectional: 'sofa',
  loveseat: 'sofa',
  lounge_chair: 'armchair',
  recliner: 'armchair',
  accent_chair: 'armchair',
  lounger: 'armchair',
  sun_lounger: 'armchair',
  bedside_table: 'nightstand',
  end_table: 'nightstand',
  // Tables & chairs
  table: 'dining_table',
  conference_table: 'dining_table',
  picnic_table: 'dining_table',
  pool_table: 'dining_table',
  billiard_table: 'dining_table',
  center_table: 'coffee_table',
  workstation: 'desk',
  office_desk: 'desk',
  workbench: 'desk',
  office_chair: 'chair',
  stool: 'chair',
  bar_stool: 'chair',
  // Kitchen & bath
  counter: 'kitchen_counter',
  countertop: 'kitchen_counter',
  cabinets: 'kitchen_counter',
  island: 'kitchen_island',
  range: 'stove',
  oven: 'stove',
  cooktop: 'stove',
  refrigerator: 'fridge',
  freezer: 'fridge',
  wash_basin: 'sink',
  basin: 'sink',
  wc: 'toilet',
  tub: 'bathtub',
  bath: 'bathtub',
  shower_stall: 'shower',
  // Storage & decor
  shelf: 'bookshelf',
  bookcase: 'bookshelf',
  tv: 'tv_unit',
  media_unit: 'tv_unit',
  closet: 'wardrobe',
  dresser: 'cabinet',
  sideboard: 'cabinet',
  credence: 'cabinet',
  credenza: 'cabinet',
  potted_plant: 'plant',
  carpet: 'rug',
  floor_lamp: 'lamp',
  pillar: 'column',
  steel_column: 'column',
  post: 'column',
  truss: 'beam',
  roof_truss: 'beam',
  steel_truss: 'beam',
  girder: 'beam',
  rafter: 'beam',
  steel_beam: 'beam',
  i_beam: 'beam',
  staircase: 'stairs',
  // Vehicles
  auto: 'car',
  automobile: 'car',
  vehicle: 'car',
  sedan: 'car',
  suv: 'car',
  coupe: 'car',
  hatchback: 'car',
  truck: 'car',
  pickup: 'car',
  van: 'car',
  minivan: 'car',
  jeep: 'car',
  convertible: 'car',
  wagon: 'car',
  parked_car: 'car',
  ev: 'car',
  electric_car: 'car',
  golf_cart: 'car',
  motorbike: 'motorcycle',
  moped: 'motorcycle',
  scooter: 'motorcycle',
  dirt_bike: 'motorcycle',
  bike: 'bicycle',
  cycle: 'bicycle',
  ebike: 'bicycle',
  mountain_bike: 'bicycle',
  // Utility & appliances
  washing_machine: 'washer',
  laundry_machine: 'washer',
  dishwasher: 'washer',
  tumble_dryer: 'dryer',
  hearth: 'fireplace',
  wood_stove: 'fireplace',
  chimney: 'fireplace',
  // Outdoor & landscape
  swimming_pool: 'pool',
  hot_tub: 'pool',
  jacuzzi: 'pool',
  spa: 'pool',
  pond: 'pool',
  palm: 'tree',
  palm_tree: 'tree',
  oak_tree: 'tree',
  pine_tree: 'tree',
  shrub: 'bush',
  hedge: 'bush',
  garden_bed: 'bush',
  park_bench: 'bench',
  outdoor_bench: 'bench',
  patio_bench: 'bench',
  railing: 'fence',
  gate: 'fence',
  balustrade: 'fence',
  umbrella: 'patio_umbrella',
  parasol: 'patio_umbrella',
  sun_umbrella: 'patio_umbrella',
  // Specialty
  grand_piano: 'piano',
  upright_piano: 'piano',
  keyboard: 'piano',
  treadmill: 'gym_equipment',
  elliptical: 'gym_equipment',
  exercise_bike: 'gym_equipment',
  weights: 'gym_equipment',
  bench_press: 'gym_equipment',
  // Catch-all custom items
  bbq: 'other',
  grill: 'other',
  fountain: 'other',
  sculpture: 'other',
  statue: 'other',
  trampoline: 'other',
  ac_unit: 'other',
  heater: 'other',
  generator: 'other',
  safe: 'other',
};

const VALID_ROOM_TYPES = new Set<RoomType>([
  'living',
  'bedroom',
  'kitchen',
  'dining',
  'bathroom',
  'office',
  'hallway',
  'terrace',
  'storage',
  'conference',
  'garage',
  'driveway',
  'garden',
  'pool_deck',
  'laundry',
  'exterior',
  'industrial',
]);

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function matchesWholeToken(cleaned: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|_)${escaped}(?:_|$)`).test(cleaned);
}

export function normalizeCategory(raw: unknown): ObjectCategory {
  if (typeof raw !== 'string') return 'other';
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!cleaned) return 'other';
  if (cleaned in CATEGORY_META) return cleaned as ObjectCategory;
  if (cleaned in CATEGORY_ALIASES) return CATEGORY_ALIASES[cleaned];

  // Match whole-word aliases before categories so specific phrases (e.g. garage_door, patio_umbrella, carpet) win
  const sortedAliases = Object.entries(CATEGORY_ALIASES).sort((a, b) => b[0].length - a[0].length);
  for (const [alias, target] of sortedAliases) {
    if (matchesWholeToken(cleaned, alias)) return target;
  }

  const sortedCategories = [...ALL_CATEGORIES]
    .filter((c) => c !== 'other')
    .sort((a, b) => b.length - a.length);
  for (const key of sortedCategories) {
    if (matchesWholeToken(cleaned, key)) return key;
  }

  return 'other';
}

export function normalizeRoomType(raw: unknown, name?: string): RoomType {
  const token = `${typeof raw === 'string' ? raw : ''} ${name ?? ''}`.toLowerCase();
  if (typeof raw === 'string' && VALID_ROOM_TYPES.has(raw as RoomType)) {
    return raw as RoomType;
  }
  if (token.includes('warehouse') || token.includes('factory') || token.includes('industrial') || token.includes('hangar') || token.includes('workshop') || token.includes('loading')) return 'industrial';
  if (token.includes('garage') || token.includes('carport') || token.includes('parking')) return 'garage';
  if (token.includes('driveway') || token.includes('drive')) return 'driveway';
  if (token.includes('pool')) return 'pool_deck';
  if (token.includes('garden') || token.includes('yard') || token.includes('lawn') || token.includes('courtyard')) return 'garden';
  if (token.includes('laundry') || token.includes('mudroom')) return 'laundry';
  if (token.includes('bed') || token.includes('master') || token.includes('suite')) return 'bedroom';
  if (token.includes('bath') || token.includes('restroom') || token.includes('wc') || token.includes('lav')) return 'bathroom';
  if (token.includes('kitchen') || token.includes('pantry')) return 'kitchen';
  if (token.includes('dining')) return 'dining';
  if (token.includes('conf') || token.includes('meeting')) return 'conference';
  if (token.includes('office') || token.includes('study') || token.includes('studio') || token.includes('work')) return 'office';
  if (token.includes('balcon') || token.includes('patio') || token.includes('terrace') || token.includes('deck') || token.includes('porch')) return 'terrace';
  if (token.includes('hall') || token.includes('corridor') || token.includes('entry') || token.includes('foyer')) return 'hallway';
  if (token.includes('exterior') || token.includes('outside') || token.includes('site')) return 'exterior';
  if (token.includes('closet') || token.includes('storage') || token.includes('utility')) return 'storage';
  return 'living';
}

function asFiniteNumber(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Number.parseFloat(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

/**
 * Vision models frequently return axis-aligned image bounds (width = X span, depth = Y span)
 * together with a 90°/270° facing angle (e.g. a TV unit hugging the left wall as
 * width: 14, depth: 100, rotation: 270). When rotated in 3D/2D, that swaps the object sideways.
 * Swap (width, depth) back to local unrotated coordinates when the aspect ratio clearly matches
 * the rotated orientation for naturally elongated categories.
 */
export function normalizeAiObjectAxes(
  category: ObjectCategory,
  width: number,
  depth: number,
  rotation: number
): { width: number; depth: number } {
  const rad = (rotation * Math.PI) / 180;
  const isQuarterTurn = Math.abs(Math.sin(rad)) > 0.7;
  if (!isQuarterTurn) return { width, depth };

  const meta = getCategoryMeta(category);
  const naturalRatio = meta.defaultW / Math.max(0.05, meta.defaultD);
  const observedRatio = width / Math.max(1, depth);

  // Only swap when the category has a clear non-square shape and observed dims are inverted relative to it.
  if (naturalRatio >= 1.35 && observedRatio <= 0.78) {
    return { width: depth, depth: width };
  }
  if (naturalRatio <= 0.74 && observedRatio >= 1.28) {
    return { width: depth, depth: width };
  }
  return { width, depth };
}

/**
 * Validates and normalizes raw JSON returned by the vision AI model into a clean FloorPlanLayout.
 */
export function normalizeLayoutPayload(
  raw: unknown,
  options?: { id?: string; name?: string; sourceImageDataUrl?: string }
): FloorPlanLayout {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Vision model did not return a valid layout object.');
  }

  const data = raw as Record<string, unknown>;
  const floorWidthM = clamp(asFiniteNumber(data.floorWidthM, 12), 4, 45);
  const floorDepthM = clamp(asFiniteNumber(data.floorDepthM, 9), 4, 45);
  const wallHeightM = clamp(asFiniteNumber(data.wallHeightM, 2.7), 2.1, 9.0);

  const rawRooms = (Array.isArray(data.rooms) ? data.rooms : []).slice(0, 40);
  const rooms: RoomZone[] = rawRooms
    .map((item, idx): RoomZone | null => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : `Room ${idx + 1}`;
      const x = clamp(asFiniteNumber(r.x, 0), 0, 990);
      const y = clamp(asFiniteNumber(r.y, 0), 0, 990);
      const width = clamp(asFiniteNumber(r.width, 200), 20, 1000 - x);
      const depth = clamp(asFiniteNumber(r.depth, 200), 20, 1000 - y);
      return {
        id: typeof r.id === 'string' && r.id ? r.id : `room-${idx + 1}`,
        name,
        type: normalizeRoomType(r.type, name),
        x,
        y,
        width,
        depth,
      };
    })
    .filter((r): r is RoomZone => r !== null);

  const rawWalls = (Array.isArray(data.walls) ? data.walls : []).slice(0, 140);
  const walls: WallSegment[] = rawWalls
    .map((item, idx): WallSegment | null => {
      if (!item || typeof item !== 'object') return null;
      const w = item as Record<string, unknown>;
      const x1 = clamp(asFiniteNumber(w.x1, 0), 0, 1000);
      const y1 = clamp(asFiniteNumber(w.y1, 0), 0, 1000);
      const x2 = clamp(asFiniteNumber(w.x2, 0), 0, 1000);
      const y2 = clamp(asFiniteNumber(w.y2, 0), 0, 1000);
      if (Math.hypot(x2 - x1, y2 - y1) < 12) return null;
      return {
        id: typeof w.id === 'string' && w.id ? w.id : `wall-${idx + 1}`,
        x1,
        y1,
        x2,
        y2,
        thickness: clamp(asFiniteNumber(w.thickness, w.exterior ? 0.22 : 0.14), 0.08, 0.5),
        height: clamp(asFiniteNumber(w.height, wallHeightM), 0.5, 9.0),
        exterior: Boolean(w.exterior),
      };
    })
    .filter((w): w is WallSegment => w !== null);

  const rawObjects = (Array.isArray(data.objects) ? data.objects : []).slice(0, 180);
  const objects: DetectedObject[] = rawObjects
    .map((item, idx): DetectedObject | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const rawCategory = normalizeCategory(o.category);
      // If the model returned 'other' or an unrecognized category, inspect its label for a better visual match (e.g. "Sedan" -> car, "Roof Truss" -> beam).
      const labelStr = typeof o.label === 'string' ? o.label.trim() : '';
      const category =
        rawCategory === 'other' && labelStr ? normalizeCategory(labelStr) : rawCategory;
      const meta = getCategoryMeta(category);
      const defaultPlanW = clamp((meta.defaultW / floorWidthM) * 1000, 18, 450);
      const defaultPlanD = clamp((meta.defaultD / floorDepthM) * 1000, 18, 450);
      const rawWidth = clamp(asFiniteNumber(o.width, defaultPlanW), 14, 920);
      const rawDepth = clamp(asFiniteNumber(o.depth, defaultPlanD), 14, 920);
      const x = clamp(asFiniteNumber(o.x, 500), 10, 990);
      const y = clamp(asFiniteNumber(o.y, 500), 10, 990);
      const height = clamp(asFiniteNumber(o.height, meta.defaultH), 0.02, 9.5);
      const rotation = ((asFiniteNumber(o.rotation, 0) % 360) + 360) % 360;
      const { width, depth } = normalizeAiObjectAxes(category, rawWidth, rawDepth, rotation);
      const confidence = clamp(asFiniteNumber(o.confidence, 0.86), 0.1, 1);
      const label = labelStr || meta.label;
      return {
        id: typeof o.id === 'string' && o.id ? o.id : `obj-${idx + 1}`,
        label,
        category,
        roomName: typeof o.roomName === 'string' && o.roomName.trim() ? o.roomName.trim() : undefined,
        x,
        y,
        width,
        depth,
        height,
        rotation,
        confidence,
        color:
          typeof o.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.color)
            ? o.color
            : meta.defaultColor,
        visible: true,
        source: 'vision-ai',
      };
    })
    .filter((o): o is DetectedObject => o !== null);

  if (walls.length === 0 && objects.length === 0 && rooms.length === 0) {
    throw new Error('No walls, rooms, or objects could be identified in this drawing.');
  }

  return {
    id: options?.id ?? `scan-${Date.now()}`,
    name:
      (typeof data.name === 'string' && data.name.trim()) ||
      options?.name ||
      'Scanned Floor Plan',
    subtitle: `${floorWidthM.toFixed(1)}m × ${floorDepthM.toFixed(1)}m · ${objects.length} detected objects`,
    floorWidthM,
    floorDepthM,
    wallHeightM,
    rooms,
    walls,
    objects,
    sourceImageDataUrl: options?.sourceImageDataUrl,
    sourceType: 'uploaded',
    analyzedAt: new Date().toISOString(),
    summary: typeof data.summary === 'string' ? data.summary.trim() : undefined,
  };
}
