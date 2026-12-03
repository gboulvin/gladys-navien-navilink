// Navien NaviLink cloud client.
//
// All the knowledge of the cloud API lives here (paths, payload shapes), so a
// change on Navien's side touches this file only. The API is not publicly
// documented: the paths below follow the NaviLink mobile app backend as used by
// community clients and were NOT checked against a live account by the
// authors. Responses are parsed leniently (several field spellings) and every
// failure becomes a readable Error.
//
// `fetch` is injectable so the tests never touch the network.

const REQUEST_TIMEOUT_MS = 15_000;

export const PATHS = {
  signIn: '/user/sign-in',
  devices: '/device/list',
  power: '/device/power',
  target: '/device/target-temperature',
};

export const fahrenheitToCelsius = (f) => Math.round((((f - 32) * 5) / 9) * 10) / 10;
export const celsiusToFahrenheit = (c) => Math.round((c * 9) / 5 + 32);

const pick = (obj, ...keys) => {
  for (const key of keys) {
    if (obj?.[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return undefined;
};

/**
 * Turn one raw cloud record into the shape the integration works with.
 * Temperatures come out in Celsius.
 */
export function parseDevice(raw, unit = 'celsius') {
  const toC = (v) => {
    if (v === undefined) return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return unit === 'fahrenheit' ? fahrenheitToCelsius(n) : n;
  };
  const id = pick(raw, 'deviceId', 'macAddress', 'mac', 'id');
  if (id === undefined) return null;
  const power = pick(raw, 'power', 'powerStatus', 'isOn');
  const online = pick(raw, 'online', 'isOnline', 'connected');
  return {
    id: String(id),
    name: String(pick(raw, 'name', 'nickname', 'deviceName') ?? `Navien ${id}`),
    model: String(pick(raw, 'model', 'deviceType') ?? 'Navien'),
    online: online === undefined ? true : online === true || online === 1,
    power: power === true || power === 1 || power === 'on',
    heating:
      pick(raw, 'burning', 'heating', 'isHeating') === true ||
      pick(raw, 'burning', 'heating', 'isHeating') === 1,
    outletC: toC(pick(raw, 'outletTemperature', 'hotWaterTemperature', 'currentTemperature')),
    targetC: toC(pick(raw, 'targetTemperature', 'setTemperature', 'setpoint')),
    errorCode: Number(pick(raw, 'errorCode', 'error') ?? 0) || 0,
  };
}

export class NaviLinkClient {
  constructor(config, fetchImpl = globalThis.fetch) {
    this.config = config;
    this.fetch = fetchImpl;
    this.token = null;
  }

  async #request(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = `Bearer ${this.token}`;
    let response;
    try {
      response = await this.fetch(`${this.config.api_url}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new Error(`Navien cloud unreachable: ${err.message}`, { cause: err });
    }
    if (response.status === 401 || response.status === 403) {
      this.token = null;
      throw new Error('Navien cloud refused the credentials');
    }
    if (!response.ok) {
      throw new Error(`Navien cloud answered HTTP ${response.status}`);
    }
    return response.json();
  }

  async signIn() {
    // Never log the payload: it holds the password.
    const json = await this.#request(PATHS.signIn, {
      method: 'POST',
      auth: false,
      body: { userID: this.config.email, password: this.config.password },
    });
    const data = json?.data ?? json;
    const token = pick(data, 'accessToken', 'token') ?? data?.token?.accessToken;
    if (typeof token !== 'string' || token === '') {
      throw new Error('Navien cloud sign-in returned no token');
    }
    this.token = token;
  }

  async #authed(path, options) {
    if (!this.token) await this.signIn();
    try {
      return await this.#request(path, options);
    } catch (err) {
      // The token may have expired: sign in again once.
      if (this.token !== null) throw err;
      await this.signIn();
      return this.#request(path, options);
    }
  }

  async listDevices() {
    const json = await this.#authed(PATHS.devices);
    const list = json?.data?.devices ?? json?.data ?? json?.devices ?? json;
    if (!Array.isArray(list)) throw new Error('Navien cloud returned an unexpected device list');
    return list.map((raw) => parseDevice(raw, this.config.temperature_unit)).filter(Boolean);
  }

  async setPower(deviceId, on) {
    await this.#authed(PATHS.power, { method: 'POST', body: { deviceId, power: on ? 1 : 0 } });
  }

  async setTargetTemperature(deviceId, celsius) {
    const value =
      this.config.temperature_unit === 'fahrenheit' ? celsiusToFahrenheit(celsius) : celsius;
    await this.#authed(PATHS.target, { method: 'POST', body: { deviceId, temperature: value } });
  }
}
