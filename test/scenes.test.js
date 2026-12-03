import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { refresh } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { config, installFakeCloud, unit } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaredOutputs = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

async function setup() {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  return { cloud, gladys, device: gladys.externalIds('boiler', 'AA11').device };
}

test('set_target_temperature commands the unit and returns its declared output', async () => {
  const { cloud, gladys, device } = await setup();
  const out = await SCENE_ACTIONS.set_target_temperature(gladys, {
    fields: { device, temperature: 52 },
    config,
  });
  assert.deepEqual(out, { target_temperature: 52 });
  assert.deepEqual(cloud.calls, [['target', 'AA11', 52]]);
  assert.deepEqual(Object.keys(out), declaredOutputs('set_target_temperature'));
});

test('set_power switches the unit', async () => {
  const { cloud, gladys, device } = await setup();
  const out = await SCENE_ACTIONS.set_power(gladys, { fields: { device, power: false }, config });
  assert.deepEqual(out, { power: false });
  assert.deepEqual(cloud.calls, [['power', 'AA11', false]]);
  assert.deepEqual(Object.keys(out), declaredOutputs('set_power'));
});

test('refresh reads the cloud now', async () => {
  const { cloud, gladys } = await setup();
  cloud.units = [unit(), unit({ id: 'BB22' })];
  const out = await SCENE_ACTIONS.refresh(gladys, { fields: {}, config });
  assert.deepEqual(out, { devices: 2 });
  assert.deepEqual(Object.keys(out), declaredOutputs('refresh'));
});

test('an unknown unit fails the action', async () => {
  const { gladys } = await setup();
  await assert.rejects(
    SCENE_ACTIONS.set_power(gladys, { fields: { device: 'nope', power: true }, config }),
    /Unknown Navien device/,
  );
});

test('the trigger data only carries declared keys', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  cloud.units = [unit({ errorCode: 3 })];
  await refresh(gladys, config, { force: true });
  cloud.units = [unit({ errorCode: 3, online: false })];
  await refresh(gladys, config, { force: true });
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const event of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === event.key);
    const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
    for (const key of Object.keys(event.data)) assert.ok(declared.includes(key), key);
  }
});
