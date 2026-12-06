import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeLiveData, readLiveData, writeSetpoint } from '../src/ironos.js';
import { normalizeConfig } from '../src/config.js';
import { config, installBridge, liveData } from './helpers.js';

test('decodeLiveData converts the raw values', () => {
  const reading = decodeLiveData(liveData({ tip: 318, setpoint: 320, mode: 1, power: 40 }));
  assert.equal(reading.tip_temperature, 318);
  assert.equal(reading.setpoint, 320);
  assert.equal(reading.voltage, 20.5);
  assert.equal(reading.handle_temperature, 28.1);
  assert.equal(reading.power, 40);
  assert.equal(reading.mode, 'soldering');
  assert.equal(reading.mode_label.fr, 'Soudure');
});

test('decodeLiveData rejects a truncated or non numeric payload', () => {
  assert.throws(() => decodeLiveData([1, 2, 3]), /Unexpected live data/);
  assert.throws(() => decodeLiveData(undefined), /Unexpected live data/);
  assert.throws(() => decodeLiveData(liveData().map(() => 'x')), /Unexpected live data/);
});

test('readLiveData queries the bridge for the configured iron', async () => {
  const bridge = installBridge();
  const reading = await readLiveData(config);
  assert.equal(reading.mode, 'idle');
  assert.equal(bridge.requests[0].url, 'http://bridge.local:8765/pinecil/aabbccddeeff/live');
});

test('a bridge error or a missing configuration fails with a clear message', async () => {
  const bridge = installBridge();
  bridge.failWith = 502;
  await assert.rejects(readLiveData(config), /HTTP 502/);
  await assert.rejects(readLiveData(normalizeConfig({ address: 'aa' })), /bridge URL/);
  await assert.rejects(readLiveData(normalizeConfig({ bridge_url: 'http://x' })), /address/);
});

test('writeSetpoint posts the rounded value and refuses a value out of range', async () => {
  const bridge = installBridge();
  assert.equal(await writeSetpoint(config, 320.4), 320);
  assert.equal(bridge.requests[0].method, 'POST');
  assert.deepEqual(JSON.parse(bridge.requests[0].body), { celsius: 320 });
  await assert.rejects(writeSetpoint(config, 5), /between/);
  await assert.rejects(writeSetpoint(config, 900), /between/);
  await assert.rejects(writeSetpoint(config, 'hot'), /between/);
  assert.equal(bridge.requests.length, 1, 'nothing sent for an invalid value');
});
