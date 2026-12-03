import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, refresh } from '../src/devices/index.js';
import { NAVIEN_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { config, installFakeCloud, unit } from './helpers.js';

const widget = WIDGETS[NAVIEN_STATUS_WIDGET];
const get = (gladys, cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('the widget explains what to do before the account is set', async () => {
  installFakeCloud();
  const content = await get(createFakeGladys(), normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
});

test('the widget says when the account holds no unit', async () => {
  const gladys = createFakeGladys();
  installFakeCloud([]);
  await refresh(gladys, config, { force: true });
  assert.deepEqual(validateWidgetContent(await get(gladys)), []);
});

test('the widget content is valid, with a live tile per published feature', async () => {
  const cloud = installFakeCloud([unit({ errorCode: 7 }), unit({ id: 'BB22', online: false })]);
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, config);
  const content = await get(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(devices.flatMap((d) => d.features.map((f) => f.external_id)));
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
  const dangers = content.components
    .filter((c) => c.type === 'status')
    .flatMap((c) => c.items)
    .filter((i) => i.color === 'danger');
  assert.equal(dangers.length, 2, 'the error and the offline unit');
  cloud.fail = 'down';
  await assert.rejects(refresh(gladys, config, { force: true }));
  assert.deepEqual(validateWidgetContent(await get(gladys)), []);
});

test('the refresh button reads the cloud and answers a short toast', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  const button = (await get(gladys)).components.find((c) => c.type === 'button');
  cloud.units = [unit({ targetC: 60 })];
  const message = await widget.action(gladys, { actionKey: button.action.key, params: {}, config });
  assert.ok(message.en.length <= 200);
  const target = gladys.fake.states.findLast((s) =>
    s.device_feature_external_id.endsWith('target-temperature'),
  );
  assert.equal(target.state, 60);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'x', params: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
