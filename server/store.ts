import {
  ANTHROPIC_MODEL_OPTIONS,
  DEFAULT_ANTHROPIC_MODEL,
  type VisionProviderMode,
} from '../src/lib/aiProvider.ts';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  PublicUser,
  SavedLayoutSummary,
  ScanLogEntry,
  UserRole,
  UserStatus,
} from '../src/lib/authTypes.ts';
import type { FloorPlanLayout } from '../src/lib/layoutSchema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export { ANTHROPIC_MODEL_OPTIONS, DEFAULT_ANTHROPIC_MODEL };

export interface StoredUserRecord {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
  scanCount: number;
}

export interface StoredSessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoredLayoutRecord {
  id: string;
  ownerId: string;
  ownerUsername: string;
  layout: FloorPlanLayout;
  createdAt: string;
}

export interface AppSettingsRecord {
  visionProvider: VisionProviderMode;
  anthropicModel: string;
  allowSignups: boolean;
}

export interface PlanformStore {
  version: 1;
  users: StoredUserRecord[];
  sessions: StoredSessionRecord[];
  layouts: StoredLayoutRecord[];
  scanLogs: ScanLogEntry[];
  settings: AppSettingsRecord;
}

const DEFAULT_ADMIN_EMAIL = 'krishalodha5@gmail.com';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SCAN_LOGS = 200;
const MAX_SAVED_LAYOUTS = 200;
const MAX_USER_LAYOUTS = 25;

export function getAdminEmail(): string {
  const fromEnv = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (fromEnv && fromEnv.includes('@')) return fromEnv;
  return DEFAULT_ADMIN_EMAIL;
}

export function getEnvAdminPassword(): string | null {
  const raw = process.env.ADMIN_PASSWORD;
  if (!raw || raw.trim().length < 4) return null;
  return raw;
}

export function normalizeVisionProviderMode(raw: unknown): VisionProviderMode {
  if (raw === 'gemini' || raw === 'anthropic' || raw === 'auto') return raw;
  return 'auto';
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const chosenSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, chosenSalt, 64).toString('hex');
  return { salt: chosenSalt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function toPublicUser(user: StoredUserRecord): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    scanCount: user.scanCount,
  };
}

export function toSavedLayoutSummary(record: StoredLayoutRecord): SavedLayoutSummary {
  return {
    id: record.id,
    ownerId: record.ownerId,
    ownerUsername: record.ownerUsername,
    name: record.layout.name,
    roomCount: record.layout.rooms.length,
    wallCount: record.layout.walls.length,
    objectCount: record.layout.objects.length,
    floorWidthM: record.layout.floorWidthM,
    floorDepthM: record.layout.floorDepthM,
    createdAt: record.createdAt,
  };
}

function defaultSettings(): AppSettingsRecord {
  const envProvider = normalizeVisionProviderMode(process.env.VISION_PROVIDER?.trim().toLowerCase());
  const envModel = process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL;
  return {
    visionProvider: envProvider,
    anthropicModel: envModel,
    allowSignups: true,
  };
}

function emptyStore(): PlanformStore {
  return {
    version: 1,
    users: [],
    sessions: [],
    layouts: [],
    scanLogs: [],
    settings: defaultSettings(),
  };
}

