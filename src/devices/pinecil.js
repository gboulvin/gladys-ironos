// -----------------------------------------------------------------------------
// Device type: PINECIL (soldering iron running IronOS).
//
// Read-only sensors (tip and handle temperature, input voltage, power, status)
// refreshed by polling, plus one writable feature: the setpoint.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { SETPOINT_MAX, SETPOINT_MIN, readLiveData, writeSetpoint } from '../ironos.js';

const DEVICE_TYPE = 'pinecil';
const logger = createLogger({ name: DEVICE_TYPE });

// Scene trigger keys this device fires (declared in the manifest).
export const MODE_CHANGED_TRIGGER = 'mode_changed';
export const TEMPERATURE_REACHED_TRIGGER = 'temperature_reached';

// The tip counts as "at temperature" within this many °C of the setpoint.
const REACHED_TOLERANCE = 5;

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  TIP_TEMPERATURE: 'tip_temperature',
  SETPOINT: 'setpoint',
  VOLTAGE: 'voltage',
  HANDLE_TEMPERATURE: 'handle_temperature',
  POWER: 'power',
  STATUS: 'status',
};

// Last reading and what the triggers compare against: kept in memory, a
// restart simply forgets it (the first reading then fires nothing).
let latest;
let previousMode;
let wasReached;

/** Last reading of the iron, or `undefined` before the first one. */
export function getLatestReading() {
  return latest;
}

/** Forget everything read so far (config change, tests). */
export function resetReadings() {
  latest = undefined;
  previousMode = undefined;
  wasReached = undefined;
}

function isReached(reading) {
  return (
    (reading.mode === 'soldering' || reading.mode === 'boost') &&
    Math.abs(reading.tip_temperature - reading.setpoint) <= REACHED_TOLERANCE
  );
}

// Read the iron and publish every value in a single request. Triggers are only
// fired on a poll, never as a consequence of a scene or widget action.
async function readAndPublish(gladys, config, { fireEvents }) {
  const ids = gladys.externalIds(DEVICE_TYPE, config.address);
  const reading = await readLiveData(config);
  logger.info(`Read: tip ${reading.tip_temperature}/${reading.setpoint}°C, ${reading.mode}`);
  await gladys.publishStates([
    {
      device_feature_external_id: ids.feature(FEATURE.TIP_TEMPERATURE),
      state: reading.tip_temperature,
    },
    { device_feature_external_id: ids.feature(FEATURE.SETPOINT), state: reading.setpoint },
    { device_feature_external_id: ids.feature(FEATURE.VOLTAGE), state: reading.voltage },
    {
      device_feature_external_id: ids.feature(FEATURE.HANDLE_TEMPERATURE),
      state: reading.handle_temperature,
    },
    { device_feature_external_id: ids.feature(FEATURE.POWER), state: reading.power },
    { device_feature_external_id: ids.feature(FEATURE.STATUS), text: reading.mode_label.en },
  ]);

  const reached = isReached(reading);
  if (fireEvents) {
    if (previousMode !== undefined && previousMode !== reading.mode) {
      await gladys.publishSceneEvent(MODE_CHANGED_TRIGGER, {
        device: ids.device,
        mode: reading.mode,
        previous_mode: previousMode,
      });
    }
    if (wasReached === false && reached) {
      await gladys.publishSceneEvent(TEMPERATURE_REACHED_TRIGGER, {
        device: ids.device,
        temperature: reading.tip_temperature,
        setpoint: reading.setpoint,
      });
    }
  }
  latest = reading;
  previousMode = reading.mode;
  wasReached = reached;
  return reading;
}

/** Read and publish now, without firing any scene trigger. */
export function refreshReading(gladys, config) {
  return readAndPublish(gladys, config, { fireEvents: false });
}

/** Write the setpoint, then publish it. Resolves the applied value. */
export async function applySetpoint(gladys, config, celsius) {
  const applied = await writeSetpoint(config, celsius);
  const ids = gladys.externalIds(DEVICE_TYPE, config.address);
  await gladys.publishStates([
    { device_feature_external_id: ids.feature(FEATURE.SETPOINT), state: applied },
  ]);
  return applied;
}

