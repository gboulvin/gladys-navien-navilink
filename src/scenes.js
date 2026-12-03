// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions`, registered by index.js with `gladys.onSceneAction`.
// Fields arrive resolved; a `"source": "devices"` field is the external_id.
// Throwing fails this action only. Never fire a scene event from here: a scene
// bound to it would loop.

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  findRecordByExternalId,
  refresh,
  setPower,
  setTargetTemperature,
} from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

function requireRecord(gladys, externalId) {
  const record = findRecordByExternalId(gladys, externalId);
  if (!record) throw new Error(`Unknown Navien device ${externalId}`);
  return record;
}

export const SCENE_ACTIONS = {
  async set_target_temperature(gladys, { fields, config }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device}`);
    const record = requireRecord(gladys, fields.device);
    await setTargetTemperature(gladys, config, record, fields.temperature);
    return { target_temperature: record.targetC };
  },

  async set_power(gladys, { fields, config }) {
    logger.info(`Scene action set_power <- ${fields.device}`);
    const record = requireRecord(gladys, fields.device);
    await setPower(gladys, config, record, fields.power === true || fields.power === 'on');
    return { power: record.power };
  },

  async refresh(gladys, { config }) {
    logger.info('Scene action refresh');
    const records = await refresh(gladys, config, { force: true });
    return { devices: records?.length ?? 0 };
  },
};
