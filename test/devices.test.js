import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { pinecil } from '../src/devices/pinecil.js';
import { normalizeConfig } from '../src/config.js';
import { config, installBridge, liveData } from './helpers.js';

const gladys = createFakeGladys();
const ironId = () => pinecil.deviceExternalId(gladys, config);

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string', 'key must be a string');
    assert.equal(typeof bp.deviceExternalId, 'function', 'deviceExternalId must be a function');
    assert.equal(typeof bp.buildDevice, 'function', 'buildDevice must be a function');
  }
});

test('nothing is published until an iron is configured', () => {
  assert.deepEqual(buildDiscoveredDevices(gladys, normalizeConfig()), []);
});

test('the external id comes from the address, whatever the way it was typed', () => {
  const typed = normalizeConfig({ address: 'aa-bb-cc-dd-ee-ff' });
  assert.equal(pinecil.deviceExternalId(gladys, typed), ironId());
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    assert.equal(device.features.length, 6);
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('only the setpoint is writable', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  const writable = device.features.filter((feature) => !feature.read_only);
  assert.deepEqual(
    writable.map((feature) => feature.external_id),
    [gladys.externalIds('pinecil', config.address).feature('setpoint')],
  );
});

test('the iron is polled once a minute, as Gladys requires', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.should_poll, true);
  assert.ok(Object.values(DEVICE_POLL_FREQUENCIES).includes(device.poll_frequency));
});

test('a poll publishes the six states of the iron', async () => {
  installBridge(liveData({ tip: 150, setpoint: 320, mode: 1, power: 35 }));
  const fresh = createFakeGladys();
  await pinecil.onPoll(fresh, config);
  const id = (key) => `${ironId()}:${key}`;
  assert.equal(fresh.fake.lastState(id('tip_temperature')), 150);
  assert.equal(fresh.fake.lastState(id('setpoint')), 320);
  assert.equal(fresh.fake.lastState(id('voltage')), 20.5);
  assert.equal(fresh.fake.lastState(id('handle_temperature')), 28.1);
  assert.equal(fresh.fake.lastState(id('power')), 35);
  assert.equal(fresh.fake.states.at(-1).text, 'Soldering');
});

test('writing the setpoint reaches the bridge and is published back', async () => {
  const bridge = installBridge();
  const fresh = createFakeGladys();
  const feature = { external_id: `${ironId()}:setpoint` };
  await pinecil.onSetValue(fresh, { feature, value: 300, config });
  assert.deepEqual(JSON.parse(bridge.requests[0].body), { celsius: 300 });
  assert.equal(fresh.fake.lastState(feature.external_id), 300);
  await assert.rejects(
    pinecil.onSetValue(fresh, { feature: { external_id: `${ironId()}:power` }, value: 1, config }),
    /read-only/,
  );
});

test('findBlueprintByDevice routes by external id', () => {
  assert.equal(findBlueprintByDevice(gladys, { external_id: ironId() }, config), pinecil);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }, config), undefined);
});

test('the poller reads a device at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  installBridge();
  const fresh = createFakeGladys();
  const pollDevice = createPoller();
  const iron = { external_id: ironId() };
  const everyFiveMinutes = normalizeConfig({ ...config, poll_frequency: 300 });

  assert.equal(await pollDevice(fresh, iron, everyFiveMinutes), true, 'the first poll reads');
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(fresh, iron, everyFiveMinutes), false, `skipped at ${minute}`);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(fresh, iron, everyFiveMinutes), true, 'read again at 5 min');
});

test('the poller retries a failed read at the next poll', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const bridge = installBridge();
  const pollDevice = createPoller();
  const iron = { external_id: ironId() };
  bridge.failWith = 503;
  await assert.rejects(pollDevice(gladys, iron, config), /HTTP 503/);
  bridge.failWith = undefined;
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(gladys, iron, config), true, 'not delayed by the failure');
});

test('the test_connection action reports the reading in four languages', async () => {
  installBridge(liveData({ tip: 40 }));
  const message = await pinecil.actions.test_connection(createFakeGladys(), { config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /40/);
  }
});
