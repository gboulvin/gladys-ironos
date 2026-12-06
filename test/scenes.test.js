import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  MODE_CHANGED_TRIGGER,
  TEMPERATURE_REACHED_TRIGGER,
  pinecil,
} from '../src/devices/pinecil.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { config, installBridge, liveData } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

// Every key of the event data must be declared (a filter or a variable), or
// the core silently drops it; values must be primitives.
function assertDeclared(event) {
  const trigger = declarationOf('scene_triggers', event.key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const [key, value] of Object.entries(event.data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object', `data.${key} must be a primitive`);
  }
}

test('the first reading fires nothing, a mode change fires mode_changed once', async () => {
  const bridge = installBridge(liveData({ mode: 0 }));
  const gladys = createFakeGladys();
  await pinecil.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'nothing to compare with yet');

  await pinecil.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'same mode, no event');

  bridge.live = liveData({ mode: 1, tip: 100 });
  await pinecil.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, MODE_CHANGED_TRIGGER);
  assert.equal(event.data.mode, 'soldering');
  assert.equal(event.data.previous_mode, 'idle');
  assert.equal(event.data.device, pinecil.deviceExternalId(gladys, config));
  assertDeclared(event);
  const options = declarationOf('scene_triggers', MODE_CHANGED_TRIGGER).fields.find(
    (field) => field.key === 'mode',
  ).options;
  assert.ok(options.some((option) => option.value === event.data.mode));
});

test('temperature_reached fires when the tip gets to the setpoint, not while it stays there', async () => {
  const bridge = installBridge(liveData({ mode: 1, tip: 100, setpoint: 320 }));
  const gladys = createFakeGladys();
  await pinecil.onPoll(gladys, config);
  bridge.live = liveData({ mode: 1, tip: 318, setpoint: 320 });
  await pinecil.onPoll(gladys, config);
  const reached = gladys.fake.sceneEvents.filter((e) => e.key === TEMPERATURE_REACHED_TRIGGER);
  assert.equal(reached.length, 1);
  assert.equal(reached[0].data.temperature, 318);
  assert.equal(reached[0].data.setpoint, 320);
  assertDeclared(reached[0]);

  await pinecil.onPoll(gladys, config);
  assert.equal(
    gladys.fake.sceneEvents.filter((e) => e.key === TEMPERATURE_REACHED_TRIGGER).length,
    1,
  );
});

test('set_setpoint writes the iron and returns the declared outputs', async () => {
  const bridge = installBridge();
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.set_setpoint(gladys, {
    fields: { temperature: 280 },
    config,
  });
  assert.deepEqual(outputs, { setpoint: 280 });
  assert.deepEqual(JSON.parse(bridge.requests[0].body), { celsius: 280 });
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('set_setpoint fails on an unreachable bridge, so the scene logs it', async () => {
  const bridge = installBridge();
  bridge.failWith = 500;
  await assert.rejects(
    SCENE_ACTIONS.set_setpoint(createFakeGladys(), { fields: { temperature: 280 }, config }),
    /HTTP 500/,
  );
});

test('refresh returns the declared outputs and fires no event', async () => {
  const bridge = installBridge(liveData({ mode: 0 }));
  const gladys = createFakeGladys();
  await SCENE_ACTIONS.refresh(gladys, { config });
  bridge.live = liveData({ mode: 1, tip: 320 });
  const outputs = await SCENE_ACTIONS.refresh(gladys, { config });
  assert.deepEqual(outputs, { tip_temperature: 320, setpoint: 320, status: 'soldering' });
  assert.deepEqual(gladys.fake.sceneEvents, [], 'an action never fires a trigger');
  const declared = keysOf(declarationOf('scene_actions', 'refresh').outputs);
  for (const key of Object.keys(outputs)) {
    assert.ok(declared.includes(key), `output "${key}" is not declared`);
  }
});
