const { errorCodes } = require('./errorCodes');
const { networkTypes, networkIds } = require('./supportedNetworks');
const environments = require('./environments');
const cacheKeys = require('./cacheKeys');
const httpUrls = require('./httpUrls');
const events = require('./events');
const rules = require('./rules');

const BUCKET_LIST = {
  snapshot: 'coinshift-snapshot',
};

const ORGANIZATION_STATUS = {
  CREATED: 'CREATED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  INVITED: 'INVITED',
  PENDING: 'PENDING',
};

const USER_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  MODERATOR: 'MODERATOR',
};

const CACHE_EXPIRY = {
  USER_TOKEN_EXPIRY: 1000 * 60 * 60 * 23,
  TOKEN_INFO_EXPIRY: 1000 * 60 * 60 * 2,
};

const USER_TOKEN_EXPIRY = 60 * 60 * 24; // 24 hours for token expiry

const VERIFICATION_TOKEN_EXPIRY = 60 * 60 * 24; // 30 minutes for now, later change it to 5 minutes

module.exports = {
  ORGANIZATION_STATUS,
  USER_ROLES,
  USER_TOKEN_EXPIRY,
  VERIFICATION_TOKEN_EXPIRY,
  CACHE_EXPIRY,
  ...errorCodes,
  networkTypes,
  networkIds,
  environments,
  URLS: httpUrls,
  cacheKeys,
  events,
  BUCKET_LIST,
  rules,
};
