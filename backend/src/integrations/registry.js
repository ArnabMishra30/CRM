/**
 * Integration provider registry.
 *
 * Describes every external provider the system has an adapter BOUNDARY for, and
 * reports an honest status derived only from whether configuration is PRESENT —
 * secret values are never read into the status, never logged, never returned.
 *
 * Status vocabulary (deliberately conservative):
 *   - NOT_CONFIGURED              : disabled, or required settings missing.
 *   - CONFIGURED_PENDING_VERIFICATION : settings present, but no live client has
 *                                   been implemented/verified — so we DO NOT
 *                                   claim the provider is connected or working.
 *   - CONNECTED                   : reserved for a provider whose live client
 *                                   exists AND a health check actually succeeded.
 *                                   No provider reports this today.
 *
 * Nothing here ever fabricates a successful delivery/sync. When an adapter is
 * invoked while not live it throws DependencyUnavailableError (see dispatcher /
 * sapClient), and the outbox leaves the work pending rather than "done".
 */
import { config } from '../config/index.js';
import { isLive as sapIsLive } from './sap/sapClient.js';

export const STATUS = Object.freeze({
  NOT_CONFIGURED: 'NOT_CONFIGURED',
  CONFIGURED_PENDING_VERIFICATION: 'CONFIGURED_PENDING_VERIFICATION',
  CONNECTED: 'CONNECTED',
});

function present(value) {
  return typeof value === 'string' ? value.trim().length > 0 : Boolean(value);
}

/** Build a messaging/payment/esign descriptor from an {provider, ...secrets} config. */
function describeExternal({ key, label, category, cfg, requiredKeys, channels = [] }) {
  const providerSet = cfg.provider && cfg.provider !== 'none';
  const missing = providerSet ? requiredKeys.filter((k) => !present(cfg[k])) : [];
  let status = STATUS.NOT_CONFIGURED;
  let note;
  if (!providerSet) {
    note = 'Disabled (no provider selected). Set the provider and credentials to enable.';
  } else if (missing.length) {
    status = STATUS.NOT_CONFIGURED;
    note = `Provider "${cfg.provider}" selected but required settings are missing: ${missing.join(', ')}.`;
  } else {
    status = STATUS.CONFIGURED_PENDING_VERIFICATION;
    note = `Provider "${cfg.provider}" configured. A live client is not yet implemented/verified; no messages are sent and no success is reported.`;
  }
  return {
    key,
    label,
    category,
    provider: providerSet ? cfg.provider : 'none',
    status,
    liveImplemented: false,
    channels,
    // Names only — never values.
    requiredSettings: requiredKeys.map((k) => settingEnvName(key, k)),
    missingSettings: missing.map((k) => settingEnvName(key, k)),
    note,
  };
}

const ENV_NAMES = {
  sms: { apiKey: 'SMS_API_KEY', senderId: 'SMS_SENDER_ID' },
  email: { smtpUrl: 'EMAIL_SMTP_URL', from: 'EMAIL_FROM' },
  whatsapp: { apiKey: 'WHATSAPP_API_KEY' },
  ivr: { apiKey: 'IVR_API_KEY' },
  payment: { keyId: 'PAYMENT_KEY_ID', keySecret: 'PAYMENT_KEY_SECRET' },
  esign: { apiKey: 'ESIGN_API_KEY' },
};
function settingEnvName(group, key) {
  return ENV_NAMES[group]?.[key] ?? `${group.toUpperCase()}_${key.toUpperCase()}`;
}

export function describeIntegrations() {
  const i = config.integrations;
  const list = [];

  // SAP (ERP) — has a real adapter seam (sapClient) with stub/live modes.
  {
    const live = sapIsLive();
    list.push({
      key: 'sap',
      label: 'SAP ERP',
      category: 'ERP',
      provider: config.sap.mode === 'live' ? 'sap' : 'none',
      // Even in "live" mode the HTTP client is not yet implemented, so the honest
      // ceiling is PENDING_VERIFICATION — never CONNECTED.
      status: live ? STATUS.CONFIGURED_PENDING_VERIFICATION : STATUS.NOT_CONFIGURED,
      liveImplemented: false,
      channels: ['inward.post', 'invoice.post'],
      requiredSettings: ['SAP_MODE', 'SAP_BASE_URL'],
      missingSettings: config.sap.mode === 'live' && !present(config.sap.baseUrl) ? ['SAP_BASE_URL'] : [],
      note: live
        ? 'SAP_MODE=live and base URL set; live HTTP client is not yet implemented/verified, so documents remain pending and nothing is fabricated.'
        : 'SAP is in stub mode. Outbox events route through the SAP seam but throw DEPENDENCY_UNAVAILABLE (never fabricated success).',
    });
  }

  list.push(describeExternal({ key: 'sms', label: 'SMS gateway', category: 'MESSAGING', cfg: i.sms, requiredKeys: ['apiKey'], channels: ['notification.sms', 'otp.sms'] }));
  list.push(describeExternal({ key: 'email', label: 'Email', category: 'MESSAGING', cfg: i.email, requiredKeys: ['smtpUrl', 'from'], channels: ['notification.email'] }));
  list.push(describeExternal({ key: 'whatsapp', label: 'WhatsApp', category: 'MESSAGING', cfg: i.whatsapp, requiredKeys: ['apiKey'], channels: ['complaint.updates'] }));
  list.push(describeExternal({ key: 'ivr', label: 'IVR / telephony', category: 'TELEPHONY', cfg: i.ivr, requiredKeys: ['apiKey'], channels: ['complaint.intake'] }));
  list.push(describeExternal({ key: 'payment', label: 'Payment gateway', category: 'PAYMENT', cfg: i.payment, requiredKeys: ['keyId', 'keySecret'], channels: ['amc.payment', 'invoice.collect'] }));
  list.push(describeExternal({ key: 'esign', label: 'Aadhaar e-sign', category: 'ESIGN', cfg: i.esign, requiredKeys: ['apiKey'], channels: ['taxinvoice.esign'] }));

  return list;
}

export default { describeIntegrations, STATUS };
