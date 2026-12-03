// Dashboard widget: the state of every Navien unit, live where possible.
// Contents are declarative (`value`, `status`, `button`...): the core renders
// them. Validate them in the tests with `validateWidgetContent`.

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, DEVICE_TYPE } from './devices/boiler.js';
import { getLastError, getRecords, refresh } from './devices/index.js';
import { isConfigured } from './config.js';

const logger = createLogger({ name: 'widgets' });

export const NAVIEN_STATUS_WIDGET = 'navien_status';
const ACTIONS = { REFRESH: 'refresh' };

// Texts shown by the code, in the 4 languages the manifest supports.
const T = {
  notConfigured: {
    en: 'Enter your NaviLink account in the integration settings.',
    fr: "Renseignez votre compte NaviLink dans les réglages de l'intégration.",
    de: 'Geben Sie Ihr NaviLink-Konto in den Integrationseinstellungen ein.',
    es: 'Introduzca su cuenta NaviLink en los ajustes de la integración.',
  },
  noDevice: {
    en: 'No Navien unit found on this account.',
    fr: 'Aucun appareil Navien trouvé sur ce compte.',
    de: 'Kein Navien-Gerät in diesem Konto gefunden.',
    es: 'No se encontró ningún aparato Navien en esta cuenta.',
  },
  cloud: { en: 'Cloud', fr: 'Cloud', de: 'Cloud', es: 'Nube' },
  cloudError: {
    en: 'Cloud error',
    fr: 'Erreur du cloud',
    de: 'Cloud-Fehler',
    es: 'Error de la nube',
  },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  error: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  refresh: {
    en: 'Refresh now',
    fr: 'Rafraîchir',
    de: 'Jetzt aktualisieren',
    es: 'Actualizar',
  },
  refreshed: {
    en: 'Data refreshed.',
    fr: 'Données rafraîchies.',
    de: 'Daten aktualisiert.',
    es: 'Datos actualizados.',
  },
};

export const WIDGETS = {
  [NAVIEN_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${NAVIEN_STATUS_WIDGET}`);
      if (!isConfigured(config)) {
        return { ttl_seconds: 300, components: [{ type: 'text', text: T.notConfigured }] };
      }
      const records = getRecords();
      if (records.length === 0) {
        return { ttl_seconds: 60, components: [{ type: 'text', text: T.noDevice }] };
      }
      // The core keeps ONE status list per content: gather every row in it.
      const live = [];
      const items = [];
      for (const record of records) {
        const ids = gladys.externalIds(DEVICE_TYPE, record.id);
        // Live tiles follow the published states, no refresh involved.
        live.push({
          type: 'value',
          label: record.name,
          icon: 'thermometer',
          device_feature: ids.feature(FEATURE.OUTLET),
        });
        items.push({
          label: record.name,
          icon: 'wifi',
          value: record.online ? T.online : T.offline,
          color: record.online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
        });
        if (record.errorCode !== 0) {
          items.push({
            label: `${record.name}: ${T.error.en}`,
            icon: 'alert-triangle',
            value: String(record.errorCode),
            color: WIDGET_COLORS.DANGER,
          });
        }
      }
      if (getLastError()) {
        items.push({
          label: T.cloud,
          icon: 'cloud-off',
          value: T.cloudError,
          color: WIDGET_COLORS.WARNING,
        });
      }
      const components = [...live, { type: 'status', items }];
      components.push({
        type: 'button',
        label: T.refresh,
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH, params: {} },
      });
      return { ttl_seconds: 120, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${NAVIEN_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refresh(gladys, config, { force: true });
        return T.refreshed;
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