const sensor = (name, ids, key, category, type, unit, min, max) => ({
  name,
  external_id: ids.feature(key),
  category,
  type,
  ...(unit ? { unit } : {}),
  min,
  max,
  read_only: true, // sensor: no action possible
  has_feedback: false,
  keep_history: true, // keep history to draw charts
});

export const pinecil = {
  key: DEVICE_TYPE,
  sceneTriggers: [MODE_CHANGED_TRIGGER, TEMPERATURE_REACHED_TRIGGER],

  // Without an address there is no iron to publish yet.
  deviceExternalId(gladys, config) {
    return config.address ? gladys.externalIds(DEVICE_TYPE, config.address).device : null;
  },

  buildDevice(gladys, config) {
    if (!config.address) {
      return null;
    }
    const ids = gladys.externalIds(DEVICE_TYPE, config.address);
    const { SENSOR } = DEVICE_FEATURE_TYPES;
    const { CELSIUS, VOLT, WATT } = DEVICE_FEATURE_UNITS;
    return {
      name: 'Pinecil',
      external_id: ids.device,
      // Gladys calls onPoll for a device published with a `poll_frequency`:
      // the user's own refresh interval is applied by the poll dispatcher
      // (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        sensor(
          'Tip temperature',
          ids,
          FEATURE.TIP_TEMPERATURE,
          DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
          SENSOR.DECIMAL,
          CELSIUS,
          0,
          SETPOINT_MAX,
        ),
        {
          name: 'Setpoint',
          external_id: ids.feature(FEATURE.SETPOINT),
          category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
          type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
          unit: CELSIUS,
          min: SETPOINT_MIN,
          max: SETPOINT_MAX,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
        sensor(
          'Input voltage',
          ids,
          FEATURE.VOLTAGE,
          DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
          DEVICE_FEATURE_TYPES.ENERGY_SENSOR.VOLTAGE,
          VOLT,
          0,
          30,
        ),
        sensor(
          'Handle temperature',
          ids,
          FEATURE.HANDLE_TEMPERATURE,
          DEVICE_FEATURE_CATEGORIES.DEVICE_TEMPERATURE_SENSOR,
          SENSOR.DECIMAL,
          CELSIUS,
          -20,
          120,
        ),
        sensor(
          'Power',
          ids,
          FEATURE.POWER,
          DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
          DEVICE_FEATURE_TYPES.ENERGY_SENSOR.POWER,
          WATT,
          0,
          120,
        ),
        // A text feature has no range: min and max are 0 (still mandatory).
        sensor(
          'Status',
          ids,
          FEATURE.STATUS,
          DEVICE_FEATURE_CATEGORIES.TEXT,
          DEVICE_FEATURE_TYPES.TEXT.TEXT,
          undefined,
          0,
          0,
        ),
      ],
    };
  },

  // Manifest actions owned by this device type (see the `actions` field of the
  // manifest): the message is displayed under the button.
  actions: {
    async test_connection(gladys, { config }) {
      logger.info('Action test_connection -> live request to the bridge');
      const reading = await refreshReading(gladys, config);
      return {
        en: `Pinecil reached: ${reading.tip_temperature}°C (setpoint ${reading.setpoint}°C), ${reading.mode_label.en}.`,
        fr: `Pinecil joint : ${reading.tip_temperature} °C (consigne ${reading.setpoint} °C), ${reading.mode_label.fr}.`,
        de: `Pinecil erreicht: ${reading.tip_temperature} °C (Soll ${reading.setpoint} °C), ${reading.mode_label.de}.`,
        es: `Pinecil alcanzado: ${reading.tip_temperature} °C (consigna ${reading.setpoint} °C), ${reading.mode_label.es}.`,
      };
    },
  },

  async onPoll(gladys, config) {
    await readAndPublish(gladys, config, { fireEvents: true });
  },

  async onSetValue(gladys, { feature, value, config }) {
    const ids = gladys.externalIds(DEVICE_TYPE, config.address);
    if (feature.external_id !== ids.feature(FEATURE.SETPOINT)) {
      throw new Error(`${feature.external_id} is read-only`);
    }
    await applySetpoint(gladys, config, value);
  },
};
