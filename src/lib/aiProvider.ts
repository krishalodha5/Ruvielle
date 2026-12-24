export type VisionProviderMode = 'auto' | 'gemini' | 'anthropic';

export interface AnthropicModelOption {
  id: string;
  label: string;
  note: string;
}

export const ANTHROPIC_MODEL_OPTIONS: AnthropicModelOption[] = [
  {
    id: 'claude-sonnet-5-6',
    label: 'Claude Sonnet 5.6',
    note: 'Balanced speed and spatial accuracy',
  },
  {
    id: 'claude-opus-5-6',
    label: 'Claude Opus 5.6',
    note: 'Best accuracy for dense CAD drawings',
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    note: 'Fastest and lowest cost per scan',
  },
];

export const DEFAULT_ANTHROPIC_MODEL = ANTHROPIC_MODEL_OPTIONS[0].id;
export const CUSTOM_MODEL_SENTINEL = '__custom__';

const SAFE_MODEL_RE = /^[a-z0-9][a-z0-9.-]{2,63}$/i;
const SECRET_REDACT_RE = /(sk-ant-[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]{12,})/g;

export function sanitizeAnthropicModel(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_ANTHROPIC_MODEL;
  const trimmed = raw.trim();
  if (!SAFE_MODEL_RE.test(trimmed)) return DEFAULT_ANTHROPIC_MODEL;
  return trimmed;
}

export function isValidAnthropicModelId(raw: string): boolean {
  return SAFE_MODEL_RE.test(raw.trim());
}

export function redactSecrets(text: string): string {
  return text.replace(SECRET_REDACT_RE, '[REDACTED]');
}

export function extractJsonObjectFromText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Empty response text');
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Could not locate JSON object in response');
  }
}
