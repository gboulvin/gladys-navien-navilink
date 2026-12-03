// Device registry and cloud state of the integration.
//
// One module-level store holds the cloud client and the last known record of
// every boiler. `refresh` is the only place that reads the cloud: it publishes
// the states and fires the scene triggers on transitions.

import { createLogger, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { NaviLinkClient } from '../navilink.js';
import { isConfigured } from '../config.js';
import {
  DEVICE_TYPE,
  FEATURE,
  TARGET_MAX_C,
  TARGET_MIN_C,
  buildDevice,
  buildStates,
  deviceExternalId,
} from './boiler.js';

const logger = createLogger({ name: 'navilink' });

export const ERROR_RAISED_TRIGGER = 'error_raised';
export const DEVICE_OFFLINE_TRIGGER = 'device_offline';
// Every scene trigger the code fires: each one must be declared in the manifest.
export const SCENE_TRIGGER_KEYS = [ERROR_RAISED_TRIGGER, DEVICE_OFFLINE_TRIGGER];

// Gladys' poll ticks drift: a read due within the next half-minute runs now.
const POLL_TOLERANCE_MS = 30_000;

const store = {
  createClient: (cfg) => new NaviLinkClient(cfg),
  client: null,
  clientKey: '',
  records: new Map(),
  lastRead: 0,
  lastError: null,
};

/** Reset the store (tests, and credential changes). */
export function resetStore() {
  Object.assign(store, {
    client: null,
    clientKey: '',
    records: new Map(),
    lastRead: 0,
    lastError: null,
  });
}

export const getRecords = () => [...store.records.values()];
export const getLastError = () => store.lastError;

/** Swap the client factory (tests inject a fake cloud). */
export function setClientFactory(factory) {
  store.createClient = factory;
}

/** The cloud client, rebuilt when the credentials or the account unit change. */
export function getClient(config) {
  const key = JSON.stringify([
    config.email,
    config.password,
    config.api_url,
    config.temperature_unit,
  ]);
  if (!store.client || store.clientKey !== key) {
    store.client = store.createClient(config);
    store.clientKey = key;
    store.records = new Map();
    store.lastRead = 0;
  }
  return store.client;
}

async function fireTransitions(gladys, previous, record) {
  const device = deviceExternalId(gladys, record.id);
  // One event per TRANSITION, never one per poll.
  if (previous && previous.online && !record.online) {
    await gladys.publishSceneEvent(DEVICE_OFFLINE_TRIGGER, { device });
  }
  if (record.errorCode !== 0 && record.errorCode !== (previous?.errorCode ?? 0)) {
    await gladys.publishSceneEvent(ERROR_RAISED_TRIGGER, { device, error_code: record.errorCode });
  }
}

/**
 * Read the cloud, publish the states, fire the triggers. Resolves the records,
 * or `null` when skipped (not configured, or not due yet and not forced).
 */
export async function refresh(gladys, config, { force = false } = {}) {
  if (!isConfigured(config)) return null;
  const now = Date.now();
  if (
    !force &&
    store.lastRead &&
    now - store.lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
  ) {
    return null;
  }
  const client = getClient(config);
  let records;
  try {
    records = await client.listDevices();
  } catch (err) {
    store.lastError = err.message;
    throw err;
  }
  store.lastError = null;
  store.lastRead = now;
  for (const record of records) {
    const previous = store.records.get(record.id);
    store.records.set(record.id, record);
    if (record.online) {
      await gladys.publishStates(buildStates(gladys, record));
    }
    await fireTransitions(gladys, previous, record).catch((err) =>
      logger.error('Scene event publication failed', err),
    );
  }
  return records;
}

/** Discovery payload: one device per boiler of the account. */
export async function buildDiscoveredDevices(gladys, config) {
  const records = (await refresh(gladys, config, { force: true })) ?? [];
  return records.map((record) => buildDevice(gladys, record));
}

/** Platform id of a device from its external_id, or undefined if not ours. */
export function findRecordByDevice(gladys, device) {
  return getRecords().find((r) => deviceExternalId(gladys, r.id) === device.external_id);
}

/** Resolve the record a `"source": "devices"` field points at. */
export function findRecordByExternalId(gladys, externalId) {
  return findRecordByDevice(gladys, { external_id: externalId });
}

export async function onPoll(gladys, config) {
  return (await refresh(gladys, config)) !== null;
}

function checkTarget(celsius) {
  const value = Number(celsius);
  if (!Number.isFinite(value) || value < TARGET_MIN_C || value > TARGET_MAX_C) {
    throw new Error(`Target temperature must be between ${TARGET_MIN_C} and ${TARGET_MAX_C} °C`);
  }
  return value;
}

/** Send a power command and publish the confirmed state. */
export async function setPower(gladys, config, record, on) {
  await getClient(config).setPower(record.id, on);
  record.power = on;
  await gladys.publishState(
    gladys.externalIds(DEVICE_TYPE, record.id).feature(FEATURE.POWER),
    on ? 1 : 0,
  );
}

export async function setTargetTemperature(gladys, config, record, celsius) {
  const value = checkTarget(celsius);
  await getClient(config).setTargetTemperature(record.id, value);
  record.targetC = value;
  await gladys.publishState(
    gladys.externalIds(DEVICE_TYPE, record.id).feature(FEATURE.TARGET),
    value,
  );
}

/** User command from Gladys on a feature. */
export async function onSetValue(gladys, { device, feature, value, config }) {
  const record = findRecordByDevice(gladys, device);
  if (!record) throw new Error(`Unknown device ${device.external_id}`);
  const ids = gladys.externalIds(DEVICE_TYPE, record.id);
  if (feature.external_id === ids.feature(FEATURE.POWER)) {
    return setPower(gladys, config, record, value === 1);
  }
  if (feature.external_id === ids.feature(FEATURE.TARGET)) {
    return setTargetTemperature(gladys, config, record, value);
  }
  throw new Error(`Feature ${feature.external_id} is read-only`);
}

/** Cloud-only integration: every device reports the cloud transport. */
export function buildTransportEntries(gladys) {
  return getRecords().map((record) => ({
    external_id: deviceExternalId(gladys, record.id),
    transport: record.online ? DEVICE_TRANSPORTS.CLOUD : DEVICE_TRANSPORTS.UNREACHABLE,
  }));
}

/** Handler of the `test_connection` manifest action. */
export async function testConnection(gladys, { config }) {
  if (!isConfigured(config)) {
    return {
      en: 'Fill in your NaviLink e-mail and password first.',
      fr: "Renseignez d'abord l'e-mail et le mot de passe NaviLink.",
      de: 'Geben Sie zuerst E-Mail und Passwort von NaviLink ein.',
      es: 'Introduzca primero el correo y la contraseña de NaviLink.',
    };
  }
  const records = await refresh(gladys, config, { force: true });
  const count = records.length;
  return {
    en: `Connected: ${count} Navien unit(s) found.`,
    fr: `Connecté : ${count} appareil(s) Navien trouvé(s).`,
    de: `Verbunden: ${count} Navien-Gerät(e) gefunden.`,
    es: `Conectado: ${count} aparato(s) Navien encontrado(s).`,
  };
}
