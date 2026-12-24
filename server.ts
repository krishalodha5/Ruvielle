import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  extractJsonObjectFromText,
  redactSecrets,
  sanitizeAnthropicModel,
} from './src/lib/aiProvider.ts';
import {
  isValidEmail,
  isValidPassword,
  isValidUsername,
  normalizeEmail,
  normalizeUsername,
} from './src/lib/authTypes.ts';
import { normalizeLayoutPayload } from './src/lib/layoutSchema.ts';
import {
  createStoreRepository,
  getAdminEmail,
  getEnvAdminPassword,
  timingSafeStringEqual,
  toPublicUser,
  toSavedLayoutSummary,
  verifyPassword,
  type StoredUserRecord,
} from './server/store.ts';
import {
  AiServiceUnavailableError,
  createAiFailoverRouter,
} from './server/aiFailover.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_BASE64_LENGTH = 10_500_000; // ~7.8 MB binary
const ANTHROPIC_MESSAGES_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

const store = createStoreRepository();
const aiFailover = createAiFailoverRouter({
  failureThreshold: 2,
  baseCooldownMs: 20_000,
  maxCooldownMs: 5 * 60_000,
  geminiTimeoutMs: 85_000,
  claudeTimeoutMs: 110_000,
});

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '14mb' }));

interface AuthenticatedRequest extends Request {
  authUser?: StoredUserRecord;
  sessionToken?: string;
}

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 5 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 15;

function checkAuthRateLimit(req: Request, keySuffix: string): boolean {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const key = `${ip}:${keySuffix}`;
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getGeminiApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return apiKey;
}

function getAnthropicApiKey(): string | null {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_ANTHROPIC_API_KEY') return null;
  return apiKey;
}

function getConfiguredAnthropicModel(): string {
  return sanitizeAnthropicModel(process.env.ANTHROPIC_MODEL);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const user = store.resolveSession(token);
  if (!user) {
    res.status(401).json({ error: 'Your session has expired or been revoked. Please sign in again.' });
    return;
  }
  req.authUser = user;
  req.sessionToken = token;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Admin access is required for this action.' });
    return;
  }
  next();
}

const LAYOUT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: 'Short descriptive title for the floor plan (e.g. "Two-Bedroom Apartment").',
    },
    summary: {
      type: 'string',
      description: 'One concise sentence summarizing the detected rooms and furniture layout.',
    },
    floorWidthM: {
      type: 'number',
      description: 'Estimated total drawing horizontal span in meters (between 5 and 40).',
    },
    floorDepthM: {
      type: 'number',
      description: 'Estimated total drawing vertical span in meters (between 5 and 40).',
    },
    wallHeightM: {
      type: 'number',
      description: 'Typical interior ceiling/wall height in meters (typically 2.6 to 3.2).',
    },
    rooms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          type: {
            type: 'string',
            enum: [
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
            ],
          },
          x: { type: 'number', description: 'Top-left X normalized 0..1000' },
          y: { type: 'number', description: 'Top-left Y normalized 0..1000' },
          width: { type: 'number', description: 'Width normalized 0..1000' },
          depth: { type: 'number', description: 'Height/depth normalized 0..1000' },
        },
        required: ['name', 'type', 'x', 'y', 'width', 'depth'],
      },
    },
    walls: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          x1: { type: 'number', description: 'Start X normalized 0..1000' },
          y1: { type: 'number', description: 'Start Y normalized 0..1000' },
          x2: { type: 'number', description: 'End X normalized 0..1000' },
          y2: { type: 'number', description: 'End Y normalized 0..1000' },
          thickness: { type: 'number', description: 'Wall thickness in meters (0.12 to 0.28)' },
          exterior: { type: 'boolean' },
        },
        required: ['x1', 'y1', 'x2', 'y2', 'exterior'],
      },
    },
    objects: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: {
            type: 'string',
            description: 'Specific concise object name (e.g. "Sedan", "SUV", "Garage Door", "Steel Truss", "Oak Tree", "BBQ Grill").',
          },
          category: {
            type: 'string',
            enum: [
              'door',
              'window',
              'garage_door',
              'sofa',
              'armchair',
              'bed',
              'nightstand',
              'dining_table',
              'coffee_table',
              'desk',
              'chair',
              'kitchen_counter',
              'kitchen_island',
              'stove',
              'fridge',
              'sink',
              'toilet',
              'bathtub',
              'shower',
              'vanity',
              'cabinet',
              'bookshelf',
              'tv_unit',
              'wardrobe',
              'plant',
              'rug',
              'lamp',
              'column',
              'beam',
              'stairs',
              'car',
              'motorcycle',
              'bicycle',
              'washer',
              'dryer',
              'fireplace',
              'pool',
              'tree',
              'bush',
              'bench',
              'fence',
              'patio_umbrella',
              'piano',
              'gym_equipment',
              'other',
            ],
          },
          roomName: { type: 'string' },
          x: { type: 'number', description: 'Center X normalized 0..1000' },
          y: { type: 'number', description: 'Center Y normalized 0..1000' },
          width: { type: 'number', description: 'Horizontal footprint width normalized 0..1000' },
          depth: { type: 'number', description: 'Vertical footprint depth normalized 0..1000' },
          height: { type: 'number', description: 'Realistic height in meters (e.g. car ≈ 1.5, tree ≈ 3.2, warehouse wall ≈ 6.0)' },
          rotation: {
            type: 'number',
            description: 'Orientation in degrees clockwise (0 = front facing south/+Y in 2D image, 90 = west/-X, 180 = north/-Y, 270 = east/+X).',
          },
          confidence: { type: 'number', description: 'Detection confidence 0.1 to 1.0' },
        },
        required: ['label', 'category', 'x', 'y', 'width', 'depth', 'rotation', 'confidence'],
      },
    },
  },
  required: ['name', 'floorWidthM', 'floorDepthM', 'rooms', 'walls', 'objects'],
};

