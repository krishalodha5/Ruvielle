import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  isValidEmail,
  isValidPassword,
  isValidUsername,
} from './authTypes.ts';
import {
  createStoreRepository,
  hashPassword,
  verifyPassword,
} from '../../server/store.ts';
import { SAMPLE_LAYOUTS } from './sampleLayouts.ts';

test('credential validators accept valid inputs and reject unsafe ones', () => {
  assert.equal(isValidUsername('alex_01'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(isValidUsername('bad user!'), false);

  assert.equal(isValidEmail('Owner@Example.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);

  assert.equal(isValidPassword('strongpass123'), true);
  assert.equal(isValidPassword('short'), false);
});

test('hashPassword and verifyPassword use random salts securely', () => {
  const h1 = hashPassword('correct-horse-battery');
  const h2 = hashPassword('correct-horse-battery');
  assert.notEqual(h1.salt, h2.salt);
  assert.notEqual(h1.hash, h2.hash);
  assert.equal(verifyPassword('correct-horse-battery', h1.salt, h1.hash), true);
  assert.equal(verifyPassword('wrong-password', h1.salt, h1.hash), false);
});

test('store repository persists users, revokes sessions on suspend, and isolates layouts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'planform-store-test-'));
  const storePath = path.join(tmpDir, 'store.json');

  try {
    const repo = createStoreRepository(storePath);
    const admin = repo.createUser({
      username: 'krisha',
      email: 'krishalodha5@gmail.com',
      password: 'AdminPassword123!',
      role: 'admin',
    });
    const user = repo.createUser({
      username: 'designer1',
      email: 'designer1@example.com',
      password: 'UserPassword123!',
      role: 'user',
    });

    assert.equal(repo.hasClaimedAdmin(), true);
    assert.equal(admin.role, 'admin');

    const userSession = repo.createSession(user.id);
    assert.equal(repo.resolveSession(userSession.token)?.id, user.id);

    // Save layout for user and verify admin sees summary while reload preserves data
    repo.saveUserLayout(user, { ...SAMPLE_LAYOUTS[0], id: 'saved_u1', sourceType: 'uploaded' });
    repo.addScanLog({
      userId: user.id,
      username: user.username,
      fileName: 'loft.png',
      provider: 'anthropic',
      model: 'claude-sonnet-5-6',
      status: 'success',
    });
    repo.updateSettings({
      visionProvider: 'anthropic',
      anthropicModel: 'claude-opus-5-6',
      allowSignups: false,
    });

    // Reload from disk to verify persistence
    const reloaded = createStoreRepository(storePath);
    assert.equal(reloaded.findUserByEmail('designer1@example.com')?.scanCount, 1);
    assert.equal(reloaded.listUserLayouts(user.id).length, 1);
    assert.equal(reloaded.listUserLayouts(admin.id).length, 0);
    assert.equal(reloaded.getSettings().visionProvider, 'anthropic');
    assert.equal(reloaded.getSettings().allowSignups, false);

    // Suspending immediately revokes session
    reloaded.updateUserStatus(user.id, 'suspended');
    assert.equal(reloaded.resolveSession(userSession.token), null);

    // Deleting user removes their layouts too
    assert.equal(reloaded.deleteUser(user.id), true);
    assert.equal(reloaded.listUserLayouts(user.id).length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('store repository falls back safely when primary path is not writable', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'planform-ro-test-'));
  const blockerFile = path.join(tmpDir, 'blocker');
  fs.writeFileSync(blockerFile, 'not a dir', 'utf8');
  const impossibleStorePath = path.join(blockerFile, 'store.json');

  try {
    const repo = createStoreRepository(impossibleStorePath);
    const admin = repo.createUser({
      username: 'owner_ok',
      email: 'krishalodha5@gmail.com',
      password: 'SafePassword123!',
      role: 'admin',
    });
    const session = repo.createSession(admin.id);
    assert.equal(repo.resolveSession(session.token)?.email, 'krishalodha5@gmail.com');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(path.join(os.tmpdir(), 'planform-data', 'planform-store.json'), { force: true });
  }
});
