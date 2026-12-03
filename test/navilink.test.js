import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NaviLinkClient, PATHS, parseDevice } from '../src/navilink.js';
import { normalizeConfig } from '../src/config.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const path = url.replace('https://api.test', '');
    const answer = routes[path];
    return typeof answer === 'function' ? answer(init) : answer;
  };
  fn.calls = calls;
  return fn;
}

const cfg = (over) =>
  normalizeConfig({ email: 'a@b.c', password: 'pw', api_url: 'https://api.test', ...over });

test('parseDevice converts Fahrenheit to Celsius and tolerates field spellings', () => {
  const d = parseDevice(
    { macAddress: 'M1', nickname: 'Cave', isOnline: 1, setTemperature: 122, errorCode: '12' },
    'fahrenheit',
  );
  assert.equal(d.id, 'M1');
  assert.equal(d.name, 'Cave');
  assert.equal(d.online, true);
  assert.equal(d.targetC, 50);
  assert.equal(d.outletC, null);
  assert.equal(d.errorCode, 12);
  assert.equal(parseDevice({}), null);
});

test('the client signs in, then reads the devices with the bearer token', async () => {
  const f = fakeFetch({
    [PATHS.signIn]: json({ data: { accessToken: 'tok' } }),
    [PATHS.devices]: json({ data: [{ deviceId: 'D1', targetTemperature: 48 }] }),
  });
  const devices = await new NaviLinkClient(cfg(), f).listDevices();
  assert.equal(devices[0].id, 'D1');
  assert.equal(devices[0].targetC, 48);
  assert.equal(f.calls[1].init.headers.Authorization, 'Bearer tok');
});

test('a refused sign-in gives a readable error without the password', async () => {
  const f = fakeFetch({ [PATHS.signIn]: json({}, 401) });
  await assert.rejects(new NaviLinkClient(cfg(), f).listDevices(), (err) => {
    assert.match(err.message, /refused the credentials/);
    assert.ok(!err.message.includes('pw'));
    return true;
  });
});

test('an expired token triggers one new sign-in', async () => {
  let reads = 0;
  const f = fakeFetch({
    [PATHS.signIn]: json({ data: { accessToken: 'tok' } }),
    [PATHS.devices]: () => (reads++ === 0 ? json({}, 401) : json({ data: [] })),
  });
  assert.deepEqual(await new NaviLinkClient(cfg(), f).listDevices(), []);
  assert.equal(f.calls.filter((c) => c.url.endsWith(PATHS.signIn)).length, 2);
});

test('commands send the unit id and a value in the account unit', async () => {
  const f = fakeFetch({
    [PATHS.signIn]: json({ token: 'tok' }),
    [PATHS.target]: json({}),
    [PATHS.power]: json({}),
  });
  const client = new NaviLinkClient(cfg({ temperature_unit: 'fahrenheit' }), f);
  await client.setTargetTemperature('D1', 50);
  await client.setPower('D1', true);
  assert.deepEqual(JSON.parse(f.calls[1].init.body), { deviceId: 'D1', temperature: 122 });
  assert.deepEqual(JSON.parse(f.calls[2].init.body), { deviceId: 'D1', power: 1 });
});

test('an unreachable cloud and a bad payload are readable errors', async () => {
  const down = async () => {
    throw new Error('ECONNREFUSED');
  };
  await assert.rejects(new NaviLinkClient(cfg(), down).signIn(), /unreachable/);
  const f = fakeFetch({
    [PATHS.signIn]: json({ data: { accessToken: 'tok' } }),
    [PATHS.devices]: json({ data: 'nope' }),
  });
  await assert.rejects(new NaviLinkClient(cfg(), f).listDevices(), /unexpected device list/);
});