const VISION_SYSTEM_INSTRUCTION = `You are a precision architectural CAD, site-plan, and floor-plan vision parser.
Given any 2D floor plan, architectural drawing, hand sketch, blueprint, site layout, OR 3D isometric/perspective wireframe CAD drawing:
1. If the input is a 3D isometric/axonometric/perspective wireframe (such as a warehouse, factory, hall, or multi-bay steel frame), mentally rectify/flatten it into a clean orthogonal top-down floor plan footprint (x, y in 0..1000) instead of tracing skewed perspective lines.
2. Overall scale (floorWidthM, floorDepthM, wallHeightM). Use visible dimensions or standard references (door ≈ 0.9m, car ≈ 1.9m × 4.5m, loading bay ≈ 3.5–4.5m, warehouse ceiling ≈ 5–8m) to calibrate realistic meters.
3. Room & site zones (rooms[], max 30): top-left (x, y) and (width, depth) in 0..1000. Include interior rooms, garages, driveways, gardens, yards, patios, decks, balconies, porches, pool decks, laundry, closets/storage, hallways, staircases, and industrial/warehouse bays (type "industrial").
4. Wall centerlines (walls[], max 70): straight merged segments (x1, y1) → (x2, y2) in 0..1000. Trace exterior perimeter walls and major interior partitions only — do NOT output individual roof truss struts or window mullions as walls.
5. Exhaustive room-by-room object inventory (objects[], max 120) — scan EVERY room and outdoor zone systematically and emit EVERY individual visible object separately (do NOT skip small chairs, bar stools, sinks, toilets, doors, or windows!):
   - Openings: EVERY door (interior swing doors, entry, double, pocket, sliding glass), EVERY window/curtain-wall run, and EVERY garage_door.
   - Kitchen: counter runs, island / breakfast counter, stove/cooktop, fridge, sink, AND every individual bar stool / counter chair (category "chair").
   - Dining & Living / Lounge: dining_table AND EVERY individual dining chair (category "chair"), sofa/sectional segments, every armchair, coffee_table, rug, tv_unit/media console, fireplace, lamp, plant, bookshelf, cabinet.
   - Bedrooms & Closets: bed, BOTH nightstands, wardrobe/closet, desk, chair, tv_unit, dresser/cabinet.
   - Bathrooms & Laundry: toilet, sink, vanity, shower, bathtub, washer, dryer, linen cabinet.
   - Circulation & Structure: stairs, column, overhead steel roof trusses as "beam".
   - Vehicles & Outdoor: car, motorcycle, bicycle, pool, tree, bush, bench, fence, patio_umbrella, outdoor dining table & EVERY outdoor chair/lounger, grill/specialty items (category "other" with concise label).
6. Coordinate accuracy & orientation: keep footprints clean inside 0..1000. Return width = horizontal X span and depth = vertical Y span on the image (axis-aligned), and rotation = facing direction clockwise (0 = front facing south/+Y, 90 = west/-X, 180 = north/-Y, 270 = east/+X).
Return valid JSON matching the schema only.`;

