// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+).
//
// The manifest `widgets` field declares the identity (key, label, icon); at
// runtime the integration returns a DECLARATIVE content that the core renders
// with its own theme and translations. Each entry of WIDGETS exposes:
//   - get(gladys, { settings, language, units, config }): the content;
//   - action(gladys, { actionKey, params, settings, config }) (optional): a
//     tapped `button` carrying an `action`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, getLatestReading, refreshReading } from './devices/pinecil.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const IRON_STATUS_WIDGET = 'iron_status';

// Keys of the `button` actions the iron_status content declares.
const IRON_STATUS_ACTIONS = { REFRESH: 'refresh' };

const MODE_COLORS = {
  idle: WIDGET_COLORS.NEUTRAL,
  soldering: WIDGET_COLORS.DANGER,
  boost: WIDGET_COLORS.DANGER,
  sleeping: WIDGET_COLORS.INFO,
  settings: WIDGET_COLORS.PRIMARY,
  debug: WIDGET_COLORS.WARNING,
};

const NO_DATA = {
  en: 'No data yet',
  fr: 'Pas encore de données',
  de: 'Noch keine Daten',
  es: 'Aún sin datos',
};

export const WIDGETS = {
  [IRON_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${IRON_STATUS_WIDGET}`);
      if (!config.address) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'Set the bridge URL and the Pinecil address in the integration configuration.',
                fr: "Renseignez l'URL du pont et l'adresse du Pinecil dans la configuration de l'intégration.",
                de: 'Geben Sie die Bridge-URL und die Pinecil-Adresse in der Konfiguration der Integration an.',
                es: 'Indique la URL del puente y la dirección del Pinecil en la configuración de la integración.',
              },
            },
          ],
        };
      }
      const ids = gladys.externalIds('pinecil', config.address);
      const reading = getLatestReading();
      return {
        // The tiles are LIVE (they follow the published states); only the
        // status row is computed, a short TTL keeps it fresh.
        ttl_seconds: 60,
        components: [
          {
            type: 'value',
            label: { en: 'Tip', fr: 'Panne', de: 'Spitze', es: 'Punta' },
            icon: 'thermometer',
            device_feature: ids.feature(FEATURE.TIP_TEMPERATURE),
          },
          {
            type: 'value',
            label: { en: 'Setpoint', fr: 'Consigne', de: 'Soll', es: 'Consigna' },
            icon: 'target',
            device_feature: ids.feature(FEATURE.SETPOINT),
          },
          {
            type: 'value',
            label: { en: 'Voltage', fr: 'Tension', de: 'Spannung', es: 'Voltaje' },
            icon: 'zap',
            device_feature: ids.feature(FEATURE.VOLTAGE),
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Status', fr: 'État', de: 'Status', es: 'Estado' },
                icon: 'activity',
                value: reading ? reading.mode_label : NO_DATA,
                color: reading ? MODE_COLORS[reading.mode] : WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Rafraîchir',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar ahora',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: IRON_STATUS_ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${IRON_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === IRON_STATUS_ACTIONS.REFRESH) {
        const reading = await refreshReading(gladys, config);
        return {
          en: `Tip at ${reading.tip_temperature}°C.`,
          fr: `Panne à ${reading.tip_temperature} °C.`,
          de: `Spitze bei ${reading.tip_temperature} °C.`,
          es: `Punta a ${reading.tip_temperature} °C.`,
        };
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of
 * waiting for the content TTL (rate-limited core-side, dropped while the
 * socket is down: call it after every (re)connection too).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
