import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AiServiceUnavailableError,
  createAiFailoverRouter,
} from '../../server/aiFailover.ts';

test('uses primary provider when healthy and does not call fallback', async () => {
  const router = createAiFailoverRouter();
  let claudeCalls = 0;

  const result = await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => 'gemini-ok',
    runClaude: async () => {
      claudeCalls += 1;
      return 'claude-ok';
    },
  });

  assert.equal(result.value, 'gemini-ok');
  assert.equal(result.providerUsed, 'gemini');
  assert.equal(result.fallbackUsed, false);
  assert.equal(claudeCalls, 0);
  assert.equal(router.getHealth().circuit, 'closed');
});

test('falls back immediately to secondary on primary rate limit or server error', async () => {
  const now = 1_000;
  const router = createAiFailoverRouter({
    baseCooldownMs: 30_000,
    now: () => now,
  });
  let geminiCalls = 0;
  let claudeCalls = 0;

  const first = await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      geminiCalls += 1;
      const err = new Error('429 RESOURCE_EXHAUSTED');
      (err as Error & { status?: number }).status = 429;
      throw err;
    },
    runClaude: async () => {
      claudeCalls += 1;
      return 'claude-fallback-1';
    },
  });

  assert.equal(first.value, 'claude-fallback-1');
  assert.equal(first.providerUsed, 'anthropic');
  assert.equal(first.fallbackUsed, true);
  assert.equal(geminiCalls, 1);
  assert.equal(claudeCalls, 1);
  assert.equal(router.getHealth().circuit, 'open');

  // Next call during cooldown skips primary and routes directly to fallback.
  const second = await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      geminiCalls += 1;
      return 'should-not-run';
    },
    runClaude: async () => {
      claudeCalls += 1;
      return 'claude-fallback-2';
    },
  });

  assert.equal(second.value, 'claude-fallback-2');
  assert.equal(second.fallbackUsed, true);
  assert.equal(geminiCalls, 1);
  assert.equal(claudeCalls, 2);
});

test('automatically retries primary after cooldown and restores circuit on recovery', async () => {
  let clock = 10_000;
  const router = createAiFailoverRouter({
    baseCooldownMs: 30_000,
    maxCooldownMs: 300_000,
    now: () => clock,
  });
  let primaryHealthy = false;
  let geminiCalls = 0;

  // Trigger severe failure to open circuit.
  await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      geminiCalls += 1;
      throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 });
    },
    runClaude: async () => 'fallback',
  });
  assert.equal(router.getHealth().circuit, 'open');

  // Advance clock past cooldown; primary recovers.
  clock += 30_001;
  primaryHealthy = true;

  const recovered = await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      geminiCalls += 1;
      if (!primaryHealthy) throw new Error('still down');
      return 'primary-restored';
    },
    runClaude: async () => 'fallback-unused',
  });

  assert.equal(recovered.value, 'primary-restored');
  assert.equal(recovered.providerUsed, 'gemini');
  assert.equal(recovered.fallbackUsed, false);
  assert.equal(geminiCalls, 2);
  assert.equal(router.getHealth().circuit, 'closed');
  assert.equal(router.getHealth().totalRecoveries, 1);
});

test('applies exponential backoff when half-open retry fails', async () => {
  let clock = 0;
  const router = createAiFailoverRouter({
    baseCooldownMs: 1_000,
    maxCooldownMs: 10_000,
    now: () => clock,
  });

  // First failure opens circuit for 1,000 ms.
  await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      throw new Error('503 UNAVAILABLE');
    },
    runClaude: async () => 'fb-1',
  });
  assert.equal(router.getHealth().openUntil, 1_000);

  // Move past first cooldown; retry fails -> backs off to 2,000 ms.
  clock = 1_000;
  await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      throw new Error('still failing');
    },
    runClaude: async () => 'fb-2',
  });
  assert.equal(router.getHealth().circuit, 'open');
  assert.equal(router.getHealth().openUntil, 3_000);

  // Move past second cooldown; retry fails -> backs off to 4,000 ms.
  clock = 3_000;
  await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      throw new Error('still failing');
    },
    runClaude: async () => 'fb-3',
  });
  assert.equal(router.getHealth().openUntil, 7_000);
});

test('falls back to secondary when primary times out', async () => {
  const router = createAiFailoverRouter({
    geminiTimeoutMs: 25,
    claudeTimeoutMs: 500,
  });

  const result = await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: () => new Promise<string>(() => {}),
    runClaude: async () => 'fallback-after-timeout',
  });

  assert.equal(result.value, 'fallback-after-timeout');
  assert.equal(result.providerUsed, 'anthropic');
  assert.equal(result.fallbackUsed, true);
  assert.equal(router.getHealth().circuit, 'open');
});

test('opens circuit only after reaching threshold for non-severe errors', async () => {
  const router = createAiFailoverRouter({ failureThreshold: 2 });

  await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      throw new Error('malformed json output');
    },
    runClaude: async () => 'fb-1',
  });
  assert.equal(router.getHealth().circuit, 'closed');
  assert.equal(router.getHealth().consecutiveFailures, 1);

  await router.execute({
    hasGemini: true,
    hasClaude: true,
    runGemini: async () => {
      throw new Error('malformed json output');
    },
    runClaude: async () => 'fb-2',
  });
  assert.equal(router.getHealth().circuit, 'open');
  assert.equal(router.getHealth().consecutiveFailures, 2);
});

test('returns generic error without provider names when both providers fail or are absent', async () => {
  const router = createAiFailoverRouter();

  await assert.rejects(
    () =>
      router.execute({
        hasGemini: true,
        hasClaude: true,
        runGemini: async () => {
          throw new Error('Gemini 500 error');
        },
        runClaude: async () => {
          throw new Error('Anthropic 529 overloaded');
        },
      }),
    (err: unknown) => {
      assert.ok(err instanceof AiServiceUnavailableError);
      assert.equal(err.status, 503);
      assert.doesNotMatch(err.message, /gemini|claude|anthropic/i);
      return true;
    }
  );

  await assert.rejects(
    () =>
      router.execute({
        hasGemini: false,
        hasClaude: false,
        runGemini: async () => 'x',
        runClaude: async () => 'y',
      }),
    (err: unknown) => {
      assert.ok(err instanceof AiServiceUnavailableError);
      assert.equal(err.status, 503);
      assert.doesNotMatch(err.message, /gemini|claude|anthropic/i);
      return true;
    }
  );
});

test('retries primary even while circuit is open when no fallback is configured', async () => {
  const router = createAiFailoverRouter({ baseCooldownMs: 30_000, now: () => 1_000 });
  let calls = 0;

  await assert.rejects(() =>
    router.execute({
      hasGemini: true,
      hasClaude: false,
      runGemini: async () => {
        calls += 1;
        throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 });
      },
      runClaude: async () => 'never-called',
    })
  );
  assert.equal(router.getHealth().circuit, 'open');

  const recovered = await router.execute({
    hasGemini: true,
    hasClaude: false,
    runGemini: async () => {
      calls += 1;
      return 'gemini-retried-ok';
    },
    runClaude: async () => 'never-called',
  });

  assert.equal(recovered.value, 'gemini-retried-ok');
  assert.equal(recovered.providerUsed, 'gemini');
  assert.equal(calls, 2);
  assert.equal(router.getHealth().circuit, 'closed');
});