interface AnthropicContentBlock {
  type?: string;
  name?: string;
  input?: unknown;
  text?: string;
}

interface AnthropicMessagesResponse {
  content?: AnthropicContentBlock[];
  error?: { type?: string; message?: string };
}

async function analyzeWithAnthropic(params: {
  apiKey: string;
  model: string;
  cleanMime: string;
  cleanBase64: string;
  safeHint: string;
}): Promise<unknown> {
  const { apiKey, model, cleanMime, cleanBase64, safeHint } = params;
  // Anthropic Messages API enforces a 5 MB per-image limit.
  const callMessagesApi = async (forceTool: boolean) => {
    const response = await fetch(ANTHROPIC_MESSAGES_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model,
        max_tokens: 12288,
        system: VISION_SYSTEM_INSTRUCTION,
        ...(forceTool
          ? {
              tools: [
                {
                  name: 'extract_floor_plan',
                  description:
                    'Return the extracted floor plan, walls, rooms, and objects as structured JSON.',
                  input_schema: LAYOUT_JSON_SCHEMA,
                },
              ],
              tool_choice: { type: 'tool', name: 'extract_floor_plan' },
            }
          : {}),
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: cleanMime,
                  data: cleanBase64,
                },
              },
              {
                type: 'text',
                text: forceTool
                  ? `Analyze this 2D drawing (${safeHint}) room by room and extract ALL indoor and outdoor rooms/zones, wall segments, and EVERY individual visible object separately (every door, window, garage door, dining chair, breakfast bar stool, outdoor chair, sofa, armchair, coffee table, rug, bed, nightstand, wardrobe/closet, TV unit, kitchen counter/island, stove, fridge, sink, washer, dryer, toilet, shower, bathtub, vanity, stairs, plant, lamp, vehicle, pool, tree, bush, bench, fence, umbrella, beam/truss, and unlisted items as "other"). Use axis-aligned 0..1000 width/depth coordinates. Call extract_floor_plan with the complete layout.`
                  : `Analyze this 2D drawing (${safeHint}) room by room and return ONLY valid JSON matching the floor-plan schema (name, summary, floorWidthM, floorDepthM, wallHeightM, rooms[], walls[], objects[]) with EVERY individual chair, stool, door, window, appliance, fixture, furniture piece, vehicle, and outdoor feature in axis-aligned 0..1000 coordinates.`,
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(100_000),
    });

    const payload = (await response.json().catch(() => ({}))) as AnthropicMessagesResponse;
    return { response, payload };
  };

  let { response, payload } = await callMessagesApi(true);
  if (
    !response.ok &&
    response.status === 400 &&
    /tool_choice|thinking/i.test(String(payload?.error?.message ?? ''))
  ) {
    ({ response, payload } = await callMessagesApi(false));
  }

  if (!response.ok) {
    const upstreamMsg = redactSecrets(
      typeof payload?.error?.message === 'string'
        ? payload.error.message
        : `Anthropic API returned status ${response.status}.`
    );
    const err = new Error(upstreamMsg) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  const blocks = Array.isArray(payload.content) ? payload.content : [];
  const toolBlock = blocks.find(
    (b) =>
      b.type === 'tool_use' &&
      b.name === 'extract_floor_plan' &&
      b.input &&
      typeof b.input === 'object'
  );
  if (toolBlock?.input) {
    return toolBlock.input;
  }

  const textBlock = blocks.find(
    (b) => b.type === 'text' && typeof b.text === 'string' && b.text.trim()
  );
  if (textBlock?.text) {
    return extractJsonObjectFromText(textBlock.text);
  }

  const emptyErr = new Error(
    'Vision model returned an empty response. Please try a clearer drawing image.'
  ) as Error & {
    status?: number;
  };
  emptyErr.status = 502;
  throw emptyErr;
}

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const direct = (interaction as { output_text?: unknown }).output_text;
  if (typeof direct === 'string' && direct.trim()) {
    return direct.trim();
  }
  const steps = (interaction as { steps?: unknown }).steps;
  if (Array.isArray(steps)) {
    const chunks: string[] = [];
    for (const step of steps) {
      if (!step || typeof step !== 'object') continue;
      const content = (step as { content?: unknown }).content;
      const type = (step as { type?: unknown }).type;
      if (type !== 'model_output' && !Array.isArray(content)) continue;
      if (Array.isArray(content)) {
        for (const item of content) {
          if (
            item &&
            typeof item === 'object' &&
            (item as { type?: unknown }).type === 'text' &&
            typeof (item as { text?: unknown }).text === 'string'
          ) {
            chunks.push((item as { text: string }).text);
          }
        }
      }
    }
    return chunks.join('').trim();
  }
  return '';
}

