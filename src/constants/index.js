const { errorCodes } = require('./errorCodes');
const { networkTypes, networkIds } = require('./supportedNetworks');
const cacheProviders = require('./cacheProviders');
const environments = require('./environments');
const cacheKeys = require('./cacheKeys');

module.exports = {
  ...errorCodes,
  networkTypes,
  networkIds,
  cacheProviders,
  environments,
  cacheKeys,
};
