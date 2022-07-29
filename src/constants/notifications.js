module.exports = {
  PUSH_NOTIFICATION: {
    WS_CONFIG_NAME: 'WS_CONFIG',
  },
  NOTIFICATION_TYPES: {
    EMAIL: 'email',
    WHATSAPP: 'whatsapp',
    IVR: 'ivr',
    SMS: 'sms',
    PUSH: 'push',
    SLACK: 'slack',
  },
  NOTIFICATION_STATUS: {
    SENT: 'SENT',
    DELIVERED: 'DELIVERED',
    READ: 'READ',
    FAILED: 'FAILED',
    INIT: 'INIT',
    SKIPPED: 'SKIPPED',
    PENDING: 'PENDING',
  },
  PROVIDERS: {
    WEBSOCKET: 'WEBSOCKET',
  },
  NOTIFICATION_SUB_STATUS: {
    NO_ELIGIBLE_RULE: 'NO_ELIGIBLE_RULE',
    NO_CONFIG_FOUND: 'NO_CONFIG_FOUND',
  },
  REASONS: {
    NO_ELIGIBLE_RULE: 'No Eligible rule found',
    NO_CONFIG_FOUND: 'No Notification Config found',
  },
};
