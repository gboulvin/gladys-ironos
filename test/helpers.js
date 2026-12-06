import { setFetch } from '../src/ironos.js';
import { normalizeConfig } from '../src/config.js';
import { resetReadings } from '../src/devices/pinecil.js';

export const config = normalizeConfig({
  bridge_url: 'http://bridge.local:8765/',
  address: 'AA:BB:CC:DD:EE:FF',
});

// Live data in the IronOS bulk order: tip, setpoint, input voltage (x10),
// handle temperature (x10), power level, power source, tip resistance, uptime,
// last movement, max temperature, raw tip, hall sensor, mode, power (W).
export function liveData({ tip = 25, setpoint = 320, mode = 0, power = 0 } = {}) {
  return [tip, setpoint, 205, 281, 0, 0, 62, 100, 10, 450, 0, 0, mode, power];
}

/** Fake bridge: records the requests, answers the queued live data. */
export function installBridge(initial = liveData()) {
  const bridge = { live: initial, requests: [], failWith: undefined };
  setFetch(async (url, options = {}) => {
    bridge.requests.push({ url, method: options.method ?? 'GET', body: options.body });
    if (bridge.failWith) {
      return { ok: false, status: bridge.failWith, json: async () => ({}) };
    }
    return { ok: true, status: 200, json: async () => ({ live_data: bridge.live }) };
  });
  resetReadings();
  return bridge;
}
