import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('the bridge URL loses its trailing slash and the address one canonical form', () => {
  const config = normalizeConfig({
    bridge_url: ' http://bridge.local:8765// ',
    address: 'AA:BB:CC:DD:EE:FF',
  });
  assert.equal(config.bridge_url, 'http://bridge.local:8765');
  assert.equal(config.address, 'aabbccddeeff');
  assert.equal(normalizeConfig({ address: 'aa-bb-cc-dd-ee-ff' }).address, config.address);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '600' });
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig falls back to the default for a missing numeric field', () => {
  assert.equal(normalizeConfig({}).poll_frequency, DEFAULT_CONFIG.poll_frequency);
});
