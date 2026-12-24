import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ANTHROPIC_MODEL,
  extractJsonObjectFromText,
  isValidAnthropicModelId,
  redactSecrets,
  sanitizeAnthropicModel,
} from './aiProvider.ts';

test('sanitizeAnthropicModel accepts valid Claude IDs and blocks unsafe values', () => {
  assert.equal(sanitizeAnthropicModel('claude-sonnet-5-6'), 'claude-sonnet-5-6');
  assert.equal(sanitizeAnthropicModel('claude-opus-5-6'), 'claude-opus-5-6');
  assert.equal(sanitizeAnthropicModel('  claude-haiku-5-5  '), 'claude-haiku-5-5');
  assert.equal(sanitizeAnthropicModel('../etc/passwd'), DEFAULT_ANTHROPIC_MODEL);
  assert.equal(sanitizeAnthropicModel('model with spaces'), DEFAULT_ANTHROPIC_MODEL);
  assert.equal(isValidAnthropicModelId('claude-sonnet-5-6'), true);
  assert.equal(isValidAnthropicModelId('http://evil.example'), false);
});

test('redactSecrets scrubs Anthropic and Gemini key patterns', () => {
  const anthropicSecret = 'sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ1234';
  const geminiSecret = 'AIzaSyFakeKeyValue1234567890ABCDEF';
  const redacted = redactSecrets(`Keys: ${anthropicSecret} and ${geminiSecret}`);
  assert.equal(redacted.includes(anthropicSecret), false);
  assert.equal(redacted.includes(geminiSecret), false);
  assert.equal(redacted, 'Keys: [REDACTED] and [REDACTED]');
});

test('extractJsonObjectFromText handles plain JSON and fenced code blocks', () => {
  assert.deepEqual(extractJsonObjectFromText('{"name":"Studio","rooms":[]}'), {
    name: 'Studio',
    rooms: [],
  });
  assert.deepEqual(
    extractJsonObjectFromText('Here is the layout:\n```json\n{"name":"Loft"}\n```'),
    { name: 'Loft' }
  );
  assert.throws(() => extractJsonObjectFromText('no json here'));
});
