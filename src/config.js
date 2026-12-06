// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (a text field without a sensible default
// declares none there).
export const DEFAULT_CONFIG = {
  // Base URL of the local Bluetooth bridge that talks to the Pinecil (see
  // docs/en.md): the iron only speaks Bluetooth LE, which a sandboxed
  // container cannot reach by itself.
  bridge_url: '',
  // Bluetooth address (or serial number) of the Pinecil: the stable platform
  // id the external ids are built from.
  address: '',
  // Seconds between two reads of the iron. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see createPoller in
  // src/devices/index.js).
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    bridge_url: String(raw.bridge_url ?? DEFAULT_CONFIG.bridge_url)
      .trim()
      .replace(/\/+$/, ''),
    // "AA:BB:CC:DD:EE:FF", "aa-bb-..." and "aabbcc..." name the same iron: one
    // canonical form, so the external ids never depend on how it was typed.
    address: String(raw.address ?? DEFAULT_CONFIG.address)
      .toLowerCase()
      .replace(/[^0-9a-z]/g, ''),
    // Force the types: config may arrive as strings from a form.
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}
