// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides defaults and normalizes the received
// object so the rest of the code never deals with `undefined`.

// Defaults: they MUST stay consistent with the manifest `default` values.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // Unit the Navien account reports temperatures in; values are converted to
  // Celsius before being published.
  temperature_unit: 'celsius', // 'celsius' | 'fahrenheit'
  // Seconds between two cloud reads. Gladys polls once a minute at most: slower
  // intervals are applied by skipping polls (see refreshIfDue in src/state.js).
  poll_frequency: 120,
  // Cloud API root. Overridable because Navien runs one backend per region.
  api_url: 'https://uscv2.naviensmartcontrol.com/api/v2.1',
};

const MIN_POLL_SECONDS = 60;

/**
 * Merge the user config with the defaults and force the types (a form can
 * send numbers as strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const poll = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? DEFAULT_CONFIG.email).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    temperature_unit: raw.temperature_unit === 'fahrenheit' ? 'fahrenheit' : 'celsius',
    poll_frequency: Number.isFinite(poll)
      ? Math.max(poll, MIN_POLL_SECONDS)
      : DEFAULT_CONFIG.poll_frequency,
    api_url: String(raw.api_url || DEFAULT_CONFIG.api_url).replace(/\/+$/, ''),
  };
}

export const isConfigured = (config) => config.email !== '' && config.password !== '';
