export type UserRole = 'admin' | 'user';
export type UserStatus = 'active' | 'suspended';
export type VisionProviderMode = 'auto' | 'gemini' | 'anthropic';

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  lastLoginAt?: string;
  scanCount: number;
}

export interface AuthStatusResponse {
  adminClaimed: boolean;
  adminEnvConfigured: boolean;
  adminEmailHint: string;
  allowSignups: boolean;
}

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalScans: number;
  totalSavedLayouts: number;
  serviceReady: boolean;
}

export interface AdminSettingsView {
  allowSignups: boolean;
  serviceReady: boolean;
  adminEmail: string;
}

export interface ScanLogEntry {
  id: string;
  userId: string;
  username: string;
  fileName: string;
  status: 'success' | 'error';
  detail?: string;
  createdAt: string;
  provider?: string;
  model?: string;
}

export interface SavedLayoutSummary {
  id: string;
  ownerId: string;
  ownerUsername: string;
  name: string;
  roomCount: number;
  wallCount: number;
  objectCount: number;
  floorWidthM: number;
  floorDepthM: number;
  createdAt: string;
}

const USERNAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function normalizeUsername(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : '';
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_RE.test(raw.trim());
}

export function isValidEmail(raw: string): boolean {
  const clean = raw.trim().toLowerCase();
  return clean.length <= 160 && EMAIL_RE.test(clean);
}

export function isValidPassword(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length >= 8 && raw.length <= 128;
}