async function analyzeWithGemini(params: {
  cleanMime: string;
  cleanBase64: string;
  safeHint: string;
}): Promise<unknown> {
  const { cleanMime, cleanBase64, safeHint } = params;
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('Primary vision key is not configured.') as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: VISION_SYSTEM_INSTRUCTION,
    input: [
      {
        type: 'image',
        mime_type: cleanMime,
        data: cleanBase64,
      },
      {
        type: 'text',
        text: `Analyze this 2D drawing (${safeHint}) room by room and extract ALL indoor and outdoor rooms/zones, wall segments, and EVERY individual visible object separately (do not skip any door, window, garage door, dining chair, breakfast bar stool, outdoor chair, sofa, armchair, coffee table, rug, bed, nightstand, wardrobe/closet, TV unit, kitchen counter/island, stove, fridge, sink, washer, dryer, toilet, shower, bathtub, vanity, stairs, plant, lamp, vehicle, pool, tree, bush, bench, fence, umbrella, beam/truss, or unlisted item as "other"). Use axis-aligned 0..1000 width/depth image coordinates.`,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: LAYOUT_JSON_SCHEMA,
    },
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const outputText = extractInteractionText(interaction);
  if (!outputText) {
    const err = new Error('Empty primary model response.') as Error & { status?: number };
    err.status = 502;
    throw err;
  }

  try {
    return JSON.parse(outputText);
  } catch {
    return extractJsonObjectFromText(outputText);
  }
}

// ---------- Public Health & Auth Routes ----------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/status', (_req, res) => {
  const settings = store.getSettings();
  const envConfigured = Boolean(getEnvAdminPassword());
  res.json({
    adminClaimed: store.hasClaimedAdmin(),
    adminEnvConfigured: envConfigured,
    adminEmailHint: getAdminEmail(),
    allowSignups: settings.allowSignups,
  });
});

app.post('/api/auth/claim-admin', (req, res) => {
  if (!checkAuthRateLimit(req, 'claim-admin')) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    return;
  }

  if (getEnvAdminPassword() || store.hasClaimedAdmin()) {
    res.status(403).json({ error: 'The admin account is already configured.' });
    return;
  }

  const { username, email, password } = (req.body ?? {}) as {
    username?: unknown;
    email?: unknown;
    password?: unknown;
  };
  const cleanEmail = normalizeEmail(email);
  const cleanUsername = normalizeUsername(username);
  const adminEmail = getAdminEmail();

  if (cleanEmail !== adminEmail) {
    res.status(403).json({ error: `Admin setup must use the configured owner email (${adminEmail}).` });
    return;
  }
  if (!isValidUsername(cleanUsername)) {
    res.status(400).json({ error: 'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.' });
    return;
  }
  if (!isValidPassword(password)) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (store.findUserByUsername(cleanUsername)) {
    res.status(409).json({ error: 'That username is already taken.' });
    return;
  }

  try {
    const admin = store.createUser({
      username: cleanUsername,
      email: cleanEmail,
      password,
      role: 'admin',
    });
    store.recordLogin(admin.id);
    const session = store.createSession(admin.id);
    res.status(201).json({
      token: session.token,
      user: toPublicUser(admin),
    });
  } catch (err: unknown) {
    const message = redactSecrets(err instanceof Error ? err.message : 'Unable to create admin account.');
    console.error('[claim-admin] Error:', message);
    res.status(500).json({ error: `Could not create admin account: ${message}` });
  }
});

