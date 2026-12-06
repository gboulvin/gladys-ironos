// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+).
//
// Each action is declared in the manifest `scene_actions` field and handled
// here, keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`. Scene TRIGGERS are the other direction:
// they are fired by the device that observes the event (src/devices/pinecil.js).
//
// Rules: fields arrive resolved and validated by the core; resolve an object of
// the declared `outputs` (scalars); throwing fails THIS action only; never fire
// a scene event as a consequence of a received action (a scene bound to that
// event would loop through the integration).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { applySetpoint, refreshReading } from './devices/pinecil.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_setpoint(gladys, { fields, config }) {
    logger.info(`Scene action set_setpoint <- ${fields.temperature}`);
    const setpoint = await applySetpoint(gladys, config, fields.temperature);
    return { setpoint };
  },

  async refresh(gladys, { config }) {
    logger.info('Scene action refresh');
    const reading = await refreshReading(gladys, config);
    return {
      tip_temperature: reading.tip_temperature,
      setpoint: reading.setpoint,
      status: reading.mode,
    };
  },
};
