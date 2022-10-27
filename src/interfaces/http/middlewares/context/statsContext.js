const MODULE = 'STATS';

module.exports = {
  get: {
    '/V1/stats/streams': {
      module: MODULE,
      actionName: 'GET_ALL_STREAMS_STATS',
      authRequired: true,
      description: 'Get Data of All orgs-account-streams',
    },
  },
};