app.post('/api/auth/register', (req, res) => {
  if (!checkAuthRateLimit(req, 'register')) {
    res.status(429).json({ error: 'Too many sign-up attempts. Please wait a few minutes and try again.' });
    return;
  }

  const settings = store.getSettings();
  if (!settings.allowSignups) {
    res.status(403).json({ error: 'New account registrations are currently paused by the administrator.' });
    return;
  }

  const { username, email, password } = (req.body ?? {}) as {
    username?: unknown;
    email?: unknown;
    password?: unknown;
  };
  const cleanEmail = normalizeEmail(email);
  const cleanUsername = normalizeUsername(username);

  if (!isValidUsername(cleanUsername)) {
    res.status(400).json({
      error: 'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.',
    });
    return;
  }
  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!isValidPassword(password)) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  if (cleanEmail === getAdminEmail()) {
    res.status(403).json({ error: 'This email is reserved for the app administrator.' });
    return;
  }
  if (store.findUserByEmail(cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  if (store.findUserByUsername(cleanUsername)) {
    res.status(409).json({ error: 'This username is already taken.' });
    return;
  }

  try {
    const user = store.createUser({
      username: cleanUsername,
      email: cleanEmail,
      password,
      role: 'user',
    });
    store.recordLogin(user.id);
    const session = store.createSession(user.id);
    res.status(201).json({
      token: session.token,
      user: toPublicUser(user),
    });
  } catch (err: unknown) {
    const message = redactSecrets(err instanceof Error ? err.message : 'Unable to create account.');
    console.error('[register] Error:', message);
    res.status(500).json({ error: `Could not create account: ${message}` });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, email, password } = (req.body ?? {}) as {
    identifier?: unknown;
    email?: unknown;
    password?: unknown;
  };
  const rawId = typeof identifier === 'string' && identifier.trim() ? identifier : email;
  const cleanId = typeof rawId === 'string' ? rawId.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!checkAuthRateLimit(req, `login:${cleanId.slice(0, 40)}`)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
    return;
  }

  if (!cleanId || !rawPassword) {
    res.status(400).json({ error: 'Please enter your email or username and password.' });
    return;
  }

  // Env ADMIN_PASSWORD overrides any claimed hash for the owner email
  const envAdminPass = getEnvAdminPassword();
  const adminEmail = getAdminEmail();
  const existingAdmin = store.findUserByEmail(adminEmail);
  const matchesAdminIdentifier =
    cleanId === adminEmail ||
    (existingAdmin && cleanId === existingAdmin.username.toLowerCase());

  if (envAdminPass && matchesAdminIdentifier && timingSafeStringEqual(rawPassword, envAdminPass)) {
    const admin = store.ensureEnvAdminRecord({
      email: adminEmail,
      password: envAdminPass,
    });
    const session = store.createSession(admin.id);
    res.json({
      token: session.token,
      user: toPublicUser(admin),
    });
    return;
  }

  const user = store.findUserByIdentifier(cleanId);
  if (!user || !verifyPassword(rawPassword, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email/username or password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ error: 'This account has been suspended by the administrator.' });
    return;
  }

  try {
    store.recordLogin(user.id);
    const session = store.createSession(user.id);
    res.json({
      token: session.token,
      user: toPublicUser(user),
    });
  } catch (err: unknown) {
    const message = redactSecrets(err instanceof Error ? err.message : 'Unable to sign in.');
    console.error('[login] Error:', message);
    res.status(500).json({ error: `Could not complete sign-in: ${message}` });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: toPublicUser(req.authUser!) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.sessionToken) {
    store.revokeSession(req.sessionToken);
  }
  res.json({ ok: true });
});

// ---------- Authenticated User Layouts ----------

app.get('/api/layouts', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ layouts: store.listUserLayouts(req.authUser!.id) });
});

app.post('/api/layouts', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const normalized = normalizeLayoutPayload((req.body ?? {}).layout);
    const saved = store.saveUserLayout(req.authUser!, normalized);
    res.status(201).json({ layout: saved.layout });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid layout data.';
    res.status(400).json({ error: message });
  }
});

