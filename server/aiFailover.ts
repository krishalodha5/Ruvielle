export type CircuitState = 'closed' | 'open' | 'half_open';
export type InternalProvider = 'gemini' | 'anthropic';

export interface FailoverConfig {
  /** Number of consecutive non-severe primary failures before opening the circuit. */
  failureThreshold?: number;
  /** Initial cooldown before automatically retrying Gemini (ms). */
  baseCooldownMs?: number;
  /** Maximum cooldown cap with exponential backoff (ms). */
  maxCooldownMs?: number;
  /** Timeout for each Gemini primary call before failing over to Claude (ms). */
  geminiTimeoutMs?: number;
  /** Timeout for each Claude fallback call (ms). */
  claudeTimeoutMs?: number;
  /** Injectable clock for deterministic testing. */
  now?: () => number;
}

export interface FailoverHealthSnapshot {
  circuit: CircuitState;
  consecutiveFailures: number;
  openUntil: number;
  lastFailureAt: number | null;
  lastSuccessAt: number | null;
  totalFailovers: number;
  totalRecoveries: number;
}

export interface FailoverResult<T> {
  value: T;
  providerUsed: InternalProvider;
  fallbackUsed: boolean;
}

export class AiServiceUnavailableError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.name = 'AiServiceUnavailableError';
    this.status = status;
  }
}

export function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return err.name === 'TimeoutError' || err.name === 'AbortError' || /timeout|timed out/i.test(err.message);
}

export function isSeverePrimaryFailure(err: unknown): boolean {
  if (isTimeoutError(err)) return true;
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = Number((err as { status?: unknown }).status);
    if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
      return true;
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /RESOURCE_EXHAUSTED|UNAVAILABLE|OVERLOADED|RATE_LIMIT|ECONNREFUSED|ENOTFOUND|ECONNRESET|fetch failed|429|503|502|504/i.test(
    msg
  );
}

export function withTimeout<T>(
  work: () => Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return work();
  }
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${timeoutMs}ms`);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
    work().then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function createAiFailoverRouter(config: FailoverConfig = {}) {
  const failureThreshold = Math.max(1, config.failureThreshold ?? 2);
  const baseCooldownMs = Math.max(50, config.baseCooldownMs ?? 30_000);
  const maxCooldownMs = Math.max(baseCooldownMs, config.maxCooldownMs ?? 5 * 60_000);
  const geminiTimeoutMs = config.geminiTimeoutMs ?? 45_000;
  const claudeTimeoutMs = config.claudeTimeoutMs ?? 75_000;
  const nowFn = config.now ?? (() => Date.now());

  let circuit: CircuitState = 'closed';
  let consecutiveFailures = 0;
  let cooldownStep = 0;
  let openUntil = 0;
  let lastFailureAt: number | null = null;
  let lastSuccessAt: number | null = null;
  let totalFailovers = 0;
  let totalRecoveries = 0;

  function shouldTryPrimary(hasGemini: boolean, hasClaude = true): boolean {
    if (!hasGemini) return false;
    const now = nowFn();
    if (circuit === 'closed') return true;
    if (circuit === 'open') {
      if (now >= openUntil) {
        circuit = 'half_open';
        return true;
      }
      // If no fallback is configured, still allow retries to reach the primary provider.
      return !hasClaude;
    }
    return true;
  }

  function recordPrimarySuccess() {
    const wasDegraded = circuit !== 'closed';
    circuit = 'closed';
    consecutiveFailures = 0;
    cooldownStep = 0;
    openUntil = 0;
    lastSuccessAt = nowFn();
    if (wasDegraded) {
      totalRecoveries += 1;
      console.info('[ai-failover] Primary provider recovered and restored to active duty.');
    }
  }

  function recordPrimaryFailure(err: unknown) {
    const now = nowFn();
    lastFailureAt = now;
    consecutiveFailures += 1;
    const severe = isSeverePrimaryFailure(err);

    if (circuit === 'half_open' || severe || consecutiveFailures >= failureThreshold) {
      const waitMs = Math.min(maxCooldownMs, baseCooldownMs * Math.pow(2, cooldownStep));
      circuit = 'open';
      openUntil = now + waitMs;
      cooldownStep = Math.min(cooldownStep + 1, 5);
    }
  }

  function getHealth(): FailoverHealthSnapshot {
    return {
      circuit,
      consecutiveFailures,
      openUntil,
      lastFailureAt,
      lastSuccessAt,
      totalFailovers,
      totalRecoveries,
    };
  }

  async function execute<T>(params: {
    hasGemini: boolean;
    hasClaude: boolean;
    runGemini: () => Promise<T>;
    runClaude: () => Promise<T>;
    onPrimaryError?: (err: unknown, willFallback: boolean) => void;
    onFallbackError?: (err: unknown) => void;
  }): Promise<FailoverResult<T>> {
    const { hasGemini, hasClaude, runGemini, runClaude, onPrimaryError, onFallbackError } = params;

    if (!hasGemini && !hasClaude) {
      throw new AiServiceUnavailableError(
        'Drawing analysis is currently unavailable. Please try again later.',
        503
      );
    }

    const tryPrimary = shouldTryPrimary(hasGemini, hasClaude);
    let primaryErr: unknown = null;

    if (tryPrimary) {
      try {
        const value = await withTimeout(runGemini, geminiTimeoutMs, 'Primary vision call');
        recordPrimarySuccess();
        return { value, providerUsed: 'gemini', fallbackUsed: false };
      } catch (err: unknown) {
        primaryErr = err;
        recordPrimaryFailure(err);
        onPrimaryError?.(err, hasClaude);
        if (!hasClaude) {
          throw err;
        }
      }
    }

    if (hasClaude) {
      totalFailovers += 1;
      try {
        const value = await withTimeout(runClaude, claudeTimeoutMs, 'Fallback vision call');
        return { value, providerUsed: 'anthropic', fallbackUsed: true };
      } catch (fallbackErr: unknown) {
        onFallbackError?.(fallbackErr);
        // Preserve upstream status hint only for server logging; caller returns generic user message
        const combined = new AiServiceUnavailableError(
          'Drawing analysis is temporarily unavailable. Please try again in a moment.',
          503
        );
        if (primaryErr) {
          combined.cause = { primaryErr, fallbackErr };
        }
        throw combined;
      }
    }

    throw primaryErr ?? new AiServiceUnavailableError('Drawing analysis is currently unavailable.', 503);
  }

  return {
    execute,
    getHealth,
    shouldTryPrimary,
    recordPrimarySuccess,
    recordPrimaryFailure,
  };
}