function isDirWritable(dir: string): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.probe-${crypto.randomBytes(4).toString('hex')}`);
    fs.writeFileSync(probe, 'ok', { encoding: 'utf8', mode: 0o600 });
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

export function resolveStoreFilePath(customPath?: string): string {
  if (customPath) return customPath;
  const envDir = process.env.PLANFORM_DATA_DIR?.trim();
  const candidates = [
    ...(envDir ? [envDir] : []),
    path.resolve(__dirname, '..', 'data'),
    path.join(os.tmpdir(), 'planform-data'),
  ];
  for (const dir of candidates) {
    if (isDirWritable(dir)) {
      return path.join(dir, 'planform-store.json');
    }
  }
  return path.join(os.tmpdir(), 'planform-data', 'planform-store.json');
}

export function createStoreRepository(customFilePath?: string) {
  let filePath = resolveStoreFilePath(customFilePath);
  let dirPath = path.dirname(filePath);
  let diskWritable = isDirWritable(dirPath);

  let state: PlanformStore = emptyStore();

  function load() {
    try {
      if (!fs.existsSync(filePath)) {
        state = emptyStore();
        return;
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PlanformStore>;
      state = {
        version: 1,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        layouts: Array.isArray(parsed.layouts) ? parsed.layouts : [],
        scanLogs: Array.isArray(parsed.scanLogs) ? parsed.scanLogs : [],
        settings: {
          visionProvider: normalizeVisionProviderMode(
            parsed.settings?.visionProvider ?? process.env.VISION_PROVIDER?.trim().toLowerCase()
          ),
          anthropicModel:
            typeof parsed.settings?.anthropicModel === 'string' &&
            parsed.settings.anthropicModel.trim()
              ? parsed.settings.anthropicModel.trim()
              : process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL,
          allowSignups:
            typeof parsed.settings?.allowSignups === 'boolean'
              ? parsed.settings.allowSignups
              : true,
        },
      };
      pruneExpiredSessions(false);
    } catch {
      state = emptyStore();
    }
  }

  function writeAtomic(targetPath: string, data: string) {
    const targetDir = path.dirname(targetPath);
    fs.mkdirSync(targetDir, { recursive: true });
    const tmpPath = `${targetPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, data, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, targetPath);
  }

  function persist() {
    const serialized = JSON.stringify(state, null, 2);
    if (diskWritable) {
      try {
        writeAtomic(filePath, serialized);
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[store] Primary store write failed, falling back to temp dir:', msg);
      }
    }

    const fallbackPath = path.join(os.tmpdir(), 'planform-data', 'planform-store.json');
    if (fallbackPath !== filePath) {
      try {
        writeAtomic(fallbackPath, serialized);
        filePath = fallbackPath;
        dirPath = path.dirname(fallbackPath);
        diskWritable = true;
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[store] Fallback temp store write failed; running in memory:', msg);
        diskWritable = false;
      }
    } else {
      diskWritable = false;
    }
  }

  function pruneExpiredSessions(save = true) {
    const now = Date.now();
    const before = state.sessions.length;
    state.sessions = state.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    if (save && state.sessions.length !== before) {
      persist();
    }
  }

  load();

  return {
    getState: () => state,

    hasClaimedAdmin(): boolean {
      const adminEmail = getAdminEmail();
      return state.users.some((u) => u.role === 'admin' || u.email === adminEmail);
    },

    findUserByEmail(email: string): StoredUserRecord | undefined {
      const target = email.trim().toLowerCase();
      return state.users.find((u) => u.email === target);
    },

    findUserByUsername(username: string): StoredUserRecord | undefined {
      const target = username.trim().toLowerCase();
      return state.users.find((u) => u.username.toLowerCase() === target);
    },

    findUserByIdentifier(identifier: string): StoredUserRecord | undefined {
      const target = identifier.trim().toLowerCase();
      return state.users.find(
        (u) => u.email === target || u.username.toLowerCase() === target
      );
    },

    findUserById(id: string): StoredUserRecord | undefined {
      return state.users.find((u) => u.id === id);
    },

    createUser(params: {
      username: string;
      email: string;
      password: string;
      role: UserRole;
    }): StoredUserRecord {
      const cleanEmail = params.email.trim().toLowerCase();
      const cleanUsername = params.username.trim();
      const { salt, hash } = hashPassword(params.password);
      const record: StoredUserRecord = {
        id: `usr_${crypto.randomBytes(8).toString('hex')}`,
        username: cleanUsername,
        email: cleanEmail,
        role: params.role,
        status: 'active',
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
        scanCount: 0,
      };
      state.users.push(record);
      persist();
      return record;
    },

    ensureEnvAdminRecord(params?: { username?: string; email?: string; password?: string }): StoredUserRecord {
      const adminEmail = params?.email?.trim().toLowerCase() || getAdminEmail();
      const existing = state.users.find((u) => u.email === adminEmail);
      if (existing) {
        existing.role = 'admin';
        existing.status = 'active';
        existing.lastLoginAt = new Date().toISOString();
        persist();
        return existing;
      }
      const fallbackPass = params?.password || crypto.randomBytes(24).toString('base64url');
      const baseName = params?.username?.trim() || adminEmail.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') || 'admin';
      const created = this.createUser({
        username: baseName.length >= 3 ? baseName.slice(0, 32) : 'owner',
        email: adminEmail,
        password: fallbackPass,
        role: 'admin',
      });
      created.lastLoginAt = new Date().toISOString();
      persist();
      return created;
    },

    recordLogin(userId: string) {
      const u = state.users.find((item) => item.id === userId);
      if (u) {
        u.lastLoginAt = new Date().toISOString();
        persist();
      }
    },

    updateUserStatus(userId: string, status: UserStatus): StoredUserRecord | null {
      const u = state.users.find((item) => item.id === userId);
      if (!u) return null;
      u.status = status;
      if (status === 'suspended') {
        state.sessions = state.sessions.filter((s) => s.userId !== userId);
      }
      persist();
      return u;
    },

    deleteUser(userId: string): boolean {
      const before = state.users.length;
      state.users = state.users.filter((u) => u.id !== userId);
      if (state.users.length === before) return false;
      state.sessions = state.sessions.filter((s) => s.userId !== userId);
      state.layouts = state.layouts.filter((l) => l.ownerId !== userId);
      persist();
      return true;
    },

    createSession(userId: string): { token: string; expiresAt: string } {
      pruneExpiredSessions(false);
      const token = generateSessionToken();
      const now = Date.now();
      const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
      state.sessions.push({
        tokenHash: hashSessionToken(token),
        userId,
        createdAt: new Date(now).toISOString(),
        expiresAt,
      });
      if (state.sessions.length > 500) {
        state.sessions = state.sessions.slice(-500);
      }
      persist();
      return { token, expiresAt };
    },

    resolveSession(token: string): StoredUserRecord | null {
      if (!token || token.length < 16) return null;
      const hash = hashSessionToken(token);
      const session = state.sessions.find((s) => s.tokenHash === hash);
      if (!session) return null;
      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        pruneExpiredSessions(true);
        return null;
      }
      const user = state.users.find((u) => u.id === session.userId);
      if (!user || user.status !== 'active') return null;
      return user;
    },

    revokeSession(token: string) {
      const hash = hashSessionToken(token);
      const before = state.sessions.length;
      state.sessions = state.sessions.filter((s) => s.tokenHash !== hash);
      if (state.sessions.length !== before) {
        persist();
      }
    },

    addScanLog(entry: Omit<ScanLogEntry, 'id' | 'createdAt'>) {
      const u = state.users.find((item) => item.id === entry.userId);
      if (u && entry.status === 'success') {
        u.scanCount += 1;
      }
      state.scanLogs.unshift({
        ...entry,
        id: `scan_${crypto.randomBytes(6).toString('hex')}`,
        createdAt: new Date().toISOString(),
      });
      if (state.scanLogs.length > MAX_SCAN_LOGS) {
        state.scanLogs = state.scanLogs.slice(0, MAX_SCAN_LOGS);
      }
      persist();
    },

    getSettings(): AppSettingsRecord {
      return { ...state.settings };
    },

    updateSettings(partial: Partial<AppSettingsRecord>): AppSettingsRecord {
      if (partial.visionProvider) {
        state.settings.visionProvider = normalizeVisionProviderMode(partial.visionProvider);
      }
      if (typeof partial.anthropicModel === 'string' && partial.anthropicModel.trim()) {
        state.settings.anthropicModel = partial.anthropicModel.trim();
      }
      if (typeof partial.allowSignups === 'boolean') {
        state.settings.allowSignups = partial.allowSignups;
      }
      persist();
      return { ...state.settings };
    },

    listUserLayouts(ownerId: string): FloorPlanLayout[] {
      return state.layouts
        .filter((r) => r.ownerId === ownerId)
        .map((r) => r.layout);
    },

    saveUserLayout(user: StoredUserRecord, layout: FloorPlanLayout): StoredLayoutRecord {
      const existingIdx = state.layouts.findIndex(
        (r) => r.id === layout.id && r.ownerId === user.id
      );
      const trimmedLayout: FloorPlanLayout = {
        ...layout,
        // Keep image data URL only when reasonably sized
        sourceImageDataUrl:
          layout.sourceImageDataUrl && layout.sourceImageDataUrl.length < 900_000
            ? layout.sourceImageDataUrl
            : undefined,
      };
      const record: StoredLayoutRecord = {
        id: layout.id,
        ownerId: user.id,
        ownerUsername: user.username,
        layout: trimmedLayout,
        createdAt: existingIdx >= 0 ? state.layouts[existingIdx].createdAt : new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        state.layouts[existingIdx] = record;
      } else {
        state.layouts.unshift(record);
      }
      // Enforce per-user and global caps
      const own = state.layouts.filter((r) => r.ownerId === user.id);
      if (own.length > MAX_USER_LAYOUTS) {
        const dropIds = new Set(own.slice(MAX_USER_LAYOUTS).map((r) => r.id));
        state.layouts = state.layouts.filter((r) => !(r.ownerId === user.id && dropIds.has(r.id)));
      }
      if (state.layouts.length > MAX_SAVED_LAYOUTS) {
        state.layouts = state.layouts.slice(0, MAX_SAVED_LAYOUTS);
      }
      persist();
      return record;
    },

    deleteUserLayout(ownerId: string, layoutId: string): boolean {
      const before = state.layouts.length;
      state.layouts = state.layouts.filter((r) => !(r.ownerId === ownerId && r.id === layoutId));
      if (state.layouts.length === before) return false;
      persist();
      return true;
    },

    deleteAnyLayout(layoutId: string): boolean {
      const before = state.layouts.length;
      state.layouts = state.layouts.filter((r) => r.id !== layoutId);
      if (state.layouts.length === before) return false;
      persist();
      return true;
    },
  };
}