app.delete('/api/layouts/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const deleted = store.deleteUserLayout(req.authUser!.id, req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Saved layout not found.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Authenticated Drawing Analysis (Background Server Secrets Only) ----------

app.post('/api/analyze-drawing', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const { imageBase64, mimeType, fileName } = (req.body ?? {}) as {
    imageBase64?: unknown;
    mimeType?: unknown;
    fileName?: unknown;
  };

  if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
    res.status(400).json({ error: 'Please provide a valid drawing image to analyze.' });
    return;
  }

  let cleanMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : 'image/png';
  let cleanBase64 = imageBase64.trim();

  const dataUrlMatch = cleanBase64.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    cleanMime = dataUrlMatch[1].toLowerCase();
    cleanBase64 = dataUrlMatch[2];
  }

  if (cleanMime === 'image/jpg') {
    cleanMime = 'image/jpeg';
  }

  if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
    res.status(400).json({
      error: 'Unsupported image format. Please upload a PNG, JPG, or WebP drawing.',
    });
    return;
  }

  if (cleanBase64.length > MAX_BASE64_LENGTH) {
    res.status(413).json({
      error: 'Drawing image is too large. Please upload an image smaller than 7 MB.',
    });
    return;
  }

  const safeHint = typeof fileName === 'string' ? fileName.slice(0, 80) : 'floor-plan';
  const hasGemini = Boolean(getGeminiApiKey());
  const anthropicKey = getAnthropicApiKey();
  const hasClaude = Boolean(anthropicKey);
  const anthropicModel = getConfiguredAnthropicModel();

  try {
    const result = await aiFailover.execute({
      hasGemini,
      hasClaude,
      runGemini: () =>
        analyzeWithGemini({
          cleanMime,
          cleanBase64,
          safeHint,
        }),
      runClaude: () =>
        analyzeWithAnthropic({
          apiKey: anthropicKey!,
          model: anthropicModel,
          cleanMime,
          cleanBase64,
          safeHint,
        }),
      onPrimaryError: (err, willFallback) => {
        const msg = redactSecrets(err instanceof Error ? err.message : String(err));
        console.warn(
          willFallback
            ? `[ai-failover] Primary vision request failed (${msg}); switching automatically to fallback.`
            : `[ai-failover] Primary vision request failed (${msg}); no fallback configured.`
        );
      },
      onFallbackError: (err) => {
        const msg = redactSecrets(err instanceof Error ? err.message : String(err));
        console.error(`[ai-failover] Fallback vision request failed: ${msg}`);
      },
    });

    store.addScanLog({
      userId: user.id,
      username: user.username,
      fileName: safeHint,
      provider: result.providerUsed,
      model: result.providerUsed === 'anthropic' ? anthropicModel : 'gemini-helium',
      status: 'success',
    });

    // Intentionally omit provider/model identifiers from client response.
    res.json({ layout: result.value });
  } catch (err: unknown) {
    const cause =
      err instanceof Error && 'cause' in err && err.cause && typeof err.cause === 'object'
        ? (err.cause as { primaryErr?: unknown; fallbackErr?: unknown })
        : null;
    const primaryMsg = cause?.primaryErr
      ? redactSecrets(cause.primaryErr instanceof Error ? cause.primaryErr.message : String(cause.primaryErr))
      : '';
    const fallbackMsg = cause?.fallbackErr
      ? redactSecrets(cause.fallbackErr instanceof Error ? cause.fallbackErr.message : String(cause.fallbackErr))
      : '';
    const topMsg = redactSecrets(
      err instanceof Error ? err.message : 'Drawing analysis failed.'
    );
    console.error('[analyze-drawing] Request failed:', {
      fileName: safeHint,
      bytes: cleanBase64.length,
      mime: cleanMime,
      error: topMsg,
      ...(primaryMsg ? { primary: primaryMsg.slice(0, 200) } : {}),
      ...(fallbackMsg ? { fallback: fallbackMsg.slice(0, 200) } : {}),
    });

    store.addScanLog({
      userId: user.id,
      username: user.username,
      fileName: safeHint,
      provider: 'gemini',
      model: 'auto-failover',
      status: 'error',
      detail: 'Analysis failed',
    });

    if (err instanceof AiServiceUnavailableError) {
      res.status(err.status).json({
        error: 'Drawing analysis is temporarily unavailable. Please try again in a moment.',
      });
      return;
    }

    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    if (status === 429) {
      res.status(429).json({
        error: 'The analyzer is temporarily busy. Please try again in a moment.',
      });
      return;
    }

    res.status(503).json({
      error: 'Drawing analysis is temporarily unavailable. Please try again in a moment.',
    });
  }
});

