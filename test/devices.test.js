import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildDiscoveredDevices,
  buildTransportEntries,
  findRecordByExternalId,
  onPoll,
  onSetValue,
  refresh,
  testConnection,
} from '../src/devices/index.js';
import { FEATURE } from '../src/devices/boiler.js';
import { normalizeConfig } from '../src/config.js';
import { config, installFakeCloud, unit } from './helpers.js';

test('discovery publishes one valid device per unit, with the Gladys columns', async () => {
  installFakeCloud([unit(), unit({ id: 'BB22', name: 'Other' })]);
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, config);
  await gladys.publishDiscoveredDevices(devices); // the fake validates like the core
  assert.equal(devices.length, 2);
  assert.notEqual(devices[0].external_id, devices[1].external_id);
  for (const feature of devices.flatMap((d) => d.features)) {
    for (const col of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[col], undefined, `${feature.external_id} lacks ${col}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('the external id follows the cloud id, not the name', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const [before] = await buildDiscoveredDevices(gladys, config);
  cloud.units = [unit({ name: 'Renamed' })];
  const [after] = await buildDiscoveredDevices(gladys, config);
  assert.equal(before.external_id, after.external_id);
});

test('without credentials nothing is read or published', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  assert.deepEqual(await buildDiscoveredDevices(gladys, normalizeConfig()), []);
});

test('a read publishes the states and skips temperatures the cloud did not send', async () => {
  installFakeCloud([unit({ outletC: null })]);
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  const ids = gladys.externalIds('boiler', 'AA11');
  const published = new Map(gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]));
  assert.equal(published.get(ids.feature(FEATURE.TARGET)), 50);
  assert.equal(published.get(ids.feature(FEATURE.POWER)), 1);
  assert.equal(published.has(ids.feature(FEATURE.OUTLET)), false);
});

test('polls follow the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  installFakeCloud();
  const gladys = createFakeGladys();
  const slow = normalizeConfig({ ...config, poll_frequency: 300 });
  assert.equal(await onPoll(gladys, slow), true);
  t.mock.timers.tick(60_000);
  assert.equal(await onPoll(gladys, slow), false, 'one minute later: not due');
  t.mock.timers.tick(250_000);
  assert.equal(await onPoll(gladys, slow), true, 'due within the tolerance');
});

test('a failed read is reported and retried at the next poll', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  cloud.fail = 'cloud down';
  await assert.rejects(onPoll(gladys, config), /cloud down/);
  cloud.fail = null;
  assert.equal(await onPoll(gladys, config), true);
});

test('a new error code fires error_raised once, not on every poll', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  cloud.units = [unit({ errorCode: 12 })];
  await refresh(gladys, config, { force: true });
  await refresh(gladys, config, { force: true });
  const events = gladys.fake.sceneEvents;
  assert.equal(events.length, 1);
  assert.equal(events[0].key, 'error_raised');
  assert.deepEqual(events[0].data, {
    device: gladys.externalIds('boiler', 'AA11').device,
    error_code: 12,
  });
});

test('going offline fires device_offline once, and no state is published for it', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  const published = gladys.fake.states.length;
  cloud.units = [unit({ online: false })];
  await refresh(gladys, config, { force: true });
  await refresh(gladys, config, { force: true });
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['device_offline'],
  );
  assert.equal(gladys.fake.states.length, published);
  assert.equal(buildTransportEntries(gladys)[0].transport, 'unreachable');
});

test('commands go to the cloud and publish the confirmed state', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  const ids = gladys.externalIds('boiler', 'AA11');
  const device = { external_id: ids.device };
  await onSetValue(gladys, {
    device,
    feature: { external_id: ids.feature(FEATURE.POWER) },
    value: 0,
    config,
  });
  await onSetValue(gladys, {
    device,
    feature: { external_id: ids.feature(FEATURE.TARGET) },
    value: 55,
    config,
  });
  assert.deepEqual(cloud.calls, [
    ['power', 'AA11', false],
    ['target', 'AA11', 55],
  ]);
  assert.equal(gladys.fake.states.at(-1).state, 55);
});

test('commands out of range, on a read-only feature or an unknown device are refused', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  await refresh(gladys, config, { force: true });
  const ids = gladys.externalIds('boiler', 'AA11');
  const device = { external_id: ids.device };
  await assert.rejects(
    onSetValue(gladys, {
      device,
      feature: { external_id: ids.feature(FEATURE.TARGET) },
      value: 99,
      config,
    }),
    /between/,
  );
  await assert.rejects(
    onSetValue(gladys, {
      device,
      feature: { external_id: ids.feature(FEATURE.OUTLET) },
      value: 1,
      config,
    }),
    /read-only/,
  );
  await assert.rejects(
    onSetValue(gladys, { device: { external_id: 'nope' }, feature: {}, value: 1, config }),
    /Unknown device/,
  );
  assert.deepEqual(cloud.calls, []);
  assert.equal(findRecordByExternalId(gladys, 'nope'), undefined);
});

test('test_connection answers in four languages', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  for (const cfg of [config, normalizeConfig()]) {
    const message = await testConnection(gladys, { config: cfg });
    for (const lang of ['en', 'fr', 'de', 'es']) assert.ok(message[lang]);
  }
  assert.match((await testConnection(gladys, { config })).en, /1 Navien/);
});
