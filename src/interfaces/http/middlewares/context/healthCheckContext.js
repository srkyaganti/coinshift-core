const MODULE = 'HEALTH';

module.exports = {
  get: {
    '/V1/health/status': { module: MODULE, actionName: 'HEALTH_CHECK', description: 'Get health check status of server' },
  },
};