// ---------- Owner-Only Admin Dashboard Routes ----------

app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  const s = store.getState();
  const activeUsers = s.users.filter((u) => u.status === 'active').length;
  const serviceReady = Boolean(getGeminiApiKey() || getAnthropicApiKey());
  res.json({
    stats: {
      totalUsers: s.users.length,
      activeUsers,
      suspendedUsers: s.users.length - activeUsers,
      totalScans: s.scanLogs.length,
      totalSavedLayouts: s.layouts.length,
      serviceReady,
    },
    users: s.users.map(toPublicUser),
    settings: {
      allowSignups: s.settings.allowSignups,
      serviceReady,
      adminEmail: getAdminEmail(),
    },
    scanLogs: s.scanLogs.slice(0, 100).map((entry) => ({
      id: entry.id,
      userId: entry.userId,
      username: entry.username,
      fileName: entry.fileName,
      status: entry.status,
      detail: entry.detail,
      createdAt: entry.createdAt,
    })),
    layouts: s.layouts.slice(0, 100).map(toSavedLayoutSummary),
  });
});

app.post('/api/admin/users', requireAuth, requireAdmin, (req, res) => {
  const { username, email, password } = (req.body ?? {}) as {
    username?: unknown;
    email?: unknown;
    password?: unknown;
  };
  const cleanEmail = normalizeEmail(email);
  const cleanUsername = normalizeUsername(username);

  if (!isValidUsername(cleanUsername)) {
    res.status(400).json({
      error: 'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.',
    });
    return;
  }
  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!isValidPassword(password)) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (store.findUserByEmail(cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  if (store.findUserByUsername(cleanUsername)) {
    res.status(409).json({ error: 'This username is already taken.' });
    return;
  }

  const user = store.createUser({
    username: cleanUsername,
    email: cleanEmail,
    password,
    role: 'user',
  });
  res.status(201).json({ user: toPublicUser(user) });
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const targetId = req.params.id;
  const { status } = (req.body ?? {}) as { status?: unknown };
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'Status must be "active" or "suspended".' });
    return;
  }
  const target = store.findUserById(targetId);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.id === req.authUser!.id || target.role === 'admin') {
    res.status(400).json({ error: 'The administrator account cannot be suspended.' });
    return;
  }
  const updated = store.updateUserStatus(targetId, status);
  res.json({ user: updated ? toPublicUser(updated) : null });
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const targetId = req.params.id;
  const target = store.findUserById(targetId);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.id === req.authUser!.id || target.role === 'admin') {
    res.status(400).json({ error: 'The administrator account cannot be deleted.' });
    return;
  }
  store.deleteUser(targetId);
  res.json({ ok: true });
});

app.patch('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
  const { allowSignups } = (req.body ?? {}) as {
    allowSignups?: unknown;
  };

  const updates: {
    allowSignups?: boolean;
  } = {};

  if (typeof allowSignups === 'boolean') {
    updates.allowSignups = allowSignups;
  }

  const next = store.updateSettings(updates);
  const serviceReady = Boolean(getGeminiApiKey() || getAnthropicApiKey());
  res.json({
    settings: {
      allowSignups: next.allowSignups,
      serviceReady,
      adminEmail: getAdminEmail(),
    },
  });
});

app.delete('/api/admin/layouts/:id', requireAuth, requireAdmin, (req, res) => {
  const deleted = store.deleteAnyLayout(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Saved layout not found.' });
    return;
  }
  res.json({ ok: true });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const message = redactSecrets(
    err instanceof Error ? err.message : 'Unexpected server error.'
  );
  console.error(`[server-error] ${req.method} ${req.path}:`, message);
  if (req.path.startsWith('/api')) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: `Request failed: ${message}`,
    });
    return;
  }
  next(err);
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ruvielle server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
