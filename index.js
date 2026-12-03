// Entry point of the Navien NaviLink integration: SDK wiring only. The cloud
// logic lives in src/navilink.js and src/devices/. Handlers are registered
// BEFORE connect().

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { isConfigured, normalizeConfig } from './src/config.js';
import {
  buildDiscoveredDevices,
  buildTransportEntries,
  onPoll,
  onSetValue,
  testConnection,
} from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const MESSAGES = {
  notConfigured: {
    en: 'Enter your NaviLink e-mail and password.',
    fr: 'Renseignez l’e-mail et le mot de passe NaviLink.',
    de: 'Geben Sie E-Mail und Passwort von NaviLink ein.',
    es: 'Introduzca el correo y la contraseña de NaviLink.',
  },
  cloudFailed: {
    en: 'The Navien cloud cannot be reached or refused the account.',
    fr: 'Le cloud Navien est injoignable ou a refusé le compte.',
    de: 'Die Navien-Cloud ist nicht erreichbar oder lehnt das Konto ab.',
    es: 'La nube de Navien no responde o rechazó la cuenta.',
  },
};

// Read the cloud, publish the devices and report the connection status.
async function sync() {
  if (!isConfigured(config)) {
    await gladys.setConnectionStatus(false, MESSAGES.notConfigured);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
    const transports = buildTransportEntries(gladys);
    if (transports.length > 0) await gladys.publishTransports(transports);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error(`Navien sync failed: ${err.message}`);
    await gladys.setConnectionStatus(false, MESSAGES.cloudFailed).catch(() => {});
  }
  refreshWidgets(gladys);
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // Throwing makes the SDK send a success:false acknowledgement.
  await onSetValue(gladys, { device, feature, value, config });
});

// Gladys polls once a minute; the user's interval is applied in onPoll.
gladys.onPoll(async () => {
  try {
    if (await onPoll(gladys, config)) {
      const transports = buildTransportEntries(gladys);
      if (transports.length > 0) await gladys.publishTransports(transports);
      await gladys.setConnectionStatus(true);
      refreshWidgets(gladys);
    }
  } catch (err) {
    logger.error(`Poll failed: ${err.message}`);
    await gladys.setConnectionStatus(false, MESSAGES.cloudFailed).catch(() => {});
    throw err;
  }
});

gladys.onAction('test_connection', (fields) => testConnection(gladys, { fields, config }));

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await sync();
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await sync();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys.setConnectionStatus(false, MESSAGES.cloudFailed).catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Navien NaviLink integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
