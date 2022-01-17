const { errorCodes } = require('./errorCodes');
const { networkTypes, networkIds } = require('./supportedNetworks');
const environments = require('./environments');
const cacheKeys = require('./cacheKeys');
const httpUrls = require('./httpUrls');
const events = require('./events');

const BUCKET_LIST = {
  snapshot: 'coinshift-snapshot',
};

module.exports = {
  ...errorCodes,
  networkTypes,
  networkIds,
  environments,
  URLS: httpUrls,
  cacheKeys,
  events,
  BUCKET_LIST,
};
