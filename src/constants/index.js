const { errorCodes } = require('./errorCodes');
const { networkTypes, networkIds } = require('./supportedNetworks');
const cacheProviders = require('./cacheProviders');
const environments = require('./environments');

module.exports = {
    ...errorCodes,
    networkTypes,
    networkIds,
    cacheProviders,
    environments,
}