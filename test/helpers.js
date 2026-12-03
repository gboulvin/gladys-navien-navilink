// Fake Navien cloud shared by the tests: no network, ever.
import { resetStore, setClientFactory } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';

export const config = normalizeConfig({ email: 'a@b.c', password: 'secret' });

export const unit = (over = {}) => ({
  id: 'AA11',
  name: 'Boiler',
  model: 'NPE-240A',
  online: true,
  power: true,
  heating: false,
  outletC: 45.5,
  targetC: 50,
  errorCode: 0,
  ...over,
});

/** Install a fake cloud; `cloud.units` is what the next read returns. */
export function installFakeCloud(units = [unit()]) {
  resetStore();
  const cloud = { units, calls: [], fail: null };
  setClientFactory(() => ({
    async listDevices() {
      if (cloud.fail) throw new Error(cloud.fail);
      return cloud.units.map((u) => ({ ...u }));
    },
    async setPower(id, on) {
      cloud.calls.push(['power', id, on]);
    },
    async setTargetTemperature(id, c) {
      cloud.calls.push(['target', id, c]);
    },
  }));
  return cloud;
}
