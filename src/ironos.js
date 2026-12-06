// -----------------------------------------------------------------------------
// IronOS protocol: decoding of the live data of a Pinecil V2, and the client of
// the local Bluetooth bridge it is reached through.
//
// The Pinecil V2 only speaks Bluetooth LE, and the integration container is
// sandboxed (no Bluetooth stack). A small bridge running on a machine near the
// iron exposes it over the local network; this module is its client:
//
//   GET  {bridge_url}/pinecil/{address}/live
//        -> { "live_data": [ ...integers, in the IronOS bulk live data order ] }
//   POST {bridge_url}/pinecil/{address}/setpoint   { "celsius": 320 }
//        -> any 2xx answer
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'ironos' });

// Operating modes of IronOS (`operating_mode` of the live data), keyed by
// their value. Keys are stored by users in scenes: never rename them.
export const OPERATING_MODES = {
  0: { key: 'idle', en: 'Idle', fr: 'Au repos', de: 'Ruhe', es: 'En reposo' },
  1: { key: 'soldering', en: 'Soldering', fr: 'Soudure', de: 'Löten', es: 'Soldando' },
  2: { key: 'boost', en: 'Boost', fr: 'Boost', de: 'Boost', es: 'Boost' },
  3: { key: 'sleeping', en: 'Sleeping', fr: 'En veille', de: 'Ruhemodus', es: 'Durmiendo' },
  4: { key: 'settings', en: 'Settings', fr: 'Réglages', de: 'Einstellungen', es: 'Ajustes' },
  5: { key: 'debug', en: 'Debug', fr: 'Débogage', de: 'Debug', es: 'Depuración' },
};

// Setpoint range accepted by IronOS, in °C.
export const SETPOINT_MIN = 10;
export const SETPOINT_MAX = 450;

// Index of each value in the IronOS bulk live data.
const LIVE = {
  TIP_TEMPERATURE: 0,
  SETPOINT: 1,
  INPUT_VOLTAGE: 2, // decivolts
  HANDLE_TEMPERATURE: 3, // decidegrees
  OPERATING_MODE: 12,
  ESTIMATED_POWER: 13, // watts
};

const REQUEST_TIMEOUT_MS = 8000;

// Indirection so the tests never touch the network.
let fetchImpl = (...args) => globalThis.fetch(...args);
export function setFetch(fn) {
  fetchImpl = fn;
}

/**
 * Decode the bulk live data of the iron.
 * @param {number[]} values integers, in the IronOS order
 */
export function decodeLiveData(values) {
  if (!Array.isArray(values) || values.length <= LIVE.OPERATING_MODE) {
    throw new Error('Unexpected live data from the bridge');
  }
  const numbers = values.map(Number);
  if (numbers.some((n) => !Number.isFinite(n))) {
    throw new Error('Unexpected live data from the bridge');
  }
  const mode = OPERATING_MODES[numbers[LIVE.OPERATING_MODE]] ?? OPERATING_MODES[0];
  return {
    tip_temperature: numbers[LIVE.TIP_TEMPERATURE],
    setpoint: numbers[LIVE.SETPOINT],
    voltage: numbers[LIVE.INPUT_VOLTAGE] / 10,
    handle_temperature: numbers[LIVE.HANDLE_TEMPERATURE] / 10,
    // Absent from older firmwares' shorter payloads.
    power: numbers[LIVE.ESTIMATED_POWER] ?? 0,
    mode: mode.key,
    mode_label: { en: mode.en, fr: mode.fr, de: mode.de, es: mode.es },
  };
}

function ironUrl(config, path) {
  if (!/^https?:\/\//.test(config.bridge_url)) {
    throw new Error('The bridge URL is not configured (it must start with http:// or https://).');
  }
  if (!config.address) {
    throw new Error('The Pinecil address is not configured.');
  }
  return `${config.bridge_url}/pinecil/${encodeURIComponent(config.address)}/${path}`;
}

async function request(url, options) {
  const response = await fetchImpl(url, {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`The bridge answered HTTP ${response.status}`);
  }
  return response;
}

/** Read and decode the live data of the iron. */
export async function readLiveData(config) {
  logger.debug('Reading the live data');
  const response = await request(ironUrl(config, 'live'));
  const body = await response.json();
  return decodeLiveData(body.live_data);
}

/** Write the setpoint of the iron, in °C. */
export async function writeSetpoint(config, celsius) {
  const value = Math.round(Number(celsius));
  if (!Number.isFinite(value) || value < SETPOINT_MIN || value > SETPOINT_MAX) {
    throw new Error(`The setpoint must be between ${SETPOINT_MIN} and ${SETPOINT_MAX} °C.`);
  }
  await request(ironUrl(config, 'setpoint'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ celsius: value }),
  });
  return value;
}
