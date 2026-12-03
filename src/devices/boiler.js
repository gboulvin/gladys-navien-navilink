// Device type: Navien boiler / water heater, one per unit of the account.
// The platform id is the unit id given by the Navien cloud, never its name.

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'boiler';

// Feature keys, kept in one place so discovery, states and commands agree.
export const FEATURE = {
  POWER: 'power',
  TARGET: 'target-temperature',
  OUTLET: 'outlet-temperature',
  HEATING: 'heating',
  ERROR: 'error-code',
};

export const TARGET_MIN_C = 30;
export const TARGET_MAX_C = 70;

export const deviceExternalId = (gladys, platformId) =>
  gladys.externalIds(DEVICE_TYPE, platformId).device;

const common = { has_feedback: false, keep_history: true };

export function buildDevice(gladys, record) {
  const ids = gladys.externalIds(DEVICE_TYPE, record.id);
  return {
    name: record.name,
    external_id: ids.device,
    model: record.model,
    // Gladys reads the poll frequency once, at creation. The user's own
    // interval is applied by skipping polls (refreshIfDue).
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Power',
        external_id: ids.feature(FEATURE.POWER),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        ...common,
        has_feedback: true,
      },
      {
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: TARGET_MIN_C,
        max: TARGET_MAX_C,
        read_only: false,
        ...common,
        has_feedback: true,
      },
      {
        name: 'Hot water temperature',
        external_id: ids.feature(FEATURE.OUTLET),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: 0,
        max: 100,
        read_only: true,
        ...common,
      },
      {
        name: 'Burner active',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.HEATING,
        min: 0,
        max: 1,
        read_only: true,
        ...common,
      },
      {
        name: 'Error code',
        external_id: ids.feature(FEATURE.ERROR),
        category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
        type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        min: 0,
        max: 9999,
        read_only: true,
        ...common,
      },
    ],
  };
}

/** States to publish for a record. Unknown temperatures are left out. */
export function buildStates(gladys, record) {
  const ids = gladys.externalIds(DEVICE_TYPE, record.id);
  const states = [
    [FEATURE.POWER, record.power ? 1 : 0],
    [FEATURE.HEATING, record.heating ? 1 : 0],
    [FEATURE.ERROR, record.errorCode],
  ];
  if (record.targetC !== null) states.push([FEATURE.TARGET, record.targetC]);
  if (record.outletC !== null) states.push([FEATURE.OUTLET, record.outletC]);
  return states.map(([key, state]) => ({
    device_feature_external_id: ids.feature(key),
    state,
  }));
}
